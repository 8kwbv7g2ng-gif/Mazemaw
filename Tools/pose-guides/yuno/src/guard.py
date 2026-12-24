"""ガードの動き（構え → つえを前へかざす → 光の壁で受ける → 押されてこらえる → 構えに戻る）を作る。ゲームには入らない
つえは真っすぐ立ったまま前へ出るだけなので、新しい絵は要らない。服・顔・つえは立ち絵の1枚、腕は、立ち絵の腕と、打撃の絵の「半分上げた腕」（strike.py の 2）を使う。光の壁は、ページがかく仮の絵（index.html の ward）
姿勢は、ユーザーが選んだ見本（src/poses.js のガードの2番）に合わせる。時間は、打撃・魔法と同じ「遅い」（全体2秒。ユーザーが決めた）にそろえる
使い方：python3 src/guard.py ../../character-src/yuno モデルのフォルダ → frames-guard-*.webp・frames.js。約45秒"""
import numpy as np
import strike as S
from fix_sheet import soft

RAISE, HIT, BACK, END = .36, .84, 1.42, 2.      # つえをかざし終わる秒（光の壁はこの少し前から広がる）、敵の攻撃が壁に当たる秒、構えに戻り始める秒、終わり
KEYS = [(0, 1, 0), (RAISE, "hold", 0)]
AT = lambda k: slice(S.NAMES.index(k) * 2, S.NAMES.index(k) * 2 + 2)
n = len(S.NAMES) * 2


def shove(v, x, y, turn, nod):
    """姿 v を、足は動かさずに、うしろへ押す。x・y＝上半身のずれ、turn＝つえの傾き（度）、nod＝頭の傾き（度）"""
    v = v.copy()
    for k, g in (("nb", 1), ("nf", 1), ("ub", .8), ("wb", .45), ("wf", .45), ("bt", .5), ("bl", .3), ("br", .3), ("cw", 1.15), ("fc", 1.15), ("ci", 1), ("ct", 1.05), ("af", .15), ("ab", .15)):
        v[AT(k)] += np.float32([x, y]) * g
    v[n:n + 2] += np.float32([x, y]) * 1.15
    v[n + 5:n + 7] += np.float32([x * .72, y * .7])      # 頭は、体より少なく引く。引きすぎると、口の前に、えりの内がわが見える
    v[n + 2] += np.radians(turn)
    v[n + 4] += np.radians(nod)
    return v


def extra(state):
    hold = state[2].copy()      # つえを真っすぐ、少し敵の方へ傾けてかざす。顔は敵を見る
    hold[n + 2], hold[n + 4] = np.radians(3), np.radians(-3)
    hold[n + 6] -= 13      # 口もとが、えり巻きに隠れないようにする
    state |= {"hold": hold, "brace": shove(hold, -34, 10, -7, 3)}


def pose(t):
    if t <= RAISE:
        return S.glide(t, KEYS)
    u = t - HIT
    push = float(soft(0, .08, u) * (1 - .7 * soft(.2, .56, u)))      # 当たると一気に押され、こらえて押し返す
    v = S.STATE["hold"] * (1 - push) + S.STATE["brace"] * push
    ready = 3 * np.sin((t - RAISE) * 5.2) * soft(RAISE, RAISE + .15, t) * (1 - soft(HIT - .08, HIT, t))      # 待つ間の、浅い息
    shake = 2.4 * np.sin(max(u, 0) * 62) * np.exp(-max(u, 0) * 6)
    v = shove(v, shake, ready, .25 * shake, 0)
    s = float(soft(BACK, END, t))
    return v * (1 - s) + S.STATE[1] * s, 2, 1 if t > BACK else 2, s, S.mixing(2, 1, s)


def look(t):
    """当たる瞬間に、ぎゅっと目をつぶり、そっと開ける。泣き顔にはしない"""
    return soft(HIT - .12, HIT - .01, t) - soft(HIT + .28, HIT + .44, t), 0


name = lambda t: "構え" if t <= 0 else "つえをかざす" if t < RAISE - .002 else "壁を張る" if t < HIT - .002 else "受ける" if t < HIT + .2 else "こらえる" if t <= BACK + .001 else "構えに戻る"

S.pose, S.look, S.extra = pose, look, extra
S.ART.update(hold=2)
S.MORPH.update({(2, 1): (.1, .9)})
S.POSES = {k: S.POSES[k] for k in (1, 2)}
S.END = END

TIMES = [0] + S.span(0, RAISE, 20) + S.span(RAISE, HIT, 13) + S.span(HIT, HIT + .24, 12) + S.span(HIT + .24, BACK, 10) + S.span(BACK, END, 28)[:-1]      # 動きの速い所ほど細かく

if __name__ == "__main__":
    S.run("guard", TIMES, name, HIT, END, {"wall": .22, "back": BACK})
