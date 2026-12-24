"""受け取った5枚の絵（立ち絵＋待機の4人）を同じ位置にそろえ、動かす部品（体・右腕・左腕・クナイ）に切り分ける。
座標は、そろえたあとの1コマ（900×1000画素。足の裏が y=968 あたり）の画素。R＝手前の右腕、L＝奥の左腕"""
import math, pathlib
import cv2, numpy as np
from PIL import Image

SRC = pathlib.Path(__file__).resolve().parent / "../character-src"
W, H = 900, 1000
XX = np.tile(np.arange(W, dtype=np.float32), (H, 1))
OFF = [(-87.36, 60), (305.72, 60), (800, 60), (1292.85, 60)]   # 4人の絵から切り出す左上（肩の模様を重ねて測った。小数はそのまま補間する）
STAND = (0.4324113, 45, 13)                                   # 立ち絵の縮める割合と、左上のずらし

def key(im):
    """緑の背景を抜き、縁に残った緑も取る（色は透明度を掛けた形で持つ）"""
    f = im.astype(np.float32); bg = np.median(f[:12].reshape(-1, 3), axis=0); strong = bg[1] - max(bg[0], bg[2])
    a = np.clip((0.80 - (f[..., 1] - np.maximum(f[..., 0], f[..., 2])) / strong) / 0.62, 0, 1)
    c = np.clip(f - bg * (1 - a[..., None]), 0, 255 * a[..., None]); e = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0] * np.where(e, 0.64, 0.85), c[..., 2]))
    return np.dstack([c * (a[..., None] > 0), a * 255]).astype(np.float32)

LIDU = ([987, 989, 1003, 1013, 1021, 1027, 1031, 1034], [381.5, 382, 380.8, 382, 385, 389, 394, 400])     # 上まぶたと下まぶたのふち（立ち絵の元の画素。x と y）
LIDL = ([987, 989.5, 998, 1003, 1010, 1020, 1028, 1033, 1034], [381.5, 382, 394, 398, 401, 403.6, 403.5, 400.5, 400])
def look(im, shut=0.0, to=1023.0, tight=10.0, sharp=0.7):
    """目を描き直す。目線を敵の方（右）へ向け、まぶたとまゆを少し下げて鋭くする。shut は、まばたきの閉じ具合（0＝開いている、1＝閉じている）
    もとの絵はこちらを見ていたので、白目を塗り直し、ひとみを右へ寄せる（横を見ると、ひとみは細く見える）。まぶたは、ふちの線を太さを変えずに下げ、上の皮膚をのばす"""
    x0, y0, w, h, z, eye, drop = 955, 348, 112, 76, 4, (1009.4, 390.0), 0.8 + 1.8 * sharp; src = im[y0:y0 + h, x0:x0 + w].astype(np.float32); p = cv2.resize(src, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
    yy, xx = np.mgrid[0:h * z, 0:w * z].astype(np.float32); X, Y = (xx + 0.5) / z - 0.5 + x0, (yy + 0.5) / z - 0.5 + y0; s = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    at = lambda x, y, b=cv2.BORDER_REPLICATE: cv2.remap(p, ((x - x0 + 0.5) * z - 0.5).astype(np.float32), ((y - y0 + 0.5) * z - 0.5).astype(np.float32), cv2.INTER_CUBIC, borderMode=b)
    up, low = np.interp(X, *LIDU).astype(np.float32), np.interp(X, *LIDL).astype(np.float32); inside = s((X - 985) / 4) * s((1037 - X) / 4)
    low2 = low - (0.10 + 0.08 * shut) * (low - up) * inside; keen = up + sharp * np.maximum(np.interp(X, [988, 1031], [381.5, 394.5]) - up, 0) * inside; up2 = keen + shut * (low2 + 2 * shut - keen)                                          # いまの上下のまぶたのふち。鋭い目は、丸いふちを、外が高く鼻の側が低いまっすぐな線に近づける
    # 目の中（白目とひとみ）
    shade = np.clip((Y - up2) / 7, 0, 1) * np.clip((X - 984) / 20, 0.35, 1); white = np.float32([150, 134, 140]) * (1 - shade[..., None]) + np.float32([231, 225, 225]) * shade[..., None]
    iris = at((X - to) / 0.84 + eye[0], Y - drop); k = np.clip((1 - np.hypot((X - to) / (10.6 * 0.84), (Y - drop - eye[1]) / 11.8)) * 10 + 0.5, 0, 1)[..., None]; ball = (white * (1 - k) + iris * k) * (0.72 + 0.28 * np.clip((Y - up2) / 5, 0, 1))[..., None]
    # まぶた：ふちの線（上は 5.5、下は 2.5 の厚み）はそのまま動かし、その外の皮膚だけをのばす
    top, band = up - 14, up2 - 5.5; ys = np.where(Y > band, Y - up2 + up, np.where(Y > top, top + (Y - top) * (up - 5.5 - top) / np.maximum(band - top, 0.1), Y))
    end = low + 9; line = low2 + 2.5; ys = np.where(Y > np.maximum(up2, (up2 + low2) / 2), np.where(Y < line, Y - low2 + low, np.where(Y < end, end - (end - Y) * (end - low - 2.5) / np.maximum(end - line, 0.1), Y)), ys)
    brow = 4.6 * sharp * (0.45 + 0.55 * s((X - 1005) / 40)) * s((X - 1000) / 22) * s((1066 - X) / 16) * s((Y - 350) / 9) * np.clip((up2 - 5 - Y) / 6, 0, 1); lid = at(X, ys - brow)                      # まゆも少し下げる
    m = (np.clip((Y - up2) * 1.5 + 0.5, 0, 1) * np.clip((low2 - Y) * 1.5 + 0.5, 0, 1) * (inside > 0.5) * np.clip((low2 - up2) / 1.5, 0, 1))[..., None]; p = lid * (1 - m) + ball * m
    # 目じりを前へ詰める（白目が広いままだと、横目でにらんでいるように見える）
    p = at(X - tight * np.minimum(s((X - 958) / 35), s((1019 - X) / 26)) * np.minimum(s((Y - 360) / 18), s((420 - Y) / 18)), Y); edge = np.minimum(np.minimum(X - x0, x0 + w - 1 - X), np.minimum(Y - y0, y0 + h - 1 - Y))
    out = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA); e = cv2.resize(np.clip(edge / 3, 0, 1), (w, h), interpolation=cv2.INTER_AREA)[..., None]; im = im.copy(); im[y0:y0 + h, x0:x0 + w] = (src * (1 - e) + out * e).clip(0, 255); return im

