#!/usr/bin/env python3
"""ユーザーが作った12枚の絵を、なめらかにつないで動かす。絵は描き足さず、関節に沿って少し曲げてつなぐ。
使い方：python3 Tools/prototype-kiri-frames/make-frames.py [出力フォルダ（既定 .tmp/kiri-frames）] （要 NumPy・OpenCV・Pillow。動画は ffmpeg）
出力：a_000.webp〜（攻撃、60コマ/秒）、i_000.webp〜（待機、20コマ/秒。くり返せる）、info.json、
kiri-12.html（再生・スロー・1コマ送りで見るページ）、kiri-12.mp4（見るための動画）"""
import base64, json, math, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from poses import ARM_TURN, CELLS, FAR_ON_TOP, IDLE, KEYS, LEN, POSES, SLASH, SOLES, SWAP

HERE = pathlib.Path(__file__).resolve().parent
W, H, GROUND, LEFT, OUT = 940, 760, 720, 190, 0.8       # 描く広さ、地面の高さ、構えのときの手前の足首の位置、書き出しの縮め方
FPS, IDLE_FPS = 60, 20
MAX_TURN = math.radians(28)                              # 1枚の絵を曲げてよい角度。これより大きい差は、絵の切り替えで見せる
# 骨：（根元, 先, 太さ）。太さの内側の画素は、ほぼその骨だけに付いて動く
BONES = [("P", "N", 52), ("N", "H", 50), ("Sn", "En", 24), ("En", "Wn", 19), ("Wn", "Tn", 15), ("Sf", "Ef", 21), ("Ef", "Wf", 17), ("Wf", "Tf", 15),
         ("Ln", "Kn", 34), ("Kn", "An", 22), ("An", "On", 18), ("Lf", "Kf", 32), ("Kf", "Af", 22), ("Af", "Of", 18), ("C1", "D1", 60), ("C2", "D2", 60)]
PARENT = {"Kn": "Ln", "Kf": "Lf", "An": "Kn", "Af": "Kf", "On": "An", "Of": "Af", "N": "P", "H": "N", "Sn": "N", "Sf": "N", "En": "Sn", "Wn": "En", "Tn": "Wn", "Ef": "Sf", "Wf": "Ef", "Tf": "Wf", "Ln": "P", "Lf": "P", "C1": "N", "C2": "P", "D1": "C1", "D2": "C2"}
EASE = {"in": lambda x: x ** 2.4, "out": lambda x: 1 - (1 - x) ** 2.6, "both": lambda x: x * x * (3 - 2 * x), "line": lambda x: x}

def key(im):
    """緑の背景を消し、ふちに混ざった緑を引く。色は、透明度を掛けた形で返す"""
    f = im.astype(np.float32); bg = np.median(f[:12].reshape(-1, 3), axis=0); strong = bg[1] - max(bg[0], bg[2])
    a = np.clip((0.80 - (f[..., 1] - np.maximum(f[..., 0], f[..., 2])) / strong) / 0.62, 0, 1)
    c = np.clip(f - bg * (1 - a[..., None]), 0, 255 * a[..., None]); edge = cv2.dilate((a < 0.98).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0] * np.where(edge, 0.64, 0.85), c[..., 2]))
    a[:3] = 0; a[-3:] = 0; a[:, :3] = 0; a[:, -3:] = 0
    return np.dstack([c * (a[..., None] > 0), a * 255]).astype(np.float32)

SHEET = np.asarray(Image.open(HERE / "../prototype-kiri-motion/kiri-side.webp").convert("RGB"))
ART = {n: key(SHEET[y:y + h, x:x + w]) for n, (x, y, w, h) in enumerate(CELLS, 1)}

