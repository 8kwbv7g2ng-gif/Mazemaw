"""姿勢ごとに描いた絵から、なめらかに動かすための部品を作る。Muse が描いた絵（緑の背景）を切り抜き、1つの姿勢を
「剣の腕・盾・体」の3枚に分けて、1枚にまとめる。姿勢と姿勢の間は、関節の位置を使って src/client/frames.ts が計算する。
使い方：python3 tools/make-frame-art.py noa   （numpy・Pillow・SciPy が要る。測った位置は tools/frame-art/<名前>.json）
出力：src/client/art/<名前>_frames.webp と .json。どの姿勢も、後ろ足のつま先を同じ所にそろえる。だから、足がすべらない
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Tools/draw-stand"))
import turn                                                  # noqa: E402  体の向きをそろえる道具

# repaint：塗り直した絵で使う値。[切り分ける形を何画素広げるか, 塗り足す所の模様の強さ, 塗り足した盾のふちに引く黒い線の太さ]
#          輪郭線が太いので、広げないと剣やひじの線が切れる。塗りがなめらかなので、模様は付けない
# src：もとの絵。grid＝縦横に何こまあるか、scale＝大きさをそろえる倍率、first＝最初のこまの番号、skip＝使わない番号
# joints：hip 腰／neck 首／top 頭の上／sh ひじの手前の肩／el ひじ／wr 手首／po 剣の柄の先／ti 剣先／s0・s1 盾の上と下／sw 盾の幅／
#         h1・k1・a1・t1 後ろ足のつけ根・ひざ・足首・つま先／h2・k2・a2・t2 前足／cl 腰の布の真ん中
# toe：後ろ足のつま先（原点になる）。shift：原点をつま先からどれだけ左に置くか。foot2：前足のつま先を置く所（つま先から見た位置。床をすべらないようにそろえる）
# arm・shield：切り分ける形。under：その部品の下にも体があるので、塗り足す範囲。whole：盾が体の後ろにある姿勢で、隠れた所まで描く盾の形
# turn：体の向きを、ユノの立ち絵と同じ角度にそろえる。body＝体の点 [x, y, 右へ, 下へ]（間は、なめらかに曲げる）、arm＝剣の腕を動かす量 [右へ, 下へ]（剣が曲がらないよう、形は変えない）。盾は動かさない
# erase：よけいに描かれた所を消す。patch：よけいに描かれた所（area）を、同じ絵の、from だけ離れた所を写して描き直す
SHADE = 0.9                      # 塗り足す所の明るさ（影になる分だけ、少し暗く）


def key(im):
    """緑の背景を消す。ふちに残る緑も、赤と青の強い方まで下げて消す"""
    a = np.asarray(im.convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    hi = np.maximum(r, b)
    al = 1 - np.clip((g - hi - 24) / 120, 0, 1)
    g2 = np.minimum(g, hi)
    rgb = np.stack([r, g2, b], -1)
    return rgb, al


def biggest(m):
    """一番大きいかたまりだけを残す（小さなごみを消す）。1画素のすき間はつながっているとみなす"""
    im = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
    on = np.asarray(im) > 0
    lab = np.zeros(on.shape, int)
    best, size, n = 0, 0, 0
    for y, x in zip(*np.where(on)):
        if lab[y, x]:
            continue
        n += 1
        st, c = [(y, x)], 0
        lab[y, x] = n
        while st:
            j, i = st.pop()
            c += 1
            for q, p in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= q < on.shape[0] and 0 <= p < on.shape[1] and on[q, p] and not lab[q, p]:
                    lab[q, p] = n
                    st.append((q, p))
        if c > size:
            best, size = n, c
    return lab == best


def shape(size, polys, grow=0):
    """多角形の中を1、外を0にした面。ふちは1画素ぼかす。grow で広げる（＋）・縮める（−）"""
    im = Image.new("L", size)
    for p in polys:
        ImageDraw.Draw(im).polygon([tuple(q) for q in p], fill=255)
    if grow:
        im = im.filter((ImageFilter.MaxFilter if grow > 0 else ImageFilter.MinFilter)(abs(grow) * 2 + 1))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255


def fill(rgb, known):
    """分からない所を、近くの色で埋める（小さくした絵から順に、ぼけた色を敷いていく）"""
    c, w = rgb * known[..., None], known.copy()
    stack = []
    while min(w.shape) > 2:
        stack.append((c, w))
        h, v = (w.shape[0] + 1) // 2 * 2, (w.shape[1] + 1) // 2 * 2
        cp = np.pad(c, ((0, h - c.shape[0]), (0, v - c.shape[1]), (0, 0)))
        wp = np.pad(w, ((0, h - w.shape[0]), (0, v - w.shape[1])))
        c = cp.reshape(h // 2, 2, v // 2, 2, 3).sum((1, 3))
        w = wp.reshape(h // 2, 2, v // 2, 2).sum((1, 3))
        k = np.maximum(w, 1)
        c, w = c / k[..., None], w / k
    low = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(stack):
        up = np.repeat(np.repeat(low, 2, 0), 2, 1)[: w.shape[0], : w.shape[1]]
        low = c + up * (1 - np.clip(w, 0, 1))[..., None]
    soft = Image.fromarray(low.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7))      # 四角い模様を消す
    return np.asarray(soft).astype(float)


def grain(rgb, hip, rough):
    """よろいの細かい模様（さび・きず）だけを、腰当てから取り出して、rough の強さで敷きつめる。塗り足した所が、のっぺりしないように"""
    soft = np.asarray(Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float)
    x, y = int(hip[0]) - 38, int(hip[1]) + 4
    p = (rgb - soft)[y:y + 34, x:x + 40]
    p = np.vstack([np.hstack([p, p[:, ::-1]]), np.hstack([p[::-1], p[::-1, ::-1]])])
    h, w = rgb.shape[:2]
    return np.tile(p, (h // p.shape[0] + 1, w // p.shape[1] + 1, 1))[:h, :w] * rough


def split(big, d, g, rough, line):
    """1つの姿勢の絵を、剣の腕・盾・体に分ける。g＝切り分ける形を、何画素広げるか。rough＝塗り足す所の、模様の強さ。line＝塗り足した盾のふちの線の太さ"""
    rgb, al = big[..., :3], big[..., 3] / 255
    size = (big.shape[1], big.shape[0])
    im = lambda c, a: Image.fromarray(np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    shields = [d["shield"]] + ([d["shield2"]] if "shield2" in d else [])
    arm, sh = shape(size, [d["arm"]], g), shape(size, shields, g)
    out = {"arm": im(rgb, al * arm)}
    if "whole" in d:
        seen = (al > 0.9) * (shape(size, shields, g - 2) > 0.5) * (rgb[..., 2] - rgb[..., 0] > 30)
        whole = shape(size, [d["whole"]])
        back = (fill(rgb, seen.astype(float)) + grain(rgb, d["joints"]["hip"], rough)) * SHADE
        if line:
            back *= shape(size, [d["whole"]], -line)[..., None] * 0.92 + 0.08
        out["shield"] = im(np.where((sh > 0.5)[..., None], rgb, back), np.maximum(whole, al * sh))
    else:
        out["shield"] = im(rgb, al * sh)
    # 体：切り取った所は消す（つなぎ目が見えないよう、2画素だけ重ねる）。下に体があるはずの所は、まわりの色を少し暗くして塗り足す
    cut = np.maximum(shape(size, [d["arm"]], g - 2), shape(size, shields, g - 2))
    known = (al > 0.9) * (np.maximum(shape(size, [d["arm"]], g + 2), shape(size, shields, g + 2)) < 0.05) * (rgb[..., 2] - rgb[..., 0] > 30)      # よろいの青だけを手本にする
    under = shape(size, d["under"]) * np.maximum(arm, sh)
    wide = np.maximum(shape(size, [d["arm"]], g + 2), shape(size, shields, g + 2)) * shape(size, d["under"])      # 剣のふちの色が線になって残らないよう、少し広めに塗る
    col = np.where((np.maximum(cut, wide) > 0.3)[..., None], (fill(rgb, known.astype(float)) + grain(rgb, d["joints"]["hip"], rough)) * SHADE, rgb)
    a = np.maximum(al * (1 - cut), under * (al > 0.5))
    # 切り口のまわりに残った、細い切りくずを消す
    solid = Image.fromarray(((a > 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(13))
    near = np.maximum(shape(size, [d["arm"]], g + 5), shape(size, shields, g + 5)) > 0.02
    a = np.where(near & (np.asarray(solid) == 0), 0, a)
    out["body"] = im(col, a * biggest(a > 0.4))
    return out


def slide(im, by):
    """部品の絵をずらす。by は turn.py の shift と同じ"""
    a = np.asarray(im).astype(np.float32)
    a = turn.shift(np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3]]), by)
    return Image.fromarray(np.dstack([a[..., :3] * 255 / np.maximum(a[..., 3:], 1), a[..., 3]]).clip(0, 255).round().astype(np.uint8), "RGBA")


def main(name):
    s = json.loads((ROOT / "tools/frame-art" / f"{name}.json").read_text())
    cells, how = {}, {}
    for f in s["src"]:
        src = ROOT / "Tools/character-src"
        flat = f["file"].replace("/", "_") + ".webp"
        new = next((p for p in (src / "turned" / flat, src / "repaint" / flat) if p.exists()), None)      # 向きをそろえた絵、塗り直した絵（Tools/draw-stand/README.md）の順に、あればそちらを使う
        im = Image.open(new or src / f"{f['file']}.webp").convert("RGB")
        g, w, h = f["grid"], im.width // f["grid"], im.height // f["grid"]
        for q in range(g * g):
            if f["first"] + q not in f["skip"]:
                how[f["first"] + q] = s["repaint"] if new else (0, 0.55, 0)
                cells[f["first"] + q] = im.crop((q % g * w, q // g * h, q % g * w + w, q // g * h + h)).resize((round(w * f["scale"]), round(h * f["scale"])), Image.LANCZOS)
    out, poses = [], {}
    for n, d in sorted((int(k), v) for k, v in s["poses"].items()):
        rgb, al = key(cells[n])
        if "erase" in d:
            al = al * (1 - shape((al.shape[1], al.shape[0]), [d["erase"]]))
        if "patch" in d:
            on, (x, y) = shape((al.shape[1], al.shape[0]), [d["patch"]["area"]]), d["patch"]["from"]
            near = np.roll(np.dstack([rgb, al * 255]), (-y, -x), (0, 1))
            rgb, al = rgb + (near[..., :3] - rgb) * on[..., None], al + (near[..., 3] / 255 - al) * on
        al = al * biggest(al > 0.5)
        fx, fy, big = d["toe"][0] - s["shift"], d["toe"][1], np.dstack([rgb, al * 255])
        parts, joints = split(big, d, *how[n]), dict(d["joints"])
        if "turn" in d:
            by = {**{k: d["turn"]["body"] for k in joints}, **{k: d["turn"]["arm"] for k in ("sh", "el", "wr", "po", "ti")}, **{k: [0, 0] for k in ("s0", "s1", "sw")}}
            joints = {k: v if k == "sw" else turn.moved([v], by[k])[0].tolist() for k, v in joints.items()}
            parts.update(body=slide(parts["body"], d["turn"]["body"]), arm=slide(parts["arm"], d["turn"]["arm"]))
        for name_, im in parts.items():
            bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
            bb = (max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2))
            out.append({"n": n, "part": name_, "im": im.crop(bb), "at": [round(bb[0] - fx, 1), round(bb[1] - fy, 1)]})
        J = {k: v if k == "sw" else [round(v[0] - fx, 1), round(v[1] - fy, 1)] for k, v in joints.items()}
        poses[str(n)] = {"joints": J, "behind": "whole" in d, "parts": {}}
        if "foot2" in d:
            dx, dy = d["foot2"][0] + s["shift"] - J["t2"][0], d["foot2"][1] - J["t2"][1]
            poses[str(n)]["goal"] = {k: [round(J[k][0] + dx * q, 1), round(J[k][1] + dy * q, 1)] for k, q in (("t2", 1), ("a2", 1), ("k2", 0.5))}
    # 背の高い順に、棚に並べるように詰める
    W, x, y, row = 1400, 0, 0, 0
    out.sort(key=lambda o: -o["im"].height)
    for o in out:
        if x + o["im"].width > W:
            x, y, row = 0, y + row + 2, 0
        o["xy"] = (x, y)
        x, row = x + o["im"].width + 2, max(row, o["im"].height)
    atlas = Image.new("RGBA", (W, y + row))
    for o in out:
        atlas.paste(o["im"], o["xy"])
        poses[str(o["n"])]["parts"][o["part"]] = [*o["xy"], *o["im"].size, *o["at"]]
    art = ROOT / "src/client/art"
    atlas.save(art / f"{name}_frames.webp", quality=84, method=6)
    (art / f"{name}_frames.json").write_text(json.dumps({"size": list(atlas.size), "poses": poses}, separators=(",", ":")) + "\n")
    print(atlas.size, (art / f"{name}_frames.webp").stat().st_size)


if __name__ == "__main__":
    main(sys.argv[1])
