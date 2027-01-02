"""カード見直しの案（plan.py）を、data/ の今のカードと突き合わせて点検する。
使い方：python3 Tools/card-plan/check.py          キャラごとの、今と案の枚数も出る
見ること：1ビルド20枚か／同じ役割に、効果が同じカードが無いか／引く・エネルギーの枚数／レシピの2枚が残っているか／外したカードの数え漏れ
作り終えた役割（plan.py の DONE）は、ゲームの data/ を読んで、同じことを確かめる。外したカードが、もう出ないか（retired）も見る
"""
import json, os, sys, collections
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, "..", "..")
sys.path.insert(0, here)
from plan import CARDS, OUT, OUT_BY, BUILD, DONE, BEFORE
load = lambda n: json.load(open(os.path.join(root, "data", n), encoding="utf-8"))
cards = load("cards.json"); C = {c["id"]: c for c in cards["cards"]}; ch = load("characters.json"); rec = load("recipes.json")["recipes"]
ROLES = ["attack", "defense", "support", "heal", "luck"]; JA = {r: ch["roles"][r]["ja"] for r in ROLES}
WHO = {r: [c["id"] for c in ch["characters"] if c["role"] == r] for r in ROLES}; NAME = {c["id"]: c["name"] for c in ch["characters"]}
now = {r: list(ch["roles"][r]["cards"]) for r in ROLES}
for x in rec: next(now[r] for r in ROLES if x["a"] in now[r]).append(x["result"])

def sig(c):
    """効果の組（数字は見ない）。「守り○を得る」が付いただけのちがいは、同じと数える"""
    s = set()
    for k, v in c.items():
        if k in ("id", "name", "text", "cost", "a", "g", "by", "pair", "once", "mergeOnly", "starter", "retired", "mark", "up"): continue      # up（休憩で強くしたとき）は、数字が少し増えるだけなので、効果の組には入れない
        if k == "evolve": s |= {"evolve." + p for st in v for p in st["set"]}
        elif k == "power": s |= {"power." + p for p in v}
        elif k in ("onHit", "onMiss"): s |= {k + "." + p for p in v}
        elif k in ("summon", "ghost"): s |= {k + "." + p for p in v if p not in ("name", "turns")}
        else: s.add(k)
    if c.get("a"): s.add("A")
    if c.get("g") and not s: s.add("G")
    return " ".join(sorted(s))
def plain(c): return c["text"].replace("{a}", str(c.get("a", 0))).replace("{g}", str(c.get("g", 0)))
def kind(c): return "強化" if "power" in c else "攻撃" if c.get("a") or c.get("blockAtk") else "スキル"
def draws(c): return bool(any(c.get(k) for k in ("draw", "drawAttack", "drawIfBleed", "drawPerBleed", "redraw", "drawIfBlock", "drawIfHit", "drawIfTaunt", "drawAll", "drawGuard", "calmDraw", "drawPerBuff", "drawPerEnergy", "drawPerStatus", "drawPerFollow", "drawHeal", "drawPerHeal", "drawIfDisc", "fromDisc", "drawPerSummon", "drawIfPoison")) or "draw" in c.get("onHit", {}) or "draw" in c.get("cliff", {}) or "atkDraw" in c.get("power", {}) or "draw" in c.get("ifStance", {}))
def gives(c): return bool(c.get("energy", 0) > 0 or c.get("nextEnergy", 0) > 0 or any(c.get(k) for k in ("killEnergy", "free", "energyIfBleed", "energyPerHit", "skillLess", "buffLess", "energyPerSkill", "energyPerSummon", "onceLess", "healFree")) or {"energy", "blockEnergy", "missEnergy"} & set(c.get("power", {})) or "energy" in c.get("onMiss", {}) or "energy" in c.get("onHit", {}) or "energy" in c.get("cliff", {}))
BYNAME = {c["name"]: c["id"] for c in C.values()}

