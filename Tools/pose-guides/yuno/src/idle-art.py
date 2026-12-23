"""待機の絵を作る：Muse の1回目（8人）を切り抜き、足もとをそろえ、絵と絵の間を補って、なめらかな1続きにする。ゲームには入らない
使い方：python3 src/idle-art.py ../../character-src/yuno/1_idle.jpg [確かめ用.png]   （numpy・Pillow・opencv-python-headless が要る）→ idle-art.js"""
import base64, io, json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

W, H, K, COUNT, COLS = 500, 562, 2, 10, 5      # 1マスの大きさ、計算するときの拡大、できあがりの枚数、まとめ画像の横の数
LOW, HIGH = .33, .83      # 息の幅（0＝1番の、はききった姿、1＝8番の、吸いきった姿）。半分だけ使い、静かに立っている感じにする（ユーザーが選んだ）
# 使う絵。3番は2・4番とほぼ同じ、5番は口の形がちがい、7番は頭が6番より前へ戻るので使わない
KEYS = [1, 2, 4, 6, 8]
BASE, HEM, HEAD, ROD = 4, (150, 470, 300, 540), (195, 215, 300, 290), (280, 215, 312, 300)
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

# 頭の場所を、息の進みぐあい（0＝はいた、1＝吸った）とみなす。絵ごとの動く幅がちがっても、同じ速さで動く
heads = {n: shift(F[BASE], F[n], HEAD) for n in KEYS}
way = [-sum(heads[n]) for n in KEYS]
way = [(v - way[0]) / (way[-1] - way[0]) for v in way]
print("頭", heads, "息の進み", [round(v, 2) for v in way])

flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
flow.setFinestScale(0)
yy, xx = np.mgrid[0:H * K, 0:W * K].astype(np.float32)


def moves(a, b):
    # 動く先は、まわりとそろえる（6 画素ぼかす）。1画素ずつばらばらに動くと、線がゆがむ
    return cv2.GaussianBlur(flow.calc(grey(a), grey(b), None), (0, 0), 6)


def between(a, b, ab, ba, u):
    pull = lambda im, f, k: cv2.remap(im, xx + f[..., 0] * k, yy + f[..., 1] * k, cv2.INTER_LINEAR)
    # 形は少しずつ動かし、絵のまざりは真ん中だけで一気に切りかえる。長くまぜると、顔が二重にぼやける
    m = float(np.clip((u - .36) / .28, 0, 1))
    m = m * m * (3 - 2 * m)
    return pull(a, ab, -u) * (1 - m) + pull(b, ba, u - 1) * m


pairs = [(F[a], F[b], moves(F[a], F[b]), moves(F[b], F[a])) for a, b in zip(KEYS, KEYS[1:])]
out = []
for i in range(COUNT):
    u = LOW + (HIGH - LOW) * i / (COUNT - 1)
    j = min(len(pairs) - 1, sum(v <= u for v in way[1:]))
    out.append(cv2.resize(between(*pairs[j], float(np.clip((u - way[j]) / (way[j + 1] - way[j]), 0, 1))), (W, H), interpolation=cv2.INTER_AREA))

on = np.max([o[..., 3] for o in out], 0) > 12
xs, ys = np.where(on.any(0))[0], np.where(on.any(1))[0]
x0, x1, y0, y1 = xs[0] - 4, xs[-1] + 5, ys[0] - 4, ys[-1] + 5
w, h = int(x1 - x0), int(y1 - y0)
atlas, gems = np.zeros((h * -(-COUNT // COLS), w * COLS, 4), np.float32), []
for i, o in enumerate(out):
    o = o[y0:y1, x0:x1]
    atlas[i // COLS * h:(i // COLS + 1) * h, i % COLS * w:(i % COLS + 1) * w] = o
    gem = (o[..., 2] > o[..., 1] + 60) & (o[..., 0] > o[..., 1] + 20) & (np.arange(h)[:, None] < h * .4)
    gy, gx = np.where(gem)
    gems.append([round(float(gx.mean()), 1), round(float(gy.mean()), 1)])
al = atlas[..., 3:]
im = Image.fromarray(np.dstack([np.clip(atlas[..., :3] / np.maximum(al, 1) * 255, 0, 255), al]).round().astype(np.uint8), "RGBA")
f = io.BytesIO()
im.save(f, "WEBP", quality=86, method=6)
data = {"box": [w, h], "from": [int(x0), int(y0)], "cols": COLS, "size": list(im.size), "gems": gems, "head": [round((heads[KEYS[-1]][k] - heads[KEYS[0]][k]) / K * (HIGH - LOW), 1) for k in (0, 1)],
        "image": "data:image/webp;base64," + base64.b64encode(f.getvalue()).decode()}
to = Path(__file__).resolve().parent.parent / "idle-art.js"
# 絵を文字にして入れるのは、公開ページでは別ファイルの絵を WebGL に渡せないことがあるため
to.write_text("// src/idle-art.py が作る。待機の絵のまとめ（はいた姿から吸った姿まで）と、宝石の場所\nconst IDLE_ART = " + json.dumps(data) + ";\n", encoding="utf-8")
print("1枚", w, h, "まとめ", im.size, "容量", len(f.getvalue()), "宝石", gems[0], gems[-1], "切り取り", x0, y0)
if len(sys.argv) > 2:
    bg = Image.new("RGBA", im.size, (47, 40, 56, 255))
    bg.alpha_composite(im)
    bg.convert("RGB").save(sys.argv[2])
