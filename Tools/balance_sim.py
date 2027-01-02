#!/usr/bin/env python3
"""Mazemaw 工程4：数値の骨組みの試算（3階層・2〜4人）。

試作2（Tools/prototype-explore）のルールを、3階層に広げて機械で遊ばせ、
「止まらないか・増えすぎないか・勝率が狙いの近くか・1回の長さが約1時間か」を見る。
腕前の違う3種類の機械（naive / mid / good）で遊ばせる。人の勝率は mid が近いと仮定する（仮）。

使い方: python3 Tools/balance_sim.py [--runs 400] [--players 2 3 4] [--seed 1]
数値を変えたら、制作に入ってから C# と一緒に直す（CLAUDE.md の「数値は試算スクリプトと C# を一緒に直す」）。
"""
import argparse, random, statistics

# ===== 設定（数値はここ） =====
P = dict(
    W=6, H=6, HP=40, ENERGY=3, HAND=5, HAND_MAX=10, MERGE_COST=1, MERGE_RATE=1.25,
    TRAP=5, HEAL=12, FLOOR_HEAL=12,
    # マスの割合（スタートとボス以外）。地図の大きさは人数で変える（2人=6×6、3〜4人=7×7）。ボスの最小距離は 横+縦-5
    TILE_RATIO=dict(fight=11, chest=7, rest=6, trap=1, mystery=3, empty=10),
    FLOORS=[
        dict(name="1階", solo=dict(name="小鬼", max=37, pat=[(9, "self"), (9, "self"), (16, "self")]),
             boss=dict(name="迷宮の顎", max=123, pat=[(16, "one"), (16, "one"), (11, "all")]), card_scale=1.0),
        dict(name="2階", solo=dict(name="小鬼", max=69, pat=[(17, "self"), (17, "self"), (25, "self")]),
             boss=dict(name="迷宮の顎", max=238, pat=[(22, "one"), (22, "one"), (16, "all")]), card_scale=1.4),
        dict(name="3階", solo=dict(name="小鬼", max=113, pat=[(23, "self"), (23, "self"), (30, "self")]),
             boss=dict(name="迷宮の顎", max=465, pat=[(29, "one"), (29, "one"), (21, "all")]), card_scale=1.8),
    ],
)
# 人数ごとの、敵の体力の倍率（％）。変更前は、ふつうの敵は人数で変わらなかった（どれも 100）。ボスは、前の式（0.4 + 0.3 * 人数。70・100・130・160）から、2人以上だけ1.5倍にした（2026-12-25）
# 2026-12-25 強くするカードを選べるのと、錬金の釜で易しくなった分、どの人数でも約30％になるように上げた（変更前 boss 70・150・195・240、solo 100・100・120・120）
# 2026-12-25 ボスに勝つと合成したカードを1枚残せるようにした分、もう一度約30％にそろえた（変更前 boss 95・205・270・340、solo 130・150・180・215）
# 2027-01-02 カードを役割ごとに作り直して（#37）強くなった分、1・2階の敵の作り直しと合わせて、もう一度約30％にそろえた（変更前 boss 98・225・300・380、solo 138・172・210・250）
# 2027-01-02 地図を広げて罠を減らし、2人以上が易しくなった分、もう一度約30％にそろえた（変更前 boss 250・325・395、solo 182・221・257）
P["HP_PERCENT"] = dict(boss={1: 128, 2: 265, 3: 338, 4: 412}, solo={1: 158, 2: 193, 3: 230, 4: 268})
P["SIZE_BY_PLAYERS"] = {2: 36, 3: 45, 4: 45}                 # 通れるマスの数（地図は、四角い箱の中に、枝分かれした通路として作る）
P["BOX_BY_PLAYERS"] = {2: (9, 7), 3: (10, 7), 4: (10, 7)}   # 地図を作る箱の大きさ（横, 縦）
P["SHOPS"] = (1, 3)                                         # 商人マスの数（各階、1〜3か所からランダム）。商人の効果は、この試算にはまだ入れていない
P["GROW"] = dict(newestBias=30, loopPercent=25)               # 通路の伸ばし方：直前のマスから伸ばす割合(%)、輪になる分かれ道を許す割合(%)
P["MYSTERY_BY_PLAYERS"] = {2: 3, 3: 4, 4: 4}                # ？イベントのマスの数（各階。1人は2人と同じ）。TILE_RATIO で出した数を、空きのマスと入れ替えてこの数にそろえる。イベントの効果は、この試算にはまだ入れていない
MIN_PER_STEP = 1.0  # 1歩あたりの分（試作2を遊んだ感覚：12歩で10〜15分。仮）
# ==============================

