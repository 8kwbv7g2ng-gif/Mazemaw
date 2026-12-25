#!/usr/bin/env python3
"""BGM を、音楽を作る AI（Google の Magenta RealTime 2）で作る。音符や音色はコードに書かない。曲の指示（英語の文）は tools/bgm/tracks.json。

用意（この道具は製品に入らない。約 14 GB の空きが要る）：
  python3 -m venv .tmp/bgm-venv && .tmp/bgm-venv/bin/pip install "magenta-rt[jax]==3.0.0"      ほかに ffmpeg
  export MAGENTA_HOME=$PWD/.tmp/magenta MAGENTA_RT_DOWNLOAD_SOURCE=gcs
  .tmp/bgm-venv/bin/mrt models init
  .tmp/bgm-venv/bin/mrt checkpoints download mrt2_small      （音にする部分だけ使う。試しに短く作るときも、これ）
  .tmp/bgm-venv/bin/mrt checkpoints download mrt2_base       （本番用）
使い方（.tmp/bgm-venv/bin/python で動かす）：
  tools/make-bgm.py half                                     本番用のモデルを半分の大きさにする（1回だけ。そのままだと、メモリ 15 GB の機械に入らない）
  tools/make-bgm.py compose <名前> [--ids title1,map2] [--seconds 40] [--seed 7] [--model mrt2_base] [--after <前の名前> --tries 2]
  tools/make-bgm.py wav <名前>
  tools/make-bgm.py loop <名前> <mp3 を出す所> [--ids map5] [--head 1.6] [--tail 9] [--tempo 40:1,64:.943] [--fade 0.9]
                                                             つなぎ目の目立たない繰り返しにし、音の大きさをそろえる。長さは info.json に書く
途中の物は .tmp/bgm/ に置く。同じ種・同じ曲の並び・同じ機械なら、同じ曲になる見込み（別の機械では確かめていない）。
1曲ずつより、まとめて作るほうが1曲あたり約10倍速い（4コアの CPU で、20曲×40秒が約35分）。
"""
import argparse
import glob
import json
import os
import re
import struct
import subprocess
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "..", ".tmp", "bgm")
RATE = 48000
PAD = 0.25      # mp3 の前後に足す、反対側の端の長さ（秒）。遊ぶ側は PAD〜PAD+len を繰り返す


def checkpoint(name):
    from magenta_rt import paths
    return paths.checkpoints_dir() / f"{name}.safetensors"


