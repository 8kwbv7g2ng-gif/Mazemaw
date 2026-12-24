// 商人と共通在庫の確かめ：本物のブラウザ2つ（ホストとゲスト）で、同じ商人の店に入り、品物の取り合い・通貨が人ごとに増減することを調べる。
// 使い方：npm run build && node tools/e2e-shop.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { PeerServer } from "peer";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

// 2人が店の隣にいるセーブを作る
const tmp = mkdtempSync(join(tmpdir(), "mazemaw-shop-"));
await build({ entryPoints: ["tools/shop-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const made = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));

const PEER_PORT = 9182, WEB_PORT = 8182;
PeerServer({ port: PEER_PORT, host: "127.0.0.1", path: "/", allow_discovery: false });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0]; const p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(WEB_PORT, "127.0.0.1");

const url = `http://127.0.0.1:${WEB_PORT}/index.html?broker=127.0.0.1:${PEER_PORT}`;
const out = []; const ok = (n, c, x = "") => out.push([n, !!c, x]);
const F = { force: true };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch();
const errors = [];
const screen = p => p.evaluate(() => document.getElementById("stage").dataset.screen);
const bar = p => p.evaluate(() => [...document.querySelectorAll(".pl")].map(e => [e.dataset.p, "体力" + e.dataset.hp, e.dataset.coin + "コイン", e.dataset.doing].join(" ")).join("|"));      // 画面の言葉ではなく、同じ値を出しているかを比べる（src/client/hud.ts の facts）
const tab = (p, i) => p.evaluate(i => document.querySelector(`[data-act=tab][data-i='${i}']`)?.textContent.trim() ?? "", i);
async function open(name, seed)
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(name + ":" + e.message));
    if (seed) await page.addInitScript(s => { localStorage.setItem("mazemaw-save-mp", s); localStorage.setItem("mazemaw-name", "ホスト"); }, seed);
    await page.goto(url, { waitUntil: "load" });
    return { page, ctx, name };
}

