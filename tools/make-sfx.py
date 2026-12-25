#!/usr/bin/env python3
"""効果音を、人が作って配っている効果音集2つ（自由に使える CC0）の音から書き出す。重ねる・大きさをそろえる・余りを切るだけで、音そのものはコードで作らない。どの場面にどの素材を使うかは tools/sfx/sounds.json。

用意（この道具と素材集は製品に入らない。中のプログラムは動かさず、音のファイルだけ使う）：numpy・scipy の入った python3 と、ffmpeg
  .tmp/sfx/k ＝ npm の game-sound-effects 0.2.6 の public/sounds（Kenney の効果音集を集めた物。ほかの作者の音も混ざるので、下の KENNEY のフォルダだけ使う）
  .tmp/sfx/w ＝ npm の @fastmotion/sfx 0.7.0 の sounds（SFX Kit by Wyzowl）
使い方：
  tools/make-sfx.py <出す所>      全部の案を「<場面><案>.mp3」で書き、長さなどを info.json に書く
sounds.json の sounds は、重ねる素材の [場所, 始める秒, 大きさ(dB)] の並び。素材ごとに大きさをそろえてから足す。
"""
import glob
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, lfilter, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
STORE = os.path.join(HERE, "..", ".tmp", "sfx")
RATE = 48000
KENNEY = ("casino-audio", "impact-sounds", "interface-sounds", "music-jingles", "rpg-audio", "ui-audio")


def load(ref):
    if ref.startswith("k/") and ref.split("/")[1] not in KENNEY:
        sys.exit("Kenney ではない素材：" + ref)
    path, = glob.glob(f"{STORE}/{ref}.*")
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def loud(y):
    """いちばん大きい 1/8 秒の、耳で感じる大きさ（dB）。短い音は、ふつうの LUFS（0.4秒の平均）だと小さく出すぎる"""
    k = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], y)
    k = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], k)
    p = np.convolve(k ** 2, np.ones(RATE // 8) / (RATE // 8))
    return 10 * np.log10(p.max() + 1e-12) - .691


def make(layers, target):
    parts = [(load(ref), int(at * RATE), db) for ref, at, db in layers]
    out = np.zeros(max(at + len(y) for y, at, _ in parts))
    for y, at, db in parts:
        out[at:at + len(y)] += y * 10 ** ((db - 20 - loud(y)) / 20)
    e = np.sqrt(uniform_filter1d(out ** 2, RATE // 200))
    out = out[:min(len(out), int(np.nonzero(e > e.max() * .006)[0][-1]) + RATE // 50)]      # 終わりの、聞こえない所を切る
    n = min(len(out) // 3, RATE // 25)
    out[-n:] *= np.linspace(1, 0, n)
    near = int(.002 * RATE) * 2 + 1
    for _ in range(3):      # とがった所を抑えると少し小さくなるので、合わせ直す
        out *= 10 ** ((target - loud(out)) / 20)
        out *= uniform_filter1d(np.minimum(1, .85 / np.maximum(maximum_filter1d(np.abs(out), near), 1e-9)), near)
    return out


def main(to):
    with open(os.path.join(HERE, "sfx", "sounds.json"), encoding="utf-8") as f:
        table = json.load(f)
    os.makedirs(to, exist_ok=True)
    info = {}

    def one(job):
        s, slot = job
        y, name = make(s["sounds"][slot["id"]], slot["loud"]), slot["id"] + s["id"]
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "96k", f"{to}/{name}.mp3"], input=y.astype(np.float32).tobytes(), check=True)
        small = loud(sosfilt(butter(4, 300, "high", fs=RATE, output="sos"), y))      # スマホのスピーカーは、低い音がほとんど出ない。残る分が小さすぎる音は、高めの素材を重ねて直す
        info[name] = {"len": round(len(y) / RATE, 3), "loud": round(loud(y), 1), "peak": round(float(np.abs(y).max()), 2), "small": round(small - slot["loud"], 1)}
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(one, [(s, slot) for s in table["sets"] for slot in table["slots"]]))
    with open(f"{to}/info.json", "w") as f:
        json.dump(dict(sorted(info.items())), f)


if len(sys.argv) != 2:
    sys.exit(__doc__)
main(sys.argv[1])
