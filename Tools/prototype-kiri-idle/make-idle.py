"""キリの待機を、受け取った絵から作る。ふだんは息をしていて（1回4秒）、20秒に1回、両手で同時にクナイを回す。
使い方：python3 Tools/prototype-kiri-idle/make-idle.py [書き出し先（なければ .tmp/kiri-idle）] [毎秒の枚数（なければ 60）]
作り方：腕は絵を関節で少し曲げてつなぎ、クナイは輪の中心で回し、体は息と沈みでゆがめる。動きの時間は ../pose-guides/kiri-moves/src/side.ts の5番と同じ"""
import math, pathlib, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.dont_write_bytecode = True; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from parts import W, H, JR, JL, RINGR, RINGL, HANGR, HANGL, HELDL, GRIPR, GRIPL, LONG, BLINK, build, over

cv2.setNumThreads(1)            # コマごとに別々の処理で作るので、1つの処理の中では分けない
LEN = 4.0                       # 1回の息の長さ。クナイ回しも同じ長さにして、息の切れ目でつなぐ
EVERY = 20.0                    # この秒ごとに1回、クナイを回す（息だけを4回 → クナイ回しを1回）
TURNS = 3                       # 回す回数（つかむまでの、まるまる回る数）
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
FLOOR = 940
BLINKS = (1.6, 6.4, 6.75, 12.9, 19.4)     # まばたきを始める時（20秒の中の秒。同じ間隔だと機械に見えるので、ばらばらにする。クナイを回している間はしない）
SHUT = (1, 2, 3, 3, 3, 2, 2, 1, 1)        # まばたき1回の閉じ具合の段階（1/60 秒ごと。すばやく閉じて、少しゆっくり開く）
def shut(at):
    """20秒の中の at 秒に、目がどの段階まで閉じているか（0＝開いている）"""
    for b in BLINKS:
        k = int((at - b) * 60 + 1e-6)
        if at >= b - 1e-6 and k < len(SHUT): return SHUT[k]
    return 0
clamp = lambda x, a=0.0, b=1.0: min(b, max(a, x))
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(clamp(x))
EASE = {"both": smooth, "in": lambda x: clamp(x) ** 2, "out": lambda x: 1 - (1 - clamp(x)) ** 2.4, "line": clamp}

# 腕の姿勢の時間割：(秒, 姿勢, そこへ向かう速さの付け方)。姿勢の名前は parts.py の JR・JL
JL["hip"] = [(395, 285), (364, 369), (408, 442), (413, 476)]      # 左手が、体の向こうの左腰でクナイをにぎる所（ひじは体のうしろに隠れる）
JL["past"] = [(395, 285), (404, 396), (497, 384), (533, 379)]     # 前の構えへ戻るとき、少し行きすぎる所
JR["hold"], JL["hold"] = [(303, 262), (312, 392), (434, 466), (483, 489)], [(395, 285), (455, 388), (541, 441), (570, 460)]     # 回し終えて、逆手でつかんで止める所
KEYR = [(0, "D", "both"), (0.52, "D", "both"), (0.65, 1, "in"), (0.80, 2, "out"), (1.70, 2, "both"), (1.80, "hold", "out"), (2.10, "hold", "both"), (2.24, 2, "both"), (2.38, 1, "line"), (2.55, "D", "out"), (LEN, "D", "both")]
KEYL = [(0, "D", "both"), (0.26, "hip", "both"), (0.34, "hip", "both"), (0.49, 0, "both"), (0.65, 1, "in"), (0.80, 2, "out"), (1.70, 2, "both"), (1.80, "hold", "out"), (2.10, "hold", "both"), (2.22, 2, "both"), (2.34, 1, "line"), (2.45, 0, "line"), (2.57, "hip", "out"), (2.70, "hip", "both"), (3.00, "past", "both"), (3.26, "D", "both")] + [(LEN, "D", "both")]
# どの絵を使うか：(この秒から, 絵)
ARTR = [(0, "D"), (0.585, 1), (0.71, 2), (1.745, 3), (2.15, 2), (2.33, 1), (2.46, "D")]
ARTL = [(0, "D"), (0.15, 0), (0.565, 1), (0.71, 2), (1.745, 3), (2.15, 2), (2.30, 1), (2.395, 0), (2.855, "D")]
GRAB = 0.085                    # 輪が、にぎった所と指の間を移るのにかかる秒

