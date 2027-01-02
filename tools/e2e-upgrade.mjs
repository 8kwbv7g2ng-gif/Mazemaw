// 強くするカードを選ぶ画面の確かめ：本物のブラウザ2つ（ホストとゲスト）で、ゲストが選んだカードだけが、ホストの側でも強くなることを調べる。
// 使い方：npm run build && node tools/e2e-upgrade.mjs   （SHOTS=置き場所 で画像も残す。CI の npm run check には含めない）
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

// 2人とも休憩にいるセーブを作る
const tmp = mkdtempSync(join(tmpdir(), "mazemaw-upgrade-"));
await build({ entryPoints: ["tools/upgrade-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const made = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));

const PEER_PORT = 9185, WEB_PORT = 8185;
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
const HEAL = JSON.parse(readFileSync("data/cards.json", "utf8")).cards.find(c => c.name === "手当て");      // 効果だけのカードの見本（数と文は、いまの data から取る）
/** ホストが持っている、ゲストのデッキ（保存から読む） */
const deck = u => u.page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem("mazemaw-save-mp")).run).members[1].deck);
const has = (u, q) => u.page.waitForSelector(q, { state: "attached", timeout: 8000 });
const shots = process.env.SHOTS || ""; if (shots) mkdirSync(shots, { recursive: true });
const shot = async (u, n) => { if (shots) { await sleep(400); await u.page.screenshot({ path: `${shots}/upgrade-${n}.png` }); } };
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
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "event", null, { timeout: 15000 });

    const plus = async () => (await deck(host)).filter(c => c.n === 1);
    await guest.page.click("[data-act=up]", F); await has(guest, ".upbag");
    ok("「強くする」を押しただけでは、まだ何も変わらない", (await plus()).length === 0);
    await guest.page.click("[data-act=upclose]", F); await has(guest, "[data-act=heal]");
    ok("やめると、休憩の画面に戻れる", (await guest.page.$(".upbag")) === null);
    await guest.page.click("[data-act=up]", F); await guest.page.click(".upbag .t-def", F); await has(guest, ".upnum");
    ok("選ぶ前に、前と後の数字が出る", /守り \d+→\d+/.test(await guest.page.textContent(".upnum")), await guest.page.textContent(".upnum"));
    await shot(guest, "guest");
    await guest.page.click("[data-act=upok]", F); await guest.page.waitForFunction(() => document.querySelector(".upbag") && !document.querySelector(".upnum"), null, { timeout: 8000 }); await sleep(300);
    const one = await plus();
    ok("ゲストが選んだ守りのカードだけが、ホストの側でも強くなる", one.length === 1 && one[0].g > 0 && one[0].a === 0, JSON.stringify(one));
    ok("イベントの分の「選ぶ画面」が、続けて出る（やめる代わりに「強くしない」）", (await guest.page.$("[data-act=skip]")) !== null && (await guest.page.$("[data-act=upclose]")) === null);

    await host.page.click("[data-act=heal]", F); await host.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 8000 });
    if (!(await host.page.$(".upbag"))) await host.page.click("[data-act=watch]", F);
    await has(host, ".upbag"); await shot(host, "host-watch");
    ok("待っている人は、選んでいる所を観戦できる（押せない）", (await host.page.$("[data-act=uppick],[data-act=upok],[data-act=skip]")) === null);

    await guest.page.click(".upbag .t-atk", F); await guest.page.click("[data-act=upok]", F);
    await guest.page.waitForFunction(() => document.querySelector(".upbag") && !document.querySelector(".upnum"), null, { timeout: 8000 }); await sleep(300); const two = await plus();
    ok("2枚目は、選んだ攻撃のカードが強くなる", two.length === 2 && two.some(c => c.a > 0), JSON.stringify(two));

    // 攻撃や守りの数字が無いカード（手当て）も選べる。効果の数字が、少しだけ増える（合成1回の強さではない）
    await guest.page.click(".upbag .t-mix", F); await has(guest, ".upnum"); const plain = t => (t ?? "").replace(/\s|[\u2060\u200b]/g, "");
    const note = await guest.page.textContent(".upnum"), big = plain(await guest.page.textContent(".bigs .card .tx"));
    ok("効果だけのカードも、前と後の数字が出る", note === HEAL.up.note, note); ok("大きく出るカードの文も、強くした後の文", big.includes(plain(HEAL.up.text)), big);
    await shot(guest, "guest-effect");
    await guest.page.click("[data-act=upok]", F); await has(guest, "[data-act=potpick]"); await sleep(300); const three = await plus();
    ok("効果だけのカードも、ホストの側で強くなる（合成したカードとは別の印が付く）", three.length === 3 && three.filter(c => c.id === HEAL.id && c.up === true).length === 1 && three.filter(c => c.up).length === 1, JSON.stringify(three));
    const n0 = (await deck(host)).length;
    for (let k = 0; k < 2; k++) await guest.page.click(".upbag .t-def.mg-can, .upbag .t-def.mg-mate", F);
    await shot(guest, "guest-pot"); await guest.page.click("[data-act=potok]", F); await has(guest, "[data-act=evnext]"); await sleep(300);
    const d = await deck(host); ok("釜の合成も、ゲストが選んだ2枚だけが、ホストの側で1枚になる", d.length === n0 - 1, JSON.stringify(d.filter(c => c.n > 0)));
    await guest.page.click("[data-act=evnext]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map" && !document.querySelector(".upbag"), null, { timeout: 8000 });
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
