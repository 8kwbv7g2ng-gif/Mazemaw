#!/usr/bin/env python3
"""Design の納品（Tools/design-mock-characters/characters/<id>.svg）から、ゲームに入れるキャラの絵を作る。
SVG の中の切り抜き画像を 260×380 の枠に置き、暗い画面で見えるように、後ろへ薄い光を焼き込む。
使い方：python3 tools/make-hero-art.py （要 Pillow）"""
import base64, io, pathlib, re
from PIL import Image, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "Tools/design-mock-characters/characters", ROOT / "src/client/art"
K = 2                 # 260×380 の1あたりの画素数。舞台では高さ約210で出すので、これで足りる
GLOW_BLUR, GLOW_ALPHA = 5, 0.55
OUT.mkdir(exist_ok=True)
for f in sorted(SRC.glob("*.svg")):
    s = f.read_text(encoding="utf-8")
    m = next(m for m in re.findall(r"<image([^>]*)>", s) if "id=" not in m)      # id 付きは背景。無い方がキャラの切り抜き
    num = lambda k: float(re.search(r'\b' + k + r'="([\d.]+)"', m).group(1))
    im = Image.open(io.BytesIO(base64.b64decode(re.search(r'base64,([^"]+)', m).group(1)))).convert("RGBA")
    im = im.resize((round(num("width") * K), round(num("height") * K)), Image.LANCZOS)
    c = Image.new("RGBA", (260 * K, 380 * K))
    c.paste(im, (round(num("x") * K), round(num("y") * K)))
    glow = re.search(r'style="fill:(#[0-9a-f]{6})"', s).group(1)
    a = c.getchannel("A").filter(ImageFilter.GaussianBlur(GLOW_BLUR * K)).point(lambda v: int(v * GLOW_ALPHA))
    g = Image.new("RGBA", c.size, glow); g.putalpha(a)
    g.alpha_composite(c)
    g.save(OUT / (f.stem + ".webp"), quality=82, method=6)
    print(f.stem, (OUT / (f.stem + ".webp")).stat().st_size)
