"""すでにある絵を、形・位置・大きさ・色を変えずに、15人の立ち絵と同じ絵柄（太めの黒い輪郭線・細い斜線・なめらかな塗り）に塗り直す。
立ち絵にも、動きのもとになる絵（1枚に何人も並んだ物・部品の絵）にも使える
python3 repaint.py <モデルの場所> <作業の場所> [仕事,仕事] [--again]   塗り直して、仕上げまで行う。1枚 2〜5分（CPU 4つ・メモリ15GB のとき）
python3 repaint.py - <作業の場所> [仕事,仕事]                          仕上げだけ（塗り直した絵が、作業の場所に残っているとき）
仕事の中身は repaint.json。元の絵は変えずに、塗り直した絵を別の名前で書き出す"""
import argparse
import json
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter
from scipy import ndimage as nd

import finish
import turn
from finish import cut

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SET = json.loads((HERE / "repaint.json").read_text())
MOST, TALL, PAD = 930_000, 1184, 40                          # 塗り直す1枚の、画素の上限・高さの上限・まわりの空き
LUMA = np.array([.299, .587, .114], np.float32)
FLAT = {"green": (0, 200, 0), "blue": (0, 60, 230)}


def load(job):
    """元の絵を読み、背景を消す"""
    im = Image.open(ROOT / job["src"])
    a = np.asarray(im.convert("RGBA"))
    a = a.copy() if a[..., 3].min() < 10 else cut.key(im)
    for p in job.get("erase", []):                           # 元の絵の抜き残しを消す（元の絵の画素で、囲む点を並べる）
        m = Image.new("L", im.size)
        ImageDraw.Draw(m).polygon([tuple(q) for q in p], fill=255)
        a[np.asarray(m) > 0, 3] = 0
    return spill(a, 1 if SET["who"][job["who"]]["bg"] == "green" else 2)


def spill(a, c, room=12):
    """髪のすき間などに残った、背景の色（緑か青）を消す。背景には、その人の服や目に無い色を選んであるので、絵の全体にかけてよい"""
    a[..., c] = np.minimum(a[..., c], np.minimum(np.delete(a[..., :3], c, 2).max(2).astype(int) + room, 255))
    return a


