"""被ダメージの動き（構え → びくっとする → 敵の攻撃が当たる → よろける → つえを床につく → すがる → 立ち直る）を作る。ゲームには入らない
つえは立てたままで、腕の形もほとんど変わらないので、新しい絵は要らない。服・腕・顔・つえは、立ち絵の1枚だけを使う
続けて攻撃されても変に見えないように、すがった姿（AGAIN）と、すがったまま次を受けて .6 秒あと（LOOP）を、まったく同じ姿にしてある。AGAIN から LOOP までのこまは、2回目からの分。1回だけなら飛ばし、続くならその回数だけくり返す
もとの見本は、ユーザーが選んだ被ダメージの3番（src/poses.js）
使い方：python3 src/hurt.py ../../character-src/yuno モデルのフォルダ → frames-hurt-*.webp・frames.js。約30秒"""
import numpy as np
import strike as S
from fix_sheet import soft
from guard import AT, SLEEVE, TORSO, body, n      # 姿を計算で作る所は、ガードと同じ。動きの決まり（S.pose など）は、下で全部入れかえる

HIT, STOP, REEL, PLANT, AGAIN, LOOP, BACK, END = .6, .05, .79, 1., 1.2, 1.8, 2.25, 2.95      # 攻撃が当たる秒、当たって止まる長さ、よろけ切る秒、つえが床につく秒、すがる秒（ここから次を受けられる）、次を受けてすがり直した秒、立ち直り始める秒、終わりの秒
KEYS = [(0, 1, 0), (.34, 1, 0), (HIT - .08, "flinch", 0), (HIT + STOP, "flinch", 0), (REEL, "reel", 0), (PLANT, "plant", 1), (AGAIN, "cling", 0),
        (AGAIN + STOP, "cling", 0), (AGAIN + .18, "wince", 0), (AGAIN + .38, "settle", 1), (LOOP, "cling", 0), (BACK, "cling", 0), (END, 1, 0)]
FLOOR = 680      # つえを持つ所から、下の先までの長さ


def planted(base, bend, sink, lean, nod, head, flare=0):
    """つえを床についたまま、体をあずけた姿。bend＝前へ折る深さ、sink＝腰が落ちる長さ、lean＝つえの傾き（度）。つえの先は、いつも同じ所につく"""
    grab = np.float32([54 + FLOOR * np.sin(np.radians(lean - 1)), 22])
    v = body(base, 11, bend, grab, lean, head, nod, flare)
    for k, g in (("nb", 1.25), ("nf", 1.25), ("ub", 1.15), ("wb", 1), ("wf", 1), ("bt", 1), ("bl", .75), ("br", .75), ("ci", .7), ("ct", .6), ("af", .35), ("ab", .35), ("DR", .3), ("DL", .3)):
        v[AT(k)] += [0, sink * g]
    v[n + 6] += sink * 1.25
    return v


def extra(state):
    one = state[1].copy()
    cling = planted(one, .76, 108, 0, 33, (158, 122), .9)      # うつむいて、つえに体をあずける。腰を深く落とし、引いた足の分、すそをうしろへ広げる（見本に合わせた）
    wince = planted(one, .64, 100, -2.2, 23, (106, 92), 1.05)      # すがったまま、少しだけ押される
    state |= {"flinch": body(one, 6, .1, (-10, -6), 0, (-14, 10), 5),
              "reel": body(one, 6, .62, (-58, -34), 7, (-84, 34), -11, .8),      # 打たれてよろけ、つえが床からうく
              "plant": planted(one, .6, 78, 0, 22, (110, 90), .85), "cling": cling, "wince": wince, "settle": cling + (wince - cling) * .22}


def pose(t):
    v, a, b, s, mix = S.glide(t, KEYS)
    v = v.copy()
    for hit, still, big in ((HIT, .5, 8), (AGAIN, .5, 5)):      # 当たった瞬間の、細かいふるえ。次を受ける時には消えている
        u = t - hit
        if 0 <= u < still:
            shake = big * np.sin(u * 90) * (1 - soft(STOP, .24, u))
            for k in TORSO[:3]:
                v[AT(k)] += [shake, 0]
            v[n + 5] += shake * 1.2
    puff = 5 * np.sin((t - LOOP) * 11) * soft(LOOP, LOOP + .12, t) * (1 - soft(BACK - .05, BACK + .2, t))      # 肩で息をする
    for k in TORSO[:3]:
        v[AT(k)] += [0, puff]
    v[n + 6] += puff
    return v, a, b, s, mix


def reach(v):
    """奥のそでの向き。手はつえに残り、体だけ沈むので、肩の方が下がる。下がりすぎる分は、だんだんゆるめる"""
    move = v - S.STATE[1]
    sunk = (move[AT("nf")][1] + move[AT("wf")][1]) / 2 - move[n + 1]
    turn = np.tanh(max(0, sunk) / 95)
    return [(np.radians(k) * turn, pull * turn) for k, pull in ((52, 34), (42, 20), (32, 0))]      # 手前のそでとの間に穴があかないように、下向きの物を敷いて、布の厚みにする


def look(t):
    """当たる瞬間に、ぎゅっと目をつぶり、すがってから、涙をこらえて開ける。続けて受ける間は、つぶったまま。涙目と「ふるえる口」は、打撃と同じ（ユーザーが決めた）"""
    return soft(HIT - .08, HIT - .01, t) - soft(LOOP + .1, LOOP + .26, t), soft(HIT, REEL, t) - soft(BACK + .3, END - .06, t)


name = lambda t: "構え" if t <= .34 else "びくっとする" if t < HIT - .002 else "当たる" if t < HIT + STOP + .001 else "よろける" if t < .9 else "つえをつく" if t < AGAIN - .06 else "すがる" if t < AGAIN - .002 else "すがったまま受ける" if t < AGAIN + .3 else "すがる" if t <= LOOP + .1 else "息をととのえる" if t <= BACK + .001 else "立ち直る"

S.pose, S.look, S.extra, S.REACH = pose, look, extra, reach
S.wind = lambda t: 26 * soft(HIT + .04, HIT + .12, t) * (1 - soft(HIT + .2, HIT + .5, t)) + 14 * soft(AGAIN + .04, AGAIN + .12, t) * (1 - soft(AGAIN + .18, AGAIN + .5, t))
S.ART.update(flinch=1, reel=1, plant=1, cling=1, wince=1, settle=1)
S.POSES = {k: S.POSES[k] for k in (1, 2)}
S.END = END

TIMES = [0] + S.span(.34, HIT, 7) + S.span(HIT, AGAIN, 34) + S.span(AGAIN, LOOP, 28) + S.span(LOOP, BACK, 13) + S.span(BACK, END, 32)[:-1]      # 動きの速い所ほど細かく

if __name__ == "__main__":
    S.run("hurt", TIMES, name, HIT, END, {"stop": STOP, "again": AGAIN, "loop": LOOP, "back": BACK})
