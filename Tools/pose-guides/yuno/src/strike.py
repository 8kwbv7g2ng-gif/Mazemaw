"""打撃の動き（構え → 振りかぶる → 叩く → 構えに戻る）を、1秒60コマで作る。ゲームには入らない
Muse の絵をそのまま並べると、顔（目の大きさ・口）と服の形が1枚ごとに変わり、がたついて見えた（ユーザーの指摘）。そこで、
1. 頭は、立ち絵の1枚だけを使う。向きと場所をなめらかに動かし、うるんだひとみ・泣きそうな眉と口・閉じた目をかき足す（うるんだ目はユーザーが決めた）
2. つえと宝石も、立ち絵の1本を動かす
3. 体の服も、立ち絵の1着だけを使う（服のデザインが途中で変わって見えた。ユーザーの指摘）。立ち絵と Muse の6枚（POSES）の目印（MARKS）を、なめらかな線の上で動かし、立ち絵の体をその形に変える
4. 腕（そで・手）だけは、姿ごとの絵（ARM）。体と別に動かし、構えとの行き来では、そでの形を少しずつ変える（morph）
使い方：python3 src/strike.py ../../character-src/yuno モデルのフォルダ   （numpy・Pillow・opencv-python-headless・ncnn が要る）→ frames-strike-*.webp・frames.js。約45秒"""
import json, pickle, sys, tempfile
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from fix_sheet import FOOT, H, HERE, REF, SHEETS, STAND, W, body, kinds, mult, real_staff, soft, spread, to_lab

Z, KEEP = .6, .5      # 計算する大きさと、しまう大きさ（立ち絵の画素との比）
w, h, O = round(W * Z), round(H * Z), (FOOT[0] - STAND[0], FOOT[1] - STAND[1])
# 場所の数字は、1こま（1800×1980。うしろ足の先が FOOT）の画素。1＝立ち絵、ほかは Muse の絵 [シート, 何人目]
POSES = {1: None, 2: ("strike-1", 0), 6: ("strike-1", 4), 8: ("strike-1", 6), 9: ("strike-1", 7), 10: ("strike-2", 0), 11: ("strike-2", 1)}
# 体の目印：えりの後ろ・前、背中、腰の後ろ・前、かばんの上・左下・右下、そで口の下の内がわ・先・上、奥のそで口、前かけの前・後ろの先、すその左の先、すその帯の左・真ん中、すその右、スカートの右・左、すその下
NAMES = "nb nf ub wb wf bt bl br ci ct cw fc af ab HL BL HM HR DR DL HB".split()
MARKS = {k: np.float32(v) for k, v in {
    1: [(470, 950), (662, 1045), (462, 1150), (470, 1290), (672, 1250), (430, 1275), (375, 1515), (500, 1520), (598, 1415), (625, 1438), (735, 1245), (715, 1225), (715, 1575), (575, 1610), (385, 1920), (408, 1830), (605, 1860), (825, 1895), (785, 1650), (415, 1650), (600, 1945)],
    2: [(478, 1010), (690, 1055), (478, 1120), (530, 1290), (700, 1270), (480, 1300), (378, 1550), (525, 1550), (755, 1290), (840, 1285), (880, 1060), (770, 1020), (738, 1600), (600, 1615), (352, 1890), (412, 1800), (650, 1860), (842, 1890), (815, 1650), (445, 1650), (600, 1945)],
    6: [(365, 1060), (560, 1020), (400, 1150), (492, 1290), (625, 1270), (432, 1310), (355, 1560), (500, 1565), (688, 1140), (755, 1095), (700, 880), (585, 880), (740, 1580), (585, 1610), (355, 1890), (412, 1805), (650, 1860), (838, 1895), (822, 1650), (435, 1650), (600, 1945)],
    8: [(485, 1040), (685, 1010), (510, 1150), (545, 1285), (705, 1265), (485, 1305), (390, 1550), (540, 1560), (790, 1175), (850, 1160), (868, 960), (775, 920), (755, 1590), (610, 1615), (352, 1890), (412, 1800), (650, 1860), (838, 1895), (822, 1650), (455, 1650), (600, 1945)],
    9: [(600, 1050), (800, 1045), (590, 1170), (575, 1310), (735, 1250), (490, 1275), (350, 1480), (485, 1535), (869, 1262), (925, 1255), (955, 1060), (910, 980), (702, 1649), (492, 1625), (235, 1730), (290, 1735), (622, 1880), (840, 1900), (822, 1650), (395, 1640), (590, 1945)],
    10: [(590, 1085), (775, 1160), (540, 1200), (520, 1290), (665, 1260), (460, 1260), (345, 1490), (480, 1530), (770, 1360), (850, 1370), (925, 1150), (870, 1130), (725, 1560), (540, 1620), (365, 1910), (405, 1840), (640, 1870), (985, 1785), (860, 1690), (410, 1650), (620, 1945)],
    11: [(590, 1080), (775, 1150), (540, 1200), (505, 1290), (665, 1270), (450, 1255), (340, 1480), (485, 1530), (795, 1400), (845, 1425), (915, 1230), (860, 1180), (725, 1570), (545, 1610), (375, 1915), (405, 1840), (610, 1860), (825, 1900), (780, 1650), (415, 1650), (600, 1945)]}.items()}
