"""ヴィオの待機を滑らかに動かす。Muse の絵を部品（体・巻物・右腕・左腕・地図）に分け、コマとコマの間の形を作る。

動画にして確かめるのは idle_preview.py、ゲームへ入れるのは idle_export.py（ゲーム側の src/client/vio.ts は、draw() と同じ計算をする。描き方を変えたら、両方を直す）。ここの pose(t) が「何秒に何をするか」、draw(t) が「その形の絵」。
部品にした絵：1〜4番（sheet1a_idle.png。眼鏡に手をやる左腕・腰にはさんだ地図・前を見る目）と、
a・b・c（sheet1b_map.png の3人。a＝地図を引き出した、b＝持ち上げた、c＝両手で寝かせて読む）。体と巻物は b を全体で使う
地図は、いつも1枚の同じ紙。左手でつまんだ所を中心に、振り子のように振れて、腰 → 前 → ほとんど水平、と動く
座標は、1メートル＝440画素の絵（720×1010）の画素。後ろ足のかかとが (250, 960)
"""
import importlib.util
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
METRE, W, H, FOOT = 440, 720, 1010, (250, 960)
LOOP = 20.0
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
P1 = (6, -2)                      # 1〜4番は、b の体から見て、胴と頭がこれだけずれている


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def vec(*p):
    return np.array(p, float)


# ---- 1. 絵の道具 ---------------------------------------------------------------------
def poly(*p, soft=.7):
    m = Image.new("L", (W * 2, H * 2))
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in p], fill=255)
    return (np.asarray(m.filter(ImageFilter.GaussianBlur(soft * 2)).resize((W, H), Image.Resampling.BICUBIC)).astype(np.float32) / 255)[..., None]


def box(x0, y0, x1, y1):
    return poly((x0, y0), (x1, y0), (x1, y1), (x0, y1))


def filtered(m, *steps):
    """0〜1 の形を、太らせる・細らせる・ぼかす"""
    i = Image.fromarray((m * 255).clip(0, 255).astype(np.uint8))
    for s in steps:
        i = i.filter(s)
    return np.asarray(i)[..., None].astype(np.float32) / 255


def sample(im, sx, sy):
    h, w = im.shape[:2]
    sx, sy = np.clip(sx, 0, w - 1.001).astype(np.float32), np.clip(sy, 0, h - 1.001).astype(np.float32)
    i, j = sy.astype(np.int32), sx.astype(np.int32)
    a, c, flat, at = (sy - i)[..., None], (sx - j)[..., None], im.reshape(h * w, -1), i * w + j
    get = lambda k: np.take(flat, at + k, axis=0)
    return (get(0) * (1 - a) + get(w) * a) * (1 - c) + (get(1) * (1 - a) + get(w + 1) * a) * c


def shift(im, dx, dy):
    return np.roll(im, (dy, dx), (0, 1))


def over(a, b):
    return a + b * (1 - a[..., 3:] / 255)


def bend(images, src, dst):
    """目印 src（絵の中の点）が dst へ来るように、絵をなめらかに曲げる（薄い板を曲げる式）"""
    n = len(src)
    d2 = lambda a, b: ((a[:, None] - b[None]) ** 2).sum(-1)
    u = lambda r: r * np.log(r + 1e-9)
    k = np.zeros((n + 3, n + 3))
    k[:n, :n] = u(d2(dst, dst)) + np.eye(n) * 60          # 60＝目印のわずかなずれを許して、しわを防ぐ
    k[:n, n], k[:n, n + 1:], k[n, :n], k[n + 1:, :n] = 1, dst, 1, dst.T
    w = np.linalg.solve(k, np.vstack([src, np.zeros((3, 2))]))
    x0, y0 = np.maximum(dst.min(0) - 45, 0).astype(int)
    x1, y1 = np.minimum(dst.max(0) + 45, (W, H)).astype(int)
    st = 4                                                  # 4画素おきに計算して、間はまっすぐつなぐ
    gx, gy = np.arange(x0, x1 + st, st), np.arange(y0, y1 + st, st)
    p = np.stack(np.meshgrid(gx, gy), -1).reshape(-1, 2).astype(float)
    m = (np.c_[u(d2(p, dst)), np.ones(len(p)), p] @ w).reshape(len(gy), len(gx), 2)
    fx, fy = np.arange(x1 - x0) / st, np.arange(y1 - y0) / st
    i, j = fy.astype(int), fx.astype(int)
    a, c = (fy - i)[:, None, None], (fx - j)[None, :, None]
    q = (m[i][:, j] * (1 - a) + m[i + 1][:, j] * a) * (1 - c) + (m[i][:, j + 1] * (1 - a) + m[i + 1][:, j + 1] * a) * c
    out = []
    for im in images:
        o = np.zeros_like(im, dtype=np.float32)
        o[y0:y1, x0:x1] = sample(im, q[..., 0], q[..., 1])
        out.append(o)
    return out


