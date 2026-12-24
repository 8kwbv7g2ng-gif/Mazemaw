"""ヴィオの待機を、ゲームに入れる形で書き出す。動かすのは src/client/vio.ts（idle_rig.py の draw() と同じ計算を、毎こま行う）。

使い方：python3 Tools/character-src/vio/idle_export.py
　src/client/art/vio_idle.webp＝部品の絵を1枚にまとめたもの、vio_idle.json＝部品の場所・目印・何秒に何をするか、vio.webp＝1枚の立ち絵（顔の丸い絵と、動かせない端末で使う）
動きの速さや目印は idle_rig.py、呼吸の大きさは idle_preview.py で直し、ここを流し直す。ゲーム側に同じ数を書かない
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

import idle_preview as film
import idle_rig as rig

ART = rig.HERE.parents[2] / "src/client/art"
K = 2                                  # 絵の画素を、何分の1にするか。舞台では背が約138なので、半分でも3倍以上の細かさがある
WIDE, GAP = 512, 3                     # まとめた絵の幅と、部品の間のすき間
GLOW, GLOW_BLUR, GLOW_ALPHA = "#ffab4a", 10, .55       # 1枚の立ち絵に焼きこむ、うすい光（ほかのキャラの絵と同じ作り方。tools/make-hero-art.py）


def shape(alpha):
    """形だけの部品（色は使わない）"""
    return np.concatenate([np.zeros((*alpha.shape[:2], 3), np.float32), alpha.reshape(*alpha.shape[:2], 1) * 255], -1)


def parts():
    r, d = rig, np.hypot(rig.XX - rig.EA[0], rig.YY - rig.EA[1])
    near = r.ss(30, 10, d)[..., None]                     # 引き出し終わるときに、体のうしろへ回る、ひじのまわり
    out = {"body": r.BODY, "eyes": r._ahead * r.EYES, "rolls": r.ROLLS, "under": shape(1 - r.UNDER), "right_b": r.RIGHT["b"], "right_c": r.RIGHT["c"]}
    for k in "123abc":
        out |= {"arm_" + k: r.ARM[k], "front_" + k: r.ARM[k] * r.FRONT[k]}
    for k in "rabc":
        out["map_" + k] = r.MAP[k]
    out["swing"] = r.ARM["3"] * np.maximum(r.FRONT["3"], r.ss(0, 30, r.E3[1] - r.YY)[..., None])
    out["turned"], out["bare"] = r.TURNED, r.ARM["a"] * (1 - near)
    out["upper"] = r.upper_arm(*UPPER)
    return out


UPPER = (rig.vec(372, 322), rig.vec(396, 422))            # 二の腕は、この長さで1枚描いておき、ゲームでは肩とひじに合わせて伸び縮みさせる


def crop(im):
    """絵のある所だけを、K の倍数の位置で切り取って縮める。返すのは、絵と、もとの絵の中の左上"""
    ys, xs = np.nonzero(im[..., 3] > 1)
    x0, y0, x1, y1 = (max(0, xs.min() // K * K - K), max(0, ys.min() // K * K - K), min(rig.W, (xs.max() // K + 2) * K), min(rig.H, (ys.max() // K + 2) * K))
    c = im[y0:y1, x0:x1]
    return c.reshape((y1 - y0) // K, K, (x1 - x0) // K, K, 4).mean((1, 3)), int(x0), int(y0)


def picture(im):
    return Image.fromarray(im.clip(0, 255).round().astype(np.uint8), "RGBa").convert("RGBA")


def atlas():
    cut = {k: crop(v) for k, v in parts().items()}
    x = y = row = 0
    spot = {}
    for k in sorted(cut, key=lambda k: -cut[k][0].shape[0]):          # 背の高い順に、左から並べる
        h, w = cut[k][0].shape[:2]
        if x + w > WIDE:
            x, y, row = 0, y + row + GAP, 0
        spot[k], x, row = (x, y), x + w + GAP, max(row, h)
    sheet = Image.new("RGBA", (WIDE, y + row))
    for k, (im, _, _) in cut.items():
        sheet.paste(picture(im), spot[k])
    return sheet, {k: [*spot[k], im.shape[1], im.shape[0], x0, y0] for k, (im, x0, y0) in cut.items()}


def still():
    """1枚の立ち絵。260×380 の枠（1あたり2画素）に、ほかのキャラと同じくらいの大きさで置く"""
    im, ox, oy = film.still(0, 0)
    im = im.convert("RGBA")
    z = 649 / (im.getbbox()[3] - im.getbbox()[1])                      # 前の絵の背（649画素）に合わせる
    im = im.resize((round(im.width * z), round(im.height * z)), Image.Resampling.LANCZOS)
    c, (l, t, r, b) = Image.new("RGBA", (520, 760)), im.getbbox()
    c.alpha_composite(im.crop((l, t, r, b)), (round(260 - (l + r) / 2 + l), 714 - (b - t)))
    g = Image.new("RGBA", c.size, GLOW)
    g.putalpha(c.getchannel("A").filter(ImageFilter.GaussianBlur(GLOW_BLUR)).point(lambda v: int(v * GLOW_ALPHA)))
    g.alpha_composite(c)
    return g


def numbers(places):
    r, near = rig, lambda v: np.round(np.asarray(v, float), 2).tolist()
    marks = lambda d: {k: near(v) for k, v in d.items()}
    return dict(
        k=K, foot=r.FOOT, parts=places,
        map=marks(r.MARK), up=marks(r.UP), low=marks(r.LOWER), right=marks(r.RIGHT_MARK), rolls=marks(r.ROLL_MARK),
        elbow3=near(r.E3), elbowA=near(r.EA), hip=near(r.HIP), hipTurn=r.HIP_TURN, aim3=round(float(r.AIM3), 3), aimA=round(float(r.AIMA), 3), upper=near(UPPER),
        loop=r.LOOP, read=r.READ, breath=film.BREATH, wind=film.WIND, size=film.SIZE, live=[film.RISE, film.CHEST, film.FEATHER, film.HAIR, film.HEM],
        t={k.lower(): list(getattr(r, k)) for k in ("DOWN", "REACH", "PULL", "LIFT", "UNDERHAND", "BOTH", "APART", "BACK", "SINK", "STOW", "LEAVE", "RAISE", "PUSH")},
    )


if __name__ == "__main__":
    sheet, places = atlas()
    sheet.save(ART / "vio_idle.webp", quality=88, method=6)
    data = numbers(places) | {"sheet": list(sheet.size)}
    (ART / "vio_idle.json").write_text("{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in data.items()) + "\n}\n", encoding="utf-8")
    still().save(ART / "vio.webp", quality=82, method=6)
    for f in ("vio_idle.webp", "vio_idle.json", "vio.webp"):
        print(f, (ART / f).stat().st_size)
    print("まとめた絵", sheet.size, "部品", len(places))
