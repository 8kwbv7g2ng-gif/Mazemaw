"""Muse の動きの絵を、立ち絵（0_yuno_side.png）にそろえる。ゲームには入らない
Muse は動きの絵になると、頭と服を大きく・色をうすく描き、つえの長さやかぎの向きも1人ずつ変えてしまう。そこで、
1. つえを外す  2. 横を8割に細くし、背の高さと色を立ち絵に合わせる  3. 立ち絵の本物のつえを、両手を通る線の上に持たせる
使い方：python3 src/fix-sheet.py ../../character-src/yuno モデルのフォルダ   （numpy・Pillow・opencv-python-headless・ncnn が要る）→ frames-*.webp と frames.js
絵が届くたびに、SHEETS に1人ずつの数字（手の場所など）を足す。約25秒"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent.parent
# box＝体の入る範囲 [左, 上, 右, 下]、up・low＝上の手・下の手の中心、rod＝Muse のつえの線（2点）、face＝顔の右の端（ここより左は、つえではない）、top＝頭の上の高さ（つえの線が頭の上に残るときだけ書く）、foot＝うしろ足の先の x（書かなければ、いちばん下の行から探す）。tall＝まっすぐ立ったときの、足から頭の上までの高さ、thin＝横の細さ、tail＝手より下にも Muse のつえがあるか
SHEETS = {
    "strike-1": {"file": "side_1b_strike.jpg", "tall": 348, "thin": 1, "tail": True, "at": [.03, .06, .095, .13, .18, .21, .24, .27], "name": ["振りかぶる"] * 4 + ["いちばん上"] + ["振り出す"] * 3, "people": [
    dict(box=(158, 200, 326, 541), up=(297, 254), low=(310, 278), rod=((288, 236), (320, 296)), face=256, foot=191),
    dict(box=(659, 194, 834, 541), up=(770, 215), low=(790, 237), rod=((748, 190), (809, 259)), face=736, foot=714),
    dict(box=(1167, 183, 1339, 541), up=(1278, 205), low=(1298, 226), rod=((1255, 181), (1318, 247)), face=1244, foot=1219),
    dict(box=(1667, 174, 1856, 541), up=(1768, 194), low=(1789, 211), rod=((1741, 172), (1812, 230)), face=1745, foot=1735),
    dict(box=(196, 747, 369, 1100), up=(296, 767), low=(317, 783), rod=((270, 747), (340, 801)), face=273, top=762, foot=249),
    dict(box=(684, 752, 846, 1100), up=(801, 774), low=(819, 800), rod=((783, 749), (835, 822)), face=763, foot=725),
    dict(box=(1150, 762, 1320, 1100), up=(1296, 785), low=(1302, 809), rod=((1290, 759), (1310, 838)), face=1245, foot=1186),
    dict(box=(1571, 774, 1820, 1100), up=(1799, 813), low=(1790, 835), rod=((1810, 786), (1748, 943)), face=1743, foot=1642)]},
    "strike-2": {"file": "side_2_strike.jpg", "tall": 425, "thin": 1, "tail": False, "at": [.30, .33, .39, .51, .615, .68], "name": ["振り下ろす", "当たる", "はね返る", "こわくて動けない", "こわくて動けない", "つえを上げ始める"], "people": [
    dict(box=(143, 194, 396, 566), up=(372, 264), low=(358, 283), rod=((394, 235), (358, 283)), face=344, foot=195),
    dict(box=(780, 192, 1047, 566), up=(1041, 319), low=(1006, 322), rod=((1075, 318), (1006, 322)), face=975, foot=831),
    dict(box=(1430, 194, 1699, 566), up=(1684, 310), low=(1650, 317), rod=((1720, 303), (1650, 317)), face=1625, foot=1481),
    dict(box=(141, 744, 403, 1115), up=(393, 869), low=(358, 874), rod=((430, 863), (358, 874)), face=331, foot=191),
    dict(box=(788, 742, 1047, 1115), up=(1042, 866), low=(1007, 870), rod=((1080, 861), (1007, 870)), face=981, foot=839),
    dict(box=(1434, 742, 1695, 1115), up=(1688, 856), low=(1652, 862), rod=((1725, 849), (1652, 862)), face=1623, foot=1484)]}}
W, H, FOOT, HALF = 1800, 1980, (460, 1950), .6      # 1こまの大きさと、うしろ足の先を置く所（立ち絵の画素）。HALF＝しまう時の縮め方
REF = np.asarray(Image.open(HERE / "0_yuno_side.png")).astype(np.float32)
STAND = (295, 1429, 1237)      # 立ち絵の、うしろ足の場所（x, y）と、足から頭の上までの高さ
soft = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1))
to_lab = lambda c: cv2.cvtColor((c / 255).clip(0, 1).astype(np.float32), cv2.COLOR_RGB2LAB)
mult = lambda i: np.dstack([i[..., :3] * i[..., 3:] / 255, i[..., 3]])


def spread(f, w0, radii=(1.2, 3, 8, 30)):
    """w0 の中の値だけを使ってならし、外へも広げる"""
    out, left = np.zeros_like(f), np.ones(w0.shape, np.float32)
    for r in radii:
        w = cv2.GaussianBlur(w0, (0, 0), r)
        k = left * np.clip(w * 5, 0, 1)
        out += cv2.GaussianBlur(f * w0[..., None], (0, 0), r) / np.maximum(w, 1e-5)[..., None] * k[..., None]
        left -= k
    return out


def real_staff():
    """立ち絵のつえを1本まるごとの絵にする。手から下はかくれているので、手の上の木目を写して作る。返すのは、つえ・宝石・手の真ん中・かぎの先"""
    left, cut, end, gem_at = 485, 635, 1394, (727.8, 322.5)
    y, x = np.mgrid[0:cut, 545:REF.shape[1]]
    part = REF[:cut, 545:]
    jewel = ((x > gem_at[0] - 49) & (y > gem_at[1] - 81) & (y < gem_at[1] + 100))[..., None]
    staff = np.zeros((1500, 520, 4), np.float32)
    staff[:cut, 60:60 + part.shape[1]] = np.where(jewel, 0, part)
    rows = np.arange(452, cut)
    edge = np.float32([[f(np.where(REF[v, 545:700, 3] > 128)[0]) + 545 for f in (np.min, np.max)] for v in rows])
    edge = cv2.GaussianBlur(edge, (1, 0), sigmaX=.1, sigmaY=4)
    v, n = np.arange(cut - 30, end, dtype=np.float32), len(rows)
    thick = (edge[-30:, 1] - edge[-30:, 0]).mean()
    axis = np.interp(v, [cut - 30, 765, 984, end], [edge[-30:].mean(), 613, 608.6, 606])
    wide = np.interp(v, [cut - 30, 984, end - 40, end], [thick, thick * .92, thick * .74, thick * .66]) * (1 + .05 * np.sin(v / 37) + .04 * np.sin(v / 17.3 + 1))
    k = (n - 1 - (v - (cut - 30))) % (2 * (n - 1))      # 木目は、折り返しながら使う
    k = np.where(k > n - 1, 2 * (n - 1) - k, k)
    side = (np.arange(520, dtype=np.float32)[None] + left - axis[:, None]) / (wide[:, None] / 2)
    a, b = (np.interp(k, np.arange(n), edge[:, i])[:, None] for i in (0, 1))
    grain = cv2.remap(REF[..., :3], ((a + b) / 2 + np.clip(side, -.97, .97) * (b - a) / 2).astype(np.float32), np.repeat((k + rows[0])[:, None], 520, 1).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    tip, r = (end - v)[:, None], wide[-1] * .55
    limit = np.sqrt(np.clip(1 - np.clip((r - tip) / r, 0, 1) ** 2, 0, 1))      # 下の先は丸い
    ink = soft(.84, .99, np.abs(side) / np.maximum(limit, .05))[..., None]
    grain = (grain * (1 - ink) + np.float32([26, 17, 13]) * ink) * (1 - .35 * soft(120, 0, tip))[..., None]
    al, mix = np.clip((limit - np.abs(side)) * (wide[:, None] / 2) + .5, 0, 1) * 255, np.clip((v - (cut - 30)) / 30, 0, 1)[:, None, None]
    old = staff[cut - 30:end]
    old[..., :3] = np.where(old[..., 3:] > 0, old[..., :3] * (1 - mix) + grain * mix, grain)
    old[..., 3] = old[..., 3] * (1 - mix[..., 0]) + al * mix[..., 0]
    gem = np.where(jewel, part, 0)[238:414, 121:245]
    return mult(staff), mult(gem), np.float32([129.7, 730]), np.float32([242.8, 243])


def kinds(lab):
    """色の種類ごとの重み：白い布、青い布、茶（髪・かばん）、肌"""
    l, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    s = lambda v: 1 / (1 + np.exp(-np.clip(v, -40, 40)))
    blue = s(-(b + 11) / 2)
    skin = (1 - blue) * s((l - 74) / 2.5) * s((a - 7.5) / 1.2)
    brown = (1 - blue) * (1 - skin) * s((b - 15) / 2)
    return np.dstack([np.clip(1 - blue - skin - brown, 0, 1), blue, brown, skin])


def stats(lab, ok):
    w = kinds(lab)
    return [(v.mean(0), v.std(0)) for v in (lab[(w[..., i] > .7) & ok] for i in range(4))]


def enlarge(a, models):
    import ncnn
    net = ncnn.Net()
    net.opt.num_threads = 1
    net.opt.use_vulkan_compute = net.opt.use_winograd_convolution = net.opt.use_sgemm_convolution = net.opt.use_packing_layout = False
    net.opt.use_fp16_packed = net.opt.use_fp16_storage = net.opt.use_fp16_arithmetic = net.opt.use_bf16_storage = False
    model = next(Path(models).rglob("realesr-animevideov3-x4.param"))
    net.load_param(str(model))
    net.load_model(str(model.with_suffix(".bin")))
    e = net.create_extractor()
    data = np.ascontiguousarray(np.pad(a, ((12, 12), (12, 12), (0, 0)), "edge").transpose(2, 0, 1) / 255, np.float32)      # 名前を付けて残す。先に消えると絵がこわれる
    e.input("data", ncnn.Mat(data).clone())
    o = np.array(e.extract("output")[1]).transpose(1, 2, 0)[48:-48, 48:-48] * 255
    assert np.isfinite(o).all() and np.abs(cv2.resize(o, a.shape[1::-1], interpolation=cv2.INTER_AREA) - a).mean() < 6, "拡大した絵がこわれている"
    return o.clip(0, 255)


def body(job):
    """1人を切り抜き、つえを外して、立ち絵の大きさ・細さ・色にする"""
    file, s, p, models = job
    x0, y0, x1, y1 = p["box"]
    full = np.asarray(Image.open(file).convert("RGB")).astype(np.float32)
    back, sheet = np.median(full[:10].reshape(-1, 3), 0), full[y0:y1, x0:x1]
    al = 1 - np.clip((sheet[..., 1] - np.maximum(sheet[..., 0], sheet[..., 2]) - 8) / (back[1] - max(back[0], back[2]) - 30), 0, 1)
    y, x = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    l, a, b = cv2.split(to_lab(sheet))
    # つえを外す：手と布は残し、つえの線の近くの茶色と線だけを消す。手より上と下では、残った細い線も消す
    (hx, hy), (kx, ky), (px, py), (qx, qy) = p["up"], p["low"], *p["rod"]
    d = np.float32([qx - px, qy - py]) / np.hypot(qx - px, qy - py)
    along = lambda u, v: (u - px) * d[0] + (v - py) * d[1]
    far, ends = np.abs((x - px) * d[1] - (y - py) * d[0]), (along(x, y) < along(hx, hy) - 13) | s["tail"] & (along(x, y) > along(kx, ky) + 13)
    skin = (l > 72) & (a > 6) & (b > 4) & (b < 30) | (l > 50) & (a > 6) & (b > 2) & (b < a * 1.15 + 6) & (b < 24)      # 明るい肌と、指のかげの赤み。つえの木は、もっと黄色い
    near = (np.minimum(np.hypot(x - hx, y - hy), np.hypot(x - kx, y - ky)) < 26) & (along(x, y) > along(hx, hy) - 17) & (along(x, y) < along(kx, ky) + 17)
    hand = cv2.morphologyEx((skin & near).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    hand = cv2.dilate(cv2.morphologyEx(hand, cv2.MORPH_OPEN, np.ones((2, 2))), np.ones((3, 3))) > 0
    white, blue, wood = (l > 66) & (np.abs(a) < 7) & (b < 14), b < -6, (b > 6) & (l < 74) & (a > 2) | (l < 30)
    cloth = cv2.dilate(cv2.erode((white | blue).astype(np.uint8), np.ones((3, 3))), np.ones((5, 5))) > 0
    rod = (far < 13) & wood & ~hand & ~blue & ~white & (s["tail"] | (along(x, y) < along(kx, ky))) | (x > p["face"]) & ends & ~hand & (far < 30) & (~cloth | (far < 13) & wood) | (x > p["face"]) & (y < hy - 14) & ends & ~hand | (y < p.get("top", 0)) & (x < hx - 12)
    al = al * ~rod
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > .5).astype(np.uint8), connectivity=8)
    al = al * cv2.dilate(np.isin(lab, [i for i in range(1, n) if st[i, 4] > 60]).astype(np.uint8), np.ones((3, 3)))
    # ふちの緑かぶりを、中の色みで直す
    rgb = np.clip(sheet - (1 - al[..., None]) * back, 0, 255)
    rgb = np.where(al[..., None] > .02, rgb / np.maximum(al[..., None], .02), 0).clip(0, 255)
    core = (al > .97).astype(np.uint8)
    inner, c = cv2.erode(core, np.ones((5, 5))).astype(np.float32), to_lab(rgb)
    c[..., 1:] += (spread(c, inner)[..., 1:] - c[..., 1:]) * ((1 - cv2.GaussianBlur(inner, (0, 0), .8)) * np.clip(cv2.GaussianBlur(inner, (0, 0), 3) * 5, 0, 1))[..., None]
    hair = (x < p["face"]) & (y < y0 + 110) & (c[..., 2] > 12) & (c[..., 0] < 66)
    c[..., 1] = np.where(hair, np.maximum(c[..., 1], 8 + .18 * c[..., 2]), c[..., 1])
    skin = (np.minimum(np.hypot(x - hx, y - hy), np.hypot(x - kx, y - ky)) < 28) & (c[..., 0] > 55) & (c[..., 2] > 9) & (c[..., 1] < 9)      # 指のふちの黄緑
    c[..., 1] = np.where(skin, 9, c[..., 1])
    rgb = cv2.cvtColor(c, cv2.COLOR_LAB2RGB).clip(0, 1) * 255
    rgb = rgb * core[..., None] + spread(rgb, (al > .6).astype(np.float32)) * (1 - core[..., None])
    # 大きさと色
    k, thin = STAND[2] / s["tall"], s["thin"]
    size = round((x1 - x0) * k * thin), round((y1 - y0) * k)
    big = cv2.resize(enlarge(rgb, models), size, interpolation=cv2.INTER_AREA) * .85 + cv2.resize(rgb.astype(np.float32), size, interpolation=cv2.INTER_CUBIC) * .15
    alpha = ((cv2.resize((al * 255).astype(np.float32), size, interpolation=cv2.INTER_CUBIC) - 70) / 120 * 255).clip(0, 255)
    c, out, solid = to_lab(big), 0, REF[..., 3] > 250
    solid[:, 560:] = False      # 立ち絵の、つえと手を見本に入れない
    w = cv2.GaussianBlur(kinds(c), (0, 0), 1.5)
    for i, ((m, sd), (m1, sd1)) in enumerate(zip(stats(c, alpha > 250), stats(to_lab(REF[..., :3]), solid))):
        out = out + (w[..., i] / w.sum(-1))[..., None] * (c + ((c - m) * np.clip(sd1 / np.maximum(sd, 1), .7, 1.5) + m1 - c) * (.8, .9, .9, .5)[i])
    big = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2RGB).clip(0, 1) * 255
    # うしろ足の先（いちばん下の行にある、左のかたまり）を基準の場所に置く
    low = np.where(al.max(1) > .5)[0][-1]
    shoe = np.where((al[low - 5:low + 1] > .5).any(0))[0]
    shoe = p["foot"] - x0 if "foot" in p else shoe[shoe < shoe[0] + 30].mean()
    place = lambda v: np.float32([(v[0] - x0 - shoe) * k * thin + FOOT[0], (v[1] - y0 - low) * k + FOOT[1]])
    return mult(np.dstack([big, alpha])), place((x0, y0)), place(p["up"]), place(p["low"]), s["tail"]


def scene(made, tool, hang):
    """つえ・宝石を持たせて、1こまにする。手の絵は、つえの前に重なる"""
    (pic, at, up, low, tail), (staff, gem, grip, tip) = made, tool
    if not tail:      # Muse が手より下を描いていない絵では、下の端が背中の向こうへ出ないように短くする
        staff = staff * (np.arange(len(staff)) < grip[1] + 470)[:, None, None]
    turn = lambda r: np.float32([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]])
    r = turn(np.arctan2(*(np.float32([up[0] - low[0], low[1] - up[1]]))))
    move = lambda r, frm, to: np.hstack([r, (np.float32(to) - r @ np.float32(frm))[:, None]])
    m = move(r, grip, (up + low) / 2)
    out = cv2.warpAffine(gem, move(turn(hang), (62, 4), r @ tip + m[:, 2]), (W, H), flags=cv2.INTER_AREA)
    for layer in (cv2.warpAffine(staff, m, (W, H), flags=cv2.INTER_AREA), cv2.warpAffine(pic, move(np.eye(2, dtype=np.float32), (0, 0), at), (W, H), flags=cv2.INTER_LINEAR)):
        out = out * (1 - layer[..., 3:] / 255) + layer
    # 手とつえの間の細いすき間（Muse のつえを消したあと）を、まわりの色でうめる
    cx, cy = ((up + low) / 2).astype(int)
    part = out[max(0, cy - 130):cy + 130, max(0, cx - 130):cx + 130]
    solid = (part[..., 3] > 250).astype(np.uint8)
    gap = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))) * (1 - part[..., 3] / 255)
    part += np.dstack([spread(part[..., :3], solid.astype(np.float32), (2, 5, 9)), np.full(gap.shape, 255, np.float32)]) * cv2.GaussianBlur(gap.astype(np.float32), (0, 0), .7).clip(0, 1 - part[..., 3] / 255)[..., None]
    small = cv2.resize(out, None, fx=HALF, fy=HALF, interpolation=cv2.INTER_AREA)
    return np.dstack([np.where(small[..., 3:] > 0, small[..., :3] / np.maximum(small[..., 3:], 1) * 255, 0), small[..., 3]]).clip(0, 255).round().astype(np.uint8)


if __name__ == "__main__":
    tool, data, jobs = real_staff(), {}, [(Path(sys.argv[1]) / s["file"], s, p, sys.argv[2]) for s in SHEETS.values() for p in s["people"]]
    with ProcessPoolExecutor() as pool:
        done = pool.map(body, jobs)
        made = {name: [next(done) for _ in s["people"]] for name, s in SHEETS.items()}
    last = None
    for name, s in SHEETS.items():
        shots, leans = [], []
        for m in made[name]:
            lean = float(np.arctan2(m[2][0] - m[3][0], m[3][1] - m[2][1]))
            shots.append(scene(m, tool, -.9 * np.clip(lean - (lean if last is None else last), -.5, .5)))      # 宝石は、つえの動きと反対へなびく
            last = lean
            leans.append(round(np.degrees(lean)))
        Image.fromarray(np.hstack(shots), "RGBA").save(HERE / f"frames-{name}.webp", quality=88, method=6)
        data.setdefault(name.split("-")[0], []).append({"file": f"frames-{name}.webp", "at": s["at"], "name": s["name"]})
        print(name, len(shots), "枚", "つえの角度", leans, "容量", (HERE / f"frames-{name}.webp").stat().st_size)
    # size＝1こまの大きさ、foot＝1こまの中の、うしろ足の場所。stand＝立ち絵（0_yuno_side.png）の中の、うしろ足の場所。scale＝立ち絵の画素との比
    (HERE / "frames.js").write_text("// src/fix-sheet.py が作る。Muse の絵を立ち絵にそろえた、動きのこま。at＝見せ始める秒、name＝何をしている所か\nconst FRAMES = " + json.dumps({"scale": HALF, "size": [round(W * HALF), round(H * HALF)], "foot": FOOT, "stand": STAND[:2], "list": data}, ensure_ascii=False) + ";\n", encoding="utf-8")