def between(a, b, s):
    """2組の目印の間の形。まっすぐ動かすと腕が縮むので、回転と大きさを分けて混ぜる"""
    ca, cb = a.mean(0), b.mean(0)
    u, _, v = np.linalg.svd((a - ca).T @ (b - cb))
    r = (u @ v).T
    if np.linalg.det(r) < 0:
        v[1] *= -1
        r = (u @ v).T
    th, k = np.arctan2(r[1, 0], r[0, 0]), np.sqrt(((b - cb) ** 2).sum() / ((a - ca) ** 2).sum())
    turn = lambda q, t, z: q @ np.array([[np.cos(t), np.sin(t)], [-np.sin(t), np.cos(t)]]) * z
    return ca * (1 - s) + cb * s + turn(a - ca, th * s, k ** s) * (1 - s) + turn(b - cb, -th * (1 - s), k ** (s - 1)) * s


def polar(a, b, s):
    """地図の目印の間の形。手（0番）を中心に、角度と長さで混ぜる（4番＝紙の先、の回る向きに、ほかの点もそろえる）"""
    pa, pb = a - a[0], b - b[0]
    ra, rb = np.hypot(*pa.T) + 1e-6, np.hypot(*pb.T) + 1e-6
    ta, tb = np.arctan2(pa[:, 1], pa[:, 0]), np.arctan2(pb[:, 1], pb[:, 0])
    way = (tb[4] - ta[4]) * .6
    t, r = ta + ((tb - ta - way + np.pi) % (2 * np.pi) - np.pi + way) * s, ra ** (1 - s) * rb ** s
    return np.stack([r * np.cos(t), r * np.sin(t)], -1)


def rigid(im, pivot, to, deg):
    """形を変えずに、pivot を to へ移して deg 度回す"""
    c, n = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    x, y = XX - to[0], YY - to[1]
    return sample(im, x * c + y * n + pivot[0], y * c - x * n + pivot[1])


def carried(p, pivot, to, deg):
    """rigid で動かした絵の中の点が、どこへ行くか"""
    c, n = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    q = p - pivot
    return vec(q[0] * c - q[1] * n, q[0] * n + q[1] * c) + to


# ---- 2. 絵を読んで、足もとをそろえる -------------------------------------------------
def load():
    spec = importlib.util.spec_from_file_location("art", HERE.parents[2] / "tools/check-pose-sheets.py")
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)

    def people(name, n):
        rgb, al = art.key(Image.open(HERE / name).convert("RGB").resize(art.SHEET, Image.Resampling.BICUBIC))
        rgb, out = art.warm_edge(rgb, al), []
        for a, _ in art.people(al, n, 1):
            fx, fy = art.heel(a, METRE)
            x, y = round(fx) - FOOT[0], round(fy) - FOOT[1]
            im = np.dstack([rgb.clip(0, 255) * a[..., None], a * 255])      # 色に透明度をかけた形で持つ（ふちの色がにごらない）
            c = np.zeros((H, W, 4), np.float32)
            x0, y0, x1, y1 = max(0, x), max(0, y), min(im.shape[1], x + W), min(im.shape[0], y + H)
            c[y0 - y:y1 - y, x0 - x:x1 - x] = im[y0:y1, x0:x1]
            out.append(c)
        return out

    f = dict(zip("1234", people("sheet1a_idle.png", 4))) | dict(zip("abc", people("sheet1b_map.png", 3)))
    # 絵ごとに数画素ずれているので、動かない所（コートとズボン）が4番に一番よく重なる位置へ寄せる
    at = (slice(620, 900), slice(60, 330), slice(0, 3))
    for k in f:
        if k != "4":
            f[k] = min((shift(f[k], dx, dy) for dx in range(-3, 4) for dy in range(-2, 5)), key=lambda m: np.abs(m[at] - f["4"][at]).mean())
    # ふちに残った背景の緑は、色を直す道具で桃色になっている。紙と肌の色へ寄せる
    for k in "abc":
        r, g, b = (f[k][..., i].copy() for i in range(3))
        p = (r > 110) & (g - b < .2 * r) & (r - g > .1 * r) & (r - g < .45 * r)
        f[k][..., 1], f[k][..., 2] = np.where(p, np.maximum(g, .78 * r), g), np.where(p, np.minimum(b, g - .28 * r), b)
    return f


F = load()
NAVY = vec(27, 31, 56, 255)


def patch(im, mask, dx, dy):
    """mask の所を、(dx, dy) だけ離れた所の絵でうめる"""
    return im * (1 - mask) + shift(im, -dx, -dy) * mask


# ---- 3. 部品 ---------------------------------------------------------------------------
def only_paper(m, big=9, small=7):
    """紙でない所（服や背景の暗い色）を外す。紙に描いた線は残す"""
    p = ((m[..., 0] > 92) & (m[..., 0] > 1.22 * m[..., 2])).astype(np.float32)
    return m * filtered(p, ImageFilter.MaxFilter(big), ImageFilter.MinFilter(small), ImageFilter.GaussianBlur(.7))


