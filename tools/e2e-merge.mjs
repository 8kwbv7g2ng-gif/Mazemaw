// 合成の見える化の確かめ：合わせられるカードが光るか、できあがりが先に見えるか、合わない2枚で理由が出るか、決めるまで何も減らないかを、本物のブラウザで調べる。
// 使い方：npm run build && node tools/e2e-merge.mjs   （SHOTS=置き場所 で画像も残す。CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-merge-"));
await build({ entryPoints: ["tools/merge-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const { save, sum } = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));
const PORT = Number(process.env.PORT || 8186), shots = process.env.SHOTS || ""; if (shots) mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const out = [], ok = (n, c, x = "") => out.push([n, !!c, x]), errors = [];
const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 800, height: 450 } })).newPage();
page.on("pageerror", e => errors.push(e.message));
const shot = async n => { if (shots) { await page.mouse.move(1, 1); await page.waitForTimeout(300); await page.screenshot({ path: shots + "/merge-" + n + ".png" }); } };
/** 押す（カードは重なっているので、場所ではなく要素を押す） */
const tap = q => page.evaluate(q => document.querySelector(q).click(), q);
const card = i => `#stage>.card[data-i="${i}"]`;
/** 手札の印（can・mate・off・sel）を、左から順に。無いものは - */
const marks = () => page.evaluate(() => [...document.querySelectorAll("#stage>.card")].map(e => e.classList.contains("sel") ? "sel" : ["can", "mate", "off"].find(k => e.classList.contains("mg-" + k)) ?? "-").join(","));
const bar = () => page.evaluate(() => document.querySelector("#stage>.bar").textContent);
const state = () => page.evaluate(() => document.querySelectorAll("#stage>.card").length + "枚・エネルギー" + document.querySelector(".orb").textContent.trim());

try
{
    await page.goto(`http://127.0.0.1:${PORT}/index.html`); await page.evaluate(s => localStorage.setItem("mazemaw-save", s), save); await page.reload(); await tap("[data-act=resume]");
    await page.waitForFunction(() => document.getElementById("stage").dataset.screen === "battle", null, { timeout: 8000 });
    const start = await state();
    ok("相手のいるカードだけが、はじめから光る", (await marks()) === "can,can,can,can,-", await marks()); await shot("idle");
    await tap("[data-act=merge]"); await tap(card(4));
    ok("相手のいないカードを選ぶと、理由が出る", (await bar()).includes("手札にない") && !(await marks()).includes("sel"), await bar());
    await tap(card(0));
    ok("1枚目を選ぶと、相手だけが強く光り、合わないカードは薄くなる", (await marks()) === "sel,mate,off,off,off", await marks()); await shot("main");
    await tap(card(2));
    ok("合わない2枚を選ぶと、理由が出る。1枚目は選んだまま", (await bar()).includes("合成できない") && (await marks()).startsWith("sel,mate"), await bar());
    await tap(card(1));
    const seen = await page.evaluate(() => document.querySelector(".mgprev")?.textContent ?? "");
    ok("決める前に、できあがりの数字と「この戦いの間だけ」が見える", /15/.test(seen) && seen.includes("この戦いの間だけ"), seen);
    ok("見ただけでは、カードもエネルギーも減らない", (await state()) === start, start + " / " + (await state())); await shot("preview");
    await tap("[data-act=merge]"); ok("「合成をやめる」で、元にもどる", !(await page.$(".mgprev")) && (await state()) === start && !(await marks()).includes("sel"));
    await tap("[data-act=merge]"); await tap(card(2)); await tap(card(3));
    ok("レシピの2枚は「新しいカードになる」と出る", (await page.evaluate(() => document.querySelector(".mgprev")?.textContent ?? "")).includes("新しいカード")); await shot("recipe");
    const spill = await page.evaluate(() => { const b = document.querySelector(".mgprev").getBoundingClientRect(), t = document.querySelector(".mgprev .mgtx").getBoundingClientRect(), g = document.querySelector(".mgprev .btn").getBoundingClientRect(); return t.bottom > g.top + 2 || g.bottom > b.bottom || t.right > b.right; });
    ok("板から文字がはみ出さない", !spill);
    await tap(card(3)); await page.waitForTimeout(200);
    ok("2枚目をもう一度押しても決まる。カードが1枚、エネルギーが1減る", (await page.evaluate(() => document.querySelectorAll("#stage>.card").length)) === 4 && (await state()) !== start, await state());
    await tap("[data-act=merge]"); await tap(card(0)); await tap(card(1)); await tap("[data-act=mergeok]"); await page.waitForTimeout(200);
    ok("「合成する」で決まる", (await page.evaluate(() => document.querySelectorAll("#stage>.card").length)) === 3, await state());
    // できあがりの数は、合成したあとに手札に入ったカードの数と同じ（変更前は、数えて増える分やパッシブが入らず、合成すると弱くなるように見えた）
    await page.evaluate(s => localStorage.setItem("mazemaw-save", s), sum); await page.reload(); await tap("[data-act=resume]"); await page.waitForFunction(() => document.getElementById("stage").dataset.screen === "battle", null, { timeout: 8000 });
    const say = q => page.evaluate(q => { const l = [...document.querySelectorAll(q)].at(-1); return [...l.querySelectorAll(".ln")].map(e => e.textContent).join(""); }, q), nums = t => (t.match(/\d+/g) ?? []).map(Number);
    for (let i = 0; i < 3; i++)
    {
        const was = await page.evaluate(() => [...document.querySelector("#stage>.card").querySelectorAll(".ln")].map(e => e.textContent).join(""));
        await tap("[data-act=merge]"); await tap(card(0)); await tap(card(1)); const plan = await say(".mgprev .card"); if (i === 0) await shot("sum");
        await tap("[data-act=mergeok]"); await page.waitForTimeout(200); const made = await say("#stage>.card");
        ok("できあがりの数は、合成したあとの手札の数と同じで、もとの1枚より大きい", plan === made && nums(plan)[0] > nums(was)[0], was + " → " + plan + " ／ " + made);
    }
    ok("最後までエラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
