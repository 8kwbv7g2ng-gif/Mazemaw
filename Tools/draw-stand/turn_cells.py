"""立ち絵の向きの設定（turn.json）を、動きのコマ（同じ人を、同じ角度で描いた小さい絵）へ写す。いまはジャックだけ
立ち絵とコマで同じ模様の所を探し、「ずらす点」と「切りはなす奥の腕」をコマごとに決めて、turn_cells.json に書く。絵を組み立てる道具（jack-moves/src/build-hand.py）が、それを読む
python3 turn_cells.py jack_attack_1[,jack_attack_2]        設定を作り直す（1枚 約5秒）
python3 turn_cells.py jack_attack_1 --look 見る絵.png       書き出したあとの設定で「印｜できた絵」を並べる
コマごとに手で書くのは、手前のひじと手の場所だけ（turn_cells.json の arm：[ひじの x, y], [手の x, y, ずらす量]。手が胸の前にあるコマは、ひじだけ）。
ひじにも3つめの数を書くと、ひじをずらす量になる（手を顔まで上げて、腕を折りたたんでいるコマで使う）。
立ち絵と形がちがうコマには、back（奥の腕をずらす量。0 にすると切りはなさない。両手で帽子を持つコマなどで使う）と、more（足りない点 [x, y, ずらす量] の並び）も書く。
ずらす量は、どれも立ち絵の画素（＋が右）
構え（jack_stance。1＝コインを持つ手、2＝開いた手）は、立ち絵と同じ姿なので、arm も要らない
足すもの：opencv-python-headless（同じ模様を探すのに使う）"""
import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

import again
import turn

HERE = Path(__file__).resolve().parent
OUT = HERE / "turn_cells.json"
GUIDES = HERE.parent / "pose-guides"
sys.path[:0] = [str(GUIDES / "jack-attack/src"), str(GUIDES / "jack-moves/src")]
import attack_art                                            # noqa: E402
import damage_art                                            # noqa: E402
import stance                                                # noqa: E402

BACK = (150, 158, 160)
THIN, STAND = turn.WHO["jack"], again.thick()                # 体を太くする前と後の、立ち絵の設定
NOT = [[45, 385], [120, 520], [190, 540], [425, 780], [265, 800], [160, 880], [400, 900], [180, 1090], [500, 1070], [10, 780], [110, 940]]     # 腕・ひざから下・すそは、コマごとに形が違うので写さない（下で別に決める）
EDGE = [[328, 228], [336, 262], [352, 290], [375, 318], [392, 345], [408, 372], [430, 400], [452, 412]]      # 体と奥の腕の境目（立ち絵の画素）
ELBOW, FAR = 73, STAND["far"][0]["by"][0]                    # 手前のひじ（太くする前）と、奥の腕をずらす量（立ち絵の画素）
wide = lambda q: next(a[2] - b[2] for a, b in zip(STAND["move"], THIN["move"]) if b[:2] == q)
WIDE = wide([45, 385]), wide([190, 540])                     # 体を太くした分、手前のひじと手を後ろへもどす量。コマごとに手で書いた数（太くする前の量）に足す
el = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))
grow = lambda m, r: cv2.dilate(m.astype(np.uint8), el(r)) > 0
rgba = lambda o: np.dstack([o[..., :3] * 255 / np.maximum(o[..., 3:], 1e-3), o[..., 3]]).clip(0, 255).astype(np.uint8)


def cells(name, side=False):
    """コマの番号 → 絵（色に、すけ具合をかけてある）。side＝向きをそろえたあとの絵"""
    if name == "jack_stance":
        return {k + 1: stance.side(name, k + 1, stance.frame(k)) if side else stance.frame(k) for k in (0, 1)}
    kind, n = name.rsplit("_", 1)
    return {f: o for _, f, o in {"jack_attack": attack_art, "jack_damage": damage_art}[kind].cells(int(n), side)}


def flat(o):
    return (o[..., :3] + np.array(BACK) * (1 - o[..., 3:] / 255)).clip(0, 255).astype(np.uint8)


def marks(o, z):
    """模様の特ちょう（SIFT）。z 倍にして探し、人の外の物は捨てる"""
    g = cv2.cvtColor(flat(o), cv2.COLOR_RGB2GRAY)
    g = cv2.resize(g, None, fx=z, fy=z, interpolation=cv2.INTER_AREA if z < 1 else cv2.INTER_CUBIC)
    m = cv2.resize((cv2.erode(o[..., 3], np.ones((5, 5))) > 200).astype(np.uint8) * 255, g.shape[::-1], interpolation=cv2.INTER_NEAREST)
    k, d = cv2.SIFT_create(6000, contrastThreshold=.01, edgeThreshold=20).detectAndCompute(g, m)
    return np.float32([q.pt for q in k]) / z, d


