"""待機のキラキラの見本に使う絵を作る：ユノの切り抜き、布と宝石の場所、光る点の位置。ゲームには入らない
使い方：python3 src/idle-art.py 切り抜きの絵.png   （numpy と Pillow が要る。780×1140、背景は透明）→ idle-art.js"""
import base64, io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

im = Image.open(sys.argv[1]).convert("RGBA")
W, H = im.size
a = np.asarray(im).astype(float)
r, g, b, al = (a[..., i] for i in range(4))
y, x = np.mgrid[0:H, 0:W]
hi, lo = a[..., :3].max(-1), a[..., :3].min(-1)
solid = al > 200
gem = solid & (x > 570) & (y > 176) & (y < 300) & (b > g + 25)
blue = solid & (y > 330) & (b > r + 28) & (hi > 60)
white = solid & (y > 325) & (hi > 135) & (hi - lo < 62) & (r < b + 48)
cloth = (blue | white) & ~((x > 500) & (y > 480) & (y < 610)) & ~((x > 505) & (y < 480))      # 手とつえは布ではない


def soft(m, n):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(n)))


mask = Image.fromarray(np.stack([soft(cloth, 3), soft(gem, 2), np.zeros((H, W), np.uint8)], -1).astype(np.uint8), "RGB")
light = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(4))).astype(float)
inside = np.asarray(Image.fromarray((cloth * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(5))) > 170


def spots(ok, n, gap, seed):
    """明るい所ほど選ばれやすくして、たがいに gap 以上はなれた点を n 個選ぶ"""
    rng = np.random.default_rng(seed)
    ys, xs = np.where(ok)
    p = light[ys, xs] ** 2
    out = []
    for i in rng.choice(len(ys), min(len(ys), 4000), replace=False, p=p / p.sum()):
        q = (int(xs[i]), int(ys[i]))
        if all((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 > gap * gap for o in out):
            out.append(q)
        if len(out) == n:
            break
    return out


# ふち：そで口・すその青い帯・えりの毛
trim = inside & (((y > 950) & (y < 1015)) | ((x > 360) & (x < 480) & (y > 560) & (y < 690)) | (y < 400))
data = {"size": [W, H], "trim": spots(trim, 12, 62, 4), "all": spots(inside, 30, 58, 7)}


def url(img, **kw):
    f = io.BytesIO()
    img.save(f, "WEBP", **kw)
    return "data:image/webp;base64," + base64.b64encode(f.getvalue()).decode()


out = Path(__file__).resolve().parent.parent / "idle-art.js"
# 絵を文字にして入れるのは、公開ページでは別ファイルの絵を WebGL に渡せないことがあるため
out.write_text("// src/idle-art.py が作る。待機のキラキラの見本に使う、ユノの絵・場所の地図（赤＝布、緑＝宝石）・光る点\nconst IDLE_ART = "
               + json.dumps({**data, "image": url(im, quality=86, method=6), "mask": url(mask, quality=80, method=6)}) + ";\n", encoding="utf-8")
print(out.stat().st_size, len(data["trim"]), len(data["all"]))
mask.save(sys.argv[2]) if len(sys.argv) > 2 else None