HEADS = {1: (0, (555, 821)), 2: (-14, (530, 887)), 6: (-36, (388, 928)), 8: (-26, (529, 910)), 9: (-16, (667, 931)), 10: (25, (746, 1007)), 11: (24, (735, 994))}      # 頭の傾き（度）と、頭の真ん中。Muse の絵の頭と立ち絵の頭を見比べて測った
# 腕（そで・手）の範囲。服の形がコマごとに変わらないように、体は立ち絵の1着だけを使い、腕だけを姿ごとの絵にする
ARM = {
    1: [(505, 1030), (522, 1026), (540, 1037), (561, 1050), (568, 1080), (577, 1110), (578, 1140), (584, 1165), (593, 1190), (604, 1206), (620, 1223), (640, 1238), (657, 1245), (670, 1248), (692, 1247), (728, 1241), (744, 1239), (744, 1200), (752, 1140), (900, 1100), (900, 1323), (753, 1323), (752, 1344), (735, 1337), (724, 1326), (716, 1328), (702, 1362), (690, 1382), (672, 1407), (652, 1429), (642, 1441), (627, 1456), (600, 1443), (576, 1427), (560, 1405), (540, 1377), (520, 1347), (508, 1320), (500, 1290), (491, 1262), (478, 1235), (468, 1200), (465, 1160), (466, 1120), (471, 1090), (480, 1060), (490, 1042)],
    2: [(500, 1077), (510, 1067), (540, 1052), (573, 1053), (613, 1063), (653, 1075), (673, 1077), (676, 1062), (700, 1040), (720, 850), (1100, 850), (1100, 1310), (813, 1301), (747, 1298), (723, 1288), (690, 1268), (660, 1241), (627, 1214), (590, 1191), (560, 1174), (533, 1158), (510, 1114)],
    6: [(424, 1106), (417, 1125), (455, 1163), (496, 1182), (511, 1176), (542, 1160), (592, 1152), (624, 1148), (692, 1145), (702, 1136), (765, 1108), (1000, 1100), (1000, 600), (560, 600), (560, 900), (545, 955), (528, 990), (525, 1015), (505, 1030), (455, 1046), (435, 1075)],
    8: [(525, 1092), (517, 1125), (559, 1175), (587, 1186), (609, 1175), (640, 1167), (709, 1170), (752, 1181), (790, 1184), (840, 1174), (1100, 1160), (1100, 700), (765, 700), (738, 915), (700, 960), (664, 990), (662, 1015), (621, 1034), (565, 1059)],
    9: [(634, 1105), (638, 1147), (645, 1183), (655, 1201), (695, 1203), (720, 1208), (764, 1227), (795, 1240), (845, 1263), (895, 1271), (950, 1262), (1200, 1262), (1200, 800), (890, 800), (868, 995), (812, 1040), (786, 1056), (790, 1070), (751, 1083), (695, 1078), (645, 1093)],
    10: [(603, 1118), (591, 1150), (597, 1181), (609, 1207), (637, 1229), (648, 1243), (669, 1252), (692, 1277), (684, 1302), (700, 1325), (768, 1378), (800, 1372), (850, 1387), (883, 1372), (930, 1300), (1200, 1300), (1200, 900), (860, 900), (825, 1100), (760, 1135), (748, 1148), (731, 1152), (687, 1130), (644, 1121)],
    11: [(607, 1103), (627, 1109), (653, 1129), (697, 1149), (740, 1162), (757, 1160), (762, 1130), (800, 1120), (1100, 1100), (1100, 1440), (840, 1434), (807, 1418), (780, 1394), (740, 1358), (707, 1321), (680, 1288), (657, 1254), (643, 1238), (633, 1233), (603, 1220), (587, 1193), (579, 1160), (587, 1127)]}
FAR = [(692, 1201), (760, 1190), (760, 1243), (744, 1238), (728, 1239), (692, 1244)]      # 構えの、奥のそで。体のうしろに置き、左へのばして、体から離れても切れ目が見えないようにする
SCARF = [(440, 1030), (472, 1036), (485, 1026), (500, 1017), (515, 1023), (532, 1033), (545, 1043), (570, 1048), (592, 1041), (602, 1047), (615, 1057), (630, 1062), (647, 1062), (664, 1051), (720, 1000), (720, 850), (440, 850)]      # えり巻き。腕の上に重ねる
SIDE = [(470, 1040), (672, 1040), (673, 1150), (670, 1200), (676, 1245), (690, 1272), (712, 1300), (736, 1325), (751, 1346), (751, 1460), (540, 1460), (470, 1250)]      # 立ち絵の、腕の下にかくれている体の形
FLANK = [(460, 1030), (672, 1030), (672, 1238), (664, 1246), (606, 1318), (548, 1384), (500, 1390), (460, 1250)]      # そのうち、かばんのひもから上（わき腹）。Muse の1枚（2）のわき腹をあてる。ひもから下は、見えている布のすじをのばす
SHOULDER = [(675, 1140), (681, 1150), (700, 1200), (700, 1250), (668, 1250), (670, 1225), (674, 1190)]      # 奥の肩。構えの腕の時だけ見せる
SEAM = {1: [(655, 1235), (535, 1375), (585, 1450), (625, 1450)], 2: [(667, 1258), (572, 1385), (612, 1450), (690, 1450)]}      # あてる時の目印：かばんのひもの上・下、前かけの切れ目の左・右
FRONT = {1: [(751, 1345), (752, 1450), (766, 1550)], 2: [(733, 1345), (765, 1450), (796, 1550)], 6: [(700, 1345), (758, 1450), (792, 1550)], 8: [(744, 1345), (784, 1450), (812, 1550)], 9: [(742, 1345), (765, 1450), (793, 1550)], 10: [(690, 1345), (722, 1450), (778, 1550)], 11: [(696, 1345), (720, 1450), (748, 1550)]}      # 体の前の線（お腹・もも・ひざ）。体の目印
body_marks = lambda m: np.delete(m, [NAMES.index(k) for k in ("ci", "ct", "cw", "fc")], 0)      # 腕の目印を外す。入れると、そでに引っぱられてお腹とスカートがふくらむ
DIRT = {10: [(954, 1065), (952, 1050), (970, 1020), (1000, 1020), (986, 1052), (970, 1063)], 11: [(1042, 1224), (1100, 1218), (1100, 1246), (1046, 1243)]}      # Muse の手のまわりの、消し残しのよごれ
# 通る姿 [秒, 絵, 通りすぎる（1）・ゆっくり止まる（0）・ぶつかって止まる（2）]。秒は、伸ばす前の数字（SLOW 倍して使う）。BACK〜END で構えに戻る
KEYS, HIT, BACK, END = [(0, 1, 0), (.075, 2, 1), (.17, 6, 0), (.25, 8, 1), (.285, 9, 1), (.317, 10, 1), (.35, 11, 2)], .35, .8, 1.25
SLOW = 1.6      # 全体を2秒に伸ばす（ユーザーが、5つの速さから3番の「遅い」に決めた）
SAME = {(2, 6): (.2, .8), (6, 8): (.2, .8)}      # 腕がほとんど同じ絵で、重ねてもぼやけない組と、入れかえる間
ART = {}      # 計算で作った姿が使う、腕の絵の番号（magic.py が入れる）
MORPH = {(1, 2): (.1, .9), (11, 1): (.2, .8)}      # 腕の絵がちがうので、重ねずに、そでの形を少しずつ変える組と、その間。ほかの組は速いので、近い方の1枚だけを使う
name = lambda t: "構え" if t <= 0 else "振りかぶる" if t < .16 else "いちばん上" if t < .19 else "振り下ろす" if t < HIT - .001 else "当たる" if t < HIT + .02 else "はね返る" if t < .48 else "こわくて動けない" if t < .77 else "そっと見る" if t <= BACK + .001 else "構えに戻る"

# ---- 頭 ----
JAW = [(402, 395), (412, 404), (425, 411), (440, 418), (452, 424.5), (460, 426), (466, 423), (471, 413)]      # あごの線（立ち絵の画素。下の3つも）
NAPE = [(280, 408), (300, 408), (318, 411), (332, 413), (346, 414), (358, 409), (366, 402), (376, 400), (388, 404), (398, 412), (402, 400)]      # 髪の下のふち
EYES = [([(434, 338), (451, 331), (468, 341)], [(437, 346.5), (452, 350.5), (468, 346)], [(431, 339), (436, 334), (451, 330), (463, 332), (470, 342), (469, 348), (462, 354), (448, 355), (438, 350)], 2.7),
        ([(485, 348), (490, 344.5), (497, 350)], [(485.5, 357), (490, 360.5), (495, 360)], [(484, 349), (486.5, 344), (490, 343), (493.5, 346), (496, 352), (496.5, 358), (494, 364), (490, 366), (486, 360)], 2.0)]      # 手前と奥の目 [開いた時のまつげ, 閉じた時のまつげ, おおう範囲, 線の太さ]


