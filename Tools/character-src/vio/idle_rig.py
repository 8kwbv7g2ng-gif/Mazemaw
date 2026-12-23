"""ヴィオの待機を滑らかに動かす。Muse の絵を部品（体・左腕・手に持つ地図・下を見る目）に分け、コマとコマの間の形を作る。

動画にして確かめるのは idle_preview.py。ここの pose(t) が「何秒に何をするか」、draw(t) が「その形の絵」。
部品にした絵：1〜4番（sheet1a_idle.png）、6・7番（check/idle_3b_v1_muse.png の1・3人目）、左腕と前の地図が無い体（同じ絵の2人目）
座標は、1メートル＝440画素の絵（520×1010）の画素。後ろ足のかかとが (250, 960)
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
METRE, W, H, FOOT = 440, 520, 1010, (250, 960)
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
def poly(*p):
    m = Image.new("L", (W * 2, H * 2))
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in p], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(1.4)).resize((W, H), Image.Resampling.BICUBIC)).astype(np.float32) / 255


def box(x0, y0, x1, y1):
    return poly((x0, y0), (x1, y0), (x1, y1), (x0, y1))


def sample(im, sx, sy):
    sx, sy = np.clip(sx, 0, W - 1.001), np.clip(sy, 0, H - 1.001)
    i, j = sy.astype(np.int32), sx.astype(np.int32)
    a, c = (sy - i)[..., None], (sx - j)[..., None]
    return (im[i, j] * (1 - a) + im[i + 1, j] * a) * (1 - c) + (im[i, j + 1] * (1 - a) + im[i + 1, j + 1] * a) * c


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
# 左腕（奥の腕）の切り抜き。6・7番は、地図を持つ手から袖まで
CUT = {
    1: poly((392, 193), (398, 189), (412, 194), (431, 204), (436, 218), (440, 227), (446, 229), (457, 262), (473, 310), (480, 335), (476, 354), (462, 368), (440, 364), (392, 346), (384, 330), (384, 294), (398, 294), (424, 312), (427, 311), (426, 295), (417, 274), (411, 272), (404, 246), (404, 240), (399, 229), (391, 214), (389, 208), (394, 207)),
    2: poly((379, 221), (384, 218), (390, 214), (399, 216), (407, 225), (415, 241), (420, 239), (439, 270), (477, 330), (474, 347), (463, 365), (440, 364), (392, 346), (384, 330), (384, 294), (400, 298), (418, 310), (419, 308), (411, 295), (403, 291), (384, 268), (382, 262), (377, 256), (366, 246), (367, 236)),
    3: poly((361, 253), (368, 257), (379, 258), (391, 271), (402, 286), (409, 284), (416, 296), (424, 320), (440, 380), (434, 402), (424, 415), (411, 410), (391, 395), (382, 388), (382, 340), (387, 335), (382, 325), (378, 312), (376, 300), (371, 296), (364, 294), (357, 284), (353, 272), (353, 261), (357, 254)),
    4: poly((389, 350), (398, 343), (405, 338), (412, 337), (426, 341), (434, 352), (434, 382), (433, 392), (420, 412), (405, 428), (388, 438), (370, 436), (370, 376), (388, 376), (394, 370), (390, 358)),
    6: poly((366, 394), (430, 403), (455, 416), (465, 440), (464, 463), (456, 463), (450, 456), (440, 454), (420, 449), (412, 454), (404, 445), (396, 436), (380, 428), (366, 424)),
    7: poly((366, 390), (424, 415), (448, 430), (452, 446), (468, 474), (466, 492), (460, 500), (466, 527), (462, 532), (456, 528), (449, 506), (440, 508), (432, 498), (424, 478), (420, 474), (398, 458), (378, 444), (366, 440)),
}
ARM = {k: F[k] * m[..., None] for k, m in CUT.items()}
# そのうち、顔や体の手前に出る所（手と袖口）
FRONT = {1: box(380, 150, 520, 247), 2: box(350, 150, 520, 292), 3: box(340, 150, 520, 336), 4: box(389, 300, 520, 400)}
# 腕の目印：指先から肩の側へ。同じ番目が、同じ場所を指す
UP = {  # 1〜4番：手 → 袖口 → ひじ → 肩
    1: vec((393, 197), (393, 212), (427, 207), (436, 232), (412, 241), (442, 231), (408, 244), (453, 260), (414, 271), (476, 338), (458, 363), (428, 315), (388, 297), (391, 342)),
    2: vec((381, 224), (371, 239), (398, 219), (412, 248), (392, 262), (417, 241), (387, 266), (434, 269), (401, 288), (473, 333), (460, 360), (418, 310), (388, 297), (391, 342)),
    3: vec((356, 268), (366, 293), (380, 262), (401, 288), (385, 307), (407, 289), (381, 310), (419, 320), (388, 334), (436, 385), (422, 411), (387, 348), (387, 338), (383, 386)),
    4: vec((406, 345), (394, 356), (425, 349), (429, 376), (403, 383), (431, 380), (394, 377), (420, 406), (389, 392), (408, 421), (388, 434), (385, 382), (383, 376), (377, 434)),
}
HOLD = vec((458, 461), (447, 453), (450, 424), (424, 414), (412, 445), (427, 408), (410, 452), (393, 403), (386, 428), (376, 399), (376, 428))      # 6番：地図をつまむ手
POINT = vec((462, 528), (440, 505), (464, 476), (442, 441), (422, 465), (446, 436), (420, 471), (420, 421), (397, 456), (376, 395), (376, 441))    # 7番：指さす手

# 体：4番から左腕を消し、腕がかかっていた所だけ「左腕の無い体」の絵で埋める
hole = np.maximum(poly((379, 374), (389, 374), (520, 300), (520, 445), (378, 445), (378, 424)), ss(386, 392, np.arange(W))[None, :] * box(380, 330, 520, 380))[..., None]
BODY = (F[4] * (1 - hole) + F["bare"] * hole).astype(np.float32)
# 手に持つ地図：6番から。ふちに残った背景の緑は、紙の色へ寄せる
PAPER_CUT = poly((345, 419), (362, 424), (380, 430), (396, 437), (405, 448), (415, 456), (428, 460), (434, 464), (445, 457), (450, 457), (456, 464), (465, 466), (465, 480), (520, 600), (520, 690), (440, 690), (400, 520), (378, 474), (372, 456), (362, 444), (354, 436), (349, 428))
PAPER = F[6] * PAPER_CUT[..., None]
PAPER[..., 1] = np.minimum(PAPER[..., 1], PAPER[..., 0] * .84)
# 地図のはしを持つ右手（6番）。地図を出している間だけ、体の右手と入れかえる
hand = (box(285, 392, 378, 476) * (1 - PAPER_CUT))[..., None]
BODY_HOLD = (BODY * (1 - hand) + F[6] * hand).astype(np.float32)
# 下を見る目：7番の頭を、4番の頭に重なる角度・大きさ・位置（差が一番小さくなる値を探して決めた）へ直して、目のまわりだけ写す
_t, _x, _y = np.radians(6.75), XX - 340, YY - 190
_down = sample(F[7], 1.026 * (_x * np.cos(_t) - _y * np.sin(_t)) + 344.75, 1.026 * (_x * np.sin(_t) + _y * np.cos(_t)) + 187.5)
EYES = box(354, 188, 394, 214)[..., None]
EYE_AT = (slice(180, 222), slice(346, 402))

END, TIP, DROP = vec(345, 424), vec(458, 458), vec(44, 207)      # 地図の、右手が持つはし・左手が持つ角・角から垂れた先まで

SLIDE = vec(-92, -6)                                             # しまっている時の、左手のずれ（体の後ろに隠れる所）


def paper(tip, drop):
    """地図を、左手の位置 tip と垂れる向き drop に合わせて、のばす・傾ける。小さく出ている時は、細かく取って平均する（ギザギザを防ぐ）"""
    back = np.column_stack([TIP - END, DROP]) @ np.linalg.inv(np.column_stack([tip - END, drop]))
    x0, x1 = 330, W
    y0, y1 = 400, min(H, int(max(tip[1] + drop[1], 480) + 40))
    out, sum_, n = np.zeros((H, W, 4), np.float32), 0, 3 if drop[1] < 150 else 1
    for i in range(n):
        for j in range(n):
            px, py = XX[y0:y1, x0:x1] - END[0] + (i + .5) / n - .5, YY[y0:y1, x0:x1] - END[1] + (j + .5) / n - .5
            qx, qy = back[0, 0] * px + back[0, 1] * py + END[0], back[1, 0] * px + back[1, 1] * py + END[1]
            sum_ = sum_ + sample(PAPER, qx, qy) * ((qx < W - 1) & (qy < H - 1) & (qx > 0) & (qy > 0))[..., None]
    out[y0:y1, x0:x1] = sum_ / (n * n)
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
# 1周20秒。0〜7.6秒と19.6秒からは、眼鏡に手をやったまま呼吸だけ
DOWN = (7.6, 8.7)            # 手を下ろす
REACH = (8.5, 9.0)           # 体の後ろの地図の束へ、手を入れる
PULL = (9.0, 11.0)           # 地図をゆっくり引き出す（始めの0.3秒ほどは、まだ体の後ろにあって見えない）
SHIFT = (11.3, 12.0)         # 地図を見てから、指をのばす
READ = (12.0, 16.0)          # 地図を指さして、道をなぞる
UNSHIFT = (16.0, 16.55)      # つまみ直す
STOW = (16.5, 17.7)          # 地図をしまう
OUT = (17.7, 18.2)           # 手を出す
LIFT = (18.05, 19.0)         # 手を上げる
PUSH = (18.9, 19.25, 19.4, 19.9)   # 眼鏡を上げて、もどす
# 指でなぞる道：[READ の始まりからの秒, 横, 縦]。間は止まらずになめらかに、同じ値が続く所は少し止まる
TRACE = [(0, 0, 0), (.35, 0, 0), (1.15, -17, 7), (1.45, -17, 7), (2.3, -31, -9), (2.55, -31, -9), (3.2, -9, 9), (3.35, -9, 9), (3.47, -9, 2), (3.6, -9, 10), (3.72, -9, 3), (3.85, -9, 9), (4.0, -8, 8)]
WALK = np.array([0, 35, 90, 185]) / 185      # 1→2→3→4番の、手の動く道のり。速さをそろえるために使う


def track(rows, t):
    for (a, *p), (b, *q) in zip(rows, rows[1:]):
        if t <= b:
            return vec(*p) + (vec(*q) - vec(*p)) * ss(a, b, t)
    return vec(*rows[-1][1:])


def on(a, b, t):
    """a の間に 0→1、b の間に 1→0"""
    return float(ss(*a, t) * (1 - ss(*b, t)))


def pose(t):
    t = t % LOOP
    out = on(PULL, STOW, t)                     # 地図をどれだけ引き出したか
    point = on(SHIFT, UNSHIFT, t)               # つまむ手 → 指さす手
    push = float(ss(PUSH[0], PUSH[1], t) * (1 - ss(PUSH[2], PUSH[3], t)))
    return dict(
        t=t, out=out, point=point, push=push,
        low=float(np.interp(on(DOWN, LIFT, t), WALK, range(4))),         # 0＝眼鏡に手 … 3＝胸の前
        hide=on(REACH, OUT, t),
        paper=PULL[0] <= t < STOW[1],
        finger=track(TRACE, t - READ[0]) * point if t > READ[0] else vec(0, 0),
        head=2.5 * on(REACH, OUT, t) + 7.5 * out - 2.5 * point - 3 * push + .9 * np.sin((t - READ[0]) * 1.9) * point,
        eyes=on((REACH[0], REACH[0] + .2), (OUT[0], OUT[0] + .2), t),
    )


def draw(t):
    """奥から順に：左腕 → 体 → 手に持つ地図 → 地図を持つ指。返す絵は、色に透明度をかけた形"""
    p = pose(t)
    grab = float(ss(.5, .8, p["out"]))
    body = BODY * (1 - grab) + BODY_HOLD * grab if grab else BODY
    if p["eyes"]:
        body = body.copy()
        m = EYES[EYE_AT] * p["eyes"]
        body[EYE_AT] = body[EYE_AT] * (1 - m) + _down[EYE_AT] * m
    body = bow(body, p["head"])
    if p["paper"]:
        sleeve = np.clip((POINT[:, :1] - 376) / 50, 0, 1)                     # 指は大きく、肩の側は動かさない
        slide = SLIDE * (1 - p["out"])
        arm, _ = mix(6, 7, HOLD, POINT, p["point"], slide + p["finger"] * sleeve)
        tip = lambda q: TIP + SLIDE * (1 - q["out"]) + vec(7, 34) * q["point"] + q["finger"] * .12
        lag = tip(pose(max(t % LOOP - .16, PULL[0]))) - tip(p)                # 垂れた先は、手より少しおくれて付いてくる
        drop = (DROP + vec(-3, -16) * p["point"]) * (.3 + .7 * p["out"]) + vec(lag[0] * .7 + 3.5 * np.sin(t / 5 * 2 * np.pi - .6) * p["out"], 0)
        sheet = paper(tip(p), drop)
        cover = body[..., 3:] / 255
        im = over(body, over(arm, sheet))
        return over(over(arm * (1 - cover), sheet * grab), im) if grab else im
    i = min(int(p["low"]), 2)
    lift = np.clip((330 - UP[1][:, 1:]) / 60, 0, 1) * vec(-4, -6) * p["push"]  # 眼鏡を押し上げる
    arm, front = mix(i + 1, i + 2, UP[i + 1], UP[i + 2], p["low"] - i, vec(-64, 26) * p["hide"] + lift, True)
    im = over(body, arm)
    return over(arm * front * (1 - p["hide"] > .999), im)