def polar(a, b): return math.hypot(b[0] - a[0], b[1] - a[1]), math.atan2(b[1] - a[1], b[0] - a[0])
def near(a, b): return a + math.atan2(math.sin(b - a), math.cos(b - a))
def joints(keys, J, t):
    k = max(i for i in range(len(keys) - 1) if keys[i][0] <= t + 1e-9); (t0, a, _), (t1, b, e) = keys[k], keys[k + 1]; f = EASE[e]((t - t0) / (t1 - t0)); A, B = J[a], J[b]
    out = [tuple(p + (q - p) * f for p, q in zip(A[0], B[0]))]
    for i in range(3):
        (la, aa), (lb, ab) = polar(A[i], A[i + 1]), polar(B[i], B[i + 1]); r, g = la + (lb - la) * f, aa + (near(aa, ab) - aa) * f; out.append((out[-1][0] + r * math.cos(g), out[-1][1] + r * math.sin(g)))
    return out
def art(table, t): return [n for s, n in table if s <= t + 1e-9][-1]

def spin(t, side):
    """クナイの向き（度。減ると 下→前→上→うしろ）と、指が輪に通っている割合"""
    hang, start, grip = (HANGR, HANGR, GRIPR) if side == "R" else (HANGL, HELDL, GRIPL); a0, a1, b0, b1 = 0.50, 1.78, 2.10, 2.55
    if t < a0: return hang + (start - hang) * smooth((t - 0.34) / 0.15), 0.0
    if t < a1:
        x, up = (t - a0) / (a1 - a0), 0.30; g = (x * x / (2 * up) if x < up else x - up / 2) / (1 - up / 2)     # 初めは重く、すぐ同じ速さになり、そのままつかむ
        return start - (start - grip + 360 * TURNS) * g, clamp((t - a0) / GRAB) * clamp((a1 - t) / GRAB)
    if t < b0: s = t - a1; return grip + 7 * math.exp(-s * 16) * math.sin(s * 52), 0.0                       # つかんだ手ごたえの、小さな揺れ
    if t < b1: x = (t - b0) / (b1 - b0); return grip - (360 - hang + grip) * smooth(x), clamp((t - b0) / GRAB) * clamp((b1 - t) / GRAB)
    return hang, 0.0

def bent(table, keys, J, t, side, spinning):
    """腕の絵と、いまの関節・輪の位置"""
    j = joints(keys, J, t); a, w = spin(t, side) if spinning else (HANGR if side == "R" else HANGL, 0.0); free = 1 - (smooth(t / 0.25) - smooth((t - 3.0) / 0.5)) * spinning
    if side == "R": b = breath(t, 0.12, spinning); j[1] = (j[1][0] - 4.5 * b, j[1][1] - 1.5 * b)       # 手は腰のクナイに置いたまま、ひじが外へ開く
    else: b = breath(t, 0.3, spinning) * free; j[1:] = [(x + 2 * b * k, y - 7 * b * k) for (x, y), k in zip(j[1:], (0.3, 1.0, 1.25))]     # 前に出した手が、遅れて上がる
    if w > 0:     # 回している手は、クナイの重さに引かれて小さく回る
        r = math.radians(a + 70); q = 3.4 * w; j[2] = (j[2][0] + q * math.cos(r), j[2][1] + q * math.sin(r)); j[3] = (j[3][0] + 1.5 * q * math.cos(r), j[3][1] + 1.5 * q * math.sin(r)); j[1] = (j[1][0] + 0.4 * q * math.cos(r), j[1][1] + 0.4 * q * math.sin(r))
    if 1.78 <= t < 2.1: s = t - 1.78; d = 6 * math.exp(-s * 11) * math.sin(s * 26); j[1:] = [(x + d * 0.5, y + d * k) for (x, y), k in zip(j[1:], (0.4, 1, 1.2))]     # つかんだ勢いで、手が少し下がって戻る
    return art(table, t), j, a, w

