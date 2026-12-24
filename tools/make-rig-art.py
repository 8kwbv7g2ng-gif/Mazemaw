#!/usr/bin/env python3
"""腕と足を開いた1枚の絵（緑背景）と、手・布の絵から、骨組みで動かすための部品の詰め合わせを作る。
使い方：python3 tools/make-rig-art.py kiri （要 Pillow・NumPy・SciPy）
もとの絵：Tools/character-src/<id>_body.webp・<id>_extra.webp（同じ名前の絵が repaint/ にあれば、塗り直したそちらを使う。Tools/draw-stand/README.md）
出力：src/client/art/<id>_rig.webp（部品）、<id>_glow.webp（後ろの光。半分の細かさ）、<id>_rig.json
切り分ける線は、もとの絵の画素の座標。出力の座標は 260×380 の枠（足もと y=357）"""
import json, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Tools/draw-stand"))
import turn                        # 絵の一部を、なめらかにずらす道具
PAD, WIDTH = 10, 1024              # PAD＝光がはみ出す分の余白（出力の座標）
GLOW_BLUR, GLOW_ALPHA = 4, 0.6

CHARS = {"kiri": {
    "glow": "#e0a048", "knife": True, "scale": 0.392, "origin": (945, 997), "to": (163, 357),      # 部品の絵（body）の origin が、出力の to に来る
    # 頭・えりまき・胴・すねから先は、立ち絵（向きをユノにそろえた絵）から切り出す。部品の絵は正面寄りに描いてあるため（2026-12-24 キャラの向きは全員ユノに合わせる）
    "stand": {"size": 0.3, "at": ((0, 0), (93.8, 29.3))},
    # 立ち絵の胴のうち、帯の下（up）と、えりまきの下（down）に隠れた所
    "coat": [("up", [(190, 428), (234, 428), (240, 425), (268, 425), (272, 452), (300, 458), (318, 440), (326, 431), (340, 431), (340, 512), (190, 512)]),
             ("down", [(180, 150), (336, 150), (336, 262), (321, 270), (313, 278), (302, 275), (296, 268), (288, 258), (278, 247), (268, 238), (258, 228), (248, 218), (238, 209), (229, 204), (220, 202), (211, 204), (200, 209), (190, 218), (180, 222)])],
    # 帯・小物・布で隠れたズボンを描き足す範囲
    "under": [[(860, 480), (1060, 480), (1060, 576), (1032, 592), (1014, 592), (1006, 572), (1008, 640), (1000, 662), (984, 656), (974, 672), (954, 668), (952, 640), (940, 644), (900, 630), (904, 584), (860, 580)]],
    # move＝切り出した部品を、もとの絵の画素で [右へ, 下へ] ずらす。点の並び [x, y, 右へ, 下へ] なら、なめらかに曲げる（体を横に向けると、はばが狭くなる分）
    "parts": {
        "pelvis": {"src": "under", "poly": [(884, 545), (1036, 545), (1030, 610), (998, 650), (976, 668), (942, 668), (920, 650), (890, 610)], "move": [[884, 545, 18, 0], [884, 640, 18, 0], [960, 545, 4, 0], [960, 700, 4, 0], [1036, 545, -14, 0], [1036, 640, -14, 0]]},
        # 足：ズボンは部品の絵、すそから下は立ち絵。shin の at＝立ち絵の左上を置く所
        "leg-back": {"src": "under", "poly": [(957, 714), (959, 660), (961, 590), (1044, 590), (1060, 720), (1056, 768), (1041, 768), (1037, 775), (1030, 780), (1020, 784), (1010, 785), (998, 784), (985, 781), (975, 776), (968, 770), (955, 768)], "caps": [(1002, 590, 42)],
                     "move": [[960, 600, -8, 0], [1044, 600, -8, 0], [958, 700, -8, 14], [1046, 700, -8, 14], [968, 770, -8, 27], [1010, 785, -8, 27], [1041, 768, -8, 27]],
                     "shin": {"at": (740, 177), "poly": [(299, 800), (374, 806), (376, 826), (368, 846), (358, 872), (350, 895), (340, 925), (328, 950), (326, 975), (330, 990), (352, 1006), (385, 1014), (402, 1034), (401, 1052), (370, 1058), (330, 1054), (290, 1048), (256, 1045), (256, 1025), (265, 1000), (274, 975), (280, 950), (284, 920), (286, 880), (294, 850), (298, 830)]}},
        "leg-front": {"src": "under", "poly": [(957, 716), (961, 660), (960, 590), (874, 590), (840, 740), (850, 768), (862, 771), (870, 776), (880, 781), (890, 784), (900, 785), (912, 784), (922, 781), (930, 778), (938, 770), (945, 760)], "caps": [(917, 590, 43)],
                      "move": [[874, 600, 16, 0], [960, 600, 16, 0], [850, 690, 16, 9], [957, 700, 16, 9], [850, 745, 16, 15], [862, 771, 16, 18], [900, 785, 16, 18], [938, 770, 16, 18]],
                      "shin": {"at": (735, 161), "poly": [(194, 810), (240, 822), (286, 824), (282, 842), (274, 853), (262, 880), (254, 896), (240, 922), (226, 958), (214, 985), (212, 1010), (226, 1030), (250, 1052), (274, 1068), (284, 1088), (279, 1103), (235, 1106), (195, 1105), (165, 1090), (134, 1082), (134, 1060), (145, 1030), (152, 1008), (160, 990), (166, 960), (169, 920), (175, 890), (185, 862), (192, 838)]}},
        "arm-back": {"poly": [(1024, 362), (1050, 356), (1100, 440), (1166, 548), (1158, 556), (1134, 573), (1040, 482), (1020, 440)], "caps": [(1024, 386, 25)], "move": [-37, -23]},
        "hand-back": {"poly": [(1125, 575), (1162, 552), (1200, 570), (1200, 630), (1130, 630)], "move": [-37, -23]},
        # 前に垂れた布は、左右2枚に分ける
        "sash-l": {"only": "orange", "poly": [(955, 562), (981, 562), (981, 600), (980, 634), (972, 670), (954, 664)], "move": [[954, 562, 36, 6], [954, 670, 36, 6], [981, 562, 27, 6], [981, 670, 27, 6]]},
        "sash-r": {"only": "orange", "poly": [(976, 562), (1006, 562), (1008, 640), (1000, 660), (984, 654), (977, 630)], "move": [[976, 562, 29, 6], [976, 660, 29, 6], [1007, 562, 12, 6], [1007, 660, 12, 6]]},
        # 頭は、毛先を抜いた残り。前髪の下には、影になった肌を描いておく
        "head": {"src": "stand", "poly": [(150, -5), (370, -5), (370, 145), (336, 150), (313, 188), (306, 190), (298, 189), (290, 189), (272, 180), (258, 172), (242, 164), (225, 163), (150, 163)], "neck": [(246, 150), (300, 160), (302, 222), (244, 212)],
                 "skin": [(331, 85), (322, 92), (317, 98), (315, 98), (318, 90), (310, 94), (303, 98), (297, 104), (289, 110), (283, 116), (278, 124), (273, 122), (274, 112), (284, 102), (296, 92), (310, 82), (322, 74), (331, 70)], "tan": (214, 138, 98),
                 "erase": [[(150, -8), (262, -8), (262, 9), (252, 14), (243, 19), (232, 22), (222, 28), (212, 34), (206, 40), (200, 50), (202, 57), (200, 64), (200, 92), (203, 100), (203, 110), (206, 118), (212, 124), (214, 134), (222, 142), (228, 152), (236, 158), (240, 165), (240, 172), (150, 172)],
                           [(347, 50), (372, 50), (372, 150), (343, 150), (342, 120), (341, 100), (340, 84), (339, 70), (342, 64)]]},
        "hair-nape": {"src": "stand", "feather": 3, "hard": [(150, -10), (203, -10), (203, 172), (150, 172)], "poly": [(180, 134), (180, 116), (194, 109), (206, 106), (236, 106), (243, 116), (244, 130), (246, 142), (243, 162), (238, 168), (225, 164), (205, 158), (196, 140)]},
        "hair-l3": {"src": "stand", "feather": 4, "hard": [(150, -10), (203, -10), (203, 172), (150, 172)], "poly": [(166, 111), (166, 100), (182, 98), (184, 91), (189, 90), (188, 76), (206, 76), (250, 80), (256, 98), (238, 112), (212, 118), (204, 114), (198, 111), (190, 110)]},
        "hair-l2": {"src": "stand", "feather": 4, "hard": [(150, -10), (203, -10), (203, 172), (150, 172)], "poly": [(162, 62), (170, 55), (186, 63), (193, 56), (193, 44), (204, 34), (218, 34), (250, 36), (256, 60), (252, 88), (206, 88), (199, 82), (184, 81), (170, 72)]},
        "hair-l1": {"src": "stand", "feather": 4, "hard": [(150, -10), (203, -10), (203, 172), (150, 172)], "poly": [(180, 46), (180, 28), (220, 6), (238, 14), (262, 20), (266, 34), (250, 44), (218, 44), (206, 40), (194, 42)]},
        "hair-top": {"src": "stand", "feather": 4, "poly": [(232, -8), (258, -8), (264, 5), (292, 5), (294, 36), (262, 38), (248, 34), (239, 24), (235, 14)]},
        "hair-r": {"src": "stand", "feather": 3, "poly": [(318, 26), (350, 34), (368, 100), (364, 150), (336, 150), (335, 140), (335, 118), (338, 108), (338, 90), (336, 74), (332, 56)]},
        "hair-bang": {"src": "stand", "feather": 5, "poly": [(248, 74), (278, 40), (312, 36), (333, 48), (336, 62), (334, 78), (331.5, 86), (322.5, 95), (316, 102.5), (312, 102), (313.5, 97), (316, 92), (310, 97), (304, 100.5), (298.5, 106), (296, 108.5), (290, 113), (284, 119), (280, 126), (277, 129), (260, 108)],
                      "hard": [(336, 76), (336, 90), (316, 106), (290, 122), (277, 132), (270, 126), (276, 114), (296, 98), (312, 86), (328, 74)]},
        "lids": {"src": "stand", "skin": (254, 205, 137), "lids": [[(290, 117), (294, 110), (305, 108), (314, 113), (319, 122), (313, 128), (304, 127), (295, 123)], [(327, 126), (329, 117), (336, 115), (338, 121), (336, 128), (330, 133)]]},
        # 上着。襟巻きの下と帯の下には、まわりの布の柄を描き足す
        "torso": {"src": "coat", "poly": [(200, 196), (230, 186), (300, 184), (320, 200), (322, 262), (325, 278), (329, 300), (332, 318), (333, 335), (332, 362), (330, 384), (329, 402), (328, 424), (326, 508), (203, 508), (202, 431), (200, 422), (198, 402), (195, 382), (191, 358), (189, 340), (189, 333), (186, 315), (184, 298), (185, 270), (188, 240), (192, 214)]},
        "scarf": {"src": "stand", "poly": [(193, 159), (215, 158), (241, 160), (257, 168), (270, 176), (285, 187), (292, 189), (300, 187), (307, 187), (314, 191), (322, 200), (328, 211), (322, 219), (318, 224), (324, 229), (329, 238), (327, 244), (323, 247), (327, 254), (325, 262), (320, 270), (312, 276), (302, 273), (296, 266), (288, 256), (278, 245), (268, 236), (258, 226), (248, 216), (238, 207), (229, 202), (220, 200), (211, 202), (200, 207), (193, 213), (187, 217), (186, 205), (187, 181), (193, 178)]},
        "belt": {"poly": [(900, 508), (918, 506), (930, 511), (945, 510), (947, 517), (964, 522), (971, 523), (983, 519), (996, 522), (1003, 526), (1007, 545), (1003, 561), (996, 566), (983, 568), (970, 564), (962, 576), (940, 570), (902, 560)], "move": [[900, 506, 20, 0], [900, 562, 20, 0], [930, 506, 26, 0], [930, 575, 26, 0], [963, 515, 35, 0], [963, 575, 35, 0], [983, 515, 25, 0], [983, 575, 25, 0], [1004, 515, 14, 0], [1004, 575, 14, 0]]},
        "bag-front": {"poly": [(922, 558), (958, 558), (962, 580), (956, 600), (951, 620), (942, 639), (936, 640), (903, 622), (902, 612), (910, 590), (913, 573)], "move": [24, 2]},
        "bag-side": {"poly": [(888, 500), (897, 503), (908, 496), (918, 505), (926, 512), (922, 535), (915, 562), (909, 580), (898, 577), (886, 575), (872, 563), (869, 540), (880, 518)], "move": [18, 0]},
        "bag-strap": {"poly": [(1014, 538), (1024, 534), (1031, 583), (1027, 589), (1020, 588), (1015, 558)], "move": [-14, 0]},
        "bag-back": {"poly": [(1019, 511), (1034, 513), (1048, 565), (1044, 571), (1028, 575), (1024, 552), (1020, 530)], "move": [-14, 0]},
        "hand-front": {"poly": [(700, 556), (728, 546), (766, 560), (770, 630), (700, 630)], "move": [62, -22]},
        "arm-front": {"poly": [(880, 334), (850, 334), (720, 530), (724, 549), (741, 552), (762, 565), (800, 540), (884, 430), (900, 400)], "caps": [(873, 374, 37)], "move": [62, -22]},
        # 2枚目の絵。at＝もとの点 → 出力の座標、size＝縮め方
        "cloth-a": {"src": "extra", "poly": [(150, 140), (495, 140), (470, 330), (420, 480), (330, 720), (180, 920), (150, 920)], "size": 0.225, "at": ((470, 185), (151, 92))},
        "cloth-b": {"src": "extra", "poly": [(330, 1010), (500, 480), (495, 330), (560, 170), (650, 170), (610, 700), (540, 850), (400, 1010)], "size": 0.225, "at": ((610, 195), (157, 95))},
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

def bent(im, by):
    """絵を、by のとおりになめらかに曲げる（turn.py の shift）"""
    a = np.asarray(im).astype(np.float32); a[..., :3] *= a[..., 3:] / 255
    a = turn.shift(a, by); al = a[..., 3:].clip(0, 255)
    return Image.fromarray(np.dstack([np.where(al > 1, a[..., :3] * 255 / np.maximum(al, 1), 0), al]).clip(0, 255).astype(np.uint8), "RGBA")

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
src["stand"] = Image.open(SRC / "turned" / f"{cid}.webp").convert("RGBA")
src["coat"] = src["stand"]
for way, poly in C["coat"]: src["coat"] = fill_under(src["coat"], [poly], way == "up")
K = 1 / C["scale"]                 # 出力の座標1あたりの画素数。体の絵は、もとの細かさのまま使う
pad = round(PAD * K); parts = []
for name, p in C["parts"].items():
    im = src[p.get("src", "body")]
    if p.get("src") in ("stand", "coat"): p = {**C["stand"], **p}
    if "lids" in p:                                                       # 閉じたまぶた：肌の色と、下のまつ毛の線
        cut = Image.new("RGBA", im.size); d = ImageDraw.Draw(cut)
        for q in p["lids"]: d.polygon(q, fill=(*p["skin"], 255)); d.line(q[4:], fill=(44, 26, 24, 255), width=2, joint="curve")
        cut = cut.filter(ImageFilter.GaussianBlur(0.4)); p = {**p, "poly": [(0, 0), (im.width, 0), (im.width, im.height), (0, im.height)]}; im = cut
    m = shape(im.size, [p["poly"]], p.get("caps", ()))
    if "feather" in p:                                                    # 毛束の内側は、頭となじむように薄くしていく（外側は背景なので、薄くならない）
        near = Image.composite(Image.new("L", im.size, 255), im.getchannel("A").point(lambda v: 255 if v < 128 else 0), m)
        soft = near.filter(ImageFilter.MinFilter(p["feather"] * 2 + 1)).filter(ImageFilter.GaussianBlur(p["feather"] / 2)); soft = np.asarray(soft)
        if "hard" in p: soft = np.where(np.asarray(shape(im.size, [p["hard"]])) > 0, 255, soft)      # 生えぎわのように、はっきり切る所
        m = Image.fromarray(np.minimum(soft, np.asarray(m)).astype(np.uint8))
    m = m.filter(ImageFilter.GaussianBlur(0.7))
    cut = im.copy(); cut.putalpha(Image.fromarray(np.minimum(np.asarray(m), np.asarray(im.getchannel("A")))))
    if p.get("only") == "orange":                                          # 布の色とその縁取りだけ残し、後ろのズボンを抜く
        c = np.asarray(im).astype(int); o = Image.fromarray(((c[..., 0] > 95) & (c[..., 0] - c[..., 2] > 45)).astype(np.uint8) * 255)
        o = o.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.7)); cut.putalpha(Image.fromarray(np.minimum(np.asarray(o), np.asarray(cut.getchannel("A")))))
    if "erase" in p:
        d = ImageDraw.Draw(cut); d.polygon(p["skin"], fill=(*p["tan"], 255))
        gone = shape(im.size, p["erase"]).filter(ImageFilter.GaussianBlur(0.7)); cut.putalpha(Image.fromarray(np.minimum(255 - np.asarray(gone), np.asarray(cut.getchannel("A")))))
    if "neck" in p:
        n = Image.new("RGBA", im.size); ImageDraw.Draw(n).polygon(p["neck"], fill=(38, 34, 37, 255)); n.alpha_composite(cut); cut = n
    s = p.get("size", C["scale"]); (ox, oy), (tx, ty) = p.get("at", (C["origin"], C["to"])); by = p.get("move", [0, 0])
    if isinstance(by[0], list): cut = bent(cut, by)
    else: tx += by[0] * s; ty += by[1] * s
    if "shin" in p:                                                       # すそから下を、ズボンの後ろに重ねる
        low = src["stand"].copy(); z = C["stand"]["size"] / s
        low.putalpha(Image.fromarray(np.minimum(np.asarray(shape(low.size, [p["shin"]["poly"]]).filter(ImageFilter.GaussianBlur(0.7))), np.asarray(low.getchannel("A")))))
        low = low.resize((round(low.width * z), round(low.height * z)), Image.LANCZOS); both = Image.new("RGBA", cut.size); both.paste(low, p["shin"]["at"]); both.alpha_composite(cut); cut = both
    x0, y0, x1, y1 = cut.getbbox(); cut = cut.crop((x0, y0, x1, y1))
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
