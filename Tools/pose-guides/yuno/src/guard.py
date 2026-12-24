"""ガードの動き（構え → つえを前へかざす → 光の盾で受ける → 反動でのけぞる → 前のめりで踏んばる → 構えに戻る）を作る。ゲームには入らない
つえは立てたまま動くので、新しい絵は要らない。服・顔・つえは立ち絵の1枚、腕は、立ち絵の腕と、打撃の絵の「半分上げた腕」（strike.py の 2）を使う。光の盾と、体ごとうしろへ滑る動きは、ページが足す（index.html の ward・slide）
もとの見本は、ユーザーが選んだガードの2番（src/poses.js）。はじめに作った細い壁と小さな押され方は「シールドに迫力がない。もっと大きく反動を受けている感じに」と言われたので、のけぞりと踏んばりを足した
使い方：python3 src/guard.py ../../character-src/yuno モデルのフォルダ → frames-guard-*.webp・frames.js。約45秒"""
import numpy as np
import strike as S
from fix_sheet import soft

RAISE, HIT, STOP, BLOWN, PRESS, BACK, END = .34, .84, .05, 1.01, 1.46, 1.68, 2.3      # つえをかざし終わる秒、敵の攻撃が当たる秒、当たって止まる長さ、のけぞり切る秒、踏んばる姿になる秒、構えに戻り始める秒、終わり
KEYS = [(0, 1, 0), (RAISE, "hold", 0), (HIT - .06, "ready", 0), (HIT + STOP, "ready", 0), (BLOWN, "blown", 0), (1.15, "sway", 0), (PRESS, "press", 0), (BACK, "press", 0), (END, 1, 0)]
AT = lambda k: slice(S.NAMES.index(k) * 2, S.NAMES.index(k) * 2 + 2)
n = len(S.NAMES) * 2
TORSO, SLEEVE, SKIRT = ("nb", "nf", "ub", "wb", "wf", "bt", "bl", "br"), ("ci", "ct", "cw", "fc"), ("af", "ab", "HL", "BL", "HM", "DL", "HB")


def body(base, to, much, hands, turn, head, nod, flare=0):
    """base の姿から、上半身を to の姿へ much だけ動かす。hands＝両手のずれ、turn＝つえの傾き（度）、head＝頭のずれ、nod＝頭の傾き（度）、flare＝すそが風でうしろへ広がる強さ（打撃の振り下ろし 9 の、すその形）"""
    v, to, wide = base.copy(), S.MARKS[to].ravel(), S.MARKS[9].ravel()      # 体の目印だけを借りる。絵は使わない
    for k in TORSO:
        v[AT(k)] += (to[AT(k)] - base[AT(k)]) * much
    for k in SKIRT:
        v[AT(k)] += (wide[AT(k)] - base[AT(k)]) * flare
    for k, g in zip(SLEEVE, (.8, .9, 1, 1)):      # そで口は手について行き、そでの下は、体と手の間
        v[AT(k)] += np.float32(hands) * g + (v[AT("nf")] - base[AT("nf")]) * (1 - g)
    v[n:n + 2] += np.float32(hands)
    v[n + 2], v[n + 4] = np.radians(turn), np.radians(nod)
    v[n + 5:n + 7] += np.float32(head)
    return v


def extra(state):
    hold = state[2].copy()      # つえを真っすぐ、少し敵の方へ傾けてかざす。顔は敵を見る
    hold[n + 2], hold[n + 4] = np.radians(3), np.radians(-3)
    hold[n + 6] -= 13      # 口もとが、えり巻きに隠れないようにする
    state |= {"hold": hold,
              "ready": body(hold, 11, .16, (24, 6), 5, (20, 12), 1),      # 来るのに合わせて、少し前へ身がまえる
              "blown": body(hold, 6, .8, (-80, -4), -13, (-102, 13), -8, .85),      # のけぞる。大きくしすぎない（ユーザーが「少し抑えて」と決めた）
              "sway": body(hold, 6, .6, (-62, 4), -9, (-78, 14), -2, .7),
              "press": body(hold, 11, .8, (40, 58), 13, (104, 82), 10, .2)}      # 前のめりで踏んばる


def pose(t):
    v, a, b, s, mix = S.glide(t, KEYS)
    u = t - HIT
    v = v.copy()
    if t < HIT:
        breath = 3 * np.sin((t - RAISE) * 5.2) * soft(RAISE, RAISE + .15, t) * (1 - soft(HIT - .12, HIT - .02, t))      # 待つ間の、浅い息
        for k in TORSO[:3]:
            v[AT(k)] += [0, breath]
        v[n + 6] += breath
    else:
        shake = (9 * np.sin(u * 95) * (1 - soft(STOP, .3, u)) + 3.2 * np.sin(u * 70) * soft(.2, .35, u)) * (1 - soft(PRESS - HIT, BACK - HIT, u))      # 当たった瞬間は大きく、そのあとは力をこめて細かくふるえる
        for k in SLEEVE:
            v[AT(k)] += [shake, shake * .4]
        for k in TORSO[:3]:
            v[AT(k)] += [shake * .5, 0]
        v[n:n + 2] += [shake, shake * .4]
        v[n + 2] += np.radians(.35 * shake)
        v[n + 5] += shake * .6
        gust = np.sin(u * 27) * soft(.1, .2, u) * (1 - soft(.45, .8, u))      # すそが、ばたつく
        for k, g in (("HL", 26), ("BL", 20), ("ab", 14), ("DL", 9)):
            v[AT(k)] += [g * gust, -g * .7 * gust]
    return v, a, b, s, mix


def look(t):
    """当たる瞬間に、ぎゅっと目をつぶり、踏んばりながら、そっと開ける。泣き顔にはしない"""
    return soft(HIT - .08, HIT, t) - soft(PRESS - .06, PRESS + .1, t), 0


name = lambda t: "構え" if t <= 0 else "つえをかざす" if t < RAISE - .002 else "盾を張る" if t < HIT - .002 else "受ける" if t < HIT + STOP + .001 else "のけぞる" if t < 1.17 else "踏んばる" if t <= BACK + .001 else "構えに戻る"

S.pose, S.look, S.extra = pose, look, extra
S.wind = lambda t: 34 * soft(HIT + .03, HIT + .12, t) * (1 - soft(1.1, 1.55, t))
S.ART.update(hold=2, ready=2, blown=2, sway=2, press=2)
S.MORPH.update({(2, 1): (.1, .9)})
S.POSES = {k: S.POSES[k] for k in (1, 2)}
S.END = END

TIMES = [0] + S.span(0, RAISE, 19) + S.span(RAISE, HIT, 13) + S.span(HIT, 1.17, 20) + S.span(1.17, PRESS, 14) + S.span(PRESS, BACK, 6) + S.span(BACK, END, 28)[:-1]      # 動きの速い所ほど細かく

if __name__ == "__main__":
    S.run("guard", TIMES, name, HIT, END, {"stop": STOP, "wall": .2, "back": BACK})