def world():
    """12枚を同じ地面に並べる。keep の足は、前の絵と同じ所に置く"""
    out, was = [], None
    for n, _, _, _, keep, _ in KEYS:
        p, s = POSES[n], POSES[n]["size"]; q = {}
        for k, v in p.items():
            if k in ("C1", "C2"): q[k], q["D" + k[1]] = (np.array(v[0], float) * s, np.array(v[1], float) * s) if v else (None, None)
            elif k != "size": q[k] = None if v is None else np.array(v, float) * s
        sole = SOLES[n]; dy = GROUND - 46 if sole is None else GROUND - ((sole[0] * s) + (sole[1] * s + 14)) / 2
        if sole is None: dy -= q["Of"][1]
        if keep: k = "nf".index(keep); dy += 0.6 * (step[k] - (sole[k] * s + dy))          # 動かさない足は、床からの高さもなるべく変えない
        step = sole and [v * s + dy for v in sole]
        if was is None or n == 1: dx = LEFT - q["An"][0]
        elif keep: dx = was["A" + keep][0] - q["A" + keep][0]
        else: dx = (was["P"][0] * 0.42 + (LEFT + 80) * 0.58) - q["P"][0]                # 跳んで下がる：戻り道の途中
        o = np.array([dx, dy]); q = {k: None if v is None else v + o for k, v in q.items()}; q["_"] = (n, s, o); out.append(q); was = q
    return out
PLACE = world()

LEGS = ("Ln", "Lf", "Kn", "Kf", "An", "Af", "On", "Of")
def polar(v): return math.hypot(*v), math.atan2(v[1], v[0])
def turn(a, b): return math.atan2(math.sin(b - a), math.cos(b - a))

def blend(A, B, f, cap=None, near=None, far=None, air=False):
    """2つの姿勢の間。腕と体は角度で、足は位置でつなぐ（足が床をすべらない）。cap＝A から曲げてよい角度（near・far は腕の分）。air＝跳んでいる間（足を床に固定しない）"""
    T = {"P": A["P"] + (B["P"] - A["P"]) * f}
    for k in LEGS: T[k] = A[k] + (B[k] - A[k]) * f
    for k in ("N", "H", "Sn", "En", "Wn", "Tn", "Sf", "Ef", "Wf", "Tf", "C1", "D1", "C2", "D2") + (LEGS if air else ()):
        p = PARENT[k]
        if A.get(k) is None: T[k] = None; continue
        la, aa = polar(A[k] - A[p])
        if B.get(k) is None or B.get(p) is None: lb, ab = la, aa
        else: lb, ab = polar(B[k] - B[p])
        d, l = turn(aa, ab) * f, 1 + (lb / max(la, 1) - 1) * f
        if cap is not None:
            c = near if k in ("En", "Wn", "Tn") else far if k in ("Ef", "Wf", "Tf") else math.radians(9) if k in LEGS else cap; e = 0.18 * c / MAX_TURN; d, l = max(-c, min(c, d)), max(1 - e, min(1 + e, l))
        T[k] = T[p] + np.array([math.cos(aa + d), math.sin(aa + d)]) * la * l
    return T

def bones(A): return [(a, b, r) for a, b, r in BONES if A.get(a) is not None and A.get(b) is not None]
MESH = {}
def mesh(A):
    """絵を細かい三角の網に分け、点ごとに、どの骨にどれだけ付いて動くかを決める（絵1枚につき1回）"""
    n, s, o = A["_"]
    if n in MESH: return MESH[n]
    g, art = 9, ART[n]; h, w = art.shape[:2]; xs, ys = np.arange(0, w + g, g), np.arange(0, h + g, g); nx = len(xs)
    V = np.stack(np.meshgrid(xs, ys), -1).reshape(-1, 2).astype(np.float64); P = V * s + o; W8 = []
    for a, b, r in bones(A):
        d = A[b] - A[a]; q = np.clip((P - A[a]) @ d / (d @ d), 0, 1); W8.append(1 / np.maximum(np.linalg.norm(P - A[a] - q[:, None] * d, axis=1) / r, 0.35) ** 5)
    W8 = np.array(W8); W8 /= W8.sum(0); names = [b for _, b, _ in bones(A)]
    solid = cv2.dilate((art[..., 3] > 4).astype(np.uint8), np.ones((3, 3), np.uint8)); tri = []
    for j in range(len(ys) - 1):
        for i in range(nx - 1):
            if solid[j * g:(j + 1) * g + 1, i * g:(i + 1) * g + 1].any():
                k = j * nx + i; tri += [(k, k + 1, k + nx), (k + 1, k + nx + 1, k + nx)]
    tri = np.array(tri)
    # 重なりの順：奥の腕 → 体 → 手前の腕
    top = np.array([names[i] for i in W8.argmax(0)])[tri]; lay = np.where(np.isin(top, ("En", "Wn", "Tn")).sum(1) >= 2, 2, np.where(np.isin(top, ("Wf", "Tf")).sum(1) >= 2, 0, 1))
    if n in FAR_ON_TOP: lay[lay == 0] = 1
    MESH[n] = V, P, W8, tri, lay; return MESH[n]