def paper(im, cut):
    m = im * cut
    r = m[..., 0]
    m[..., 1], m[..., 2] = np.clip(m[..., 1], .74 * r, .85 * r), np.minimum(m[..., 2], .64 * r)
    return only_paper(m)


# 地図。a は、右手の横に余分な指が描かれているので、すぐ下の紙でうめる。左手がかかった所も、紙でうめておく
_a = patch(F["a"], poly((330, 405), (372, 405), (392, 440), (396, 452), (382, 468), (364, 468), (330, 450), soft=2), 18, 62)
_a = patch(_a, poly((436, 470), (462, 466), (486, 488), (492, 508), (493, 518), (482, 528), (474, 528), (458, 512), (440, 501), soft=1.5), -48, 52)
_b = patch(F["b"], poly((440, 386), (470, 372), (494, 376), (500, 393), (494, 406), (478, 405), (462, 408), (440, 410), soft=1.2), 62, -8)
_c = patch(F["c"], poly((420, 372), (436, 366), (461, 356), (484, 360), (498, 367), (508, 381), (502, 391), (486, 390), (480, 395), (470, 396), (455, 395), (438, 401), (422, 404), soft=1.2), 52, 8)
MAP = {
    "r": shift(paper(F["4"], poly((160, 487), (200, 475), (240, 462), (274, 449), (284, 452), (282, 470), (283, 500), (278, 512), (275, 521), (262, 523), (246, 524), (236, 531), (224, 538), (211, 546), (202, 568), (176, 570), (170, 583), (162, 586), (150, 560), (149, 546), (160, 530), (163, 515), (156, 500))), *P1),
    "a": paper(_a, np.maximum(
        poly((338, 418), (362, 420), (384, 440), (398, 456), (396, 470), (366, 470), (358, 452), (338, 440), soft=1),
        poly((358, 440), (384, 447), (400, 459), (406, 474), (412, 470), (424, 482), (433, 491), (440, 500), (452, 497), (470, 500), (486, 512), (492, 520), (500, 535), (509, 539), (503, 552), (503, 562), (497, 583), (490, 600), (493, 606), (486, 624), (479, 630), (481, 650), (478, 676), (472, 670), (472, 692), (466, 694), (461, 708), (456, 700), (450, 682), (441, 676), (430, 668), (431, 648), (420, 648), (414, 634), (402, 618), (390, 602), (380, 592), (376, 598), (370, 588), (362, 590), (358, 580), (349, 564), (354, 554), (352, 548), (358, 540), (362, 520), (360, 500), (362, 478), (359, 476)))),
    "b": paper(_b, poly((360, 411), (372, 412), (385, 414), (400, 411), (420, 409), (440, 404), (458, 399), (470, 393), (484, 385), (493, 378), (500, 366), (510, 351), (516, 356), (530, 357), (530, 364), (545, 362), (552, 366), (570, 361), (590, 358), (605, 359), (622, 360), (624, 365), (650, 367), (668, 371), (668, 375), (655, 376), (652, 381), (642, 386), (620, 384), (590, 392), (586, 400), (598, 406), (576, 412), (560, 409), (540, 409), (530, 412), (500, 413), (490, 418), (480, 417), (455, 421), (420, 420), (403, 424), (384, 425), (372, 423), (360, 420))),
    "c": paper(_c, poly((340, 412), (372, 409), (394, 403), (400, 400), (440, 391), (474, 381), (494, 372), (505, 363), (515, 352), (523, 347), (533, 350), (546, 353), (560, 357), (572, 357), (585, 351), (600, 349), (610, 354), (612, 360), (625, 355), (640, 355), (652, 361), (652, 364), (634, 364), (620, 374), (600, 376), (582, 385), (576, 395), (560, 402), (556, 408), (530, 414), (520, 424), (502, 426), (478, 421), (448, 421), (438, 426), (400, 421), (370, 419), (345, 416))),
}
# 地図の目印（同じ番目が、同じ場所を指す）：手、手の先の角、上のふちの遠く、切れこみ、紙の先、下のふち3つ、下の角、左のふち、元の角、上のふち、真ん中
# r（腰にはさんだ形）の元の角と上のふちは、巻物の下にかくれている
MARK = {
    "r": vec((279, 480), (281, 503), (252, 523), (203, 560), (163, 583), (155, 563), (153, 545), (164, 512), (159, 489), (190, 449), (224, 412), (262, 425), (220, 500)) + P1,
    "a": vec((474, 512), (503, 540), (497, 582), (480, 645), (460, 706), (432, 664), (415, 632), (385, 597), (352, 562), (362, 500), (350, 430), (400, 462), (430, 560)),
    "b": vec((492, 394), (511, 353), (570, 362), (620, 362), (666, 373), (594, 405), (572, 410), (520, 411), (450, 421), (400, 421), (362, 418), (420, 411), (530, 385)),
    "c": vec((490, 384), (523, 349), (598, 351), (618, 359), (649, 362), (618, 373), (556, 406), (518, 422), (440, 424), (400, 421), (345, 415), (420, 397), (530, 385)),
}