try
{
    const seed = JSON.stringify({ names: ["ホスト", "ゲスト"], run: made.save });
    const host = await open("ホスト", seed);
    await host.page.click("[data-act=mpresume]", F);
    await host.page.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector(".over .t")?.textContent || ""), null, { timeout: 15000 });
    const code = await host.page.evaluate(() => document.querySelector(".over .t").textContent);
    const guest = await open("ゲスト");
    await guest.page.click("[data-act=menu]", F); await guest.page.fill("#nm", "ゲスト"); await guest.page.fill("#cd", code); await guest.page.click("[data-act=join]", F);
    await host.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト"), null, { timeout: 15000 });
    await host.page.click("[data-act=go]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 15000 });
    ok("2人とも地図の画面から始まる（店の隣）", true);

    const [sx, sy] = made.shop;
    for (const u of [host, guest]) await u.page.click(`.tile[data-x='${sx}'][data-y='${sy}']`, F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "event", null, { timeout: 8000 });
    ok("2人とも、商人の店に入れた", true);
    const [t0h, t0g] = [await tab(host.page, 0), await tab(guest.page, 0)];
    ok("店の品物（カード4・装備4・アイテム3・レリック2）が、2人とも同じ", t0h === t0g && t0h.includes("4") && (await tab(host.page, 3)).includes("2"), t0h + " / " + t0g);

    // どの段でも、ボタンが指で押せる大きさ（縦横40以上、隣と6以上。ui-rules）で、カードと重ならず、文字も収まっている
    const tight = []; let sells = 0;
    for (let i = 0; i < 4; i++)
    {
        await host.page.click(`[data-act=tab][data-i='${i}']`, F); await sleep(200);
        if (process.env.SHOTS) await host.page.screenshot({ path: process.env.SHOTS + "/shop" + i + ".png" });
        const r = await host.page.evaluate(() =>
        {
            // 石板の絵はボタンの外まであるので、文字そのものの場所で、はみ出しを見る
            const spill = e => { const q = e.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(e.querySelector(".cap") ?? e); const c = t.getBoundingClientRect(); return c.left < q.left || c.right > q.right || c.top < q.top || c.bottom > q.bottom; };
            const box = e => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight, w: e.offsetWidth, h: e.offsetHeight, n: e.textContent.trim(), over: spill(e) });
            const gap = (a, b) => Math.max(a.l - b.r, b.l - a.r, a.t - b.b, b.t - a.b);      // 縦か横に、どれだけ離れているか（負なら重なり）
            const btns = [...document.querySelectorAll("[data-act=tab],[data-act=buy],[data-act=sell],[data-act=shopout]")].map(box), cards = [...document.querySelectorAll("#stage .card")].map(box), bad = [];
            btns.forEach((a, i) =>
            {
                if (a.w < 40 || a.h < 40) bad.push(a.n + " 大きさ" + a.w + "×" + a.h);
                if (a.over) bad.push(a.n + " 文字がはみ出す");
                for (const b of [...btns.slice(i + 1), ...cards]) if (gap(a, b) < 6) bad.push(a.n + "と" + b.n.slice(0, 8) + " すき間" + gap(a, b));
            });
            // 品物は見るだけ。さわれると、浮き上がって段のボタンをおおう
            for (const c of document.querySelectorAll("#stage .card")) if (getComputedStyle(c).pointerEvents !== "none") bad.push(c.textContent.trim().slice(0, 8) + " さわると浮く");
            return { bad, sells: document.querySelectorAll("[data-act=sell]").length };
        });
        tight.push(...r.bad.map(b => "段" + i + "：" + b)); sells += r.sells;
    }
    await host.page.click("[data-act=tab][data-i='0']", F); await sleep(200);
    ok("店のボタンは、どの段でも指で押せる大きさで、重ならない（売る5個も）", tight.length === 0 && sells === 5, tight.slice(0, 6).join("／") + (sells === 5 ? "" : " 売る" + sells + "個"));

    // ホストが、最初のカードを買う
    const coinOf = async (p, who) => Number(((await bar(p)).split("|")[who].match(/(\d+)コイン/) ?? [])[1]);
    const [h0, g0] = [await coinOf(host.page, 0), await coinOf(host.page, 1)];
    await host.page.click("[data-act=buy]:not([disabled])", F);
    await host.page.waitForFunction(() => document.querySelector("[data-act=tab][data-i='0']")?.textContent.includes("3"), null, { timeout: 8000 });
    await guest.page.waitForFunction(() => document.querySelector("[data-act=tab][data-i='0']")?.textContent.includes("3"), null, { timeout: 8000 });
    ok("ホストが1枚買うと、ゲストの店の品物も1枚減る（共通の在庫）", true);
    const [h1, g1] = [await coinOf(host.page, 0), await coinOf(guest.page, 1)];
    ok("ホストのコインだけが減った（人ごと）", h1 < h0 && g1 === g0, `ホスト ${h0}→${h1}、ゲスト ${g0}→${g1}`);
    // 仲間のコインは、左の仲間の行を押すと出る、持ち物の画面で見る
    await guest.page.click(".pl.mate", F);
    const bag = await guest.page.evaluate(() => document.querySelector(".over")?.textContent ?? "");
    await guest.page.click("[data-act=invclose]", F);
    ok("ゲストの画面でも、ホストのコインの減りが見える（仲間の行 → 持ち物）", (await coinOf(guest.page, 0)) === h1 && bag.includes("コイン " + h1), bag.slice(0, 60));

    // ゲストが、別のカードを買う
    await guest.page.click("[data-act=buy]:not([disabled])", F);
    await host.page.waitForFunction(() => document.querySelector("[data-act=tab][data-i='0']")?.textContent.includes("2"), null, { timeout: 8000 });
    await sleep(500);
    const g2 = await coinOf(host.page, 1);
    ok("ゲストが買うと、ゲストのコインが減り、ホストの画面にも出る", g2 < g0 && g2 === (await coinOf(guest.page, 1)), `ゲスト ${g0}→${g2}`);

    // 店を出る
    for (const u of [host, guest]) await u.page.click("[data-act=shopout]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 8000 });
    ok("2人とも、店を出て地図にもどれた", true);
    ok("最後までエラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
