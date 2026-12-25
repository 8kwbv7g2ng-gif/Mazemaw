#!/usr/bin/env python3
"""イベントの一覧（docs/events.html）を、ゲームが読む data/events.json と data/ties.json から作る。数・割合・長さ・パッシブの対応も、ここで点検する。
使い方：python3 tools/make-event-list.py
絵も入れて1つのファイルにする（人に見せる用。リポジトリには入れない）：python3 tools/make-event-list.py 出力先.html"""
import base64, collections, html, io, json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
load = lambda p: json.load(open(root / p, encoding="utf-8"))
# 前からある4つ（e1・e3〜e5）は、案の50個に入っていないので、一覧と点検から除く
every = load("data/events.json")
pots = [e for e in every["events"] if e.get("placed")]      # くじで選ばず、地図に置くイベント（錬金の釜）。50個には数えない
events, ties = [e for e in every["events"] if not re.fullmatch(r"e\d", e["id"]) and e not in pots], load("data/ties.json")
chars = {c["id"]: c for c in load("data/characters.json")["characters"]}
passives = {p["id"]: p for p in load("data/passives.json")["passives"]}
items = {i["id"]: i["name"] for i in load("data/gear.json")["items"]}
KIND = {"good": "良い", "mixed": "損と得", "bad": "悪い"}
esc = html.escape

# ---- 効果を、読める文にする ----
NEXT = {"atk": "攻撃＋{}", "def": "守りカードの守り＋{}", "block": "最初に守り{}", "energy": "最初の番のエネルギー{}", "draw": "最初の番のカード＋{}枚",
        "counter": "最初の番に反撃{}", "luck": "運まかせの成功率＋{}％", "summon": "召喚獣が{}体いる", "poison": "敵に毒{}", "weak": "敵が弱体{}回", "foeAtk": "敵の攻撃＋{}"}
sign = lambda n: ("＋" if n > 0 else "－") + str(abs(n))

def one(s):
    if "hp" in s: return "体力" + sign(s["hp"])
    if "hpAll" in s: return "全員の体力" + sign(s["hpAll"])
    if "maxHp" in s: return "体力の上限" + sign(s["maxHp"])
    if "coin" in s: return "コイン" + sign(s["coin"])
    if "card" in s: return f'カード{s["card"]}枚'
    if "upgrade" in s: return f'カードを{s["upgrade"]}枚、選んで強くする'
    if "merge" in s: return "2枚を選んで合成する。戦いのあとも残る"
    if "relic" in s: return "レリック1つ"
    if "item" in s: return items[s["item"]] + "1つ" if isinstance(s["item"], str) else "アイテム1つ"
    if "reveal" in s: return f'{s["reveal"]}マス先まで見える'
    if "next" in s:
        out = [f"敵に出血{v[0]}×{v[1]}" if k == "bleed" else NEXT[k].format(sign(v) if k == "energy" else v) for k, v in s["next"].items()]
        return "次の戦いで " + "・".join(out)
    if "fight" in s: return "戦いになる" + ("。勝つと、さらに " + effects(s["fight"]) if s["fight"] else "")
    if "chance" in s: return f'{s["chance"]}％で {effects(s["then"])}／外れると {effects(s.get("else", []))}'
    raise ValueError(s)

effects = lambda steps: "、".join(one(s) for s in steps if "msg" not in s) or "何も起きない"
def msgs(steps):
    out = [s["msg"] for s in steps if "msg" in s]
    for s in steps:
        if "chance" in s: out += ["当たり：" + m for m in msgs(s["then"])] + ["外れ：" + m for m in msgs(s["else"])]
    return out

# ---- 点検 ----
errs = []
def check(ok, *what):
    if not ok: errs.append(" ".join(map(str, what)))

def walk(steps):
    for s in steps:
        yield s
        for k in ("then", "else", "fight"):
            if k in s: yield from walk(s[k])

BAD_CHAR = re.compile(r"[〜～~!?\U0001F000-\U0001FFFF]")
def check_text(id_, name, t, n):
    check(len(t) <= n, id_, name, "が長い", len(t), t)
    check(not BAD_CHAR.search(t), id_, name, "に使わない記号", t)

def check_choices(e):
    for c in e["choices"]:
        check_text(e["id"], "選択肢", c["label"], 14)
        for m in msgs(c["steps"]): check_text(e["id"], "結果の文", m.split("：", 1)[-1], 32)
        pay = [-s["coin"] for s in walk(c["steps"]) if s.get("coin", 0) < 0]
        check(max(pay, default=0) == c.get("need", {}).get("coin", 0), e["id"], c["label"], "払う額と need が違う")

