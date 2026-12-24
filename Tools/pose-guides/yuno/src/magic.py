"""魔法の動き（構え → つえを持ち上げる → 地面を突く → 祈る → 構えに戻る）を作る。ゲームには入らない
つえは真っすぐ立ったままで、手が上がって下がるだけなので、新しい絵は要らない。服・顔・つえは立ち絵の1枚、腕は、立ち絵の腕と、打撃の絵の「半分上げた腕」「高く上げた腕」（strike.py の 2 と 8）を使う。
姿勢と時間は、ユーザーが選んだ見本（src/poses.js の攻撃の2番）に合わせる
使い方：python3 src/magic.py ../../character-src/yuno モデルのフォルダ → frames-magic-*.webp・frames.js。約45秒"""
import numpy as np
import strike as S
from fix_sheet import soft

TOP, DROP, STOMP, HIT, BACK, END = .34, .42, .52, .6, 1.25, 2.      # いちばん上に着く秒、下ろし始める秒、つえが地面に当たる秒、敵に光が当たる秒、構えに戻り始める秒、終わり。前の速さ（全体1.2秒）は速すぎた（ユーザーの指摘）。突く瞬間だけは、すばやいまま
KEYS = [(0, 1, 0), (.16, "lift", 1), (TOP, "top", 0), (DROP, "peak", 0), (.478, "fall", 1), (STOMP, "stomp", 2)]
AT = lambda k: slice(S.NAMES.index(k) * 2, S.NAMES.index(k) * 2 + 2)
n = len(S.NAMES) * 2


def crouch(state, deep, tilt, grab):
    """立ち絵の腕のまま、体を前へかがめた姿。deep＝かがむ深さ（1＝打撃で叩いた時と同じ）、tilt＝頭の傾き（度）、grab＝両手の場所が、構えからどれだけ動くか"""
    one, v = state[1], state[1] * (1 - deep) + state[11] * deep
    for k, g in (("cw", 1), ("fc", 1), ("ci", .45), ("ct", .5)):      # そで口は手について行き、そでの先は、体と手の間
        v[AT(k)] = one[AT(k)] + np.float32(grab) * g + (v[AT("nf")] - one[AT("nf")]) * (1 - g)
    v[n:n + 5] = [*(one[n:n + 2] + grab), np.radians(1), one[n + 3], np.radians(tilt)]
    return v


def extra(state):
    top = state[8] * .85 + state[1] * .15      # つえを真っすぐ、いちばん高く。少し見上げる
    top[n + 2:n + 5] = [np.radians(-3), state[8][n + 3], np.radians(-15)]
    stomp = crouch(state, .5, 9, (42, 22))
    lift, fall = state[2] * .8 + state[1] * .2, state[2] * .62 + stomp * .38      # 上げる途中と、下ろす途中。腕は、打撃の「半分上げた腕」（2）
    for v, lean, tilt in ((lift, -1, -8), (fall, -1, -3)):
        v[n + 2:n + 5] = [np.radians(lean), state[2][n + 3], np.radians(tilt)]
    peak = top.copy()      # ためる間も、ほんの少し上がり続ける
    peak[n + 1] -= 8
    for k in ("cw", "fc"):
        peak[AT(k)] -= [0, 8]
    state |= {"lift": lift, "top": top, "peak": peak, "fall": fall, "stomp": stomp, "pray": crouch(state, .56, 21, (42, 22))}


def pose(t):
    if t <= STOMP:
        return S.glide(t, KEYS)
    u, down = t - STOMP, soft(.08, .42, t - STOMP)
    v = S.STATE["stomp"] * (1 - down) + S.STATE["pray"] * down
    jolt = np.exp(-u * 9) * np.sin(u * 25)      # 突いた勢いで、体が一度沈んで戻る。つえは地面から動かない
    for k in ("nb", "nf", "ub"):
        v[AT(k)] += [5 * jolt, 15 * jolt]
    for k in ("wb", "wf", "bt", "bl", "br", "ci", "ct"):
        v[AT(k)] += [2 * jolt, 10 * jolt]
    v[n + 4:n + 7] += [np.radians(5 * jolt), 7 * jolt, 18 * jolt]
    v[n + 2] += np.radians(1.1 * jolt)
    calm = 3.5 * np.sin((t - .8) * 4.2) * soft(.7, .95, t)      # 祈る間の、浅い息
    for k in ("nb", "nf", "ub"):
        v[AT(k)] += [0, calm]
    v[n + 6] += calm
    s = float(soft(BACK, END, t))
    return v * (1 - s) + S.STATE[1] * s, 1, 1, s, 0


def look(t):
    """突いたあと、そっと目をふせて祈り、立ち上がりながら開ける。泣き顔にはしない"""
    return soft(.68, .84, t) - soft(1.34, 1.54, t), 0


name = lambda t: "構え" if t <= 0 else "つえを持ち上げる" if t < TOP - .02 else "ためる" if t < DROP + .001 else "下ろす" if t < STOMP - .001 else "地面を突く" if t < HIT - .001 else "光の柱" if t < .8 else "祈る" if t <= BACK + .001 else "構えに戻る"

S.pose, S.look, S.extra = pose, look, extra
S.ART.update(lift=2, top=8, peak=8, fall=2, stomp=1)
S.SAME.update({(2, 8): (.2, .8), (8, 2): (.2, .8)})
S.MORPH.update({(2, 1): (.1, .9)})
S.POSES = {k: S.POSES[k] for k in (1, 2, 8, 11)}
S.END = END

TIMES = [0] + S.span(0, TOP, 20) + S.span(TOP, DROP, 3) + S.span(DROP, STOMP, 6) + S.span(STOMP, .84, 14) + S.span(.84, BACK, 11) + S.span(BACK, END, 28)[:-1]      # 動きの速い所ほど細かく

if __name__ == "__main__":
    S.run("magic", TIMES, name, HIT, END, {"stomp": STOMP, "back": BACK})