class Follow:
    """立ち絵の点が、コマのどこに来るか。まわりの合った所だけで、向きと大きさを決める"""
    im = np.asarray(turn.source("jack")).astype(np.float32)
    im = np.dstack([im[..., :3] * im[..., 3:] / 255, im[..., 3]])
    P, D = marks(im, .7)

    def __init__(self, o):
        p, d = marks(o, 1.5)
        good = [a for a, b in cv2.BFMatcher().knnMatch(self.D, d, k=2) if a.distance < .85 * b.distance]
        self.a, self.b = np.float32([self.P[q.queryIdx] for q in good]), np.float32([p[q.trainIdx] for q in good])
        cv2.setRNGSeed(1)                                    # いつ動かしても、同じ結果にする
        self.M, i = cv2.estimateAffinePartial2D(self.a, self.b, method=cv2.RANSAC, ransacReprojThreshold=6, maxIters=5000)
        self.size, self.n = float(np.hypot(*self.M[:, 0])), int(i.sum())

    def __call__(self, q):
        q = np.array(q, float)
        ok = np.hypot(*(self.a @ self.M[:, :2].T + self.M[:, 2] - self.b).T) < 34
        for r in (90, 130, 190, 280):
            w = ok & (np.hypot(*(self.a - q).T) < r)
            if w.sum() < 8:
                continue
            N, i = cv2.estimateAffinePartial2D(self.a[w], self.b[w], method=cv2.RANSAC, ransacReprojThreshold=2.5, maxIters=3000)
            if N is not None and i.sum() >= 7 and i.sum() > .45 * w.sum() and .85 < np.hypot(*N[:, 0]) / self.size < 1.16 and abs(np.degrees(np.arctan2(N[1, 0], N[0, 0]))) < 35:
                return N @ [*q, 1]
        return self.M @ [*q, 1]


def scarf(o, at):
    """えりまきとベスト（くすんだ赤の所）。羽根と帽子のリボンは入れない"""
    a = np.maximum(o[..., 3], 1)
    r, g, b = (o[..., c] * 255 / a for c in range(3))
    m = (r - g > 38) & (b > g - 14) & (o[..., 3] > 120) & (np.arange(len(o))[:, None] > at([285, 250])[1] - 34)
    lab, n = nd.label(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, el(7)))
    return np.isin(lab, 1 + np.where(nd.sum(lab > 0, lab, range(1, n + 1)) > 40)[0])


def far_arm(o, at):
    """奥の腕：えりまきの右にある物。えりまきのわきには、立ち絵と同じように、上着の奥がわを細く残す"""
    on, red = o[..., 3] > 128, scarf(o, at)
    line = np.array([at(q) for q in EDGE])
    wall = cv2.polylines(np.zeros(on.shape, np.uint8), [np.int32(line)], False, 1, 3) > 0
    rest, neck, low = on & ~grow(red, 7) & ~wall, at([352, 228]), at([420, 470])

    def pick(m):
        lab, n = nd.label(m)
        ok = [i for i, s in enumerate(nd.find_objects(lab), 1) if s[1].start > neck[0] - 14 and s[0].start < low[1] and (lab == i).sum() >= 400]
        return lab == max(ok, key=lambda i: (lab == i).sum()) if ok else None

    arm = pick(rest)
    for r in (3, 5, 7):                                      # あごや帽子と細い所でつながっている時は、細らせて切りはなす
        if arm is None:
            thin = cv2.erode(rest.astype(np.uint8), el(r)) > 0
            arm = pick(thin)
            if arm is not None:
                arm = rest & (nd.distance_transform_edt(~arm) < nd.distance_transform_edt(~(thin & ~arm)))
    if arm is None:
        return None
    near = nd.distance_transform_edt(~arm)
    arm |= (near < 14) & (near < nd.distance_transform_edt(~(on & ~arm & (~wall | grow(red, 7)))))      # ふちのぼけは、近い方へ分ける
    # えりまきのわきに残す幅は、腕の下のはしへ向かって細くしていく（段が付かないように）
    yy, xx = np.mgrid[0:len(o), 0:o.shape[1]]
    hold, y1 = grow(red, 5), np.where(arm & (np.abs(xx - np.interp(yy, line[:, 1], line[:, 0])) < 6))[0].max()
    edge = np.array([max(np.where(h & (np.arange(len(h)) < x + 12))[0], default=0) for h, x in zip(hold, np.interp(range(len(o)), line[:, 1], line[:, 0]))])
    keep = edge + (np.interp(range(len(o)), line[:, 1], line[:, 0]) - edge).clip(0) * ((y1 - np.arange(len(o))) / 30).clip(0, 1)
    arm |= (yy > line[0, 1]) & (yy < line[-1, 1] + 8) & (xx > keep[:, None]) & ~hold & (near < 30)
    c, _ = cv2.findContours(arm.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return cv2.approxPolyDP(max(c, key=len), .7, True)[:, 0].tolist()


def setting(o, arm=None, rear=0, sole=0, back=FAR, more=()):
    """1コマの設定。arm＝手前のひじと手（書かなければ、立ち絵と同じ姿）、rear・sole＝後ろ足のまん中の x と、足の裏の y"""
    at = Follow(o)
    k = at.size
    if not arm:                                              # 足の裏だけは、動かさない（コマと入れかわるときに、すべって見えないように）
        return finish(o, at, [[*at(q[:2]), 0 if q[1] > 1000 else q[2] * k] for q in STAND["move"]])
    pts = [[*at(q[:2]), q[2] * k] for q in STAND["move"] if q[:2] not in NOT]
    el_, hand = arm[0], [*arm[1][:2], arm[1][2] + WIDE[1]] if len(arm) > 1 else None
    much = (el_[2] if len(el_) > 2 else ELBOW) + WIDE[0]
    if len(el_) > 2:                                         # 折りたたんだ腕の後ろにかくれた、肩の点は使わない
        a, b = np.array(el_[:2], float), np.array(hand[:2], float)
        off = lambda q: np.hypot(*(a + (b - a) * np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1) - q))
        pts = [q for q in pts if off(np.array(q[:2])) > 24]
    pts += [[*el_[:2], much * k], *([x, y, v * k] for x, y, v in more)]
    if hand:
        pts += [[hand[0], hand[1], hand[2] * k], [el_[0] * .45 + hand[0] * .55, el_[1] * .45 + hand[1] * .55, (much * .35 + hand[2] * .65) * k]]
    # 足は動かさない。すそは少しだけ
    on = o[..., 3] > 128
    ys, xs = np.where(on)
    f = (ys > sole - 110) & (xs > rear + 60)
    fy = ys[f & (xs > np.percentile(xs[f], 40))].max()
    fx = xs[f & (ys > fy - 24)]
    pts += [[rear, sole - 4, 0], [rear - 20, sole - 18, 0], [rear + 22, sole - 10, 0], [fx.min(), fy - 6, 0], [fx.max(), fy - 10, 0], [(fx.min() + fx.max()) / 2, fy - 60, -1]]
    m = (ys > sole - 190 * k / .448) & (ys < sole - 95 * k / .448)
    i = np.argmin(np.where(m, xs, 999))
    gy, gx = np.where((o[..., 1] > o[..., 0] + 6) & on & (np.arange(o.shape[1]) < rear + 20))
    j = gy.argmax()
    return finish(o, at, [*pts, [xs[i], ys[i], 20 * k], [gx[j], gy[j], 14 * k]], back)


