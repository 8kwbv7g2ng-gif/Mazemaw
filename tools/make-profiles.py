#!/usr/bin/env python3
"""キャラのプロフィール一覧（docs/profiles.html）を作る。使い方：python3 tools/make-profiles.py
文（性格・見た目・過去・つながり）は data/characters.json、身長と絵は Tools/draw-stand/ の ideas.json・redraw.json・again.json から読む。ここには書かない（二重に書くと、片方だけ古くなる）"""
import html, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
chars = json.loads((root / "data/characters.json").read_text(encoding="utf-8"))["characters"]
book, redraw, again = (json.loads((root / f"Tools/draw-stand/{f}.json").read_text(encoding="utf-8")) for f in ("ideas", "redraw", "again"))
ROLE = {"attack": ("Slayer", "#b5473a"), "defense": ("Guardian", "#3f6fa8"), "support": ("Tactician", "#8a6bb0"), "heal": ("Cleric", "#4f9a7a"), "luck": ("Wildcard", "#c28f2c")}
esc = html.escape


def picture(i):
    """答えに合わせて描き直した絵（3案ある人は、おすすめか、決まった案）。描き直していない人は、いまの立ち絵"""
    name = f"{i}{redraw['best'].get(i, '')}"
    return "../Tools/character-src/" + (f"redraw/{name}.webp" if name in again["now"] or name in redraw["pics"] else book["now"][i]["src"])


cards = []
for c in chars:
    rn, rc = ROLE[c["role"]]
    skill, _, nature = c["trait"].partition("：")
    who = book["tall"][c["id"]]
    unlock = f'<dt>解放条件</dt><dd>{esc(c["unlock"])}</dd>' if c.get("unlock") else ""
    cards.append(f'''<article class="card" data-role="{c["role"]}">
<div class="pic" style="--rc:{rc}"><img src="{picture(c["id"])}" alt="{esc(c["name"])}の立ち絵" loading="lazy"></div>
<div class="body"><h2>{esc(c["name"])}{'<span class="star" title="最初から使える">★</span>' if c["start"] else ''}</h2>
<p class="tags"><span style="background:{rc}">{rn}</span><span class="t">{esc(skill)}</span></p>
<dl><dt>性格</dt><dd>{esc(nature)}</dd><dt>見た目</dt><dd>{esc(c["look"])}（{who["age"]}・{who["cm"]}cm）</dd><dt>過去</dt><dd>{esc(c["story"])}</dd><dt>つながり</dt><dd>{esc(c["ties"])}</dd>{unlock}</dl></div></article>''')


TABS = "".join(f'<button data-f="{k}">{v[0]}</button>' for k, v in ROLE.items())
page = f'''<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mazemaw キャラ一覧（仮）</title>
<meta name="claude:search" content="協力ダンジョンRPGのキャラクター20人のプロフィール一覧。役割ごとの得意なこと、性格、見た目、過去、他のキャラとのつながりを、手書き風のイラストつきで見られる。役割で絞り込める。">
<style>
:root{{--ink:#2b2118;--paper:#f6efe0;--card:#fffaf0;--sub:#6b5b49}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--paper);color:var(--ink);font-family:"Hiragino Sans","Yu Gothic",system-ui,sans-serif;line-height:1.6}}
header{{padding:20px 16px 8px;max-width:1100px;margin:0 auto}}h1{{margin:0;font-size:22px}}header p{{margin:4px 0 12px;color:var(--sub);font-size:13px}}
nav{{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 8px;max-width:1100px;margin:0 auto}}
nav button{{border:2px solid var(--ink);background:var(--card);color:var(--ink);padding:6px 12px;border-radius:999px;font-size:14px;cursor:pointer}}
nav button.on{{background:var(--ink);color:var(--card)}}
main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;padding:8px 16px 32px;max-width:1100px;margin:0 auto}}
.card{{background:var(--card);border:2px solid var(--ink);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}}
.pic{{background:color-mix(in srgb,var(--rc) 14%,#fffaf0);border-bottom:2px solid var(--ink);padding:8px;text-align:center}}
.pic img{{display:block;width:100%;height:300px;object-fit:contain}}
.body{{padding:10px 14px 14px}}h2{{margin:0;font-size:19px}}.star{{color:#d99a17;margin-left:6px}}
.tags{{margin:4px 0 8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}}.tags span{{color:#fff;font-size:12px;padding:1px 9px;border-radius:999px}}.tags .t{{background:none!important;color:var(--sub);padding:0}}
dl{{margin:0;font-size:13px}}dt{{font-weight:700;color:var(--sub);margin-top:6px;font-size:12px}}dd{{margin:0}}
footer{{max-width:1100px;margin:0 auto;padding:0 16px 24px;color:var(--sub);font-size:12px}}
</style></head><body>
<header><h1>Mazemaw キャラ一覧（20人・仮）</h1><p>名前・性格・見た目・物語はすべて仮です。★は、最初から使えるキャラ。絵は、いまの立ち絵です（まだ決まっていない人は、いちばん新しい案）。</p></header>
<nav><button data-f="all" class="on">全員</button>{TABS}</nav>
<main>{"".join(cards)}</main>
<footer>つながりは、灯火隊（7年前に壊滅した調査隊）の元メンバーと、迷宮で出会った人たちの関係を表します。</footer>
<script>
const bs=[...document.querySelectorAll("nav button")],cs=[...document.querySelectorAll(".card")];
bs.forEach(b=>b.onclick=()=>{{bs.forEach(x=>x.classList.toggle("on",x===b));cs.forEach(c=>c.hidden=b.dataset.f!=="all"&&c.dataset.role!==b.dataset.f)}});
</script></body></html>'''
out = root / "docs/profiles.html"
out.write_text(page, encoding="utf-8")
print(out, len(page))
