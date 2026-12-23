"""待機の絵を作る：Muse の横向きの立ち絵（0_side。5人）を切り抜いて大きくする。動きは src/idle.js が、1枚の形を変えて作る。ゲームには入らない
使い方：python3 src/idle-art.py ../../character-src/yuno/0_side.jpg モデルのフォルダ [確かめ用.png]   （numpy・Pillow・opencv-python-headless・ncnn が要る）→ idle-art.js
モデル：Real-ESRGAN の realesr-animevideov3-x4（BSD-3-Clause）。PyPI の realesrgan-ncnn-py 2.0.0 の whl に入っている .param と .bin"""
import base64, io, json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

# 座標は「人物の高さが約463」の大きさにそろえる（前の待機と同じ。動きの幅の数字を使い回せる）。絵の1画素は、その 1/UNIT
W, H, UNIT, FINE, GEM = 340, 562, 1.717, 3, (256.6, 139.5)      # 切り出す大きさ、絵の細かさ、できあがりの細かさ、宝石の中心を置く所
COUNT = 5
sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(np.float32)
back = np.median(sheet[:30].reshape(-1, 3), 0)      # 背景の緑
PW, PH = round(W * UNIT), round(H * UNIT)
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32) / UNIT
soft = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1))
blur = lambda a, r: cv2.GaussianBlur(a, (0, 0), r)


def people():
    """背景の緑を引いて、5人を左から順に切り抜く（色は、透明度をかけた値）。宝石の中心を GEM に合わせる"""
    al = 1 - np.clip((sheet[..., 1] - np.maximum(sheet[..., 0], sheet[..., 2]) - 8) / (back[1] - max(back[0], back[2]) - 30), 0, 1)
    rgb = np.clip(sheet - (1 - al[..., None]) * back, 0, 255)
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
    lab, st = cv2.connectedComponentsWithStats((al > .5).astype(np.uint8), connectivity=8)[1:3]
    who = sorted(sorted(range(1, len(st)), key=lambda k: -st[k, 4])[:COUNT], key=lambda k: st[k, 0])
    for k in who:
        keep = cv2.dilate((lab == k).astype(np.uint8), np.ones((5, 5)))
        a = np.dstack([rgb, al * 255]).astype(np.float32) * keep[..., None]
        gem = (a[..., 2] > a[..., 1] + 60) & (a[..., 0] > a[..., 1] + 20) & (a[..., 3] > 128) & (np.arange(len(a))[:, None] < len(a) * .37)
        gy, gx = np.where(gem)
        x, y = gx.mean() - GEM[0] * UNIT, gy.mean() - GEM[1] * UNIT
        yield cv2.warpAffine(a, np.float32([[1, 0, -x], [0, 1, -y]]), (PW, PH), flags=cv2.INTER_CUBIC).clip(0, 255)


def spread(f, w0, radii):
    """w0 の中の値だけを使ってならし、外へも広げる"""
    out, left = np.zeros_like(f), np.ones(w0.shape, np.float32)
    for r in radii:
        w = blur(w0, r)
        k = left * np.clip(w * 5, 0, 1)
        out += blur(f * w0[..., None], r) / np.maximum(w, 1e-5)[..., None] * k[..., None]
        left = left - k
    return out


