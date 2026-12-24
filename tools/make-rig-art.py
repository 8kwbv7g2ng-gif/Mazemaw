#!/usr/bin/env python3
"""腕と足を開いた1枚の絵（緑背景）と、手・布の絵から、骨組みで動かすための部品の詰め合わせを作る。
使い方：python3 tools/make-rig-art.py kiri （要 Pillow・NumPy）
もとの絵：Tools/character-src/<id>_body.webp・<id>_extra.webp（同じ名前の絵が repaint/ にあれば、塗り直したそちらを使う。Tools/draw-stand/README.md）
出力：src/client/art/<id>_rig.webp（部品）、<id>_glow.webp（後ろの光。半分の細かさ）、<id>_rig.json
切り分ける線は、もとの絵の画素の座標。出力の座標は 260×380 の枠（足もと y=357）"""
import json, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAD, WIDTH = 10, 1024              # PAD＝光がはみ出す分の余白（出力の座標）
GLOW_BLUR, GLOW_ALPHA = 4, 0.6

CHARS = {"kiri": {
    "glow": "#e0a048", "knife": True, "scale": 0.392, "origin": (945, 997), "to": (163, 357),      # もとの絵の origin が、出力の to に来る
    # 帯・小物・布で隠れたズボンを描き足す範囲
    "coat": [("up", [(890, 506), (918, 510), (945, 516), (965, 526), (998, 526), (1005, 518), (1019, 510), (1036, 510), (1036, 566), (890, 566)]), ("down", [(880, 331), (886, 316), (905, 296), (1000, 296), (1012, 330), (1002, 354), (992, 370), (974, 379), (960, 375), (942, 364), (922, 350), (902, 337)])],
    "under": [[(860, 480), (1060, 480), (1060, 576), (1032, 592), (1014, 592), (1006, 572), (1008, 640), (1000, 662), (984, 656), (974, 672), (954, 668), (952, 640), (940, 644), (900, 630), (904, 584), (860, 580)]],
    "parts": {
        "pelvis": {"src": "under", "poly": [(884, 545), (1036, 545), (1030, 610), (990, 668), (958, 700), (930, 668), (890, 610)]},
        "leg-back": {"src": "under", "poly": [(957, 714), (959, 660), (961, 590), (1044, 590), (1060, 720), (1060, 780), (1100, 940), (1100, 1000), (970, 1000), (955, 780)], "caps": [(1002, 590, 42)]},
        "leg-front": {"src": "under", "poly": [(957, 716), (961, 660), (960, 590), (874, 590), (840, 740), (850, 800), (825, 1000), (915, 1000), (945, 790)], "caps": [(917, 590, 43)]},
        "arm-back": {"poly": [(1020, 344), (1040, 344), (1100, 440), (1166, 548), (1158, 556), (1134, 573), (1040, 482), (1020, 456)], "caps": [(1024, 386, 32)]},
        "hand-back": {"poly": [(1125, 575), (1162, 552), (1200, 570), (1200, 630), (1130, 630)]},
        # 前に垂れた布は、左右2枚に分ける
        "sash-l": {"only": "orange", "poly": [(955, 562), (981, 562), (981, 600), (980, 634), (972, 670), (954, 664)]},
        "sash-r": {"only": "orange", "poly": [(976, 562), (1006, 562), (1008, 640), (1000, 660), (984, 654), (977, 630)]},
        # 頭は、毛先を抜いた残り。前髪の下には、影になった肌を描いておく
        "head": {"poly": [(850, 150), (1050, 150), (1050, 285), (1003, 296), (992, 309), (975, 314), (950, 307), (926, 299), (914, 299), (904, 290), (850, 285)], "neck": [(926, 270), (985, 270), (984, 345), (930, 345)],
                 "skin": [(958, 238), (973, 231), (985, 224), (990, 230), (982, 240), (974, 244), (957, 247), (950, 252), (945, 260), (944, 268), (940, 264), (944, 250)],
                 "erase": [[(850, 150), (930, 150), (928, 184), (912, 196), (906, 214), (904, 240), (907, 258), (914, 266), (916, 280), (926, 288), (926, 300), (850, 300)],
                           [(926, 150), (948, 150), (946, 175), (928, 184)], [(1009, 190), (1040, 200), (1040, 290), (1000, 290), (1002, 262), (1006, 235)]]},
        "hair-nape": {"feather": 2, "poly": [(888, 262), (900, 244), (917, 243), (918, 264), (926, 274), (929, 288), (922, 300), (908, 298), (894, 288)]},
        "hair-l3": {"feather": 6, "poly": [(866, 234), (895, 229), (930, 230), (934, 244), (916, 244), (916, 262), (904, 262), (884, 270), (866, 258)]},
        "hair-l2": {"feather": 6, "poly": [(866, 205), (900, 208), (940, 205), (940, 238), (898, 241), (888, 228), (866, 220)]},
        "hair-l1": {"feather": 6, "poly": [(878, 212), (878, 188), (910, 166), (930, 174), (950, 188), (944, 216), (908, 222), (892, 214)]},
        "hair-top": {"feather": 6, "poly": [(920, 158), (950, 158), (972, 172), (966, 198), (932, 202), (920, 186)]},
        "hair-r": {"only": "hair", "feather": 3, "poly": [(980, 184), (1012, 190), (1034, 250), (1034, 290), (999, 290), (999, 262), (996, 240), (988, 214)]},
        "hair-bang": {"only": "hair", "feather": 5, "poly": [(934, 222), (958, 200), (982, 196), (994, 208), (993, 229), (984, 236), (977, 242), (969, 243), (957, 246), (950, 252), (938, 268), (932, 246)]},
        "lids": {"lids": [[(947, 253), (951, 248), (960, 248), (969, 252), (975, 259), (968, 264), (957, 263), (950, 259)], [(985, 257), (989, 253), (997, 252), (1001, 256), (1001, 262), (994, 266), (987, 263)]]},
        # 上着。襟巻きの下と帯の下には、まわりの布の柄を描き足す
        "torso": {"src": "coat", "poly": [(896, 312), (930, 306), (985, 306), (1006, 326), (1034, 346), (1030, 400), (1023, 452), (1026, 512), (1026, 562), (905, 562), (902, 497), (879, 427), (869, 400), (864, 350), (880, 326)]},
        "scarf": {"poly": [(896, 286), (912, 300), (926, 298), (950, 306), (975, 312), (992, 298), (1004, 304), (1010, 326), (1016, 336), (1006, 356), (996, 374), (976, 383), (958, 379), (940, 368), (920, 354), (900, 340), (884, 334), (874, 330), (882, 316), (897, 308)]},
        "belt": {"poly": [(900, 508), (918, 506), (930, 511), (945, 510), (947, 517), (964, 522), (971, 523), (983, 519), (996, 522), (1003, 514), (1018, 505), (1027, 512), (1026, 556), (1003, 561), (996, 566), (983, 568), (970, 564), (962, 576), (940, 570), (902, 560)]},
        "bag-front": {"poly": [(922, 558), (958, 558), (962, 580), (956, 600), (951, 620), (942, 639), (936, 640), (903, 622), (902, 612), (910, 590), (913, 573)]},
        "bag-side": {"poly": [(888, 500), (897, 503), (908, 496), (918, 505), (926, 512), (922, 535), (915, 562), (909, 580), (898, 577), (886, 575), (872, 563), (869, 540), (880, 518)]},
        "bag-strap": {"poly": [(1014, 538), (1024, 534), (1031, 583), (1027, 589), (1020, 588), (1015, 558)]},
        "bag-back": {"poly": [(1019, 511), (1034, 513), (1048, 565), (1044, 571), (1028, 575), (1024, 552), (1020, 530)]},
        "hand-front": {"poly": [(700, 556), (728, 546), (766, 560), (770, 630), (700, 630)]},
        "arm-front": {"poly": [(880, 334), (850, 334), (720, 530), (724, 549), (741, 552), (762, 565), (800, 540), (884, 430), (900, 400)], "caps": [(873, 374, 37)]},
        # 2枚目の絵。at＝もとの点 → 出力の座標、size＝縮め方
        "cloth-a": {"src": "extra", "poly": [(150, 140), (495, 140), (470, 330), (420, 480), (330, 720), (180, 920), (150, 920)], "size": 0.225, "at": ((470, 185), (137, 96))},
        "cloth-b": {"src": "extra", "poly": [(330, 1010), (500, 480), (495, 330), (560, 170), (650, 170), (610, 700), (540, 850), (400, 1010)], "size": 0.225, "at": ((610, 195), (143, 99))},
    },
}}

