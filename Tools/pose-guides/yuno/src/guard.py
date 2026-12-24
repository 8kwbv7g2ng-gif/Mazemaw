"""ガードの動き（構え → つえを前へかざして踏んばる → 光の盾で受けて少し押される → 踏んばり直す → 構えに戻る）を作る。ゲームには入らない
つえは立てたまま動くので、新しい絵は要らない。服・顔・つえは立ち絵の1枚、腕は、立ち絵の腕と、打撃の絵の「半分上げた腕」（strike.py の 2）を使う。光の盾と、体ごとうしろへ滑る動きは、ページ（index.html の ward・slide）がかく
続けて攻撃されても変に見えないように（ユーザー）、受ける前と、受けて .6 秒あと（AGAIN）を、まったく同じ「踏んばった姿」にしてある。2回目からは、HIT から AGAIN までのこまを、受けた回数だけくり返す。目は、続く間ずっとつぶっておく（毎回開けると、まばたきに見える）
もとの見本は、ユーザーが選んだガードの2番（src/poses.js）
使い方：python3 src/guard.py ../../character-src/yuno モデルのフォルダ → frames-guard-*.webp・frames.js。約30秒"""
import numpy as np
import strike as S
from fix_sheet import soft

RAISE, HIT, STOP, KICK, SETTLE, AGAIN, BACK, END = .34, .84, .05, 1.0, 1.2, 1.44, 1.66, 2.28      # つえをかざし終わる秒、敵の攻撃が当たる秒、当たって止まる長さ、押され切る秒、ほぼ戻る秒、踏んばった姿に戻る秒（ここから次を受けられる）、構えに戻り始める秒、終わりの秒
KEYS = [(0, 1, 0), (RAISE, "hold", 0), (HIT - .08, "brace", 0), (HIT + STOP, "brace", 0), (KICK, "jolt", 0), (SETTLE, "settle", 1), (AGAIN, "brace", 0), (BACK, "brace", 0), (END, 1, 0)]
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
    brace = body(hold, 11, .32, (28, 18), 7, (40, 28), 3, .06)      # 少し前へ体重をかけて、踏んばる
    jolt = body(hold, 6, .2, (-14, 0), -1, (-18, 8), -1, .5)      # 押されて、少しだけ反る。大きくしない（ユーザーが3回「抑えて」と言った）
    state |= {"hold": hold, "brace": brace, "jolt": jolt, "settle": brace + (jolt - brace) * .22}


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
        still = 1 - soft(.4, .56, u)      # AGAIN には、ふるえも、すそのばたつきも消えている。残すと、次を受けた時に絵が飛ぶ
        shake = (7 * np.sin(u * 95) * (1 - soft(STOP, .28, u)) + 2.4 * np.sin(u * 70) * soft(.2, .3, u)) * still      # 当たった瞬間は大きく、そのあとは力をこめて細かくふるえる
        for k in SLEEVE:
            v[AT(k)] += [shake, shake * .4]
        for k in TORSO[:3]:
            v[AT(k)] += [shake * .5, 0]
        v[n:n + 2] += [shake, shake * .4]
        v[n + 2] += np.radians(.35 * shake)
        v[n + 5] += shake * .6
        gust = np.sin(u * 27) * soft(.1, .2, u) * still      # すそが、ばたつく
        for k, g in (("HL", 26), ("BL", 20), ("ab", 14), ("DL", 9)):
            v[AT(k)] += [g * gust, -g * .7 * gust]
    return v, a, b, s, mix


def look(t):
    """当たる瞬間に、ぎゅっと目をつぶり、受け終わったら、そっと開ける。泣き顔にはしない"""
    return soft(HIT - .08, HIT, t) - soft(AGAIN, AGAIN + .16, t), 0


name = lambda t: "構え" if t <= 0 else "つえをかざす" if t < RAISE - .002 else "盾を張る" if t < HIT - .002 else "受ける" if t < HIT + STOP + .001 else "押される" if t < SETTLE - .06 else "踏んばる" if t <= BACK + .001 else "構えに戻る"

S.pose, S.look, S.extra = pose, look, extra
S.wind = lambda t: 26 * soft(HIT + .03, HIT + .11, t) * (1 - soft(HIT + .18, HIT + .54, t))
S.ART.update(hold=2, brace=2, jolt=2, settle=2)
S.MORPH.update({(2, 1): (.1, .9)})
S.POSES = {k: S.POSES[k] for k in (1, 2)}
S.END = END

TIMES = [0] + S.span(0, RAISE, 19) + S.span(RAISE, HIT, 13) + S.span(HIT, AGAIN, 32) + S.span(AGAIN, BACK, 6) + S.span(BACK, END, 29)[:-1]      # 動きの速い所ほど細かく

if __name__ == "__main__":
    S.run("guard", TIMES, name, HIT, END, {"stop": STOP, "wall": .2, "again": AGAIN, "back": BACK})