# 左腕（奥の腕）。FRONT＝体や地図の手前に出る所
CUT = {
    "1": poly((392, 193), (398, 189), (412, 194), (431, 204), (436, 218), (440, 227), (446, 229), (457, 262), (473, 310), (480, 335), (476, 354), (462, 368), (440, 364), (392, 346), (384, 330), (384, 294), (398, 294), (424, 312), (427, 311), (426, 295), (417, 274), (411, 272), (404, 246), (404, 240), (399, 229), (391, 214), (389, 208), (394, 207)),
    "2": poly((379, 221), (384, 218), (390, 214), (399, 216), (407, 225), (415, 241), (420, 239), (439, 270), (477, 330), (474, 347), (463, 365), (440, 364), (392, 346), (384, 330), (384, 294), (400, 298), (418, 310), (419, 308), (411, 295), (403, 291), (384, 268), (382, 262), (377, 256), (366, 246), (367, 236)),
    "3": poly((361, 253), (368, 257), (379, 258), (391, 271), (402, 286), (409, 284), (416, 296), (424, 320), (440, 380), (434, 402), (424, 415), (411, 410), (391, 395), (382, 388), (385, 366), (393, 347), (391, 332), (384, 322), (378, 312), (376, 300), (371, 296), (364, 294), (357, 284), (353, 272), (353, 261), (357, 254)),
    "a": poly((390, 384), (400, 398), (410, 415), (425, 430), (440, 448), (455, 460), (467, 467), (484, 486), (491, 504), (493, 517), (486, 521), (478, 528), (470, 525), (461, 512), (454, 506), (447, 498), (440, 501), (428, 494), (388, 456)),
    "b": poly((386, 390), (401, 397), (424, 390), (446, 383), (470, 376), (492, 379), (497, 393), (493, 404), (492, 416), (484, 424), (470, 427), (462, 433), (455, 435), (430, 437), (400, 442), (384, 443)),
    "c": poly((388, 386), (400, 387), (410, 379), (425, 372), (435, 369), (445, 366), (461, 358), (482, 362), (496, 369), (505, 381), (500, 387), (486, 384), (480, 391), (470, 392), (455, 391), (438, 397), (426, 400), (410, 403), (398, 405), (394, 411), (386, 412)),
}
FRONT = {
    "1": box(380, 150, 520, 247), "2": box(350, 150, 520, 292), "3": box(340, 150, 520, 336),
    "a": poly((438, 470), (462, 464), (486, 484), (496, 515), (480, 532), (466, 526), (452, 508), (440, 502)),
    "b": poly((446, 384), (470, 376), (492, 379), (497, 393), (492, 401), (478, 400), (462, 403), (448, 404), soft=1.2),
    "c": poly((424, 372), (436, 368), (461, 356), (482, 360), (498, 367), (507, 381), (500, 388), (486, 385), (480, 392), (470, 393), (455, 392), (438, 398), (426, 401)),
}
ARM = {k: F[k] * m for k, m in CUT.items()}
# 1番の指先に付いている、眼鏡と髪の黒い所は外す（構えのときは、下の体の絵の眼鏡と髪が見える）
_tip = F["1"][186:217, 386:402]
ARM["1"][186:217, 386:402] *= (ss(70, 130, _tip[..., 0]) * ss(1.2, 1.5, _tip[..., 0] / (_tip[..., 2] + 1)))[..., None]


def bare_sleeve(im, where):
    """袖の上にかかった地図を、袖の布でうめる"""
    p = ((im[..., 0] > .95 * im[..., 2]) & (im[..., 0] > 85) & (im[..., 1] > 60)).astype(np.float32)
    p = filtered(p, ImageFilter.MaxFilter(5), ImageFilter.GaussianBlur(1)) * where
    s = shift(im, -10, 14)
    return (im * (1 - p) + np.where((s[..., 3:] > 250) & (s[..., :1] <= 70), s, NAVY) * p).astype(np.float32)


ARM["a"] = bare_sleeve(ARM["a"], poly((386, 436), (404, 466), (420, 478), (441, 501), (428, 496), (388, 460)))
ARM["b"] = bare_sleeve(ARM["b"], poly((384, 402), (450, 398), (450, 424), (384, 430)))
for a in ARM.values():          # 指のふちに残った背景の緑を、肌の色へ寄せる（紺の袖はそのまま）
    a[..., 1] = np.where(a[..., 0] > a[..., 2] * 1.15, np.minimum(a[..., 1], a[..., 0] * .8), a[..., 1])
for k in "123":
    ARM[k], FRONT[k] = shift(ARM[k], *P1), shift(FRONT[k], *P1)