def finish(o, at, pts, back=FAR):
    k = at.size
    w = {"size": round(k + .1, 3), "move": [[round(float(v), 1) for v in p] for p in pts]}
    area = far_arm(o, at) if back else None
    if area:
        w["far"] = [{"by": [round(back * k, 1), 0], "area": area}]
    print(f"  合った所 {at.n}、大きさ {k:.3f}、奥の腕 {'あり' if area else 'なし'}")
    return w


def look(names, to, conf):
    row = []
    for n in names:
        for f, o in cells(n).items():
            w = conf[n][str(f)]
            a, b = (Image.new("RGB", (o.shape[1] + 2 * turn.PAD, o.shape[0]), BACK) for _ in range(2))
            im = Image.fromarray(rgba(o))
            a.paste(im, (turn.PAD, 0), im)
            r = turn.turned(im, w)
            b.paste(r, (0, 0), r)
            d = ImageDraw.Draw(a)
            for p in w.get("far", []):
                d.line([(x + turn.PAD, y) for x, y in [*p["area"], p["area"][0]]], fill=(0, 60, 255), width=2)
            for x, y, v in w["move"]:
                d.line((x + turn.PAD, y, x + v + turn.PAD, y), fill=(255, 0, 0), width=2)
                d.ellipse((x + turn.PAD - 3, y - 3, x + turn.PAD + 3, y + 3), fill=(255, 255, 0), outline=(0, 0, 0))
            d.text((4, 4), f"{n} {f}", fill=(0, 0, 0))
            row += [a, b]
    k, (w, h) = 8, row[0].size
    c = Image.new("RGB", (k * w, -(-len(row) // k) * h))
    for i, a in enumerate(row):
        c.paste(a, (i % k * w, i // k * h))
    c.save(to)


def dump(conf):
    """1コマを1行で書く（直した所が、差分で分かるように）"""
    one = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    return "{\n" + ",\n".join(f' "{n}": {{\n' + ",\n".join(f'  "{f}": {one(w)}' for f, w in c.items()) + "\n }" for n, c in conf.items()) + "\n}\n"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("names"), p.add_argument("--look")
    o = p.parse_args()
    names, conf = o.names.split(","), json.loads(OUT.read_text())
    if o.look:
        return look(names, o.look, conf)
    for name in names:
        print(name)
        c, art = conf.setdefault(name, {}), {"jack_attack": attack_art, "jack_damage": damage_art}.get(name.rsplit("_", 1)[0])
        for f, im in cells(name).items():
            hand = {q: v for q, v in c.get(str(f), {}).items() if q in ("arm", "back", "more")}      # 手で書いた所は、残す
            foot = {"rear": art.REAR[int(name[-1])][f - 1], "sole": art.SOLE[int(name[-1])][f - 1]} if art else {}
            c[str(f)] = {**hand, **setting(im, **hand, **foot)}
    OUT.write_text(dump(conf))


if __name__ == "__main__":
    main()
