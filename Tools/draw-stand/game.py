"""決まった20人の立ち絵を、身長どおりの大きさで、ゲームの絵にする（src/client/art/<名前>.webp と、その一覧 stands.ts）
python3 game.py [名前,名前]   絵を書き出し、一覧を作り直す。名前を書かなければ全員。約20秒（CPU 4つのとき）
python3 game.py --list        一覧だけを作り直す（揺れ方だけを変えたとき）
どの絵を使うかは redraw.py の latest（決まった案は redraw.json の best）、身長は ideas.json の tall、置き方と揺れる所は game.json"""
import argparse
import json
import math
from concurrent.futures import ProcessPoolExecutor

from PIL import Image

import ideas
import redraw
from ideas import cut

BOOK = json.loads((ideas.HERE / "game.json").read_text())
ART = ideas.HERE.parents[1] / "src/client/art"
W, H, PX = 260, 380, 2                                        # 絵の枠と、枠の 1 あたりの画素
ROOM = 12                                                     # 枠を広げるときの、まわりの余裕（揺れて動く分）


def place(i):
    """絵を読み、置く場所を決める。返すのは、絵・倍率・左・上（ゲームの絵の画素）・頭と足の場所"""
    path, v = redraw.latest(i)
    who, im = BOOK["who"][i], Image.open(path).convert("RGBA")
    if "at" in who:
        return im, *who["at"], v
    z = ideas.BOOK["tall"][i]["cm"] * v.get("post", 1) * BOOK["cm"] * PX / (v["sole"] - v["crown"])
    mid = sum(x for x, _ in who["feet"]) / 2
    return im, z, BOOK["x"] * PX - mid * z, BOOK["floor"] * PX - v["sole"] * z, v


def frame(im, z, left, top):
    """絵の枠 [左, 上, 幅, 高さ]。ふつうは 0, 0, 260, 380。大きな武器などではみ出す人だけ、余裕を付けて広げる"""
    b = im.getchannel("A").point(lambda a: 255 * (a > 8)).getbbox()
    l, t, r, d = (left + b[0] * z) / PX, (top + b[1] * z) / PX, (left + b[2] * z) / PX, (top + b[3] * z) / PX
    x, y = min(0, math.floor(l - ROOM) if l < 2 else 0), min(0, math.floor(t - ROOM) if t < 2 else 0)
    return [x, y, max(W, math.ceil(r + ROOM) if r > W - 2 else W) - x, max(H, math.ceil(d + 4) if d > H - 2 else H) - y]


def write(i):
    im, z, left, top, _ = place(i)
    x, y, w, h = frame(im, z, left, top)
    c, s = Image.new("RGBA", (w * PX, h * PX)), cut.small(im, z)
    c.paste(s, (round(left - x * PX), round(top - y * PX)))
    c.save(ART / f"{i}.webp", quality=88, method=6)
    return f"{i:7} 身長 {ideas.BOOK['tall'][i]['cm']}  倍率 {z:.3f}  枠 {[x, y, w, h]}  {(ART / f'{i}.webp').stat().st_size // 1024}KB"


def book():
    """絵の一覧。絵の画素で書いた場所を、枠の値に直す"""
    def num(v):
        return f"{v:.1f}".rstrip("0").rstrip(".").replace("-0", "0") if abs(v) < .05 else f"{v:.1f}".rstrip("0").rstrip(".")
    names, rows = list(BOOK["who"]), []
    for i in names:
        im, z, left, top, v = place(i)
        k = z / PX

        def at(x, y):
            return f"[{num(left / PX + x * k)}, {num(top / PX + y * k)}]"

        def by(x, y):
            return f"[{num(x * k)}, {num(y * k)}]"
        who = BOOK["who"][i]
        sway = ", ".join(f"{{ c: {at(*s[:2])}, r: {by(*s[2:4])}, a: {at(*s[4:6])}, b: {at(*s[6:8])}, m: {by(*s[8:10])}, s: {num(s[10])} }}" for s in who["sway"])
        fx, fy, fr = who["face"]
        rows.append(f"    {i}: {{ url: {i}, at: {frame(im, z, left, top)}, head: {num(top / PX + v['crown'] * k)}, sole: {num(top / PX + v['sole'] * k)}, "
                    f"feet: [{', '.join(at(*f) for f in who['feet'])}], face: [{at(fx, fy)[1:-1]}, {num(fr * k)}],\n        sway: [{sway}] }},")
    (ART / "stands.ts").write_text("// Tools/draw-stand/game.py が作る一覧。手で直さない（絵の大きさは身長どおり。置き方と揺れる所は Tools/draw-stand/game.json）\n"
                                   'import type { Stand } from "../hero";\n' + "".join(f'import {i} from "./{i}.webp";\n' for i in names)
                                   + "\nexport const STANDS: Record<string, Stand> = {\n" + "\n".join(rows) + "\n};\n", encoding="utf-8")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("names", nargs="?")
    p.add_argument("--list", action="store_true")
    o = p.parse_args()
    if not o.list:
        with ProcessPoolExecutor() as many:
            for line in many.map(write, o.names.split(",") if o.names else BOOK["who"]):
                print(line, flush=True)
    book()


if __name__ == "__main__":
    main()