def pull(im, A, B, side):
    """絵 im（関節 A）を、関節 B に合わせて曲げる。各画素が元の絵のどこから来るかを、骨ごとに求めて混ぜる"""
    x0, x1, y0, y1 = (130, 560, 190, 560) if side == "R" else (240, 640, 250, 580); XX, YY = globals()["XX"][y0:y1, x0:x1], globals()["YY"][y0:y1, x0:x1]
    def bone(i, long):
        (la, aa), (lb, ab) = polar(A[i], A[i + 1]), polar(B[i], B[i + 1]); dx, dy = XX - B[i][0], YY - B[i][1]; u = dx * math.cos(ab) + dy * math.sin(ab); v = -dx * math.sin(ab) + dy * math.cos(ab)
        if long: u = np.where(u > 0, u * la / lb, u)
        return A[i][0] + u * math.cos(aa) - v * math.sin(aa), A[i][1] + u * math.sin(aa) + v * math.cos(aa)
    def split(i, soft):
        g1, g2 = polar(B[i - 1], B[i])[1], polar(B[i], B[i + 1])[1]; g = g1 + (near(g1, g2) - g1) / 2; w = np.clip(((XX - B[i][0]) * math.cos(g) + (YY - B[i][1]) * math.sin(g)) / soft + 0.5, 0, 1); return w * w * (3 - 2 * w)
    q = [bone(0, True), bone(1, True), bone(2, False)]; e, w = split(1, 34 if side == "R" else 26), split(2, 12)
    x, y = (((a * (1 - e) + b * e) * (1 - w) + c * w) for a, b, c in zip(*q))
    if side == "R":     # 肩は動かさず、下へ行くほど腕について動く
        g = polar(B[0], B[1])[1]; s = np.clip(((XX - B[0][0]) * math.cos(g) + (YY - B[0][1]) * math.sin(g) + 22) / 62, 0, 1); s = s * s * (3 - 2 * s); x, y = XX + (x - XX) * s, YY + (y - YY) * s
    out = np.zeros((H, W, 4), np.float32); out[y0:y1, x0:x1] = np.clip(cv2.remap(im, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)), 0, 255); return out

def onhand(at, A, B):
    """絵の中の点 at が、曲げたあとどこへ行くか（手の骨について動く）"""
    aa, ab = polar(A[2], A[3])[1], polar(B[2], B[3])[1]; d = ab - aa; x, y = at[0] - A[2][0], at[1] - A[2][1]; return B[2][0] + x * math.cos(d) - y * math.sin(d), B[2][1] + x * math.sin(d) + y * math.cos(d)
def ring(table, J, R, t, j):
    """輪の中心。指を通している絵（1・2）の間は、輪は指から離れない。にぎる・指を通す動きは、にぎっている絵の側だけで、輪の位置をなめらかに移す（半分まで。残りは切り替わりの1コマで進め、輪が手から浮いて見えないようにする）"""
    i = max(k for k, (s, _) in enumerate(table) if s <= t + 1e-9); at = lambda n: onhand(R[n], J[n], j); me = table[i][1]; p = at(me); hook = lambda n: n in (1, 2)
    for k, other in ((i, i - 1), (i + 1, i + 1)):
        if 0 < k < len(table):
            o = table[other][1]; d = abs(t - table[k][0]); f = 0.0 if hook(me) and not hook(o) else 0.5 * (1 - smooth(d / GRAB)); q = at(o) if f else p; p = (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)
    return p

