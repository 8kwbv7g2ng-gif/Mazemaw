"""残り15人の立ち絵の案（1人3つ）を描いて、身長どおりの大きさにそろえる。使い方と用意は README.md の「立ち絵の案と、20人の身長」
python3 ideas.py draw <モデルの場所> <作業の場所> [kiri1,kiri2] [--seed 3]   描く。1枚 2〜3分（CPU 4つ・メモリ15GB のとき）
python3 ideas.py cut <作業の場所> [kiri1,kiri2]                              背景と地面のかげを消して、Tools/character-src/ideas/ に書き出す
python3 ideas.py line [kiri1,zakuro2] [--out 見る絵.png]                     身長どおりに、同じものさしで並べる。名前を書かなければ、20人（15人はおすすめの案）
中身（身長・指示の文・番号・頭と足の場所）は ideas.json"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path[:0] = [str(HERE), str(HERE.parent / "muse/stand15/src")]
import cut  # noqa: E402

BOOK = json.loads((HERE / "ideas.json").read_text())
SRC = HERE.parent / "character-src"
OUT = SRC / "ideas"
PER_CM = 5                                                    # 並べるときの、1cm の画素数


def look(name, bg):
    """絵柄と向きの見本（確定の5人のうち1人）を、描くときと同じ1色の背景に置く"""
    im = Image.open(SRC / BOOK["now"][name]["src"]).convert("RGBA")
    im = im.crop(im.getbbox())
    tall = 768 - 48
    im = im.resize((round(im.width * tall / im.height), tall), Image.LANCZOS)
    c = Image.new("RGB", (max(((im.width + 48) // 16 + 1) * 16, 384), 768), tuple(BOOK["bg"][bg]["ref"]))
    c.paste(im, ((c.width - im.width) // 2, 24), im)
    return c


def put(im, new, box, only=None, soft=10, blur=0):
    """一部だけを描き直した絵 new を、im の box に戻す。まわりはなめらかにつなぐ（絵のはしに接する辺は、そのまま）。only は、戻す所の多角形（new の画素）、blur は、その多角形のふちのぼかし"""
    le, to, ri, bo = box
    w, h = ri - le, bo - to
    k = Image.new("L", new.size, 0 if only else 255)
    if only:
        ImageDraw.Draw(k).polygon([tuple(q) for q in only], fill=255)
    far = [np.full(n, 1e3) for n in (w, w, h, h)]
    x, y = np.arange(w) + .5, np.arange(h) + .5
    x = np.minimum(x if le > 0 else far[0], w - x if ri < im.width else far[1])
    y = np.minimum(y if to > 0 else far[2], h - y if bo < im.height else far[3])
    m = (np.minimum(x[None], y[:, None]) / soft).clip(0, 1) * (np.asarray(k.resize((w, h), Image.BOX).filter(ImageFilter.GaussianBlur(blur))) / 255)
    im = im.copy()
    im.paste(new.convert("RGB").resize((w, h), Image.LANCZOS), (le, to), Image.fromarray((m * 255).round().astype(np.uint8)))
    return im


def draw(model, work, names, seed):
    import draw as flux                                       # 画像AIの部品は、描くときだけ読む
    text = {k: BOOK["frame"].replace("{who}", BOOK["ideas"][k]["who"]).replace("{bg}", BOOK["bg"][BOOK["ideas"][k]["bg"]]["say"]) for k in names}

    def says(steps):                                          # 一部だけの描き直し（redo）の文も、先にまとめて読む
        for s in steps:
            text[s["say"]] = s["say"]
            says(s.get("redo", []))
    for k in names:
        says(BOOK["ideas"][k].get("redo", []))
    emb = flux.read(model, text)
    pipe = flux.pipe(model)

    def redo(im, steps):
        for s in steps:
            part = im.crop(s["box"]).resize((s["w"], s["h"]), Image.LANCZOS)
            new = redo(flux.run(pipe, [part], emb[s["say"]], s["w"], s["h"], s["seed"]), s.get("redo", []))
            le, to, ri, bo = s["box"]
            for x, y, only in s.get("put", [(0, 0, None)]):   # 1回の描き直しを、場所をずらして何か所かに戻せる
                im = put(im, new, (le + x, to + y, ri + x, bo + y), only)
        return im
    for k in names:
        v = BOOK["ideas"][k]
        im = flux.run(pipe, [look(v["ref"], v["bg"])], emb[k], v["w"], 1152, seed or v["seed"])
        if not seed:                                          # 番号を変えると絵が変わるので、一部だけの描き直しは、決めた番号のときだけ
            im = redo(im.convert("RGB"), v.get("redo", []))
        im.save(work / f"{k}.png")
        print(k, im.size, flush=True)


def clear(im):
    """背景（緑か青）と、地面のかげを消す"""
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    bg = cut.ground(a)
    c = int(np.argmax(bg))
    hi = np.delete(a, c, 2).max(2)
    # 背景の色を暗くした所（地面のかげ・むら）も背景。黒い線は暗すぎるので入らない
    s = (a @ bg) / (bg @ bg)
    d = np.linalg.norm(a - s[..., None] * bg, axis=2)
    pure = (a[..., c] - hi) / np.maximum(a[..., c], 1) / ((bg[c] - np.delete(bg, c).max()) / bg[c])
    like = ((np.linalg.norm(a - bg, axis=2) < 36) | (d < 26) & (s > .1) & (s < 1.3) & (pure > np.where(s > .3, 0, .55))) & (pure > .45)
    lab, n = nd.label(like)
    size = nd.sum(lab > 0, lab, range(n + 1))
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    # 布の穴などの小さなすき間も、はっきり背景の色なら抜く。青い背景では、こい青の服を穴と間違えないように、明るい青が3割以上ある所だけ
    clean = nd.mean(np.linalg.norm(a - bg, axis=2) < 60, lab, range(n + 1)) if c == 2 else np.ones(n + 1)
    back = np.isin(lab, [i for i in range(1, n + 1) if i in edge or size[i] > 60 and clean[i] > .3]) | nd.binary_opening((np.linalg.norm(a - bg, axis=2) < 70) & (pure > .7))
    if c == 1:                                                # 灯りのまわりの光（背景の緑と黄がまざった色）も、背景につながっていれば消す
        glow = (a[..., 1] > 70) & (a[..., 1] - hi > 4) & (a[..., 1] - a[..., 2] > .3 * a[..., 1]) & ~back
        lab, _ = nd.label(glow | back)
        back |= nd.binary_opening(glow & np.isin(lab, list(set(np.unique(lab[back])) - {0})), iterations=2)
    back = nd.binary_closing(np.pad(back, 3, mode="edge"), iterations=1)[3:-3, 3:-3]
    # 地面に斜線で描かれたかげは、こい緑（青）の線の間の黒い線も消す。太い体の部分につながる所は残す
    foot = np.zeros(back.shape, bool)
    foot[int(np.where(~back)[0].max() - .09 * len(back)):] = True
    zone = foot & nd.binary_closing(foot & like & (s < .75), np.ones((3, 3), bool), iterations=5) & ~back
    lab, n = nd.label(nd.binary_opening(~back & ~zone, iterations=4))
    size = nd.sum(lab > 0, lab, range(n + 1))
    body = np.isin(lab, [i for i in range(1, n + 1) if size[i] > .02 * size.max()])
    gone = zone & (~nd.binary_dilation(body, iterations=4) | like)              # 靴のすぐそばでも、緑（青）の所は消す
    left = ~back & ~gone
    r = cut.key(im, back | gone | zone & left & ~nd.binary_opening(left, iterations=2))   # あとに残る短い線も消す
    # 離れた小さなごみを捨てる
    lab, n = nd.label(r[..., 3] > 90)
    size = nd.sum(lab > 0, lab, range(n + 1))
    keep = np.isin(lab, [i for i in range(1, n + 1) if size[i] > max(150, .0008 * size[1:].max())])
    r[..., 3] = np.where(nd.binary_dilation(keep, iterations=2), r[..., 3], 0)
    # ふちに残った背景の色を下げる
    near = nd.binary_dilation(r[..., 3] < 128, iterations=6)
    hi = np.delete(r[..., :3], c, 2).max(2).astype(int)
    r[..., c] = np.where(near, np.minimum(r[..., c], np.minimum(hi + 8, 255)), r[..., c])
    # 体の中に残った背景の色を抜く（緑の背景で描く人の服に、緑は使っていない）
    hi = np.delete(r[..., :3], c, 2).max(2).astype(int)
    start, wide = (25, 50) if c == 1 else (120, 60)
    r[..., 3] = (r[..., 3] * (1 - (r[..., c].astype(int) - hi - start) / wide).clip(0, 1)).astype(np.uint8)
    if c == 1:
        r[..., c] = np.minimum(r[..., c], np.minimum(hi + 12, 255))
    return Image.fromarray(r)


def patch(im, fix, raw):
    """背景と一緒に消えた物を戻し（keep）、描き足された物を消し（wipe）、白く抜けた所に色を付け（tint）、かくれていた所を1色で塗り（fill）、切れた輪郭線をつなぎ（line）、頭の大きさを直す（head）。場所は、描いた絵 raw の画素で書く"""
    big, (w, h) = 4, im.size                                  # 4倍の大きさで描いて縮め、ふちをなめらかにする

    def stencil(on, off, paint, thin=1):
        m = Image.new("L", (w * big, h * big), off)
        paint(ImageDraw.Draw(m), on)
        return m.filter(ImageFilter.MinFilter(thin)).resize((w, h), Image.BOX)

    def at(points):
        return [(x * big, y * big) for x, y in points]

    if fix.get("keep"):                                       # 背景と同じ色の物（青い背景の、青い縄など）。ふちに背景の色が出ないように、少し細くする
        m = np.asarray(stencil(255, 0, lambda d, v: [d.polygon(at(p), fill=v) for p in fix["keep"]], 5))
        a = np.asarray(im).copy()
        a[..., :3][m > 0] = np.asarray(raw.convert("RGB"))[m > 0]
        a[..., 3] = np.maximum(a[..., 3], m)
        im = Image.fromarray(a)
    if fix.get("wipe"):
        m = stencil(0, 255, lambda d, v: [d.polygon(at(p), fill=v) for p in fix["wipe"]])
        a = np.asarray(im).copy()
        a[..., 3] = np.minimum(a[..., 3], np.asarray(m))
        im = Image.fromarray(a)
    for p, color in fix.get("tint", []):                      # 明るさはそのまま。もともと色のある所は変えない
        a = np.asarray(im).astype(np.float32)
        hi = a[..., :3].max(2)
        k = np.asarray(stencil(255, 0, lambda d, v: d.polygon(at(p), fill=v))) / 255 * np.clip(1 - (hi - a[..., :3].min(2)) / np.maximum(hi, 1) / .6, 0, 1)
        a[..., :3] = a[..., :3] * (1 - k[..., None]) + hi[..., None] / 255 * np.array(color, np.float32) * k[..., None]
        im = Image.fromarray(a.round().clip(0, 255).astype(np.uint8))
    for p, color in fix.get("fill", []):
        im.alpha_composite(Image.merge("RGBA", [Image.new("L", im.size, c) for c in color] + [stencil(255, 0, lambda d, v: d.polygon(at(p), fill=v))]))
    for p, wide in fix.get("line", []):
        def pen(d, v):
            q, r = at(p), wide * big / 2
            d.line(q, fill=v, width=round(r * 2), joint="curve")
            for x, y in (q[0], q[-1]):
                d.ellipse([x - r, y - r, x + r, y + r], fill=v)
        im.alpha_composite(Image.merge("RGBA", [Image.new("L", im.size, c) for c in (12, 10, 12)] + [stencil(255, 0, pen)]))
    if fix.get("head"):                                       # 首のつけ根（x, y）を動かさずに、頭（横 rx・縦 ry のだ円）だけを s 倍にする。まわりはなめらかにつなぐ
        x, y, rx, ry, s = fix["head"]
        a = np.asarray(im).astype(np.float32)
        a[..., :3] *= a[..., 3:] / 255
        Y, X = np.mgrid[:h, :w].astype(np.float32)
        k = np.clip((1.4 - np.hypot((X - x) / rx, (Y - (y - ry)) / ry)) / .4, 0, 1)
        k = k * k * (3 - 2 * k) * (1 / s - 1)
        b = np.dstack([nd.map_coordinates(a[..., i], [Y + (Y - y) * k, X + (X - x) * k], order=1) for i in range(4)])
        b[..., :3] /= np.maximum(b[..., 3:], 1) / 255
        im = Image.fromarray(b.clip(0, 255).astype(np.uint8))
    return im


def tall(im, crown, sole, cm, post=1):
    """頭のてっぺんから足の裏までが、身長（に、立ち方で低くなった割合をかけた長さ）になる大きさへ縮める"""
    return cut.small(im, PER_CM * cm * post / (sole - crown))


def line(names, out):
    """同じものさしで並べる"""
    who, now = BOOK["tall"], BOOK["now"]
    names = names or [i if i in BOOK["fixed"] else f"{i}{BOOK['best'].get(i, 1)}" for i in sorted(who, key=lambda i: -who[i]["cm"])]
    shelf([(k, SRC / now[k]["src"], now[k]) if k in who else (k[:-1], OUT / f"{k}.webp", BOOK["ideas"][k]) for k in names], out)


def shelf(row, out):
    """（人, 絵の場所, 頭と足の場所）を、身長どおりの大きさで並べる。床から50cmごとに線を引く"""
    who, pics = BOOK["tall"], []
    for i, path, v in row:
        im = Image.open(path).convert("RGBA")
        s = tall(im, v["crown"], v["sole"], who[i]["cm"], v.get("post", 1))
        pics.append((s, round(v["sole"] * s.height / im.height), f"{i} {who[i]['cm']}"))
    up, down = max(f for _, f, _ in pics) + 30, max(s.height - f for s, f, _ in pics) + 30
    boxes = [s.getbbox() for s, _, _ in pics]
    page = Image.new("RGB", (sum(b[2] - b[0] + 24 for b in boxes), up + down), (98, 104, 112))
    d = ImageDraw.Draw(page)
    for cm in range(0, up // PER_CM, 50):
        d.line([(0, up - cm * PER_CM), (page.width, up - cm * PER_CM)], fill=(170, 170, 120))
        d.text((4, up - cm * PER_CM - 12), f"{cm}cm", fill=(255, 255, 160))
    x = 12
    for (s, f, t), b in zip(pics, boxes):
        page.paste(s, (x - b[0], up - f), s)
        d.text((x, up + down - 14), t, fill=(255, 255, 255))
        x += b[2] - b[0] + 24
    page.save(out)
    print(out, page.size)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("do", choices=["draw", "cut", "line"])
    p.add_argument("rest", nargs="*")
    p.add_argument("--seed", type=int)
    p.add_argument("--out", default="ideas-line.png")
    o = p.parse_args()
    if o.do == "line":
        return line(o.rest[0].split(",") if o.rest else None, o.out)
    path = o.rest[:2 if o.do == "draw" else 1]
    names = o.rest[len(path)].split(",") if len(o.rest) > len(path) else list(BOOK["ideas"])
    work = Path(path[-1])
    work.mkdir(parents=True, exist_ok=True)
    if o.do == "draw":
        return draw(path[0], work, names, o.seed)
    OUT.mkdir(parents=True, exist_ok=True)
    for k in names:
        raw = Image.open(work / f"{k}.png")
        patch(clear(raw), BOOK["ideas"][k].get("fix", {}), raw).save(OUT / f"{k}.webp", quality=90, method=6)
        print(k, flush=True)


if __name__ == "__main__":
    main()
