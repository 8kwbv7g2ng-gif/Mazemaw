"""マネキンの見本と同じ並びで描いてもらった絵（ヴィオ）を、1人ずつ切り抜いて、見本と見比べる。
使い方：python3 tools/check-pose-sheets.py vio 出力先   （numpy・Pillow・node・ffmpeg が要る）
出力：見本と並べた動画と、ずれの表。まだ届いていない絵は飛ばす。ゲームには入れない（ゲーム用の部品に分けるのは tools/make-frame-art.py）
"""
import io
import json
import subprocess
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SETS = {
    # マネキンの見本と同じ並びで描いた絵。見本と同じ名前の絵を src から読み、まだ届いていない絵は飛ばす。
    # sheets：名前、横と縦の人数、マスの真ん中に来る場所（メートル）、1メートルの画素、見本の大きさ（省くと SHEET）（Tools/pose-guides/vio/src/guides.mjs の SHEETS と同じ）
    "vio": {"src": "Tools/character-src/vio", "guide": "Tools/pose-guides/vio", "glow": (228, 170, 77),
            "sheets": [("sheet1a_idle", 4, 1, -.03, .99, 440), ("sheet1b_map", 3, 1, .08, .99, 440), ("sheet1c_map", 3, 1, .08, .99, 440), ("sheet2a_attack", 2, 2, .18, .99, 440, (2048, 2048)), ("sheet2b_attack", 2, 2, .18, .99, 440, (2048, 2048)),
                       ("sheet4_guard", 4, 2, .08, 1.06, 213.46), ("sheet5_damage", 4, 2, .08, 1.06, 213.46), ("sheet6_down", 4, 2, .14, 1.06, 213.46), ("sheet7_down", 3, 2, .56, 1.06, 213.46)]},
}
PAD = 16
SHEET = (2048, 1152)        # 見本の大きさ。ちがう大きさの絵は、これに合わせてから切る
METRE = 320                 # 比べるときの、1メートルの画素（立った人の背が約620画素）。絵の大きさは見本ごとにちがうので、ここにそろえる
MIN_PART = 150              # これより小さい離れたかたまりは、ごみとみなす（画素）