def key(path):
    """緑の背景を消す。ふちに残った黄緑は、もとの金色へ寄せる"""
    f = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    bg = np.median(f[:20].reshape(-1, 3), axis=0); strong = bg[1] - max(bg[0], bg[2])
    alpha = np.clip((0.8 - (f[..., 1] - np.maximum(f[..., 0], f[..., 2])) / strong) / 0.72, 0, 1); a = alpha[..., None]
    c = np.where(a > 0.02, (f - bg * (1 - a)) / np.maximum(a, 0.02), 0)
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0] * 0.8, c[..., 2]))
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), alpha * 255]).astype(np.uint8), "RGBA")

def shape(size, polys, caps=()):
    m = Image.new("L", size); d = ImageDraw.Draw(m)
    for p in polys: d.polygon(p, fill=255)
    for x, y, r in caps: d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    return m

def fill_under(im, polys, up=False):
    """隠れた所を、同じ列のすぐ下（up なら、すぐ上）の柄を上下に返して埋める"""
    if up:
        h = im.height - 1
        return fill_under(im.transpose(Image.FLIP_TOP_BOTTOM), [[(x, h - y) for x, y in p] for p in polys]).transpose(Image.FLIP_TOP_BOTTOM)
    a = np.asarray(im).copy(); m = np.asarray(shape(im.size, polys)) > 0
    for x in np.where(m.any(0))[0]:
        ys = np.where(m[:, x])[0]; low = ys[-1] + 1
        n = 0
        while low + n < a.shape[0] - 1 and a[low + n, x, 3] > 250 and n < 70: n += 1
        if n < 8: a[ys, x] = 0; continue
        for y in ys:
            k = (low - 1 - y) % (2 * n)
            a[y, x] = a[low + (k if k < n else 2 * n - 1 - k), x]
    return Image.fromarray(a, "RGBA")

