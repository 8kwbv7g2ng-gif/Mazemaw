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


def key(im):
    """背景の色（四すみの緑か青）を消して、RGBA を返す"""
    a = np.asarray(im.convert("RGB")).astype(float)
    n = max(4, min(a.shape[:2]) // 100)
    bg = np.median(np.concatenate([a[:n, :n], a[:n, -n:], a[-n:, :n], a[-n:, -n:]]).reshape(-1, 3), 0)
    c = int(np.argmax(bg))                                   # 1＝緑、2＝青
    if c == 0 or bg[c] - np.delete(bg, c).max() < 80:
        sys.exit(f"背景が、まっすぐな緑か青ではありません（四すみの色 {bg.round()}）")
    hi = np.delete(a, c, 2).max(2)
    diff = (a[..., c] - hi) / (bg[c] - np.delete(bg, c).max())      # 1＝背景そのもの
    # 15人の服の色は、背景の色からはなしてある（people.mjs の bg）。だから、背景に近い色は、髪のすき間でも全部消す
    back = diff > .45
    rim = nd.binary_dilation(back, iterations=3)
    al = np.where(rim, 1 - np.clip((diff - .08) / .5, 0, 1), 1)      # ふちは、にじんだ分だけすける形にする
    wide = nd.binary_dilation(back, iterations=6)
    a[..., c] = np.where(wide, np.minimum(a[..., c], hi), a[..., c])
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


def small(im, k):
    """すける所の色がにじまないように、色に濃さをかけてから縮める"""
    a = np.asarray(im).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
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
    new = [(p.stem, Image.open(p).convert("RGBA")) for p in sorted((OUT / "stand").glob("*.webp"))]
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
