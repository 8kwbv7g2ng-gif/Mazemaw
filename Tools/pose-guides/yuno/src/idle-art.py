"""待機の絵を作る：Muse の 1A（12人）を切り抜き、体を1番の絵にそろえ、髪とすそだけを11枚の絵で動かせる形にする。ゲームには入らない
使い方：python3 src/idle-art.py ../../character-src/yuno/1a_idle.jpg モデルのフォルダ [確かめ用.png]   （numpy・Pillow・opencv-python-headless・ncnn が要る）→ idle-art.js
モデル：Real-ESRGAN の realesr-animevideov3-x4（BSD-3-Clause）。PyPI の realesrgan-ncnn-py 2.0.0 の whl に入っている .param と .bin"""
import base64, io, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

W, H, COLS, FINE, STEP = 340, 562, 4, 2.5, 3      # 切り出す大きさ（人物は1マスの真ん中）、まとめ画像の横の数、できあがりの絵の拡大、動きの地図は何画素ごとに1点か
KEYS = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]      # 使う絵。6番は、服とマフラーの形がほかの絵とちがいすぎるので使わない
BODY = (120, 200, 232, 330)      # 胴と手。ここを重ねて、体の場所をそろえる
sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(np.float32)
back = np.median(sheet[:30].reshape(-1, 3), 0)      # 背景の緑
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
soft = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1))
blur = lambda a, r: cv2.GaussianBlur(a, (0, 0), r)


def cut(n):
    """n 番の人を、背景の緑を引いて切り抜く（色は、透明度をかけた値）"""
    r, c = divmod(n - 1, 6)
    x, y = round((c + .5) * sheet.shape[1] / 6) - W // 2, round(r * sheet.shape[0] / 2)
    q, p = np.zeros((H, W, 3), np.float32) + back, sheet[y:y + H, max(0, x):x + W]
    q[:p.shape[0], max(0, -x):max(0, -x) + p.shape[1]] = p
    al = 1 - np.clip((q[..., 1] - np.maximum(q[..., 0], q[..., 2]) - 8) / (back[1] - max(back[0], back[2]) - 30), 0, 1)
    rgb = np.clip(q - (1 - al[..., None]) * back, 0, 255)
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
    lab, st = cv2.connectedComponentsWithStats((al > .5).astype(np.uint8), connectivity=8)[1:3]
    keep = cv2.dilate((lab == 1 + st[1:, 4].argmax()).astype(np.uint8), np.ones((5, 5)))      # 一番大きいかたまりだけ
    return np.dstack([rgb, al * 255]).astype(np.float32) * keep[..., None]


def grey(a, k=2):
    return cv2.resize(np.clip(a[..., :3].mean(-1) + (255 - a[..., 3]) * .6, 0, 255), None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC).clip(0, 255).astype(np.uint8)


def pull(a, f):
    return cv2.remap(a, xx + f[..., 0].astype(np.float32), yy + f[..., 1].astype(np.float32), cv2.INTER_CUBIC).clip(0, 255)


def shift(a, b, box, r=12):
    """b をどれだけ動かすと、box の中が a に重なるか（4分の1画素まで）"""
    x0, y0, x1, y1 = box
    e = cv2.matchTemplate(grey(a, 4)[(y0 - r) * 4:(y1 + r) * 4, (x0 - r) * 4:(x1 + r) * 4], grey(b, 4)[y0 * 4:y1 * 4, x0 * 4:x1 * 4], cv2.TM_SQDIFF_NORMED)
    x, y = cv2.minMaxLoc(e)[2]
    return x / 4 - r, y / 4 - r


dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
dis.setFinestScale(0)


def flow(a, b):
    return cv2.resize(dis.calc(grey(a), grey(b), None), (W, H), interpolation=cv2.INTER_AREA) / 2


def spread(f, w0, radii):
    """w0 の中の値だけを使ってならし、外へも広げる"""
    out, left = np.zeros_like(f), np.ones(w0.shape, np.float32)
    for r in radii:
        w = blur(w0, r)
        k = left * np.clip(w * 5, 0, 1)
        out += blur(f * w0[..., None], r) / np.maximum(w, 1e-5)[..., None] * k[..., None]
        left = left - k
    return out