BLINK = [0.3, 0.6, 1.0]         # まばたきの途中の、閉じ具合の段階
def cells():
    """5枚を、同じ位置・同じ大きさの1コマずつにする。返す順は D（立ち絵）, 1, 2, 3, 4"""
    raw = np.asarray(Image.open(SRC / "kiri_side.webp").convert("RGB")); k, dx, dy = STAND; face = look(raw); fit = lambda s: cv2.warpAffine(cv2.resize(s, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H), flags=cv2.INTER_CUBIC)
    out = {"D": np.clip(fit(key(face)), 0, 255), "blink": [fit(look(raw, q).astype(np.float32) - face) for q in BLINK]}     # blink＝まばたきの段階ごとの、目の所の色の差
    f = key(np.asarray(Image.open(SRC / "kiri_idle_spin.webp").convert("RGB"))); n, L, st, _ = cv2.connectedComponentsWithStats((f[..., 3] > 60).astype(np.uint8), connectivity=8)
    big = sorted((i for i in range(1, n) if st[i, 4] > 50000), key=lambda i: st[i, 0]); assert len(big) == 4, "4人に分けられない"
    for i, b in enumerate(big):
        m = cv2.dilate((L == b).astype(np.uint8), np.ones((5, 5), np.uint8)); x, y = OFF[i]
        out[i + 1] = np.clip(cv2.warpAffine(f * m[..., None], np.float32([[1, 0, -x], [0, 1, -y]]), (W, H), flags=cv2.INTER_CUBIC), 0, 255)
    return out