def key(im):
    """緑の背景を消す。ふちに残る緑も、赤と青の強い方まで下げて消す"""
    a = np.asarray(im.convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    hi = np.maximum(r, b)
    al = 1 - np.clip((g - hi - 24) / 120, 0, 1)
    g2 = np.minimum(g, hi)
    rgb = np.stack([r, g2, b], -1)
    return rgb, al


def warm_edge(rgb, al):
    """金色のふちの光に背景の緑が混じると、黄緑の線が残る。ふちの 4 画素だけ、緑を金色の割合（赤の 0.74 倍）まで下げる"""
    near = np.asarray(Image.fromarray(((al < 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return np.stack([r, np.where(near, np.minimum(g, np.maximum(r * 0.74, b)), g), b], -1)


def heel(al, metre):
    """体の一番下と、下から 10 センチの間で一番左の所（後ろ足のかかと。寝た姿勢では足の先）。両足がくっついた絵や、寝た姿勢でも読める。コートのすそ（床から約20センチ）を足と読みちがえないよう、幅は狭くする"""
    ys = np.where((al > 0.5).any(1))[0]
    return float(np.where((al[max(0, ys.max() - round(metre * .10)):ys.max() + 1] > 0.5).any(0))[0][0]), float(ys.max())


def cut(rgb, al, fx, fy, glow, scale=1):
    """体のまわりで切り、大きさをそろえて、後ろに淡い光を足す"""
    ys, xs = np.where(al > 0.5)
    x0, x1, y0, y1 = xs.min() - PAD, xs.max() + PAD + 1, ys.min() - PAD, ys.max() + PAD + 1
    big = np.zeros((y1 - y0, x1 - x0, 4))
    sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(al.shape[1], x1), min(al.shape[0], y1)
    big[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, :3] = rgb[sy0:sy1, sx0:sx1]
    big[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, 3] = al[sy0:sy1, sx0:sx1] * 255
    body = Image.fromarray(big.clip(0, 255).astype(np.uint8), "RGBA")
    if scale != 1:          # 透明な所の色が混じらないように、色に透明度をかけてから縮める
        body = body.convert("RGBa").resize((round(body.width * scale), round(body.height * scale)), Image.Resampling.LANCZOS).convert("RGBA")
    if glow:
        back = Image.new("RGBA", body.size, glow + (0,))
        back.putalpha(body.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.55)))
        back.alpha_composite(body)
        body = back
    return {"im": body, "ox": (fx - x0) * scale, "oy": (fy - y0) * scale}


def people(al, cols, rows, size=SHEET):
    """1枚の絵を、マスごとの人に分ける。落ちた帽子や地図のように体から離れた物も、真ん中があるマスの人の物として残す。
    マスの線で切らないので、すそや指が少しはみ出しても欠けない。返すのは、マスごとの [透明度, 離れた物の数]"""
    small = np.asarray(Image.fromarray(((al > 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).resize((size[0] // 2, size[1] // 2), Image.Resampling.BOX)) > 0
    lab, n, parts = np.zeros(small.shape, int), 0, []
    for y, x in zip(*np.where(small)):
        if lab[y, x]:
            continue
        n += 1
        st, px = [(y, x)], []
        lab[y, x] = n
        while st:
            j, i = st.pop()
            px.append((j, i))
            for q, p in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= q < small.shape[0] and 0 <= p < small.shape[1] and small[q, p] and not lab[q, p]:
                    lab[q, p] = n
                    st.append((q, p))
        if len(px) * 4 >= MIN_PART:
            j, i = np.mean(px, 0)
            parts.append((n, min(rows - 1, int(j * 2 * rows // size[1])) * cols + min(cols - 1, int(i * 2 * cols // size[0]))))
    full = np.kron(lab, np.ones((2, 2), int))
    return [(al * np.isin(full, [k for k, c in parts if c == q]), sum(c == q for _, c in parts) - 1) for q in range(cols * rows)]


def height(al):
    ys = np.where((al > 0.5).any(1))[0]
    return int(ys.max() - ys.min() + 1)


@lru_cache
def guide_people(path, cols, rows):
    """見本の画像と、マスごとの人（2回使うので、覚えておく）"""
    g = np.asarray(Image.open(path).convert("RGB")).astype(float)
    return g, people((np.abs(g - g[2, 2]).max(-1) > 14).astype(float), cols, rows, g.shape[1::-1])


def sheets(s, use_guide=False):
    """見本と同じ並びの絵（ヴィオ）。見本の足と原点のずれを測り、同じだけずらして原点を決めるので、かかとを上げたコマや寝たコマでも位置が合う"""
    out, first, zero = [], 1, None
    for name, cols, rows, mx, my, metre, *size in s["sheets"]:
        size = size[0] if size else SHEET
        g, guide = guide_people(ROOT / s["guide"] / f"{name}.png", cols, rows)
        w, h = size[0] // cols, size[1] // rows
        if zero is None:            # 原点＝1コマ目（構え）の後ろ足のかかと。メートルで覚える
            fx, fy = heel(guide[0][0], metre)
            zero = ((fx - w / 2) / metre + mx, my - (fy - h / 2) / metre)
        path = next((q for e in ("png", "webp", "jpg", "jpeg") if (q := ROOT / s["src"] / f"{name}.{e}").exists()), None)
        if path is None and not use_guide:
            print(f"{name}：まだ無い（{first}〜{first + cols * rows - 1}番を飛ばす）")
            first += cols * rows
            continue
        if use_guide:
            rgb, art = g, guide
        else:
            im = Image.open(path).convert("RGB")
            if abs(im.width / im.height - size[0] / size[1]) > 0.02:
                print(f"注意：{path.name} の縦横の比が見本とちがう（{im.width}×{im.height}）")
            rgb, al = key(im.resize(size, Image.Resampling.LANCZOS) if im.size != size else im)
            rgb, art = warm_edge(rgb, al), people(al, cols, rows, size)
        for q in range(cols * rows):
            n, (al, extra), (ga, gextra) = first + q, art[q], guide[q]
            if not (al > 0.5).any():
                print(f"注意：{n}番の人がいない")
                continue
            base = (size[0] % cols // 2 + q % cols * w + w / 2 + (zero[0] - mx) * metre, q // cols * h + h / 2 + (my - zero[1]) * metre)
            (ax, ay), (gx, gy) = heel(al, metre), heel(ga, metre)
            fx, fy = ax - gx + base[0], ay - gy + base[1]
            out.append({"n": n, "off": (round((ax - gx) / metre * 100), round((ay - gy) / metre * 100)), "tall": height(al) / height(ga), "extra": extra - gextra, **cut(rgb, al, fx, fy, None if use_guide else s["glow"], METRE / metre)})
        first += cols * rows
    return out


def check(name, to):
    """見本（左）と絵（右）を、ゲームと同じ秒で並べて動かす。まだ無いコマは、マネキンをうすく出す"""
    s, to = SETS[name], Path(to)
    to.mkdir(parents=True, exist_ok=True)
    art, guide = {o["n"]: o for o in sheets(s)}, {o["n"]: o for o in sheets(s, True)}
    print("番号  見本からのずれ（横・縦のセンチ）  背の高さ（見本＝1）  離れた物の数の差")
    for n, o in art.items():
        print(f"{n:3}  {o['off'][0]:+4} {o['off'][1]:+4}  {o['tall']:.2f}  {o['extra']:+d}" + ("  ←見る" if abs(o["tall"] - 1) > 0.08 or o["extra"] or max(map(abs, o["off"])) > 12 else ""))
    src = (ROOT / s["guide"] / "src/guides.mjs").as_uri()
    d = json.loads(subprocess.run(["node", "--input-type=module", "-e", f"const m=await import('{src}');console.log(JSON.stringify([m.FRAMES,m.PLAY]))"], check=True, capture_output=True, text=True).stdout)
    num, k = {}, 0
    for m, ts in enumerate(d[0]):
        for t in ts:
            k += 1
            num[m, t] = k
    size, org, i, done = (1160, 780), (330, 730), 0, {}

    def shot(n):
        """左に見本、右に絵。同じコマは一度だけ作る"""
        if n not in done:
            im = Image.new("RGB", (size[0] * 2, size[1]), (46, 40, 56))
            for x, o in ((0, guide[n]), (size[0], art.get(n))):
                q = o or guide[n]
                a = q["im"].getchannel("A").point(lambda v: v if o else v // 4)
                im.paste(q["im"].convert("RGB"), (round(x + org[0] - q["ox"]), round(org[1] - q["oy"])), a)
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=92)
            done[n] = buf.getvalue()
        return done[n]

    with tempfile.TemporaryDirectory() as tmp:
        for play in d[1]:
            if not any(num[m, t] in art for _, m, t in play if (m, t) != (0, 0)):
                continue
            for slow in (1, 1, 4):
                for f in range(int((play[-1][0] + 0.6) * 30) * slow):
                    n = next(num[m, t] for a, m, t in reversed(play) if a <= f / 30 / slow + 1e-6)
                    Path(tmp, f"{i:05}.jpg").write_bytes(shot(n))
                    i += 1
        if not i:
            sys.exit("動かせる絵がまだ無い")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "30", "-i", f"{tmp}/%05d.jpg", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-movflags", "+faststart", str(to / f"{name}_check.mp4")], check=True)
    print(to / f"{name}_check.mp4", f"{i / 30:.1f}秒")


if __name__ == "__main__":
    check(sys.argv[1], sys.argv[2])
