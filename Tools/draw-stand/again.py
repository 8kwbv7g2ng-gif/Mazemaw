"""立ち絵の答え・2回目（2026-12-25）で直した、確定の2人（ノア・ジャック）の絵を作る。ほかの人の直しは README.md の「答えに合わせた描き直し・2回目」
python3 again.py noa    ノアのかぶとを、ユノの顔と同じだけ（約15〜20度）こちらへ向ける。体の向きは、もともとユノと同じ
python3 again.py jack   ジャックの体（胴・腕・脚）を、横に太くする。顔・帽子・金貨の手は変えない
書き先は Tools/character-src/redraw/<名前>.webp。ゲームの絵と動きは、まだ前のまま（ユーザーが絵を確かめてから合わせる）"""
import argparse
import copy
import json

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import RBFInterpolator

import ideas
import turn

BOOK = json.loads((ideas.HERE / "again.json").read_text())
INK = (16, 12, 16, 255)
FINE = 4                                                      # 線をなめらかにするため、4倍で描いて縮める


def curve(points, n=14):
    """点を通る、なめらかな線（Catmull-Rom）"""
    p = [np.array(v, float) for v in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return [*out, tuple(p[-2])]


class Layer:
    """透明な紙に4倍で描いて、縮めて重ねる"""

    def __init__(self, size):
        self.size = size
        self.im = Image.new("RGBA", (size[0] * FINE, size[1] * FINE))
        self.pen = ImageDraw.Draw(self.im)

    def area(self, points, col):
        self.pen.polygon([(x * FINE, y * FINE) for x, y in points], fill=col)

    def line(self, points, wide, col=INK):
        q, r = [(x * FINE, y * FINE) for x, y in points], wide * FINE / 2
        self.pen.line(q, fill=col, width=round(wide * FINE), joint="curve")
        for x, y in (q[0], q[-1]):
            self.pen.ellipse([x - r, y - r, x + r, y + r], fill=col)

    def dot(self, x, y, rx, ry, col=INK):
        self.pen.ellipse([(x - rx) * FINE, (y - ry) * FINE, (x + rx) * FINE, (y + ry) * FINE], fill=col)

    def done(self):
        return self.im.resize(self.size, Image.BOX)


def noa():
    """かぶとの手前の面を左へずらし、向こうがわの面と目のすき間を、細く描き足す"""
    v, im = BOOK["noa"], Image.open(turn.OUT / "noa.webp").convert("RGBA")
    a = np.asarray(im).astype(np.float32).copy()
    a[..., :3] *= a[..., 3:] / 255
    wide = np.pad(a, ((0, 0), (turn.PAD, turn.PAD), (0, 0)))
    new = turn.shift(wide, [[x + turn.PAD, y, d, 0] for x, y, d in v["move"]])[:, turn.PAD:-turn.PAD]
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).polygon([tuple(q) for q in v["area"]], fill=255)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(1))).astype(np.float32)[..., None] / 255
    a = new * m + a * (1 - m)
    a[..., :3] *= 255 / a[..., 3:].clip(1e-3)
    near = Image.fromarray(a.clip(0, 255).astype(np.uint8))

    far = Layer(im.size)                                      # 向こうがわの面。かぶとのうしろに置く
    up = curve([(448, 141), (454, 143), (459.5, 149), (462, 160), (462.5, 178), (460.5, 195)])
    low = curve([(458.5, 205), (458, 214), (453, 232), (445, 250), (432, 267)])
    top, jaw, slit = [*up, (448, 200), (444, 170)], [*low, (430, 250), (442, 214)], [(446, 199), (460.5, 194), (459, 206), (444, 215)]
    for q in (top, jaw, slit):
        far.line([*q, q[0]], 4.6)
    for q, col in ((slit, (10, 18, 34, 255)), (top, (28, 84, 142, 255)), (jaw, (22, 68, 118, 255)),
                   ([(448, 143), (453, 145), (457, 152), (458, 176), (456.5, 194), (449, 198)], (44, 112, 176, 255))):
        far.area(q, col)
    far.line(up[8:-4], 1.5, (118, 172, 214, 255))
    far.dot(454.75, 202.75, 2.75, 3.25, (96, 150, 190, 255))
    far.dot(454.9, 202.9, 1.5, 1.9, (196, 226, 240, 255))
    for x, y in ((452, 222), (449.5, 229), (447, 237)):
        far.dot(x, y, 1, 1.7)

    edge = Layer(im.size)                                     # 手前の面との境目。元の太い線に色をかぶせて、細い線にする
    edge.area([(450, 146), (452, 143.5), (457, 148), (459.6, 160), (460, 178), (458.2, 194), (450.4, 196.5), (451, 170)], (30, 88, 148, 255))
    edge.area([(451.5, 147), (455.4, 150), (457.4, 160), (457.6, 177), (456.4, 192), (452, 194), (452.4, 170)], (46, 114, 178, 255))
    edge.area([(446.5, 217), (456, 209), (454, 222), (450.4, 234), (443, 249), (434, 263), (440.5, 241)], (24, 72, 124, 255))
    edge.line([(454, 151), (456.6, 162), (456.8, 176)], 1.3, (118, 172, 214, 255))
    for x, y in ((450.5, 221), (448.4, 229), (445.6, 237)):
        edge.dot(x, y, 1, 1.6)
    for dark, light in (([(450, 146), (450.5, 170), (449.5, 196)], [(447.6, 150), (448, 172), (447.4, 195)]),
                        ([(446, 215), (440, 240), (431, 264)], [(443.4, 218), (437.6, 240), (430, 259)])):
        edge.line(dark, 1.7)
        edge.line(light, 1.4, (150, 200, 238, 255))
    out = Image.new("RGBA", im.size)
    for x in (far.done(), near, edge.done()):
        out.alpha_composite(x)
    return out


def jack():
    """turn.json の「ずらす量」に、背中がわは左へ・胸がわは右へ、の分（again.json の thick）を足して、向きを変える前の絵から作り直す"""
    v, w = BOOK["jack"], copy.deepcopy(turn.WHO["jack"])
    p = np.array(v["thick"], float)
    more = RBFInterpolator(p[:, :2], p[:, 2], kernel="thin_plate_spline")
    at = np.array(w["move"], float)
    add = more(np.c_[at[:, 0] + at[:, 2] + 20, at[:, 1]]) * v["power"]
    w["move"] = [[int(x), int(y), int(round(d + k))] for (x, y, d), k in zip(at, add)]
    w["far"][0]["by"] = v["far"]
    return turn.trim(turn.turned(turn.source("jack"), w))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("who", choices=["noa", "jack"])
    who = p.parse_args().who
    im = {"noa": noa, "jack": jack}[who]()
    im.save(ideas.SRC / f"redraw/{who}.webp", quality=90, method=6)
    print(who, im.size)


if __name__ == "__main__":
    main()