# ふちの緑かぶりを、体の中の色で直す。明るさは残し、色みだけを合わせる
def fix(a):
    al = a[..., 3:] / 255
    color, inside = np.where(al > .02, a[..., :3] / np.maximum(al, .02), 0).clip(0, 255), (al[..., 0] > .97).astype(np.uint8)
    jewel = cv2.dilate(((color[..., 2] > color[..., 1] + 60) & (color[..., 0] > color[..., 1] + 20) & (al[..., 0] > .5) & (yy < H * .5) & (xx > GEM[0] - 20)).astype(np.uint8), np.ones((3, 3)))
    lab = cv2.cvtColor((color / 255).astype(np.float32), cv2.COLOR_RGB2LAB)
    for size, reach, skip in ((3, 8, 0), (7, 2.2, 1)):
        core = cv2.erode(inside, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))).astype(np.float32) * (1 - jewel * skip)
        edge = (1 - blur(core, .8)) * np.clip(blur(core, reach) * 5, 0, 1) * (1 - jewel * skip)
        lab[..., 1:] += (spread(lab, core, (1.2, 3, 8, 30, 120))[..., 1:] - lab[..., 1:]) * edge[..., None]
    # 髪は細いので、中の色が届かない。ふちから7画素は、線の濃さを残したまま、色みだけを「その明るさの髪の色」に置きかえる（マフラーの白い所はのぞく）
    zone = (1 - soft(166, 173, yy)) * (1 - soft(203, 209, xx)) * (yy > 80) * (1 - soft(160, 167, xx) * soft(122, 130, yy))      # 横顔の、おでこからあごまではのぞく
    rim = zone * np.maximum(1 - soft(122, 131, xx), 1 - soft(4, 9, cv2.distanceTransform((al[..., 0] > .4).astype(np.uint8), cv2.DIST_L2, 5))) * (1 - soft(62, 74, blur(lab[..., 0], 1.5)) * soft(160, 170, yy))
    pure = (zone > .99) & (rim < .01) & (al[..., 0] > .97) & (lab[..., 2] > 12) & (lab[..., 1] > 5) & (np.hypot((xx - 174) / 30, (yy - 150) / 34) > 1)      # 髪の中（顔をのぞく）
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
    x0, y0, x1, y1 = 14, 32, 290, 524      # 左右は、なびいたすそと宝石のゆれが入る広さ
    size, flat = ((x1 - x0) * FINE, (y1 - y0) * FINE), [fix(a)[round(y0 * UNIT):round(y1 * UNIT), round(x0 * UNIT):round(x1 * UNIT)] for a in people()]
    with ProcessPoolExecutor() as pool:      # 1人ずつ別の計算なので、同時に進める
        big = list(pool.map(enlarge, [f[..., :3] for f in flat]))
    pics = []
    for f, b in zip(flat, big):
        rgb = cv2.resize(b, size, interpolation=cv2.INTER_AREA) * .8 + cv2.resize(f[..., :3], size, interpolation=cv2.INTER_CUBIC) * .2      # もとの絵の塗りを、少し残す
        al = ((cv2.resize(f[..., 3], size, interpolation=cv2.INTER_CUBIC) - 60) / 140 * 255).clip(0, 255)
        pics.append(Image.fromarray(np.dstack([rgb, al]).clip(0, 255).round().astype(np.uint8), "RGBA"))

    def url(i, kind, **kw):
        f = io.BytesIO()
        i.save(f, kind, **kw)
        return f"data:image/{kind.lower()};base64," + base64.b64encode(f.getvalue()).decode()

    data = []      # hem＝すその左右の端、flare＝左右の端が、平らな時にどれだけ外へ出ているか（5番は左がもう広がっているので小さく）、staff＝腰より下でのつえの場所
    for i, (f, im) in enumerate(zip(flat, pics)):
        low = np.where((f[round((440 - y0) * UNIT):, :, 3] > 128).any(0))[0] / UNIT + x0
        data.append({"box": [x1 - x0, y1 - y0], "from": [x0, y0], "gem": list(GEM), "hem": [round(float(low[0]), 1), round(float(low[-1]), 1)], "flare": [-3, 10] if i == 4 else [-15, 13], "staff": 200 if i == 4 else 216, "image": url(im, "WEBP", quality=88, method=6)})
    to = Path(__file__).resolve().parent.parent / "idle-art.js"
    # 絵を文字にして入れるのは、公開ページでは別ファイルの絵を WebGL に渡せないことがあるため
    to.write_text("// src/idle-art.py が作る。待機の絵（向きちがいの5人）と、宝石・すその端の場所\nconst IDLE_ART = " + json.dumps(data) + ";\n", encoding="utf-8")
    print("絵", size, "すその端", [d["hem"] for d in data], "容量", to.stat().st_size)
    if len(sys.argv) > 3:
        o = np.hstack([np.asarray(p) for p in pics]).astype(np.float32)
        Image.fromarray((o[..., :3] * (o[..., 3:] / 255) + np.array([47, 40, 56]) * (1 - o[..., 3:] / 255)).clip(0, 255).astype(np.uint8)).save(sys.argv[3])