def poly(p, soft=0.7):
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.round(np.float32(p) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), soft) if soft else m
def box(x, y, w, h): return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
def skin(im, area):
    """手だけを取り出す（肌の色＋まわりの線）。クナイの輪・柄は入らない"""
    r, g, b = im[..., 0], im[..., 1], im[..., 2]; m = ((r > 165) & (r - b > 66) & (g > 75) & (g < r * 0.86) & (b > 34) & (im[..., 3] > 200)).astype(np.uint8) * (poly(area, 0) > 0.5)
    n, L, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4); m = (L == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
    c, _ = cv2.findContours(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); q = np.zeros_like(m); cv2.drawContours(q, c, -1, 1, -1)
    return cv2.GaussianBlur(cv2.dilate(q, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))).astype(np.float32), (0, 0), 0.6)

# 腕の切り抜き線。R：[肩の上 → 外側 → そで口の下]＋[そで口の上 → 内側 → 肩]
RARM = {
    "D": [(312, 231), (305, 225), (290, 231), (280, 241), (270, 254), (262, 262), (245, 278), (224, 296), (207, 314), (192, 328), (172, 345), (172, 400), (240, 446), (262, 441), (266, 440), (272, 449), (280, 460), (289, 467), (300, 462), (313, 439), (306, 432), (300, 425.5), (294, 418), (280, 399), (270, 383), (262, 372), (264, 365), (257, 356), (263, 350), (271, 341), (278, 336), (287, 326), (297, 320), (310, 313), (322, 304), (332, 291), (335, 277), (335, 265), (330, 250), (320, 238)],
    1: [(315, 232), (305, 226), (290, 233), (279, 245), (270, 260), (262, 285), (250, 325), (225, 380), (225, 408), (262, 418), (280, 424), (310, 434), (340, 450), (360, 465), (371, 469), (380, 460), (391, 439), (370, 426), (352, 415), (328, 394), (317, 382), (304, 366), (309, 350), (315, 335), (321, 318), (334, 306), (340, 290), (340, 270), (336, 252), (325, 240)],
    2: [(322, 234), (307, 226), (292, 232), (280, 245), (272, 258), (265, 268), (260, 300), (255, 400), (268, 413), (285, 420), (300, 430), (320, 433), (350, 440), (375, 450), (385, 456), (397, 462), (408, 468), (416, 458), (424, 437), (412, 434), (402, 422), (380, 412), (362, 401), (347, 387), (330, 371), (330, 352), (332, 328), (336, 310), (344, 292), (346, 275), (342, 257), (335, 245)],
}
RHAND = {"D": box(280, 434, 80, 84), 1: box(366, 434, 105, 72), 2: box(400, 434, 102, 70)}
LARM = {   # 左腕は体のうしろから出ている所だけ。左の線が体のふち
    "D": [(416, 366), (416, 372), (413, 396), (407, 421), (500, 421), (506, 366)],
    0: [(416, 340), (418, 362), (415, 373), (410, 398), (408, 418), (402, 432), (418, 456), (430, 474), (440, 490), (450, 491), (461, 482), (465, 475), (463, 466), (470, 440), (450, 380), (430, 340)],
    1: [(412, 285), (414, 310), (415, 335), (413, 365), (410, 390), (406, 414), (410, 422), (440, 424), (478, 454), (485, 452), (501, 428), (470, 370), (430, 285)],
    2: [(410, 278), (414, 290), (415, 305), (416, 340), (414, 350), (414, 375), (412, 392), (420, 412), (445, 420), (505, 454), (512, 450), (529, 424), (480, 360), (430, 280)],
}
LHAND = {"D": box(486, 362, 80, 52), 0: box(440, 474, 46, 66), 1: box(474, 422, 100, 60), 2: box(504, 420, 100, 58)}
# 関節（肩・ひじ・手首・手の先）と、クナイの輪の中心
JR = {"D": [(303, 262), (218, 362), (298, 451), (330, 492)], 1: [(303, 262), (268, 387), (381, 454), (420, 474)], 2: [(303, 262), (292, 393), (415, 452), (458, 470)]}
JL = {"D": [(395, 285), (402, 398), (494, 393), (530, 391)], 0: [(395, 285), (424, 400), (452, 483), (464, 515)], 1: [(395, 285), (428, 397), (488, 439), (525, 455)], 2: [(395, 285), (446, 392), (517, 437), (555, 454)]}
RINGR = {"D": (334, 430), 1: (439, 467.5), 2: (473.5, 467)}
RINGL = {"D": (415, 442), 0: (474, 485), 1: (540, 455), 2: (573, 450.5)}
HANGR, HANGL, HELDL, GRIPR, GRIPL = 105.4, 97.0, 110.0, 78.0, 74.0   # 刃の向き（度。右が0、下が90）