def pieces(rgba, gap):
    """1枚の中の人（や部品）を分ける。gap 画素より近い物は、同じ人の物とみなす。返すのは、左上からの範囲"""
    on = rgba[..., 3] > 90
    lab, n = nd.label(nd.binary_dilation(on, iterations=gap))
    size = nd.sum(on, lab, range(1, n + 1))
    keep = [i for i, s in enumerate(size) if s > .01 * size.max()]
    box = nd.find_objects(lab)
    res = []
    for i in keep:
        m = on & (lab == i + 1)
        ys, xs = np.where(m[box[i]])
        res.append((i + 1, box[i][1].start + xs.min(), box[i][0].start + ys.min(), box[i][1].start + xs.max() + 1, box[i][0].start + ys.max() + 1))
    return lab, sorted(res, key=lambda b: (b[2] // 200, b[1]))


def base(rgba, lab, group, bg):
    """1枚ぶん（1人か、横に並べた何人か）を、塗り直しに向く大きさの、1色の背景の絵にする。
    返すのは、背景の無い絵・背景のある絵・1人ずつの（元の絵の範囲, この絵の中の範囲）"""
    ones = []
    for k, l, t, r, b in group:
        one = rgba[t:b, l:r].copy()
        one[..., 3] = np.where(nd.binary_dilation(lab[t:b, l:r] == k, iterations=2), one[..., 3], 0)
        ones.append(one)
    wide, high = sum(o.shape[1] for o in ones), max(o.shape[0] for o in ones)
    z = min((TALL - 2 * PAD) / high, 2.4)
    while (wide * z + (len(ones) + 1) * PAD) * (high * z + 2 * PAD) > MOST:
        z *= .99
    ones = [cut.small(Image.fromarray(o), z) for o in ones]
    need = sum(o.width for o in ones) + (len(ones) + 1) * PAD, max(o.height for o in ones) + 2 * PAD
    W, H = (max(int(np.ceil(v / 16)) * 16, 320) for v in need)
    clear, flat = Image.new("RGBA", (W, H)), Image.new("RGB", (W, H), FLAT[bg])
    x, put = (W - need[0]) // 2 + PAD, []
    for o, g in zip(ones, group):
        y = (H + need[1]) // 2 - PAD - o.height              # 足の裏の高さをそろえる
        clear.paste(o, (x, y))
        flat.paste(o, (x, y), o)
        put.append((g[1:], (x, y, x + o.width, y + o.height)))
        x += o.width + PAD
    return np.asarray(clear), flat, put


def back(art, src, box, m=8):
    """塗り直した絵の box の範囲を、元の絵の src の範囲の大きさにもどす（1画素より細かく合わせる）。まわりに m 画素の余裕を付ける。返すのは、絵と、置く場所"""
    w, h = src[2] - src[0], src[3] - src[1]
    zx, zy = (box[2] - box[0]) / w, (box[3] - box[1]) / h
    a = np.pad(art.astype(np.float32), ((m * 4, m * 4), (m * 4, m * 4), (0, 0)))      # 端の人にも、余裕を付けられるように
    a[..., :3] *= a[..., 3:] / 255
    f = [v + m * 4 for v in (box[0] - m * zx, box[1] - m * zy, box[2] + m * zx, box[3] + m * zy)]
    a = np.dstack([np.asarray(Image.fromarray(a[..., c]).resize((w + 2 * m, h + 2 * m), Image.LANCZOS, box=f)) for c in range(4)])
    al = a[..., 3].clip(0, 255)
    rgb = np.where(al[..., None] > 1, a[..., :3] * 255 / np.maximum(al, 1)[..., None], 0)
    return Image.fromarray(np.dstack([rgb, al]).clip(0, 255).round().astype(np.uint8)), (src[0] - m, src[1] - m)


def edge(al, r, grow=12, into=3, glow=7, ink=.42):
    """すけ具合を求める。al＝元の絵の形、r＝塗り直した絵。塗り直すと、ふちに太い黒い線が、その外に薄い光が付く。
    背景 → 光 → 黒い線 と進んで、黒い線に当たる所を外の端とする。線の無い所は、元の形のふちまで。
    元の形から grow 画素より外は、描き足された余分な物とみなして捨てる"""
    solid = al > 100
    deep, away = nd.distance_transform_edt(solid), nd.distance_transform_edt(~solid)
    bg = np.median(r[away > 24], 0)
    y = r @ LUMA
    dark = y < ink * float(bg @ LUMA)
    s = (r @ bg) / (bg @ bg)
    vivid = (r.max(2) - r.min(2)) / np.maximum(r.max(2), 1) > .55 * (bg.max() - bg.min()) / bg.max()
    shade = (np.linalg.norm(r - s[..., None] * bg, axis=2) < 16) & (s > .16) & (s < 1.25) & ((s > .45) | vivid)      # 地面のかげも、背景とみなす
    like = ((np.linalg.norm(r - bg, axis=2) < 34) | shade) & (deep <= into)
    lab, n = nd.label(like | (away > grow))
    size, inside = nd.sum(like, lab, range(n + 1)), nd.minimum(deep, lab, range(n + 1)) > 0
    outer = np.unique(lab[away > grow])
    back = np.isin(lab, outer[outer > 0]) | np.isin(lab, [i for i in range(1, n + 1) if size[i] > 40 and not inside[i]])      # 外がわと、腕と体のすき間
    lit = nd.binary_dilation(back, iterations=glow, mask=(~dark) & (deep <= into) | back)
    eat = lit & (deep > 0) & (nd.distance_transform_edt(~dark) <= glow)
    # 輪郭線が続いている所だけを、線までけずる（髪の先のように線がとぎれる所をけずると、ギザギザになる）
    ring = ((deep > 0) & (deep < 1.5)).astype(np.float32)
    eat &= nd.uniform_filter(eat * ring, 21) > .6 * nd.uniform_filter(ring, 21)
    out = back | lit & (deep == 0) | eat
    # 黒い線のふち：明るいほど、すけている
    top = nd.maximum_filter(np.where(out, y, 0), 5)
    thin = np.clip((top - y) / np.maximum(top * .86, 1), 0, 1)
    a = np.where(out, 0, 1).astype(np.float32)
    a = np.where(nd.binary_dilation(out) & ~out & (top > 0), np.maximum(thin, .25), a)
    a = np.where(out & nd.binary_dilation(~out), thin * .9, a) * np.clip(grow + .5 - away, 0, 1)
    # 体から離れた、小さなごみは捨てる
    lab, n = nd.label(a > .35)
    size, hit = nd.sum(a > .35, lab, range(n + 1)), nd.maximum(al, lab, range(n + 1))
    body = np.isin(lab, [i for i in range(1, n + 1) if size[i] > 30 and hit[i] > 100])
    return np.where(body | nd.binary_dilation(body), a, 0), int(np.argmax(bg))


def sweep(a, al, foot):
    """足もと（いちばん低い所から foot 画素の高さまで）に描き足された、地面の細い線を消す。体と輪郭線は太いので、細い物だけが消える"""
    low = np.arange(len(a))[:, None] > np.where(al > 100)[0].max() - foot
    disk = np.hypot(*np.ogrid[-3:4, -3:4]) < 3.3
    return np.where(low & ~nd.binary_dilation(nd.binary_opening(a > .35, disk), iterations=1), 0, a)


def fringe(rgb, a, c, wide=7):
    """ふちの近くで、背景の色（緑か青）が混ざった画素を、まわりの色みにもどす。白い服や髪のふちに、緑の筋が残るため"""
    near = nd.distance_transform_edt(a > .5) <= wide
    o = np.delete(rgb, c, 2)
    hi, lo = o.max(2), o.min(2)
    k = np.clip((rgb[..., c] - hi) / 10, 0, 1) * near
    rgb[..., c] = rgb[..., c] * (1 - k) + (hi + lo) / 2 * k
    return rgb


def outline(rgb, a, wide=3):
    """いちばん外の輪郭線がとぎれている所に、同じ太さの黒い線を足す"""
    s = nd.gaussian_filter(nd.binary_closing(np.pad(a > .5, 4), iterations=2)[4:-4, 4:-4].astype(np.float32), 1.2)
    d = nd.distance_transform_edt(s > .5)
    ring = ((d > 0) & (d <= wide)).astype(np.float32)
    dark = nd.uniform_filter((rgb @ LUMA < 70) * ring, 11) / np.maximum(nd.uniform_filter(ring, 11), 1e-3)
    need = nd.gaussian_filter(np.where(ring > 0, np.clip((.5 - dark) / .25, 0, 1), 0), 2.5) / np.maximum(nd.gaussian_filter(ring, 2.5), 1e-3)
    need = np.clip(need * 1.4 - .2, 0, 1) * (nd.maximum_filter(ring, 5) > 0)
    k = (need * np.where(s > .5, np.clip(wide + .5 - d, 0, 1), 1))[..., None]
    return rgb * (1 - k * .93), a * (1 - need) + np.where(d > wide, a, np.clip(s * 2.2 - .6, 0, 1)) * need


def wipe(r, polys, far, lines=(), keep=(), was=None):
    """塗り直した絵に描き足された余分な物を、背景の色で消す（polys＝囲む点を並べる）。体の中の余分な物は、元の絵 was にもどす（keep＝囲む点を並べる）。
    消した所で輪郭線がとぎれたら、黒い線を足す（lines＝通る点を並べる。
    始めと終わりが同じ点なら、中も黒く塗る）。
    点は、どちらも塗り直した絵の画素"""
    for some, color in ((keep, was), (polys, np.median(r[far], 0)), (lines, 0)):
        m = Image.new("L", (r.shape[1] * 4, r.shape[0] * 4))
        for p in some:
            p = [(x * 4, y * 4) for x, y in p]
            if some is not lines or p[0] == p[-1]:
                ImageDraw.Draw(m).polygon(p, fill=255)
            if some is lines:
                ImageDraw.Draw(m).line(p, fill=255, width=10, joint="curve")
        if not some:
            continue
        k = np.asarray(m.resize((r.shape[1], r.shape[0]), Image.BOX)).astype(np.float32)[..., None] / 255
        if some is keep:                                     # まわりの色の変わり方に合わせてから、はめこむ
            m, k = 1 - k[..., 0], nd.gaussian_filter(k, (1.5, 1.5, 0))
            color = was * np.clip((finish.soft(r, m, 9) + 4) / (finish.soft(was, m, 9) + 4), .3, 3)
        r = r * (1 - k) + color * k
    return r


def tint(r, was, m, size, q):
    """元の絵 was の色へもどす。色あいとこさは元の絵のまま、明るさは q の割合だけもどす（0＝塗り直した絵のまま、1＝元の絵のまま）。size＝ならして比べる広さ。
    足し算でなく比率でもどすので、黒い線は黒いまま残る"""
    new, old = finish.soft(r, m, size), finish.soft(was, m, size)
    yn, yo = (np.maximum(x @ LUMA, 4)[..., None] for x in (new, old))
    want = old * (1 + (yn / yo - 1) * (1 - q))
    return r * np.clip((want + 6) / (new + 6), .25, 2.5)


def tone(clear, im, w, extra=(), lines=(), fine=(), spot=(), keep=()):
    """塗り直した絵を切り抜き、元の絵の色へもどす。fine＝目のような小さな所で、まわりと混ぜずに細かくもどす円（x, y, 半径, 明るさをもどす割合）。
    spot＝描き足す小さな光（x, y, 横の半径, 縦の半径, 右下がりのかたむき（度）, 色）"""
    r = np.asarray(im.convert("RGB")).astype(np.float32)
    if extra or lines or keep:
        r = wipe(r, extra, nd.distance_transform_edt(clear[..., 3] <= 100) > 24, lines, keep, clear[..., :3].astype(np.float32))
    a, c = edge(clear[..., 3], r, w.get("grow", 12))
    if "foot" in w:
        a = sweep(a, clear[..., 3], w["foot"])
    r, a = outline(r, a)
    # ふちの画素は、いちばん近い黒い線の色にする（背景の色を残さない）
    solid = a > .999
    iy, ix = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    r = np.where(((a > 0) & ~solid)[..., None], np.minimum(r[iy, ix], r), r)
    r = fringe(spill(r, c), a, c)
    m = ((a > .8) & (clear[..., 3] > 200)).astype(np.float32)
    was = fringe(clear[..., :3].astype(np.float32), clear[..., 3] / 255, c, 14)            # 元の絵のふちに残っている背景の色を、写さないように
    rgb = tint(r, was, m, 5, w.get("tone", .85))
    iy, ix = np.ogrid[:a.shape[0], :a.shape[1]]
    for x, y, rad, q in fine:
        k = np.clip((1 - np.hypot(ix - x, iy - y) / rad) * 2.5, 0, 1)[..., None]      # ふちの4割で、だんだん混ぜる
        rgb = rgb * (1 - k) + tint(r, was, m, 1.6, q) * k
    for x, y, rx, ry, turn, color in spot:
        c, s, light = np.cos(np.radians(turn)), np.sin(np.radians(turn)), np.array(ImageColor.getrgb(color), np.float32)
        d = np.hypot(((ix - x) * c + (iy - y) * s) / rx, ((iy - y) * c - (ix - x) * s) / ry)
        for wide, much, dye in ((2.6, .5, light * (.3, .75, .95)), (1.15, 1, light)):      # まわりの淡い光（青み）と、しん
            k = (np.clip((wide - d) / wide * 1.6, 0, 1) ** 1.5 * much)[..., None]
            rgb = rgb * (1 - k) + dye * k
    return np.dstack([rgb.clip(0, 255), a * 255]).round().astype(np.uint8)


def text(job, many=False, k=0):
    """指示の文。仕事に mat・col・text があれば、人の物より先に使う（立ち絵と違う物が写っている絵で、無い物を描き足されないように）。
    mats は、k 枚目だけに使う mat（驚いた顔・笑った顔など、表情を書いておかないと、まじめな顔に変わりやすい）"""
    w = {**SET["who"][job["who"]], **job}
    s = w.get("text", SET["text"]).replace("{mat}", job.get("mats", {}).get(str(k), w["mat"])).replace("{col}", w["col"]).replace("{bg}", w["bg"])
    return s.replace("Redraw this character", "This picture shows the same character several times in different poses. Redraw every one of them") if many else s


def plan(work, names):
    """塗り直す絵を用意する。1枚に描く人数は per（書かなければ1人）"""
    todo = []
    for n in names:
        job = SET["jobs"][n]
        w = SET["who"][job["who"]]
        rgba = load(job)
        lab, box = pieces(rgba, job.get("gap", 12))
        box = [box[i] for i in job.get("only", range(len(box)))]
        per = job.get("per", 1)
        for k in range(0, len(box), per):
            clear, flat, put = base(rgba, lab, box[k:k + per], w["bg"])
            f = work / f"{n}_{k // per}"
            flat.save(f"{f}.png")
            todo.append({"job": n, "k": k // per, "file": f, "clear": clear, "put": put, "size": rgba.shape[1::-1]})
    return todo


def put(big, job, name):
    """描いた大きさの立ち絵の向きをそろえ、ゲームの枠（260×380 の2倍）に置いて書き出す。tall＝枠の中の背の高さ、floor＝床の y、x＝足の真ん中の場所。
    ゲームの絵には、暗い画面で形が見えるように、後ろへ薄い光を焼き込む（tools/make-hero-art.py と同じ）"""
    s = cut.small(turn.turn(name, big), job["tall"] / big.height)
    c = Image.new("RGBA", (520, 760))
    x, y = round(job["x"] - cut.feet(s)), job["floor"] - s.height
    if x < 0 or y < 0 or x + s.width > 520:
        print(f"  注意：{name} が枠からはみ出します（{x}, {y}, 幅 {s.width}）")
    c.paste(s, (x, y))
    glow = Image.new("RGBA", c.size, SET["who"][job["who"]]["glow"])
    glow.putalpha(c.getchannel("A").filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * .55)))
    glow.alpha_composite(c)
    glow.save(ROOT / job["game"], quality=88, method=6)
    print(name, big.size, "→", s.size, "左上", (x, y))


def sheet(todo, job, name):
    """動きのもとの絵：元の絵と同じ大きさ・同じ場所に、もどして並べる（切り分ける道具の、測った位置がそのまま使える）。only で選ばなかった物は、書き出さない"""
    c = Image.new("RGB", todo[0]["size"], (0, 255, 0) if SET["who"][job["who"]]["bg"] == "green" else (0, 0, 255))
    for d in todo:
        for src, box in d["put"]:
            s, at = back(d["art"], src, box)
            c.paste(s, at, s)
    c.save(ROOT / job["sheet"], quality=95, method=6)
    print(name, c.size, sum(len(d["put"]) for d in todo), "人")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("model"), p.add_argument("work"), p.add_argument("jobs", nargs="?"), p.add_argument("--again", action="store_true")
    o = p.parse_args()
    work = Path(o.work)
    work.mkdir(parents=True, exist_ok=True)
    names = o.jobs.split(",") if o.jobs else list(SET["jobs"])
    todo = plan(work, names)
    done = lambda d: Path(f"{d['file']}_new.png")
    left = [d for d in todo if o.again or not done(d).exists()]
    if o.model != "-" and left:
        import draw                                          # 絵を描く部品は重いので、要るときだけ読む
        for d in left:
            d["text"] = text(SET["jobs"][d["job"]], len(d["put"]) > 1, d["k"])
        emb = draw.read(o.model, {d["text"]: d["text"] for d in left})
        pipe = draw.pipe(o.model)
        for d in left:
            t, job, im = time.time(), SET["jobs"][d["job"]], Image.open(f"{d['file']}.png").convert("RGB")
            seed = job.get("seeds", {}).get(str(d["k"]), job.get("seed", 1))
            draw.run(pipe, [im], emb[d["text"]], im.width, im.height, seed).save(done(d))
            print(d["file"].name, "seed", seed, im.size, round(time.time() - t), "秒", flush=True)
    for n in names:
        job, mine = SET["jobs"][n], [d for d in todo if d["job"] == n]
        if not all(done(d).exists() for d in mine):
            print(n, "まだ塗り直していない絵があるので、仕上げない")
            continue
        for d in mine:
            d["art"] = tone(d["clear"], Image.open(done(d)), {**SET["who"][job["who"]], **job}, *(job.get(what, {}).get(str(d["k"]), ()) for what in ("wipe", "line", "fine", "spot", "keep")))
        if "game" in job:
            finish.trim(mine[0]["art"]).save(ROOT / job["cut"], quality=93, method=6)
            put(turn.source(n), job, n)                      # 書き出した絵を読み直すのは、turn.py だけを動かしたときと同じ絵になるように
        if "sheet" in job:
            sheet(mine, job, n)


if __name__ == "__main__":
    main()
