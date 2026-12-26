"""strike.py が使う絵を、立ち絵と同じ絵柄（太めの黒い輪郭線・細い斜線・なめらかな塗り）に塗り直す。ゲームには入らない
打撃の腕の6枚（strike.py の POSES）：Muse の絵からつえを外した物（fix_sheet.py の body）に、立ち絵のつえを、動きの中と同じ向きで持たせてから、絵を描くAIに塗り直させる。つえを外したままだと、指が欠けて、手の形がくずれる
腕を外した体（番号は 1）：立ち絵の、腕の下にかくれている所を、まわりの色でうめてから、しわや線をかき足させる
使い方：python3 src/ink.py ../../character-src/yuno 拡大のモデルのフォルダ 絵を描くモデルの場所 作業の場所 [番号,番号]   （用意は Tools/draw-stand/README.md。ほかに opencv-python-headless・ncnn が要る）
絵を描くモデルの場所を - にすると、作業の場所に残っている塗り直した絵で、仕上げだけをする
出力：Tools/character-src/repaint/yuno_arms.webp・yuno_arms.json（番号ごとの、並べた絵の中の範囲・こまの中の場所・両手の中心）。立ち絵（yuno_side.webp）は Tools/draw-stand/repaint.py が作る"""
import json, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from fix_sheet import HERE, INK, REF, SHEETS, body, kinds, mult, real_staff, spread, to_lab
import strike as S

ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "Tools/draw-stand"))
import repaint      # noqa: E402

SCALE, PAD, GREEN = 1104 / 1392, 56, (0, 200, 0)      # SCALE＝立ち絵を塗り直した時と同じ大きさ（線の太さがそろう）
LINE = 3      # 手の外がわの、黒い線の太さ
SAY = {"arm": {"mat": "a soft clean young face, short fluffy hair with fine strands, a thick fluffy white fur scarf, two small hands with neat fingers firmly gripping the staff, white fur cuffs, many deep folds in the layered robe and in the wide sleeves, an old stitched leather travel bag with a fluffy white fur ball on top, a gnarled wooden staff with wood grain",
               "col": "light brown hair, blue eyes, light skin, white robe and white sleeves with teal blue hems, teal blue inner robe, white fur scarf, brown leather bag, brown wooden staff"},
       "plain": {"mat": "a soft clean young face, short fluffy hair with fine strands, a thick fluffy white fur scarf, a plain white cloth bodice over the back and the side of the chest with soft folds that run down to the waist, a brown leather bag strap that runs across the waist, a layered teal blue apron over a long white skirt, the folds of the apron and of the skirt run in long unbroken lines from the waist down to the hem, an old stitched leather travel bag with a fluffy white fur ball on top",
                 "col": "light brown hair, blue eyes, light skin, white bodice, teal blue apron, white skirt with a teal blue hem, white fur scarf, brown leather bag and strap"}}
# 腕の下にかくれている体の形と、そのうち、かばんのひもから上（わき腹。塗り直した2番のわき腹をあてる）、あてる時の目印（ひもの上・下、前かけの切れ目の左・右）
SIDE = [(460, 1018), (672, 1018), (673, 1150), (671, 1200), (677, 1240), (693, 1272), (715, 1300), (737, 1328), (750, 1354), (754, 1400), (757, 1460), (540, 1460), (460, 1250)]
FLANK = [(450, 1010), (672, 1010), (672, 1238), (664, 1246), (606, 1318), (548, 1384), (500, 1390), (450, 1250)]
BAND = [(568, 1330), (738, 1330), (750, 1354), (754, 1400), (757, 1478), (706, 1470), (640, 1500), (570, 1482)]      # そでのかげが残っている所も、うめる
PANELS = [((-9, .385), (36, 104, 146)), ((.385, .545), (216, 208, 204)), ((.545, .83), (38, 112, 156)), ((.83, 9), (206, 204, 210))]      # うしろの前かけ・切れ目のスカート・前の前かけ・スカート [範囲, 色]
FOLDS = [(.385, 1.5), (.545, 1.5), (.83, 1.5), (.2, .8), (.66, .9), (.74, .7), (.92, .9)]      # 境目と、しわの線 [場所, 太さ]
SEAM = {1: [(655, 1235), (535, 1375), (585, 1450), (625, 1450)], 2: [(667, 1258), (572, 1385), (612, 1450), (690, 1450)]}
flat = lambda a, color: a[..., :3] + np.float32(color) * (1 - a[..., 3:] / 255)
clear = lambda a: np.dstack([np.where(a[..., 3:] > 0, a[..., :3] / np.maximum(a[..., 3:], 1) * 255, 0), a[..., 3]]).clip(0, 255).round().astype(np.uint8)