def poly(pts, shape, blur=.8):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [(np.float32(pts) * 16).round().astype(np.int32)], 255, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), blur)


LIDS = [[(443, 342), (446.7, 349), (453, 353), (459, 352), (464, 347.5), (467, 342.5)], [(486, 357), (488.5, 363), (491, 366), (494, 362), (496, 356)]]      # 下まぶたの線（手前と奥の目）。もとの絵の線にそう
GLINTS = [[((448.3, 339.2), (2.5, 3.1), .95), ((455.6, 346), (1.5, 1.8), .85), ((451, 348.4), (1.1, .8), .6)], [((488.8, 355.5), (1.3, 2), .8), ((491.6, 361.4), (.9, 1.1), .7)]]      # ひとみの光 [場所, 大きさ, こさ]（手前と奥の目）
# 口の形 [上の線, 下の線（開いた口だけ）, 下くちびるのかげのこさ]。立ち絵の画素。左が口のはし、右が顔の前
MOUTHS = {
    "wave": ([(468.2, 401), (471, 398.7), (473.8, 399.3), (476.4, 397.7), (479.2, 398.9), (482.8, 398.1)], None, .3),
    "frown": ([(468, 402), (470.4, 399.6), (474.2, 398), (478.4, 397.7), (482.8, 398.4)], None, .3),
    "press": ([(470.6, 399.4), (474, 399.7), (478, 399.5), (482.4, 399)], None, 1),
    "part": ([(469.6, 400), (472.8, 398.2), (477.2, 397.4), (482.8, 398)], [(469.6, 400), (473.6, 400.6), (477.4, 401.3), (481.8, 400.7)], .5),
    "sob": ([(468.4, 402), (471.4, 398.7), (476.4, 397), (483, 397.8)], [(468.4, 402), (471.4, 404.3), (475.6, 405.2), (480.2, 403.4)], .5)}
MOUTH = "wave"      # ユーザーが5案から決めた（ふるえる口）