REACH = (-14, 0)                # 左腰では、柄の右側からにぎる（手が帯の留め金に隠れきらないように）。そのときの輪のずれ
def blade(knife, at, deg, back, near=1.0):
    """クナイを、輪の中心 at・向き deg で描く。back は1コマの間に回った角度（ぶれと、うすい跡にする）。near<1 は、奥へ傾いて柄と刃が短く見えるとき"""
    if near < 0.99: g = np.arange(520, dtype=np.float32); g = np.where(g > 275, 275 + (g - 275) / near, g).astype(np.float32); knife = cv2.remap(knife, np.tile(g, (520, 1)), np.tile(np.arange(520, dtype=np.float32)[:, None], (1, 520)), cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    n = 1 if abs(back) < 2 else min(24, 2 + int(abs(back) * 0.9)); R = 226; bx, by = int(at[0]) - R, int(at[1]) - R; out = np.zeros((2 * R, 2 * R, 4), np.float32)     # 輪のまわりだけを描く
    for i in range(n):
        a = math.radians(deg + (back * 0.35 * i / max(1, n - 1))); c, s = math.cos(a), math.sin(a); m = np.float32([[c, -s, at[0] - bx - 260 * c + 260 * s], [s, c, at[1] - by - 260 * s - 260 * c]]); out += cv2.warpAffine(knife, m, (2 * R, 2 * R), flags=cv2.INTER_CUBIC if n == 1 else cv2.INTER_LINEAR) / n
    out = np.clip(out, 0, 255)
    if abs(back) > 3:     # 刃の通った跡。先ほど濃く、うしろへ薄く消える
        g = np.arange(2 * R, dtype=np.float32); x, y = g[None] + bx - at[0], g[:, None] + by - at[1]; r = np.hypot(x, y); span = min(125.0, abs(back) * 9); lag = np.mod((np.degrees(np.arctan2(y, x)) - deg) * math.copysign(1, back), 360)
        q = np.clip(1 - lag / span, 0, 1) ** 1.6 * np.clip((r - 140) / 75, 0, 1) ** 1.7 * np.clip((LONG - 2 - r) / 2, 0, 1) * min(1, abs(back) / 13) * 0.5; out = over(out, np.dstack([q * 214, q * 224, q * 255, q * 255]))
    full = np.zeros((H, W, 4), np.float32); u0, v0 = max(0, bx), max(0, by); u1, v1 = min(W, bx + 2 * R), min(H, by + 2 * R); full[v0:v1, u0:u1] = out[v0 - by:v1 - by, u0 - bx:u1 - bx]; return full

def breath(t, late=0.0, spin=True):
    """息の深さ（0＝吐ききった、1＝吸いきった）。吸うより吐く方が長い。late 秒だけ遅れて動く所に使う。クナイを回す間は浅くする"""
    u = (t - late) % LEN; return (smooth((u - 0.1) / 1.5) - smooth((u - 1.85) / 1.75)) * (1 - 0.6 * (smooth((t - 0.2) / 0.4) - smooth((t - 2.9) / 0.6)) * spin)
def sway(t, spin):
    """体の息・沈み。できあがりの各画素が、どこから来るかのずれ（x, y）"""
    f = 2 * math.pi * t / LEN; chest, neck = breath(t, 0, spin), breath(t, 0.22, spin); on = 1.0 if spin else 0.0
    sink = on * (7 * (smooth((t - 0.26) / 0.24) - smooth((t - 0.56) / 0.2)) - 2.5 * (smooth((t - 0.6) / 0.16) - smooth((t - 0.9) / 0.3)) + 4 * (smooth((t - 1.75) / 0.07) - smooth((t - 1.85) / 0.3)) + 5 * (smooth((t - 2.32) / 0.2) - smooth((t - 2.58) / 0.4)))
    lean = on * (3.5 * (smooth((t - 0.26) / 0.24) - smooth((t - 0.58) / 0.2)) - 2.5 * (smooth((t - 0.62) / 0.2) - smooth((t - 1.75) / 0.12)) + 3 * (smooth((t - 1.76) / 0.08) - smooth((t - 2.1) / 0.3)))
    legs = np.clip((FLOOR - YY) / (FLOOR - 500), 0, 1); up = np.clip((520 - YY) / 300, 0, 1.4); rise = np.clip((468 - YY) / 200, 0, 1); rise = rise * rise * (3 - 2 * rise); head = np.clip((222 - YY) / 45, 0, 1); head = head * head * (3 - 2 * head)
    dy = sink * legs - 2.5 * chest * legs - 8.5 * rise * (chest * (1 - head) + neck * head)                       # 吸うと、ひざが少し伸び、肩が上がる。頭は少し遅れる
    dx = lean * up ** 1.5 + 1.2 * math.sin(f + 0.5) * up
    ribs = np.exp(-((YY - 322) / 62) ** 2) * chest; dx = dx + ribs * (4.2 * np.clip((XX - 345) / 65, 0, 1) - 2.0 * np.clip((345 - XX) / 65, 0, 1))     # 胸が前へふくらむ
    a = math.radians(1.5) * (0.5 - neck) * head; return dx + a * (YY - 215) * -1, dy + a * (XX - 350)                    # 頭は首を軸に、吸うとあごが上がり、吐くと下がる
def cloth(t):
    """えり巻きの先・髪の先・腰の布だけの、遅れたゆれ"""
    f = 2 * math.pi * t / LEN; s = np.clip((288 - XX) / 158, 0, 1.1) * (YY > 205) * (YY < 360); k = s ** 1.35; dy = 8.5 * k * np.sin(2 * f - 3.4 * s) + 3 * k * np.sin(3 * f - 5 * s + 1); dx = 3.5 * k * np.cos(2 * f - 3.4 * s + 0.6)
    h = np.clip((345 - XX) / 65, 0, 1) * np.clip((205 - YY) / 25, 0, 1); dx += 1.9 * h * np.sin(2 * f + YY / 26); dy += 1.4 * h * np.sin(2 * f + YY / 30 + 1.1)
    b = np.clip((YY - 512) / 85, 0, 1) * np.clip(1 - np.abs(XX - 391) / 26, 0, 1) * np.clip((650 - YY) / 45, 0, 1); dx += 5 * np.minimum(1, b * 1.6) * np.sin(2 * f - 1.2); return dx, dy

P = None
STILL = [(0, "D", "both"), (LEN, "D", "both")]
def frame(t, dt=1 / 60, spinning=True, eye=0):
    """t 秒の1コマ（900×1000、透明度を掛けた色）。spinning が偽なら、息だけ。eye はまばたきの段階"""
    global P
    if P is None: P = build()
    t = t % LEN; prev = (t - dt) % LEN; out = np.zeros((H, W, 4), np.float32)
    na, jl, al, wl = bent(ARTL if spinning else [(0, "D")], KEYL if spinning else STILL, JL, t, "L", spinning); nr, jr, ar, wr = bent(ARTR if spinning else [(0, "D")], KEYR if spinning else STILL, JR, t, "R", spinning); turn = lambda s, a: (lambda d: d if abs(d) < 60 else 0)(spin(prev, s)[0] - a)
    # 奥から：左のクナイ → 左腕 → 体 → 右のクナイ → 右腕。回している間は、左は指先だけクナイの手前、右は指先だけクナイの奥（指が輪に通る）
    heldL, heldR = spinning and 0.30 <= t < 2.60, spinning and 0.50 <= t < 2.55
    o = 1 - smooth((t - 0.34) / 0.13) if t < 1 else smooth((t - 2.47) / 0.1); at = ring(ARTL, JL, RINGL, t, jl)
    kl = blade(P["knife"], (at[0] + REACH[0] * o, at[1] + REACH[1] * o), al, turn("L", al), 1 - 0.5 * o) if heldL else P["hipL"]
    tip = lambda s, n, J, j: pull(P[s, n, "tip"], J[n], j, s) if (s, n, "tip") in P else None; tl, tr = tip("L", na, JL, jl), tip("R", nr, JR, jr); arm = pull(P["L", na], JL[na], jl, "L")
    out = over(arm, kl) if tl is None else over(tl, over(kl, arm)); dx, dy = cloth(t); out = over(cv2.remap(P["body", eye] if eye else P["body"], XX - dx.astype(np.float32), YY - dy.astype(np.float32), cv2.INTER_CUBIC).clip(0, 255), out)
    kr = blade(P["knife"], ring(ARTR, JR, RINGR, t, jr), ar, turn("R", ar)) if heldR else P["hipR"]
    out = over(pull(P["R", nr], JR[nr], jr, "R"), over(kr, out if tr is None else over(tr, out))); dx, dy = sway(t, spinning)
    return np.clip(cv2.remap(out, (XX - dx).astype(np.float32), (YY - dy).astype(np.float32), cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0)), 0, 255)