# 腕の目印：手から肩の側へ
UP = {
    "1": vec((393, 197), (393, 212), (427, 207), (436, 232), (412, 241), (442, 231), (408, 244), (453, 260), (414, 271), (476, 338), (458, 363), (428, 315), (388, 297), (391, 342)) + P1,
    "2": vec((381, 224), (371, 239), (398, 219), (412, 248), (392, 262), (417, 241), (387, 266), (434, 269), (401, 288), (473, 333), (460, 360), (418, 310), (388, 297), (391, 342)) + P1,
    "3": vec((356, 268), (366, 293), (380, 262), (401, 288), (385, 307), (407, 289), (381, 310), (419, 320), (388, 334), (436, 385), (422, 411), (387, 348), (387, 338), (383, 386)) + P1,
}
LOWER = {
    "a": vec((474, 522), (488, 503), (470, 472), (458, 470), (446, 496), (462, 466), (440, 498), (440, 450), (420, 480), (396, 400), (389, 446)),
    "b": vec((495, 394), (490, 381), (470, 378), (452, 385), (456, 428), (449, 383), (456, 432), (424, 390), (426, 434), (391, 396), (386, 440)),
    "c": vec((498, 383), (485, 369), (462, 360), (436, 371), (431, 396), (434, 372), (424, 398), (406, 382), (408, 402), (391, 390), (388, 411)),
}
# a の腕は、腰へのばすときに、ひじで回す。袖の布を元の側へのばして、丸いひじを作っておく（切り口を見せない）
E3, EA, _way = vec(418, 390) + P1, vec(390, 416), vec(.61, .79)        # 3番と a の、回す中心／a の腕の向き
_cloth = np.where(ARM["a"][..., 3:] > 250, ARM["a"], 0)
for _k in (14, 28, 42):
    _s = shift(ARM["a"], -round(_way[0] * _k), -round(_way[1] * _k))
    _cloth = np.where((_cloth[..., 3:] < 250) & (_s[..., 3:] > 250) & (_s[..., :1] < 90), _s, _cloth)
_cloth = np.where(_cloth[..., 3:] < 250, NAVY, _cloth).astype(np.float32)
_d = np.hypot(XX - EA[0], YY - EA[1])[..., None]
_elbow = _cloth * np.concatenate([np.repeat(1 - .65 * ss(16.5, 19.5, _d), 3, -1), np.ones_like(_d)], -1) * ss(20.5, 19.5, _d)
TURNED = over(ARM["a"] * ss(-2, 6, (XX - EA[0]) * _way[0] + (YY - EA[1]) * _way[1])[..., None], _elbow)
ARM["a"] = over(ARM["a"], _cloth * poly((372, 384), (393, 384), (393, 460), (372, 452)))      # 体のうしろへ少しのばして、すき間を出さない
COAT = np.where(F["c"][..., 3:] > 250, F["c"], NAVY).astype(np.float32)


def upper_arm(s, e, r=19.5):
    """体のうしろの、二の腕。s＝肩、e＝ひじ。布は、コートの絵を写す"""
    d = e - s
    k = np.clip(((XX - s[0]) * d[0] + (YY - s[1]) * d[1]) / (d @ d), 0, 1)
    q = np.hypot(XX - s[0] - k * d[0], YY - s[1] - k * d[1])[..., None]
    im = sample(COAT, XX - 120, YY + 190)
    im[..., :3] *= 1 - .65 * ss(r - 4.5, r - 1, q)
    return im * ss(r + .5, r - .5, q)


# 右腕と、抱えている巻物
RIGHT_CUT = {
    "b": poly((258, 284), (272, 277), (290, 282), (302, 300), (304, 320), (296, 334), (285, 343), (274, 350), (262, 364), (254, 379), (262, 389), (280, 400), (297, 407), (319, 414), (330, 411), (342, 413), (350, 421), (353, 432), (354, 443), (349, 453), (341, 460), (325, 459), (312, 453), (303, 456), (296, 454), (282, 444), (268, 441), (240, 426), (215, 413), (200, 403), (193, 396), (200, 384), (215, 364), (234, 335), (245, 315), (252, 300)),
    "c": poly((262, 290), (270, 278), (285, 276), (300, 288), (303, 310), (303, 335), (299, 360), (298, 385), (301, 395), (315, 402), (340, 411), (362, 416), (385, 420), (405, 421), (438, 426), (448, 421), (478, 421), (470, 431), (458, 443), (445, 451), (437, 454), (405, 452), (403, 459), (388, 464), (372, 461), (345, 458), (320, 453), (300, 447), (275, 440), (255, 435), (243, 428), (244, 414), (248, 390), (250, 370), (252, 345), (254, 320), (258, 300)),
}
RIGHT = {k: F[k] * m for k, m in RIGHT_CUT.items()}
RIGHT_MARK = {
    "b": vec((262, 287), (300, 300), (256, 337), (238, 332), (285, 343), (196, 395), (256, 380), (240, 424), (297, 408), (281, 443), (319, 417), (304, 455), (340, 413), (352, 435), (335, 458)),
    "c": vec((266, 287), (302, 300), (275, 346), (256, 340), (301, 350), (246, 428), (299, 388), (292, 444), (370, 419), (354, 458), (403, 422), (387, 462), (432, 424), (470, 424), (437, 452)),
}
ROLL_CUT = poly((74, 420), (100, 415), (145, 403), (160, 400), (195, 389), (262, 363), (300, 347), (349, 333), (360, 339), (365, 356), (363, 372), (372, 380), (379, 398), (373, 412), (360, 420), (345, 424), (318, 432), (272, 444), (200, 472), (115, 505), (97, 499), (91, 470), (100, 460), (84, 452), (74, 436))
ROLL_MARK = {
    "b": vec((80, 422), (97, 458), (97, 465), (113, 502), (172, 425), (200, 470), (350, 338), (363, 374), (375, 398), (362, 418), (300, 350), (272, 442)),
    "c": vec((105, 413), (122, 447), (122, 458), (141, 495), (199, 418), (225, 463), (357, 333), (368, 370), (379, 394), (372, 411), (305, 347), (280, 441)),
}


