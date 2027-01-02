"""太くした体（parts/<id>.json の fat）の立ち絵を、部品を重ねて作る
python3 Tools/puppet/stand.py <id> [前の絵と並べた見本.png]  → Tools/character-src/redraw/<id>_wide.webp
重ねる順番と、もとの立ち絵をそのまま使う所（太くしない頭など）は、parts/<id>.json の stand に書く。できたら Tools/draw-stand/game.py で、ゲームの立ち絵にする"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

import layers


def main():
    who = sys.argv[1]
    spec, art, res = layers.pieces(who)
    stand = spec["stand"]
    w, h = art.width + stand.get("wider", 0), art.height
    out = np.zeros((h, w, 4), np.float32)
    for n in stand["order"]:
        one, (x, y), z = res[n]
        x, y = x + z[0], y + z[1]
        ph, pw = one.shape[:2]
        x0, y0, x1, y1 = max(0, x), max(0, y), min(w, x + pw), min(h, y + ph)
        rest = one[..., 3].copy()
        rest[y0 - y:y1 - y, x0 - x:x1 - x] = 0
        if rest.max() > 8:
            print("紙からはみ出している：", n, (x, y, x + pw, y + ph))
        out[y0:y1, x0:x1] = layers.over(one[y0 - y:y1 - y, x0 - x:x1 - x], out[y0:y1, x0:x1])
    # 太くしない所（帽子・顔など）は、もとの立ち絵をそのまま重ねる（部品どうしの、つぎ目が出ない）
    labs = {k: np.asarray(Image.open(layers.SRC / "parts" / f"{who}_{k}.png")) for k in ("over", "body")}
    ids = {k: [i + 1 for i, n in enumerate(spec[k]) if n in stand["same"]] for k in labs}
    on = np.isin(labs["over"], ids["over"]) | ((labs["over"] == 0) & np.isin(labs["body"], ids["body"]))
    some = (labs["over"] > 0) | (labs["body"] > 0)
    on = on[tuple(nd.distance_transform_edt(~some, return_distances=False, return_indices=True))]
    a = np.asarray(art).astype(np.float32)
    k = nd.gaussian_filter(on.astype(np.float32), .7)[..., None]
    out[:, :art.width] = layers.over(np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3:]]) * k, out[:, :art.width])
    al = np.maximum(out[..., 3:], 1)
    new = Image.fromarray(np.dstack([np.where(out[..., 3:] > 0, out[..., :3] * 255 / al, 0), out[..., 3]]).clip(0, 255).round().astype(np.uint8), "RGBA")
    new.save(layers.SRC / "redraw" / f"{who}_wide.webp", quality=95, method=6, exact=True)
    print(new.size, new.getbbox())
    if len(sys.argv) > 2:
        both = Image.new("RGBA", (art.width + w, h), (150, 140, 158, 255))
        both.alpha_composite(art, (0, 0))
        both.alpha_composite(new, (art.width, 0))
        both.convert("RGB").save(sys.argv[2])


main()