def rnd(x): return int(x + 0.5)
def party_hp(kind, mx, n):
    # 小数のまま掛けると、TypeScript 側と丸めがずれる。整数のパーセントで計算する（src/core/battle.ts の bossHpPercent・soloHpPercent と同じ）
    return (mx * P["HP_PERCENT"][kind].get(n, 100) + 50) // 100
def merge(x, y):
    a = x[0] + y[0]; g = x[1] + y[1]
    return (rnd(a * (P["MERGE_RATE"] if a > 0 else 1)), rnd(g * (P["MERGE_RATE"] if g > 0 else 1)), max(x[2], y[2]) + 1)
def starter(): return [(6, 0, 0)] * 5 + [(0, 5, 0)] * 4

class Pl:
    def __init__(s): s.hp = P["HP"]; s.deck = starter(); s.pos = (0, P["H"] - 1); s.in_boss = False; s.join_next = False; s.st = None

def new_st(deck, rng):
    d = list(deck); rng.shuffle(d); return dict(draw=d, disc=[], hand=[], energy=P["ENERGY"], block=0)
def draw_n(st, n, rng):
    for _ in range(n):
        if len(st["hand"]) >= P["HAND_MAX"]: break
        if not st["draw"]:
            st["draw"] = st["disc"]; st["disc"] = []; rng.shuffle(st["draw"])
        if not st["draw"]: break
        st["hand"].append(st["draw"].pop())
def begin_round(st, rng): st["energy"] = P["ENERGY"]; st["block"] = 0; draw_n(st, P["HAND"], rng)

def play_turn(st, enemy, incoming, hp, policy):
    """1人ぶんの番。incoming＝この番の終わりに自分に来る攻撃（来ないなら0）。"""
    hand = st["hand"]
    if policy != "naive" and st["energy"] >= 1 + P["MERGE_COST"]:
        atk = sorted([c for c in hand if c[0] > 0 and c[1] == 0], key=lambda c: -c[0])
        if len(atk) >= 2:
            x, y = atk[0], atk[1]; hand.remove(x); hand.remove(y); hand.append(merge(x, y)); st["energy"] -= P["MERGE_COST"]
    while st["energy"] > 0 and hand and enemy["hp"] > 0:
        need_guard = (policy == "good" and incoming > 0 and st["block"] < incoming and hp <= incoming * 2.5)
        gs = [c for c in hand if c[1] > 0]; as_ = [c for c in hand if c[0] > 0]
        if need_guard and gs: c = max(gs, key=lambda c: c[1])
        elif as_: c = max(as_, key=lambda c: c[0])
        elif gs: c = max(gs, key=lambda c: c[1])
        else: c = hand[0]
        hand.remove(c); st["energy"] -= 1; enemy["hp"] -= c[0]; st["block"] += c[1]; st["disc"].append(c)

def pick_chest(deck, cards, policy):
    if policy == "naive": return cards[0]
    return max(cards, key=lambda c: c[0] + 0.8 * c[1])