def half(_):
    """32ビットの数を16ビット（bfloat16）に丸める。全部を一度に読まず、少しずつ書き写す"""
    src, dst = checkpoint("mrt2_base"), checkpoint("mrt2_base_bf16")
    with open(src, "rb") as f, open(dst, "wb") as o:
        n = struct.unpack("<Q", f.read(8))[0]
        head = json.loads(f.read(n))
        head.pop("__metadata__", None)
        new, at = {}, 0
        for k, v in head.items():
            size = v["data_offsets"][1] - v["data_offsets"][0]
            size, kind = (size // 2, "BF16") if v["dtype"] == "F32" else (size, v["dtype"])
            new[k] = {"dtype": kind, "shape": v["shape"], "data_offsets": [at, at + size]}
            at += size
        text = json.dumps(new).encode()
        text += b" " * (-len(text) % 8)
        o.write(struct.pack("<Q", len(text)) + text)
        for v in head.values():
            a, b = v["data_offsets"]
            f.seek(8 + n + a)
            left = b - a
            while left:
                part = f.read(min(left, 64 << 20))
                left -= len(part)
                if v["dtype"] == "F32":
                    u = np.frombuffer(part, np.uint32)
                    part = ((u.astype(np.uint64) + 0x7FFF + ((u >> 16) & 1)) >> 16).astype(np.uint16).tobytes()
                o.write(part)


def parts(model, dtype, keep):
    """公式の MagentaRTSampler の部品を使う。keep で「曲を考える部分（前の2つ）」と「音にする部分（残り）」に分ける（別々に、まとめて動かせるように）"""
    from magenta_rt.jax import model as models, spectrostream, system
    cls = type("Half", (models.get_model_class(model),), {"compute_dtype": dtype, "param_dtype": dtype})
    m = cls()
    codec = spectrostream.stft_spectrostream_40ms_generic_48khz_stereo_config(rvq_truncation_level=m.spectrostream.rvq_truncation_level, use_unique_codes=False)

    class Part(system.MagentaRTSampler):
        def setup(self):
            super().setup()
            self.layers = self.layers[keep]
    return m, Part(system.MagentaRTSampler.Config(depthformer=m.depthformer_config(), spectrostream=codec), name=None)


def stepper(part, params, batch, spec, method, seed=0):
    import jax
    keys = {"params": jax.random.PRNGKey(42), "random": jax.random.PRNGKey(seed)}
    start = jax.jit(lambda p: part.apply(p, batch, spec, constants={}, training=False, rngs=keys, method=part.get_initial_state))
    step = jax.jit(lambda p, x, c, s: part.apply(p, x=x, state=s, constants=c, training=False, rngs=keys, method=method), donate_argnums=(3,))
    return lambda: start(params), lambda x, c, s: step(params, x, c, s)


def compose(a):
    import jax
    import jax.numpy as jnp
    import sequence_layers.jax as sl
    from magenta_rt import musiccoca
    from magenta_rt.config import MUSICCOCA
    from magenta_rt.jax import system
    with open(os.path.join(HERE, "bgm", "tracks.json"), encoding="utf-8") as f:
        tracks = [t for t in json.load(f) if not a.ids or t["id"] in a.ids.split(",")]
    model, part = parts(a.model, jnp.bfloat16, slice(0, 2))
    names, old, taught = [t["id"] for t in tracks], None, 0
    if a.after:      # 前に作った曲の続き。曲の頭から決まった音をなぞらせると、そのあとに続きを考える。覚えているのは直前の20秒だけなので、なぞるのも20秒
        with open(f"{WORK}/{a.after}.json", encoding="utf-8") as f:
            had = json.load(f)
        old = np.repeat(np.load(f"{WORK}/{a.after}.npy")[[had.index(n) for n in names]], a.tries, 0)
        taught = min(20 * 25, old.shape[1])
    names = [f"{n}.{i + 1}" if a.tries > 1 else n for n in names for i in range(a.tries)]
    tracks = [t for t in tracks for _ in range(a.tries)]
    small = checkpoint(a.model + "_bf16")
    params = system._load_jax_weights(small if small.exists() else checkpoint(a.model))
    if not small.exists():
        params = jax.tree.map(lambda v: v.astype(jnp.bfloat16) if v.dtype == jnp.float32 else v, params)
    style = musiccoca.MusicCoCa()
    rows = []
    for t in tracks:
        words, row = style.tokenize(style.embed(t["prompt"], use_mapper=True, seed=a.seed)), []
        scale = {"musiccoca": t["follow"], "notes": 1.0, "drums": 1.0}
        for c in model.input_configs:
            n = c.rvq_truncation_level
            if c.key == MUSICCOCA.key:
                got = (list(words) + [-1] * n)[:n]
            elif c.cfg_scale_keys:
                got = [system.discretize_cfg(scale[k], c.step, c.codebook_size - 1, c.cfg_min) for k in c.cfg_scale_keys][:n]
            else:
                got = [-1] * n      # 音符や太鼓の指定はしない（AI に任せる）
            row += [int(x) + c.token_offset for x in got]
        rows.append(row)
    x = sl.Sequence.from_values(jnp.array(rows, jnp.int32)[:, None, :])
    const = {"temperature": jnp.array([t["temperature"] for t in tracks], jnp.float32), "top_k": jnp.array([40] * len(tracks), jnp.int32)}
    start, step = stepper(part, params, len(tracks), jax.ShapeDtypeStruct([len(rows[0])], jnp.int32), part.step_with_emits, a.seed)
    os.makedirs(WORK, exist_ok=True)
    with open(f"{WORK}/{a.name}.json", "w", encoding="utf-8") as f:
        json.dump(names, f)
    state, out, t0 = start(), [], time.time()
    frames = taught + a.seconds * 25
    free = part.cfg.depthformer.decoder.forced_output_use_sample_id
    for i in range(frames):
        if old is not None:
            codes = old[:, old.shape[1] - taught + i] if i < taught else None
            n = old.shape[2]
            const["forced_output"] = jnp.array(codes + system.NUM_RESERVED_TOKENS + np.arange(n) * 1024 if codes is not None else np.full((len(names), n), free), jnp.int32)
        got, state, _ = step(x, const, state)
        out.append(np.asarray(got.values))
        if i % 50 == 49 or i == 2:
            print(f"{i + 1}/{frames}　{time.time() - t0:.0f}秒", flush=True)
    out = np.concatenate(out, 1)
    if old is not None:
        assert (out[:, :taught] == old[:, -taught:]).all(), "なぞった所が、元の曲と違う"
        out = np.concatenate([old, out[:, taught:]], 1)
    np.save(f"{WORK}/{a.name}.npy", out)


def wav(a):
    import flax.traverse_util as tree
    import jax.numpy as jnp
    import sequence_layers.jax as sl
    import soundfile
    from safetensors import safe_open
    _, part = parts("mrt2_small", jnp.float32, slice(2, None))
    params = {}
    with safe_open(str(checkpoint("mrt2_small")), "np") as f:
        for k in f.keys():
            if "soundstream" in k:
                params[tuple(k.split("/"))] = f.get_tensor(k)
    with open(f"{WORK}/{a.name}.json", encoding="utf-8") as f:
        ids = json.load(f)
    codes = np.load(f"{WORK}/{a.name}.npy").astype(np.int32)
    start, step = stepper(part, tree.unflatten_dict(params), 1, sl.ShapeDType((codes.shape[2],), jnp.int32), part.step)
    for i, name in enumerate(ids):
        state, out = start(), []
        for at in range(0, codes.shape[1] // 50 * 50, 50):
            got, state = step(sl.Sequence.from_values(jnp.array(codes[i:i + 1, at:at + 50])), {}, state)
            out.append(np.asarray(got.values)[0])
        soundfile.write(f"{WORK}/{a.name}_{name}.wav", np.concatenate(out).astype(np.int16), RATE)
        print(name, flush=True)


def retime(y, plan):
    """AI は、弾くうちに少しずつ速くなることがある（頭へ戻った所で、急に遅く聞こえる）。plan＝[(秒, 速さ), …] の間をなめらかにつないで、音の高さを変えずに速さだけ直す。最初の秒より前は、元の音のまま"""
    import soundfile
    lead, begin = 2 * RATE, int(plan[0][0] * RATE)      # 直す所の2秒前から渡し、出てきた音を元の音に重ねてつなぐ
    src, dst, cmd = f"{WORK}/tmp_{os.getpid()}a.wav", f"{WORK}/tmp_{os.getpid()}b.wav", f"{WORK}/tmp_{os.getpid()}.txt"
    soundfile.write(src, y[begin - lead:], RATE, subtype="FLOAT")
    steps = np.arange(begin / RATE, len(y) / RATE, .25)
    with open(cmd, "w") as f:
        f.writelines(f"{t - begin / RATE + lead / RATE:.3f} rubberband tempo {v:.5f};\n" for t, v in zip(steps, np.interp(steps, *zip(*plan))))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-af", f"asendcmd=f={cmd},rubberband=tempo=1:pitchq=quality", "-c:a", "pcm_f32le", dst], check=True)
    z, _ = soundfile.read(dst)
    for p in (src, dst, cmd):
        os.remove(p)
    ref, n = y[begin - RATE:begin].mean(1), int(.05 * RATE)
    late = max(range(-RATE // 4, RATE // 4), key=lambda d: float(ref[::4] @ z[lead - RATE + d:lead + d].mean(1)[::4]))      # 道具を通すと、少し遅れて出てくる
    r = np.linspace(0, 1, n)[:, None]
    z = z[lead + late - n:]
    return np.concatenate([y[:begin - n], y[begin - n:begin] * (1 - r) + z[:n] * r, z[n:]])


def loop(a):
    import librosa
    import soundfile
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    hop, info = 960, {}
    os.makedirs(a.out, exist_ok=True)

    def look(y):      # 1こま20ミリ秒ごとの、音色・音の高さ・拍の強さ
        m = y.mean(1)
        mel = librosa.power_to_db(librosa.feature.melspectrogram(y=m, sr=RATE, n_fft=4096, hop_length=hop, n_mels=48) + 1e-6)
        tone = librosa.feature.chroma_stft(y=m, sr=RATE, n_fft=8192, hop_length=hop)
        beat = librosa.onset.onset_strength(S=mel, sr=RATE, hop_length=hop)[None]
        flat = lambda v: (v - v.mean(-1, keepdims=True)) / (v.std(-1, keepdims=True) + 1e-6)
        return np.vstack([flat(mel) * .6, tone * 3, flat(beat) * 3])

    for path in sorted(glob.glob(f"{WORK}/{a.name}_*.wav")):
        name = os.path.basename(path)[len(a.name) + 1:-4]
        if a.ids and name.split(".")[0] not in a.ids.split(","):
            continue
        y, _ = soundfile.read(path)
        if a.tempo:
            y = retime(y, [tuple(map(float, p.split(":"))) for p in a.tempo.split(",")])
        f = look(y)
        total, win, back, long = f.shape[1], 2 * RATE // hop, RATE // hop, 5 * RATE // hop
        u = np.stack([f[:, max(0, i - back):max(0, i - back) + back + win].ravel() for i in range(total - win)])
        u -= u.mean(1, keepdims=True)
        u /= np.linalg.norm(u, axis=1, keepdims=True)
        # 頭の9秒と終わりの数秒から、前の1秒と先の2秒がいちばん似ている組を探す（似ている所どうしをつなぐと、拍も和音も切れない）
        first, last = (max(1.02, a.head - 1), a.head + .3) if a.head else (1.5, 9)
        heads, tails = np.arange(int(first * RATE) // hop, int(last * RATE) // hop), np.arange(total - long - int(a.tail * RATE) // hop, total - max(long, int(a.fade * RATE / hop)) - 2)
        power = np.concatenate([[0], np.cumsum((y.mean(1) ** 2))])
        loud = lambda at, sec: 10 * np.log10((power[np.clip(at * hop + int(sec * RATE), 0, len(power) - 1)] - power[np.clip(at * hop, 0, len(power) - 1)]) / (sec * RATE) + 1e-9)
        gap = sum(np.abs(loud(heads + k, .5)[:, None] - loud(tails + k, .5)[None]) for k in (-back // 2, 0, back // 2, back)) / 4      # 似かたは大きさを見ないので、別に見る。静かな所から急に大きな所へつなぐと、つなぎ目が目立つ
        # 拍は別に見る。先の5秒に合う拍（0.2〜0.95秒おき）の、位置がそろっているか。音の似かただけで選ぶと、同じ調子でコツコツ鳴る曲で、拍がつまずいた
        waves = np.exp(-2j * np.pi * np.arange(long)[:, None] * hop / RATE / np.arange(.2, .95, .004)[None])
        r = np.stack([(f[-1, i:i + long] - f[-1, i:i + long].mean()) @ waves for i in range(total - long)])
        r *= np.abs(r)                                    # はっきりした拍ほど、重く見る
        r /= np.linalg.norm(r, axis=1, keepdims=True)
        beat = (r[heads] @ r[tails].conj().T).real
        like = u[heads] @ u[tails].T + beat - .03 * gap
        size = tails[None] - heads[:, None]
        like = np.where(size >= total * .68, like + .0004 * size * hop / RATE, -9)
        i, j = np.unravel_index(like.argmax(), like.shape)
        s, e, m = heads[i] * hop, tails[j] * hop, y.mean(1)
        ref = m[s:s + RATE]
        e += max(range(-hop, hop + 1, 4), key=lambda d: float(ref @ m[e + d:e + d + RATE]) if e + d + RATE <= len(m) else -1e9)      # 波の山をそろえる
        n = min(int(a.fade * RATE), len(y) - e)
        r = np.linspace(0, np.pi / 2, n)[:, None]
        same = np.clip(np.corrcoef(m[s:s + n], m[e:e + n])[0, 1], 0, 1)
        out = y[s:e].copy()
        out[:n] = (y[s:s + n] * np.sin(r) + y[e:e + n] * np.cos(r)) / np.sqrt(1 + 2 * same * np.sin(r) * np.cos(r))      # 似ているほど、重ねると大きくなるぶんを下げる
        tmp = f"{WORK}/tmp_{os.getpid()}_{name}.wav"
        soundfile.write(tmp, out, RATE, subtype="FLOAT")
        log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", tmp, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
        out *= 10 ** ((-18 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1])) / 20)      # 聞こえる大きさを -18 LUFS にそろえる
        # 瞬間的に大きい所だけ、10ミリ秒でなめらかに下げる（弦をはじく曲は、これをしないと音が割れるか、全体が小さくなる）。端は輪にして計算し、つなぎ目を保つ
        near = int(.005 * RATE) * 2 + 1
        high = maximum_filter1d(np.abs(out).max(1), near, mode="wrap")
        out *= uniform_filter1d(np.minimum(1, .84 / np.maximum(high, 1e-9)), near, mode="wrap")[:, None]
        pad = int(PAD * RATE)
        soundfile.write(tmp, np.concatenate([out[-pad:], out, out[:pad]]), RATE, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-c:a", "libmp3lame", "-b:a", "112k", f"{a.out}/{name}.mp3"], check=True)
        os.remove(tmp)
        bars = np.array([np.sqrt((v ** 2).mean()) for v in np.array_split(out.mean(1), 60)])
        # 長さを粗く丸めない（1ミリ秒に丸めたら、つなぎ目で「プツッ」と鳴る曲があった）
        info[name] = {"len": round(len(out) / RATE, 6), "peaks": [round(float(v), 2) for v in bars / bars.max()]}
        print(f"{name}　{len(out) / RATE:.1f}秒　頭 {s / RATE:.2f}秒から　つなぎ目の似かた {like.max():.2f}　拍のそろいかた {beat[i, j]:.2f}　大きさの差 {gap[i, j]:.1f}dB", flush=True)
    with open(f"{a.out}/info.json", "w") as f:
        json.dump(info, f)


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sub = p.add_subparsers(required=True)
sub.add_parser("half").set_defaults(run=half)
c = sub.add_parser("compose")
c.add_argument("name")
c.add_argument("--ids", default="")
c.add_argument("--seconds", type=int, default=40)
c.add_argument("--seed", type=int, default=7)
c.add_argument("--model", default="mrt2_base")
c.add_argument("--after", default="", help="この名前で前に作った曲の、続きを作る（前の曲はそのまま残る）")
c.add_argument("--tries", type=int, default=1, help="1曲につき何通り作るか。名前に .1 .2 が付く")
c.set_defaults(run=compose)
c = sub.add_parser("wav")
c.add_argument("name")
c.set_defaults(run=wav)
c = sub.add_parser("loop")
c.add_argument("name")
c.add_argument("out")
c.add_argument("--ids", default="")
c.add_argument("--head", type=float, default=0, help="曲の頭にしたい所（秒）。前に選んだ頭を変えたくないとき")
c.add_argument("--tail", type=float, default=9, help="終わりの何秒の中から、つなぐ所を探すか")
c.add_argument("--tempo", default="", help="速さを直す所。例：40:1,66:0.945（40秒までそのまま、66秒までに 0.945 倍へ）")
c.add_argument("--fade", type=float, default=.9, help="つなぎ目で重ねる長さ（秒）。拍の無い、ゆっくりふくらむ曲は、長くする")
c.set_defaults(run=loop)
args = p.parse_args()
args.run(args)
