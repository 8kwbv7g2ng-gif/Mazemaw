"""骨組みで動かすキャラの、腕や武器の後ろにかくれている体を描き足す。ゲームには入らない（tools/make-rig-art.py が使う）
決まった立ち絵から、腕・布・武器を消し（gone）、かくれていた所を面と線でざっとうめて（paint）、絵を描くAIに同じ絵柄で塗り直させる。使うのは、消した所と、うめた所だけ。ほかは立ち絵のまま
python3 under.py <モデルの場所> <作業の場所> kiri   （モデルの場所を - にすると、作業の場所に残っている塗り直した絵で、仕上げだけをする）
出力：Tools/character-src/repaint/<名前>_under.webp。中身は under.json（点は、どれも立ち絵の画素）"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

import repaint

HERE = Path(__file__).resolve().parent
SRC = repaint.ROOT / "Tools/character-src"
FINE = 4      # 線をなめらかにするため、4倍で描いて縮める
mult = lambda i: np.dstack([i[..., :3] * i[..., 3:] / 255, i[..., 3]])
clear = lambda i: np.dstack([np.where(i[..., 3:] > 0, i[..., :3] / np.maximum(i[..., 3:], 1) * 255, 0), i[..., 3]]).clip(0, 255).round().astype(np.uint8)


def area(size, polys, blur=0):
    m = Image.new("L", (size[0] * FINE, size[1] * FINE))
    for p in polys:
        ImageDraw.Draw(m).polygon([(x * FINE, y * FINE) for x, y in p], fill=255)
    m = m.resize(size, Image.BOX)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)) if blur else m).astype(np.float32)[..., None] / 255


def around(rgb, ok, poly, radii=(60, 25, 10, 4)):
    """poly の中の、黒い線でない所の色だけをならして、外へも広げる"""
    w = area(rgb.shape[1::-1], [poly])[..., 0] * ok
    y = rgb @ repaint.LUMA
    w *= y > .82 * np.median(y[w > .5])
    out = (rgb * w[..., None]).sum((0, 1)) / w.sum()
    for r in radii:                                          # 遠くから近くへ、順に細かくする
        near = nd.gaussian_filter(w, r)
        k = np.clip(near * 4, 0, 1)[..., None]
        out = out * (1 - k) + nd.gaussian_filter(rgb * w[..., None], (r, r, 0)) / np.maximum(near, 1e-5)[..., None] * k
    return out


def paint(size, shapes, rgb=None, ok=None):
    """面（area）・かげ（shade。もうある面の上にだけ付く）・線（line。はしが細い）を、順に重ねた絵。色は color か、from で囲んだ所の、まわりの色（rgb の ok の所）。
    返すのは、絵（すけ具合を掛けた色）と、AIに塗り直させる所（plain の面は、うめたまま使う）"""
    out, hole = np.zeros((size[1], size[0], 4), np.float32), np.zeros((size[1], size[0], 1), np.float32)
    for s in shapes:
        if "line" not in s:
            k = area(size, [s.get("area") or s["shade"]], s.get("soft", 0))
        else:
            m, p = Image.new("L", (size[0] * FINE, size[1] * FINE)), np.float32(s["line"])
            t = np.linspace(0, len(p) - 1, 60 * len(p))
            for i, (x, y) in enumerate(zip(*(np.interp(t, np.arange(len(p)), p[:, c]) for c in (0, 1)))):
                r = s.get("wide", 2) / 2 * FINE * (.35 + .65 * min(1, 4 * min(i, len(t) - 1 - i) / len(t)))
                ImageDraw.Draw(m).ellipse((x * FINE - r, y * FINE - r, x * FINE + r, y * FINE + r), fill=255)
            k = np.asarray(m.resize(size, Image.BOX)).astype(np.float32)[..., None] / 255
        if "shade" in s:
            k = k * out[..., 3:] / 255
        color = around(rgb, ok, s["from"]) if "from" in s else np.broadcast_to(np.float32(s["color"]), (*k.shape[:2], 3))
        out = out * (1 - k) + np.dstack([color, np.full(k.shape, 255, np.float32)]) * k
        hole = hole * (1 - k) if s.get("plain") else np.maximum(hole, k)
    return out, hole


def base(job, stand):
    """もとの絵（腕などを消して、かくれていた所をうめた、背景の無い絵）と、塗り直させる所"""
    a = np.asarray(stand).astype(np.float32)
    gone = area(stand.size, job["gone"], .6)
    ok = (a[..., 3] > 250) & ~nd.binary_dilation(gone[..., 0] > 0, iterations=3)
    under, hole = paint(stand.size, job["paint"], a[..., :3], ok)
    return clear(mult(a) * (1 - gone) + under * gone), hole * gone


def main():
    model, work, name = sys.argv[1], Path(sys.argv[2]), sys.argv[3]
    job = json.loads((HERE / "under.json").read_text())[name]
    work.mkdir(parents=True, exist_ok=True)
    stand = Image.open(SRC / job["from"]).convert("RGBA")
    a, hole = base(job, stand)
    flat = Image.new("RGB", stand.size, repaint.FLAT[job["bg"]])
    flat.paste(Image.fromarray(a), (0, 0), Image.fromarray(a))
    flat.save(work / f"{name}_under.png")
    done = work / f"{name}_under_new.png"
    if model != "-" and not done.exists():
        import draw
        emb = draw.read(model, {"a": repaint.SET["text"].replace("{mat}", job["mat"]).replace("{col}", job["col"]).replace("{bg}", job["bg"])})["a"]
        draw.run(draw.pipe(model), [flat], emb, *stand.size, job.get("seed", 1)).save(done)
    if not done.exists():
        return
    art = repaint.tone(a, Image.open(done), job).astype(np.float32)
    k = np.asarray(Image.fromarray((hole[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)[..., None] / 255
    out = mult(a.astype(np.float32)) * (1 - k) + mult(art) * k
    Image.fromarray(clear(out)).save(SRC / f"repaint/{name}_under.webp", quality=93, method=6)
    print(name, stand.size)


if __name__ == "__main__":
    main()