def chest_cards(scale, rng, n=3):
    base = [(8, 0), (0, 8), (5, 5), (10, 0), (0, 10)]; rng.shuffle(base)
    return [(rnd(a * scale), rnd(g * scale), 0) for a, g in base[:n]]

def solo_fight(pl, spec, policy, rng):
    e = dict(hp=spec["max"]); st = new_st(pl.deck, rng); turn = 0
    while True:
        turn += 1; begin_round(st, rng); d = spec["pat"][(turn - 1) % len(spec["pat"])][0]
        play_turn(st, e, d, pl.hp, policy)
        if e["hp"] <= 0: return True
        pl.hp -= max(0, d - st["block"])
        if pl.hp <= 0: return False
        st["disc"] += st["hand"]; st["hand"] = []
        if turn > 60: return False

def set_size(N):
    P["W"], P["H"] = P["BOX_BY_PLAYERS"][N]; P["CELLS"] = P["SIZE_BY_PLAYERS"][N]
    area = P["CELLS"] - 2; tot = sum(P["TILE_RATIO"].values())
    P["TILES"] = {k: rnd(v * area / tot) for k, v in P["TILE_RATIO"].items()}
    P["TILES"]["empty"] += area - sum(P["TILES"].values())
    more = min(P["MYSTERY_BY_PLAYERS"][N], P["TILES"]["mystery"] + P["TILES"]["empty"]) - P["TILES"]["mystery"]
    P["TILES"]["mystery"] += more; P["TILES"]["empty"] -= more