def scene(f):
    """見るための背景と影をつける"""
    bg = np.zeros((H, W, 3), np.float32); bg[:] = (74, 70, 92); bg[905:] = (92, 86, 108); sh = np.zeros((H, W), np.float32); cv2.ellipse(sh, (385, 945), (190, 20), 0, 0, 360, 0.45, -1, cv2.LINE_AA); bg *= 1 - cv2.GaussianBlur(sh, (0, 0), 6)[..., None]
    return (f[..., :3] + bg * (1 - f[..., 3:] / 255)).clip(0, 255).astype(np.uint8)
def shot(a): return scene(frame(*a))

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".tmp/kiri-idle"); fps = int(sys.argv[2]) if len(sys.argv) > 2 else 60; out.mkdir(parents=True, exist_ok=True)
    n = round(LEN * fps); rest = round(EVERY / LEN) - 1; assert abs((rest + 1) * LEN - EVERY) < 1e-6, "間隔は、息の長さで割り切れる秒にする"
    cycle = [(k % n, k >= rest * n, shut(k / fps)) for k in range((rest + 1) * n)]; need = sorted(set(cycle))                          # 20秒ぶんの（コマ、クナイ回しか、まばたきの段階）。同じ絵は1回だけ作る
    with ProcessPoolExecutor() as ex: A = dict(zip(need, (f[20:980, 90:850] for f in ex.map(shot, [(k / fps, 1 / fps, s, e) for k, s, e in need], chunksize=8))))
    font = ImageFont.truetype("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", 24)
    h, w = A[need[0]].shape[:2]; ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out / "kiri-idle.mp4")], stdin=subprocess.PIPE)
    for k, q in enumerate(cycle[(rest - 2) * n:] + cycle):                                                                            # 見るための動画：息2回 → クナイ回し → 息4回 → クナイ回し
        c = A[q].copy(); wait = next((i for i, v in enumerate((cycle[(rest - 2) * n:] + cycle)[k:]) if v[1]), 0)
        if wait: im = Image.fromarray(c[:44]); ImageDraw.Draw(im).text((14, 10), f"クナイ回しまで あと{math.ceil(wait / fps)}秒", fill=(176, 172, 196), font=font); c[:44] = np.asarray(im)
        ff.stdin.write(c.tobytes())
    ff.stdin.close(); assert ff.wait() == 0; print(len(need), "コマ", out / "kiri-idle.mp4")