def draw(A, T, time, sway=1.0):
    """A の絵を、T の姿勢に曲げて描く。網の点を動かすので、手や刃が二重に出ない"""
    n = A["_"][0]; V, P, W8, tri, lay = mesh(A); Q = np.zeros_like(P)
    for w, (a, b, r) in zip(W8, bones(A)):
        d0, d1 = A[b] - A[a], T[b] - T[a]; L0, L1 = max(1e-3, math.hypot(*d0)), max(1e-3, math.hypot(*d1)); u0, u1 = d0 / L0, d1 / L1; rel = P - A[a]
        along, across = rel @ u0, rel @ np.array([-u0[1], u0[0]])
        if a in ("C1", "C2") and sway:                                        # 布：根元から先へ、波が流れる
            across = across + sway * 13 * np.clip(along / L0, 0, 1.3) ** 1.4 * np.sin(time * math.tau / 0.8 - along / L0 * 4.2 + (a == "C2") * 1.3)
        Q += w[:, None] * (T[a] + (along * L1 / L0)[:, None] * u1 + across[:, None] * np.array([-u1[1], u1[0]]))
    # 三角ごとの「描く先 → 元の絵」の式
    D = np.concatenate([Q[tri], np.ones((len(tri), 3, 1))], 2); ok = np.abs(np.linalg.det(D)) > 0.5; M = np.zeros((len(tri), 3, 2)); M[ok] = np.linalg.solve(D[ok], V[tri[ok]])
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); img = np.zeros((H, W, 4), np.float32); pts = np.round(Q[tri] * 16).astype(np.int32)
    for z in (0, 1, 2):
        idx = np.full((H, W), -1, np.int32)
        for k in np.where(ok & (lay == z))[0]: cv2.fillConvexPoly(idx, pts[k], int(k), cv2.LINE_8, 4)
        if not (idx >= 0).any(): continue
        m = M[idx]; mx = np.where(idx < 0, -9, xx * m[..., 0, 0] + yy * m[..., 1, 0] + m[..., 2, 0]).astype(np.float32); my = np.where(idx < 0, -9, xx * m[..., 0, 1] + yy * m[..., 1, 1] + m[..., 2, 1]).astype(np.float32)
        top = np.clip(cv2.remap(ART[n], mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0), 0, 255); img = top + img * (1 - top[..., 3:] / 255)
    return img

def state(t):
    """時刻 t に、どの2枚の間のどこにいるか。止めている間は、ほんの少しだけ次へ流す"""
    for i in range(len(KEYS) - 1):
        a, b = KEYS[i], KEYS[i + 1]
        if t < b[1] or i == len(KEYS) - 2:
            go = a[1] + a[2]
            if t <= go: return i, 0.0
            return i, EASE[b[3]](min(1, (t - go) / (b[1] - go)))
def tip(t, side):
    i, f = state(t); A, B = PLACE[i], PLACE[i + 1]
    if A["T" + side] is None: return None
    T = blend(A, B, f); v = T["T" + side] - T["W" + side]; return T["W" + side] + v * 0.25, T["T" + side] + v * 0.05