check(collections.Counter((e.get("floors") or [0])[0] for e in events) == {0: 14, 1: 12, 2: 12, 3: 12}, "階の数")
check(collections.Counter(e["kind"] for e in events) == {"good": 15, "mixed": 25, "bad": 10}, "割合")
allev = pots + events + ties["events"]
for key in ("id", "name", "art"): check(len({e[key] for e in allev}) == len(allev), key, "が重なっている")
ART = root / "src/client/art/events"
check({p.stem for p in ART.glob("*.webp")} == {e["id"] for e in allev}, "背景の絵が足りない・多い：", {e["id"] for e in allev} ^ {p.stem for p in ART.glob("*.webp")})
for e in pots: check_text(e["id"], "文章", e["text"], 62); check_choices(e)
used, floors_of = collections.defaultdict(list), collections.defaultdict(set)
for e in events:
    fl = (e.get("floors") or [0])[0]
    check_text(e["id"], "文章", e["text"], 62); check_choices(e)
    base, own = [c for c in e["choices"] if "who" not in c], [c for c in e["choices"] if "who" in c]
    check(len(base) == 2 and len({c["who"] for c in own}) == len(own) == 2, e["id"], "選択肢の数")
    if e["kind"] == "good": check(all(s.get("hp", 0) >= 0 and s.get("coin", 0) >= 0 for c in e["choices"] for s in walk(c["steps"])), e["id"], "良いのに損がある")
    if e["kind"] == "bad": check(all(any(k in s and (s[k] < 0) for s in walk(c["steps"]) for k in ("hp", "coin", "maxHp")) or "－" in effects(c["steps"]) for c in base), e["id"], "悪いのに損が無い")
    for c in own:
        p = passives[c["boost"]["p"]]
        check(p["char"] == c["who"], e["id"], "パッシブの持ち主が違う", p["id"])
        check(p["floor"] <= max(fl, 1), e["id"], "その階ではまだ選べないパッシブ", p["id"])
        used[c["who"]].append(p["id"]); floors_of[c["who"]].add(fl)
for c in chars: check(len(used[c]) == len(set(used[c])) == 5 and floors_of[c] >= {1, 2, 3}, c, "の出番", used[c])
want = set()
for c in chars.values():
    for t in c["ties"].split("／"): want.add(frozenset([c["id"], next(x["id"] for x in chars.values() if x["name"] == t.split("（")[0])]))
check({frozenset(e["chars"]) for e in ties["events"]} == want and len(want) == len(ties["events"]), "2人の組が、キャラのつながりと合わない")
for e in ties["events"]:
    check_text(e["id"], "文章", e["text"], 62); check_choices(e)
    check(all(w in e["chars"] for w, _ in e["say"]), e["id"], "せりふの人")
    for _, t in e["say"]: check_text(e["id"], "せりふ", t, 28)
    check(all(s.get(k, 0) >= 0 for c in e["choices"] for s in walk(c["steps"]) for k in ("hp", "coin", "maxHp")), e["id"], "損がある")
if errs: raise SystemExit("点検で見つかったこと：\n" + "\n".join(errs))

# ---- 一覧 ----
EMBED = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
def picture(e):
    src = f'../src/client/art/events/{e["id"]}.webp'
    if EMBED:       # 小さくして、ファイルの中に入れる
        from PIL import Image
        buf = io.BytesIO(); Image.open(ART / (e["id"] + ".webp")).convert("RGB").resize((640, 360), Image.LANCZOS).save(buf, "WEBP", quality=74)
        src = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
    return f'<img src="{src}" alt="{esc(e["art"])}" width="640" height="360" loading="lazy">'

def choice(c):
    who = chars[c["who"]] if "who" in c else None
    boost = ""
    if "boost" in c:
        b = c["boost"]; p = passives[b["p"]]
        gain = f'成功率＋{b["luck"]}％' if "luck" in b else effects(b["steps"])
        boost = f'<p class="boost">パッシブ「{esc(p["name"])}」があると、さらに {esc(gain)}</p>'
    pay = f'（{c["need"]["coin"]}コイン要る）' if "need" in c else ""
    return (f'<li{" class=own" if who else ""}>' + (f'<span class="who {who["role"]}">{who["name"]}だけ</span>' if who else "") +
            f'<b>{esc(c["label"])}</b><p class="eff">{esc(effects(c["steps"]) + pay)}</p>{boost}' + "".join(f'<p class="msg">{esc(m)}</p>' for m in msgs(c["steps"])) + "</li>")

def card(e, no):
    pair = e.get("chars")
    who = pair or [c["who"] for c in e["choices"] if "who" in c]
    fl = "tie" if pair else "pot" if e.get("placed") else str((e.get("floors") or [0])[0])
    tags = (f'<span class="tag">{"と".join(chars[c]["name"] for c in pair)}</span>' if pair else f'<span class="tag {e["kind"]}">{KIND[e["kind"]]}</span>') + ('<span class="tag">賭け</span>' if e.get("gamble") else "")
    say = "".join(f'<p class="say"><b>{chars[w]["name"]}</b>「{esc(t)}」</p>' for w, t in e.get("say", []))
    return (f'<article data-f="{fl}" data-c="{" ".join(who)}">{picture(e)}<h3><i>{no}</i>{esc(e["name"])}</h3><p class="tags">{tags}</p>'
            f'<p class="text">{esc(e["text"])}</p>{say}<ul>{"".join(choice(c) for c in e["choices"])}</ul></article>')