def spline(p, n=80):
    """全部の点を通る、なめらかな線"""
    p, k = np.float32(p), np.linspace(0, len(p) - 1, n)
    i = np.minimum(k.astype(int), len(p) - 2)
    q, f = np.vstack([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]]), (k - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def curve(p, n=80):
    """3点を通る曲線"""
    (a, b, e), k = p, np.linspace(0, 1, n)[:, None]
    return a * (1 - k) ** 2 + 2 * (2 * b - (a + e) / 2) * k * (1 - k) + e * k * k


# 涙の形 {目を開けた時, 閉じた時}。線＝[(x, y, 太さの半分)…]、光＝(x, y, 大きさ)。立ち絵の画素
_edge = lambda x, y: [(x + 2, y - 5.5, .8), (x + .9, y - 3.4, 1.3), (x + .2, y - 1.4, 2.1), (x, y, 2.6), (x, y + .7, 2.7)]      # 目じりの粒
_run = lambda x: [(449.6 + x, 353, 1.8), (448.2 + x, 357, 1.1), (446.8 + x, 365, .85), (446.2 + x, 373, 1.15), (446.3 + x, 379, .95), (446.7 + x, 384, 1.5), (447.2 + x, 388, 2.2), (447.5 + x, 391, 2.8), (447.6 + x, 392.6, 3)]      # ほおのすじ
_well = lambda y: [[(449.4, 352.4 + y, .7), (452.8, 353.8 + y, 1.5), (456.4, 352.9 + y, .7)], [(452.9, 354 + y, 1.5), (452.6, 356.4 + y, 1.15), (452.3, 358.8 + y, 1.8), (452.1, 361 + y, 2.7), (452.1, 362.4 + y, 3)]]      # 下まぶたからこぼれる粒
_many = lambda x, y: [[(443.4 + x, 347.5 + y, 1.2), (442 + x * .8, 353 + y * .8, .8), (441 + x * .4, 360 + y * .3, .8), (440.7 + x * .15, 365, 1.5), (440.9, 368, 2.4), (441, 369.6, 2.8)], [(454.6, 353.4, 1.5), (453.4, 360, .9), (452.6, 369, .9), (452.5, 377, 1.4), (453, 382, 2.3), (453.4, 385.6, 3.2), (453.5, 387.4, 3.5)], [(449.4, 353, 1.5), (449, 356, 2.2), (449, 357.4, 2.5)]]
DROPS = {      # 使うのは TEAR の1つ
    "corner": [([_edge(442.6, 352)], [(441.7, 351.3, .95)]), ([_edge(438.4, 353.6)], [(437.5, 352.9, .95)])],
    "brim": [(_well(0) + [[(490.6, 366, 1), (490.5, 369, 1.7)]], [(451, 361, 1.1), (455.6, 353, .6), (490.1, 368.4, .6)]), (_well(-.6) + [[(490.3, 363, 1), (490.2, 365.8, 1.6)]], [(451, 360.4, 1.1), (489.8, 365.2, .6)])],
    "stream": [([_run(0)], [(446.6, 391.4, 1.05), (445.7, 372, .5)]), ([_run(-.4)], [(446.2, 391.4, 1.05), (445.3, 372, .5)])],
    "big": [(_many(0, 0) + [[(490.5, 367, 1), (490.4, 371, 1.9)]], [(440, 368.6, .95), (452.2, 386, 1.2), (448.1, 356.6, .85), (490, 370.4, .6)]), (_many(-3.2, 2.4) + [[(490.2, 364, 1), (490.1, 368, 1.9)]], [(440, 368.6, .95), (452.2, 386, 1.2), (448.1, 356.6, .85), (489.7, 367.4, .6)])],
    "fly": [([_edge(442.6, 352)], [(441.7, 351.3, .95)]), ([_edge(438.4, 353.4), [(432, 346.4, .4), (428, 344.8, 1.5), (425, 343.6, 2.7)], [(417, 337, .3), (413, 334.6, 1.3), (410.8, 333, 2.3)], [(416, 350.4, .3), (412, 349.6, 1.1), (409.8, 349.2, 1.9)], [(428, 333, .3), (425, 329.8, 1), (423.6, 328, 1.7)], [(400, 341, .2), (396.6, 339.6, .9), (395, 339, 1.4)]], [(437.5, 352.7, .9), (424.4, 342.7, .9), (410.3, 332.2, .8), (409.3, 348.6, .6)])]}
TEAR = "brim"      # 動きに入れる涙。ユーザーが5案から決めた（こぼれそう）


def water(c, strokes, glints, at, z, size=1):
    """肌の上の、透明な涙。下の色を残し、光の来る左上のふちの内がわを少し暗く、右下の内がわを明るくする。ふちの線は、絵の線と同じ茶色で、右下だけ細く"""
    ends = at(np.float32([q[:2] for line in strokes for q in line]))
    (l, t), (r_, b) = np.maximum(0, ends.min(0).astype(int) - 7 * z), ends.max(0).astype(int) + 7 * z      # 涙のまわりだけを計算する
    whole, c, start = c, c[t:b, l:r_], np.float32([l, t])
    here, at = at, lambda p: here(p) - start
    gy, gx = np.mgrid[0:c.shape[0], 0:c.shape[1]].astype(np.float32)
    deep = np.full(c.shape[:2], -99, np.float32)
    for line in strokes:
        p = np.float32(line)
        q = np.float32([np.interp(np.linspace(0, len(p) - 1, 14 * len(p)), np.arange(len(p)), p[:, k]) for k in range(3)]).T
        for (u, v), rad in zip(at(q[:, :2]), q[:, 2]):
            deep = np.maximum(deep, rad * size * z - np.hypot(gx - u, gy - v))
    blur, lay = lambda m, k: cv2.GaussianBlur(m.astype(np.float32), (0, 0), k * z), lambda c, m, col: c * (1 - m[..., None]) + np.float32(col) * m[..., None]
    inside = np.clip(deep + .5, 0, 1)
    soft_ = blur(inside, .8)
    lit = -(cv2.Sobel(soft_, cv2.CV_32F, 1, 0) * -.55 + cv2.Sobel(soft_, cv2.CV_32F, 0, 1) * -.83)      # ＋＝光の来る側のふち
    lit = lit / (np.abs(lit).max() + 1e-6)
    ring = np.exp(-(deep / (.75 * z)) ** 2) * inside
    out = lay(c, blur(np.roll(inside, (round(.9 * z), round(.5 * z)), (0, 1)), .7) * (1 - inside) * .42, [212, 138, 112])      # 肌に落ちる、うすい影
    out = lay(out, inside * .4, [212, 229, 243])      # 目の青が、少しだけ映る
    out = lay(out, blur(inside * np.clip(lit, 0, 1), .3) * .55, [170, 158, 168])
    out = lay(out, blur(inside * np.clip(-lit, 0, 1), .35) * 1.1, [255, 253, 250])
    out = lay(out, np.exp(-((deep + .2 * z) / (.42 * z)) ** 2) * np.clip(.45 - lit, 0, 1) * .55, [150, 98, 84])
    for u, v, k in glints:
        u, v = at(np.float32([u, v]))
        out = lay(out, np.clip((k * size * z - np.hypot((gx - u) * 1.25 + (gy - v) * .3, gy - v)) / (.5 * z), 0, 1) * .95, [255, 255, 255])
    done = whole.copy()
    done[t:b, l:r_] = c + cv2.GaussianBlur((out - c).astype(np.float32), (0, 0), .3 * z)
    return done


def face(rgb, shut, wet, t=0, mouth=None, tear=None):
    """顔の絵。shut＝目の閉じぐあい（0〜1）：まつげの線より上を肌の色でおおう。wet＝泣きそうな度合い（0〜1）：ひとみがうるみ、眉が「ハの字」になり、口の形が変わる。目の大きさは変えない。t＝秒（ひとみの光がゆれる）"""
    if shut <= 0 and wet <= 0:
        return rgb
    x0, y0, x1, y1, z = 372 if tear == "fly" else 425, 300, 512, 420, 8
    c = cv2.resize(rgb[y0:y1, x0:x1], None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
    at = lambda p: (np.float32(p) - [x0, y0] + .5) * z
    gy, gx = np.mgrid[0:c.shape[0], 0:c.shape[1]].astype(np.float32)
    px, py = gx / z + x0, gy / z + y0
    lay = lambda c, m, col: c * (1 - m[..., None]) + np.float32(col) * m[..., None]
    bump = lambda cx, cy, rx, ry: np.exp(-((px - cx) / rx) ** 2 - ((py - cy) / ry) ** 2)
    line_y = lambda p: np.interp(gx[0], p[:, 0], p[:, 1])[None]

    def ink(p, thick, tail=.35):
        """はしが細い線"""
        m, pad = np.zeros(c.shape[:2], np.float32), int(thick * z)
        (l, a), (r, b) = np.maximum(0, p.min(0).astype(int) - pad), p.max(0).astype(int) + pad
        box, bx, by = m[a:b, l:r], gx[a:b, l:r], gy[a:b, l:r]      # 線のまわりだけを計算する
        for n, (u, v) in enumerate(p):
            np.maximum(box, np.clip(thick * z / 2 * (tail + (1 - tail) * np.sin(np.pi * min(1, n / (len(p) - 1) * .8 + .2))) - np.hypot(bx - u, by - v) + .5, 0, 1), out=box)
        return m

    # 眉は、鼻の側を上げて「ハの字」に。ほおに赤み
    c = cv2.remap(c, gx, (gy + wet * z * 4.6 * np.clip((px - 456) / 12, -.7, 1) * bump(458, 316, 15, 8)).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    red = wet * (.22 * bump(450, 371, 15, 8) + .3 * bump(453, 356, 12, 3.4))[..., None]      # ほおと、下まぶたの赤み
    c = c * (1 - red) + np.float32([238, 128, 110]) * red
    # 口：もとの線を肌の色で消し、新しい形をかく。顔のりんかくは残す
    if wet > 0:
        top, low, lip = MOUTHS[mouth or MOUTH]
        cheek = np.interp(py, [390, 396, 399, 405, 411], [486.5, 485.5, 484.5, 479.5, 474.5])      # 顔のりんかくの x
        row = lambda y, end: c[int((y - y0) * z)][np.minimum(np.arange(c.shape[1]), int((end - x0) * z))][None]
        k = np.clip((py - 392) / 13, 0, 1)[..., None]
        patch = np.clip((px - 464) / 2, 0, 1) * np.clip((cheek - 1.4 - px) / .8, 0, 1) * np.clip((py - 392) / 1.5, 0, 1) * np.clip((405 - py) / 1.5, 0, 1)
        c = c * (1 - patch[..., None]) + (row(392, 482) * (1 - k) + row(405, 474) * k) * patch[..., None]
        # もとの口と同じかき方：やわらかい茶色の、太さ2画素の線。口のはしは丸く、顔の前へ向かってうすく消える
        still, soft = spline([(469.6, 398.4), (474, 398.5), (478, 398.4), (482.8, 398.2)]), lambda m, k: cv2.GaussianBlur(m.astype(np.float32), (0, 0), k * z)
        n = np.linspace(0, 1, 80)
        shake = np.dstack([0 * n, .3 * wet * np.sin(n * 13 + t * 50) * np.sin(n * np.pi)])[0]      # 小さなふるえ
        p = at(still * (1 - wet) + (spline(top) + shake) * wet)
        fade, front = np.interp(px, [468, 470, 479, 484], [.85, 1, .95, .35]), np.clip((cheek - .6 - px) / 1.2, 0, 1)
        q = at(still * (1 - wet) + spline(low) * wet) if low else p
        c = lay(c, soft(ink(q + [0, 1.3 * z], 2.4), .8) * front * .3, [232, 158, 126])      # 線のまわりの、肌の赤み
        u, v = at(np.float32([474.5, (max(b for _, b in low) if low else 400.4) + 3.1]))
        c = lay(c, np.exp(-((gx - u) / (4.6 * z)) ** 2 - ((gy - v) / (1.1 * z)) ** 2) * lip * wet * front, [222, 150, 118])      # 下くちびるの下のかげ
        if low:
            hole = np.zeros(c.shape[:2], np.float32)
            cv2.fillPoly(hole, [np.vstack([p, q[::-1]]).round().astype(np.int32)], 1)
            hole = soft(hole, .3) * front
            deep = np.clip((line_y(q) - gy) / np.maximum(line_y(q) - line_y(p), 1), 0, 1)      # 口の中の上から下へ 1→0
            c = lay(c, hole, [134, 76, 60])      # 口の中は、線と同じなかまの、くらい茶色
            c = lay(c, hole * np.clip(1 - deep / .55, 0, 1) ** .7 * .75 * (max(b for _, b in low) > 403), [216, 140, 116])      # 大きく開いた時だけ、下に舌
            c = lay(c, soft(ink(q, .8), .35) * front * .45, [186, 128, 98])
        if (mouth or MOUTH) == "press":
            c = lay(c, soft(ink(at(spline([(469.6, 397.6), (468.7, 399.4), (469.2, 401.4)], 24)), 1.5), .35) * .8 * wet, [186, 122, 94])      # 結んだ口の、はしのくぼみ
        c = lay(c, soft(ink(p, 1.7 if low else 2.3, .6), .3) * (.6 + .4 * fade if low else fade) * np.clip((cheek - .2 - px) / 1, 0, 1), np.float32([152, 98, 72]) - (48 * wet if low else 0))      # 開いた口は、上の線がいちばんこい
    if shut > 0:
        # まぶたの色：まわりの肌の色を、目の所へなめらかに広げる
        small, hide = rgb[y0:y1, x0:x1].astype(np.float32), np.zeros((y1 - y0, x1 - x0), np.uint8)
        for e in EYES:
            cv2.fillPoly(hide, [(np.float32(e[2]) - [x0, y0]).round().astype(np.int32)], 255)
        flesh = (small[..., 0] > 236) & (small[..., 1] > 176) & (small[..., 2] > 130) & (cv2.dilate(hide, np.ones((5, 5), np.uint8)) == 0)
        skin = cv2.resize(cv2.GaussianBlur(spread(small, flesh.astype(np.float32), (3, 6, 14, 40)), (0, 0), 1.5), (c.shape[1], c.shape[0]), interpolation=cv2.INTER_CUBIC)
    for (top, low, lid, thick), rim in zip(EYES, LIDS):
        line = curve(at((1 - shut) * np.float32(top) + shut * np.float32(low)))
        lash = line_y(line)
        if wet > 0 and shut < 1:
            # うるんだ目：もとの目の形と線は変えない。下まぶたの内がわに涙がたまって光り、ひとみに、やわらかい光が入る
            p = at(np.float32(rim))
            floor = np.interp(gx[0], p[:, 0], p[:, 1], left=-99, right=-99)[None]
            open_, up = np.clip((gy - lash) / z - .6, 0, 1), (floor - gy) / z      # up＝下まぶたの線からの高さ（画素）
            k, near = 1 if thick > 2.5 else .62, wet * (1 - .5 * (thick < 2.5))
            sway = np.sin(t * 38) * .3, np.cos(t * 31) * .25      # 光が、小さくゆれる
            c = lay(c, np.exp(-((up - 4.6 * k) / (3.4 * k)) ** 2) * (up > .3) * open_ * .34 * near, [214, 228, 238])
            c = lay(c, cv2.GaussianBlur((np.exp(-((up - 1.5 * k) / (.62 * k)) ** 2) * (.7 + .3 * np.sin(gx / z * 1.1 + t * 22))).astype(np.float32), (0, 0), .25 * z) * open_ * .95 * near, [250, 251, 252])
            for (u, v), (a, b), full in GLINTS[0 if thick > 2.5 else 1]:
                mid = at(np.float32([u + sway[0], v + sway[1]]))
                far = np.hypot(((gx - mid[0]) + (gy - mid[1]) * .25) / a, (gy - mid[1]) / b) / z
                c = lay(c, np.clip((1 - far) * 2.2, 0, 1) * full * wet * open_, [252, 253, 255])
        if shut > 0:
            m = poly(at(np.float32(lid) + (np.float32(lid) - np.mean(lid, 0)) * (.03 if thick > 2.5 else .16)), c.shape[:2], z * .9) * np.clip((lash - gy) / z + .5 + 99 * (shut >= 1), 0, 1)
            c = c * (1 - m[..., None]) + skin * m[..., None]
            c = lay(c, np.exp(-((lash - gy) / z / 3.2) ** 2) * (gy < lash) * m * .3, [222, 150, 118])      # まつげの上の、まぶたの丸みのかげ
            c = lay(c, ink(line[14:70] + [0, thick * .7 * z], .9) * .6 * wet * shut, [250, 250, 250])      # 閉じたまつげの下に、にじむ涙
            c = lay(c, ink(line, thick), [44, 22, 18])
    if (tear or TEAR) and wet > 0:
        c = water(c, *DROPS[tear or TEAR][int(shut > .5)], at, z, wet)
    done = rgb.copy()
    done[y0:y1, x0:x1] = cv2.resize(c, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    return done.clip(0, 255)


# ---- 部品の絵 ----
def make_parts(made):
    """部品をそろえる：立ち絵の体（腕なし）・えり巻き・奥のそで、姿ごとの腕、頭（顔は frame でかく）、首、つえ"""
    size, small, at = REF.shape[:2], lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA), lambda a, x, y: cv2.warpAffine(a, np.float32([[1, 0, x], [0, 1, y]]), (W, H))
    R = REF.copy()
    R[..., 3] *= 1 - poly([(470, 409), (482, 404), (486, 434), (464, 434), (466, 428)], size, .6)      # あごの下に残っていた、よけいな色
    head = poly([(200, 150), (200, 408)] + NAPE + [(396, 384)] + JAW + [(474, 409), (490, 409), (545, 380), (545, 150)], size)
    neck = poly([(340, 395), (402, 390), (425, 408), (440, 418), (436, 470), (400, 452), (360, 424)], size, 1)
    rod = np.maximum(poly([(560, 0), (560, 560), (590, 660), (600, 648), (625, 640), (655, 650), (700, 700), (828, 700), (828, 0)], size, .6), poly([(588, 799), (632, 799), (634, 1150), (625, 1143), (613, 1085), (604, 1030), (596, 975), (590, 940), (586, 870)], size, .6))
    chin = poly([(451, 420), (458, 416), (466, 414), (484, 410), (486, 433), (452, 433)], size, .5)      # 体の側に残る、あごの下の線。消さないと、体が傾いたとき、口の横に小枝のように出る
    layer = lambda keep: np.dstack([R[..., :3], R[..., 3] * keep])
    area = lambda p, blur=.4: poly(np.float32(p) * Z, (h, w), blur)[..., None]
    stand, muse = small(at(mult(layer((1 - head) * (1 - rod) * (1 - chin))), *O)), {i: small(at(m[0], *m[1])) for i, m in made.items()}
    arms = {i: pic * area(ARM[i]) * (1 - area(DIRT[i]) if i in DIRT else 1) for i, pic in {1: stand, **muse}.items()}
    # 白いそでの色を、立ち絵のそでにそろえる
    def tone(pic):
        lab = to_lab(pic[..., :3] / np.maximum(pic[..., 3:], 1) * 255)
        cloth = kinds(lab)[..., 0] * (pic[..., 3] > 250)
        return lab, cloth, [np.average(lab[..., k], weights=cloth) for k in range(3)]
    goal = tone(arms[1])[2]
    for i in muse:
        lab, cloth, mean = tone(arms[i])
        lab += (np.float32(goal) - np.float32(mean)) * cv2.GaussianBlur(cloth.astype(np.float32), (0, 0), .7)[..., None]
        arms[i] = np.dstack([cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2RGB).clip(0, 1) * arms[i][..., 3:], arms[i][..., 3]])
    # わき腹：Muse の1枚から腕を外し、立ち絵の形に合わせてあてる
    wide = lambda p, r: cv2.GaussianBlur(cv2.dilate(area(p)[..., 0], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2)), (0, 0), .8)[..., None]
    hide, patch = np.maximum(wide(ARM[1], 2), wide(FAR, 2)), muse[2]
    solid = ((patch[..., 3] > 250) & (wide(ARM[2], 2)[..., 0] < .02)).astype(np.float32)
    patch = patch * solid[..., None] + np.dstack([spread(patch[..., :3], solid, (3, 8, 20, 60)), np.full((h, w), 255, np.float32)]) * (1 - solid[..., None])
    marks = lambda i: np.vstack([body_marks(MARKS[i]), np.float32(FRONT[i] + SEAM[i])])
    patch = cv2.remap(patch, field(marks(1), marks(2)), None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 255)
    # ひもから下：腕のすぐ下に見えている布のすじを、お腹へ向けてのばす
    front, back, rows, u = np.float32([p for p in SIDE if p[0] > 660 and p[1] < 1459] + FRONT[1][1:]) * Z, 470 * Z, np.arange(round(1240 * Z), round(1480 * Z)), np.linspace(0, 1, 500)
    edge = lambda y: np.interp(y, front[:, 1], front[:, 0])
    line = lambda y: (back + u * (edge(y) - back)).round().astype(int).clip(0, w - 1)
    seen = np.stack([((stand[y, line(y), 3] > 250) & (hide[y, line(y), 0] < .02)) for y in rows])
    first = rows[np.where(seen.any(0), seen.argmax(0), len(rows) - 1)] + 3      # すじごとに、いちばん上に見えている所
    tint = np.mean([stand[first + k, (back + u * (edge(first + k) - back)).round().astype(int).clip(0, w - 1), :3] for k in range(4)], 0)
    where = ((xx - back) / np.maximum(edge(yy) - back, 1) * 499).clip(0, 499).astype(int)
    cloth = np.dstack([tint[where] * (1 - .35 * np.clip((first[where] - yy) / (110 * Z), 0, 1))[..., None], np.full((h, w), 255, np.float32)])
    flank, shoulder = area(FLANK, .8), area(SHOULDER, .6)
    dress = stand * (1 - hide) + (cloth * (1 - flank) + patch * flank) * area(SIDE) * hide
    far, x = stand * area(FAR), round(703 * Z)
    far[:, x - 60:x] = far[:, x:x + 1]
    return (dress * (1 - shoulder), stand * area(SCARF), far, dress * shoulder), arms, layer(head), mult(layer(neck)), real_staff()


# ---- 動き ----
def setup(path):
    """それぞれの計算役が、部品の絵と、姿ごとの数字を読む"""
    global BODY, ARMS, HEAD, NECK, STAFF, HANDS, STATE
    cv2.setNumThreads(1)
    (BODY, ARMS, HEAD, NECK, STAFF), HANDS = pickle.loads(Path(path).read_bytes())
    STATE = {}      # 姿の数字：目印、つえを持つ所・向き・両手の間、頭の向き・場所、体の前の線
    for i, (a, b) in HANDS.items():
        STATE[i] = np.concatenate([MARKS[i].ravel(), (a + b) / 2, [np.arctan2(a[0] - b[0], b[1] - a[1]), np.linalg.norm(a - b), np.radians(HEADS[i][0])], HEADS[i][1], np.ravel(FRONT[i])])
    extra(STATE)


extra = lambda state: None      # ほかの動きが、計算で作る姿を足す所（magic.py）


def glide(t, keys):
    """t 秒に、姿 keys [秒, 姿, 止まり方] の間をなめらかに通る。返すのは、姿の数字・使う腕の絵2枚・その間のどこか・まぜぐあい"""
    T, X = [k[0] for k in keys], [STATE[k[1]] for k in keys]
    i = min(len(T) - 2, max(0, int(np.searchsorted(T, t + 1e-6)) - 1))
    rate = lambda j: (X[j + 1] - X[j]) / (T[j + 1] - T[j])
    speed = lambda j: 0 if keys[j][2] == 0 else rate(j - 1) if keys[j][2] == 2 else (rate(j - 1) * (T[j + 1] - T[j]) + rate(j) * (T[j] - T[j - 1])) / (T[j + 1] - T[j - 1])
    d, s = T[i + 1] - T[i], (t - T[i]) / (T[i + 1] - T[i])
    v = (2 * s ** 3 - 3 * s ** 2 + 1) * X[i] + (s ** 3 - 2 * s ** 2 + s) * d * speed(i) + (3 * s ** 2 - 2 * s ** 3) * X[i + 1] + (s ** 3 - s ** 2) * d * speed(i + 1)
    a, b = (ART.get(k[1], k[1]) for k in keys[i:i + 2])
    return v, a, b, s, mixing(a, b, s)


mixing = lambda a, b, s: float(soft(*(SAME | MORPH)[a, b], s)) if (a, b) in SAME | MORPH else float(s >= .5)


def pose(t):
    """打撃の、t 秒の姿（返す物は glide と同じ）"""
    if t <= HIT:
        return glide(t, KEYS)
    # 当たったあと：つえがはね返り、こわくて少しふるえる
    u, v, n = t - HIT, STATE[11].copy(), len(NAMES) * 2
    kick, shake = np.exp(-u * 9) * np.sin(u * 26), .9 * np.sin(u * 75) * soft(.1, .2, u) * (1 - soft(.36, .42, u))
    lift = -30 * kick + 2.2 * shake
    for k, g in (("cw", .8), ("ct", .45), ("ci", .4), ("fc", .7)):
        v[NAMES.index(k) * 2 + 1] += lift * g
    v[n:n + 7] += [-8 * kick, lift, np.radians(.5 * shake - 7 * kick), 0, np.radians(-3 * kick), -4 * kick, .8 * shake - 7 * kick]
    s = float(soft(BACK, END, t))
    return v * (1 - s) + STATE[1] * s, 11, 1 if t > BACK else 11, s, mixing(11, 1, s)


def look(t):
    """打撃の、目の閉じぐあいと、泣きそうな度合い：振りかぶると泣きそうになり、振り下ろすときに目をつぶり、しばらくしてそっと開ける"""
    return soft(.2, .27, t) - soft(.76, .84, t), soft(0, .1, t) - soft(.92, 1.2, t)


wind = lambda t: 0      # 髪が、うしろへあおられる強さ（立ち絵の画素。guard.py が入れる）


def blown(head, t):
    """頭の絵の、うしろ髪だけを、風で左上へなびかせる。顔と前髪は動かさない"""
    k = wind(t)
    if abs(k) < .3:
        return head
    y, x = np.mgrid[0:head.shape[0], 0:head.shape[1]].astype(np.float32)
    g = soft(350, 215, x) * (1 + .35 * np.sin(y * .045 - t * 34))
    return cv2.remap(head, np.float32(x + k * g), np.float32(y + k * .45 * g * soft(230, 400, y)), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT).clip(0, 255)


gy, gx = np.mgrid[0:h + 13:12, 0:w + 13:12].astype(np.float32)
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)


