"""ヴィオの待機を滑らかに動かす。Muse の絵を部品（体・左腕・手に持つ地図・下を見る目）に分け、コマとコマの間の形を作る。

動画にして確かめるのは idle_preview.py。ここの pose(t) が「何秒に何をするか」、draw(t) が「その形の絵」。
部品にした絵：1〜4番（sheet1a_idle.png）、左腕と前の地図が無い体・ひらいた地図・下を見る目（check/idle_3b_v1_muse.png の2・1・3人目）
座標は、1メートル＝440画素の絵（600×1010）の画素。後ろ足のかかとが (250, 960)
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
METRE, W, H, FOOT = 440, 600, 1010, (250, 960)
LOOP = 20.0


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def vec(*p):
    return np.array(p, float)


# ---- 1. 絵を読んで、足もとをそろえる -------------------------------------------------
def load():
    spec = importlib.util.spec_from_file_location("art", HERE.parents[2] / "tools/make-frame-art.py")
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)

    def people(name):
        rgb, al = art.key(Image.open(HERE / name).convert("RGB").resize(art.SHEET, Image.Resampling.BICUBIC))
        rgb, out = art.warm_edge(rgb, al), []
        for a, _ in art.people(al, 4, 1):
            fx, fy = art.heel(a, METRE)
            x, y = round(fx) - FOOT[0], round(fy) - FOOT[1]
            im = np.dstack([rgb.clip(0, 255) * a[..., None], a * 255])      # 色に透明度をかけた形で持つ（ふちの色がにごらない）
            c = np.zeros((H, W, 4), np.float32)
            x0, y0, x1, y1 = max(0, x), max(0, y), min(im.shape[1], x + W), min(im.shape[0], y + H)
            c[y0 - y:y1 - y, x0 - x:x1 - x] = im[y0:y1, x0:x1]
            out.append(c)
        return out

    f = dict(zip((1, 2, 3, 4), people("sheet1a_idle.png")))
    f[6], f["bare"], f[7], _ = people("check/idle_3b_v1_muse.png")
    # 絵ごとに数画素ずれているので、動かない所（コートとズボン）が4番に一番よく重なる位置へ寄せる
    at = (slice(560, 900), slice(60, 330), slice(0, 3))
    for k in f:
        if k != 4:
            moved = {(dx, dy): np.roll(f[k], (dy, dx), (0, 1)) for dx in range(-3, 4) for dy in range(-2, 6)}
            f[k] = min(moved.values(), key=lambda m: np.abs(m[at] - f[4][at]).mean())
    return f


# ---- 2. 絵を曲げる道具 ---------------------------------------------------------------
def poly(*p, soft=.7):
    m = Image.new("L", (W * 2, H * 2))
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in p], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(soft * 2)).resize((W, H), Image.Resampling.BICUBIC)).astype(np.float32) / 255


def box(x0, y0, x1, y1):
    return poly((x0, y0), (x1, y0), (x1, y1), (x0, y1))


def sample(im, sx, sy):
    h, w = im.shape[:2]
    sx, sy = np.clip(sx, 0, w - 1.001).astype(np.float32), np.clip(sy, 0, h - 1.001).astype(np.float32)
    i, j = sy.astype(np.int32), sx.astype(np.int32)
    a, c, flat, at = (sy - i)[..., None], (sx - j)[..., None], im.reshape(h * w, -1), i * w + j
    get = lambda k: np.take(flat, at + k, axis=0)
    return (get(0) * (1 - a) + get(w) * a) * (1 - c) + (get(1) * (1 - a) + get(w + 1) * a) * c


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
        o = np.zeros_like(im)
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


def over(a, b):
    return a + b * (1 - a[..., 3:] / 255)


# ---- 3. 部品 ---------------------------------------------------------------------------
F = load()
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
# 左腕（奥の腕）の切り抜き
CUT = {
    1: poly((392, 193), (398, 189), (412, 194), (431, 204), (436, 218), (440, 227), (446, 229), (457, 262), (473, 310), (480, 335), (476, 354), (462, 368), (440, 364), (392, 346), (384, 330), (384, 294), (398, 294), (424, 312), (427, 311), (426, 295), (417, 274), (411, 272), (404, 246), (404, 240), (399, 229), (391, 214), (389, 208), (394, 207)),
    2: poly((379, 221), (384, 218), (390, 214), (399, 216), (407, 225), (415, 241), (420, 239), (439, 270), (477, 330), (474, 347), (463, 365), (440, 364), (392, 346), (384, 330), (384, 294), (400, 298), (418, 310), (419, 308), (411, 295), (403, 291), (384, 268), (382, 262), (377, 256), (366, 246), (367, 236)),
    3: poly((361, 253), (368, 257), (379, 258), (391, 271), (402, 286), (409, 284), (416, 296), (424, 320), (440, 380), (434, 402), (424, 415), (411, 410), (391, 395), (382, 388), (385, 366), (393, 347), (391, 332), (384, 322), (378, 312), (376, 300), (371, 296), (364, 294), (357, 284), (353, 272), (353, 261), (357, 254)),
    4: poly((389, 350), (398, 343), (405, 338), (412, 337), (426, 341), (434, 352), (434, 382), (433, 392), (420, 412), (405, 428), (388, 438), (370, 436), (370, 376), (388, 376), (394, 370), (390, 358)),
}
ARM = {k: F[k] * m[..., None] for k, m in CUT.items()}
for a in ARM.values():          # 指のふちに残った背景の緑を、肌の色へ寄せる（紺の袖はそのまま）
    a[..., 1] = np.where(a[..., 0] > a[..., 2] * 1.15, np.minimum(a[..., 1], a[..., 0] * .8), a[..., 1])
# 1番の指先に付いている、眼鏡と髪の黒い所は外す（構えのときは、下の体の絵の眼鏡と髪が見える）
_tip = F[1][186:217, 386:402]
ARM[1][186:217, 386:402] *= (ss(70, 130, _tip[..., 0]) * ss(1.2, 1.5, _tip[..., 0] / (_tip[..., 2] + 1)))[..., None]
# 4番の袖の元には、腰の金具がかかっている。手をのばすと見えるので、すぐ右の袖の色でうめる
ARM[4][376:440, 340:387] = ARM[4][376:440, 387:388]
# そのうち、顔や体の手前に出る所（手と袖口）
FRONT = {1: box(380, 150, 520, 247), 2: box(350, 150, 520, 292), 3: box(340, 150, 520, 336), 4: box(389, 300, 520, 400)}
# 腕の目印：指先から肩の側へ。同じ番目が、同じ場所を指す
UP = {  # 1〜4番：手 → 袖口 → ひじ → 肩
    1: vec((393, 197), (393, 212), (427, 207), (436, 232), (412, 241), (442, 231), (408, 244), (453, 260), (414, 271), (476, 338), (458, 363), (428, 315), (388, 297), (391, 342)),
    2: vec((381, 224), (371, 239), (398, 219), (412, 248), (392, 262), (417, 241), (387, 266), (434, 269), (401, 288), (473, 333), (460, 360), (418, 310), (388, 297), (391, 342)),
    3: vec((356, 268), (366, 293), (380, 262), (401, 288), (385, 307), (407, 289), (381, 310), (419, 320), (388, 334), (436, 385), (422, 411), (387, 348), (387, 338), (383, 386)),
    4: vec((406, 345), (394, 356), (425, 349), (429, 376), (403, 383), (431, 380), (394, 377), (420, 406), (389, 392), (408, 421), (388, 434), (385, 382), (383, 376), (377, 434)),
}

# 体：4番から左腕を消し、腕がかかっていた所だけ「左腕の無い体」の絵で埋める
hole = np.maximum(poly((379, 374), (389, 374), (520, 300), (520, 445), (378, 445), (378, 424)), ss(386, 392, np.arange(W))[None, :] * box(380, 330, 520, 380))[..., None]
BODY = (F[4] * (1 - hole) + F["bare"] * hole).astype(np.float32)
# ひらいた地図：6番から。ふちに残った背景の緑は、紙の色へ寄せる
PAPER_CUT = poly((345, 419), (362, 424), (380, 430), (396, 437), (405, 448), (415, 456), (428, 460), (434, 464), (445, 457), (450, 457), (456, 464), (465, 466), (465, 480), (520, 600), (520, 690), (440, 690), (400, 520), (378, 474), (372, 456), (362, 444), (354, 436), (349, 428))
PAPER = F[6] * PAPER_CUT[..., None]
PAPER[..., 1] = np.minimum(PAPER[..., 1], PAPER[..., 0] * .84)
# 太い巻物の口。巻いた地図は、この中から出てくる
MOUTH = poly((357, 383), (354, 390), (355, 400), (359, 409), (364, 416), (364, 1000), (600, 1000), (600, 340), (364, 340), soft=.8)[..., None]
# 下を見る目：7番の頭を、4番の頭に重なる角度・大きさ・位置（差が一番小さくなる値を探して決めた）へ直して、目のまわりだけ写す
_t, _x, _y = np.radians(6.75), XX - 340, YY - 190
_down = sample(F[7], 1.026 * (_x * np.cos(_t) - _y * np.sin(_t)) + 344.75, 1.026 * (_x * np.sin(_t) + _y * np.cos(_t)) + 187.5)
EYES = box(354, 188, 394, 214)[..., None]
EYE_AT = (slice(180, 222), slice(346, 402))

CORE, TUBE = vec(361, 400), vec(.953, -.303)                     # 太い巻物の口の真ん中と、巻物の向き
LONG = 74                                                        # 巻いた地図の長さ。ひらいた地図の幅と同じ（大きさは、いつも変えない）
OUT = 34                                                         # ふだん、口から出ている長さ
# ひらいた地図に使う所：6番の地図の、左上の角・上のはしの向き・下への向き（長さは、出す先の画素とほぼ同じ）
SRC, SRC_U, SRC_V = vec(396, 458), vec(70, 13), vec(41, 150)
TALL = 1.42                                                      # 破れた先までの長さ（SRC_V の何倍か）


def paper(corner, across, along, down):
    """ひらいた地図。corner＝左上の角、across・along＝上のはしと、垂れる向き、down＝どこまでほどけたか（0〜TALL）"""
    y0, y1 = max(0, int(corner[1]) - 20), min(H, int(corner[1] + across[1] + along[1] * TALL) + 20)
    x0, x1 = max(0, int(corner[0]) - 40), min(W, int(corner[0] + across[0]) + 40)
    px, py = XX[y0:y1, x0:x1] - corner[0], YY[y0:y1, x0:x1] - corner[1]
    k = across[0] * along[1] - across[1] * along[0]
    u, v = (px * along[1] - py * along[0]) / k, (across[0] * py - across[1] * px) / k
    im = sample(PAPER, SRC[0] + u * SRC_U[0] + v * SRC_V[0], SRC[1] + u * SRC_U[1] + v * SRC_V[1])
    rough = .012 * np.sin(v * 47) + .02 * np.sin(v * 19 + 1)              # 切った左と上のふちも、破れた紙らしくする
    side, top = (u - rough) * np.hypot(*across), (v - .4 * rough) * np.hypot(*along)
    im[..., :3] *= (1 - .6 * ss(2.2, .3, side) * ss(.75, .55, v))[..., None] * (1 - .5 * ss(.1, 0, down - v) * (down < TALL))[..., None]
    out = np.zeros((H, W, 4), np.float32)
    out[y0:y1, x0:x1] = im * (np.clip(side + .5, 0, 1) * np.clip(top + .5, 0, 1) * np.clip((down - v) * 150 + .5, 0, 1) * (u < 1.3))[..., None]
    return out


def scroll(left, right, r0, r1):
    """巻いた地図。left・right＝両はしの真ん中、r0・r1＝左と右の太さの半分。絵は、抱えている巻物の紙と口を写す"""
    out = np.zeros((H, W, 4), np.float32)
    if max(r0, r1) < 1.2:
        return out
    x0, x1 = max(0, int(min(left[0], right[0]) - 20)), min(W, int(max(left[0], right[0]) + 20))
    y0, y1 = int(min(left[1], right[1]) - 24), int(max(left[1], right[1]) + 24)
    if x1 <= x0:
        return out
    n = np.hypot(*(right - left))
    d = (right - left) / n
    px, py = XX[y0:y1, x0:x1] - left[0], YY[y0:y1, x0:x1] - left[1]
    a, c = px * d[0] + py * d[1], py * d[0] - px * d[1]                 # 長さの向き・太さの向き
    r = r0 + (r1 - r0) * np.clip(a / n, 0, 1)
    e, bulge = c / r, np.sqrt(np.clip(1 - (c / r) ** 2, 0, 1))
    k = np.clip(a / n, 0, 1)
    skin = sample(BODY, 162 + 76 * k + 5 * e, 468 - 27 * k + 14 * e)        # 抱えている巻物の、左下の紙
    skin[..., :3] *= (1 - .5 * ss(.1, 1, e) - .82 * ss(.0, 1.6, 1.6 - r * (1 - np.abs(e))))[..., None]    # 下側のかげと、ペンの線
    m = np.clip(r - np.abs(c) + .5, 0, 1) * np.clip(a + .3 * r * bulge + .5, 0, 1) * np.clip(n - a + .5, 0, 1)
    im = skin * m[..., None]
    f, g = (a - n) / (.42 * r1), c / r1                                   # 右はしの口（うず巻き）
    cap = sample(BODY, 349.5 + 9.5 * f + 6 * g, 361.5 - 3 * f + 20 * g)
    q = np.sqrt(f * f + g * g)
    cap[..., :3] *= (1 - .7 * ss(.72, 1, q))[..., None]
    out[y0:y1, x0:x1] = over(cap * np.clip((1 - q) * .55 * r1 + .5, 0, 1)[..., None], im)
    return out


def bow(im, deg):
    """首から上を前へ傾ける（度）。首の下へ行くほど弱くして、肩は動かさない"""
    if abs(deg) < .02:
        return im
    n, r = 330, im.copy()
    t, x, y = np.radians(-deg) * (1 - ss(225, 300, YY[:n])), XX[:n] - 330, YY[:n] - 262
    r[:n] = sample(im, x * np.cos(t) - y * np.sin(t) + 330, x * np.sin(t) + y * np.cos(t) + 262)
    return r


def mix(a, b, pa, pb, s, move, front=False):
    """腕の絵 a から b への間の形。move＝目印ごとに足すずれ。真ん中のわずかな間だけ、2枚を重ねて入れかえる"""
    dst, w = between(pa, pb, s) + move, float(ss(.36, .64, s))
    im = np.zeros((H, W, 4), np.float32)
    fr = np.zeros((H, W, 1), np.float32)
    for k, p, z in ((a, pa, 1 - w), (b, pb, w)):
        if z > 0:
            r = bend([ARM[k]] + ([FRONT[k][..., None]] if front else []), p, dst)
            im += r[0] * z
            fr += r[1] * z if front else 0
    return im, fr


# ---- 4. 何秒に何をするか ----------------------------------------------------------------
# 1周20秒。0〜6.6秒は、眼鏡に手をやったまま呼吸だけ。左手は、いつも見える所を通す
DOWN = (6.6, 7.7)            # 手を胸の前へ下ろす
REACH = (7.5, 8.2)           # 口から出ている、巻いた地図のはしをつかむ
PULL = (8.3, 9.3)            # ゆっくり引き抜く
RAISE = (9.2, 10.6)          # 目の高さまで持ち上げる
FALL = (10.7, 11.6)          # 下へくるくるとほどける
NEAR = (12.6, 13.3, 14.5, 15.2)   # 読みながら、顔へ少し近づけて、もどす
ROLL = (15.7, 16.4)          # 巻き上げる
LOWER = (16.4, 17.5)         # 口の前まで下ろす
STOW = (17.4, 18.2)          # 口の中へ戻す
LEAVE = (18.25, 18.75)       # 手をはなす
LIFT = (18.6, 19.5)          # 手を眼鏡へ上げる
PUSH = (19.35, 19.6, 19.7, 19.98)   # 眼鏡を上げて、もどす
WALK = np.array([0, 35, 90, 185]) / 185      # 1→2→3→4番の、手の動く道のり。速さをそろえるために使う


def on(a, b, t):
    """a の間に 0→1、b の間に 1→0"""
    return float(ss(*a, t) * (1 - ss(*b, t)))


def turned(p, about, to, deg):
    c, n = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    q = p - about
    return np.stack([q[:, 0] * c - q[:, 1] * n, q[:, 0] * n + q[:, 1] * c], -1) + to


def reach_out():
    """眼鏡に手をやる腕（1番）を、前へのばした形にする。ひじから先・手首から先を別々に回して、目印がどれだけ動くかを返す"""
    p, elbow, wrist = UP[1], vec(458, 335), vec(426, 238)
    elbow2 = vec(511, 338)
    wrist2 = turned(wrist[None], elbow, elbow2, 40)[0]
    q = p.copy()
    q[:5] = turned(p[:5], wrist, wrist2, 16)
    q[5:9] = turned(p[5:9], elbow, elbow2, 40)
    q[9:12] = turned(p[9:12], elbow, elbow2, 18)
    return q - p


AHEAD = reach_out()
ROOT = vec(1, 1, 1, 1, 1, 1, 1, .92, .9, .55, .1, 0, 0, 0)[:, None]      # 手は動かし、体の後ろに入る袖の元は動かさない
CUFF = vec(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .85, .75, 0)[:, None]        # 4番だけは、この2つが袖口のすぐ横にあるので、手に付いて動く


def pose(t):
    t = t % LOOP
    push = float(ss(PUSH[0], PUSH[1], t) * (1 - ss(PUSH[2], PUSH[3], t)))
    near = float(ss(NEAR[0], NEAR[1], t) * (1 - ss(NEAR[2], NEAR[3], t)))
    up = on((RAISE[0], RAISE[1] - .2), (LOWER[0] + .1, LOWER[1]), t)       # 胸の前 → 目の高さ
    ahead = on((RAISE[0] + .15, RAISE[1]), (LOWER[0], LOWER[1] - .15), t)  # 腕を前へのばす
    x = np.clip((t - FALL[0]) / (FALL[1] - FALL[0]), 0, 1)
    look = on(REACH, LEAVE, t)
    return dict(
        t=t, push=push, near=near, ahead=ahead,
        low=float(np.interp(on(DOWN, LIFT, t) * (1 - up), WALK, range(4))),    # 0＝眼鏡の高さ … 3＝胸の前
        grab=on(REACH, LEAVE, t), out=on(PULL, STOW, t),
        down=TALL * float(x ** 1.5 * (1 - ss(*ROLL, t))),                      # 落ちる時はだんだん速く、巻き上げる時はなめらかに
        head=8 * look * (1 - ahead) + (3.5 + 1.2 * np.sin((t - FALL[1]) * 1.7)) * ahead - 3 * push,
        eyes=on((REACH[0], REACH[0] + .2), (LEAVE[0], LEAVE[0] + .2), t),
    )


def draw(t):
    """奥から順に：左腕 → 体 → 地図 → 左手。返す絵は、色に透明度をかけた形"""
    p = pose(t)
    body = BODY
    if p["eyes"]:
        body = body.copy()
        m = EYES[EYE_AT] * p["eyes"]
        body[EYE_AT] = body[EYE_AT] * (1 - m) + _down[EYE_AT] * m
    body = bow(body, p["head"])

    i = min(int(p["low"]), 2)
    s = p["low"] - i
    move = np.clip((330 - UP[1][:, 1:]) / 60, 0, 1) * vec(-4, -6) * p["push"]   # 眼鏡を押し上げる
    move = move + (AHEAD + ROOT * vec(-14, 3) * p["near"]) * p["ahead"]
    chest = p["grab"] * (1 - p["ahead"])
    fist = float(ss(2, 3, p["low"]))
    move = move + (ROOT + CUFF * fist) * (vec(-22, 28) + vec(58, -16) * p["out"]) * chest
    arm, front = mix(i + 1, i + 2, UP[i + 1], UP[i + 2], p["low"] - i, move, True)
    tips = between(UP[i + 1], UP[i + 2], s) + move
    grip = tips[:2].mean(0) + vec(7, 13) * fist                               # つまむ所

    # 巻いた地図の両はし。口に入っている間は、口を支えにして向きが決まる
    home = CORE + TUBE * OUT
    held = p["grab"] >= .999
    right = grip + vec(14 - 5 * fist, -1) if held else home
    far = right - CORE
    dist = np.hypot(*far)
    inside = float(ss(LONG + 14, LONG - 8, dist))
    lean = vec(1, -.05)
    way = (far / dist if dist > 1 else TUBE) * inside + lean * (1 - inside)
    way = way / np.hypot(*way)
    left = right - way * LONG
    swing = 0
    if t % LOOP > FALL[1]:
        swing = 9 * np.exp(-3.2 * (t % LOOP - FALL[1])) * np.sin(8.5 * (t % LOOP - FALL[1]))
    along = vec(-6 + swing + 3 * np.sin(t / 5 * 2 * np.pi - .6), 146)
    down = p["down"]
    rest = np.sqrt(max(0, 1 - down / TALL))                                   # 残りが少ないほど、細い
    ragged = float(np.interp(down, (.9, 1.1, 1.25, TALL), (0, .4, .62, .85)))    # 下のはしは破れていて、左から先に無くなる
    item = scroll(left + (right - left) * ragged + along * down, right + along * down, 9 * rest + .6, 10.5 * rest + .6) * float(ss(TALL * .97, TALL * .82, down))
    if down > 0:
        item = over(item, paper(left, right - left, along, down))
    if inside > 0 and p["ahead"] < .3:
        item = item * MOUTH
    im = over(item, over(body, arm))
    return over(arm * front, im)
