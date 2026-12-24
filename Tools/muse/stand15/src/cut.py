"""Muse から届いた絵（緑か青の背景に3人）を、1人ずつ切り抜いて、いまの5人と同じ大きさにそろえる
使い方：python3 Tools/muse/stand15/src/cut.py 1_attack 届いた絵.png   （numpy・scipy・Pillow が要る）
        python3 Tools/muse/stand15/src/cut.py 1_attack 届いた絵.png --only zanku   （1人だけ入れかえる。1人だけの絵も使える）
出力：Tools/character-src/stand15/<シート>.webp（届いた絵の写し）、<id>.webp（背景を消した、もとの大きさの絵）、
      stand/<id>.webp（高さ760。床はいまの5人と同じ y=714）、stand.json（幅と、足の真ん中の位置）、compare.webp（いまの5人と並べた絵）"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
OUT = ROOT / "Tools/character-src/stand15"
PLACE = json.loads((HERE / "place.json").read_text())
PER_METER, H, FLOOR = 380, 760, 714      # ゲームの絵の枠（260×380 の2倍）での、1メートルの大きさ・高さ・床


def find(a, bg, c, hi, pure):
    """背景の場所"""
    far = np.linalg.norm(a - bg, axis=2)
    # 背景の色を暗くしただけの所（地面のかげ・むら）も、背景とみなす
    s = (a @ bg) / (bg @ bg)
    shade = (np.linalg.norm(a - s[..., None] * bg, axis=2) < 16) & (s > .5) & (s < 1.2)
    # こい緑・青の背景なら、髪のすき間などで暗くなった背景も、その色の強さで見つける
    lab, m = nd.label((far < 34) | shade | (a[..., c] - hi > max(.42 * pure, 70)))
    size = nd.sum(lab > 0, lab, range(1, m + 1))
    # 外からつながった背景と、腕と体・髪のすき間。うすい色の背景では、囲まれた所は背景とほぼ同じ色のときだけ抜く（同じ系統の色の帯などを残すため）
    outer = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    mid = nd.median(far, lab, range(1, m + 1))
    return nd.binary_closing(np.pad(np.isin(lab, [i + 1 for i, v in enumerate(size) if i + 1 in outer or v > 40 and (pure > 150 or mid[i] < 24)]), 3, mode="edge"), iterations=2)[3:-3, 3:-3]


def ground(a):
    """背景の色（絵の上・左・右のふちの、真ん中の色）"""
    n = max(4, min(a.shape[:2]) // 100)
    return np.median(np.concatenate([a[:n].reshape(-1, 3), a[:, :n].reshape(-1, 3), a[:, -n:].reshape(-1, 3)]), 0)


def key(im, back=None):
    """1色の背景を消して、RGBA を返す。背景は緑や青でなくてもよいが、服に無い色にしておく。back（背景の場所）を渡せば、ふちのすけ具合だけを求める"""
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    bg = ground(a)
    c = int(np.argmax(bg))
    hi, pure = np.delete(a, c, 2).max(2), bg[c] - np.delete(bg, c).max()
    if back is None:
        if np.ptp(bg) < 40:
            sys.exit(f"背景に色がありません（{bg.round()}）。緑か青の背景で描き直してもらう")
        back = find(a, bg, c, hi, pure)
    # ふちは「背景」と「まわり5画素のどれかの色（たいてい、ペンの線）」がまざった物として、いちばん合う組から、すけ具合を求める
    rim = nd.binary_dilation(back, iterations=3) & ~nd.binary_erosion(back, iterations=2, border_value=1)
    ys, xs = np.where(rim)
    best, al1, fy, fx = np.full(len(ys), 1e9), np.ones(len(ys), np.float32), ys.copy(), xs.copy()
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            y, x = np.clip(ys + dy, 0, a.shape[0] - 1), np.clip(xs + dx, 0, a.shape[1] - 1)
            v = a[y, x] - bg
            n2 = (v * v).sum(1)
            t = np.clip(((a[ys, xs] - bg) * v).sum(1) / np.maximum(n2, 1), 0, 1)
            cost = np.linalg.norm(a[ys, xs] - bg - t[:, None] * v, axis=1) + np.where(n2 < 70 ** 2, 1e6, 0) + 12 * (1 - np.minimum(np.sqrt(n2) / 220, 1))
            up = cost < best
            best[up], al1[up], fy[up], fx[up] = cost[up], t[up], y[up], x[up]
    al = np.where(back, 0, 1).astype(np.float32)
    al[ys, xs] = np.where(best < 1e5, al1, al[ys, xs])
    if pure > 100:                                           # にじんだ緑や青を下げる
        a[ys, xs, c], a[fy, fx, c] = np.minimum(a[ys, xs, c], hi[ys, xs] + .12 * pure * (1 - al[ys, xs]) + 6), np.minimum(a[fy, fx, c], hi[fy, fx] + 6)
        bg = np.minimum(bg, np.where(np.arange(3) == c, np.delete(bg, c).max() + .12 * pure, 255))
    k = al[ys, xs][:, None]
    a[ys, xs] = np.where(k > .75, (a[ys, xs] - (1 - k) * bg) / np.maximum(k, .75), a[fy, fx]).clip(0, 255)
    return np.dstack([a, al * 255]).clip(0, 255).astype(np.uint8)


def split(rgba, box, only=None):
    """つながったかたまりを、左から順に、見本の人に当てる（浮いた玉などの小さな物は、近い人に付ける）"""
    h, w = rgba.shape[:2]
    on = rgba[..., 3] > 60
    lab, n = nd.label(nd.binary_dilation(on, iterations=2))
    area = nd.sum(on, lab, range(1, n + 1))
    ids = list(box)
    big = [i + 1 for i in np.argsort(area)[::-1][:len(ids)] if area[i] > .15 * area.max()]
    if only and len(big) == 1:                               # 1人だけ描き直した絵
        ids = [only]
    if len(big) < len(ids):
        sys.exit(f"人が{len(ids)}人に分かれません（大きなかたまりが{len(big)}個）。人どうしがくっついているか、足りない人がいます")
    who = dict(zip([b for _, b in sorted((nd.center_of_mass(lab == b)[1], b) for b in big)], ids))
    ext = {who[b]: np.where((lab == b).any(0))[0][[0, -1]] for b in big}
    objs = nd.find_objects(lab)
    out = {i: np.zeros((h, w), bool) for i in ids}
    for k in range(1, n + 1):
        if area[k - 1] < 25:
            continue
        x = (objs[k - 1][1].start + objs[k - 1][1].stop) / 2
        out[who.get(k) or min(ids, key=lambda i: max(ext[i][0] - x, x - ext[i][1], 0))][objs[k - 1]] |= lab[objs[k - 1]] == k
    res = {}
    for i in ids:
        r = rgba.copy()
        r[..., 3] = np.where(out[i], r[..., 3], 0)
        ys, xs = np.where(r[..., 3] > 40)
        res[i] = Image.fromarray(r[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
    return res


def small(im, k, size=None):
    """すける所の色がにじまないように、色に濃さをかけてから縮める"""
    a = np.asarray(im).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    size = size or (max(1, round(im.width * k)), max(1, round(im.height * k)))
    b = np.dstack([np.asarray(Image.fromarray(a[..., c]).resize(size, Image.LANCZOS)) for c in range(4)])
    b[..., :3] /= np.maximum(b[..., 3:], 1) / 255
    return Image.fromarray(b.clip(0, 255).astype(np.uint8))


def feet(im):
    """足の真ん中（下から4％の範囲の、左右の端の真ん中）"""
    a = np.asarray(im)[..., 3] > 128
    xs = np.where(a[int(a.shape[0] * .96):].any(0))[0]
    return float(xs.min() + xs.max()) / 2


def frame(im, meters):
    """見本の身長（武器や帽子も入れた高さ）になるように縮め、高さ760の枠に、足を床にそろえて置く"""
    s = small(im, meters * PER_METER / im.height)
    c = Image.new("RGBA", (s.width + 24, H))
    top = FLOOR - s.height
    if top < 0:
        print(f"  注意：枠の上に {-top} 画素はみ出します（武器の先など）")
    c.paste(s, (12, top))
    return c, feet(s) + 12


def detail(im):
    """絵の細かさ・色のこさ・一番暗い所。いまの5人とくらべる目安"""
    a = np.asarray(im).astype(float)
    m = nd.binary_erosion(a[..., 3] > 250, iterations=3)
    g = a[..., :3].mean(2)
    e = np.hypot(nd.sobel(g, 0), nd.sobel(g, 1))[m].mean() / 4
    mx, mn = a[..., :3].max(2)[m], a[..., :3].min(2)[m]
    return e, ((mx - mn) / np.maximum(mx, 1)).mean() * 100, np.percentile(g[m], 5)


def compare():
    now = [(n, Image.open(ROOT / f"src/client/art/{n}.webp").convert("RGBA")) for n in ("kiri", "noa", "vio", "yuno", "jack")]
    new = [(p.stem, Image.open(p).convert("RGBA")) for i in PLACE.values() for p in [OUT / f"stand/{n}.webp" for n in i["box"]] if p.exists()]
    base = np.array([detail(i) for _, i in now])
    print("いまの5人：細かさ %.0f〜%.0f／色のこさ %.0f〜%.0f／暗い所 %.0f〜%.0f" % tuple(v for c in range(3) for v in (base[:, c].min(), base[:, c].max())))
    for n, i in new:
        print("  %-7s 細かさ %.0f／色のこさ %.0f／暗い所 %.0f" % (n, *detail(i)))
    rows = [now] + [new[k:k + 5] for k in range(0, len(new), 5)]
    w = max(sum(i.width for _, i in r) for r in rows)
    c = Image.new("RGB", (w, H * len(rows)), (74, 64, 62))
    for y, r in enumerate(rows):
        x = (w - sum(i.width for _, i in r)) // 2
        for _, i in r:
            c.paste(i, (x, y * H), i)
            x += i.width
    c.resize((c.width // 2, c.height // 2), Image.LANCZOS).save(OUT / "compare.webp", quality=88, method=6)


def main(sheet, src, only=None):
    p = PLACE[sheet]
    im = Image.open(src).convert("RGB")                      # 付属情報（個人情報のことがある）は、ここで落ちる
    (OUT / "stand").mkdir(parents=True, exist_ok=True)
    info = OUT / "stand.json"
    d = json.loads(info.read_text()) if info.exists() else {}
    for i, c in split(key(im), p["box"], only).items():
        if only and i != only:
            continue
        b = p["box"][i]
        f, x = frame(c, (b[3] - b[1]) / p["perMeter"])
        c.save(OUT / f"{i}.webp", quality=92, method=6)
        f.save(OUT / "stand" / f"{i}.webp", quality=88, method=6)
        d[i] = {"w": f.width, "h": H, "foot": round(x)}
        print(i, "もとの大きさ", c.size, "→", f.size, "足の真ん中", round(x))
    im.save(OUT / f"{sheet}{'_' + only if only else ''}.webp", quality=92, method=6)
    info.write_text(json.dumps(d, indent=1) + "\n")
    compare()


if __name__ == "__main__":
    a = sys.argv[1:]
    main(a[0], a[1], a[a.index("--only") + 1] if "--only" in a else None)
