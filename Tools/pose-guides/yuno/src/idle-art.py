"""待機の絵を作る：Muse の1回目（8人）から、動き（体のどこが、どう動くか）を読み取り、構えの1枚を高解像度にする。ゲームには入らない
使い方：python3 src/idle-art.py ../../character-src/yuno/1_idle_v1.jpg モデルのフォルダ [確かめ用.png]   （numpy・Pillow・opencv-python-headless・ncnn が要る）→ idle-art.js
モデル：Real-ESRGAN の realesr-animevideov3-x4（BSD-3-Clause）。PyPI の realesrgan-ncnn-py 2.0.0 の whl に入っている .param と .bin"""
import base64, io, json, sys
from pathlib import Path
import cv2
import ncnn
import numpy as np
from PIL import Image

W, H, K, FINE = 500, 562, 2, 3      # 1マスの大きさ、動きを読むときの拡大、できあがりの絵の拡大
BASE, HEM, HEAD, ROD = 4, (150, 470, 300, 540), (195, 215, 300, 290), (280, 215, 312, 300)      # BASE＝構えの絵の番号
LOW, HIGH = .33, .83      # 息の幅（0＝1番の、はききった姿、1＝8番の、吸いきった姿）。半分だけ使い、静かに立っている感じにする（ユーザーが選んだ）
FLOOR = (500, 536)      # ここから下へ、動きを0にしていく（足がすべらない）
STEP = 3      # 動きの地図は、何画素ごとに1点か
sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(np.float32)
back = np.median(sheet[:40].reshape(-1, 3), 0)      # 背景の緑


def cut(n):
    """n 番の人を、背景の緑を引いて切り抜く（色は、透明度をかけた値）"""
    c = sheet[(n - 1) // 4 * H:(n - 1) // 4 * H + H, (n - 1) % 4 * W:(n - 1) % 4 * W + W]
    hi = np.maximum(c[..., 0], c[..., 2])
    al = 1 - np.clip((c[..., 1] - hi - 8) / (back[1] - max(back[0], back[2]) - 30), 0, 1)
    rgb = np.clip(c - (1 - al[..., None]) * back, 0, 255)
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
    lab, st = cv2.connectedComponentsWithStats((al > .5).astype(np.uint8), connectivity=8)[1:3]
    keep = cv2.dilate((lab == 1 + st[1:, 4].argmax()).astype(np.uint8), np.ones((5, 5)))      # 一番大きいかたまりだけ
    return np.dstack([rgb, al * 255]).astype(np.float32) * keep[..., None]


def grey(a):
    return np.clip(a[..., :3].mean(-1) + (255 - a[..., 3]), 0, 255).astype(np.uint8)


def move(a, dx, dy, k=1):
    return np.clip(cv2.warpAffine(a, np.float32([[k, 0, dx], [0, k, dy]]), (W * K, H * K), flags=cv2.INTER_CUBIC), 0, 255)


def shift(a, b, box, r=34):
    """b をどれだけ動かすと、box の中が a に重なるか"""
    x0, y0, x1, y1 = (v * K for v in box)
    y2 = min(H * K, y1 + r)
    e = cv2.matchTemplate(grey(a)[y0 - r:y2, x0 - r:x1 + r], grey(b)[y0:y1 - (r - (y2 - y1)), x0:x1], cv2.TM_SQDIFF)
    x, y = cv2.minMaxLoc(e)[2]
    return x - r, y - r


F = {n: move(cut(n), 0, 0, K) for n in range(1, 9)}
F = {n: move(f, *shift(F[BASE], f, HEM)) for n, f in F.items()}      # すその絵を重ねる＝足がすべらない

# 8番は、しずくだけが横に大きくふれている。つえの先としずくを、7番のものに差しかえる
tip, m = move(F[7], *shift(F[8], F[7], ROD)), np.zeros((H * K, W * K), np.float32)
m[:222 * K, 262 * K:] = 1
m[222 * K:300 * K, 293 * K:] = 1
m = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None]
F[8] = F[8] * (1 - m) + tip * m

# 頭の場所を、息の進みぐあい（0＝はいた、1＝吸った）とみなす
way = {n: -sum(shift(F[BASE], F[n], HEAD)) for n in F}
way = {n: (v - way[1]) / (way[8] - way[1]) for n, v in way.items()}
print("息の進み", {n: round(v, 2) for n, v in way.items()})

