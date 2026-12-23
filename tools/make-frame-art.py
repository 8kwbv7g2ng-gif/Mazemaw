"""コマ送りの絵を作る。Muse が描いた2枚（1枚に2×2の4コマ、緑の背景）から、使うコマを切り抜いて1枚にまとめる。
使い方：python3 tools/make-frame-art.py noa   （numpy と Pillow が要る）
もう1つの形：背景を消し終えた、升目の並び（ジャック。Tools/pose-guides/jack-moves/src/build-idle.py が作る）も、そのまま使える
出力：src/client/art/<名前>_frames.webp と .json。どのコマも、左の足（後ろ足）の接地した所を原点にそろえる。だから、コマが変わっても足がすべらない
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SETS = {
    # use：使うコマ（1〜8）。1・2番は足の形が見本とちがうので使わない
    "noa": {"src": ["noa_attack_a", "noa_attack_b"], "use": [3, 4, 5, 6, 7, 8], "glow": (111, 156, 255)},
}
# 背景を消し終えた絵。cell＝1コマの大きさ、cols＝横の数、at＝左の足の接地した所（どのコマも同じ）、scale＝縮める割合（画面では約130の高さで出すので、これで足りる）、coin＝飛んでいるコインのもと [コマ, 中心 x, y, 半径 x, y]
CUT = {
    "jack": {"src": "jack_idle_24", "cell": 560, "cols": 6, "count": 24, "at": (228, 545), "scale": 0.75, "glow": (134, 158, 84), "coin": [23, 400.5, 96, 8.5, 10.5]},
}
PAD = 16


def key(im):
    """緑の背景を消す。ふちに残る緑も、赤と青の強い方まで下げて消す"""
    a = np.asarray(im.convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    hi = np.maximum(r, b)
    al = 1 - np.clip((g - hi - 24) / 120, 0, 1)
    g2 = np.minimum(g, hi)
    rgb = np.stack([r, g2, b], -1)
    return rgb, al


def biggest(m):
    """一番大きいかたまりだけを残す（小さなごみを消す）。1画素のすき間はつながっているとみなす"""
    im = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    on = np.asarray(im) > 0
    lab = np.zeros(on.shape, int)
    best, size, n = 0, 0, 0
    for y, x in zip(*np.where(on)):
        if lab[y, x]:
            continue
        n += 1
        st, c = [(y, x)], 0
        lab[y, x] = n
        while st:
            j, i = st.pop()
            c += 1
            for q, p in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= q < on.shape[0] and 0 <= p < on.shape[1] and on[q, p] and not lab[q, p]:
                    lab[q, p] = n
                    st.append((q, p))
        if c > size:
            best, size = n, c
    return lab == best


def halo(body, color):
    """体のふちに、キャラの色のうすい光を付ける（暗い背景で形が見えるように）"""
    glow = Image.new("RGBA", body.size, color + (0,))
    glow.putalpha(body.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.55)))
    glow.alpha_composite(body)
    return glow


def coin(im, cx, cy, rx, ry):
    """持っているコインを、1枚の丸いコインにする。下は指で隠れているので、上半分を半回転させて使う"""
    k = 4
    c = im.crop((round(cx - rx), round(cy - ry), round(cx + rx), round(cy + ry))).resize((44 * k, 44 * k), Image.LANCZOS)
    c.paste(c.rotate(180).crop((0, 24 * k, 44 * k, 44 * k)), (0, 24 * k))
    m = Image.new("L", c.size)
    ImageDraw.Draw(m).ellipse([0, 0, c.width - 1, c.height - 1], fill=255)
    c.putalpha(m)
    return c.resize((22, 22), Image.LANCZOS)


def cut(name):
    s = CUT[name]
    im = Image.open(ROOT / "Tools/character-src" / f"{s['src']}.webp").convert("RGBA")
    n, k, out = s["cell"], s["scale"], []
    for i in range(s["count"]):
        x, y = i % s["cols"] * n, i // s["cols"] * n
        c = im.crop((x, y, x + n, y + n)).resize((round(n * k), round(n * k)), Image.LANCZOS)
        x0, y0, x1, y1 = c.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
        box = (x0 - PAD, y0 - PAD, x1 + PAD, y1 + PAD)
        out.append({"n": i + 1, "im": halo(c.crop(box), s["glow"]), "ox": s["at"][0] * k - box[0], "oy": s["at"][1] * k - box[1]})
    f, *c = s["coin"]
    x, y = (f - 1) % s["cols"] * n, (f - 1) // s["cols"] * n
    o = coin(im.crop((x, y, x + n, y + n)), *c)
    out.append({"n": "coin", "im": o, "ox": o.width / 2, "oy": o.height / 2})
    pack(name, out, 6)


def main(name):
    s = SETS[name]
    cells = []
    for f in s["src"]:
        im = Image.open(ROOT / "Tools/character-src" / f"{f}.webp")
        w, h = im.width // 2, im.height // 2
        cells += [im.crop((q % 2 * w, q // 2 * h, q % 2 * w + w, q // 2 * h + h)) for q in range(4)]
    out = []
    for n in s["use"]:
        rgb, al = key(cells[n - 1])
        al = al * biggest(al > 0.5)
        ys, xs = np.where(al > 0.5)
        # 後ろ足：下の 22 画素にある、一番左のかたまり
        low = np.where((al[ys.max() - 60:ys.max() + 1] > 0.5).any(0))[0]
        gap = np.where(np.diff(low) > 6)[0]
        foot = low[: gap[0] + 1] if len(gap) else low
        fx = float(foot.mean())
        fy = float(np.where((al[:, foot[0]:foot[-1] + 1] > 0.5).any(1))[0].max())
        x0, x1, y0, y1 = xs.min() - PAD, xs.max() + PAD + 1, ys.min() - PAD, ys.max() + PAD + 1
        big = np.zeros((y1 - y0, x1 - x0, 4))
        sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(al.shape[1], x1), min(al.shape[0], y1)
        big[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, :3] = rgb[sy0:sy1, sx0:sx1]
        big[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0, 3] = al[sy0:sy1, sx0:sx1] * 255
        body = Image.fromarray(big.clip(0, 255).astype(np.uint8), "RGBA")
        out.append({"n": n, "im": halo(body, s["glow"]), "ox": fx - x0, "oy": fy - y0})
        print(n, body.size, "足", round(fx), round(fy))
    return pack(name, out, 3)


def pack(name, out, cols):
    """横に cols ずつ並べて、1枚の画像と、それぞれの場所（JSON）にする"""
    rows = [out[i:i + cols] for i in range(0, len(out), cols)]
    W = max(sum(o["im"].width for o in r) for r in rows)
    H = sum(max(o["im"].height for o in r) for r in rows)
    atlas = Image.new("RGBA", (W, H))
    y, js = 0, {}
    for r in rows:
        x = 0
        for o in r:
            atlas.paste(o["im"], (x, y))
            js[str(o["n"])] = [x, y, o["im"].width, o["im"].height, round(o["ox"], 1), round(o["oy"], 1)]
            x += o["im"].width
        y += max(o["im"].height for o in r)
    art = ROOT / "src/client/art"
    atlas.save(art / f"{name}_frames.webp", quality=84, method=6)
    (art / f"{name}_frames.json").write_text(json.dumps({"size": [W, H], "frames": js}, separators=(",", ":")) + "\n")
    print(W, H, (art / f"{name}_frames.webp").stat().st_size)
    return atlas


if __name__ == "__main__":
    (cut if sys.argv[1] in CUT else main)(sys.argv[1])
