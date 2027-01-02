// foes.json（敵99体の案の文章）と img/（絵）から、見て選ぶためのページ index.html と、README.md の一覧表を作る。
// 使い方：node Tools/style-samples/foe-look/src/page.mjs
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url), D = JSON.parse(readFileSync(new URL("foes.json", ROOT), "utf-8"));
const esc = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
/** webp の幅と高さ。先に書いておくと、絵が届く前でもカードの高さが動かない */
function size(id) { const b = readFileSync(new URL("img/" + id + ".webp", ROOT)); const kind = b.toString("latin1", 12, 16); if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (kind !== "VP8X") throw new Error(id + "：webp の形がちがう"); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; }
const pic = (id, alt, lazy = true) => { const [w, h] = size(id); return `<img src="img/${id}.webp" width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ""} decoding="async">`; };

const TYPES = {
    "そだつ": "時間がたつほど、または決まったことが起きるたびに、強くなる。",
    "ためて大技": "力をためて、決まった番に大きな一撃を出す。",
    "手数": "弱い攻撃を、何回も当ててくる。",
    "かたい": "ダメージをへらす、かわす、守りを積む。",
    "しぶとい": "回復したり、倒れてももどってきたりする。",
    "しかえし": "攻撃すると、やり返してくる。",
    "なかまを助ける": "ほかの敵を守る、治す、呼ぶ、強くする。",
    "じゃま・ぬすむ": "カードやエネルギーのじゃまをしたり、取っていったりする。",
    "きまりを変える": "その敵がいる間だけの、特別なきまりができる。",
};
const NEED = ["小（いまの仕組みで作れる）", "中（仕組みを少し足す）", "大（新しい仕組みが要る）"], WHEN = ["", "はじめのころ", "なかほど", "手ごわい相手"];
const all = D.floors.flatMap(f => f.foes), nNeed = n => all.filter(e => e.need === n).length, ul = a => `<ul>${a.map(m => `<li>${esc(m)}</li>`).join("")}</ul>`, seq = a => `<ol class="seq">${a.map(m => `<li>${esc(m)}</li>`).join("")}</ol>`;
for (const e of all) if (!TYPES[e.type]) throw new Error(e.id + "：知らない型 " + e.type);

