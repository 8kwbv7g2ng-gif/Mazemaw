"""カード見直しの案（plan.py）を、絵つきで見くらべるページにする。
使い方：python3 Tools/card-plan/make_page.py <出す場所>   （index.html と、役割ごとの絵 5枚が出る。リポジトリには入れない）
"""
import json, os, re, sys
from PIL import Image
from check import CARDS, C, ROLES, WHO, NAME, JA, NOW, PLAN, root, err, ch, rar, seen
from plan import BUILD, DONE, OUT_BY
if err: sys.exit("\n".join(err))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
W, H, COLS = 196, 168, 10; pos = {}
for r in ROLES:
    ids = [x["id"] for x in CARDS if x["role"] == r and x["id"]] + list(OUT_BY[r]); ids = list(dict.fromkeys(ids))
    im = Image.new("RGB", (W * COLS, H * -(-len(ids) // COLS)))
    for n, i in enumerate(ids):
        im.paste(Image.open(os.path.join(root, "src/client/art/cards", i + ".webp")).convert("RGB").resize((W, H), Image.LANCZOS), (n % COLS * W, n // COLS * H)); pos[i] = [n % COLS, n // COLS]
    im.save(os.path.join(out, r + ".webp"), quality=80, method=6); pos[r] = -(-len(ids) // COLS)
data = {"roles": [], "out": [], "evo": []}


def merged(c, n):
    """同じカードを n 回合成したあとの、コストと文。数字の増え方は、ゲームの mergeCard と同じ（1.25倍して、四捨五入）"""
    a, g, st = c.get("a", 0), c.get("g", 0), {}
    for _ in range(n): a, g = int((a + c.get("a", 0)) * 1.25 + 0.5), int((g + c.get("g", 0)) * 1.25 + 0.5)
    for s in c.get("evolve", []):
        if s["n"] <= n: st = s
    cost = st.get("set", {}).get("cost", c.get("cost", 1))
    text, pct = st.get("text", c["text"]).replace("{a}", str(a)).replace("{g}", str(g)), c.get("gamble", {}).get("pct", 0)
    if c.get("growPct"): text = text.replace("%d％で" % pct, "%d％で" % min(95, pct + c["growPct"] * n))      # 育つさいころ：成功率も上がる（上限は core の LUCK_CAP）
    return dict(c="X" if c.get("xHits") else cost, t=text)


def stronger(c):
    """休けい・イベントの「強くする」で強くしたとき、何がいくつになるか。攻撃か守りの数字が増えるカードは、その数字（1.25倍して、四捨五入）。増えないカードは、data の up"""
    up = [(t, c.get(k, 0), int(c.get(k, 0) * 1.25 + 0.5)) for k, t in (("a", "攻撃"), ("g", "守り")) if c.get(k, 0)]
    return "、".join("%s %d→%d" % x for x in up) if any(y > x for _, x, y in up) else c["up"]["note"] if "up" in c else ""


# 合成で強くなるように直した44枚（攻撃や守りの数字が無いカード）。2026-12-28 に34枚、2027-01-02 に残りの10枚（k84・k242・k179・k182・回復の6枚）
EVO = {"attack": "k16 k64 k66 k339 k342 k343 k84", "defense": "k119 k126 k129 k131 k132 k135 k136 k306 k344 k345 k352 k242", "support": "k10 k32 k33 k149 k151 k157 k159 k161 k162 k164 k307 k309 k310 k311 k313 k362 k363 k179 k182", "heal": "k227 k229 k231 k232 k233 k322"}
for r, ids in EVO.items(): data["evo"].append(dict(id=r, ja=JA[r], rows=pos[r], cards=[dict(n=C[i]["name"], p=pos[i], c=C[i].get("cost", 1), m=[merged(C[i], n) for n in (0, 1, 2)], u=stronger(C[i])) for i in ids.split()]))
for r in ROLES:
    chars = []
    pool = [(x["name"], rar(x["cost"], "o" in x["f"])) for x in CARDS if x["role"] == r and x["st"] != "合成専用"]
    for w in WHO[r]:
        cs = []
        for x in PLAN[w]:
            cs.append(dict(n=x["name"], k=x["kind"], c=x["cost"], t=x["text"], s=x["st"], j=x["job"], f=x["f"], p=pos.get(x["id"]), a=x["art"], w=[NAME[q] for q in x["whos"] if q != w] if x["who"] != "all" else ["all"],
                           o=(C[x["id"]]["text"].replace("{a}", str(C[x["id"]]["a"])).replace("{g}", str(C[x["id"]]["g"])) if x["st"] == "直す" and r not in DONE else ""), q=[C[i]["name"] if i != "k245" else "はずれるまで" for i in x.get("pair", [])]))
            if x["id"]: cs[-1]["m"], cs[-1]["u"] = [merged(C[x["id"]], n) for n in (1, 2)], stronger(C[x["id"]])
            if cs[-1]["q"]: cs[-1]["q"] = [next((y["name"] for y in CARDS if y["id"] == i), n) for i, n in zip(x["pair"], cs[-1]["q"])]
        a = NOW[w]; mine = {x["name"] for x in PLAN[w]}
        chars.append(dict(id=w, name=NAME[w], start=next(c["start"] for c in ch["characters"] if c["id"] == w), b=BUILD[w], cards=cs, now=[a["n"], a["uniq"], a["d"], a["e"]], plan=[20, 20, sum("d" in x["f"] for x in PLAN[w]), sum("e" in x["f"] for x in PLAN[w])], seen=[round(a["seen"][1]), round(seen(pool, mine)[1]), round(seen(pool, mine, boost=3)[1])]))
    data["roles"].append(dict(id=r, ja=JA[r], done=r in DONE, rows=pos[r], chars=chars))
    data["out"].append(dict(ja=JA[r], id=r, done=r in DONE, rows=pos[r], cards=[dict(n=C[i]["name"], why=why, p=pos[i]) for i, why in OUT_BY[r].items()]))
page = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "page.html"), encoding="utf-8").read()
text = re.sub(r"([＋－])(?=\d)", "\\1\u2060", json.dumps(data, ensure_ascii=False, separators=(",", ":")))      # 「＋」と数の間で、行が分かれないように（間に、見えない「つなぐ字」を入れる）
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page.replace("/*DATA*/null", text.replace("</", "<\\/")))
print(out, {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in os.listdir(out)}, "KB")
