"""カード見直しの案（plan.py）を、絵つきで見くらべるページにする。
使い方：python3 Tools/card-plan/make_page.py <出す場所>   （index.html と、役割ごとの絵 5枚が出る。リポジトリには入れない）
"""
import json, os, sys
from PIL import Image
from check import CARDS, C, ROLES, WHO, NAME, JA, NOW, PLAN, root, err, ch, rar, seen
from plan import BUILD, DONE, OUT_BY, REUSE
if err: sys.exit("\n".join(err))
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
W, H, COLS = 196, 168, 10; pos = {}
for r in ROLES:
    ids = [x["id"] or REUSE.get(x["name"]) for x in CARDS if x["role"] == r]; ids = [i for i in ids if i] + list(OUT_BY[r]); ids = list(dict.fromkeys(ids))
    im = Image.new("RGB", (W * COLS, H * -(-len(ids) // COLS)))
    for n, i in enumerate(ids):
        im.paste(Image.open(os.path.join(root, "src/client/art/cards", i + ".webp")).convert("RGB").resize((W, H), Image.LANCZOS), (n % COLS * W, n // COLS * H)); pos[i] = [n % COLS, n // COLS]
    im.save(os.path.join(out, r + ".webp"), quality=80, method=6); pos[r] = -(-len(ids) // COLS)
data = {"roles": [], "out": []}
for r in ROLES:
    chars = []
    pool = [(x["name"], rar(x["cost"], "o" in x["f"])) for x in CARDS if x["role"] == r and x["st"] != "合成専用"]
    for w in WHO[r]:
        cs = []
        for x in PLAN[w]:
            moved = x["name"] == "世話焼き"                                                  # この絵は「炊き出し」へ移すので、新しく描く
            art = REUSE.get(x["name"]) if x["name"] in REUSE else None if moved else x["id"]
            cs.append(dict(n=x["name"], k=x["kind"], c=x["cost"], t=x["text"], s=x["st"], j=x["job"], f=x["f"], p=pos.get(art), a=x["art"], w=[NAME[q] for q in x["whos"] if q != w] if x["who"] != "all" else ["all"],
                           o=(C[x["id"]]["text"].replace("{a}", str(C[x["id"]]["a"])).replace("{g}", str(C[x["id"]]["g"])) if x["st"] == "直す" and r not in DONE else ""), q=[C[i]["name"] if i != "k245" else "はずれるまで" for i in x.get("pair", [])]))
            if cs[-1]["q"]: cs[-1]["q"] = [next((y["name"] for y in CARDS if y["id"] == i), n) for i, n in zip(x["pair"], cs[-1]["q"])]
        a = NOW[w]; mine = {x["name"] for x in PLAN[w]}
        chars.append(dict(id=w, name=NAME[w], start=next(c["start"] for c in ch["characters"] if c["id"] == w), b=BUILD[w], cards=cs, now=[a["n"], a["uniq"], a["d"], a["e"]], plan=[20, 20, sum("d" in x["f"] for x in PLAN[w]), sum("e" in x["f"] for x in PLAN[w])], seen=[round(a["seen"][1]), round(seen(pool, mine)[1]), round(seen(pool, mine, boost=3)[1])]))
    data["roles"].append(dict(id=r, ja=JA[r], done=r in DONE, rows=pos[r], chars=chars))
    data["out"].append(dict(ja=JA[r], id=r, done=r in DONE, rows=pos[r], cards=[dict(n=C[i]["name"], why=why, p=pos[i]) for i, why in OUT_BY[r].items()]))
page = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "page.html"), encoding="utf-8").read()
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page.replace("/*DATA*/null", json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")))
print(out, {f: os.path.getsize(os.path.join(out, f)) // 1024 for f in os.listdir(out)}, "KB")