# 絵を切りかえる所（1）と、1番の絵で固定する所（0）。髪は顔の左がわ（右がわは、2番だけにある「はねた毛」が一瞬出て消えるので固定）、服は腰から下。マフラーの端（8〜12番に急に出てくる）と宝石は、固定する側に入る
hair = soft(1, 1.35, np.hypot((xx - 162) / 34, (yy - 150) / 40)) * (1 - soft(-8, 0, yy - 181 + np.clip((xx - 112) * .8, 0, 20))) * (1 - soft(160, 178, xx))
robe = soft(385, 425, yy)
live = np.maximum(hair, robe)

F = {n: cut(n) for n in KEYS}
one = F[1]
solid = (one[..., 3] > 200).astype(np.float32) * (1 - soft(0, .4, live))
for n in KEYS[1:]:
    dx, dy = shift(one, F[n], BODY)
    f = pull(F[n], np.zeros((H, W, 2)) - (dx, dy))
    f = pull(f, spread(flow(one, f), solid, (6, 14, 40, 120)))      # 残りの1画素ほどのずれも、体の絵に合わせて消す
    F[n] = one + (f - one) * live[..., None]


# ふちの緑かぶりを、体の中の色で直す。明るさは残し、色みだけを合わせる
def fix(a):
    al = a[..., 3:] / 255
    color, inside = np.where(al > .02, a[..., :3] / np.maximum(al, .02), 0).clip(0, 255), (al[..., 0] > .97).astype(np.uint8)
    jewel = cv2.dilate(((color[..., 2] > color[..., 1] + 60) & (color[..., 0] > color[..., 1] + 20) & (al[..., 0] > .5) & (yy < H * .5)).astype(np.uint8), np.ones((3, 3)))
    lab = cv2.cvtColor((color / 255).astype(np.float32), cv2.COLOR_RGB2LAB)
    for size, reach, skip in ((3, 8, 0), (7, 2.2, 1)):
        core = cv2.erode(inside, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))).astype(np.float32) * (1 - jewel * skip)
        edge = (1 - blur(core, .8)) * np.clip(blur(core, reach) * 5, 0, 1) * (1 - jewel * skip)
        lab[..., 1:] += (spread(lab, core, (1.2, 3, 8, 30, 120))[..., 1:] - lab[..., 1:]) * edge[..., None]
    # 髪は細いので、中の色が届かない。ふちから7画素は、線の濃さを残したまま、色みだけを「その明るさの髪の色」に置きかえる（マフラーの白い所はのぞく）
    zone = (1 - soft(170, 177, yy)) * (1 - soft(203, 209, xx)) * (yy > 80)
    rim = zone * np.maximum(1 - soft(118, 127, xx), 1 - soft(4, 9, cv2.distanceTransform((al[..., 0] > .4).astype(np.uint8), cv2.DIST_L2, 5))) * (1 - soft(62, 74, blur(lab[..., 0], 1.5)) * soft(160, 170, yy))
    pure = (zone > .99) & (rim < .01) & (al[..., 0] > .97) & (lab[..., 2] > 12) & (lab[..., 1] > 5) & (np.hypot((xx - 162) / 34, (yy - 150) / 40) > .8)      # 髪の中（顔をのぞく）
    steps = [v for v in range(6, 80, 6) if (pure & (np.abs(lab[..., 0] - v) < 5)).sum() > 15]
    tint = [np.median(lab[pure & (np.abs(lab[..., 0] - v) < 5)][:, 1:], 0) for v in steps]
    light = np.minimum(lab[..., 0], steps[-1])
    hue = np.dstack([light] + [np.interp(light, steps, [t[k] for t in tint]) for k in (0, 1)])
    lab += ((hue - lab) * rim[..., None]).astype(np.float32)
    core = (al[..., 0] > .6).astype(np.float32)
    color = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB).clip(0, 1) * 255
    return np.dstack([spread(color, core, (1.2, 3, 8, 30, 120)) * (1 - core[..., None]) + color * core[..., None], al * 255])