def whole_rolls():
    """右腕がかかっていた所を、巻物の向きにそって、となりの紙でうめる（筒なので、長さの向きには同じ見た目が続く）"""
    im = F["b"] * ROLL_CUT
    hole = (poly((186, 384), (262, 360), (258, 378), (284, 400), (300, 404), (322, 412), (345, 410), (360, 420), (360, 470), (260, 470), (186, 404), soft=0)[..., 0] > .5) & (ROLL_CUT[..., 0] > .02)
    ok = (ROLL_CUT[..., 0] > .98) & ~hole & (F["b"][..., 3] > 250)
    ys, xs = np.nonzero(hole)
    total, weight = np.zeros((len(ys), 4), np.float32), np.zeros((len(ys), 1), np.float32)
    for way in (-1, 1):
        done = np.zeros(len(ys), bool)
        for k in range(3, 190):
            i, j = (np.clip((ys - .309 * k * way).round().astype(int), 0, H - 1), np.clip((xs + .951 * k * way).round().astype(int), 0, W - 1))
            g = ok[i, j] & ~done
            total[g] += F["b"][i[g], j[g]] / k
            weight[g] += 1 / k
            done |= g
    im[ys, xs] = total / np.maximum(weight, 1e-6) * ROLL_CUT[ys, xs]
    return only_paper(im, 15, 13)


ROLLS = whole_rolls()


def bare_body():
    """b から、両腕・巻物・地図を消した体。かくれていた所は、c の髪、コートの布、3番の帯でうめる"""
    grow = lambda m, n: filtered(m[..., 0], ImageFilter.MaxFilter(n), ImageFilter.GaussianBlur(1))
    gone = grow(np.maximum(RIGHT_CUT["b"], filtered(ROLLS[..., 3] / 255, ImageFilter.MaxFilter(3))), 5)
    also = np.maximum(RIGHT_CUT["c"], poly((100, 408), (180, 392), (250, 366), (300, 346), (356, 331), (368, 345), (370, 372), (380, 384), (384, 400), (376, 414), (280, 445), (140, 500), (116, 488), (114, 460), (100, 445)))
    torso = poly((262, 286), (300, 270), (396, 300), (398, 340), (390, 400), (384, 470), (262, 470), (262, 440), (268, 400))
    cloth = sample(COAT, XX - 60, YY + 190) * vec(.92, .92, .92, 1)
    hair = np.where((YY < 392)[..., None] & (torso < .5), shift(F["c"], 14, 3), 0)
    im = F["b"] * (1 - gone) + np.where(grow(also, 5) > .3, over(cloth * torso, hair), F["c"]) * gone
    belt = poly((352, 404), (372, 398), (392, 398), (392, 446), (352, 446), soft=1.5)
    im = im * (1 - belt) + shift(F["3"], *P1) * belt
    for arm in (poly((393, 372), (520, 350), (520, 460), (384, 460), (385, 446), (387, 420)), poly((388, 392), (700, 330), (700, 470), (384, 450)), box(412, 300, 719, 480)):
        im = im * (1 - arm)
    pouch = shift(F["4"] * poly((280, 452), (300, 455), (316, 466), (314, 488), (306, 505), (302, 522), (292, 528), (278, 522), (280, 500), (279, 480)), *P1)
    return over(pouch, im).astype(np.float32)


BODY = bare_body()
# 前を見る目：4番の目を、この体の頭に重なる角度・大きさ・位置（差が一番小さくなる値を探して決めた）へ直して写す
_t, _x, _y = np.radians(1.562), (XX - 346.94) / 1.019, (YY - 188.41) / 1.019
_ahead = sample(F["4"], _x * np.cos(_t) + _y * np.sin(_t) + 340, _y * np.cos(_t) - _x * np.sin(_t) + 190)
EYES = poly((360, 186), (384, 182), (402, 188), (404, 212), (384, 216), (362, 208), soft=1.5)
UNDER = 1 - np.clip(ROLL_CUT + RIGHT_CUT["b"], 0, 1)             # 地図が、巻物と右腕の下にもぐる所を外す


