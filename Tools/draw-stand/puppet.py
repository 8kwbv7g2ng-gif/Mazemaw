"""トビの操り人形：描いた絵の、小さすぎる人形と糸を消し、手もと（操り棒）と人形をべつに描いた絵に取りかえて、糸でつるす。redraw.py の draw が、トビのときだけ呼ぶ"""
import numpy as np
from PIL import Image, ImageDraw

import ideas

INK = (12, 10, 12, 255)
HAND = (630, 130, 950, 450)                                   # 手もとの絵を戻す所（全体の絵の画素）
SMALL, LEFT, TOP = .55, 766, 446                              # 人形の大きさと、つるす場所
FINE = 4                                                      # 線をなめらかにするため、4倍で描いて縮める


def at(x, y):
    """人形の絵の点が、全体の絵のどこに来るか"""
    return LEFT + (x - 125) * SMALL, TOP + (y - 35) * SMALL


def joints(doll):
    """木の丸い関節と、口の動く人形の線を足す"""
    over = Image.new("RGBA", (doll.width * FINE, doll.height * FINE))
    d = ImageDraw.Draw(over)

    def dot(x0, y0, x1, y1, col):
        d.ellipse([v * FINE for v in (x0, y0, x1, y1)], fill=col)
    for x, y, r in ((176, 114, 17), (560, 329, 16), (226, 601, 19), (522, 672, 19)):
        q = r - 4.5
        dot(x - r, y - r, x + r, y + r, INK)
        dot(x - q, y - q, x + q, y + q, (150, 98, 52))
        dot(x - q, y - q, x + q * .62, y + q * .62, (216, 166, 100))
        dot(x - q * .62, y - q * .66, x - q * .02, y - q * .1, (248, 222, 170))
    for line in ([(371, 204), (374, 216), (377, 231)], [(399, 211), (397, 220), (393, 231)]):
        d.line([(x * FINE, y * FINE) for x, y in line], fill=INK, width=round(3.6 * FINE), joint="curve")
    doll = doll.copy()
    doll.alpha_composite(over.resize(doll.size, Image.LANCZOS))
    return doll


def strings(size, ends):
    """白い糸に、黒いふちを付ける"""
    over = Image.new("RGBA", (size[0] * FINE, size[1] * FINE))
    d = ImageDraw.Draw(over)
    for wide, col in ((6.4, INK), (2.9, (246, 242, 232, 255))):
        for a, b in ends:
            d.line([v * FINE for v in (*a, *b)], fill=col, width=round(wide * FINE))
    return over.resize(size, Image.LANCZOS)


def hang(im, bar, doll, rim):
    """im＝体の絵、bar＝手もとの絵、doll＝人形の絵（どれも、描いたままの絵）。rim はふちのにじみを消す関数（redraw.rim）"""
    bg = im.getpixel((980, 60))
    wide = Image.new("RGB", (1104, im.height), bg)             # 人形が入るように、右を少し広げる
    wide.paste(im, (0, 0))
    d = ImageDraw.Draw(wide)
    d.rectangle([700, 396, 1103, 760], fill=bg)
    d.rectangle([700, 130, 1103, 420], fill=bg)
    d.polygon([(642, 260), (700, 200), (712, 200), (712, 420), (642, 420)], fill=bg)
    wide = wide.convert("RGBA")

    def over(pic, x, y):
        sheet = Image.new("RGBA", wide.size)
        sheet.paste(pic, (round(x), round(y)))
        wide.alpha_composite(sheet)
    hand = ideas.patch(rim(ideas.clear(bar), [], wide=14), {"wipe": [[(196, 640), (226, 640), (226, 690), (196, 690)]]}, bar)
    a = np.asarray(hand.resize((HAND[2] - HAND[0], HAND[3] - HAND[1]), Image.LANCZOS)).copy()
    a[..., 3] = a[..., 3] * ((np.arange(a.shape[1]) + .5) / 12).clip(0, 1)
    over(Image.fromarray(a), *HAND[:2])
    wide.alpha_composite(strings(wide.size, [((826, 288), at(232, 392))]))      # 背中の糸は、人形のうしろ
    doll = joints(ideas.clear(doll))
    over(doll.resize((round(doll.width * SMALL), round(doll.height * SMALL)), Image.LANCZOS), *at(0, 0))
    wide.alpha_composite(strings(wide.size, [((846, 352), at(160, 50)), ((870, 318), at(330, 58)), ((930, 306), at(600, 316)), ((914, 338), at(478, 538))]))
    return wide.convert("RGB")
