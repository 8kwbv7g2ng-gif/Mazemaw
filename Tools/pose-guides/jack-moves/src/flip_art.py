"""1枚ずつ切りかえる絵（src/client/flip.ts）の仕上げ：ふちに光を付け、1枚にまとめ、足の裏の場所を測る。build-hand.py から読む"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[4]


def halo(body, color):
    """体のふちに、キャラの色のうすい光を付ける（暗い背景で形が見えるように）"""
    glow = Image.new("RGBA", body.size, color + (0,))
    glow.putalpha(body.getchannel("A").filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.55)))
    glow.alpha_composite(body)
    return glow


def feet(im, ox, oy):
    """足の裏の場所 [後ろ足の x, 前の足の x, 前の足の y]。足もとの影（src/client/hero.ts）に使う。床の近くの34画素で、左のかたまりが後ろ足、右が前の足"""
    on = np.asarray(im)[..., 3] > 200
    xs = np.where(on[round(oy) - 34:].any(0))[0]
    foot = [q for q in np.split(xs, np.where(np.diff(xs) > 6)[0] + 1) if len(q) >= 8]
    assert len(foot) == 2, foot
    y = np.where(on[:, foot[1][0]:foot[1][-1] + 1].any(1))[0].max()
    return [round(float(foot[0].mean() - ox)), round(float(foot[1].mean() - ox)), round(float(y - oy))]


def pack(name, out, cols, extra=None, gap=0):
    """横に cols ずつ並べて、1枚の画像と、それぞれの場所（JSON）にする"""
    rows = [out[i:i + cols] for i in range(0, len(out), cols)]
    W = max(sum(o["im"].width + gap for o in r) for r in rows)
    H = sum(max(o["im"].height for o in r) + gap for r in rows)
    atlas = Image.new("RGBA", (W, H))
    y, js = 0, {}
    for r in rows:
        x = 0
        for o in r:
            atlas.paste(o["im"], (x, y))
            js[str(o["n"])] = [x, y, o["im"].width, o["im"].height, round(o["ox"], 1), round(o["oy"], 1)]
            x += o["im"].width + gap   # gap＝となりの絵の色が、ふちににじまないためのすき間
        y += max(o["im"].height for o in r) + gap
    art = ROOT / "src/client/art"
    atlas.save(art / f"{name}_frames.webp", quality=84, method=6)
    (art / f"{name}_frames.json").write_text(json.dumps({"size": [W, H], "frames": js, **(extra or {})}, separators=(",", ":")) + "\n")
    print(W, H, (art / f"{name}_frames.webp").stat().st_size)
    return atlas
