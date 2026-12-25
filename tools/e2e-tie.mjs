// 関係のある2人のイベントの確かめ：本物のブラウザ2つ（ホストとゲスト）で、同じ番に同じ「？イベント」へ入り、2人それぞれに起きて、それぞれが選んで先へ進めることを調べる。
// 使い方：npm run build && node tools/e2e-tie.mjs   （SHOTS=置き場所 で画像も残す。CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { PeerServer } from "peer";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

// 2人が「？イベント」の隣にいるセーブを作る
const tmp = mkdtempSync(join(tmpdir(), "mazemaw-tie-"));
await build({ entryPoints: ["tools/tie-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const made = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));

const PEER_PORT = 9184, WEB_PORT = 8184;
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
const bar = p => p.evaluate(() => [...document.querySelectorAll(".pl")].map(e => [e.dataset.p, e.dataset.hp, e.dataset.coin, e.dataset.doing].join("/")).sort().join("|"));
const shots = process.env.SHOTS || ""; if (shots) mkdirSync(shots, { recursive: true });
const shot = async (u, n) => { if (shots) { await sleep(400); await u.page.screenshot({ path: `${shots}/tie-${n}.png` }); } };
const title = p => p.evaluate(() => document.querySelector(".evt")?.textContent ?? "");
const panel = p => p.evaluate(() => document.querySelector(".evp")?.textContent ?? "");
const until = (u, name, screen) => u.page.waitForFunction(([n, s]) => document.querySelector(".evt")?.textContent === n && document.getElementById("stage").dataset.screen === s, [name, screen], { timeout: 8000 });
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

    const [x, y] = made.at, TIE = "隊長の背中", TILE = "灯火隊の野営跡";
    await host.page.click(`.tile[data-x='${x}'][data-y='${y}']`, F); await until(host, TILE, "event");
    await guest.page.click(`.tile[data-x='${x}'][data-y='${y}']`, F); await until(guest, TIE, "event");
    ok("あとから着いた人に、2人のイベントが起きる（せりふも出る）", (await panel(guest.page)).includes("お前が、出口を見つけたんだったな"), await title(guest.page));
    ok("先に着いて選んでいる人の画面は、変わらない", (await title(host.page)) === TILE, await title(host.page));
    await shot(guest, "guest");

    await host.page.click("[data-act=opt]", F); await until(host, TILE, "result");
    ok("選ぶと、結果の画面が出る。もらった物も出る", (await host.page.$(".evg")) !== null, await panel(host.page));
    await sleep(300); ok("結果の画面は、選んだ人だけに出る（仲間はそのまま選べる）", (await screen(guest.page)) === "event" && (await title(guest.page)) === TIE);
    await shot(host, "host-result");
    await host.page.click("[data-act=evnext]", F); await until(host, TIE, "event");
    ok("先に着いた人にも、選び終わったあとで、2人のイベントが起きる", true);

    await guest.page.click("[data-act=opt]", F); await until(guest, TIE, "result"); await guest.page.click("[data-act=evnext]", F); await until(guest, TILE, "event");
    ok("あとから着いた人は、2人のイベントのあとに、マスのイベントも選べる", true);
    for (const u of [host, guest]) { await u.page.click("[data-act=opt]:not([disabled])", F); await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "result", null, { timeout: 8000 }); await u.page.click("[data-act=evnext]", F); }
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 8000 });
    await sleep(300);
    const [a, b] = [await bar(host.page), await bar(guest.page)];
    ok("2人とも地図にもどり、2人の画面の「体力と状態」が一致する", a === b, a);
    ok("最後までエラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
