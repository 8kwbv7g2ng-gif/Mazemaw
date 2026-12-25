// ？イベントを1つずつ、実際のブラウザで開いて確かめる：背景の絵が出るか、文と選択肢が板からはみ出さないか、選ぶと結果が出て先へ進めるか。
// 使い方：npm run build && node tools/e2e-events.mjs   （SHOTS=置き場所 で、画面の画像も残す。ID=c05 で1つだけ。TABS で同時に開く数。PART=1/2 と PART=2/2 のように分け、PORT を変えて同時に走らせてもよい）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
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

// イベントを開いたところのセーブを作る（キャラとパッシブを、好きに組み合わせられるように）
const tmp = mkdtempSync(join(tmpdir(), "mazemaw-events-"));
await build({ entryPoints: ["tools/event-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const jobs = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8", maxBuffer: 1 << 28 })).filter((j, k) => (!process.env.ID || j.id === process.env.ID) && (!process.env.PART || k % Number(process.env.PART.split("/")[1]) === Number(process.env.PART.split("/")[0]) - 1));
const events = new Set(jobs.map(j => j.id));
const bad = [], errors = [];
let picked = 0, upped = 0;
const browser = await chromium.launch();

const screen = page => page.evaluate(() => document.getElementById("stage").dataset.screen);
/** そのイベントを開いたところへ進む。毎回ページを読み直すと遅いので、2回目からは、設定の「中断する」でタイトルへ戻ってから、セーブを入れ替える */
async function open(page, save)
{
    if (page.url() === "about:blank") await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "load" });
    await page.evaluate(s =>
    {
        const press = q => document.querySelector(q)?.click(), stage = document.getElementById("stage");
        if (stage.dataset.screen !== "title") { press("[data-act=set]"); press("[data-do=quit]"); press("[data-do=leave]"); }
        localStorage.setItem("mazemaw-save", s);
        if (!document.querySelector("[data-act=resume]")) { press("[data-act=guide]"); press("[data-act=back]"); }      // 続きのボタンが無ければ、タイトルを作り直す
        press("[data-act=resume]");
    }, save);
}
/** 板とボタンから、文字がはみ出していないか。石板の絵は、まわりの灯りの分だけボタンより大きいので、文字の入れ物（.cap）で測る。溝の線（上から約6、下から約10）にも触れないこと */
const spill = page => page.evaluate(() =>
{
    const p = document.querySelector(".evp"), out = [];
    if (!p) return ["板が無い"];
    const box = p.getBoundingClientRect(), parts = [...p.children].map(e => e.getBoundingClientRect());
    if (parts.at(-1).bottom > box.bottom - 8) out.push("板から " + Math.round(parts.at(-1).bottom - box.bottom + 8) + "px はみ出し");
    if (parts.at(-1).top < parts.at(-2).bottom - 1) out.push("文と選択肢が重なっている");
    for (const b of p.querySelectorAll(".evb"))
    {
        const o = b.getBoundingClientRect(), c = b.querySelector(".cap"), t = document.createRange(); t.selectNodeContents(c);
        const i = t.getBoundingClientRect();
        if (i.top < o.top + 7 || i.bottom > o.bottom - 11 || i.left < o.left + 12 || i.right > o.right - 12) out.push("ボタン「" + b.textContent + "」からはみ出し");
        if (b.querySelectorAll("canvas").length !== 2) out.push("ボタンに石板が付いていない");
        if (o.height < 40) out.push("ボタンが低い");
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
        const { id, who, save, choices, boosts } = job, name = id + "・" + who;
        await open(page, save);
        const n = (await page.$$("[data-act=opt]")).length, more = await page.evaluate(() => (document.querySelector(".evp")?.textContent.match(/パッシブで、さらに/g) ?? []).length);
        if (n !== choices) bad.push(name + "：選択肢が " + n + " 個（" + choices + " 個のはず）");
        if (more !== boosts) bad.push(name + "：パッシブの上乗せが " + more + " 個（" + boosts + " 個のはず）");
        for (const t of await spill(page)) bad.push(name + "：" + t);
        await page.waitForFunction(() => /url/.test(document.querySelector(".evart")?.style.backgroundImage ?? ""), null, { timeout: 5000 }).catch(() => bad.push(name + "：絵が出ない"));
        if (shots) { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${id}-${who}.png` }); }
        for (let k = 0; k < n; k++)
        {
            if (k) await open(page, save);
            const b = (await page.$$("[data-act=opt]"))[k];
            if (await b.isDisabled()) continue;
            await b.click({ force: true }); picked++;
            if ((await screen(page)) !== "result") { bad.push(name + "/" + k + "：結果の画面にならない"); continue; }
            for (const t of await spill(page)) bad.push(name + "/" + k + "（結果）：" + t);
            if (shots && k === n - 1) await page.screenshot({ path: `${shots}/${id}-${who}-result.png` });
            await page.click("[data-act=evnext]", { force: true });
            while (await page.$("[data-act=uppick]"))                     // カードを強くする選択肢は、続けて、強くするカードを選ぶ
            {
                await page.click("[data-act=uppick]", { force: true }); await page.click("[data-act=upok]", { force: true }); upped++;
            }
            if (await page.$("[data-act=potpick]"))                        // 錬金の釜は、同じカードを2回押して、2枚を合成する（はじめのデッキには、同じカードがある）
            {
                for (let t = 0; t < 2; t++) await page.click("[data-act=potpick]", { force: true });
                await page.click("[data-act=potok]", { force: true });
                if ((await screen(page)) !== "result") bad.push(name + "/" + k + "：合成の結果が出ない"); else await page.click("[data-act=evnext]", { force: true });
            }
            const s = await screen(page);
            if (s !== "map" && s !== "battle") bad.push(name + "/" + k + "：結果のあと " + s);
        }
    }
}
await Promise.all(Array.from({ length: TABS }, tab)).catch(e => bad.push("途中で止まった：" + String(e).slice(0, 200)));
await browser.close(); web.close();
if (errors.length) bad.push("エラー：" + [...new Set(errors)].slice(0, 3).join(" | "));
console.log(bad.length ? "NG\n" + bad.join("\n") : "OK  " + events.size + " 個のイベントを開き、" + picked + " 通り選んだ（カードを " + upped + " 枚強くした）。はみ出し・エラーは無し");
process.exit(bad.length ? 1 : 0);