# 構えの絵からほかの7枚への動きを読み、進みぐあい d の式（a×d ＋ b×d×d）にまとめる。1枚ごとのばらつきが消え、途中の形は何枚でも計算できる
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
flow.setFinestScale(0)
body = (F[BASE][..., 3] > 128).astype(np.float32)


def spread(f):
    """体の中の動きだけを使ってならし、背景へも広げる（細いつえが、背景の「動かない」に引っぱられて曲がるのを防ぐ）"""
    out, left = np.zeros_like(f), np.ones(body.shape, np.float32)
    for r in (7, 16, 40, 120):
        w = cv2.GaussianBlur(body, (0, 0), r)
        k = left * np.clip(w * 4, 0, 1)
        out += cv2.GaussianBlur(f * body[..., None], (0, 0), r) / np.maximum(w, 1e-5)[..., None] * k[..., None]
        left -= k
    return out


m11 = m12 = m22 = 0
v1 = v2 = 0
for n in F:
    if n != BASE:
        d, f = way[n] - way[BASE], spread(flow.calc(grey(F[BASE]), grey(F[n]), None)) / K
        w = np.exp(-(d / .35) ** 2)      # 使う幅に近い絵ほど、重く見る
        m11, m12, m22, v1, v2 = m11 + w * d * d, m12 + w * d ** 3, m22 + w * d ** 4, v1 + w * d * f, v2 + w * d * d * f
det = m11 * m22 - m12 * m12
go = np.dstack([(v1 * m22 - v2 * m12) / det, (v2 * m11 - v1 * m12) / det])      # a の x・y、b の x・y
go *= np.clip((FLOOR[1] - np.arange(H * K) / K) / (FLOOR[1] - FLOOR[0]), 0, 1)[:, None, None]
go = cv2.resize(go, (W, H), interpolation=cv2.INTER_AREA)
lo, hi = LOW - way[BASE], HIGH - way[BASE]
at = lambda d: (go[..., :2] * d + go[..., 2:] * d * d).astype(np.float32)


def pose(im, d, k=1):
    """進みぐあい d の姿（確かめ用。ページでは src/idle.js が同じ計算をする）"""
    yy, xx = np.mgrid[0:H * k, 0:W * k].astype(np.float32)
    f = cv2.resize(at(d), (W * k, H * k)) * k
    return cv2.remap(im, xx - f[..., 0], yy - f[..., 1], cv2.INTER_LINEAR)


for n in (2, 3, 5, 6, 7):
    e = lambda im: float(np.abs(im - F[n])[body > 0].mean())
    print(n, "番との差：動かす前", round(e(F[BASE]), 1), "動かした後", round(e(pose(F[BASE], way[n] - way[BASE], K)), 1))

# 構えの絵を大きくする。色は、ふちの緑かぶりを体の中の色で直し、外へ広げてから拡大する（ふちに背景の色が残らない）
net = ncnn.Net()
net.opt.use_vulkan_compute = net.opt.use_winograd_convolution = net.opt.use_sgemm_convolution = net.opt.use_packing_layout = False
net.opt.use_fp16_packed = net.opt.use_fp16_storage = net.opt.use_fp16_arithmetic = net.opt.use_bf16_storage = False
model = next(Path(sys.argv[2]).rglob("realesr-animevideov3-x4.param"))
net.load_param(str(model))
net.load_model(str(model.with_suffix(".bin")))


def enlarge(a):
    e = net.create_extractor()
    data = np.ascontiguousarray(np.pad(a, ((12, 12), (12, 12), (0, 0)), "edge").transpose(2, 0, 1) / 255, np.float32)
    e.input("data", ncnn.Mat(data).clone())
    o = np.array(e.extract("output")[1]).transpose(1, 2, 0)[48:-48, 48:-48] * 255
    assert np.isfinite(o).all() and np.abs(cv2.resize(o, a.shape[1::-1], interpolation=cv2.INTER_AREA) - a).mean() < 6, "拡大した絵がこわれている"
    return o.clip(0, 255)


still = cut(BASE)
al = still[..., 3:] / 255
color = np.where(al > .02, still[..., :3] / np.maximum(al, .02), 0).clip(0, 255)
solid = (al[..., 0] > .97).astype(np.uint8)


def fill(a, w):
    out, left = a * w[..., None], 1 - w
    for r in (1.2, 3, 8, 30, 120):
        b = cv2.GaussianBlur(w, (0, 0), r)
        k = left * np.clip(b * 6, 0, 1)
        out += cv2.GaussianBlur(a * w[..., None], (0, 0), r) / np.maximum(b, 1e-5)[..., None] * k[..., None]
        left = left - k
    return out