def enlarge(a):
    import ncnn
    net = ncnn.Net()
    net.opt.num_threads = 1
    net.opt.use_vulkan_compute = net.opt.use_winograd_convolution = net.opt.use_sgemm_convolution = net.opt.use_packing_layout = False
    net.opt.use_fp16_packed = net.opt.use_fp16_storage = net.opt.use_fp16_arithmetic = net.opt.use_bf16_storage = False
    model = next(Path(sys.argv[2]).rglob("realesr-animevideov3-x4.param"))
    net.load_param(str(model))
    net.load_model(str(model.with_suffix(".bin")))
    e = net.create_extractor()
    data = np.ascontiguousarray(np.pad(a, ((12, 12), (12, 12), (0, 0)), "edge").transpose(2, 0, 1) / 255, np.float32)      # 名前を付けて残す。ncnn は同じ場所を読むので、先に消えると絵がこわれる
    e.input("data", ncnn.Mat(data).clone())
    o = np.array(e.extract("output")[1]).transpose(1, 2, 0)[48:-48, 48:-48] * 255
    assert np.isfinite(o).all() and np.abs(cv2.resize(o, a.shape[1::-1], interpolation=cv2.INTER_AREA) - a).mean() < 6, "拡大した絵がこわれている"
    return o.clip(0, 255)