err = []
for x in CARDS:
    done = x["role"] in DONE
    if done and not x["id"]: x["id"] = BYNAME.get(x["name"])
    c = C.get(x["id"]) if x["id"] else None
    if done and not c: err.append(f"{x['name'] or x['id']}：data に無い"); continue
    if done and x["st"] != "合成専用": x.update(name=c["name"], text=plain(c), sig=sig(c), kind=kind(c), cost="X" if c.get("xHits") else c.get("cost", 1), art="", f="d" * draws(c) + "e" * gives(c) + "o" * bool(c.get("once")))
    elif x["st"] in ("残す", "合成専用"): x.update(name=c["name"], text=plain(c), sig=sig(c), kind=kind(c), cost=c.get("cost", 1), art="今の絵のまま")
    if x["st"] == "直す" and not x["name"]: x["name"] = c["name"]
    if x["st"] == "合成専用" and c.get("once") or x["st"] == "残す" and c.get("once"): x["f"] += "" if "o" in x["f"] else "o"
    if x["st"] in ("残す", "合成専用"):
        for on, m in ((draws(c), "d"), (gives(c), "e")):
            if x["st"] == "合成専用": x["f"] += m if on else ""
            elif on != (m in x["f"]): err.append(f"{x['name']}：しるし {m} が、今のデータとちがう")
    x["whos"] = WHO[x["role"]] if x["who"] == "all" else x["who"].split("+")
    if x["id"] and x["id"] not in now[x["role"]]: err.append(f"{x['name']}：役割がちがう")

# ご褒美3枚に、自分のビルドのカードが何枚入るか（今の決まり：専用60％・ふつうのカードは最大1枚・珍しさの重み100/40/10）
def rar(cost, once): return 100 if not once and cost != "X" and cost < 2 else 10 if cost == 3 else 40
def seen(pool, mine, n=20000, boost=1, seed=1):
    import random
    rng = random.Random(seed); got = none = 0; w0 = [w * (boost if i in mine else 1) for i, w in pool]
    for _ in range(n):
        plain = 0; items = [i for i, _ in pool]; ws = list(w0); k = 0
        for _ in range(3):
            if rng.random() >= 0.6 and plain < 1: plain += 1; continue
            j = rng.choices(range(len(items)), ws)[0]; k += items[j] in mine; items.pop(j); ws.pop(j)
        got += k; none += k == 0
    return got / n, none / n * 100

PLAN = {w: [x for x in CARDS if w in x["whos"]] for r in ROLES for w in WHO[r]}
for w, xs in PLAN.items():
    if len(xs) != 20: err.append(f"{NAME[w]}：{len(xs)}枚")
    if sum(x["st"] == "合成専用" for x in xs) != 2: err.append(f"{NAME[w]}：合成専用が2枚でない")
    for j in ("仕込む", "のばす", "引く", "しのぐ", "決める", "エネルギー"):
        if not any(x["job"] == j for x in xs): err.append(f"{NAME[w]}：「{j}」が無い")
    if not 3 <= sum("d" in x["f"] for x in xs if x["st"] != "合成専用") <= 5: err.append(f"{NAME[w]}：引くカード {sum('d' in x['f'] for x in xs)}枚")
for r in ROLES:
    xs = [x for x in CARDS if x["role"] == r]; same = collections.defaultdict(list)
    for x in xs:
        if x["st"] != "合成専用": same[x["sig"]].append(x["name"])
    err += [f"{JA[r]}：効果が同じ {v}" for v in same.values() if len(v) > 1]
    mm = collections.Counter(x["sig"] for x in xs if x["st"] == "合成専用"); err += [f"{JA[r]}：合成専用どうしが同じ {k}" for k, v in mm.items() if v > 1]
    used = {x["id"] for x in xs if x["id"]}; miss = set(now[r]) - used - set(OUT_BY[r]); both = used & set(OUT)
    if miss or both: err.append(f"{JA[r]}：数え漏れ {[C[i]['name'] for i in miss]}／残すのに外す {both}")
    left = [C[i]["name"] for i in OUT_BY[r] if (i not in now[r] and bool(C[i].get("retired"))) != (r in DONE)]      # 作り終えた役割では外れていて、まだの役割では残っているはず
    if left: err.append(f"{JA[r]}：外したはずなのに出る、または、まだなのに外れている {left}")
    ids = {x["id"] for x in xs if x["st"] != "合成専用"}
    for x in xs:
        if x["st"] == "合成専用" and not set(x["pair"]) <= ids: err.append(f"{x['name']}：もとの2枚が無い")
names = collections.Counter(x["name"] for x in CARDS); err += [f"同じ名前 {n}" for n, v in names.items() if v > 1]
err += [f"{x['name']}：今のカードと同じ名前" for x in CARDS if x["st"] == "新しい" and x["role"] not in DONE and any(c["name"] == x["name"] for c in C.values())]