def knife(k):
    """小刀（右向き。握りの真ん中が原点）。絵が届くまでの仮の形。k＝出力の座標1あたりの画素数"""
    s = k * 4; W, H = 66, 16; ox, oy = 14, 8                              # 原点は、画像の左上から (14, 8)
    im = Image.new("RGBA", (round(W * s), round(H * s))); d = ImageDraw.Draw(im)
    P = lambda pts: [((x + ox) * s, (y + oy) * s) for x, y in pts]
    line, w = (24, 20, 22, 255), round(1.1 * s)
    back = [(8 + t * 40, -2.7 - 2.6 * (t ** 2.2)) for t in np.linspace(0, 1, 24)]              # 峰は少し反る
    edge = [(48 - t * 40, -5.2 + 8.0 * min(1, (t * 3.2) ** 0.6)) for t in np.linspace(0, 1, 40)]
    d.polygon(P(back + edge), fill=(120, 128, 142, 255))
    d.polygon(P([(x, y + 1.9) for x, y in back] + edge), fill=(206, 214, 222, 255))            # 刃の側は明るい
    d.line(P(back + edge + back[:1]), fill=line, width=w, joint="curve")
    d.rounded_rectangle((*P([(-11, -2.6)])[0], *P([(8, 2.6)])[0]), radius=1.6 * s, fill=(74, 40, 28, 255), outline=line, width=w)
    for x in range(-8, 7, 4): d.line(P([(x, -2), (x + 2.6, 2)]), fill=(168, 112, 48, 255), width=round(0.9 * s))
    d.rounded_rectangle((*P([(6.8, -4.6)])[0], *P([(9.4, 4.6)])[0]), radius=0.8 * s, fill=(190, 138, 58, 255), outline=line, width=w)
    return im.resize((round(W * k), round(H * k)), Image.LANCZOS), -ox, -oy