def paint(im, hole, r=5):
    """im の hole を、まわりの色で塗る（ほとんど見えない所だけに使う）。絵の外の透明な所は、服の色とみなす"""
    x0, x1 = np.flatnonzero(hole.any(0))[[0, -1]]; y0, y1 = np.flatnonzero(hole.any(1))[[0, -1]]; s = (slice(max(0, y0 - 20), y1 + 21), slice(max(0, x0 - 20), x1 + 21))
    im = im.copy(); q = (im[s][..., :3] + (1 - im[s][..., 3:] / 255) * np.float32([52, 42, 42])).clip(0, 255).astype(np.uint8)
    im[s][..., :3] = np.where(hole[s][..., None], cv2.inpaint(q, hole[s].astype(np.uint8), r, cv2.INPAINT_TELEA), im[s][..., :3]); im[hole, 3] = 255; return im

LONG, NECK = 221, 78     # クナイの長さ（輪の中心から刃の先）と、輪から刃の付け根まで
def knife(c):
    """クナイ1本。輪と刃は4人目の左手のクナイから取り、手で隠れている柄は3人目の柄をつないで作る。返す絵は輪の中心が (260,260)、刃が右を向く"""
    def lay(im, at, deg, x):     # im の点 at を (x, 260) へ、deg の向きを右へ
        a = math.radians(deg); ca, sa = math.cos(a), math.sin(a); m = np.float32([[ca, -sa, at[0] - x * ca + 260 * sa], [sa, ca, at[1] - x * sa - 260 * ca]])
        return np.clip(cv2.warpAffine(im, m, (520, 520), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP), 0, 255)
    yy, xx = np.mgrid[0:520, 0:520].astype(np.float32); ring = lay(c[3], (511.5, 442), 27, 260) * np.clip(15.6 - np.hypot(xx - 260, yy - 260), 0, 1)[..., None]
    ring = np.where((xx > 267)[..., None], np.flip(np.roll(ring, -1, 1), 1), ring)               # 手に触れる右の端は、左の端を裏返して使う
    ring[..., :3] = np.minimum(ring[..., :3], ring[..., 2:3] * np.float32([1.12, 1.0, 1.0]) + 3)     # 残った手の色を消す
    b = lay(c[2], (489, 491.5), 56.6, 260)[255:266, 254:264]; tile = np.hstack([b, b[:, ::-1]] * 4)[:, :NECK - 11]; stick = np.zeros((520, 520, 4), np.float32); stick[255:266, 273:273 + tile.shape[1]] = tile
    e = np.abs(yy - 260); stick[..., :3] *= np.clip((5.6 - e) / 1.6, 0.12, 1)[..., None]; stick *= np.clip(6 - e, 0, 1)[..., None]; stick[..., 3] = np.where(stick[..., 3] > 0, np.clip(6 - e, 0, 1) * 255, 0)
    blade = lay(c[3], (584, 469), 28.4, 260 + NECK) * np.clip(xx - (259 + NECK), 0, 1)[..., None] * (e < 40)[..., None]
    return over(blade, over(stick, ring))

FINGER = {("R", 1): 33, ("R", 2): 33, ("L", 1): 21, ("L", 2): 20}     # 人差し指の向き（度）
def thread(im, at, deg):
    """指の絵を、輪の中心で2つに分ける。(手と指の付け根, 指の先)。間にクナイをはさむと、指が輪の穴に通って見える"""
    a = math.radians(deg); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u = (xx - at[0]) * math.cos(a) + (yy - at[1]) * math.sin(a); v = np.abs(-(xx - at[0]) * math.sin(a) + (yy - at[1]) * math.cos(a)); far = (u < 45) & (v < 14)
    return im * (1 - np.clip(u - 1, 0, 1) * far)[..., None], im * (np.clip(u + 2, 0, 1) * far)[..., None]