if __name__ == "__main__":
    on = np.max([F[n][..., 3] for n in KEYS], 0) > 25
    xs, ys = np.where(on.any(0))[0], np.where(on.any(1))[0]
    x0, y0 = int(xs[0]) - 10, int(ys[0]) - 8
    w, h = int(xs[-1]) + 11 - x0, int(ys[-1]) + 5 - y0
    w, h = w + -w % (STEP * 2), h + -h % (STEP * 2)
    crop = lambda a: a[y0:y0 + h, x0:x0 + w]
    size = (round(w * FINE), round(h * FINE))
    flat = [crop(fix(F[n])) for n in KEYS]
    # 1番は全部、ほかの絵は切りかえる所（髪・すそ）だけを拡大して、1番の結果に重ねる。1つずつ別の計算なので、同時に進める
    parts, jobs = [(80 - y0, 196 - y0, 90 - x0, 224 - x0), (370 - y0, h, 0, w)], []
    for i, f in enumerate(flat):
        for a, b, c, d in parts if i else [(0, h, 0, w)]:
            jobs += [(i, k, a, c, f[a:b, c:d, :3] if k == 0 else np.repeat(f[a:b, c:d, 3:], 3, 2)) for k in (0, 1)]
    with ProcessPoolExecutor() as pool:
        done = list(pool.map(enlarge, [j[-1] for j in jobs]))
    big = {}
    for (i, k, a, c, _), o in zip(jobs, done):
        big.setdefault((i, k), big[0, k].copy() if i else o)
        if i:
            m = cv2.resize(crop(live)[a:a + o.shape[0] // 4, c:c + o.shape[1] // 4], o.shape[1::-1])[..., None] > 0
            big[i, k][a * 4:a * 4 + o.shape[0], c * 4:c * 4 + o.shape[1]] = np.where(m, o, big[0, k][a * 4:a * 4 + o.shape[0], c * 4:c * 4 + o.shape[1]])
    atlas = np.zeros((size[1] * -(-len(KEYS) // COLS), size[0] * COLS, 4), np.float32)
    for i, f in enumerate(flat):
        plain = cv2.resize(f[..., :3], (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
        rgb = cv2.resize(big[i, 0] * .8 + plain * .2, size, interpolation=cv2.INTER_AREA)      # もとの絵の塗りを、少し残す
        al = ((cv2.resize(big[i, 1].mean(-1), size, interpolation=cv2.INTER_AREA) - 26) / 190 * 255).clip(0, 255)
        r, c = divmod(i, COLS)
        atlas[r * size[1]:(r + 1) * size[1], c * size[0]:(c + 1) * size[0]] = np.dstack([rgb, al])
    im = Image.fromarray(atlas.clip(0, 255).round().astype(np.uint8), "RGBA")

    # となりの絵への動き。上の段が「この絵→次の絵」、下の段が「次の絵→この絵」。固定する所は、ちょうど0
    act = soft(0, .3, blur(live, 3))
    act[live < .02] = 0
    ways = []
    for a, b in zip(KEYS, KEYS[1:] + KEYS[:1]):
        for p, q in ((a, b), (b, a)):
            body = (blur(np.maximum(F[p][..., 3], F[q][..., 3]), 2) > 20).astype(np.float32)
            ways.append(crop(spread(flow(F[p], F[q]), body, (3, 9, 30)) * act[..., None]))
    small = [cv2.resize(v, (w // STEP, h // STEP), interpolation=cv2.INTER_AREA) for v in ways]
    top = float(np.abs(small).max())
    chart = np.zeros((h // STEP * 2, w // STEP * len(KEYS), 3), np.uint8)
    for i, v in enumerate(small):
        c, r = divmod(i, 2)
        chart[r * (h // STEP):(r + 1) * (h // STEP), c * (w // STEP):(c + 1) * (w // STEP), :2] = np.round(v / top * 127 + 128)

    # すそが、まっすぐの絵（1番）からどれだけ右・左へ広がっているか。これで、1周のどこで見せるかを決める
    low = lambda n: np.where((F[n][440:, :, 3] > 128).any(0))[0]
    wide = {n: (int(low(n)[-1] - low(1)[-1]), int(low(1)[0] - low(n)[0])) for n in KEYS}
    # 広がりが 0→いっぱい→0 と、なめらかに行き来する波（.5−.5cos）の上に、それぞれの絵を置く。前半は右、後半は左
    when, grow = [], []
    for half in (0, 1):
        some = [n for n in KEYS if (n > 6) == half]
        size_ = [max(0, wide[n][half]) for n in some]
        for i, v in enumerate(size_):
            v /= max(size_)
            q = float(np.arccos(1 - 2 * v)) / (4 * np.pi)
            when.append(round(half * .5 + (q if i <= int(np.argmax(size_)) else .5 - q), 4))
            grow.append(round(v, 4))
    assert when == sorted(when) and when[0] == 0, when
    print("すその広がり（右・左）", wide, "見せる時（1周を1として）", when)
    gy, gx = np.where((one[..., 2] > one[..., 1] + 60) & (one[..., 0] > one[..., 1] + 20) & (one[..., 3] > 128) & (yy < H * .4))
    gem = [round(float(gx.mean()), 1), round(float(gy.mean()), 1), int(gy.min()), int(gy.max())]

    def url(i, kind, **kw):
        f = io.BytesIO()
        i.save(f, kind, **kw)
        return f"data:image/{kind.lower()};base64," + base64.b64encode(f.getvalue()).decode()

    data = {"box": [w, h], "from": [x0, y0], "cols": COLS, "count": len(KEYS), "gem": gem[:2], "top": round(top, 3), "when": when, "grow": grow,
            "image": url(im, "WEBP", quality=84, method=6), "chart": url(Image.fromarray(chart), "PNG", optimize=True)}
    to = Path(__file__).resolve().parent.parent / "idle-art.js"
    # 絵を文字にして入れるのは、公開ページでは別ファイルの絵を WebGL に渡せないことがあるため
    to.write_text("// src/idle-art.py が作る。待機の絵11枚のまとめと、となりの絵への動きの地図、宝石の場所\nconst IDLE_ART = " + json.dumps(data) + ";\n", encoding="utf-8")
    print("1枚", size, "まとめ", im.size, "地図", chart.shape, "一番大きい動き", round(top, 1), "宝石", gem, "切り取り", x0, y0, w, h, "容量", to.stat().st_size, "絵", len(data["image"]), "地図", len(data["chart"]))
    if len(sys.argv) > 3:
        bg = Image.new("RGBA", im.size, (47, 40, 56, 255))
        bg.alpha_composite(im)
        bg.convert("RGB").save(sys.argv[3])
