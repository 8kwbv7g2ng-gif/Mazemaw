#!/usr/bin/env python3
"""横向きの12枚の絵（kiri-side.webp）から、くないを握った手と、腰に差したくないを切り出す。
使い方：python3 Tools/prototype-kiri-motion/make-grips.py （要 Pillow・NumPy）
出力：grips.webp・grips.json（同じフォルダ）。座標は src/client/art/kiri_rig.json と同じ 260×380 の枠の細かさ"""
import json, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
K, PAD = 1 / 0.392, 10            # K＝座標1あたりの画素数（tools/make-rig-art.py と同じ）、PAD＝光がはみ出す分の余白
CELLS = {5: (644, 1275), 6: (1205, 1377), 7: (56, 2383), 10: (56, 3491)}      # 使うコマの、一覧の中での左上

# wrist＝手首、arm＝ひじから先の向き（度。0＝右、＋＝時計回り）、size＝絵の1画素が座標いくつ分か。コマごとに体の大きさが違うので、手の大きさがそろう値にした
GRIPS = {
    "grip-up": {"cell": 5, "wrist": (347, 222), "arm": -52, "size": 0.64,      # 手前の手：上げているとき
        "poly": [(346, 215), (352, 206), (363, 190), (378, 187), (378, 174), (415, 142), (418, 146), (400, 186), (388, 197), (390, 206), (380, 216), (367, 228), (365, 234), (358, 238), (352, 236), (350, 231), (351, 226), (346, 222)]},
    "grip-down": {"cell": 10, "wrist": (392, 521), "arm": 50, "size": 0.55,    # 手前の手：前や下へ伸ばすとき
        "poly": [(386, 524), (394, 517), (400, 517), (419, 540), (420, 561), (417, 566), (432, 574), (457, 632), (451, 633), (408, 588), (406, 570), (384, 560), (383, 548), (374, 542), (374, 533), (380, 530), (383, 528)]},
    "grip-back": {"cell": 6, "wrist": (461, 316), "arm": 38, "size": 0.55,     # 奥の手
        "poly": [(454, 318), (460, 311), (466, 308), (471, 311), (493, 327), (493, 347), (512, 355), (547, 401), (542, 402), (496, 372), (488, 355), (483, 354), (466, 352), (454, 337), (454, 332), (444, 332), (438, 322), (440, 316), (447, 316), (453, 320)]},
}

def key(im):
    """緑の背景を消し、ふちに混ざった緑を引く"""
    f = np.asarray(im.convert("RGB")).astype(np.float32)
    bg = np.median(f[:20].reshape(-1, 3), axis=0); strong = bg[1] - max(bg[0], bg[2])
    alpha = np.clip((0.78 - (f[..., 1] - np.maximum(f[..., 0], f[..., 2])) / strong) / 0.6, 0, 1); a = alpha[..., None]
    c = np.where(a > 0.02, (f - bg * (1 - a)) / np.maximum(a, 0.02), 0)
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0] * 0.8, c[..., 2]))
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), alpha * 255]).astype(np.uint8), "RGBA")

def cut(im, poly):
    m = Image.new("L", im.size); ImageDraw.Draw(m).polygon(poly, fill=255); m = m.filter(ImageFilter.GaussianBlur(0.6))
    o = im.copy(); o.putalpha(Image.fromarray(np.minimum(np.asarray(m), np.asarray(im.getchannel("A"))))); return o

sheet = Image.open(HERE / "kiri-side.webp").convert("RGB")
cells = {n: key(sheet.crop((x, y, x + (558 if n == 6 else 504), y + (694 if n == 6 else 898)))) for n, (x, y) in CELLS.items()}
parts = []
def add(name, im, size, x, y, **more):
    """im を size 倍で置く。x・y は、im の左上が来る座標"""
    w, h = im.width * size, im.height * size
    im = im.resize((round(w * K), round(h * K)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2)); p = round(PAD * K)
    box = Image.new("RGBA", (im.width + p * 2, im.height + p * 2)); box.paste(im, (p, p))
    parts.append({"n": name, "x": x - PAD, "y": y - PAD, "w": box.width / K, "h": box.height / K, "im": box, **more})

for name, g in GRIPS.items():
    c = cut(cells[g["cell"]], g["poly"]); x0, y0, x1, y1 = c.getbbox(); s = g["size"]
    a = (g["wrist"][0] * s, g["wrist"][1] * s); r = math.radians(g["arm"])
    add(name, c.crop((x0, y0, x1, y1)), s, x0 * s, y0 * s, a=a, b=(a[0] + math.cos(r) * 24, a[1] + math.sin(r) * 24))

# 腰に差したくない：輪は7枚目、刃は10枚目から。握りは、布を巻いた模様を描く。刃を上にして組み、あとで回す
ring = cut(cells[7], [(99, 503), (114, 503), (115, 516), (111, 520), (99, 520)]); ring = ring.crop(ring.getbbox()).resize((60, 60), Image.LANCZOS)
blade = cut(cells[10], [(411, 566), (417, 566), (432, 574), (457, 632), (451, 633), (408, 588)]).crop((400, 555, 465, 640))
blade = blade.resize((blade.width * 4, blade.height * 4), Image.LANCZOS).rotate(-37, expand=True, resample=Image.BICUBIC); blade = blade.crop(blade.getbbox())
W, HL = 120, 96; whole = Image.new("RGBA", (W, 50 + HL + blade.height)); d = ImageDraw.Draw(whole)
whole.alpha_composite(blade, ((W - blade.width) // 2, 50 + HL - 8)); d.rectangle((W // 2 - 11, 46, W // 2 + 11, 50 + HL), fill=(116, 96, 84, 255), outline=(26, 22, 24, 255), width=4)
for y in range(54, 50 + HL - 6, 13): d.line((W // 2 - 8, y + 6, W // 2 + 8, y), fill=(62, 50, 46, 255), width=4)
whole.alpha_composite(ring, ((W - 60) // 2, 0))
for name, x, y, turn in [("kunai-front", 143, 181, -24), ("kunai-back", 196, 160, 22)]:      # x・y＝輪の中心が来る所、turn＝＋で刃先が右へ
    im = Image.new("RGBA", (whole.height * 2, whole.height * 2)); im.paste(whole, (whole.height - W // 2, whole.height - 30))
    im = im.rotate(turn, resample=Image.BICUBIC); bx = im.getbbox(); s = 0.55 / 4
    add(name, im.crop(bx), s, x + (bx[0] - whole.height) * s, y + (bx[1] - whole.height) * s)

WIDTH = 1024; x = y = row = 0
for p in parts:
    if x + p["im"].width > WIDTH: x, y, row = 0, y + row, 0
    p["at"] = (x, y); x += p["im"].width; row = max(row, p["im"].height)
H = -(-(y + row) // 4) * 4; out = Image.new("RGBA", (WIDTH, H))
for p in parts: out.paste(p["im"], p["at"])
out.save(HERE / "grips.webp", quality=90, method=6)
r2 = lambda v: [round(q, 2) for q in v]
(HERE / "grips.json").write_text(json.dumps({"size": [WIDTH, H], "parts": [{"n": p["n"], **{k: round(p[k], 2) for k in "xywh"}, "px": [*p["at"], p["im"].width, p["im"].height], **({"a": r2(p["a"]), "b": r2(p["b"])} if "a" in p else {})} for p in parts]}, indent=1) + "\n")
print((WIDTH, H), [p["n"] for p in parts])
