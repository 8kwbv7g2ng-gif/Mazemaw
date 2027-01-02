// 全部のカードを、実際のブラウザに並べて、文字の重なり・はみ出しが無いかを調べる。カードの文章や見た目を変えたら走らせる。「強くする」画面の右の欄の数字（「回復 10→13」）が、欄に入るかも見る。
// 使い方：npm run build && node tools/card-check.mjs   （CI の npm run check には含めない。SHOTS=フォルダ を付けると、全カードの画像を出す）
import http from "node:http";
import { readFileSync, existsSync, mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-cards-")), PORT = Number(process.env.PORT || 8177), shots = process.env.SHOTS || "";
await build({ stdin: { contents: 'export { cardHtml } from "./src/client/cardview"; export { upgradeHtml } from "./src/client/upgradeview"; export { CARD_DEFS, canUpgrade } from "./src/core";', resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "iife", globalName: "CARDS", outfile: join(tmp, "c.js"), logLevel: "error" });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const browser = await chromium.launch();
let bad = [], sizes = {}, total = 0;
try
{
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
    await page.addScriptTag({ path: join(tmp, "c.js") });
    if (shots) mkdirSync(shots, { recursive: true });
    // 合成0〜2回と、休憩で強くした形（up があるカードだけ）、武器・防具の＋なし・あり（ありのときは、運まかせの成功率も、いちばん長い100にする）の、8通りで調べる。big＝ご褒美などで出る大きいカード（字の大きさの決まりが別なので、手札の大きさと両方を見る）
    for (const big of ["", " bigs"]) for (const n of [0, 1, 2, "up"]) for (const plus of [0, 12])
    {
        const got = await page.evaluate(async ({ n, plus, big }) =>
        {
            const C = window.CARDS, stage = document.getElementById("stage"), grow = v => Math.round(v * 1.5 ** n);
            const list = n === "up" ? C.CARD_DEFS.filter(d => d.up).map(d => ({ id: d.id, a: d.a, g: d.g, n: 1, up: true })) : [...C.CARD_DEFS.map(d => ({ id: d.id, a: grow(d.a), g: grow(d.g), n })), { a: grow(6), g: 0, n }, { a: 0, g: grow(5), n }, { a: grow(6), g: grow(5), n }];
            stage.innerHTML = '<div class="cards" style="position:absolute;left:0;top:0;width:1600px;background:var(--dark);z-index:50">' + list.map(c => '<div class="one' + big + '">' + C.cardHtml(c, 0, false, { left: 0, top: 0, ba: plus, bg: plus, pct: plus ? 100 : undefined }) + "</div>").join("") + "</div>";
            stage.style.cssText += ";overflow:visible;transform:none;position:absolute;left:0;top:0";      // 舞台の枠で切れないように（この点検の間だけ）
            await document.fonts.ready;
            const box = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
            // 説明の文の、見える字の範囲。「、」「。」「）」（.cm）の右側は何も描かれない空きで、行をつめるために外へ出してあるので、左の6割だけを数える
            const ink = e =>
            {
                const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
                for (let n = walk.nextNode(); n; n = walk.nextNode())
                {
                    const r = document.createRange(); r.selectNodeContents(n);
                    for (const q of r.getClientRects())
                    {
                        out.left = Math.min(out.left, q.left); out.top = Math.min(out.top, q.top); out.bottom = Math.max(out.bottom, q.bottom);
                        out.right = Math.max(out.right, n.parentElement.closest(".cm") ? q.left + q.width * 0.6 : q.right);
                    }
                }
                return { ...out, width: out.right - out.left };
            };
            const bad = [], sizes = {};
            document.querySelectorAll(".card.play").forEach(e =>
            {
                const k = e.getBoundingClientRect().width / 104, at = s => e.querySelector(s), card = e.getBoundingClientRect(), say = [], rows = [...e.querySelectorAll(".tx>div")].map(ink);
                const name = box(at(".nm")), kind = box(at(".kd")), cost = at(".cost").getBoundingClientRect(), top = Math.min(...rows.map(r => r.top)), bottom = Math.max(...rows.map(r => r.bottom));
                // 文字の箱は、実際の文字より上下に少し大きい（書体の余白）ので、4までは重なりと数えない
                const inner = { l: card.left + 3 * k, r: card.right - 3 * k, b: card.bottom - 3 * k };
                if (bottom > kind.top + 4 * k) say.push("説明と種類が重なる " + ((bottom - kind.top) / k).toFixed(1));
                if (top < name.bottom - 4 * k) say.push("説明が名前に重なる " + ((name.bottom - top) / k).toFixed(1));
                if (kind.bottom > inner.b + 2 * k) say.push("種類が下にはみ出す " + ((kind.bottom - inner.b) / k).toFixed(1));
                for (const [w, r] of [["名前", name], ["種類", kind], ...rows.map(r => ["説明", r])]) if (r.left < inner.l - 0.5 * k || r.right > inner.r + 0.5 * k) say.push(w + "が横にはみ出す " + (r.width / k).toFixed(0));
                if (name.left < cost.right - 2 * k && name.top + 4 * k < cost.bottom) say.push("名前と費用が重なる " + ((cost.right - name.left) / k).toFixed(1));
                const t = at(".tx .ln"), px = t ? getComputedStyle(t).fontSize : ""; if (px) sizes[px] = (sizes[px] ?? 0) + 1;
                if (say.length) bad.push(at(".nm").textContent + "（" + (t?.textContent ?? "") + "）：" + say.join("／"));
            });
            return { bad, sizes, count: list.length };
        }, { n, plus, big });
        total += got.count; bad.push(...got.bad.map(t => (big ? "大きいカード・" : "") + (n === "up" ? "強くした形" : "合成" + n) + "・＋" + plus + "　" + t)); for (const k in got.sizes) sizes[k] = (sizes[k] ?? 0) + got.sizes[k];
        if (shots && !plus && !big) await page.screenshot({ path: shots + "/cards-" + n + ".png", fullPage: true });
    }
    // 「強くする」画面で、どのカードを選んでも、右の欄の数字が、欄の幅と高さに入るか（階が上がって大きくなった数でも見る。1.8倍＝3階）
    const notes = await page.evaluate(() =>
    {
        const C = window.CARDS, stage = document.getElementById("stage"), bad = []; let count = 0;
        for (const k of [1, 1.8]) for (const d of C.CARD_DEFS)
        {
            const c = { id: d.id, a: Math.round(d.a * k), g: Math.round(d.g * k), n: 0 }; if (!C.canUpgrade(c)) continue;
            stage.innerHTML = C.upgradeHtml({ deck: [c], pick: 0, rest: true, who: null, party: false, more: 0 }); count++;
            const e = stage.querySelector(".upnum"), r = document.createRange(); r.selectNodeContents(e); const w = r.getBoundingClientRect().width, h = (e.querySelectorAll("br").length + 1) * parseFloat(getComputedStyle(e).lineHeight), b = e.getBoundingClientRect();
            if (!e.textContent || w > b.width || h > b.height) bad.push("強くする画面の数字　" + d.name + "（" + e.textContent + "）：欄に入らない " + w.toFixed(0) + "×" + h + "／" + b.width.toFixed(0) + "×" + b.height.toFixed(0));
        }
        return { bad, count };
    });
    total += notes.count; bad.push(...notes.bad);
}
finally { await browser.close(); web.close(); }
console.log("説明の文字の大きさ（枚数）", sizes);
for (const t of bad.slice(0, 40)) console.log("NG  " + t);
console.log(bad.length ? "NG  " + bad.length + "／" + total + " 枚に、重なりかはみ出しがある" : "OK  " + total + " 枚とも、重なりもはみ出しも無い");
process.exit(bad.length ? 1 : 0);
