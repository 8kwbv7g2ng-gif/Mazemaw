"""体の向きを、ユノの立ち絵と同じ角度（体はほぼ真横、顔は少しだけこちら）にそろえる（2026-12-24 ユーザーの指示）。
描き直さずに、元の絵を部分ごとになめらかにずらす。だから、顔・服・持ち物・線はそのまま残る
python3 turn.py [名前,名前]            向きを変える前の絵から、作り直す。名前を書かなければ全部。1人 約3秒
python3 turn.py 名前 --look 見る絵.png   書き出さずに「前｜あと」を、100画素ごとの目盛りを付けて並べる（設定を直すとき）
設定は turn.json。向きを変える前の絵は残し、変えた絵を Tools/character-src/turned/ に書き出す
立ち絵と同じ絵を使う「動きのもとの絵」（turn.json の sheet。いまはノアの構えだけ）も、いっしょに作り直す"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "character-src/turned"
SET = json.loads((HERE / "turn.json").read_text())
WHO, SHEET = SET["who"], SET["sheet"]
GREEN = (0, 255, 0)
PAD, STEP = 60, 8                                            # 左右に足す余裕、ずらす量を計算する間隔（画素）。間は、なめらかにつなぐ
LINE, INK = 4.6, np.array([14, 10, 12], np.float32)          # 切りはなした所に引く、輪郭線の太さと色


def shift(a, by):
    """絵 a（色には、すけ具合をかけてある）をずらす。by＝[右へ, 下へ] か、点の並び [x, y, 右へ, 下へ]（間は、薄い板を曲げるように、なめらかにつなぐ）"""
    if not isinstance(by[0], list):
        return nd.shift(a, (by[1], by[0], 0), order=1)
    p = np.array([[*q, 0][:4] for q in by], float)
    h, w = a.shape[:2]
    gy, gx = np.mgrid[0:h + STEP:STEP, 0:w + STEP:STEP]
    # 新しい場所から見て、元の絵のどこを写すか、を求める
    d = RBFInterpolator(p[:, :2] + p[:, 2:], -p[:, 2:], kernel="thin_plate_spline")(np.c_[gx.ravel(), gy.ravel()].astype(float)).reshape(*gx.shape, 2)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    far = [nd.map_coordinates(d[..., c], [yy / STEP, xx / STEP], order=1) for c in (0, 1)]
    a = np.dstack([nd.map_coordinates(a[..., c], [yy + far[1], xx + far[0]], order=3) for c in range(4)]).clip(0, 255)
    return np.minimum(a, a[..., 3:])                         # order=3 は線がぼけないかわりに、ふちで少し行きすぎるので、すけ具合を超えないようにおさえる


def moved(points, by):
    """絵の中の点（関節など）が、ずらしたあとに来る所。by は shift と同じ"""
    points = np.array(points, float)
    if not isinstance(by[0], list):
        return points + by
    p = np.array([[*q, 0][:4] for q in by], float)
    return points + RBFInterpolator(p[:, :2], p[:, 2:], kernel="thin_plate_spline")(points.reshape(-1, 2)).reshape(points.shape)


def inside(size, area):
    m = Image.new("L", size)
    ImageDraw.Draw(m).polygon([(x + PAD, y) for x, y in area], fill=255)
    return np.asarray(m) > 0


def fill(body, use, over, k):
    """手前の物（槍の柄など）をどけた穴を、まわりの体の色でうめる。返すのは、うめた絵と、絵のある場所"""
    ok = use & (body[..., 3] > 200) & (nd.distance_transform_edt(~over) > 3 * k)
    away, (iy, ix) = nd.distance_transform_edt(~ok, return_indices=True)
    r = max(1, round(6 * k))
    hole = over & (away < 26 * k) & nd.binary_erosion(nd.binary_closing(ok | over, iterations=r), iterations=r)
    near = body[iy, ix]
    near = np.dstack([nd.gaussian_filter(near[..., c], 3 * k) for c in range(4)])
    return np.where(hole[..., None], near, body), use | hole


def seam(body, use, gone, k):
    """奥の腕を切りはなした所（gone）に、ほかの輪郭と同じ黒い線を引き、切り口のギザギザをならす"""
    on = use & (body[..., 3] > 128)
    soft = nd.gaussian_filter(on.astype(np.float32), 2.2 * k)
    zone = (nd.distance_transform_edt(~gone) < 9 * k) & (nd.distance_transform_edt(~on) < 9 * k)
    al = np.minimum(np.clip((soft - .5) * 4 + .5, 0, 1) * 255, np.maximum(body[..., 3], 255 * (soft > .5)))[..., None]
    ink = np.clip(LINE * k + .5 - nd.distance_transform_edt(soft > .5), 0, 1)[..., None]
    rgb = np.where(body[..., 3:] > 1, body[..., :3] * 255 / np.maximum(body[..., 3:], 1), 0)
    return np.where(zone[..., None], np.dstack([(rgb * (1 - ink) + INK * ink) * al / 255, al]), body)


def turned(im, w, draw=("far", "body", "near")):
    """背景の無い1人の絵 im を、設定 w のとおりにずらす。はみ出してもよいように、左右に PAD 画素の余裕を付けて返す。
    w の size は、立ち絵（高さ約1000画素）にくらべた絵の大きさ。線の太さを、これに合わせる。draw＝重ねる物（腕だけを別に動かす絵では、分けて呼ぶ）"""
    big = Image.new("RGBA", (im.width + 2 * PAD, im.height))
    big.paste(im, (PAD, 0))
    a = np.asarray(big).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    on = a[..., 3] > 8
    move = lambda layer, by: shift(layer, [[q[0] + PAD, *q[1:]] for q in by] if isinstance(by[0], list) else by)
    cut = {k: [(inside(big.size, p["area"]), p["by"]) for p in w.get(k, [])] for k in ("near", "far")}
    near, far = (np.any([m for m, _ in cut[k]] or [np.zeros(on.shape, bool)], axis=0) for k in ("near", "far"))
    body, use = np.where((near | far)[..., None], 0, a), ~(near | far)
    if near.any():
        body, use = fill(body, use, near & on, w.get("size", 1))
    if far.any():
        body = seam(body, use, far & ~near & (a[..., 3] > 128), w.get("size", 1))
    parts = {"far": [(np.where((m & ~near)[..., None], a, 0), by) for m, by in cut["far"]], "body": [(body, w["move"])], "near": [(np.where(m[..., None], a, 0), by) for m, by in cut["near"]]}
    out = np.zeros_like(a)
    for k in ("far", "body", "near"):                        # 奥の物 → 体 → 手前の物の順に重ねる
        for layer, by in parts[k] if k in draw else []:
            layer = move(layer, by)
            out = layer + out * (1 - layer[..., 3:] / 255)
    al = out[..., 3:].clip(0, 255)
    return Image.fromarray(np.dstack([np.where(al > 1, out[..., :3] * 255 / np.maximum(al, 1), 0), al]).clip(0, 255).astype(np.uint8))


def trim(im):
    ys, xs = np.where(np.asarray(im)[..., 3] > 40)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def turn(name, im):
    """描いた大きさの立ち絵の、向きをそろえる。設定の無い人（はじめからユノと同じ角度の人）は、そのまま返す"""
    if name not in WHO:
        return im
    im = trim(turned(im, WHO[name]))
    OUT.mkdir(parents=True, exist_ok=True)
    im.save(OUT / f"{name}.webp", quality=93, method=6)
    return im


def scaled(w, size, at):
    """立ち絵の設定 w を、同じ絵を size 倍して at の場所に置いた絵の画素に直す"""
    put = lambda q: [q[0] * size + at[0], q[1] * size + at[1]]
    by = lambda b: [[*put(q), *(v * size for v in q[2:])] for q in b] if isinstance(b[0], list) else [v * size for v in b]
    return {"size": size, "move": by(w["move"]), **{k: [{"by": by(p["by"]), "area": [put(q) for q in p["area"]]} for p in w[k]] for k in ("near", "far") if k in w}}


def sheet(name):
    """立ち絵と同じ絵が、緑の背景に置いてある「動きのもとの絵」の向きをそろえる。設定は、立ち絵の物をそのまま使う"""
    s = SHEET[name]
    a = np.asarray(Image.open(HERE.parent / f"character-src/repaint/{name}.webp").convert("RGB")).astype(np.float32)
    al = 1 - np.clip((a[..., 1] - np.maximum(a[..., 0], a[..., 2]) - 24) / 120, 0, 1)[..., None]                 # 緑の消し方は、部品に分ける道具（tools/make-frame-art.py）と同じ
    rgb = np.clip((a - np.array(GREEN) * (1 - al)) / np.maximum(al, .02), 0, 255) * (al > .02)
    im = Image.fromarray(np.dstack([rgb, al * 255]).round().astype(np.uint8))
    im = turned(im, scaled(WHO[s["who"]], s["size"], s["at"])).crop((PAD, 0, PAD + im.width, im.height))
    out = Image.new("RGB", im.size, GREEN)
    out.paste(im, (0, 0), im)
    out.save(OUT / f"{name}.webp", quality=93, method=6)
    print(name, out.size)


def look(names, to):
    """「前｜あと」を並べる。数字は、向きを変える前の絵の画素（あと、の絵も同じ場所を指す）"""
    row = []
    for n in names:
        was = source(n)
        for im, left in ((was, 0), (turned(was, WHO[n]), PAD)):
            c = Image.new("RGB", (was.width + 2 * PAD, im.height), (150, 158, 160))
            c.paste(im, (PAD - left, 0), im)
            d = ImageDraw.Draw(c)
            for v in range(0, max(c.size), 100):
                d.line((v + PAD, 0, v + PAD, c.height), fill=(230, 230, 120))
                d.line((0, v, c.width, v), fill=(230, 230, 120))
                d.text((v + PAD + 2, 1), str(v), fill=(200, 0, 0))
                d.text((1, v + 1), str(v), fill=(200, 0, 0))
            row.append(c)
    c = Image.new("RGB", (sum(i.width + 8 for i in row), max(i.height for i in row)))
    x = 0
    for i in row:
        c.paste(i, (x, 0))
        x += i.width + 8
    c.save(to)


def source(name):
    """向きを変える前の絵"""
    at = [HERE.parent / f"character-src/{d}/{name}.webp" for d in ("repaint", "stand15")]
    return Image.open(next(p for p in at if p.exists())).convert("RGBA")


def main():
    import finish                                            # どちらも、この道具を使うので、ここで読む
    import repaint
    p = argparse.ArgumentParser()
    p.add_argument("names", nargs="?"), p.add_argument("--look")
    o = p.parse_args()
    names = o.names.split(",") if o.names else list(WHO)
    if o.look:
        return look(names, o.look)
    for n in SHEET:
        if n in names or SHEET[n]["who"] in names:
            sheet(n)
    for n in names:
        if n in SHEET:
            continue
        if n in finish.WHO:
            finish.put(n, source(n))
        else:
            repaint.put(source(n), repaint.SET["jobs"][n], n)
    finish.cut.compare()


if __name__ == "__main__":
    main()