def field(p, q):
    """目印 p の形に見せるには、もとの絵（目印 q）のどこを写せばよいか。形をくずさず、曲げるだけの変形（moving least squares）"""
    v, p, q = np.stack([gx.ravel(), gy.ravel()], 1), p * Z, q * Z
    k = 1 / (((v[:, None] - p[None]) ** 2).sum(-1) + 60) ** 1.35
    k /= k.sum(1, keepdims=True)
    ps, qs = k @ p, k @ q
    ph, qh, d = p[None] - ps[:, None], q[None] - qs[:, None], v - ps
    a, b = (k[..., None] * ph * qh).sum((1, 2)), (k * (ph[..., 0] * qh[..., 1] - ph[..., 1] * qh[..., 0])).sum(1)
    n = np.hypot(a, b) + 1e-6
    size = np.clip(n / ((k * (ph ** 2).sum(-1)).sum(1) + 1e-6), .8, 1.25) / n
    g = np.stack([(a * d[:, 0] - b * d[:, 1]) * size, (b * d[:, 0] + a * d[:, 1]) * size], 1) + qs
    return cv2.remap(g.reshape(*gx.shape, 2).astype(np.float32), xx / 12, yy / 12, cv2.INTER_LINEAR)


REACH = None      # 奥のそでの向きを決める関数（姿 → [肩の方を下げる角度, 肩の方へずらす長さ] の並び。下に敷く物から）。None なら、体と手に合わせて絵をのばす
sample = lambda img, m: cv2.remap(img, m, None, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)