def bow(im, deg):
    """首から上を前へ傾ける（度）。首の下へ行くほど弱くして、肩は動かさない"""
    if abs(deg) < .02:
        return im
    n, r = 330, im.copy()
    t, x, y = np.radians(-deg) * (1 - ss(225, 300, YY[:n])), XX[:n] - 336, YY[:n] - 260
    r[:n] = sample(im, x * np.cos(t) - y * np.sin(t) + 336, x * np.sin(t) + y * np.cos(t) + 260)
    return r


def mix(art, front, a, b, pa, pb, s, move=0, swap=.5):
    """腕の絵 a から b への間の形。move＝目印ごとに足すずれ、swap＝2枚を入れかえる所。動きが速いので、重ねて透けさせず、一瞬で替える"""
    dst, w = between(pa, pb, s) + move, float(s >= swap)
    im, fr = np.zeros((H, W, 4), np.float32), np.zeros((H, W, 1), np.float32)
    for k, p, z in ((a, pa, 1 - w), (b, pb, w)):
        if z > 0:
            r = bend([art[k]] + ([front[k]] if front else []), p, dst)
            im += r[0] * z
            fr += r[1] * z if front else 0
    return im, fr, dst


# ---- 4. 何秒に何をするか ----------------------------------------------------------------
# 1周20秒。0〜8秒と、15.9秒からは、眼鏡に手をやったまま呼吸だけ
# 地図を見るまでも、しまうのも、約1.5秒できびきびと（2026-12-23 ユーザー）。始まりと終わりだけゆっくりにして、途中で手を止めない
DOWN = (8.0, 8.21)           # 手を、眼鏡からあごの前へ下ろす
REACH = (8.21, 8.55)         # 腰の地図へ手をのばす
PULL = (8.57, 8.93)          # つまんで、前へ引き出す
LIFT = (8.93, 9.28)          # 前へ持ち上げて、敵の方へ寝かせる
UNDERHAND = (9.07, 9.5)      # その間に、右手を地図の下へ出す
BOTH = (9.28, 9.5)           # 両手で持つ → 読む
APART = (13.6, 13.82)        # 左手だけに持ちかえる
BACK = (13.6, 13.96)         # 右手を巻物へもどす
SINK = (13.82, 14.17)        # 地図を下ろす
STOW = (14.17, 14.53)        # 腰へもどす
LEAVE = (14.55, 14.89)       # 手をはなす
RAISE = (14.89, 15.1)        # 手を眼鏡へ上げる
PUSH = (15.2, 15.4, 15.55, 15.9)       # 眼鏡を上げて、もどす
READ = 1.5                   # 読んでいる間の、小さなゆれの速さ


def start(a, b, x):
    """ゆっくり始まって、止まらずに次の動きへ渡す"""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (2 - t)


def stop(a, b, x):
    """前の動きの速さを受けついで、ゆっくり止まる"""
    return 1 - start(-b, -a, -x)


def on(a, b, t, up=ss, down=ss):
    """a の間に 0→1、b の間に 1→0。up・down＝速さの変わり方"""
    return float(up(*a, t) * (1 - down(*b, t)))


def pose(t):
    t = t % LOOP
    return dict(
        low=2 * on(DOWN, RAISE, t, start, stop), reach=on(REACH, LEAVE, t, stop, start), pull=on(PULL, STOW, t, start, stop), lift=on(LIFT, SINK, t, stop, start), both=on(BOTH, APART, t),
        right=on(UNDERHAND, BACK, t),
        push=on(PUSH[:2], PUSH[2:], t), look=on((DOWN[0] + .1, REACH[1]), (LEAVE[0], RAISE[1]), t),
        eyes=on((REACH[0] + .1, REACH[0] + .3), (LEAVE[1] - .3, LEAVE[1] - .1), t), wave=(t - BOTH[1]) * READ,
    )


HIP, HIP_TURN = vec(396, 430), 104                       # 腰へ手をのばした形：ひじの場所と、a の腕を回す角度
_deg = lambda p, q: np.degrees(np.arctan2(*(p - q)[::-1]))
AIM3, AIMA = _deg(vec(358, 268), vec(418, 390)) % 360, _deg(vec(474, 512), vec(396, 412))


def blend(k0, k1, dst, w):
    m = np.zeros((H, W, 4), np.float32)
    for k, z in ((k0, 1 - w), (k1, w)):
        if z > 0:
            m += bend([MAP[k]], MARK[k], dst)[0] * z
    return m


@lru_cache
def resting():
    return draw(0)


