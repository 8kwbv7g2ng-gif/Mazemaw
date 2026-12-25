// 合成の見える化（#76）と、ボスに勝ったあと残すカードを選ぶ画面を、実際のブラウザで確かめる。
// 使い方：npm run build && node tools/e2e-merge.mjs   （playwright が入っている環境で。CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

mkdirSync(".tmp", { recursive: true });
execFileSync("npx", ["esbuild", "tools/merge-save.ts", "--bundle", "--platform=node", "--format=esm", "--outfile=.tmp/merge-save.mjs", "--log-level=error"]);
const S = JSON.parse(execFileSync("node", [".tmp/merge-save.mjs"], { encoding: "utf8" }));

const PORT = Number(process.env.PORT || 8188), shots = process.env.SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const browser = await chromium.launch(), out = [], errors = [];
const ok = (n, c, x = "") => out.push([n, !!c, x]);

/** セーブを読んで、続きから始める。told＝合成の説明を、もう読んだ端末にする */
async function open(save, told)
{
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => m.type() === "error" && errors.push(m.text()));
    await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
    await page.evaluate(([s, t]) => { localStorage.setItem("mazemaw-save", s); if (t) localStorage.setItem("mazemaw-told-merge", "1"); }, [save, told]);
    await page.reload({ waitUntil: "load" });
    await page.click("[data-act=resume]");
    await page.waitForTimeout(200);
    const tap = async sel => { await page.locator(sel).first().dispatchEvent("click"); await page.waitForTimeout(80); };
    return {
        page, tap,
        card: i => tap('#stage>.card[data-i="' + i + '"]'),
        text: sel => page.evaluate(s => document.querySelector(s)?.textContent ?? "", sel),
        hand: k => page.evaluate(k => [...document.querySelectorAll("#stage>.card." + k)].map(e => Number(e.dataset.i)).join(), k),
        shot: async n => { if (shots) await page.screenshot({ path: shots + "/" + n + ".png" }); },
        screen: () => page.evaluate(() => document.getElementById("stage").dataset.screen),
        deck: () => page.evaluate(() => JSON.parse(localStorage.getItem("mazemaw-save")).members[0].deck.length),
    };
}

/** 残すカードが、舞台の中に収まり、ボタン・下の帯・ほかのカードに重なっていないか */
const laid = page => page.evaluate(() =>
{
    const st = document.getElementById("stage").getBoundingClientRect(), box = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect());
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const cards = box("[data-act=keeppick]"), rest = [...box("[data-act=keepno]"), ...box("[data-act=keepok]"), ...box(".bar")];
    return cards.every((c, i) => c.left >= st.left && c.right <= st.right && c.top >= st.top && !rest.some(b => hit(b, c)) && cards.every((d, j) => i === j || !hit(c, d)));
});

try
{
    // はじめての合成：説明が1度だけ出る
    const a = await open(S.solo, false);
    await a.tap("[data-act=merge]");
    ok("はじめて押すと、いつまで続くかの説明が出る", (await a.text(".askbox")).includes("デッキに残せる"));
    await a.card(0);
    ok("説明を読んでいる間は、後ろのカードを選べない", (await a.hand("sel")) === "");
    await a.shot("1-told");
    await a.tap("[data-act=mixok]"); await a.tap("[data-act=merge]"); await a.tap("[data-act=merge]");
    ok("2度目からは、説明が出ない", (await a.text(".askbox")) === "");
    ok("相手のいるカードだけが光る", (await a.hand("mate")) === "0,1,2,3" && (await a.hand("off")) === "4");
    await a.card(0);
    ok("1枚目を選ぶと、相手だけが光る", (await a.hand("mate")) === "1,2,3" && (await a.hand("sel")) === "0");
    const tags = await a.page.evaluate(() => [...document.querySelectorAll(".card.mate .mixto")].map(e => e.textContent).join());
    ok("2枚目を決める前に、できあがりのカードと数字が見える", (await a.page.$$(".mixc .card")).length === 3 && tags === "→15,→8／6,→18", tags);
    ok("この戦いの間だけ、と出ている", (await a.text(".mixl")).includes("この戦いの間だけ"));
    await a.shot("2-mates");
    await a.card(4);
    ok("合わない2枚には、理由が出る。1枚目は選んだまま", (await a.text(".mix")).includes("合成できない") && (await a.hand("sel")) === "0", await a.text(".mixt"));
    await a.shot("3-why");
    await a.card(1);
    ok("合成できる。案内は閉じる", (await a.page.$(".mix")) === null && (await a.page.$$("#stage>.card")).length === 4 && (await a.text(".bar")).includes("この戦いの間だけ"), await a.text(".bar"));

    // ボス戦：レシピの相手と、残せることの案内
    const b = await open(S.boss, true);
    await b.tap("[data-act=merge]"); await b.card(0);
    ok("ボス戦：レシピの相手が光り、新しいカードの名前が出る", (await b.hand("mate")) === "2" && (await b.text(".card.mate .mixto")) === "→" + S.result, await b.text(".card.mate .mixto"));
    ok("ボス戦：1枚だけ残せる、と出ている", (await b.text(".mixl")).includes("1枚だけデッキに残せる"));
    await b.shot("4-boss");
    await b.card(0);
    ok("もう一度押すと、1枚目を選び直せる", (await b.hand("sel")) === "");
    await b.card(1); await b.tap("[data-act=end]");
    if (await b.page.$("[data-act=endyes]")) await b.tap("[data-act=endyes]");
    ok("敵のターンの間は、合成の案内が消える。飛んでいくカードにも、札が残らない", !(await b.page.isVisible(".mix")) && (await b.page.$$(".ghost .mixto,.ghost .mate,.ghost .off")).length === 0 && (await b.page.$$(".ghost")).length > 0);
    await b.page.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 });
    ok("番を終えると、選びかけの合成はやめる", (await b.page.$(".mix")) === null && (await b.hand("sel")) === "");

    // ボスに勝ったあと：残すカードを選ぶ
    const c = await open(S.keep3, true);
    ok("残すカードを選ぶ画面が開く。選ぶまで決められない", (await c.screen()) === "keep" && (await c.page.$$("[data-act=keeppick]")).length === 3 && (await c.page.$("[data-act=keepok]:disabled")) !== null);
    ok("3枚が、舞台の中に重ならずに並ぶ", await laid(c.page));
    await c.tap('[data-act=keeppick][data-i="1"]');
    ok("選ぶと、デッキから何が無くなるかが出る", (await c.text(".bar")).includes("この1枚になる"), await c.text(".bar"));
    await c.shot("5-keep");
    const n0 = await c.deck();
    await c.tap("[data-act=keepok]");
    ok("残すと、2枚が1枚になり、次へ進める", (await c.screen()) === "floorclear" && (await c.deck()) === n0 - 1);

    const d = await open(S.keep7, true);
    ok("7枚でも、舞台の中に重ならずに並ぶ", (await d.page.$$("[data-act=keeppick]")).length === 7 && await laid(d.page));
    await d.shot("6-keep7");
    const n1 = await d.deck();
    await d.tap("[data-act=keepno]");
    ok("残さないと、デッキは変わらない", (await d.screen()) === "floorclear" && (await d.deck()) === n1);
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらない", false, String(e).slice(0, 300)); }
await browser.close();
web.close();
for (const [n, c, x] of out) console.log((c ? "OK " : "NG ") + n + (x ? "（" + x + "）" : ""));
process.exit(out.every(o => o[1]) ? 0 : 1);