# 明るさは残し、ふちの色みだけを、体の中に合わせる。JPEG の緑は中へ4画素ほどにじむので、近くに中の色がある太い所は、深くまで直す。宝石の色は、つえへ広げない
jewel = cv2.dilate(((color[..., 2] > color[..., 1] + 60) & (color[..., 0] > color[..., 1] + 20) & (al[..., 0] > .5) & (np.arange(H)[:, None] < H * .5)).astype(np.uint8), np.ones((3, 3)))
lab = cv2.cvtColor((color / 255).astype(np.float32), cv2.COLOR_RGB2LAB)
for size, reach, skip in ((3, 8, 0), (9, 2.5, 1)):
    core = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))).astype(np.float32) * (1 - jewel * skip)
    near = fill(lab, core)
    edge = (1 - cv2.GaussianBlur(core, (0, 0), .8)) * np.clip(cv2.GaussianBlur(core, (0, 0), reach) * 5, 0, 1) * (1 - jewel * skip)
    lab[..., 1:] += (near[..., 1:] - lab[..., 1:]) * edge[..., None]
color = fill(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB).clip(0, 1) * 255, (al[..., 0] > .6).astype(np.float32))

on = al[..., 0] > .1
xs, ys = np.where(on.any(0))[0], np.where(on.any(1))[0]
x0, x1, y0, y1 = int(xs[0]) - 12, int(xs[-1]) + 13, int(ys[0]) - 12, int(ys[-1]) + 7
w, h = x1 - x0, y1 - y0
w, h = w + -w % STEP, h + -h % STEP
crop = lambda a: a[y0:y0 + h, x0:x0 + w] if y0 + h <= H else np.pad(a[y0:, x0:x0 + w], ((0, y0 + h - H), (0, 0), (0, 0)))
size = (w * FINE, h * FINE)
plain = cv2.resize(crop(color), (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
rgb = cv2.resize(enlarge(crop(color)) * .8 + plain * .2, size, interpolation=cv2.INTER_AREA)      # もとの絵の塗りを、少し残す
alpha = cv2.resize(enlarge(np.repeat(crop(al) * 255, 3, 2)).mean(-1), size, interpolation=cv2.INTER_AREA)
alpha = ((alpha - 26) / 190 * 255).clip(0, 255)
im = Image.fromarray(np.dstack([rgb.clip(0, 255), alpha]).round().astype(np.uint8), "RGBA")

# 動きの地図：上が a、下が b。赤＝x、緑＝y（−1〜1 を 0〜255 に）
small = cv2.resize(crop(go), (w // STEP, h // STEP), interpolation=cv2.INTER_AREA)
top = float(np.abs(small).max())
chart = np.zeros((h // STEP * 2, w // STEP, 3), np.uint8)
chart[..., :2] = np.round((np.vstack([small[..., :2], small[..., 2:]]) / top * .5 + .5) * 255)
px, gem = crop(still), None
gy, gx = np.where((px[..., 2] > px[..., 1] + 60) & (px[..., 0] > px[..., 1] + 20) & (np.arange(h)[:, None] < h * .4))
gem = [round(float(gx.mean()), 1), round(float(gy.mean()), 1)]


def url(i, kind, **kw):
    f = io.BytesIO()
    i.save(f, kind, **kw)
    return f"data:image/{kind.lower()};base64," + base64.b64encode(f.getvalue()).decode()


data = {"box": [w, h], "from": [x0, y0], "gem": gem, "way": [round(lo, 4), round(hi, 4)], "top": round(top, 3),
        "image": url(im, "WEBP", quality=90, method=6), "chart": url(Image.fromarray(chart), "PNG", optimize=True)}
to = Path(__file__).resolve().parent.parent / "idle-art.js"
# 絵を文字にして入れるのは、公開ページでは別ファイルの絵を WebGL に渡せないことがあるため
to.write_text("// src/idle-art.py が作る。待機の構えの絵（1枚）と、息でどう動くかの地図、宝石の場所\nconst IDLE_ART = " + json.dumps(data) + ";\n", encoding="utf-8")
print("絵", im.size, "地図", chart.shape, "一番大きい動き", round(float(np.abs(at(hi) - at(lo)).max()), 1), "宝石", gem, "切り取り", x0, y0, "容量", to.stat().st_size)
if len(sys.argv) > 3:
    bg = Image.new("RGBA", im.size, (47, 40, 56, 255))
    bg.alpha_composite(im)
    bg.convert("RGB").save(sys.argv[3])
