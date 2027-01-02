"""立ち絵の答え・2回目（2026-12-25）の、ジャックの体を太くした絵を作る。ほかの人の直しは README.md の「答えに合わせた直し・2回目」「3回目」
python3 again.py        ジャックの体（胴・腕・脚）を、横に太くする。顔・帽子・金貨の手は変えない
書き先は Tools/character-src/redraw/jack.webp。戦いの動きのコマも、同じ太さにそろえる（turn_cells.py が thick() を読む）"""
import copy
import json

import numpy as np
from scipy.interpolate import RBFInterpolator

import ideas
import turn

BOOK = json.loads((ideas.HERE / "again.json").read_text())


def thick():
    """turn.json の「ずらす量」に、背中がわは左へ・胸がわは右へ、の分（again.json の thick）を足した、ジャックの設定"""
    v, w = BOOK["jack"], copy.deepcopy(turn.WHO["jack"])
    p = np.array(v["thick"], float)
    more = RBFInterpolator(p[:, :2], p[:, 2], kernel="thin_plate_spline")
    at = np.array(w["move"], float)
    add = more(np.c_[at[:, 0] + at[:, 2] + 20, at[:, 1]]) * v["power"]
    w["move"] = [[int(x), int(y), int(round(d + k))] for (x, y, d), k in zip(at, add)]
    w["far"][0]["by"] = v["far"]
    return w


def jack():
    """向きを変える前の絵から作り直す"""
    return turn.trim(turn.turned(turn.source("jack"), thick()))


def main():
    im = jack()
    im.save(ideas.SRC / "redraw/jack.webp", quality=90, method=6)
    print("jack", im.size)


if __name__ == "__main__":
    main()