def arcs(img, t, T):
    for side, a, b in SLASH:
        age = 0.10; end = min(t, b)
        if t < a or t > b + age: continue
        n = 40; ts = [max(a, end - age) + (end - max(a, end - age)) * k / n for k in range(n + 1)]; pts = [tip(q, side) for q in ts]
        if t <= b and T.get("T" + side) is not None and pts[-1] is not None:       # 軌跡の先を、描いた刃の先に合わせる
            v = T["T" + side] - T["W" + side]; end2 = (T["W" + side] + v * 0.25, T["T" + side] + v * 0.05); off = [e - q for e, q in zip(end2, pts[-1])]
            pts = [p and (p[0] + off[0] * (k / n) ** 2, p[1] + off[1] * (k / n) ** 2) for k, p in enumerate(pts)]
        layer = np.zeros((H, W, 4), np.float32); fade = 1 - max(0, t - b) / age
        for k in range(n):
            if pts[k] is None or pts[k + 1] is None: continue
            q = (k + 1) / n; life = q ** 1.3 * fade
            for j in range(16):                                                # 内側は橙で薄く、外側は白く濃く
                e0, e1 = 1 - (1 - j / 16) * (0.2 + 0.8 * q), 1 - (1 - (j + 1) / 16) * (0.2 + 0.8 * q); x = (j + 1) / 16; al = life * x ** 1.5 * 0.95
                c = np.array([255, 170 + 78 * x, 70 + 155 * x]) * al
                poly = np.array([pts[k][0] + (pts[k][1] - pts[k][0]) * e0, pts[k][0] + (pts[k][1] - pts[k][0]) * e1, pts[k + 1][0] + (pts[k + 1][1] - pts[k + 1][0]) * e1, pts[k + 1][0] + (pts[k + 1][1] - pts[k + 1][0]) * e0])
                cv2.fillConvexPoly(layer, np.round(poly * 16).astype(np.int32), (*c.tolist(), al * 255), cv2.LINE_8, 4)
        layer = cv2.GaussianBlur(layer, (0, 0), 1.3); img = layer + img * (1 - layer[..., 3:] / 255)
    return img

def attack(k):
    t = k / FPS; i, f = state(t); A, B = PLACE[i], PLACE[i + 1]
    if f >= SWAP.get(KEYS[i][0], 0.5): A, B, f = B, A, 1 - f
    arm = lambda side: math.radians(ARM_TURN.get((A["_"][0], side), math.degrees(MAX_TURN))); T = blend(A, B, f, MAX_TURN, arm("n"), arm("f"), KEYS[i + 1][4] is None)
    return arcs(draw(A, T, t * 1.6 / LEN), t, T), T                     # 布の波は攻撃の間にちょうど2回。待機とのつなぎ目で跳ばない

def idle(k):
    t = k / IDLE_FPS; b = math.sin(t / IDLE * math.tau); b2 = math.sin(t / IDLE * math.tau - 0.7); A = PLACE[0]; T = {k: v for k, v in A.items() if k != "_"}
    lift = lambda x, y: np.array([x, y], float)
    for q, d in {"N": (0.6 * b, -3.2 * b), "H": (0.8 * b2, -3.6 * b2), "Sn": (-0.8 * b, -3.4 * b), "Sf": (1.0 * b, -3.2 * b), "En": (-1.8 * b2, -2.0 * b2), "Ef": (0.8 * b2, -2.6 * b2),
                 "Wn": (0, -0.6 * b), "Wf": (1.2 * b2, -3.2 * b2), "Tf": (1.6 * b2, -4.4 * b2), "P": (0, -0.8 * b), "C1": (0, -3 * b), "D1": (0, -3 * b2)}.items(): T[q] = T[q] + lift(*d)
    return draw(A, T, t), T