# 今の状態：キャラごとに、そのビルドの効果を持つ専用カード
T = {"kiri": "hits handHits growHits scaleHand allAttackA killEnergy", "zakuro": "bleed bleedBurst perBleed extendBleed leech power.bleedOnAttack", "kanna": "hurt hpHits lostHpAdd", "zanku": "lowHpMult dbl noBlock noBlockBonus selfAtk power.atk once2",
     "noa": "blockAtk useBlock gate power.endAtk power.gAtk power.grow perHandGuard G nextAtk growG", "dario": "counter counterMult power.counter power.rage parryRet", "berta": "guardAll taunt othersG power.gAll", "rei": "parry parryAll power.cut lowGuard",
     "vio": "allyAtk allyDef nextAtkAll selfAtk", "kuroe": "charge nextEnergy giveEnergy energy chargeMult", "yohan": "poison weak stun poisonDmg usePoison ifPoison", "tomoe": "assist power.assist nextAtkOthers afterAlly bothAtk othersG",
     "yuno": "heal healAll healBuffAtk healBuffDef healIfHurt power.regen reviveIf", "carlo": "revive reviveAll perDown ifDown ifDownG power.last", "marin": "summon.a summon.g summon.h summonAtk summonTurns perSummon summonEnergy power.summonG", "nero": "revHeal power.healDmg power.healEcho healGuard",
     "jack": "gamble", "tobi": "luck power.luckEach", "lotta": "coin onHit.coin gl gx power.coinEach", "noel": "hurt hurtPct hurtOther hurtAll hpMax lowPct"}
NOW = {}
for r in ROLES:
    for w in WHO[r]:
        keys = set(T[w].split()); got = [i for i in now[r] if keys & set(sig(C[i]).split()) or C[i].get("by") == w]
        if w == "jack": got = [i for i in got if not ({"hurt", "hurtPct", "hurtOther", "hurtAll", "hpMax"} & set(C[i]))]
        ds = [i for i in got if C[i].get("draw") or C[i].get("drawAttack") or "draw" in C[i].get("onHit", {})]
        es = [i for i in got if C[i].get("energy", 0) > 0 or C[i].get("nextEnergy", 0) > 0 or C[i].get("killEnergy") or C[i].get("free") or C[i].get("summonEnergy") or "energy" in C[i].get("onMiss", {})]
        pool = [(i, rar(C[i].get("cost", 1), C[i].get("once"))) for i in now[r] if not C[i].get("mergeOnly")]
        NOW[w] = dict(ids=got, seen=seen(pool, set(got)), n=len(got), uniq=len({sig(C[i]) for i in got}), d=len(ds), e=len(es))
        if r in DONE: b = BEFORE[w]; NOW[w].update(n=b[0], uniq=b[1], d=b[2], e=b[3], seen=(None, b[4]))      # 作り直す前の数

def count(xs, st): return sum(x["st"] == st for x in xs)
if __name__ == "__main__":
    for r in ROLES:
        xs = [x for x in CARDS if x["role"] == r]; g = collections.Counter(sig(C[i]) for i in now[r] if not C[i].get("mergeOnly"))
        print(JA[r], "（ゲームに入れた）" if r in DONE else "（案）", "今", len(now[r]), "枚／効果が重なる余り", sum(v - 1 for v in g.values()), "→", len(xs), {s: count(xs, s) for s in ("残す", "直す", "新しい", "合成専用")}, "外す", len(OUT_BY[r]))
        for w in WHO[r]:
            p = PLAN[w]; a = NOW[w]
            print("   ", NAME[w], f"{'前' if r in DONE else '今'} {a['n']}枚・効果 {a['uniq']}種・引く{a['d']}・エネ{a['e']}  → {len(p)}枚・引く{sum('d' in x['f'] for x in p)}・エネ{sum('e' in x['f'] for x in p)}", dict(collections.Counter(x["job"] for x in p)), dict(collections.Counter(x["kind"] for x in p)))
        pool = [(x["name"], rar(x["cost"], "o" in x["f"])) for x in xs if x["st"] != "合成専用"]
        for w in WHO[r]:
            mine = {x["name"] for x in PLAN[w]}
            print("      ご褒美", NAME[w], "前 0枚%.0f%%" % NOW[w]["seen"][1] if r in DONE else "今 平均%.2f枚・0枚%.0f%%" % NOW[w]["seen"], "→ %.2f枚・%.0f%%" % seen(pool, mine), "出やすさ3倍なら %.2f枚・%.0f%%" % seen(pool, mine, boost=3))
    print("合計", len(CARDS), {s: count(CARDS, s) for s in ("残す", "直す", "新しい", "合成専用")}, "外す", len(OUT))
    for e in err: print("NG ", e)
    print("NG" if err else "OK  1ビルド20枚・同じ効果なし・引くカード3〜5枚・レシピの2枚あり")
    sys.exit(1 if err else 0)