def one(i):
    """1枚の用意：体だけの絵（つえなし）と、つえだけの絵を、塗り直す大きさにして返す。どちらも同じ範囲"""
    sheet, k = S.POSES[i]
    art, at, up, low, _ = body((Path(sys.argv[1]) / SHEETS[sheet]["file"], SHEETS[sheet], SHEETS[sheet]["people"][k], sys.argv[2]))
    if i in S.DIRT:
        m = np.zeros(art.shape[:2], np.uint8)
        cv2.fillPoly(m, [(np.float32(S.DIRT[i]) - at).round().astype(np.int32)], 1)
        art[m > 0] = 0
    ys, xs = np.where(art[..., 3] > 60)
    x0, y0 = xs.min() + at[0] - PAD, ys.min() + at[1] - PAD
    w, h = (int(np.ceil((v.max() - v.min() + 2 * PAD) * SCALE / 16)) * 16 for v in (xs, ys))
    put = lambda a, m: cv2.warpAffine(cv2.GaussianBlur(a, (0, 0), .4), np.float32(m), (w, h), flags=cv2.INTER_CUBIC).clip(0, 255)
    move = lambda turn, of, to: np.hstack([turn, (np.float32(to) - turn @ np.float32(of))[:, None]])
    man = put(art, SCALE * move(np.eye(2), (0, 0), at - np.float32([x0, y0])))
    lean, grab = np.arctan2(up[0] - low[0], low[1] - up[1]), (up + low) / 2
    staff, _, grip, _ = real_staff()
    rod = put(S.cut_staff(staff, grip, lean), SCALE * move(np.float32([[np.cos(lean), -np.sin(lean)], [np.sin(lean), np.cos(lean)]]), grip, grab - np.float32([x0, y0])))
    return i, man, rod, {"at": [float(x0), float(y0)], "up": up.tolist(), "low": low.tolist()}


def even(f, w):
    """w の中の色だけをならして、外へも広げる。遠い所ほど、全体の平均の色に近い"""
    out = (f * w[..., None]).sum((0, 1)) / w.sum()
    for r in (90, 40, 16, 6):
        near = cv2.GaussianBlur(w, (0, 0), r)
        k = np.clip(near * 4, 0, 1)[..., None]
        out = out * (1 - k) + cv2.GaussianBlur(f * w[..., None], (0, 0), r) / np.maximum(near, 1e-5)[..., None] * k
    return out


def plain(arms):
    """腕を外した体の用意。arms＝塗り直した腕（2番を使う）"""
    stand, hide, muse, area = S.make_parts(arms)
    solid = ((muse[2][..., 3] > 250) & (cv2.dilate(area(S.ARM[2])[..., 0], np.ones((5, 5), np.uint8)) < .02)).astype(np.float32)
    patch = muse[2] * solid[..., None] + np.dstack([spread(muse[2][..., :3], solid, (3, 8, 20, 60)), np.full((S.h, S.w), 255, np.float32)]) * (1 - solid[..., None])
    marks = lambda i: np.vstack([S.body_marks(S.MARKS[i]), np.float32(S.FRONT[i] + SEAM[i])])
    where = S.field(marks(1), marks(2))
    patch = cv2.remap(patch, where, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 255)
    # ひもから下：下に見えている、前かけとスカートの境目を、体の前の線にそって、お腹へのばす
    place = lambda a: cv2.warpAffine(cv2.GaussianBlur(mult(a), (0, 0), .7), np.float32([[S.Z, 0, S.O[0] * S.Z], [0, S.Z, S.O[1] * S.Z]]), (S.w, S.h))
    front = np.float32([p for p in SIDE if p[0] > 660 and p[1] < 1459] + S.FRONT[1][1:]) * S.Z
    u = (S.xx - 470 * S.Z) / (np.interp(S.yy, front[:, 1], front[:, 0]) - 470 * S.Z)      # うしろ 0 〜 前 1
    cloth = np.full((S.h, S.w, 4), 255, np.float32)
    for (l, r), color in PANELS:
        cloth[(u >= l) & (u < r), :3] = color
    for l, thick in FOLDS:
        cloth[..., :3] *= 1 - .92 * np.clip(thick - np.abs(u - l) * 170, 0, 1)[..., None]
    flank, band = area(FLANK, .8), area(BAND, 2)
    low = np.maximum(hide, band)
    man = stand * (1 - low) + (cloth * (1 - flank) + patch * flank) * np.maximum(area(SIDE), np.float32(band > .01)) * low
    head = place(REF) * area([(300, 600), (720, 600), (720, 930), (650, 948), (610, 975), (520, 960), (300, 930)])
    man = man * (1 - head[..., 3:] / 255) + head
    # 仕上げの色（hue）：うめた時の色は平らで、下に見えている布との境目が出る。見えている同じ布（白・青）の色を、なめらかに広げておきかえる
    rgb = man[..., :3] / np.maximum(man[..., 3:], 1) * 255
    lab, new = to_lab(rgb), ((low > .5) & ~((flank > .5) & (cv2.remap(solid, where, None, cv2.INTER_LINEAR) > .5)[..., None]))[..., 0] & (man[..., 3] > 250)
    kind, hue, blend = kinds(lab), rgb.copy(), cv2.GaussianBlur(new.astype(np.float32), (0, 0), 2)[..., None]
    for k, light in ((0, 62), (1, 28)):
        on = (kind[..., k] > .7) & (lab[..., 0] > light) & (man[..., 3] > 250)
        was, want = (even(rgb, (on & part).astype(np.float32)) for part in (new, ~new))
        hue += rgb * (((want + 6) / (was + 6)).clip(.4, 2.5) - 1) * blend * cv2.GaussianBlur(kind[..., k].astype(np.float32), (0, 0), 1)[..., None]
    hue = np.dstack([hue.clip(0, 255) * man[..., 3:] / 255, man[..., 3]])
    ys, xs = np.where(man[..., 3] > 60)
    k = SCALE / S.Z
    x0, y0 = xs.min() - PAD * S.Z, ys.min() - PAD * S.Z
    w, h = (int(np.ceil(((v.max() - v.min()) * k + 2 * PAD * SCALE) / 16)) * 16 for v in (xs, ys))
    man, hue = (cv2.warpAffine(a, np.float32([[k, 0, -x0 * k], [0, k, -y0 * k]]), (w, h), flags=cv2.INTER_CUBIC).clip(0, 255) for a in (man, hue))
    return 1, man, np.zeros_like(man), {"at": [float(x0 / S.Z), float(y0 / S.Z)], "up": [790., 1185.], "low": [782., 1285.]}, hue


