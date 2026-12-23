"""姿勢ごとに描いた絵から、なめらかに動かすための部品を作る。Muse が描いた2枚（1枚に2×2の4姿勢、緑の背景）を切り抜き、
1つの姿勢を「剣の腕・盾・体」の3枚に分けて、1枚にまとめる。姿勢と姿勢の間は、関節の位置を使って src/client/frames.ts が計算する。
使い方：python3 tools/make-frame-art.py noa   （numpy と Pillow が要る）
出力：src/client/art/<名前>_frames.webp と .json。どの姿勢も、左の足（後ろ足）の接地した所を原点にそろえる。だから、足がすべらない
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
# 座標は、切り抜いた1姿勢の絵の中の画素（左上が 0,0）。
# joints：hip 腰／neck 首／top 頭の上／sh ひじの手前の肩／el ひじ／wr 手首／po 剣の柄の先／ti 剣先／s0・s1 盾の上と下／sw 盾の幅／
#         h1・k1・a1・t1 後ろ足のつけ根・ひざ・足首・つま先／h2・k2・a2・t2 前足／cl 腰の布の真ん中
# arm・shield：切り分ける形。under：その部品の下にも体があるので、塗り足す範囲。whole：盾が体の後ろにある姿勢で、隠れた所まで描く盾の形
SETS = {
    # use：使う姿勢（1〜8）。1・2番は足の形が見本とちがうので使わない
    "noa": {"src": ["noa_attack_a", "noa_attack_b"], "use": [3, 4, 5, 6, 7, 8], "poses": {
        3: {"joints": {"hip": [295, 210], "neck": [318, 105], "top": [322, 42], "sh": [262, 110], "el": [215, 140], "wr": [165, 148], "po": [178, 182], "ti": [16, 16], "s0": [383, 30], "s1": [432, 310], "sw": 70,
                       "h1": [275, 225], "k1": [258, 290], "a1": [200, 345], "t1": [182, 385], "h2": [320, 225], "k2": [385, 245], "a2": [372, 325], "t2": [420, 338], "cl": [312, 285]},
            "arm": [(0, 0), (30, 0), (165, 105), (200, 112), (228, 112), (240, 128), (262, 137), (262, 150), (232, 165), (190, 172), (190, 195), (160, 195), (100, 170), (0, 60)],
            "shield": [(347, 16), (430, 16), (450, 110), (452, 315), (428, 316), (398, 288), (386, 262), (377, 232), (369, 195), (361, 140), (356, 98), (350, 50)],
            "under": [[(335, 95), (385, 110), (390, 190), (425, 225), (428, 270), (400, 320), (340, 300)]]},
        4: {"joints": {"hip": [335, 220], "neck": [362, 130], "top": [370, 50], "sh": [310, 120], "el": [245, 142], "wr": [195, 155], "po": [208, 178], "ti": [17, 64], "s0": [462, 20], "s1": [522, 294], "sw": 64,
                       "h1": [315, 235], "k1": [250, 300], "a1": [185, 350], "t1": [155, 385], "h2": [355, 235], "k2": [430, 262], "a2": [400, 350], "t2": [455, 365], "cl": [330, 295]},
            "arm": [(0, 50), (30, 50), (165, 110), (232, 112), (266, 112), (275, 130), (298, 141), (295, 152), (262, 166), (215, 170), (215, 190), (190, 190), (140, 175), (0, 80)],
            "shield": [(425, 10), (480, 10), (505, 90), (535, 230), (535, 302), (515, 302), (488, 272), (470, 242), (461, 215), (453, 188), (446, 146), (439, 100), (431, 55)],
            "under": [[(440, 145), (475, 150), (475, 185), (450, 190)]]},
        5: {"joints": {"hip": [235, 325], "neck": [245, 225], "top": [250, 152], "sh": [200, 225], "el": [145, 200], "wr": [162, 145], "po": [200, 150], "ti": [17, 16], "s0": [345, 150], "s1": [340, 468], "sw": 95,
                       "h1": [215, 335], "k1": [165, 405], "a1": [95, 465], "t1": [70, 505], "h2": [265, 335], "k2": [310, 385], "a2": [305, 465], "t2": [360, 490], "cl": [245, 400]},
            "arm": [(0, 0), (30, 0), (150, 85), (185, 85), (215, 140), (215, 160), (180, 165), (172, 184), (180, 196), (196, 212), (204, 230), (215, 240), (205, 262), (195, 268), (180, 255), (150, 240), (120, 225), (120, 180), (135, 150), (120, 140), (0, 30)],
            "shield": [(297, 136), (345, 150), (395, 160), (395, 270), (392, 390), (370, 450), (345, 473), (334, 470), (316, 448), (302, 425), (291, 396), (286, 360), (285, 320), (285, 260), (288, 225), (294, 180)],
            "under": [[(190, 215), (220, 235), (215, 265), (198, 270)], [(280, 215), (320, 230), (320, 330), (335, 380), (330, 440), (325, 475), (290, 470), (280, 330)]]},
        6: {"joints": {"hip": [225, 395], "neck": [262, 305], "top": [278, 228], "sh": [215, 290], "el": [245, 235], "wr": [275, 185], "po": [294, 217], "ti": [305, 16], "s0": [350, 215], "s1": [340, 524], "sw": 85,
                       "h1": [205, 405], "k1": [140, 465], "a1": [65, 525], "t1": [38, 560], "h2": [260, 405], "k2": [300, 450], "a2": [275, 525], "t2": [325, 543], "cl": [222, 465]},
            "arm": [(285, 0), (325, 0), (335, 170), (318, 200), (305, 228), (285, 228), (283, 212), (272, 232), (262, 245), (255, 262), (250, 285), (240, 305), (215, 315), (200, 300), (203, 268), (215, 245), (218, 225), (240, 205), (262, 180), (255, 155), (290, 150)],
            "shield": [(312, 200), (355, 210), (395, 228), (395, 330), (378, 450), (355, 515), (340, 530), (334, 526), (318, 502), (305, 472), (297, 446), (294, 420), (294, 380), (297, 320), (300, 285), (305, 240)],
            "under": [[(195, 250), (250, 228), (285, 228), (285, 300), (215, 320)], [(290, 290), (330, 310), (325, 400), (330, 440), (325, 500), (295, 520), (285, 400)]]},
        7: {"joints": {"hip": [205, 220], "neck": [255, 115], "top": [275, 52], "sh": [262, 140], "el": [322, 162], "wr": [385, 168], "po": [360, 152], "ti": [558, 238], "s0": [180, 30], "s1": [173, 320], "sw": 135,
                       "h1": [185, 230], "k1": [120, 290], "a1": [55, 330], "t1": [40, 365], "h2": [235, 235], "k2": [300, 250], "a2": [258, 330], "t2": [305, 350], "cl": [210, 280]},
            "arm": [(299, 128), (312, 135), (345, 143), (405, 150), (425, 145), (425, 165), (575, 240), (560, 245), (410, 195), (400, 210), (390, 205), (390, 188), (345, 186), (320, 190), (302, 176), (270, 172), (268, 160), (280, 142)],
            "shield": [(100, 0), (260, 0), (249, 55), (240, 60), (238, 85), (215, 78), (195, 84), (180, 100), (170, 118), (150, 128), (140, 145), (143, 160), (155, 170), (180, 178), (175, 190), (160, 200), (140, 218), (130, 232), (122, 255), (115, 262), (100, 262)],
            "shield2": [(145, 303), (163, 290), (180, 298), (215, 298), (205, 312), (175, 326), (160, 320)],
            "whole": [(113, 38), (153, 22), (160, 45), (190, 48), (199, 24), (243, 16), (250, 60), (250, 200), (230, 280), (205, 308), (173, 321), (145, 305), (122, 270), (112, 200)],
            "under": [[(262, 150), (290, 135), (300, 170), (268, 175)]]},
        8: {"joints": {"hip": [150, 200], "neck": [160, 95], "top": [160, 18], "sh": [105, 90], "el": [60, 130], "wr": [45, 175], "po": [41, 144], "ti": [56, 322], "s0": [240, 35], "s1": [240, 330], "sw": 104,
                       "h1": [125, 210], "k1": [100, 275], "a1": [45, 335], "t1": [40, 372], "h2": [175, 215], "k2": [200, 270], "a2": [195, 325], "t2": [250, 342], "cl": [150, 255]},
            "arm": [(68, 100), (80, 97), (100, 105), (108, 112), (100, 132), (82, 145), (72, 168), (62, 178), (75, 178), (78, 190), (62, 198), (56, 215), (60, 324), (54, 326), (38, 215), (30, 205), (12, 215), (10, 200), (25, 190), (22, 165), (32, 140), (36, 120), (50, 108)],
            "shield": [(194, 12), (240, 25), (295, 40), (295, 120), (288, 230), (275, 280), (255, 318), (240, 334), (233, 332), (216, 313), (201, 290), (191, 262), (186, 240), (183, 200), (183, 130), (185, 80), (190, 45)],
            "under": [[(45, 285), (68, 285), (68, 330), (45, 330)], [(178, 60), (215, 90), (215, 200), (235, 270), (235, 330), (195, 330), (180, 250)]]},
    }},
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


def shape(size, polys, grow=0):
    """多角形の中を1、外を0にした面。ふちは1画素ぼかす。grow で広げる（＋）・縮める（−）"""
    im = Image.new("L", size)
    for p in polys:
        ImageDraw.Draw(im).polygon([tuple(q) for q in p], fill=255)
    if grow:
        im = im.filter((ImageFilter.MaxFilter if grow > 0 else ImageFilter.MinFilter)(abs(grow) * 2 + 1))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255


def fill(rgb, known):
    """分からない所を、近くの色で埋める（小さくした絵から順に、ぼけた色を敷いていく）"""
    c, w = rgb * known[..., None], known.copy()
    stack = []
    while min(w.shape) > 2:
        stack.append((c, w))
        h, v = (w.shape[0] + 1) // 2 * 2, (w.shape[1] + 1) // 2 * 2
        cp = np.pad(c, ((0, h - c.shape[0]), (0, v - c.shape[1]), (0, 0)))
        wp = np.pad(w, ((0, h - w.shape[0]), (0, v - w.shape[1])))
        c = cp.reshape(h // 2, 2, v // 2, 2, 3).sum((1, 3))
        w = wp.reshape(h // 2, 2, v // 2, 2).sum((1, 3))
        k = np.maximum(w, 1)
        c, w = c / k[..., None], w / k
    low = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(stack):
        up = np.repeat(np.repeat(low, 2, 0), 2, 1)[: w.shape[0], : w.shape[1]]
        low = c + up * (1 - np.clip(w, 0, 1))[..., None]
    soft = Image.fromarray(low.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7))      # 四角い模様を消す
    return np.asarray(soft).astype(float)


def split(big, d):
    """1つの姿勢の絵を、剣の腕・盾・体に分ける"""
    rgb, al = big[..., :3], big[..., 3] / 255
    size = (big.shape[1], big.shape[0])
    im = lambda c, a: Image.fromarray(np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    shields = [d["shield"]] + ([d["shield2"]] if "shield2" in d else [])
    arm, sh = shape(size, [d["arm"]]), shape(size, shields)
    out = {"arm": im(rgb, al * arm)}
    if "whole" in d:
        seen = (al > 0.9) * (shape(size, shields, -2) > 0.5)
        whole = shape(size, [d["whole"]])
        out["shield"] = im(np.where((shape(size, shields) > 0.5)[..., None], rgb, fill(rgb, seen.astype(float)) * 0.9), np.maximum(whole, al * sh))
    else:
        out["shield"] = im(rgb, al * sh)
    # 体：切り取った所は消す（つなぎ目が見えないよう、2画素だけ重ねる）。下に体があるはずの所は、まわりの色を少し暗くして塗り足す
    cut = np.maximum(shape(size, [d["arm"]], -2), shape(size, shields, -2))
    known = (al > 0.9) * (np.maximum(shape(size, [d["arm"]], 2), shape(size, shields, 2)) < 0.05)
    under = shape(size, d["under"]) * np.maximum(arm, sh)
    col = np.where((cut > 0.3)[..., None], fill(rgb, known.astype(float)) * 0.72, rgb)
    a = np.maximum(al * (1 - cut), under * (al > 0.5))
    # 切り口のまわりに残った、細い切りくずを消す
    solid = Image.fromarray(((a > 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13))
    near = np.maximum(shape(size, [d["arm"]], 5), shape(size, shields, 5)) > 0.02
    a = np.where(near & (np.asarray(solid) == 0), 0, a)
    out["body"] = im(col, a * biggest(a > 0.4))
    return out


def main(name):
    s = SETS[name]
    cells = []
    for f in s["src"]:
        im = Image.open(ROOT / "Tools/character-src" / f"{f}.webp")
        w, h = im.width // 2, im.height // 2
        cells += [im.crop((q % 2 * w, q // 2 * h, q % 2 * w + w, q // 2 * h + h)) for q in range(4)]
    out, poses = [], {}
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
        parts = split(big, s["poses"][n])
        for name_, im in parts.items():
            bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            bb = (max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2))
            out.append({"n": n, "part": name_, "im": im.crop(bb), "at": [round(bb[0] - (fx - x0), 1), round(bb[1] - (fy - y0), 1)]})
        J = s["poses"][n]["joints"]
        poses[str(n)] = {"joints": {k: v if k == "sw" else [round(v[0] - (fx - x0), 1), round(v[1] - (fy - y0), 1)] for k, v in J.items()}, "behind": "whole" in s["poses"][n], "parts": {}}
        print(n, "足", round(fx), round(fy))
    # 背の高い順に、棚に並べるように詰める
    W, x, y, row = 1400, 0, 0, 0
    out.sort(key=lambda o: -o["im"].height)
    for o in out:
        if x + o["im"].width > W:
            x, y, row = 0, y + row + 2, 0
        o["xy"] = (x, y)
        x, row = x + o["im"].width + 2, max(row, o["im"].height)
    atlas = Image.new("RGBA", (W, y + row))
    for o in out:
        atlas.paste(o["im"], o["xy"])
        poses[str(o["n"])]["parts"][o["part"]] = [*o["xy"], *o["im"].size, *o["at"]]
    art = ROOT / "src/client/art"
    atlas.save(art / f"{name}_frames.webp", quality=84, method=6)
    (art / f"{name}_frames.json").write_text(json.dumps({"size": list(atlas.size), "poses": poses}, separators=(",", ":")) + "\n")
    print(atlas.size, (art / f"{name}_frames.webp").stat().st_size)


if __name__ == "__main__":
    main(sys.argv[1])
