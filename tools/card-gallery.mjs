// カードの絵の一覧ページを作る。ゲームと同じ cardHtml と style.css で並べるので、見え方の確認にそのまま使える。
// 使い方：npm run gallery -- attack   （役割：attack・defense・support・heal・luck。all で全部）→ .tmp/gallery/index.html
// 画面側（src/client）を読むので、画面なしで型を調べる tools の .ts ではなく .mjs にしている
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { CARD_DEFS, mergeCard, starterDeck } from "../src/core";
import { cardHtml } from "../src/client/cardview";
import { cardArtId } from "../src/client/cardart";
import { SKIN, FONT } from "../src/client/skin";
import characters from "../data/characters.json";
import recipes from "../data/recipes.json";

const role = process.argv[2] ?? "attack", roles = characters.roles;
const ids = role === "all" ? Object.values(roles).flatMap(r => r.cards) : (roles[role]?.cards ?? []);
const made = recipes.recipes.filter(r => ids.includes(r.a)).map(r => r.result);
const of = list => CARD_DEFS.filter(d => list.includes(d.id)).map(d => ({ id: d.id, a: d.a, g: d.g, n: 0 }));
const who = role === "all" ? "全部" : roles[role]?.name + "（" + roles[role]?.ja + "）";
const first = (role === "all" ? Object.keys(roles) : [role]).flatMap(r => starterDeck(r).filter(c => c.id).slice(0, 1));
const atk = { a: 6, g: 0, n: 0 }, def = { a: 0, g: 5, n: 0 };      // 共通のデッキと同じ数値（役割ごとの数値は data/cards.json の starterByRole）
const groups = [
    [who + "のカード", "ご褒美・宝箱・商人で手に入る" + ids.length + "枚です。", of(ids)],
    ["最初から持っている専用カード", "最初のデッキにだけ2枚入っています。ご褒美・宝箱・商人には出ません。", first],
    ["合成でだけ手に入るカード", "2枚を合成したときにだけ現れる" + made.length + "枚です。", of(made)],
    ["ふつうのカード", "斬撃と防御は、どの役割も最初から持っているカードです。反撃は、その2枚を合成したカードです。", [atk, def, mergeCard(atk, def)]],
];
const all = groups.flatMap(g => g[2]);

const vars = Object.entries(SKIN).filter(([, v]) => typeof v === "string").map(([k, v]) => "--" + k + ":" + v).join(";");
const css = readFileSync("src/client/style.css", "utf-8").split("\n").filter(l => /^\.(card|play|nb)[ .:{]/.test(l)).join("\n");
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${who}のカードの絵</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Yusei+Magic&family=Zen+Maru+Gothic:wght@500;700&display=swap">
<style>
:root{color-scheme:dark;${vars};--font-head:${FONT.head};--font-body:${FONT.body}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--text);font:500 16px/1.7 var(--font-body)}
main{max-width:1120px;margin:auto;padding:28px 16px 64px}
h1,h2{font-family:var(--font-head);font-weight:400;line-height:1.25;margin:0}
h1{font-size:clamp(28px,5vw,40px)}h2{font-size:clamp(22px,3.4vw,28px);margin-top:48px}
main>p{margin:6px 0 0;max-width:42em}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(166px,1fr));gap:22px 12px;margin-top:22px;justify-items:center}
.slot{position:relative;width:104px;height:136px;zoom:1.5}
@media (max-width:560px){.grid{grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:16px 4px}.slot{zoom:1}}
${css}
.card:hover{transform:none;filter:brightness(1.1)}
.card:focus-visible,dialog button:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
dialog{width:min(94vw,640px);padding:0;border:2px solid var(--ink);border-radius:10px;background:var(--dark);color:var(--text)}
dialog::backdrop{background:#0b0910d9}
dialog img{display:block;width:100%;height:auto;aspect-ratio:98/84}
dialog div{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 14px}
dialog b{font:400 20px var(--font-head)}
dialog button{flex:none;min-height:44px;padding:0 20px;font:400 16px var(--font-head);background:var(--goldBg2);color:var(--text);border:2px solid var(--gold);border-radius:6px;cursor:pointer}
</style>
</head>
<body>
<main>
<h1>${who}のカードの絵</h1>
<p>ゲームと同じ見た目で並べています。カードを押すと、絵だけを大きく見られます。</p>
${groups.filter(g => g[2].length).map(([title, note, cards]) => `<h2>${title}</h2>\n<p>${note}</p>\n<div class="grid">\n${cards.map((c, i) => '<div class="slot" data-id="' + (c.id ?? cardArtId(c)) + '">' + cardHtml(c, i, false, { left: 0, top: 0, act: "zoom" }).replace("<img ", '<img loading="lazy" ') + "</div>").join("\n")}\n</div>`).join("\n")}
</main>
<dialog aria-label="絵を大きく見る"><img alt=""><div><b></b><button type="button">閉じる</button></div></dialog>
<script>
const d = document.querySelector("dialog");
document.querySelector("main").addEventListener("click", e => {
  const c = e.target.closest(".card"); if (!c) return;
  const name = c.querySelector(".nm").textContent;
  d.querySelector("img").src = c.querySelector("img").src; d.querySelector("img").alt = name + "の絵"; d.querySelector("b").textContent = name; d.showModal();
});
d.querySelector("button").onclick = () => d.close();
d.onclick = e => { if (e.target === d) d.close(); };
</script>
</body>
</html>
`;
const out = ".tmp/gallery";
mkdirSync(out + "/assets/cards", { recursive: true });
writeFileSync(out + "/index.html", html);
for (const id of new Set(all.map(cardArtId))) copyFileSync("src/client/art/cards/" + id + ".webp", out + "/assets/cards/" + id + ".webp");
console.log(who, all.length + "枚", out + "/index.html");
