// 通信の確かめ（ブラウザを複数開いて、本当に WebRTC でつなぐ）。
// 受付係は、この PC の中に立てた PeerJS サーバー（公開サービスは使わない）。
// 使い方：npm run build && node tools/e2e-net.mjs   （playwright が入っている環境で。CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { PeerServer } from "peer";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const PEER_PORT = 9171, WEB_PORT = 8171;
PeerServer({ port: PEER_PORT, host: "127.0.0.1", path: "/", allow_discovery: false });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const web = http.createServer((req, res) =>
{
    const p = "dist" + (req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0]);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(WEB_PORT, "127.0.0.1");

const url = `http://127.0.0.1:${WEB_PORT}/lobby.html?broker=127.0.0.1:${PEER_PORT}`;
const results = []; const ok = (name, cond, extra = "") => { results.push([name, !!cond, extra]); };
const browser = await chromium.launch();
try
{
    const open = async (name) => { const ctx = await browser.newContext(); const p = await ctx.newPage(); p.on("pageerror", e => console.log("pageerror", name, e.message)); await p.goto(url); await p.fill("#name", name); return p; };
    const host = await open("ホスト");
    await host.click("#create");
    await host.waitForFunction(() => document.getElementById("roomcode").textContent.length === 5, null, { timeout: 15000 });
    const code = await host.textContent("#roomcode");
    ok("部屋ができてコードが出る", /^[A-Z2-9]{5}$/.test(code), code);

    const guests = [];
    for (const n of ["ゲストA", "ゲストB"])
    {
        const g = await open(n); await g.fill("#code", code); await g.click("#join"); guests.push(g);
        await g.waitForFunction(() => document.getElementById("players").textContent.includes("ゲスト"), null, { timeout: 15000 });
    }
    await host.waitForFunction(() => document.getElementById("players").textContent.includes("ゲストB"), null, { timeout: 15000 });
    const hostList = await host.textContent("#players");
    ok("ホストの画面に3人が出る", hostList.includes("ゲストA") && hostList.includes("ゲストB"), hostList);
    const gaList = await guests[0].textContent("#players");
    ok("ゲストAの画面でも、自分に★が付き、3人が出る", gaList.includes("★ゲストA") && gaList.includes("ホスト") && gaList.includes("ゲストB"), gaList);

    const g3 = await open("ゲストC"); await g3.fill("#code", code); await g3.click("#join");
    await host.waitForFunction(() => document.getElementById("players").textContent.includes("ゲストC"), null, { timeout: 15000 });
    const g5 = await open("ゲストD"); await g5.fill("#code", code); await g5.click("#join");
    await g5.waitForFunction(() => document.getElementById("status").textContent.includes("満員"), null, { timeout: 15000 });
    ok("5人目は「満員」と出る", (await g5.textContent("#status")).includes("満員"));

    await host.click("#start");
    const all = [host, ...guests, g3];
    for (const p of all) await p.waitForFunction(() => !document.getElementById("out").hidden, null, { timeout: 15000 });
    const seeds = await Promise.all(all.map(p => p.getAttribute("#out", "data-seed")));
    const bosses = await Promise.all(all.map(p => p.getAttribute("#out", "data-boss")));
    ok("4人とも、同じ種を受け取った", new Set(seeds).size === 1, seeds[0]);
    ok("4人とも、同じ地図（ボスの位置が同じ）", new Set(bosses).size === 1 && !!bosses[0], bosses[0]);

    const bad = await open("ゲストE"); await bad.fill("#code", "ZZZZZ"); await bad.click("#join");
    await bad.waitForFunction(() => document.getElementById("status").textContent.includes("見つからない"), null, { timeout: 15000 });
    ok("存在しないコードは「見つからない」と出る", true);
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 200)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of results) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