def finish(man, rod, im, i):
    """塗り直した絵を切り抜いて、つえを外す。つえの帯では、もとの手の形（と、その外の黒い線の分）だけを残す"""
    on = lambda a, v, r: cv2.dilate((a[..., 3] > v).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)) > 0
    return repaint.tone(clear(man), im, repaint.SET["who"]["yuno"], drop=on(rod, 20, 5) & ~on(man, 120, LINE))


def main():
    model, work = sys.argv[3], Path(sys.argv[4])
    work.mkdir(parents=True, exist_ok=True)
    who = [int(v) for v in sys.argv[5].split(",")] if len(sys.argv) > 5 else [i for i, p in S.POSES.items() if p] + [1]
    cv2.setNumThreads(1)
    path = lambda i, end="": work / f"yuno_arm_{i}{end}.png"
    if model != "-":
        import draw      # 絵を描く部品は重いので、要るときだけ読む
        emb = draw.read(model, {k: repaint.SET["text"].replace("{mat}", v["mat"]).replace("{col}", v["col"]).replace("{bg}", "green") for k, v in SAY.items()})
        pipe = draw.pipe(model)

    def paint(i, man, rod, where, hue=None):
        """1枚を塗り直して、仕上げる"""
        Image.fromarray(flat(rod * (1 - man[..., 3:] / 255) + man, GREEN).clip(0, 255).astype(np.uint8)).save(path(i))
        if model != "-" and not path(i, "_new").exists():
            t, im = time.time(), Image.open(path(i)).convert("RGB")
            draw.run(pipe, [im], emb["plain" if i == 1 else "arm"], im.width, im.height, 1).save(path(i, "_new"))
            print(i, im.size, round(time.time() - t), "秒", flush=True)
        return finish(man if hue is None else hue, rod, Image.open(path(i, "_new")), i), where

    with ProcessPoolExecutor(4) as pool:
        ready = list(pool.map(one, [i for i in who if i > 1]))
    made = {r[0]: paint(*r) for r in ready}
    if 1 in who:
        made[1] = paint(*plain({i: (mult(a.astype(np.float32)), 1 / SCALE, *(np.float32(q[k]) for k in ("at", "up", "low"))) for i, (a, q) in made.items()}))
    sheet, info, x = Image.new("RGBA", (sum(a.shape[1] for a, _ in made.values()), max(a.shape[0] for a, _ in made.values()))), {"scale": SCALE}, 0
    for i, (a, where) in made.items():
        sheet.paste(Image.fromarray(a), (x, 0))
        info[i] = {"cut": [x, 0, a.shape[1], a.shape[0]], **{k: [round(q, 2) for q in v] for k, v in where.items()}}
        x += a.shape[1]
    sheet.save(INK / "yuno_arms.webp", quality=93, method=6)
    (INK / "yuno_arms.json").write_text(json.dumps(info) + "\n")
    print(sheet.size, list(info)[1:])


if __name__ == "__main__":
    main()