def save(job):
    """絵のある所だけを切り出して保存し、[x, y, 影の中心, 影の幅, 影の濃さ] を返す"""
    kind, k, out = job; img, T = attack(k) if kind == "a" else idle(k)
    small = cv2.resize(np.clip(img, 0, 255), (round(W * OUT), round(H * OUT)), interpolation=cv2.INTER_AREA); al = small[..., 3:]
    rgb = np.where(al > 0.5, small[..., :3] * 255 / np.maximum(al, 0.5), 0); ys, xs = np.where(al[..., 0] > 2); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).round().astype(np.uint8)[y0:y1, x0:x1], "RGBA").save(f"{out}/{kind}_{k:03d}.webp", quality=84, method=4)
    feet = (T["An"][0] + T["Af"][0]) / 2 + 14; wide = abs(T["Af"][0] - T["An"][0]) / 2 + 62; air = max(0, GROUND - 32 - max(T["An"][1], T["Af"][1]))
    return [int(x0), int(y0), round(feet * OUT), round(wide * (1 - min(0.35, air / 260)) * OUT), round(max(0.35, 1 - air / 110), 2)]

def movie(out, info):
    """見るための動画（ふつうの速さ → 半分の速さ → スロー）"""
    import subprocess
    w, h, g = info["w"], info["h"], info["ground"]; bg = np.zeros((h, w, 3), np.float32); bg[:] = (58, 52, 72); bg[round(g - 34):] = (74, 66, 89)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "60", "-i", "-", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out / "kiri-12.mp4")], stdin=subprocess.PIPE)
    def frame(kind, k):
        x, y, sx, sw, sa = info[kind][k]; f = bg.copy(); sh = np.zeros((h, w), np.float32); cv2.ellipse(sh, (sx, round(g - 8)), (sw, 13), 0, 0, 360, 0.42 * sa, -1, cv2.LINE_AA); f *= 1 - cv2.GaussianBlur(sh, (0, 0), 5)[..., None]
        im = np.asarray(Image.open(out / f"{kind}_{k:03d}.webp").convert("RGBA")).astype(np.float32); a = im[..., 3:] / 255; f[y:y + im.shape[0], x:x + im.shape[1]] = im[..., :3] * a + f[y:y + im.shape[0], x:x + im.shape[1]] * (1 - a); return f.clip(0, 255).astype(np.uint8).tobytes()
    A, I = [frame("a", k) for k in range(len(info["a"]))], [frame("i", k) for k in range(len(info["i"]))]
    for slow in (1, 2, 5):
        for f in I: [ff.stdin.write(f) for _ in range(3)]
        for f in A: [ff.stdin.write(f) for _ in range(slow)]
    for f in I: [ff.stdin.write(f) for _ in range(3)]
    ff.stdin.close(); assert ff.wait() == 0

def page(out, info):
    b64 = lambda p: "data:image/webp;base64," + base64.b64encode(p.read_bytes()).decode()
    data = {**info, "img": {k: [b64(out / f"{k}_{n:03d}.webp") for n in range(len(info[k]))] for k in "ai"}}
    (out / "kiri-12.html").write_text((HERE / "page.html").read_text().replace("/*DATA*/null", json.dumps(data, ensure_ascii=False)))

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".tmp/kiri-frames"); out.mkdir(parents=True, exist_ok=True)
    for p in [*out.glob("a_*.webp"), *out.glob("i_*.webp")]: p.unlink()
    info = {"w": round(W * OUT), "h": round(H * OUT), "ground": GROUND * OUT, "fps": FPS, "idleFps": IDLE_FPS, "keys": [[k[0], k[1], k[5]] for k in KEYS]}
    with ProcessPoolExecutor() as ex:
        for kind, n in (("a", round(LEN * FPS)), ("i", round(IDLE * IDLE_FPS))): info[kind] = list(ex.map(save, [(kind, k, str(out)) for k in range(n)], chunksize=4))
    (out / "info.json").write_text(json.dumps(info, ensure_ascii=False)); page(out, info); movie(out, info)
    print(len(info["a"]), len(info["i"]), sum(p.stat().st_size for p in out.glob("*_*.webp")) // 1024, "KB")
