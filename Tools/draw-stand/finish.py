"""描いた絵の背景を消し、大きさ・床・色をいまの5人にそろえる
python3 finish.py <描いた絵の場所> [id,id]
入力：<id>.png（1回目の絵）と、あれば <id>_rich.png（描きこみを足した絵）。無ければ、足すためのもとになる <id>_base.png を同じ場所に作る
出力：Tools/character-src/stand15/<id>.webp（描いた大きさのまま、背景なし。向きを変える前）、stand/<id>.webp（向きをユノにそろえた、ゲーム用。高さ760・床 y=714）、stand.json、compare.webp"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "muse/stand15/src"))
sys.dont_write_bytecode = True
import cut  # noqa: E402
import turn  # noqa: E402

GUIDE = HERE.parent / "muse/stand15"
WHO = json.loads((HERE / "who.json").read_text())["who"]
PLACE = cut.PLACE
PAD, TALL, MOST = 60, 1184, 1_400_000


def per_meter(i, width):
    """描いた絵の、1メートルの画素数。draw.py の doll() と同じ計算（見本と同じ大きさ・位置で描かせているため）"""
    sheet = next(s for s, p in PLACE.items() if i in p["box"])
    l, t, r, b = PLACE[sheet]["box"][i]
    w, h, H = r - l, b - t + 30, TALL
    k = (H - 2 * PAD) / h
    W = max(round((w * k + 2 * PAD) / 16) * 16, 640)
    if W * H > MOST:
        q = (MOST / (W * H)) ** .5
        W, H = round(W * q / 16) * 16, round(H * q / 16) * 16
        k = min((H - 2 * PAD) / h, (W - 2 * PAD) / w)
    return k * PLACE[sheet]["perMeter"] * width / W


def clean(rgba, c, thin=1):
    """体・持ち物のかたまりだけを残す（地面のかげの残りや、点のごみを捨てる）"""
    lab, n = nd.label(nd.binary_dilation(rgba[..., 3] > 90, iterations=1))
    size = nd.sum(rgba[..., 3] > 90, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > .004 * size.max()])
    rgba[..., 3] = np.where(nd.binary_dilation(keep, iterations=1), rgba[..., 3], 0)
    # 外がわの線を1画素けずる（線を細くし、ふちに残った背景のまざりも取る）
    rgba[..., 3] = (((nd.gaussian_filter(rgba[..., 3] / 255., thin) - .6) / .35).clip(0, 1) * 255).astype(np.uint8)
    return calm(rgba, c)


def calm(rgba, c):
    """髪の先などのふちに残った、背景の色（緑か青）のにじみを下げる"""
    near = nd.binary_dilation(rgba[..., 3] < 128, iterations=9)
    hi = np.delete(rgba[..., :3], c, 2).max(2)
    rgba[..., c] = np.where(near, np.minimum(rgba[..., c], hi.astype(int) + (4 if c == 1 else 40)), rgba[..., c])
    return rgba


def soft(a, m, s):
    """絵の中だけでぼかす（背景の色をまぜない）"""
    k = nd.gaussian_filter(m, s)[..., None]
    return np.dstack([nd.gaussian_filter(a[..., c] * m, s) for c in range(a.shape[2])]) / np.maximum(k, 1e-3)


def enrich(base, im, w):
    """描きこみを足した絵（im）を使う。形は変わらないので、切り抜きは1回目の絵の物を使い、細くなった所だけけずる。色はうすくなりやすいので、1回目の絵の色へもどす"""
    r = np.asarray(im).astype(np.float32)
    al = base[..., 3]
    out = r[al == 0]
    bg = np.median(out, 0)
    far, c = np.linalg.norm(r - bg, axis=2), int(np.argmax(bg))
    tint = (r[..., c] > np.delete(r, c, 2).max(2) + 8) if w.get("eat", 4) > 4 else False    # 背景と同じ系統の色の筋（服に同じ色が無い人だけ）
    # 1回目の形より細くなった所：外から eat 画素までの、背景の色につながった所を、外とみなす
    deep = nd.distance_transform_edt(al > 100)
    lab, _ = nd.label((deep == 0) | (deep <= w.get("eat", 4)) & ((far < 42) | tint))
    outer = np.isin(lab, np.unique(lab[deep == 0]))
    outer = ~nd.binary_opening(~outer, iterations=1)
    cutout = calm(cut.key(im, outer), c)
    # 服の色が背景に近い所が、すけないようにする（外から2画素より内がわは、いつも不透明）
    al = cutout[..., 3] = np.where(nd.distance_transform_edt(~outer) > 1.5, 255, cutout[..., 3])
    a, b = (np.asarray(Image.fromarray(x[..., :3]).convert("YCbCr")).astype(np.float32) for x in (cutout, base))
    m = ((al > 200) & (base[..., 3] > 200)).astype(np.float32)
    a += (soft(b, m, 5) - soft(a, m, 5)) * np.array([w.get("tone", .4), w.get("back", .8), w.get("back", .8)], np.float32)
    return np.dstack([np.asarray(Image.fromarray(a.clip(0, 255).astype(np.uint8), "YCbCr").convert("RGB")), al])


def glass(rgba, box, c):
    """眼鏡のレンズに透けて見えた背景の色を、うすいガラスの色（半分すける）にする。box は [左, 上, 右, 下]"""
    l, t, r, b = box
    p = rgba[t:b, l:r].astype(np.float32)
    m = ((p[..., c] - np.delete(p[..., :3], c, 2).max(2) - 12) / 20).clip(0, 1)[..., None]
    p[..., :3] = p[..., :3] * (1 - m) + np.array([206, 210, 208]) * m
    p[..., 3] = np.minimum(p[..., 3], 255 - 150 * m[..., 0])
    rgba[t:b, l:r] = p.astype(np.uint8)
    return rgba


def trim(rgba):
    ys, xs = np.where(rgba[..., 3] > 40)
    return Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1])


def grade(rgba, sat=1.2, dark=1.06, violet=None):
    """色のこさと暗さを、いまの5人に寄せる。violet＝(どれだけ寄せるか, 明るさの上限, 赤みの上限, 上から何割は染めないか)：赤みがかった紫を、設定の紫へ寄せる"""
    a = rgba[..., :3].astype(np.float32) / 255
    if violet:
        hsv = np.asarray(Image.fromarray(rgba[..., :3]).convert("HSV")).astype(np.float32)
        h, v = hsv[..., 0] * 360 / 255, hsv[..., 2]
        # 銀色の髪（青みの紫）と、はだ（黄みの赤）は、外す
        m = nd.gaussian_filter((((h > 284) | (h < violet[2])) & (v < violet[1])).astype(np.float32), 1)[..., None] * violet[0]
        m[:int(len(m) * violet[3])] = 0
        y = a.mean(2, keepdims=True)
        a = a * (1 - m) + np.clip(y * np.array([1.02, .78, 1.42]), 0, 1) * m
    a = np.clip(a, 0, 1) ** dark
    y = (a @ np.array([.299, .587, .114], np.float32))[..., None]
    a = y + (a - y) * sat
    return np.dstack([(a.clip(0, 1) * 255).astype(np.uint8), rgba[..., 3]])


def touch(im, ops, bg):
    """余分に描かれた物（棒・足・指など）を消す。ops は [点の並び, 色（無ければ背景の色）, 線の太さ（無ければ面をぬる）]"""
    for pts, color, width in ops:
        big = Image.new("L", (im.width * 4, im.height * 4))
        q = [(x * 4, y * 4) for x, y in pts]
        if width:
            ImageDraw.Draw(big).line(q, fill=255, width=round(width * 4))
        else:
            ImageDraw.Draw(big).polygon(q, fill=255)
        im.paste(tuple(color or bg), (0, 0), big.resize(im.size, Image.LANCZOS))
    return im


def put(i, big, k=None):
    """描いた大きさの絵の向きをそろえ、ゲーム用の大きさ（高さ760・床 y=714）にして書き出す。k＝縮める割合（書かなければ、前に書き出したときと同じ）"""
    info = cut.OUT / "stand.json"
    d = json.loads(info.read_text()) if info.exists() else {}
    k = k or d[i]["scale"]
    s = cut.small(turn.turn(i, big), k)
    c = Image.new("RGBA", (s.width + 24, cut.H))
    c.paste(s, (12, cut.FLOOR - s.height))
    (cut.OUT / "stand").mkdir(parents=True, exist_ok=True)
    c.save(cut.OUT / "stand" / f"{i}.webp", quality=90, method=6)
    d[i] = {"w": c.width, "h": cut.H, "foot": round(cut.feet(s) + 12), "scale": round(k, 5)}
    info.write_text(json.dumps({n: d[n] for n in WHO if n in d}, indent=1) + "\n")
    print(i, big.size, "→", c.size, d[i])


def main(src, ids):
    for i in ids:
        w, im = WHO[i], Image.open(Path(src) / f"{i}.png").convert("RGB")
        bg = tuple(int(v) for v in np.median(np.asarray(im)[:8].reshape(-1, 3), 0))
        g = int(np.argmax(bg))
        cutout = cut.key(touch(im, w.get("fix", []), bg))
        if "holes" in w:                                     # 靴ひもの輪のような小さなすき間も抜く（服に背景と同じ色が無い人だけ）
            deep = cutout[..., g] > np.delete(cutout[..., :3], g, 2).max(2).astype(int) + w["holes"]
            if "glass" in w:                                 # レンズは、下の glass で別に扱う
                l, t, r, b = w["glass"]
                deep[t:b, l:r] = False
            cutout[..., 3] = np.where(nd.binary_dilation(deep, iterations=1), 0, cutout[..., 3])
        base = grade(clean(cutout, g, w.get("thin", 1)), w.get("sat", 1.2), w.get("dark", 1.06), w.get("violet"))
        rich = Path(src) / f"{i}_rich.png"
        if rich.exists():
            rich = Image.open(rich).convert("RGB")
            base = enrich(np.asarray(cut.small(Image.fromarray(base), 1, rich.size)), rich, w)
        else:
            flat = Image.new("RGB", im.size, (0, 200, 0) if g == 1 else (0, 60, 230))
            flat.paste(Image.fromarray(base), (0, 0), Image.fromarray(base[..., 3]))
            up = min((MOST / (flat.width * flat.height)) ** .5, TALL / flat.height)
            if up > 1.1:                                     # 1回目が小さい絵は、大きくしてから描きこませる
                flat = flat.resize((round(flat.width * up / 16) * 16, round(flat.height * up / 16) * 16), Image.LANCZOS)
            flat.save(Path(src) / f"{i}_base.png")
        big = trim(glass(base, w["glass"], g) if "glass" in w else base)
        k = cut.PER_METER / per_meter(i, base.shape[1])
        k = min(k, (cut.FLOOR - 8) / big.height)             # 背の高い人は、枠に入る大きさまで縮める
        cut.OUT.mkdir(parents=True, exist_ok=True)
        big.save(cut.OUT / f"{i}.webp", quality=93, method=6)
        put(i, turn.source(i), k)                            # 書き出した絵を読み直すのは、turn.py だけを動かしたときと同じ絵になるように


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 else [i for i in WHO if (Path(sys.argv[1]) / f"{i}.png").exists()])
    cut.compare()
