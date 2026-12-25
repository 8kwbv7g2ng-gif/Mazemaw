// ？イベントを1つずつ、実際のブラウザで開いて確かめる：背景の絵が出るか、文と選択肢が板からはみ出さないか、選ぶと結果が出て先へ進めるか。
// 使い方：npm run build && node tools/e2e-events.mjs   （SHOTS=置き場所 で、画面の画像も残す。ID=c05 で1つだけ。TABS で同時に開く数）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const PORT = Number(process.env.PORT || 8176), TABS = Number(process.env.TABS || 4), shots = process.env.SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const load = f => JSON.parse(readFileSync(f, "utf-8")).events;
const events = [...load("data/events.json"), ...load("data/ties.json")].filter(e => !process.env.ID || e.id === process.env.ID);
// 1つのイベントを、出番のあるキャラぶん開く（ふつうのイベントは、だけの選択肢が無いキャラでも）
const jobs = events.flatMap(e => (e.chars ?? [...new Set([...e.choices.map(c => c.who).filter(Boolean), "zakuro"])]).map(who => ({ e, who })));
const bad = [], errors = [];
let picked = 0;
const browser = await chromium.launch();

const screen = page => page.evaluate(() => document.getElementById("stage").dataset.screen);
async function open(page, e, who)
{
    await page.goto(`http://127.0.0.1:${PORT}/index.html?event=${e.id}&char=${who}`, { waitUntil: "load" });
    await page.click("[data-act=new]", { force: true });
}
/** 板とボタンから、文字がはみ出していないか */
const spill = page => page.evaluate(() =>
{
    const p = document.querySelector(".evp"), out = [];
    if (!p) return ["板が無い"];
    if (p.scrollHeight > p.clientHeight + 1) out.push("板から " + (p.scrollHeight - p.clientHeight) + "px はみ出し");
    for (const b of p.querySelectorAll(".evb"))
    {
        if (b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1) out.push("ボタン「" + b.textContent + "」からはみ出し");
        if (b.clientHeight < 40) out.push("ボタンが低い");
    }
    return out;
});
async function tab()
{
    const page = await (await browser.newContext({ viewport: { width: 800, height: 450 } })).newPage();
    page.on("pageerror", x => errors.push(x.message));
    page.on("console", m => m.type() === "error" && errors.push(m.text()));
    for (let job = jobs.shift(); job; job = jobs.shift())
    {
        const { e, who } = job, name = e.id + "・" + who;
        await open(page, e, who);
        const want = e.choices.filter(c => !c.who || c.who === who).length, n = (await page.$$("[data-act=opt]")).length;
        if (n !== want) bad.push(name + "：選択肢が " + n + " 個（" + want + " 個のはず）");
        for (const t of await spill(page)) bad.push(name + "：" + t);
        await page.waitForFunction(() => /url/.test(document.querySelector(".evart")?.style.backgroundImage ?? ""), null, { timeout: 5000 }).catch(() => bad.push(name + "：絵が出ない"));
        if (shots) { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${e.id}-${who}.png` }); }
        for (let k = 0; k < n; k++)
        {
            if (k) await open(page, e, who);
            const b = (await page.$$("[data-act=opt]"))[k];
            if (await b.isDisabled()) continue;                     // コインが足りない
            await b.click({ force: true }); picked++;
            if ((await screen(page)) !== "result") { bad.push(name + "/" + k + "：結果の画面にならない"); continue; }
            for (const t of await spill(page)) bad.push(name + "/" + k + "（結果）：" + t);
            if (shots && k === n - 1) await page.screenshot({ path: `${shots}/${e.id}-${who}-result.png` });
            await page.click("[data-act=evnext]", { force: true });
            const s = await screen(page);
            if (s !== "map" && s !== "battle") bad.push(name + "/" + k + "：結果のあと " + s);
        }
    }
}
await Promise.all(Array.from({ length: TABS }, tab)).catch(e => bad.push("途中で止まった：" + String(e).slice(0, 200)));
await browser.close(); web.close();
if (errors.length) bad.push("エラー：" + [...new Set(errors)].slice(0, 3).join(" | "));
console.log(bad.length ? "NG\n" + bad.join("\n") : "OK  " + events.length + " 個のイベントを開き、" + picked + " 通り選んだ。はみ出し・エラーは無し");
process.exit(bad.length ? 1 : 0);
