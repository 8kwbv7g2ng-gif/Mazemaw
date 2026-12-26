"""立ち絵の答え（2026-12-25）に合わせた描き直し。使い方と用意は README.md の「答えに合わせた描き直し」
python3 redraw.py draw <モデルの場所> <作業の場所> [kiri,carlo2] [--seed 3]   下絵から描く。1枚 3〜5分。一部だけの描き直し（parts）も、続けて描く
python3 redraw.py cut <作業の場所> [kiri,carlo2]                              背景を消して、Tools/character-src/redraw/ に書き出す
python3 redraw.py line [--out 見る絵.png]                                     20人を、身長どおりに同じものさしで並べる
中身（指示の文・番号・直し・頭と足の場所）は redraw.json。下絵は Tools/character-src/redraw/under/
2回目の直しの文と、いまの頭と足の場所は again.json（draw には yohan1・zanku2・beast のように書く）。2回目に手で直した人は、cut しても、いまの絵を消さないように、作業の場所へ書き出す"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

import ideas
import puppet

BOOK = json.loads((ideas.HERE / "redraw.json").read_text())
PICS = BOOK["pics"]
AGAIN = json.loads((ideas.HERE / "again.json").read_text())      # 2回目の直し。draw＝新しく描いた絵の文、now＝いまの絵の頭と足の場所
ALL = PICS | AGAIN["draw"]
OUT = ideas.SRC / "redraw"


def under(name, v):
    """下絵。look のある案は、確定した人の絵（絵柄と向きの見本）だけを渡す。face があれば、その人の前の絵から切り出した顔も渡す"""
    def read(k):
        return Image.open(OUT / "under" / f"{k}.webp").convert("RGB")
    return [ideas.look(*v["look"]) if "look" in v else read(name)] + ([read(v["face"])] if "face" in v else [])


def tone(im, gains):
    """描き直した所の、決めた色みだけに倍率（赤・緑・青）をかけて、まわりの服の色にそろえる（orange＝橙や茶、green＝服の緑、dark＝黒い布、skin＝白すぎる肌。書いていない色みと、白・紺・目の色は変えない）"""
    a = np.asarray(im).astype(np.float32)
    r, g, b = (a[..., i] for i in range(3))
    hi = np.maximum(a.max(2), 1)
    s = (g - np.maximum(r, b)) / hi
    warm = (r - b) / hi
    weight = {"orange": ((warm - .35) / .3).clip(0, 1), "green": (s / .12).clip(0, 1) * ((.55 - s) / .1).clip(0, 1),
              "dark": ((115 - hi) / 30).clip(0, 1) * ((34 - hi + a.min(2)) / 10).clip(0, 1),
              "skin": ((warm - .04) / .03).clip(0, 1) * ((.5 - warm) / .1).clip(0, 1) * ((hi - 90) / 40).clip(0, 1)}
    for k, v in gains.items():
        w = weight[k][..., None]
        a = a * (1 - w + w * np.array(v, np.float32))
    return Image.fromarray(a.clip(0, 255).round().astype(np.uint8))


def ground(im, was, to):
    """描き直した所の背景の色 was を、元の絵の背景の色 to に変える（輪郭にまざった分も、まざり方のとおりに変える）"""
    a, was, to = np.asarray(im).astype(np.float32), np.array(was, np.float32), np.array(to, np.float32)
    key = int(np.argmax(was))

    def much(v):
        return v[..., key] - np.delete(v, key, -1).max(-1)
    k = (much(a) / much(was)).clip(0, 1)[..., None]
    return Image.fromarray((a + k * (to - was)).clip(0, 255).round().astype(np.uint8))


def draw(model, work, names, seed):
    import draw as flux                                       # 画像AIの部品は、描くときだけ読む
    jobs = {k: ALL[k] for k in names} | {p["name"]: p for k in names for p in ALL[k].get("parts", [])}
    emb = flux.read(model, {k: v["say"] for k, v in jobs.items()})
    pipe = flux.pipe(model)

    def make(k, s=None):
        v = jobs[k]
        return flux.run(pipe, under(k, v), emb[k], v["w"], v["h"], s or v["seed"]).convert("RGB")
    for k in names:
        im = make(k, seed)
        if not seed:                                          # 番号を変えると絵が変わるので、一部だけの描き直しは、決めた番号のときだけ
            for p in ALL[k].get("parts", []):
                if "box" in p:
                    part = make(p["name"])
                    if "bg" in p:
                        part = ground(part, p["bg"], np.median(np.asarray(im)[:20, :20], (0, 1)))
                    im = ideas.put(im, tone(part, p.get("tone", {})), p["box"], p.get("only"), p.get("soft", 8), p.get("soft", 8) / 2 if "only" in p else 0)
            if k == "tobi":                                   # トビは、手もとと人形を、糸でつないで重ねる
                im = puppet.hang(im, make("tobibar"), make("puppet"), rim)
        im.save(work / f"{k}.png")
        print(k, im.size, flush=True)


def rim(im, skip, wide=6, black=90, green=False, hold=(), haze=(), olive=()):
    """黒い輪郭線の外がわに残った、背景と光のまざった細いふちを消す（輪郭線の無い太い所は残す）。skip の四角（髪など）の中は、背景の色がまざった所だけ消す"""
    a = np.asarray(im).copy()
    al = a[..., 3]
    r, g, b = (a[..., i].astype(int) for i in range(3))
    hi = a[..., :3].max(2)
    out = al < 60
    soft = ~out & (hi >= black)
    far = nd.distance_transform_edt(~out)
    lab, _ = nd.label(soft | out)
    near = soft & np.isin(lab, list(set(np.unique(lab[out])) - {0}))
    y, x = np.mgrid[-wide:wide + 1, -wide:wide + 1]
    thin = near & ~nd.binary_opening(near, x * x + y * y <= wide * wide) & (far <= wide * 1.7)
    for x0, y0, x1, y1 in skip:
        thin[y0:y1, x0:x1] = False
    thin |= near & (far <= 12) & (g > .86 * r) & (g - b > .22 * hi) & (hi < 215)
    if green:                                                 # 緑の背景のときは、少しでも緑にかたよったふちを消す
        thin |= near & (far <= 4) & (g - np.maximum(r, b) >= 4)
    for x0, y0, x1, y1 in hold:                               # 湯気のように、線の無い物は、そのまま残す
        thin[y0:y1, x0:x1] = False
    # 輪郭線の切れ目から中へ入りこんだ所は残す（外に接する長さが、広さのわりに短い）
    lab, n = nd.label(thin, np.ones((3, 3)))
    ids = range(1, n + 1)
    size = nd.sum(thin, lab, ids)
    touch = nd.sum(thin & nd.binary_dilation(out, np.ones((3, 3))), lab, ids)
    thin &= np.isin(lab, [i for i, s, t in zip(ids, size, touch) if t > 1.2 / wide * s])
    if green:
        tint = near & (hi < 190) & ((g >= np.maximum(r, b) - 6) | (g - r >= 4) & (g >= b - 24))
    else:
        tint = near & (b - r >= 10) & ((b >= g - 6) | (g - r >= 10))
    for x0, y0, x1, y1 in haze:                               # 広くにじんだ光に、背景の緑（青）が残っている所
        thin[y0:y1, x0:x1] |= tint[y0:y1, x0:x1]
    mud = (al >= 60) & (far <= 16) & (hi >= 30) & (hi < 150) & (g - b > .25 * hi) & (g >= r - 8)
    for x0, y0, x1, y1 in olive:                              # 線のすぐ外の、こいオリーブ色の点（背景の緑が、黒い線とまざった所）
        thin[y0:y1, x0:x1] |= mud[y0:y1, x0:x1]
    a[..., 3] = np.where(thin, 0, al * (1 - nd.gaussian_filter(thin.astype(np.float32), .7) * .5)).astype(np.uint8)
    lab, n = nd.label(a[..., 3] > 90)
    size = nd.sum(lab > 0, lab, range(n + 1))
    keep = np.isin(lab, [i for i in range(1, n + 1) if size[i] > max(100, .0003 * size[1:].max())])
    a[..., 3] = np.where(nd.binary_dilation(keep, iterations=2) & (keep | (lab == 0)), a[..., 3], 0)
    return Image.fromarray(a)


def glow(im, spots, stars):
    """絵のうしろに、魔法の光を置く。spots＝[x, y, 横の半径, 縦の半径, 色, 強さ]、stars＝十字に光る粒 [x, y, 半径]"""
    y, x = np.mgrid[:im.height, :im.width].astype(np.float32)
    k = np.zeros(x.shape, np.float32)
    c = np.zeros((*x.shape, 3), np.float32)
    for x0, y0, rx, ry, col, power in spots:
        w = power * np.exp(-((x - x0) / rx) ** 2 - ((y - y0) / ry) ** 2)
        k += w
        c += w[..., None] * np.array(col, np.float32)
    c /= np.maximum(k, 1e-6)[..., None]
    a = (1 - np.exp(-k)) * 255
    for x0, y0, r in stars:
        dx, dy = np.abs(x - x0) / r, np.abs(y - y0) / r
        w = ((1.15 - dx ** .5 - dy ** .5).clip(0, 1) ** .6 + .55 * np.exp(-(dx ** 2 + dy ** 2) * 1.6)).clip(0, 1)
        c = c * (1 - w[..., None]) + np.array((250, 232, 255), np.float32) * w[..., None]
        a = np.maximum(a, w * 255)
    back = Image.fromarray(np.dstack([c, a]).clip(0, 255).round().astype(np.uint8), "RGBA")
    back.alpha_composite(im)
    return back


def fire(im, boxes):
    """青い灯火（boxes の四角の中）：ふちに混ざった背景の緑を青に変え、暗い所ほどすかして、うしろに青い光を置く"""
    a = np.asarray(im).astype(np.float32).copy()
    spots = []
    for x0, y0, x1, y1 in boxes:
        p = a[y0:y1, x0:x1]
        r, g, b, al = (p[..., i].copy() for i in range(4))
        hi = p[..., :3].max(2)
        w = ((np.maximum(g, b) - r) / np.maximum(hi, 1) * 2.5 - 1).clip(0, 1) * (hi > 40)     # 青緑の所だけ（骨と黒い線は変えない）
        blue = np.maximum(b, g * 1.18)
        dim = ((200 - hi) / 150).clip(0, 1)
        for i, (old, new) in enumerate(((r, r), (g, np.minimum(g, blue * .86)), (b, blue))):
            p[..., i] = old * (1 - w) + new * (1 + dim * .5) * w
        p[..., 3] = al * (1 - w * dim * .9)
        ys, xs = np.where((w > .5) & (al > 90) & (hi > 150))
        if len(xs):
            wide, tall = int(np.ptp(xs)), int(np.ptp(ys))
            spots.append([x0 + float(xs.mean()), y0 + float(ys.mean()) + tall * .04, wide * .75 + 7, tall * .55 + 7, (36, 132, 255), .75])
    return glow(Image.fromarray(a.clip(0, 255).round().astype(np.uint8)), spots, [])


def finish(raw, fix):
    """背景を消し、redraw.json の fix（書き方は ideas.json と同じ）で直す。足した物は、rim＝ふちのにじみを消す（中身は、残したい髪などの四角。hold は、まったくさわらない四角、haze は、広くにじんだ背景の色も消す四角、olive は、線の外のオリーブ色の点も消す四角）、trim＝輪郭線ぎりぎりまで切る、fire＝青い灯火を光らせる、glow・stars＝魔法の光"""
    im = ideas.clear(raw)
    if "rim" in fix:
        im = rim(ideas.patch(im, {"wipe": fix.get("wipe", [])}, raw), fix["rim"] + fix.get("fire", []), green=int(np.argmax(raw.getpixel((5, 5)))) == 1, hold=fix.get("hold", []), haze=fix.get("haze", []), olive=fix.get("olive", []))
    im = ideas.patch(im, fix, raw)
    if "trim" in fix:                                         # 輪郭線ぎりぎりまで切る所。先に切ると、rim が線の内がわまで消してしまう
        im = ideas.patch(im, {"wipe": fix["trim"]}, raw)
    if "fire" in fix:
        im = fire(im, fix["fire"])
    return glow(im, fix.get("glow", []), fix.get("stars", [])) if "glow" in fix or "stars" in fix else im


def line(out):
    """いまの20人：確定した人と、描き直した絵（3案ある人は、おすすめか、決まった案）"""
    who, row = ideas.BOOK["tall"], []
    for i in sorted(who, key=lambda i: -who[i]["cm"]):
        best = f"{i}{BOOK['best'].get(i)}"
        k = next(((k, a) for a in (AGAIN["now"], PICS) for k in (i, best) if k in a), None)
        if k:
            row.append((i, OUT / f"{k[0]}.webp", k[1][k[0]]))
        else:
            row.append((i, ideas.SRC / ideas.BOOK["now"][i]["src"], ideas.BOOK["now"][i]))
    ideas.shelf(row, out)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("do", choices=["draw", "cut", "line"])
    p.add_argument("rest", nargs="*")
    p.add_argument("--seed", type=int)
    p.add_argument("--out", default="redraw-line.png")
    o = p.parse_args()
    if o.do == "line":
        return line(o.out)
    path = o.rest[:2 if o.do == "draw" else 1]
    names = o.rest[len(path)].split(",") if len(o.rest) > len(path) else list(PICS)
    work = Path(path[-1])
    work.mkdir(parents=True, exist_ok=True)
    if o.do == "draw":
        return draw(path[0], work, names, o.seed)
    for k in names:
        to = work if k in AGAIN["now"] or k in AGAIN["draw"] else OUT
        finish(Image.open(work / f"{k}.png"), ALL[k].get("fix", {})).save(to / f"{k}.webp", quality=90, method=6)
        print(k, flush=True)


if __name__ == "__main__":
    main()
