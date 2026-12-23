"""コマ送りの絵を作る。Muse が描いた2枚（1枚に2×2の4コマ、緑の背景）から、使うコマを切り抜いて1枚にまとめる。
使い方：python3 tools/make-frame-art.py noa   （numpy と Pillow が要る）
出力：src/client/art/<名前>_frames.webp と .json。どのコマも、左の足（後ろ足）の接地した所を原点にそろえる。だから、コマが変わっても足がすべらない
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SETS = {
    # use：使うコマ（1〜8）。1・2番は足の形が見本とちがうので使わない
    "noa": {"src": ["noa_attack_a", "noa_attack_b"], "use": [3, 4, 5, 6, 7, 8], "glow": (111, 156, 255)},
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
        glow = Image.new("RGBA", body.size, s["glow"] + (0,))
        glow.putalpha(body.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.55)))
        glow.alpha_composite(body)
        out.append({"n": n, "im": glow, "ox": fx - x0, "oy": fy - y0})
        print(n, body.size, "足", round(fx), round(fy))
    # 横に3つずつ並べる
    rows = [out[i:i + 3] for i in range(0, len(out), 3)]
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
    main(sys.argv[1])