const marks = id => `<button type="button" class="mk good" data-id="${id}" data-m="good" aria-pressed="false">いいね</button><button type="button" class="mk fix" data-id="${id}" data-m="fix" aria-pressed="false">直したい</button>`;
const foe = e => `
<article class="foe" id="${e.id}" data-type="${e.type}" data-need="${e.need}" data-name="${esc(e.name)}">
<div class="pic">${pic(e.id, e.name + "の絵")}</div>
<div class="in">
<div class="who"><div><h4>${esc(e.name)}</h4> <span class="kana">${esc(e.kana)}</span></div><span class="hp">HP ${e.hp}</span></div>
<p class="look">${esc(e.look)}</p>
<div class="power"><h5>${esc(e.power)}</h5><span class="type">${e.type}</span><p>${esc(e.text)}</p></div>
<dl class="more" id="m-${e.id}"><dt>行動の順</dt><dd>${seq(e.moves)}</dd><dt>倒し方</dt><dd>${esc(e.tip)}</dd><dt>出番</dt><dd>${WHEN[e.when]}</dd><dt>作る手間</dt><dd>${NEED[e.need]}</dd></dl>
<div class="acts">${marks(e.id)}<button type="button" class="open" aria-expanded="false" aria-controls="m-${e.id}">くわしく</button></div>
</div>
</article>`;
const boss = b => `
<article class="foe boss" id="${b.id}" data-name="${esc(b.name)}">
<div class="pic">${pic(b.id, b.name + "の絵")}</div>
<div class="in">
<p class="kind">${esc(b.kind)}<span class="hp">HP ${esc(b.hp)}</span></p>
<div class="who"><div><h4>${esc(b.name)}</h4> <span class="kana">${esc(b.kana)}</span></div></div>
<p class="look">${esc(b.look)}</p>
<div class="power"><h5>${esc(b.power)}</h5><span class="type">大事：${esc(b.test)}</span><p>${esc(b.text)}</p></div>
<dl class="more all"><dt>行動</dt><dd>${ul(b.moves)}</dd><dt>体力が半分になると</dt><dd>${esc(b.half)}</dd><dt>倒し方</dt><dd>${esc(b.tip)}</dd><dt>1人で遊ぶとき</dt><dd>${esc(b.solo)}</dd></dl>
<div class="acts">${marks(b.id)}</div>
</div>
</article>`;
/** 階のはじめに見せる、いまの背景とキャラのとなりに置いた見本（src/scene.mjs が作る） */
const SCENES = [["キリ", "腹ぺこ箱"], ["ノア", "牙いのしし"], ["ジャック", "鼓動だいこ"]];
const scene = n => `<figure class="scene">${pic("scene" + n, `いまのゲームの背景に、${SCENES[n - 1][0]}と「${SCENES[n - 1][1]}」が向かい合って立っている見本`, n > 1)}<figcaption>いまのゲームの背景に、いまのキャラ（${SCENES[n - 1][0]}）と、新しい敵「${SCENES[n - 1][1]}」を置いた見本</figcaption></figure>`;
const floor = f => `
<section class="floor" id="f${f.floor}" data-floor="${f.floor}" aria-labelledby="h${f.floor}">
<div class="fhead"><h2 id="h${f.floor}">${f.floor}階　${esc(f.name)}</h2><p>${esc(f.part)}。ふつうの敵 ${f.foes.length}体と、ボス ${f.bosses.length}体。</p></div>
${scene(f.floor)}
<div class="bosses"><h3>ボス</h3><p class="note">3体のうち、どれが出るかは毎回かわる、という考えで作りました。</p><div class="grid">${f.bosses.map(boss).join("")}</div></div>
<div class="normal"><h3>ふつうの敵</h3><button type="button" class="openall" aria-pressed="false">くわしい説明も全部出す</button></div>
${f.groups.map((g, i) => { const l = f.foes.filter(e => e.group === i); return `<div class="group grid"><div class="gtile"><h3>${esc(g.name)}</h3><p>${esc(g.text)}</p><ol>${l.map(e => `<li data-for="${e.id}"><a href="#${e.id}">${pic(e.id, "")}<b>${esc(e.name)}</b><span>${esc(e.power)}</span></a></li>`).join("")}</ol></div>${l.map(foe).join("")}</div>`; }).join("\n")}
<p class="none" hidden>この階には、当てはまる敵がいません。</p>
</section>`;