def flow(a, b):
    """2枚の、細かいずれ"""
    grey = lambda i: cv2.cvtColor(cv2.resize((i[..., :3] + 118 * (1 - i[..., 3:] / 255)).clip(0, 255).astype(np.uint8), (w // 2, h // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    f = cv2.GaussianBlur(cv2.resize(dis.calc(grey(a), grey(b), None), (w, h)) * 2, (0, 0), 7)
    return f * np.minimum(1, 34 / np.maximum(np.linalg.norm(f, axis=-1, keepdims=True), 1e-3))


def morph(a, b, m, grab):
    """そでの形を、a から b へ少しずつ変える（m＝0〜1）。透けると2重に見えるので、いつも透けない1つの形にする。手は半分の所で切りかえる"""
    side = lambda i: (lambda on: cv2.distanceTransform(on, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - on, cv2.DIST_L2, 5))((i[..., 3] > 127).astype(np.uint8))
    hand = 1 - soft(80 * Z, 125 * Z, np.hypot(xx - grab[0] * Z, yy - grab[1] * Z))
    k = m * (1 - hand) + (m >= .5) * hand
    d = side(a) * (1 - k) + side(b) * k
    top, low = (a, b) if m < .5 else (b, a)
    both = low * (1 - top[..., 3:] / 255) + top
    rgb = both[..., :3] / np.maximum(both[..., 3:], 1) * 255
    line = np.clip(1.6 - np.abs(d - .8), 0, 1) * (1 - hand) * .7      # 新しくできたふちに、線をかく
    rgb = rgb * (1 - line[..., None]) + np.float32([38, 44, 62]) * line[..., None]
    alpha = cv2.GaussianBlur((d > 0).astype(np.float32), (0, 0), .6)[..., None] * np.minimum(both[..., 3:] / 255 * 1.6, 1)
    return np.dstack([rgb * alpha, 255 * alpha])


def frame(t):
    v, a, b, s, mix = pose(t)
    n = len(NAMES) * 2
    marks, grab, lean, gap, tilt, skull = v[:n].reshape(-1, 2), v[n:n + 2], v[n + 2], v[n + 3], v[n + 4], v[n + 5:n + 7]
    arm = np.float32([np.sin(lean), -np.cos(lean)]) * gap / 2
    arm_at, now = arm, np.vstack([marks, grab + arm, grab - arm])      # 手は、いつもつえの上
    warp = lambda i: field(now, np.vstack([MARKS[i], HANDS[i]]))
    if (a, b) in SAME and 0 < mix < 1:
        ma, mb, g = warp(a), warp(b), np.dstack([xx, yy])
        A, B = sample(ARMS[a], ma), sample(ARMS[b], mb)
        move = lambda m, f: cv2.remap(m, (g + f).astype(np.float32), None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        arm = sample(ARMS[a], move(ma, s * flow(B, A))) * (1 - mix) + sample(ARMS[b], move(mb, (1 - s) * flow(A, B))) * mix
    elif (a, b) in MORPH and 0 < mix < 1:
        arm = morph(sample(ARMS[a], warp(a)).clip(0, 255), sample(ARMS[b], warp(b)).clip(0, 255), mix, grab)
    else:
        arm = sample(ARMS[b if mix >= .5 else a], warp(b if mix >= .5 else a))
    fit = field(np.vstack([body_marks(marks), v[n + 7:].reshape(-1, 2)]), np.vstack([body_marks(MARKS[1]), np.float32(FRONT[1])]))
    dress, scarf, *near = [sample(q, fit) for q in (BODY[0], BODY[1], BODY[3])]
    show = (b if mix >= .5 else a) == 1      # 奥のそでと肩は、構えの腕の時だけ
    if REACH and show:      # のばすと細く折れる姿では、そでの形を変えずに、手首を軸に回す
        spun = lambda r: np.float32([[np.cos(r), np.sin(r)], [-np.sin(r), np.cos(r)]])
        behind = [cv2.warpAffine(BODY[2], np.hstack([spun(r), ((grab + arm_at - spun(r) @ (HANDS[1][0] + np.float32([pull, 0]))) * Z)[:, None]]).astype(np.float32), (w, h), flags=cv2.INTER_CUBIC) for r, pull in REACH(v)]
    else:
        behind = [sample(BODY[2], warp(1))]
    far = [q * show for q in (*behind, *near)]
    staff, gem, grip, tip = STAFF
    turn = lambda r: np.float32([[np.cos(r), -np.sin(r)], [np.sin(r), np.cos(r)]])
    to = lambda r, frm, at: np.hstack([turn(r), (np.float32(at) - turn(r) @ np.float32(frm))[:, None]]) * Z
    put = lambda img, m: cv2.warpAffine(cv2.GaussianBlur(img, (0, 0), .55), m.astype(np.float32), (w, h), flags=cv2.INTER_CUBIC).clip(0, 255)
    over = lambda below, top: below * (1 - top[..., 3:] / 255) + top
    spin = (pose(min(t + .02, END))[0][n + 2] - pose(max(t - .02, 0))[0][n + 2]) / .04
    short = grip[1] + 470 + 300 * (.5 + .5 * np.cos(np.pi * np.clip((np.degrees(lean) - 22) / 30, 0, 1)))      # つえを横にしたとき、下の端が背中の向こうへ出ないように短くする
    skull_at = to(tilt, (390, 300), skull)
    head = blown(mult(np.dstack([face(HEAD[..., :3], *look(t), t), HEAD[..., 3]])), t)
    swing, hook = -np.clip(spin * .035, -.6, .6), grab + turn(lean) @ (tip - grip)      # 宝石は、つえの動きと反対へなびく
    out = put(gem, to(swing, (62, 4), hook))
    for top in (put(staff * np.clip(short - np.arange(len(staff)), 0, 1)[:, None, None], to(lean, grip, grab)), put(NECK, skull_at), *far, dress, arm, scarf):
        out = over(out, top.clip(0, 255))
    # 手とつえの間の細いすき間（Muse のつえを消したあと）を、まわりの色でうめる
    cx, cy = (grab * Z).astype(int)
    part = out[max(0, cy - 80):cy + 80, max(0, cx - 80):cx + 80]
    solid = (part[..., 3] > 250).astype(np.uint8)
    hole = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))) * (1 - part[..., 3] / 255)
    part += np.dstack([spread(part[..., :3], solid.astype(np.float32), (1.5, 3, 6)), np.full(hole.shape, 255, np.float32)]) * cv2.GaussianBlur(hole.astype(np.float32), (0, 0), .5).clip(0, 1 - part[..., 3] / 255)[..., None]
    out = cv2.resize(over(out, put(head, skull_at)), None, fx=KEEP / Z, fy=KEEP / Z, interpolation=cv2.INTER_AREA)
    return np.dstack([np.where(out[..., 3:] > 0, out[..., :3] / np.maximum(out[..., 3:], 1) * 255, 0), out[..., 3]]).clip(0, 255).round().astype(np.uint8), {k: (np.float32(p) * KEEP).round().astype(int).tolist() for k, p in {"head": skull, "gem": hook + turn(swing) @ (0, 92), "foot": grab + turn(lean) @ (0, 1394 - 714)}.items()}


def pack(frames, wide=2400, high=1700):
    """余白を切って、何枚かの大きい絵につめる。返すのは、絵と、こまごとの [絵の番号, 絵の中の x, y, 幅, 高さ, こまの中の x, y]"""
    sheets, places, x, y, row = [np.zeros((high, wide, 4), np.uint8)], [], 0, 0, 0
    for f in frames:
        ys, xs = np.where(f[..., 3] > 8)
        x0, y0, x1, y1 = max(0, xs.min() - 1), max(0, ys.min() - 1), xs.max() + 2, ys.max() + 2
        c = f[y0:y1, x0:x1]
        if x + c.shape[1] > wide:
            x, y, row = 0, y + row + 2, 0
        if y + c.shape[0] > high:
            sheets.append(np.zeros((high, wide, 4), np.uint8))
            x = y = row = 0
        sheets[-1][y:y + c.shape[0], x:x + c.shape[1]] = c
        places.append([len(sheets) - 1, x, y, c.shape[1], c.shape[0], int(x0), int(y0)])
        x, row = x + c.shape[1] + 2, max(row, c.shape[0])
    trim = lambda a: a[:np.where(a[..., 3].any(1))[0][-1] + 2, :np.where(a[..., 3].any(0))[0][-1] + 2]
    return [trim(a) for a in sheets], places


span = lambda a, b, n: [round(a + (b - a) * i / n, 4) for i in range(1, n + 1)]


def run(kind, times, name, hit, end, more={}, slow=1):
    """kind の動きの、全部のこまを作ってしまう。slow＝見せる秒を何倍に伸ばすか（姿の計算は、伸ばす前の秒でする）"""
    real = lambda t: round(float(t) * slow, 4)
    cv2.setNumThreads(1)      # 計算役を分ける前に OpenCV が自分で分かれると、待ち合ったまま止まる
    folder, models = Path(sys.argv[1]), sys.argv[2]
    jobs = [(folder / SHEETS[p[0]]["file"], SHEETS[p[0]], SHEETS[p[0]]["people"][p[1]], models) for p in POSES.values() if p]
    with ProcessPoolExecutor() as pool:
        made = dict(zip([i for i, p in POSES.items() if p], pool.map(body, jobs)))
    hands = {1: (np.float32([790, 1185]), np.float32([782, 1285])), **{i: (m[2], m[3]) for i, m in made.items()}}
    with tempfile.TemporaryDirectory() as tmp:
        (Path(tmp) / "parts").write_bytes(pickle.dumps((make_parts(made), hands)))
        with ProcessPoolExecutor(initializer=setup, initargs=(Path(tmp) / "parts",)) as pool:
            frames, points = zip(*pool.map(frame, times))
    sheets, places = pack(frames)
    for old in HERE.glob(f"frames-{kind}-*.webp"):
        old.unlink()
    files = [f"frames-{kind}-{i + 1}.webp" for i in range(len(sheets))]
    with ThreadPoolExecutor() as pool:
        list(pool.map(lambda a: Image.fromarray(a[0]).save(HERE / a[1], quality=88, method=4), zip(sheets, files)))
    out, start = HERE / "frames.js", "const FRAMES = "
    data = json.loads(out.read_text(encoding="utf-8").split(start)[1].rstrip(";\n")) if out.exists() else {}
    data |= {"scale": KEEP, "size": [round(W * KEEP), round(H * KEEP)], kind: {"files": files, "hit": real(hit), "end": real(end), **{k: real(v) for k, v in more.items()}, "shots": [{"at": real(t), "name": name(t), "cut": c, **p} for t, c, p in zip(times, places, points)]}}
    out.write_text("// src/strike.py（打撃）・magic.py（魔法）・guard.py（ガード）が作る。at＝見せ始める秒、name＝何をしている所か、cut＝[files の何番目か, 絵の中の x, y, 幅, 高さ, こまの中の x, y]、head・gem・foot＝こまの中の、頭・宝石の真ん中と、つえの下の端、scale＝立ち絵の画素との比\n" + start + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(kind, len(frames), "こま", files, [(HERE / f).stat().st_size for f in files])


if __name__ == "__main__":
    # 伸ばしたあとで、動きの速い所は1秒60コマ、ふるえている所は30コマほど。最後のこまは最初の構えと同じなので、入れない
    run("strike", [0] + span(0, HIT, 34) + span(HIT, .5, 14) + span(.5, BACK, 14) + span(BACK, END, 28)[:-1], name, HIT, END, {"back": BACK}, SLOW)