def gen_tiles(rng):
    """枝分かれした通路の地図（src/core/map.ts の鏡写し。乱数の並びは違うが、作り方は同じ）"""
    W, H = P["W"], P["H"]; start = (0, H - 1); cells = [start]; opened = {start}; active = [start]; restarts = 0; guard = 0
    def nb(c): return [(c[0] + dx, c[1] + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= c[0] + dx < W and 0 <= c[1] + dy < H]
    def oc(c): return sum(1 for n in nb(c) if n in opened)
    while len(cells) < P["CELLS"] and guard < 20000:
        guard += 1
        if not active:
            if restarts >= 3: break
            restarts += 1; active = list(cells); rng.shuffle(active)
        i = len(active) - 1 if rng.randrange(100) < P["GROW"]["newestBias"] else rng.randrange(len(active))
        cand = [n for n in nb(active[i]) if n not in opened and (oc(n) <= 1 or (oc(n) == 2 and rng.randrange(100) < P["GROW"]["loopPercent"]))]
        if not cand: active.pop(i); continue
        c = rng.choice(cand); opened.add(c); cells.append(c); active.append(c)
    dist = {start: 0}; q = [start]
    for c in q:
        for n in nb(c):
            if n in opened and n not in dist: dist[n] = dist[c] + 1; q.append(n)
    far_d = max(dist.values()); far = [c for c in cells if c != start and dist[c] >= max(1, far_d * 3 // 4)]
    boss = rng.choice(far); rest = [c for c in cells if c != start and c != boss]
    pool = [k for k, n in P["TILES"].items() for _ in range(n)]; pool = (pool + ["empty"] * len(rest))[:len(rest)]
    ns = rng.randint(P["SHOPS"][0], P["SHOPS"][1])   # 商人マス：空きのマスから置き換える（足りなければ、ほかから）
    for _ in range(ns):
        k = pool.index("empty") if "empty" in pool else 0; pool[k] = "shop"
    rng.shuffle(pool)
    tiles = {start: dict(type="start", seen=True, cleared=True)}
    for c in rest: tiles[c] = dict(type=pool.pop(), seen=False, cleared=False)
    tiles[boss] = dict(type="boss", seen=False, cleared=False)
    return tiles, boss

def run_floor(players, fl, policy, rng):
    N = len(players); tiles, boss_pos = gen_tiles(rng); boss = None; step = 0
    for p in players: p.pos = (0, P["H"] - 1); p.in_boss = False; p.join_next = False; p.st = None
    while step < 300:
        step += 1; entered = []
        for i, p in enumerate(players):
            if p.in_boss: continue
            for _ in range(200):   # 戦闘や出来事が起きるマスに着くまで、続けて進む（何も起きないマスでは、番が終わらない）
                adj = [(p.pos[0] + dx, p.pos[1] + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                adj = [c for c in adj if c in tiles]
                if boss:
                    adj.sort(key=lambda c: abs(c[0] - boss_pos[0]) + abs(c[1] - boss_pos[1])); mv = adj[0]
                else:
                    un = [c for c in adj if not tiles[c]["seen"]]; mv = rng.choice(un or adj)
                p.pos = mv; t = tiles[mv]; t["seen"] = True; entered.append((i, t))
                if t["type"] == "boss":
                    if boss is None:
                        boss = dict(hp=party_hp("boss", fl["boss"]["max"], N), turn=1, ps=[i], found=step)
                        p.in_boss = True; p.st = new_st(p.deck, rng); begin_round(p.st, rng)
                    elif boss["found"] == step:
                        boss["ps"].append(i); p.in_boss = True; p.st = new_st(p.deck, rng); begin_round(p.st, rng)
                    else: p.join_next = True
                    break
                per = t["type"] in ("chest", "rest", "trap", "mystery")   # 宝箱・休憩・罠は人ごとに取れる（戦闘は共有）
                typ = "empty" if ((i in t.get("done", ())) or t["cleared"] if per else t["cleared"]) else t["type"]
                if typ in ("empty", "start"): continue
                if typ == "fight":
                    if not solo_fight(p, dict(fl["solo"], max=party_hp("solo", fl["solo"]["max"], N)), policy, rng): return False, step, boss
                elif typ == "chest":
                    if "loot" not in t: t["loot"] = chest_cards(fl["card_scale"], rng, N)   # 中身は人数分。1枚ずつ取り、全員が取ると宝箱が無くなる
                    c = pick_chest(p.deck, t["loot"], policy); t["loot"].remove(c); p.deck = p.deck + [c]
                    if not t["loot"]: t["cleared"] = True
                elif typ == "rest":
                    low = p.hp < (0.7 if policy == "good" else 0.6) * P["HP"]
                    atk = sorted([c for c in p.deck if c[0] > 0 and c[1] == 0], key=lambda c: -c[0])
                    if policy == "naive" or low or len(atk) < 2: p.hp = min(P["HP"], p.hp + P["HEAL"])
                    else:
                        x, y = atk[0], atk[1]; d = list(p.deck); d.remove(x); d.remove(y); d.append(merge(x, y)); p.deck = d
                elif typ == "trap":
                    p.hp -= P["TRAP"]
                    if p.hp <= 0: return False, step, boss
                break
        if boss:
            pat = fl["boss"]["pat"]; d, kind = pat[(boss["turn"] - 1) % len(pat)]
            targets = boss["ps"] if kind == "all" else [boss["ps"][(boss["turn"] - 1) % len(boss["ps"])]]
            for i in boss["ps"]:
                play_turn(players[i].st, boss, d if i in targets else 0, players[i].hp, policy)
            if boss["hp"] <= 0: return True, step, boss
            for i in targets:
                players[i].hp -= max(0, d - players[i].st["block"])
                if players[i].hp <= 0: return False, step, boss
            for i in boss["ps"]: s = players[i].st; s["disc"] += s["hand"]; s["hand"] = []
            for i, p in enumerate(players):
                if p.join_next: p.join_next = False; p.in_boss = True; boss["ps"].append(i); p.st = new_st(p.deck, rng)
            boss["turn"] += 1
            for i in boss["ps"]: begin_round(players[i].st, rng)
        for i, t in entered:
            if t["type"] in ("chest", "rest", "trap", "mystery"): t.setdefault("done", set()).add(i)
            elif t["type"] != "boss": t["cleared"] = True
    return False, step, boss  # 300歩で終わらない＝止まった

def run_game(N, policy, rng):
    set_size(N); players = [Pl() for _ in range(N)]; res = []
    for f, fl in enumerate(P["FLOORS"]):
        ok, steps, boss = run_floor(players, fl, policy, rng); res.append((ok, steps, boss["found"] if boss else None))
        if not ok: return False, res, players
        for p in players:
            p.hp = min(P["HP"], p.hp + P["FLOOR_HEAL"]); p.deck = p.deck + [pick_chest(p.deck, chest_cards(fl["card_scale"], rng), policy)]
    return True, res, players

def dump():
    import json
    fl = [dict(name=f["name"], cardScale=f["card_scale"], solo=dict(name=f["solo"].get("name", ""), max=f["solo"]["max"], pat=[list(x) for x in f["solo"]["pat"]]),
               boss=dict(name=f["boss"].get("name", ""), max=f["boss"]["max"], pat=[list(x) for x in f["boss"]["pat"]])) for f in P["FLOORS"]]
    print(json.dumps(dict(player=dict(hp=P["HP"], energy=P["ENERGY"], hand=P["HAND"], handMax=P["HAND_MAX"], mergeCost=P["MERGE_COST"], mergeRate=P["MERGE_RATE"], trap=P["TRAP"], heal=P["HEAL"], floorHeal=P["FLOOR_HEAL"]),
        map=dict(tileRatio=P["TILE_RATIO"], sizeByPlayers={str(k): v for k, v in P["SIZE_BY_PLAYERS"].items()}, boxByPlayers={str(k): list(v) for k, v in P["BOX_BY_PLAYERS"].items()}, grow=P["GROW"], shopMin=P["SHOPS"][0], shopMax=P["SHOPS"][1], mysteryByPlayers={str(k): v for k, v in P["MYSTERY_BY_PLAYERS"].items()}),
        hpPercentByPlayers={k: {str(n): x for n, x in v.items()} for k, v in P["HP_PERCENT"].items()}, floors=fl), ensure_ascii=False, indent=1, sort_keys=True))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--runs", type=int, default=400); ap.add_argument("--players", type=int, nargs="+", default=[2, 3, 4]); ap.add_argument("--seed", type=int, default=1); ap.add_argument("--dump", action="store_true", help="数値を data/floors.json と同じ形で出す（照合用）")
    a = ap.parse_args(); rng = random.Random(a.seed)
    if a.dump: return dump()
    print("人数 腕前  | 全クリア | 1階 2階 3階 の突破率 | 歩数/階(平均) | 目安の長さ(分) | 終了時HP平均 | 止まった")
    for N in a.players:
        for pol in ("naive", "mid", "good"):
            wins = 0; clear = [0, 0, 0]; steps = [[], [], []]; hp = []; stuck = 0
            for _ in range(a.runs):
                ok, res, players = run_game(N, pol, rng)
                wins += ok
                for k, (fok, st, _f) in enumerate(res):
                    steps[k].append(st); clear[k] += fok
                    if st >= 300: stuck += 1
                if ok: hp.append(statistics.mean(p.hp for p in players))
            reach = [a.runs] + [clear[0], clear[1]]
            rate = [("%3d%%" % (100 * clear[k] / max(1, reach[k]))) for k in range(3)]
            avg = [statistics.mean(steps[k]) if steps[k] else 0 for k in range(3)]
            full = sum(avg) * MIN_PER_STEP
            print("%d人 %-5s | %3d%%     | %s %s %s     | %4.1f %4.1f %4.1f   | %5.0f          | %s | %d" % (N, pol, 100 * wins / a.runs, rate[0], rate[1], rate[2], avg[0], avg[1], avg[2], full, ("%.0f" % statistics.mean(hp)) if hp else "-", stuck))
if __name__ == "__main__": main()