const PARADE = ["a16", "z11", "a7", "b17", "z21", "b9", "c13", "z31", "c27"];
const css = `
:root{--paper:#1e1a24;--panel:#2f2838;--deep:#14111a;--tile:#3d3448;--line:#574c63;--ink:#e8dcc0;--text:#efe6d0;--sub:#c3b9a8;--gold:#ffb85c;--pink:#f0a097}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--text);font:500 16px/1.75 "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic UI",sans-serif;line-break:strict;overflow-wrap:anywhere;padding-bottom:96px}
h1,h2,h3,h4,h5{font-family:"Yusei Magic","Zen Maru Gothic",sans-serif;font-weight:400;line-height:1.35;margin:0;color:var(--ink);word-break:auto-phrase}
p,ul,ol,dl,dd{margin:0;padding:0}
button,select{font:inherit;color:inherit}
a{color:inherit}
:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
.wrap{max-width:1180px;margin:0 auto;padding:0 16px}
.top{padding:28px 0 0;background:linear-gradient(#2a2333,var(--paper))}
.top h1{font-size:clamp(30px,7.4vw,46px)}
.top .lead{max-width:44em;margin-top:12px}
.top .lead+.lead{color:var(--sub);margin-top:8px}
.parade{display:flex;align-items:flex-end;justify-content:space-between;gap:4px;margin-top:22px;padding:0 4px;border-bottom:3px solid #0f0c14;overflow:hidden}
.parade img{display:block;width:auto;height:10.6vw}
.parade img:nth-child(3n+2){height:18vw}
.bar{position:sticky;top:0;z-index:5;background:var(--deep);border-bottom:2px solid #0a080d}
.tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:1180px;margin:0 auto;padding:6px 10px}
.tabs a{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:52px;border-radius:12px 9px 13px 8px;text-decoration:none;color:var(--sub);line-height:1.25;font-size:14px;border:2px solid transparent}
.tabs b{font:400 19px/1.2 "Yusei Magic","Zen Maru Gothic",sans-serif}
.tabs a[aria-current=true]{background:var(--panel);border-color:var(--line);color:var(--ink)}
.tabs a[aria-current=true] b{color:var(--gold)}
.tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:16px 0 0;align-items:start}
.tools details[open],.tools .hit{grid-column:1/-1}
.tools label{display:grid;gap:4px;font-size:14px;color:var(--sub)}
.tools select{min-height:46px;width:100%;padding:6px 10px;border-radius:10px;border:2px solid var(--line);background:var(--panel);color:var(--text)}
.tools .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.openall{min-height:46px;border-radius:11px 8px 12px 9px;border:2px solid var(--line);background:none;padding:6px 14px;cursor:pointer;margin-left:auto}
.hit{color:var(--gold)}
.hit:empty{display:none}
details.help{border:2px solid var(--line);border-radius:14px 11px 15px 10px;background:var(--panel)}
.help summary{cursor:pointer;min-height:46px;padding:9px 14px;color:var(--ink)}
.help .hb{padding:2px 14px 16px;display:grid;gap:14px}
.help h3{font-size:18px;color:var(--gold)}
.help dl{display:grid;gap:2px 14px}
.help dt{color:var(--ink);font-weight:700}
.help dd{color:var(--sub);margin-bottom:6px}
.floor{padding-top:14px;scroll-margin-top:66px}
.js .floor:not(.on){display:none}
.fhead h2{font-size:clamp(26px,6vw,36px)}
.fhead p{color:var(--sub)}
.scene{margin:14px 0 0}
.scene img{display:block;width:100%;height:auto;aspect-ratio:16/7;object-fit:cover;object-position:55% 50%;border:2px solid #0f0c14;border-radius:16px 12px 18px 11px}
.scene figcaption{color:var(--sub);font-size:14px;line-height:1.6;margin-top:6px}
.floor h3{font-size:24px}
.bosses{margin-top:20px}
.bosses .note{color:var(--sub);font-size:15px;margin-bottom:12px}
.normal{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:40px 0 0}
.grid{display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}
.group{margin-top:22px;padding-top:22px;border-top:2px solid #3a3145}
.normal+.group{margin-top:14px;border-top:0;padding-top:0}
.gtile h3{font-size:25px;color:var(--acc)}
.gtile p{color:var(--sub);margin:4px 0 10px}
.gtile ol{list-style:none;display:grid;grid-template-columns:minmax(0,1fr);gap:2px}
.gtile a{display:grid;grid-template-columns:58px auto 1fr;align-items:center;column-gap:12px;min-height:58px;padding:5px 2px;text-decoration:none;border-bottom:1px solid #3f364a;line-height:1.4}
.gtile a img{display:block;width:58px;height:48px;padding:3px;object-fit:contain;background:var(--stage);border-radius:10px 7px 11px 6px}
.gtile a b{font-weight:500}
.gtile a span{color:var(--sub);font-size:14px;text-align:right}
.foe{display:flex;flex-direction:column;background:var(--panel);border:2px solid #0f0c14;border-radius:16px 12px 18px 11px;overflow:hidden;scroll-margin-top:78px}
.foe.lit{border-color:var(--gold)}
.pic{height:212px;padding:16px 14px 12px;display:flex;align-items:flex-end;justify-content:center;background:var(--stage)}
.pic img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
.boss .pic{height:270px}
.in{display:flex;flex-direction:column;gap:12px;flex:1;padding:14px 16px 16px}
.who{display:grid;grid-template-columns:1fr auto;align-items:baseline;gap:0 10px;line-height:1.45}
.who h4{display:inline;font-size:23px;margin-right:6px}
.boss .who h4{font-size:26px}
.kana{display:inline-block;font-size:13px;color:var(--sub)}
.hp{margin-left:auto;font-weight:700;color:var(--ink);white-space:nowrap}
.kind{display:flex;flex-wrap:wrap;gap:0 12px;align-items:baseline;font-size:15px;color:var(--acc);margin-bottom:-10px}
.kind .hp{font-size:16px}
.look{font-size:15px;line-height:1.65;color:var(--sub)}
.power{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:baseline;background:var(--tile);border-radius:12px 9px 13px 8px;padding:10px 14px 12px}
.power h5{font-size:19px;color:var(--gold)}
.power .type{font-size:13px;color:var(--ink);border:1.5px solid var(--line);border-radius:99px;padding:0 9px;line-height:1.7}
.power p{grid-column:1/-1;line-height:1.65}
.more{display:grid;gap:2px;font-size:15px;line-height:1.6}
.more dt{font-size:13px;color:var(--sub);margin-top:6px}
.more ul,.more ol{list-style:none}
.seq{display:flex;flex-wrap:wrap;gap:0 6px}
.more .seq li{padding:0;text-indent:0}
.more .seq li::before{content:""}
.more .seq li+li::before{content:"→";color:var(--sub);margin-right:6px}
.more li{padding-left:1em;text-indent:-1em}
.more li::before{content:"・"}
.js .more:not(.all){display:none}
.js .foe.show .more,.js.wide .more{display:grid}
.acts{display:flex;gap:8px;margin-top:auto;padding-top:2px}
.acts button{flex:1 1 0;min-width:0;min-height:46px;border-radius:11px 8px 12px 9px;border:2px solid var(--line);background:none;cursor:pointer;padding:4px 6px;line-height:1.2;color:var(--text)}
.acts .good[aria-pressed=true]{background:var(--gold);border-color:var(--gold);color:#2a1a08;font-weight:700}
.acts .fix[aria-pressed=true]{background:var(--pink);border-color:var(--pink);color:#33110e;font-weight:700}
.acts .open{color:var(--sub);border-color:transparent;text-decoration:underline;text-underline-offset:4px}
.send{position:fixed;left:0;right:0;bottom:0;z-index:6;background:var(--deep);border-top:2px solid var(--gold);padding:10px 16px calc(10px + env(safe-area-inset-bottom))}
.send[hidden]{display:none}
.send .sin{max-width:1148px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.send p{flex:1 1 150px;line-height:1.4}
.send button{min-height:46px;border:0;border-radius:11px 8px 12px 9px;background:var(--gold);color:#2a1a08;font-weight:700;padding:6px 18px;cursor:pointer}
.send textarea{width:100%;height:96px;font:inherit;font-size:15px;background:var(--panel);color:var(--text);border:2px solid var(--line);border-radius:10px;padding:8px}
.foot{margin-top:48px;padding:20px 0 8px;border-top:2px solid #3a3145;color:var(--sub);font-size:15px}
#f1{--acc:#ffb85c;--stage:radial-gradient(120% 110% at 26% 22%,#8a6a55 0,#5b4b52 46%,#352d3d 100%)}
#f2{--acc:#9fdcb6;--stage:radial-gradient(120% 110% at 26% 22%,#64897a 0,#485a61 46%,#2d303d 100%)}
#f3{--acc:#f5a49b;--stage:radial-gradient(120% 110% at 26% 22%,#94606a 0,#634654 46%,#382c3c 100%)}
@media (min-width:680px){
.grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.parade img{height:clamp(46px,7vw,92px)}
.parade img:nth-child(3n+2){height:clamp(80px,12vw,156px)}
.help dl{grid-template-columns:10em 1fr}
.wrap{padding:0 24px}
.scene img{aspect-ratio:10/3}
}
@media (min-width:1020px){
.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}
.js .more:not(.all){display:grid}
.js .acts .open,.openall{display:none}
.pic{height:236px}
.boss .pic{height:300px}
.gtile{padding:10px 14px 0 2px;position:sticky;top:76px;align-self:start}
.gtile h3{font-size:30px}
.gtile a{grid-template-columns:96px auto 1fr;column-gap:14px;min-height:86px}
.gtile a img{width:96px;height:74px;padding:6px}
}
@media (max-width:679px){.parade img:nth-child(n+7){display:none}}
@media (min-width:680px) and (max-width:1019px){
.boss:nth-child(3){grid-column:1/-1;flex-direction:row}
.boss:nth-child(3) .pic{flex:0 0 46%;height:auto;align-items:center}
.boss:nth-child(3) .acts{margin-top:auto}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;
const js = `
{
    const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], KEY = "foe-99-marks";
    document.documentElement.classList.add("js");
    let marks = {}; try { marks = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { marks = {}; }
    const floors = $$(".floor"), tabs = $$(".tabs a"), type = $("#type"), need = $("#need"), send = $(".send"), out = $("#out"), btn = $("#copy");

    /** 階を1つだけ見せる */
    const show = n => { floors.forEach(f => f.classList.toggle("on", f.dataset.floor === n)); tabs.forEach(t => t.setAttribute("aria-current", String(t.dataset.floor === n))); };
    const go = (id, move = true) =>
    {
        const el = document.getElementById(id); if (!el) return false;
        const f = el.closest(".floor"); if (!f) return false; show(f.dataset.floor);
        if (move) el.scrollIntoView({ block: "start" }); if (el.classList.contains("foe")) { $$(".foe.lit").forEach(x => x.classList.remove("lit")); el.classList.add("lit"); }
        return true;
    };
    document.addEventListener("click", ev =>
    {
        const a = ev.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute("href").slice(1);
        if (go(id)) { ev.preventDefault(); try { history.replaceState(null, "", "#" + id); } catch { /* 埋めこみ先が許さないときは、そのまま */ } }
    });
    addEventListener("hashchange", () => go(location.hash.slice(1)));
    if (!go(location.hash.slice(1))) show("1");

    /** 型と手間でしぼりこむ。しぼっている間は、型の無いボスを出さない */
    const filter = () =>
    {
        const t = type.value, n = need.value, on = t !== "" || n !== ""; let hit = 0;
        for (const f of floors)
        {
            let c = 0;
            for (const g of $$(".group", f)) { let k = 0; for (const e of $$(".foe", g)) { const ok = (t === "" || e.dataset.type === t) && (n === "" || e.dataset.need === n); e.hidden = !ok; e.style.display = ok ? "" : "none"; const li = $('li[data-for="' + e.id + '"]', g); li.style.display = ok ? "" : "none"; if (ok) k++; } g.style.display = k ? "" : "none"; c += k; }
            $(".bosses", f).style.display = on ? "none" : ""; $(".none", f).hidden = c > 0; hit += c; const s = $('.tabs a[data-floor="' + f.dataset.floor + '"] i'); s.textContent = on ? c + "体" : s.dataset.name;
        }
        $(".hit").textContent = on ? "3つの階で、" + hit + "体が当てはまりました。ボスは、しぼりこみの間はかくれます。" : "";
    };
    type.addEventListener("change", filter); need.addEventListener("change", filter);

    $$(".open").forEach(b => b.addEventListener("click", () => { const on = b.closest(".foe").classList.toggle("show"); b.setAttribute("aria-expanded", String(on)); b.textContent = on ? "とじる" : "くわしく"; }));
    $$(".openall").forEach(o => o.addEventListener("click", () => { const y = o.getBoundingClientRect().top, on = document.documentElement.classList.toggle("wide"); $$(".openall").forEach(b => { b.textContent = on ? "くわしい説明をとじる" : "くわしい説明も全部出す"; b.setAttribute("aria-pressed", String(on)); }); $$(".acts .open").forEach(b => { b.style.display = on ? "none" : ""; }); scrollBy({ top: o.getBoundingClientRect().top - y, behavior: "instant" }); }));

    const names = m => $$(".foe").filter(e => marks[e.id] === m).map(e => e.dataset.name + "（" + e.id + "）");
    const text = () => { const g = names("good"), x = names("fix"); return "敵99体の案への返事\\n" + (g.length ? "いいね：" + g.join("、") + "\\n" : "") + (x.length ? "直したい：" + x.join("、") + "\\n" : ""); };
    const paint = () =>
    {
        $$(".mk").forEach(b => b.setAttribute("aria-pressed", String(marks[b.dataset.id] === b.dataset.m)));
        const g = names("good").length, x = names("fix").length; send.hidden = !(g || x); $("#sum").textContent = "いいね " + g + "・直したい " + x; out.hidden = true; btn.textContent = "選んだ敵をコピー";
    };
    $$(".mk").forEach(b => b.addEventListener("click", () => { const { id, m } = b.dataset; if (marks[id] === m) delete marks[id]; else marks[id] = m; try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch { /* 覚えられなくても、選ぶことはできる */ } paint(); }));
    btn.addEventListener("click", async () =>
    {
        try { await navigator.clipboard.writeText(text()); btn.textContent = "コピーしました"; setTimeout(() => { btn.textContent = "選んだ敵をコピー"; }, 2500); }
        catch { out.value = text(); out.hidden = false; out.focus(); out.select(); btn.textContent = "下の文を長押しでコピー"; }
    });
    paint();
}
`;
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>迷宮の敵 99体の案</title>
<meta name="claude:search" content="ゲームの敵を作りなおす案。3つの階ごとに、ふつうの敵30体とボス3体、あわせて99体の見た目と能力を絵つきで並べたもの。敵ごとの強み、行動、倒し方、作る手間が分かり、強みの型でしぼりこんで、気に入った敵に印を付けられる。">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Yusei+Magic&amp;family=Zen+Maru+Gothic:wght@500;700&amp;display=swap">
<style>${css}</style>
</head>
<body>
<header class="top"><div class="wrap">
<h1>迷宮の敵 99体の案</h1>
<p class="lead">1つの階に、ふつうの敵が30体、ボスが3体。どの敵にも、その敵だけの強みを1つずつ持たせました。気に入った敵は「いいね」、変えたい敵は「直したい」を押すと、選んだ敵をまとめてコピーできます。</p>
<p class="lead">世界は、いままでと同じ「生きている迷宮」です。絵も、いまのゲームの敵と同じ道具・同じ塗りで描きました。まだ案なので、ゲームには入れていません。</p>
<div class="parade" aria-hidden="true">${PARADE.map(id => pic(id, "", false)).join("")}</div>
</div></header>
<nav class="bar" aria-label="階をえらぶ"><div class="tabs">${D.floors.map((f, i) => `<a href="#f${f.floor}" data-floor="${f.floor}" aria-current="${i === 0}"><b>${f.floor}階</b><i style="font-style:normal" data-name="${esc(f.name)}">${esc(f.name)}</i></a>`).join("")}</div></nav>
<main class="wrap">
<div class="tools">
<details class="help"><summary>カードの見かた</summary><div class="hb">
<div><h3>数字</h3><p>体力（HP）もダメージも、いまのゲームの強さに合わせた目安です。遊んで測ってから直します。体力は、いまの敵と同じ「もとの数字」です。ゲームの中では、遊ぶ人数に合わせて、ふつうの敵は約1.4〜2.5倍、ボスは約1〜3.8倍になります。</p></div>
<div><h3>行動の順</h3><p>左から順に行い、最後までいくと、はじめにもどります。</p></div>
<div><h3>作る手間</h3><dl><dt>小　${nNeed(0)}体</dt><dd>いまのゲームの仕組みだけで作れる。</dd><dt>中　${nNeed(1)}体</dt><dd>いまの仕組みに、少し足せば作れる。</dd><dt>大　${nNeed(2)}体とボス9体</dt><dd>新しい仕組みを作ってから入れる。</dd></dl></div>
<div><h3>強みの型</h3><dl>${Object.entries(TYPES).map(([k, v]) => `<dt>${k}　${all.filter(e => e.type === k).length}体</dt><dd>${v}</dd>`).join("")}</dl></div>
</div></details>
<details class="help"><summary>しぼりこむ</summary><div class="hb"><div class="row"><label>強みの型<select id="type"><option value="">すべて</option>${Object.keys(TYPES).map(k => `<option value="${k}">${k}</option>`).join("")}</select></label><label>作る手間<select id="need"><option value="">すべて</option><option value="0">小</option><option value="1">中</option><option value="2">大</option></select></label></div></div></details>
<p class="hit" role="status"></p>
</div>
${D.floors.map(floor).join("\n")}
<footer class="foot"><p>スレイ・ザ・スパイア2から借りたのは、「1体ごとに、はっきりしたクセがあって、戦い方を考えさせる」という考え方だけです。名前・絵・世界は、この迷宮のために新しく作りました。絵は全部、コードで描いた下絵です。</p></footer>
</main>
<div class="send" hidden><div class="sin"><p id="sum"></p><button type="button" id="copy">選んだ敵をコピー</button><textarea id="out" hidden readonly aria-label="選んだ敵の文"></textarea></div></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync(new URL("index.html", ROOT), html);

// ---- README の一覧表 ----
const cell = s => String(s).replaceAll("|", "／"), START = "<!-- 一覧ここから（src/page.mjs が書く） -->", END = "<!-- 一覧ここまで -->";
const table = D.floors.map(f => `### ${f.floor}階 ${f.name}（${f.part}）\n\n**ボス**\n\n| 番号 | 名前 | HP | 強み | 大事なこと |\n|---|---|---|---|---|\n${f.bosses.map(b => `| ${b.id} | ${cell(b.name)} | ${cell(b.hp)} | ${cell(b.power)}：${cell(b.text)} | ${cell(b.test)} |`).join("\n")}\n\n**ふつうの敵**\n\n| 番号 | 名前 | HP | 型 | 強み | 手間 |\n|---|---|---|---|---|---|\n${f.foes.map(e => `| ${e.id} | ${cell(e.name)} | ${e.hp} | ${e.type} | ${cell(e.power)}：${cell(e.text)} | ${"小中大"[e.need]} |`).join("\n")}`).join("\n\n");
const file = new URL("README.md", ROOT); let md = ""; try { md = readFileSync(file, "utf-8"); } catch { md = `# 敵99体の案\n\n${START}\n${END}\n`; }
const a = md.indexOf(START), b = md.indexOf(END); if (a < 0 || b < a) throw new Error("README.md に一覧の印が無い"); writeFileSync(file, md.slice(0, a + START.length) + "\n" + table + "\n" + md.slice(b));
console.log("index.html " + Math.round(Buffer.byteLength(html) / 1024) + "KB・敵 " + all.length + "体・ボス " + D.floors.flatMap(f => f.bosses).length + "体");