cid = sys.argv[1]; C = CHARS[cid]
SRC = ROOT / "Tools/character-src"
src = {n: key(next(p for p in (SRC / "repaint" / f"{cid}_{n}.webp", SRC / f"{cid}_{n}.webp") if p.exists())) for n in ("body", "extra")}
src["under"] = fill_under(src["body"], C["under"])
src["coat"] = src["body"]
for way, poly in C["coat"]: src["coat"] = fill_under(src["coat"], [poly], way == "up")
K = 1 / C["scale"]                 # 出力の座標1あたりの画素数。体の絵は、もとの細かさのまま使う
pad = round(PAD * K); parts = []
for name, p in C["parts"].items():
    im = src[p.get("src", "body")]
    if "lids" in p:                                                       # 閉じたまぶた：肌の色と、下のまつ毛の線
        cut = Image.new("RGBA", im.size); d = ImageDraw.Draw(cut)
        for q in p["lids"]: d.polygon(q, fill=(238, 180, 112, 255)); d.line(q[4:], fill=(44, 26, 24, 255), width=2, joint="curve")
        cut = cut.filter(ImageFilter.GaussianBlur(0.4)); p = {**p, "poly": [(0, 0), (im.width, 0), (im.width, im.height), (0, im.height)]}; im = cut
    m = shape(im.size, [p["poly"]], p.get("caps", ()))
    if "feather" in p:                                                    # 毛束の内側は、頭となじむように薄くしていく（外側は背景なので、薄くならない）
        near = Image.composite(Image.new("L", im.size, 255), im.getchannel("A").point(lambda v: 255 if v < 128 else 0), m)
        soft = near.filter(ImageFilter.MinFilter(p["feather"] * 2 + 1)).filter(ImageFilter.GaussianBlur(p["feather"] / 2)); m = Image.fromarray(np.minimum(np.asarray(soft), np.asarray(m)))
    m = m.filter(ImageFilter.GaussianBlur(0.7))
    cut = im.copy(); cut.putalpha(Image.fromarray(np.minimum(np.asarray(m), np.asarray(im.getchannel("A")))))
    if p.get("only") == "hair":                                            # 髪の色だけ残し、肌と目を抜く
        c = np.asarray(im).astype(int); o = Image.fromarray((((c[..., 0] < 150) & (c[..., 2] < 90)) | (np.asarray(im)[..., 3] < 200) | (np.indices(c.shape[:2])[0] < 222)).astype(np.uint8) * 255)
        cut.putalpha(Image.fromarray(np.minimum(np.asarray(o.filter(ImageFilter.GaussianBlur(0.7))), np.asarray(cut.getchannel("A")))))
    if p.get("only") == "orange":                                          # 布の色とその縁取りだけ残し、後ろのズボンを抜く
        c = np.asarray(im).astype(int); o = Image.fromarray(((c[..., 0] > 95) & (c[..., 0] - c[..., 2] > 45)).astype(np.uint8) * 255)
        o = o.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.7)); cut.putalpha(Image.fromarray(np.minimum(np.asarray(o), np.asarray(cut.getchannel("A")))))
    if "erase" in p:
        d = ImageDraw.Draw(cut); d.polygon(p["skin"], fill=(214, 146, 88, 255))
        gone = shape(im.size, p["erase"]).filter(ImageFilter.GaussianBlur(0.7)); cut.putalpha(Image.fromarray(np.minimum(255 - np.asarray(gone), np.asarray(cut.getchannel("A")))))
    if "neck" in p:
        n = Image.new("RGBA", im.size); ImageDraw.Draw(n).polygon(p["neck"], fill=(38, 34, 37, 255)); n.alpha_composite(cut); cut = n
    x0, y0, x1, y1 = cut.getbbox(); cut = cut.crop((x0, y0, x1, y1))
    s = p.get("size", C["scale"]); (ox, oy), (tx, ty) = p.get("at", (C["origin"], C["to"]))
    w, h = (x1 - x0) * s, (y1 - y0) * s
    cut = cut.resize((max(1, round(w * K)), max(1, round(h * K))), Image.LANCZOS)
    box = Image.new("RGBA", (cut.width + pad * 2, cut.height + pad * 2)); box.paste(cut, (pad, pad))
    parts.append({"n": name, "x": (x0 - ox) * s + tx - PAD, "y": (y0 - oy) * s + ty - PAD, "w": box.width / K, "h": box.height / K, "im": box})
if C.get("knife"):
    im, kx, ky = knife(K)
    box = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2)); box.paste(im, (pad, pad))
    parts.append({"n": "knife-front", "x": kx - PAD, "y": ky - PAD, "w": box.width / K, "h": box.height / K, "im": box})
x = y = row = 0
for p in sorted(parts, key=lambda p: -p["im"].height):                     # 背の高い順に、左から詰める
    if x + p["im"].width > WIDTH: x, y, row = 0, y + row, 0
    p["at"] = (x, y); x += p["im"].width; row = max(row, p["im"].height)
H = -(-(y + row) // 4) * 4
sheet, glow = Image.new("RGBA", (WIDTH, H)), Image.new("L", (WIDTH, H))
for p in parts:
    sheet.paste(p["im"], p["at"])
    glow.paste(p["im"].getchannel("A").filter(ImageFilter.GaussianBlur(GLOW_BLUR * K)), p["at"])
out = ROOT / "src/client/art"
sheet.save(out / f"{cid}_rig.webp", quality=86, method=6)
g = Image.new("RGBA", (WIDTH, H), C["glow"]); g.putalpha(glow.point(lambda v: int(v * GLOW_ALPHA)))
g.resize((WIDTH // 2, H // 2), Image.LANCZOS).save(out / f"{cid}_glow.webp", quality=60, method=6)
for p in [p for p in parts if p["n"] == "knife-front"]: parts.append({**p, "n": "knife-back"})      # 2本目は、同じ絵を使う
info = {"parts": [{"n": p["n"], **{k: round(p[k], 2) for k in "xywh"},
                   "uv": [round(v, 5) for v in (p["at"][0] / WIDTH, p["at"][1] / H, p["im"].width / WIDTH, p["im"].height / H)]} for p in parts]}
(out / f"{cid}_rig.json").write_text(json.dumps(info, indent=1) + "\n")
for f in ("rig.webp", "glow.webp", "rig.json"): print(f, (out / f"{cid}_{f}").stat().st_size // 1024, "KB")
print((WIDTH, H), [p["n"] for p in parts])