GROUPS = [("pot", "必ず置く", f'各階に{every["potsPerFloor"]}か所'), ("0", "どの階でも出る", "14個"), ("1", "1階　石の回廊", "12個"), ("2", "2階　あばらの通路", "12個"), ("3", "3階　心臓の間", "12個"), ("tie", "関係のある2人のイベント", f'21個・{ties["percent"]}％')]
body, no = "", 0
for f, name, n in GROUPS:
    es = ties["events"] if f == "tie" else pots if f == "pot" else [e for e in events if str((e.get("floors") or [0])[0]) == f]
    cards = ""
    for i, e in enumerate(es):
        no += 0 if f in ("tie", "pot") else 1
        cards += card(e, f"縁{i + 1}" if f == "tie" else "釜" if f == "pot" else no)
    body += f'<section data-f="{f}"><h2>{name}<small>{n}</small></h2><div class="grid">{cards}</div></section>'
opts = "".join(f'<option value="{c["id"]}">{c["name"]}</option>' for c in chars.values())
page = f"""<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>イベントの一覧（50個＋21個）</title>
<style>
:root{{--paper:#1e1a24;--panel:#2f2838;--ink:#efe6d0;--sub:#b9b0a0;--gold:#ffb85c;--line:#574c63}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--paper);color:var(--ink);font:16px/1.7 "Zen Maru Gothic","Hiragino Maru Gothic ProN",sans-serif}}
main{{max-width:1100px;margin:0 auto;padding:20px 16px 60px}}h1{{font-size:24px;margin:0 0 8px;line-height:1.4}}h2{{font-size:20px;margin:36px 0 12px}}h2 small{{color:var(--sub);font-size:14px;margin-left:10px;font-weight:400}}
.lead{{max-width:44em;margin:0 0 8px;color:var(--sub)}}nav{{position:sticky;top:env(safe-area-inset-top,0);z-index:1;background:var(--paper);padding:10px 0;display:flex;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--line)}}
select{{font:inherit;font-size:16px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:8px 10px;min-height:44px;max-width:100%}}
.grid{{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));align-items:start}}
article{{background:var(--panel);border-radius:8px;padding:14px 16px}}h3{{margin:0;font-size:18px;line-height:1.4}}h3 i{{font-style:normal;color:var(--gold);margin-right:8px;font-size:15px}}
p{{margin:0}}.tags{{margin:4px 0 8px;display:flex;gap:6px}}.tag{{font-size:12px;line-height:1.6;border:1px solid var(--line);border-radius:4px;padding:0 8px;color:var(--sub)}}.good{{color:#9fd3a8}}.mixed{{color:#e6c98a}}.bad{{color:#f0a09a}}
.say{{margin-top:4px;color:#d9d0ea}}.say b{{font-weight:600;margin-right:2px}}ul{{list-style:none;margin:10px 0;padding:0}}li{{padding:8px 0;border-top:1px solid var(--line)}}li.own{{background:#3a3146;margin:0 -16px;padding:8px 16px}}
.eff{{font-size:15px;color:var(--gold);line-height:1.6}}.boost{{font-size:14px;line-height:1.6}}.msg{{font-size:14px;color:var(--sub);line-height:1.6}}article img{{display:block;width:calc(100% + 32px);height:auto;margin:-14px -16px 12px;border-radius:8px 8px 0 0}}
.who{{display:inline-block;font-size:12px;line-height:1.7;border-radius:4px;padding:0 8px;margin-right:8px;color:#14111a;background:#d9d0ea}}.who.attack{{background:#eb9a8e}}.who.defense{{background:#9cc0ea}}.who.support{{background:#c9b0ea}}.who.heal{{background:#9ad6b8}}.who.luck{{background:#ecc873}}
[hidden]{{display:none!important}}
</style></head><body><main>
<h1>イベントの一覧</h1>
<p class="lead">新しい50個と、関係のある2人の21個です。ほかに、カードを合成できる「錬金の釜」を、各階に置きます。背景の絵は、72枚すべて違います。ゲームに入っています（前からある4つと合わせて、？イベントのマスで起きます）。文章と数字は、遊んでから直します。</p>
<p class="lead">「〇〇だけ」は、そのキャラにだけ出る選択肢です。どのキャラも、50個のうち5個に出番があります。灰色の文は、選んだあとに出る文です。</p>
<nav><select id="f" aria-label="階でしぼる"><option value="">すべての階</option>{"".join(f'<option value="{f}">{n}</option>' for f, n, _ in GROUPS)}</select><select id="c" aria-label="キャラでしぼる"><option value="">すべてのキャラ</option>{opts}</select></nav>
{body}
</main><script>
const f=document.getElementById("f"),c=document.getElementById("c");
const go=()=>{{for(const s of document.querySelectorAll("section")){{let n=0;for(const a of s.querySelectorAll("article")){{const ok=(!f.value||s.dataset.f===f.value)&&(!c.value||a.dataset.c.split(" ").includes(c.value));a.hidden=!ok;if(ok)n++}}s.hidden=!n}}}};
f.onchange=c.onchange=go;
</script></body></html>
"""
out = EMBED or root / "docs/events.html"
out.write_text(page, encoding="utf-8")
print(out, "を作った：", len(events), "個と", len(ties["events"]), "個。点検の問題は無し")