def regrip(sleeve, hand, A, W3, deg, size, tuck):
    """にぎった手 hand（関節 A＝手首・手の先）を回して、別の腕のそで口 W3 に付ける。返すのは、絵と、手の中の点を移す関数"""
    a = math.radians(deg) - math.atan2(A[1][1] - A[0][1], A[1][0] - A[0][0]); c, s = math.cos(a) * size, math.sin(a) * size; o = (W3[0] - tuck * math.cos(math.radians(deg)), W3[1] - tuck * math.sin(math.radians(deg)))
    to = lambda p: (o[0] + (p[0] - A[0][0]) * c - (p[1] - A[0][1]) * s, o[1] + (p[0] - A[0][0]) * s + (p[1] - A[0][1]) * c)
    m = np.float32([[c, -s, o[0] - A[0][0] * c + A[0][1] * s], [s, c, o[1] - A[0][0] * s - A[0][1] * c]]); return over(sleeve, np.clip(cv2.warpAffine(hand, m, (W, H), flags=cv2.INTER_CUBIC), 0, 255)), to

def over(a, b): return a + b * (1 - a[..., 3:] / 255)

def build():
    c = cells(); p = {}; f = {"D": c["D"], 0: c[1], 1: c[2], 2: c[3], 3: c[4]}     # D＝立ち絵、0＝1人目（腰でにぎる）、1＝2人目（抜いた直後）、2＝3人目（回す）、3＝4人目（つかむ）
    p["knife"] = knife({2: f[2], 3: f[3]})
    for k in ("D", 1, 2): p["R", k] = f[k] * np.maximum(poly(RARM[k]), skin(f[k], RHAND[k]))[..., None]
    for k in ("D", 0, 1, 2):
        im = f[k]
        if k == 0:     # 1人目の帯に余分に描かれた、3本目のクナイの輪を消す
            x, y = 415, 442; hole = (np.hypot(*(np.mgrid[0:H, 0:W][::-1] - np.float32([x, y])[:, None, None])) < 17.5) & (poly(LARM[k], 0) > 0.5); im = paint(im, hole)
            im[..., :3] *= 1 - 0.85 * cv2.GaussianBlur(cv2.polylines(np.zeros((H, W), np.float32), [np.int32([(402, 430), (418, 456), (430, 472)])], False, 1.0, 2, cv2.LINE_AA), (0, 0), 0.5)[..., None]     # 輪で隠れていた、そでの下のふちの線
        q = im * np.maximum(poly(LARM[k]), skin(f[k], LHAND[k]))[..., None]; edge = LARM[k][:{"D": 4, 0: 6}.get(k, 6)]
        back = np.zeros((H, W, 4), np.float32); back[:] = (44, 37, 38, 255); p["L", k] = over(q, back * poly([(x + 1.5, y) for x, y in edge] + [(x - 45, y) for x, y in reversed(edge)])[..., None])     # 体のうしろに隠れる続き。腕が前へ出たときに、すき間が見えないようにする
    # つかんだ所：指を輪に掛けたまま、柄をにぎる（逆手）。そでは3人目、手は腰でにぎっている絵から作る（4人目の手は、柄がこぶしを縦に突き抜けていて、持てない形だった）
    for side, src, J, R, hand, deg, size, tuck in (("R", "D", JR, RINGR, RHAND, GRIPR - 53.4, 0.85, 6), ("L", 0, JL, RINGL, LHAND, GRIPL - 40.6, 1.0, 4)):
        sleeve = f[2] * poly(RARM[2])[..., None] if side == "R" else over(f[2] * poly(LARM[2])[..., None], p["L", 2] * (XX < 416)[..., None])     # そでは、回しているときの絵と同じにして、手だけが変わるようにする
        p[side, 3], to = regrip(sleeve, f[src] * skin(f[src], hand[src])[..., None], J[src][2:], J[2][2], deg, size, tuck); R[3] = to(R[src]); J[3] = [*J[2][:3], to(J[src][3])]
    for (side, k), deg in FINGER.items(): p[side, k], p[side, k, "tip"] = thread(p[side, k], (RINGR if side == "R" else RINGL)[k], deg)
    # 腰に差したままのクナイ（立ち絵から）
    d = f["D"]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    hip = np.maximum(np.clip(16.5 - np.hypot(xx - 332.5, yy - 430), 0, 1), np.maximum(poly([(322, 441), (338, 441), (328, 470), (312, 470)], 0.5), poly([(306, 498), (320, 498), (325, 541), (283, 622), (277, 641), (274, 641), (279, 600), (285, 531)], 0.5)))
    p["hipR"] = d * hip[..., None]
    p["hipL"] = d * np.maximum(np.clip(17 - np.hypot(xx - 415, yy - 442), 0, 1), poly([(400, 455), (420, 455), (412, 486), (421, 512), (412, 539), (398, 505)], 0.5))[..., None]
    # 体：立ち絵から腕とクナイを取り、隠れていた所を3人目の絵で埋める（腰から下は少しずれているので合わせる）
    s = np.clip((yy - 385) / 60, 0, 1); s = s * s * (3 - 2 * s); back = np.clip(cv2.remap(f[2], xx - 4 * s, yy - 4 * s, cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)), 0, 255)
    gone = np.maximum(poly(RARM["D"], 0), np.maximum(skin(d, RHAND["D"]), hip)); gone = cv2.dilate(gone, np.ones((5, 5), np.uint8))
    armb = cv2.remap(np.maximum(poly(RARM[2], 0), skin(f[2], RHAND[2])), xx - 4 * s, yy - 4 * s, cv2.INTER_LINEAR); armb = cv2.dilate(armb, np.ones((5, 5), np.uint8))
    chest = poly([(303, 226), (284, 240), (276, 270), (276, 335), (287, 372), (299, 420), (306, 448), (418, 452), (418, 226)], 0) > 0.5
    tail = (xx < 285) & (yy < 350); use = (gone > 0.02) | tail; body = np.where(use[..., None], back * (1 - armb[..., None]), d)
    hole = (use & (armb > 0.02) & chest); body = paint(body, hole, 4)
    # 右腰のクナイの輪で隠れていた、帯の上のふち。すぐ下の帯の絵を写し、ふちの線を引く（抜く瞬間だけ見える）
    top = 424 + (xx - 300) * 0.31; band = poly([(303, 415), (346, 415), (347, 452), (303, 446)], 0.8); low = body.copy(); low[430 - 12:452] = body[430:452 + 12]; belt = np.clip(yy - top, 0, 1)
    q = np.dstack([np.full((H, W, 3), (47, 39, 40), np.float32) * (1 - belt[..., None]) + low[..., :3] * belt[..., None], np.full((H, W), 255, np.float32)]); q[..., :3] *= np.clip(np.abs(yy - top) / 1.6, 0.25, 1)[..., None]
    fix = band * np.clip((443 - yy) / 4, 0, 1) * np.clip((yy - 416) / 5, 0, 1); body = q * fix[..., None] + body * (1 - fix[..., None])
    under = np.zeros((H, W, 4), np.float32); under[:] = (38, 32, 34, 255); body = over(body, under * poly([(267, 258), (276, 243), (284, 232), (293, 226), (304, 221), (322, 226), (330, 240), (305, 250), (288, 252), (278, 262), (270, 264)], 0.8)[..., None])     # えり巻きと肩の間の、すき間をふさぐ影
    front = poly([(416.5, 340), (417, 372), (413, 396), (407, 419), (403, 432), (406, 447), (409, 455), (411.5, 468), (410, 483), (405, 494), (401, 503), (403.5, 512), (412, 538), (600, 538), (600, 340)], 0)   # 胸と腹の前のふち。左腕と左腰のクナイを外す
    body = body * (1 - front[..., None]); p["body"] = body
    for i, q in enumerate(c["blink"], 1): p["body", i] = np.dstack([np.clip(body[..., :3] + q, 0, 255), body[..., 3]])
    return p

if __name__ == "__main__":
    import pickle, sys
    p = build(); pickle.dump(p, open(sys.argv[1], "wb"))
