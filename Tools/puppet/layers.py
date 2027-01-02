"""描き足した絵と、立ち絵を重ねる計算（cut.py と tools/make-rig-art.py が使う）。要 NumPy・SciPy・Pillow"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "character-src"


def under(art, hid, over, spec):
    """腕を消した体の絵：腕と武器の所だけ、描き足した絵を使う。まわりの色のずれをのばして合わせ、つぎ目を消す。parts/<id>.json の erase＝描き足した絵から消す多角形"""
    skip = [i + 1 for i, q in enumerate(spec["over"].values()) if q.get("light")]         # light＝光やけむり（体の絵には、穴をあけない）
    over = (over > 0) & ~np.isin(over, skip)
    a, h = np.asarray(art).astype(np.float32), np.asarray(hid).astype(np.float32)
    hole = nd.binary_dilation(over, iterations=5)
    near = ~nd.binary_dilation(over, iterations=9) & (a[..., 3] > 250) & (h[..., 3] > 250) & (np.abs(a[..., :3] - h[..., :3]).max(2) < 40)
    w = nd.gaussian_filter(near.astype(np.float32), 14) + 1e-4
    move = np.dstack([nd.gaussian_filter((a[..., c] - h[..., c]) * near, 14) / w for c in range(3)])
    new = np.dstack([(h[..., :3] + np.clip(move, -24, 24)).clip(0, 255), h[..., 3:]])
    k = nd.gaussian_filter(hole.astype(np.float32), 1.2)[..., None]
    pre = lambda v: np.dstack([v[..., :3] * v[..., 3:] / 255, v[..., 3:]])
    out = pre(a) * (1 - k) + pre(new) * k
    if spec.get("erase"):                                       # 描き足した絵に残った袖など、いらない所を消して、切り口に黒い線を引く
        gone = _poly(art.size, spec["erase"], .5)
        out = out * (1 - gone)[..., None]
        k = nd.gaussian_filter((nd.binary_dilation(gone > .5, iterations=5) & (gone <= .5) & hole).astype(np.float32), .6) * out[..., 3] / 255
        out = np.dstack([out[..., :3] * (1 - k)[..., None] + INK * k[..., None], out[..., 3]])
    return Image.fromarray(np.dstack([np.where(out[..., 3:] > 1, out[..., :3] * 255 / np.maximum(out[..., 3:], 1), 0), out[..., 3:]]).clip(0, 255).round().astype(np.uint8), "RGBA")


def clear(im):
    """描き足した絵の、緑の背景をすかす"""
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    g = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    bg = nd.binary_opening(g > 70, iterations=1)
    al = 1 - np.clip((g - 24) / 70, 0, 1) * nd.binary_dilation(bg, iterations=3)
    rgb = a.copy()
    rgb[..., 1] = np.where(nd.binary_dilation(bg, iterations=4), np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2])), a[..., 1])      # ふちに残る緑を消す
    return Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).astype(np.uint8), "RGBA")


def _poly(size, polys, soft=.6):
    """多角形の形（0〜1）。2倍で描いて縮め、ふちをなめらかにする"""
    m = Image.new("L", (size[0] * 2, size[1] * 2))
    for p in polys if isinstance(polys[0][0], list) else [polys]:
        ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in p], fill=255)
    m = np.asarray(m.reduce(2)).astype(np.float32) / 255
    return nd.gaussian_filter(m, soft) if soft else m


def _line(size, pts, wide):
    m = Image.new("L", (size[0] * 2, size[1] * 2))
    ImageDraw.Draw(m).line([(x * 2, y * 2) for x, y in pts], fill=255, width=round(wide * 2), joint="curve")
    return nd.gaussian_filter(np.asarray(m.reduce(2)).astype(np.float32) / 255, .5)


over = lambda a, b: a + b * (1 - a[..., 3:] / 255)              # a を b の上に重ねる（どちらも、すけ具合を掛けた色）
hexa = lambda c: np.float32(ImageColor.getrgb(c))
LUMA, INK = np.float32([.299, .587, .114]), np.float32([12, 9, 13])


def fat(spec, name):
    """体を太くする人（parts/<id>.json の fat）の、部品ごとの、点の移し方。返すのは（もとの場所 → 新しい場所、新しい場所 → もとの場所）の2つの計算。太くしない部品は None
    書き方は3つ：x＝たての部品（胴・足）を、高さごとに横へ広げる [[高さ, もとのまん中, 新しいまん中, 倍率], …]、bone＝ななめの部品（腕）を、骨の線から横へ広げる（to＝新しい骨の場所、by＝倍率）、at＝まわりの全部を、1点から大きくする（to＝新しい点の場所、by＝倍率。1 なら、ずらすだけ）"""
    q = next((v for v in spec.get("fat", []) if name in v["of"]), None)
    if not q:
        return None
    if "x" in q:
        t = np.array(q["x"], float)
        row = lambda y: [np.interp(y, t[:, 0], t[:, i]) for i in (1, 2, 3)]

        def to(x, y):
            a, b, k = row(y)
            return b + (x - a) * k, y

        def back(x, y):
            a, b, k = row(y)
            return a + (x - b) / k, y
        return to, back
    if "at" in q:
        (ax, ay), (bx, by), k = q["at"], q["to"], q["by"]
        return (lambda x, y: (bx + (x - ax) * k, by + (y - ay) * k)), (lambda x, y: (ax + (x - bx) / k, ay + (y - by) / k))
    (a, b), (c, d), k = np.array(q["bone"], float), np.array(q["to"], float), q["by"]

    def turn(x, y, a, b, c, d, k):
        n, m = np.hypot(*(b - a)), np.hypot(*(d - c))
        u, v = (b - a) / n, (d - c) / m
        s, w = (x - a[0]) * u[0] + (y - a[1]) * u[1], ((y - a[1]) * u[0] - (x - a[0]) * u[1]) * k
        s = np.where(s < 0, s, np.where(s > n, s - n + m, s * m / n))          # 骨の長さが変わる分は、関節の間だけでのばす
        return c[0] + s * v[0] - w * v[1], c[1] + s * v[1] + w * v[0]
    return (lambda x, y: turn(x, y, a, b, c, d, k)), (lambda x, y: turn(x, y, c, d, a, b, 1 / k))


def fatten(art, at, way):
    """部品の絵を、太い体に合わせて写す。返すのは、絵と、新しい左上の場所"""
    to, back = way
    h, w = art.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    X, Y = to(xx + at[0] + .5, yy + at[1] + .5)
    on = art[..., 3] > 2
    x0, y0, x1, y1 = (int(np.floor(X[on].min())) - 3, int(np.floor(Y[on].min())) - 3, int(np.ceil(X[on].max())) + 4, int(np.ceil(Y[on].max())) + 4)
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
    sx, sy = back(xx + .5, yy + .5)
    out = np.dstack([nd.map_coordinates(art[..., i], [sy - at[1] - .5, sx - at[0] - .5], order=3, prefilter=True) for i in range(4)]).clip(0, 255)
    out[..., :3] = np.minimum(out[..., :3], out[..., 3:])
    return out.astype(np.float32), (x0, y0)


def pieces(who):
    """部品の絵を作る。返すのは {名前: (すけ具合を掛けた色の絵, 左上の場所, ずらす量)}
    parts/<id>.json の over・body の名前が、そのまま部品になる（over のうち、体のうしろを通る物には behind を付ける）。make に、部品ごとの書き足しを書く：
      of＝絵を借りる部品（いくつでも。書かなければ同じ名前）、clip・cut＝残す・消す多角形、src＝別の絵から取る（場所は poly）
      grow＝手前の部品の下へ、何画素まで色をのばすか（初めは 6）、pen＝手前の部品に隠れていたふちに引く、黒い線の太さ（初めは、いちばん上の pen か 5。0 で引かない）
      fill＝かくれた所の描き足し（面は poly、線は pts と wide。color を書かなければ、近くの色。from＝[横, 縦] を書けば、その分だけずれた所の絵を写す。柄のように、同じ形が続く物や、手前のそでを奥のそでに使うとき。dim＝写した所だけ暗くする）。先に書いた物ほど上
      even＝部品のふちのギザギザを、なめらかにならす強さ（画素。3 くらい）、rim＝ふちの全部に引く、黒い線の太さ（ふちに残った、となりの部品の色を消す。even や、多角形で切り取った部品といっしょに使う。clip で切った所にも引くなら round）、next＝つづきの部品（胴と、上着のすそ。その境目には、線を引かない）
      line＝上に足す線（poly なら面。inside を付けると、部品の中だけ、soft＝ふちのぼけ）、dim＝暗くする、shift＝同じ絵を別の場所の部品として使うときの、ずらす画素数、skip＝部品にしない"""
    spec = json.loads((HERE / "parts" / f"{who}.json").read_text())
    art = Image.open(SRC / spec["art"]).convert("RGBA")
    labs = {k: np.asarray(Image.open(SRC / "parts" / f"{who}_{k}.png")) for k in ("over", "body")}
    pics = {"over": np.asarray(art).astype(np.float32), "body": np.asarray(under(art, Image.open(SRC / spec["hidden"]).convert("RGBA"), labs["over"], spec)).astype(np.float32)}
    where = {n: (k, i + 1) for k in ("over", "body") for i, n in enumerate(spec[k])}
    size, make, res = art.size, spec.get("make", {}), {}
    names = [n for n in where if not make.get(n, {}).get("skip")] + [n for n in make if n not in where]
    for n in names:
        q = make.get(n, {})
        of = q.get("of", [n] if n in where else [])
        layer = where[of[0]][0] if of else "over"
        a, lab = pics[layer], labs[layer]
        if "src" in q:                                          # 目を閉じた顔など、別に描いた絵から
            a = np.asarray(Image.open(SRC / q["src"]).convert("RGBA")).astype(np.float32)
            vis = np.zeros(lab.shape, bool)
        else:
            vis = np.isin(lab, [where[o][1] for o in of])
        keep = np.ones(lab.shape, np.float32)
        if "clip" in q:
            keep = _poly(size, q["clip"], .5)
        if "cut" in q:
            keep = keep * (1 - _poly(size, q["cut"], .5))
        whole = nd.gaussian_filter(vis.astype(np.float32), .7)
        if "even" in q:                                         # 部品の番号の絵の、ギザギザのふちを、なめらかにならす
            on = (whole > .5) | np.isin(lab, [where[o][1] for o in q.get("next", [])])
            whole = np.clip((nd.gaussian_filter(on.astype(np.float32), q["even"]) - .5) * q["even"] * 2.5 + .5, 0, 1)
        mask = whole * keep
        if "next" in q:                                         # つづきの部品（その境目は、ならさず、線も引かない）
            close = nd.gaussian_filter(nd.binary_dilation(vis, iterations=5).astype(np.float32), .7)
            other = 1 - nd.gaussian_filter(np.isin(lab, [where[o][1] for o in q["next"]]).astype(np.float32), .7)
            mask *= close * other
        if "poly" in q:
            mask = np.maximum(mask, _poly(size, q["poly"], q.get("feather", .6)))
            whole = np.maximum(whole, mask)
        top = min([where[o][1] for o in of], default=0)
        front = (lab > 0) & (lab < top)
        if layer == "over" and any(spec["over"][o].get("behind") for o in of):      # 体のうしろに隠れている、奥の腕や持ち物
            front |= (lab == 0) & (pics["body"][..., 3] > 200) & (labs["body"] > 0)
        ok, near = (mask > .98) & (a[..., 3] > 250) & ~nd.binary_dilation(front, iterations=3), None
        light = a[..., :3] @ LUMA
        for deep in (8, 4, 0):                                  # のばす色は、部品のまん中の方から取る（ふちの黒い線や、ふちに当たる光を、のばさない）
            fine = nd.binary_erosion(ok, iterations=deep) if deep else ok
            if fine.any():
                fine &= light > np.median(light[fine]) * .55
            if fine.sum() > 60:
                c = a[..., :3][tuple(nd.distance_transform_edt(~fine, return_distances=False, return_indices=True))]
                near = nd.gaussian_filter(c, (3, 3, 0))
                break
        out = np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3:]]) * mask[..., None]
        if "even" in q:                                         # ならして広がった所に、絵が無ければ、ふちの黒でうめる
            out = over(out, np.dstack([np.broadcast_to(INK, a[..., :3].shape), np.full(mask.shape, 255, np.float32)]) * np.maximum(mask - out[..., 3] / 255, 0)[..., None])
        seen = out[..., 3] > 128
        grow = q.get("grow", 6)
        if grow and front.any() and near is not None:           # 手前の部品の下へ、近くの色をのばす。手前の部品のふちの黒い線は、使わない
            d = nd.distance_transform_edt(~(vis & (keep > .5)))
            wide = nd.binary_dilation(front, iterations=2)
            k = nd.gaussian_filter((wide & (d <= grow)).astype(np.float32), .7)
            if "even" in q:                                     # のばした所のふちも、ならす。もとの絵との間に、すき間を残さない
                k = np.clip((nd.gaussian_filter(((k > .5) | (mask > .5)).astype(np.float32), q["even"]) - .5) * q["even"] * 2.5 + .5, 0, 1) * (other if "next" in q else 1)
            k = k * keep
            under_k = np.dstack([np.broadcast_to(near, a[..., :3].shape), np.full(k.shape, 255, np.float32)]) * k[..., None]
            edge = (nd.gaussian_filter(nd.binary_dilation(front, iterations=2).astype(np.float32), .7) * mask)[..., None]
            out = over(out * (1 - edge), under_k)
            whole = np.maximum(whole, k)
            seen &= ~nd.binary_dilation(front, iterations=2)
        for f in q.get("fill", []):
            k = _poly(size, f["poly"]) if "poly" in f else _line(size, f["pts"], f["wide"])
            whole = np.maximum(whole, k)
            if "from" in f:                                     # ずれた所の絵を写す（透けた所は、写さない）
                a2 = nd.shift(a, (-f["from"][1], -f["from"][0], 0), order=1)
                out = over(out, np.dstack([a2[..., :3] * a2[..., 3:] / 255 * f.get("dim", 1), a2[..., 3:]]) * k[..., None])
                continue
            c = hexa(f["color"]) if "color" in f else near
            out = over(out, np.dstack([np.broadcast_to(c, (*k.shape, 3)), np.full(k.shape, 255, np.float32)]) * k[..., None])
        if q.get("round"):                                       # clip の形に丸く閉じる（かくれた所の描き足しも、その形で切る）
            out = out * keep[..., None]
        pen = q.get("pen", spec.get("pen", 5))
        if pen and (grow or q.get("fill")):                     # 隠れていたふちにも、絵と同じ黒い線を引く（手前の部品が動いて見えたときに、切り絵のように見えないように）
            full = out[..., 3] > 128
            k = np.clip(pen + .5 - nd.distance_transform_edt(np.pad(full, 1))[1:-1, 1:-1], 0, 1) * full * (nd.distance_transform_edt(~seen) > 1.5)
            k = nd.gaussian_filter(k, .5) * (out[..., 3] / 255)
            out = over(np.dstack([np.broadcast_to(INK, (*k.shape, 3)), np.full(k.shape, 255, np.float32)]) * k[..., None], out)
        if "rim" in q:                                          # ふちの全部に黒い線を引いて、となりの部品の色が、ふちに残るのを消す（even・next と clip で切った所には、round が無ければ引かない。切る前の形のふちから数える）
            full = (whole * 255 if "next" in q or "even" in q and not q.get("round") else out[..., 3]) > 128
            k = np.clip(q["rim"] + .5 - nd.distance_transform_edt(np.pad(full, 1))[1:-1, 1:-1], 0, 1) * out[..., 3] / 255
            out = over(np.dstack([np.broadcast_to(INK, (*k.shape, 3)), np.full(k.shape, 255, np.float32)]) * k[..., None], out)
        for f in q.get("line", []):
            k = _poly(size, f["poly"], f.get("soft", .6)) if "poly" in f else _line(size, f["pts"], f["wide"])
            if f.get("inside"):
                k = k * out[..., 3] / 255
            out = over(np.dstack([np.broadcast_to(hexa(f["color"]), (*k.shape, 3)), np.full(k.shape, 255, np.float32)]) * k[..., None], out)
        if "tint" in q:                                         # 色を変える [色, 濃さ]。明るさの差は残す
            c, t = hexa(q["tint"][0]), q["tint"][1]
            y = (out[..., :3] @ LUMA)[..., None]
            out[..., :3] = out[..., :3] * (1 - t) + y * c / max(1, float(c @ LUMA)) * t
        out[..., :3] *= q.get("dim", 1)
        ys, xs = np.where(out[..., 3] > 2)
        if not len(xs):
            raise SystemExit(f"{who} の {n}：絵が空っぽ")
        x0, y0, x1, y1 = max(0, xs.min() - 2), max(0, ys.min() - 2), min(size[0], xs.max() + 3), min(size[1], ys.max() + 3)
        one, at, way = np.clip(out[y0:y1, x0:x1], 0, 255), (int(x0), int(y0)), fat(spec, n)
        if way:
            one, at = fatten(one, at, way)
        res[n] = (one, at, tuple(q.get("shift", (0, 0))))
    return spec, art, res
