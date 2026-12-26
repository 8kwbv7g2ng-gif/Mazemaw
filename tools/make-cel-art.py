"""できた動きのこま（Tools/pose-guides/yuno/）を、ゲーム用に小さくして src/client/art/ に入れる。

使い方：python3 tools/make-cel-art.py   （Pillow・numpy・opencv-python-headless が要る）
もとの絵：frames.js（こまの一覧）・frames-*.webp。動きを直したら、もう一度流す
出力：yuno.webp（動かせない端末で出す1枚の絵。260×380 の枠の2倍）・yuno_<動き>.webp（こまを1枚に並べた物）・yuno_idle.webp（待機の1枚。どの動きも始まる、構えのこま）・yuno_cels.json
JSON の場所は、すべて小さくしたこまの画素。cut＝並べた絵の中の x・y・幅・高さと、こまの中の x・y。gem＝宝石、foot＝つえの下の端、feet＝足もと（すその左右の端）
"""
import json
import pathlib
import subprocess

import cv2
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, ART = ROOT / "Tools/pose-guides/yuno", ROOT / "src/client/art"
KEEP = .5          # 見本のこまの何倍にするか。戦闘の画面（800×450）の1画素に、絵の2.3画素が入る（PC の全画面でぼけない大きさ）
WIDE, GAP = 2304, 2          # 1枚の幅と、こまの間（となりの絵がにじまないように）。どの端末でも読めるように、縦も横も 4096 までに収める
QUALITY = 74
FLOOR = 488          # 床の高さ（小さくしたこまの画素）
MOVES = {"strike": "attack", "magic": "cast", "guard": "guard", "hurt": "damage"}          # 見本での名前と、ゲームでの名前（src/client/hero.ts の playHero）


def shrink(im, w, h):
    """すきとおった所の色がにじまないように、濃さを掛けてから小さくする"""
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA)
    a[..., :3] = np.where(a[..., 3:] > 0, a[..., :3] / np.maximum(a[..., 3:], 1) * 255, 0)
    return Image.fromarray(a.clip(0, 255).round().astype(np.uint8), "RGBA")


def save(im, name, quality=QUALITY):
    im.save(ART / name, "WEBP", quality=quality, method=6, alpha_quality=90)
    print(name, im.size, (ART / name).stat().st_size // 1024, "KB")


def read(file, name):
    """見本の .js から、値を読む"""
    return json.loads(subprocess.run(["node", "-e", f"const s=require('fs').readFileSync(process.argv[1],'utf8');console.log(JSON.stringify(new Function(s+';return {name}')()))", str(SRC / file)], capture_output=True, text=True, check=True).stdout)


def pack(move):
    """こまを、高い順に左から並べる"""
    sheets, shots = [Image.open(SRC / f).convert("RGBA") for f in move["files"]], move["shots"]
    small = []
    for s in shots:
        i, x, y, w, h, ox, oy = s["cut"]
        # 小さくした絵の画素の境目が、どのこまでも同じ所に来るようにそろえる（そろえないと、動かない所がこまごとにふるえる）
        step = round(1 / KEEP)
        l, t = ox // step * step, oy // step * step
        r, b = -(-(ox + w) // step) * step, -(-(oy + h) // step) * step
        cell = Image.new("RGBA", (r - l, b - t))
        cell.paste(sheets[i].crop((x, y, x + w, y + h)), (ox - l, oy - t))
        small.append((shrink(cell, (r - l) // step, (b - t) // step), l // step, t // step))
    x = y = row = 0
    cuts = [None] * len(shots)
    for n in sorted(range(len(shots)), key=lambda n: -small[n][0].height):
        im, l, t = small[n]
        if x + im.width > WIDE:
            x, y, row = 0, y + row + GAP, 0
        cuts[n] = [x, y, im.width, im.height, l, t]
        x, row = x + im.width + GAP, max(row, im.height)
    out = Image.new("RGBA", (WIDE, y + row))
    for (im, _, _), c in zip(small, cuts):
        out.paste(im, (c[0], c[1]))
    assert max(out.size) <= 4096, "大きすぎて、読めない端末がある"
    feet = np.array([hem(im, l, t) for im, l, t in small])
    pad = np.pad(feet, ((3, 3), (0, 0)), "edge")          # 影がこまごとにふるえないように、前後3こまでならす
    return out, cuts, small[0], np.mean([pad[i:i + len(feet)] for i in range(7)], 0).round(1).tolist()


def hem(im, l, t):
    """床の近くに絵がある所の、左右の端。足もとの影を置く"""
    a = np.asarray(im)[..., 3]
    on = np.flatnonzero((a[max(0, FLOOR - 22 - t):] > 128).sum(0) >= 4)
    return (l + int(on[0]), l + int(on[-1])) if len(on) else (l, l + im.width)


def still(move):
    """動かせない端末で出す、1枚の絵。ほかのキャラと同じ 260×380 の枠（2倍の細かさ）に、足もとを床の高さ（352）にそろえて置く"""
    i, x, y, w, h, _, _ = move["shots"][0]["cut"]
    im = Image.open(SRC / move["files"][i]).convert("RGBA").crop((x, y, x + w, y + h))
    k = 690 / h
    im, out = shrink(im, round(w * k), 690), Image.new("RGBA", (520, 760))
    out.paste(im, (220 - round(im.width * .4), 14))
    return out


def once(move):
    """見本の「続けて受ける」分を省く。ゲームでは、敵が何体いても同時に攻撃してくるので、受けるのは1回（2回目からのこまを抜いて、後ろを詰める）"""
    a, b = move.pop("again", 0), move.pop("loop", 0)
    if not b:
        return move
    cut = b - a
    shots = [{**s, "at": round(s["at"] - (cut if s["at"] >= b - .001 else 0), 4)} for s in move["shots"] if not a - .001 < s["at"] < b - .001]
    return {**move, "shots": shots, "end": round(move["end"] - cut, 4), "back": round(move["back"] - cut, 4)}


def main():
    frames, data = read("frames.js", "FRAMES"), {"moves": {}}
    small = lambda p: [round(v * KEEP, 1) for v in p]
    for name in MOVES:
        move = once(frames[name])
        out, cuts, first, feet = pack(move)
        save(out, f"yuno_{name}.webp")
        data["moves"][MOVES[name]] = {**{k: v for k, v in move.items() if k not in ("files", "shots")}, "size": list(out.size), "shots": [{"at": s["at"], "cut": c, "gem": small(s["gem"]), "foot": small(s["foot"]), "feet": f} for s, c, f in zip(move["shots"], cuts, feet)]}
        if name == "strike":
            save(still(move), "yuno.webp", 90)
            im, l, t = first
            idle = Image.new("RGBA", (im.width + 4, im.height + 4))
            idle.paste(im, (2, 2))
            save(idle, "yuno_idle.webp", 90)
            data["idle"] = {"at": [l - 2, t - 2], "size": list(idle.size), "gem": small(move["shots"][0]["gem"])}
    (ART / "yuno_cels.json").write_text(json.dumps(data, separators=(",", ":")).replace('},{"at"', '},\n{"at"') + "\n")


if __name__ == "__main__":
    main()
