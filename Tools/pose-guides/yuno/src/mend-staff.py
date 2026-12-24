"""横向きの立ち絵（0_side）の3番（ユーザーが選んだ）を1人だけ取り出し、つえを直す：手の下で、つえが白い布と毛皮にすりかわっていた（もとの立ち絵からの描きまちがい。ユーザーの指摘）
手の上の木目を写して、手のすぐ下から服のうしろへ入る所まで、1本のつえにする。すそ・手・そで口は変えない
使い方：python3 src/mend-staff.py ../../character-src/yuno/0_side.jpg ../../character-src/yuno/0_side_3.png   （numpy・Pillow・opencv-python-headless が要る）"""
import sys
import cv2
import numpy as np
from PIL import Image

LEFT, RIGHT = 770, 1180      # 3番の人の左右（絵の画素。下の数字も同じ）
TOP, END, FROM = 596.5, 812, 296      # つえを描く上と下、写す木目の始まり（1行ずつ写す）
AXIS = [(590, 1050.5), (640, 1049.5), (690, 1050), (812, 1051)]      # つえの中心（y, x）
ROBE = [(676, 1036), (683, 1040), (690, 1041.5), (700, 1043), (710, 1045.5), (720, 1047.5), (730, 1049), (740, 1050), (750, 1051.2), (760, 1053), (770, 1055), (780, 1057.5), (790, 1060), (800, 1062), (812, 1065)]      # 手前にある服のふち（y, x）。これより左は、服がつえをかくす

sheet = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(np.float32)
back = np.median(sheet[:30].reshape(-1, 3), 0)
line = lambda pts, y: np.interp(y, *zip(*pts))
soft = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(np.clip((v - a) / (b - a), 0, 1))
al = 1 - np.clip((sheet[..., 1] - np.maximum(sheet[..., 0], sheet[..., 2]) - 8) / (back[1] - max(back[0], back[2]) - 30), 0, 1)

# 手の上のつえの、左右の端（行ごと）。宝石のある右側は見ない
rows = np.arange(FROM, 508)
edges = []
for y in rows:
    solid = np.where(al[y, 1030:1086] > .5)[0] + 1030
    edges.append((solid[0], solid[-1]))
edges = cv2.GaussianBlur(np.float32(edges), (1, 0), sigmaX=.1, sigmaY=1.5)
wide = cv2.GaussianBlur(edges[:, 1:] - edges[:, :1], (1, 0), sigmaX=.1, sigmaY=9)[:, 0]

out = sheet.copy()
Y, X = np.mgrid[590:END, 1020:1080].astype(np.float32)
row = np.clip((Y - TOP) * (len(rows) - 1) / (END - TOP), 0, len(rows) - 1)
half = np.interp(row, np.arange(len(rows)), 10.6 + (wide - wide.mean()) * .12)      # 太さは、もとの節に合わせて少しだけ変える
side = (X - line(AXIS, Y)) / half      # −1＝左の端、1＝右の端
a, b = (np.interp(row, np.arange(len(rows)), edges[:, k]) for k in (0, 1))
sx = (a + b) / 2 + np.clip(side, -.985, .985) * (b - a) / 2
wood = cv2.remap(sheet, sx.astype(np.float32), (row + FROM).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
wood[..., 1] = np.minimum(wood[..., 1], np.maximum(wood[..., 0], wood[..., 2]) * .98)      # ふちの緑かぶり
ink = soft(.80, .97, np.abs(side))[..., None]
wood = wood * (1 - ink) + np.float32([24, 16, 14]) * ink      # ふちの線
wood *= (.42 + .58 * soft(TOP - 1, TOP + 13, Y))[..., None]      # 手の影
wood *= (1 - .45 * soft(5, 0, X - line(ROBE, Y)) * (Y > 676))[..., None]      # 服の影
below = soft(TOP - .6, TOP + .6, Y)
rod = np.clip((1 - np.abs(side)) * half + .5, 0, 1)
clear = np.clip(X - line(ROBE, Y) + .5, 0, 1)      # 服の右側
area = out[590:END, 1020:1080]
# 1. つえの右に残る、布ときれはしを消す  2. つえの左に残る細い布は、服の影の色にする  3. つえを描く
gone = (below * np.clip((side - 1) * half + 2, 0, 1) * np.where(Y < 676, 1, clear))[..., None]
area[:] = area * (1 - gone) + back * gone
shade = (soft(610, 618, Y) * (1 - soft(684, 692, Y)) * soft(-1, 1, X - np.interp(Y, [610, 625, 650, 684], [1036, 1034.5, 1034, 1038])) * (side < 0))[..., None]
area[:] = area * (1 - shade) + np.float32([14, 34, 54]) * shade
rod = (rod * below * np.where(Y < 676, 1, clear))[..., None]
area[:] = area * (1 - rod) + wood * rod

# 4. 小指の下の角。つえの右へ出ている所に、手のりんかくを足す（もとは、毛皮とつながっていて線が無かった）
def drawn(pts, fill):
    m = np.zeros((area.shape[0] * 8, area.shape[1] * 8), np.uint8)
    q = np.int32([[(x - 1020 + .5) * 8, (y - 590 + .5) * 8] for x, y in pts])
    cv2.fillPoly(m, [q], 255) if fill else cv2.polylines(m, [q], False, 255, 12, cv2.LINE_AA)
    return cv2.resize(m, area.shape[1::-1], interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255


corner = [(1056, 596.2), (1062, 596.4), (1065, 595.8), (1067.2, 594.2), (1068.4, 591.5), (1069, 588)]
for m, c in ((drawn(corner[1:] + [(1078, 588), (1078, 600), (1062, 600)], True), back), (drawn(corner, False), np.float32([30, 16, 13]))):
    area[:] = area * (1 - m) + c * m

Image.fromarray(out[:, LEFT:RIGHT].clip(0, 255).round().astype(np.uint8)).save(sys.argv[2], optimize=True)
