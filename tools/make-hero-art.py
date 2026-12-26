#!/usr/bin/env python3
"""前の立ち絵（Design の納品。Tools/design-mock-characters/characters/<id>.svg）を、1枚の絵にする。いまのゲームの立ち絵は Tools/draw-stand/game.py が作るので、前の絵を見くらべたいときだけ使う。
SVG の中の部品の画像を 260×380 の枠に置き、暗い画面で見えるように、後ろへ薄い光を焼き込む。
使い方：python3 tools/make-hero-art.py 書き出すフォルダ （要 Pillow。ゲームの絵を上書きしないように、フォルダは必ず書く）"""
import base64, io, pathlib, re, sys
from PIL import Image, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "Tools/design-mock-characters/characters", pathlib.Path(sys.argv[1])
K = 2                 # 260×380 の1あたりの画素数。舞台では高さ約210で出すので、これで足りる
GLOW_BLUR, GLOW_ALPHA = 5, 0.55
OUT.mkdir(exist_ok=True)
for f in sorted(SRC.glob("*.svg")):
    s = f.read_text(encoding="utf-8")
    c = Image.new("RGBA", (260 * K, 380 * K))
    # id 付きの画像は背景。それ以外が、キャラの部品（書かれた順に重ねると、元の1枚の絵になる）
    for m in (m for m in re.findall(r"<image([^>]*)>", s) if "id=" not in m):
        num = lambda k: float(re.search(r'\b' + k + r'="([\d.]+)"', m).group(1))
        im = Image.open(io.BytesIO(base64.b64decode(re.search(r'base64,([^"]+)', m).group(1)))).convert("RGBA")
        im = im.resize((round(num("width") * K), round(num("height") * K)), Image.LANCZOS)
        c.alpha_composite(im, (round(num("x") * K), round(num("y") * K)))
    glow = re.search(r'style="fill:(#[0-9a-f]{6})"', s).group(1)
    a = c.getchannel("A").filter(ImageFilter.GaussianBlur(GLOW_BLUR * K)).point(lambda v: int(v * GLOW_ALPHA))
    g = Image.new("RGBA", c.size, glow); g.putalpha(a)
    g.alpha_composite(c)
    g.save(OUT / (f.stem + ".webp"), quality=82, method=6)
    print(f.stem, (OUT / (f.stem + ".webp")).stat().st_size)