def draw(t):
    """奥から順に：左腕 → 体 → 巻物 → 右腕 → 地図 → 左手。返す絵は、色に透明度をかけた形"""
    p = pose(t)
    if p["low"] <= 0 and p["push"] <= 0 and t % LOOP:       # 呼吸だけの間は、同じ絵（呼吸は idle_preview.py が足す）
        return resting()
    both, s, q, k = p["both"], p["reach"], p["pull"], p["lift"]
    m = EYES * (1 - p["eyes"])
    body = (BODY * (1 - m) + _ahead * m).astype(np.float32)
    right, rolls = RIGHT["b"], ROLLS
    if p["right"] > 0:
        right = mix(RIGHT, None, "b", "c", RIGHT_MARK["b"], RIGHT_MARK["c"], p["right"])[0]
        rolls = bend([ROLLS], ROLL_MARK["b"], between(ROLL_MARK["b"], ROLL_MARK["c"], p["right"]))[0]
    body = bow(over(right, over(rolls, body)), 6.5 * p["look"] * (1 - .35 * k) + (2 + .8 * np.sin(p["wave"])) * both - 2 * p["push"])

    if s <= 0:                                            # 眼鏡 → あごの前（1〜3番の絵）
        i = min(int(p["low"]), 1)
        a, b = str(i + 1), str(i + 2)
        push = np.clip((330 - UP["1"][:, 1:]) / 60, 0, 1) * vec(-3, -5) * p["push"]
        arm, front, _ = mix(ARM, FRONT, a, b, UP[a], UP[b], p["low"] - i, push)
        return over(arm * front, over(MAP["r"] * UNDER, over(body, arm)))

    if k <= 0:                                            # ひじを中心に、手を腰へ下ろし、地図をつまんで、前へ引き出す
        full, w = float(ss(.75, 1, q)), float(s >= .54)
        aim = AIM3 + (AIMA + HIP_TURN - AIM3) * s if s < 1 else AIMA + HIP_TURN * (1 - q)
        elbow = E3 * (1 - s) + HIP * s if s < 1 else HIP * (1 - q) + EA * q
        arm, front = np.zeros((H, W, 4), np.float32), np.zeros((H, W, 1), np.float32)
        if w < 1:
            arm += rigid(ARM["3"], E3, elbow, aim - AIM3) * (1 - w)
            front += rigid(np.maximum(FRONT["3"], ss(0, 30, E3[1] - YY)[..., None]), E3, elbow, aim - AIM3) * (1 - w)
        if w > 0:
            arm += rigid(TURNED * (1 - full) + ARM["a"] * full, EA, elbow, aim - AIMA) * w
            front += w * (1 - full * ss(30, 10, np.hypot(XX - elbow[0], YY - elbow[1]))[..., None])
        back = upper_arm(vec(372, 322), elbow - vec(40, 0) * ss(.35, .95, q) - vec(26, 0) * (1 - ss(0, .3, s)))
        im = over(body, over(arm, back))
        if s < 1:
            return over(arm * front, over(MAP["r"] * UNDER, im))
        slip = MARK["r"][0] - carried(LOWER["a"][0], EA, HIP, HIP_TURN)          # つかんだ瞬間の、指と紙のわずかなずれ。引く間に消す
        hold = carried(LOWER["a"][0], EA, elbow, aim - AIMA) * (1 - q) + (carried(MARK["a"][0], EA, elbow, aim - AIMA)) * q + slip * (1 - ss(0, .5, q))
        sheet = blend("r", "a", polar(MARK["r"], MARK["a"], q) + hold, float(q >= .02))
        return over(rigid(ARM["a"] * FRONT["a"], EA, elbow, aim - AIMA), over(sheet * UNDER, over(arm * front, im)))

    if both <= 0:                                         # 持ち上げて、寝かせる
        a, b, f, swap, move = "a", "b", k, .74, 0
    else:                                                 # 右手をそえて、読む。左手は、読む所を少しなぞる
        a, b, f, swap = "b", "c", both, .5
        move = vec(1, 1, 1, 1, 1, 1, 1, .5, .5, 0, 0)[:, None] * vec(1, -.2) * 5 * np.sin(p["wave"] + .6) * both
    arm, front, tips = mix(ARM, FRONT, a, b, LOWER[a], LOWER[b], f, move, swap)
    hold = between(LOWER[a], LOWER[b], f)[0] + (MARK[a][0] - LOWER[a][0]) * (1 - f) + (MARK[b][0] - LOWER[b][0]) * f
    g = np.radians(1.2 * np.sin(p["wave"]) * both)        # 紙の先が、ゆっくり上下する
    sheet = blend(a, b, polar(MARK[a], MARK[b], f) @ np.array([[np.cos(g), np.sin(g)], [-np.sin(g), np.cos(g)]]) + hold, float(f >= swap))
    if both <= 0:
        free = float(max(ss(.8, 1, k), ss(0, .1, p["right"])))                        # 右手が前へ出るときは、地図が右手の上になる
        sheet = sheet * (UNDER * (1 - free) + free)
    return over(arm * front, over(sheet, over(body, arm)))
