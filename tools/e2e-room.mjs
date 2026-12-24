// 仲間と遊ぶ流れの確かめ：本物のブラウザ2つを、WebRTC でつなぎ、部屋→始める→同じ状態で遊ぶ→通信が切れて止まる→続きから再開、まで。
// 受付係は、この PC の中に立てた PeerJS サーバー。使い方：npm run build && node tools/e2e-room.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { PeerServer } from "peer";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const SHIFT = Number(process.env.SHIFT || 0), PEER_PORT = 9181 + SHIFT, WEB_PORT = 8181 + SHIFT;      // SHIFT：同時に何本も回すときに、番号をずらす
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
const bar = p => p.evaluate(() => [...document.querySelectorAll(".pl")].map(e => e.textContent.replace(/★/g, "").replace(/あなたの番/g, "").replace(/（）/g, "")).join("|"));

async function open(name)
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(name + ":" + e.message));
    await page.goto(url, { waitUntil: "load" });
    return { page, ctx, name };
}
async function enterMenu(u) { await u.page.click("[data-act=menu]", F); await u.page.fill("#nm", u.name); }
async function bot(u) { try { await bot0(u); } catch (e) { if (!/not attached|detached|Timeout|closed/i.test(String(e))) throw e; } }   // 画面が切り替わる瞬間に押そうとして外れるのは、ボットの都合。無視してやり直す
async function bot0(u)
{
    const p = u.page, s = await screen(p);
    if (s === "map") { const fog = await p.$$(".tile.near.fog"); const n = fog.length ? fog : await p.$$(".tile.near"); if (n.length) await n[Math.floor(Math.random() * n.length)].click(F); }
    else if (s === "battle")
    {
        // 攻撃カードを先に出し、エネルギー3つを使い切ってから、番を終える
        for (let k = 0; k < 3; k++)
        {
            if ((await screen(p)) !== "battle") return;
            const c = (await p.$(".card.t-atk")) || (await p.$(".card"));
            if (!c) break; await c.click(F); await sleep(40);
        }
        if ((await screen(p)) === "battle") await p.click("[data-act=end]", F).catch(() => {});
    }
    else if (s === "event") { const b = await p.$("[data-act=buy]:not([disabled])"); if (b) await b.click(F); const a = await p.$("[data-act=lootpick],[data-act=lootgo],[data-act=pick],[data-act=heal],[data-act=hit],[data-act=opt]:not([disabled]),[data-act=shopout]"); if (a) await a.click(F); }
    else if (s === "passive") { const l = await p.$$("[data-act=pas]"); if (l.length) { await l[Math.floor(Math.random() * l.length)].click(F).catch(() => {}); await p.click("[data-act=pasok]", F).catch(() => {}); } }
    else if (s === "floorclear") { await p.click("[data-act=next]", F).catch(() => {}); }
}

try
{
    const host = await open("ホスト");
    await enterMenu(host); await host.page.click("[data-act=create]", F);
    await host.page.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector(".over .t")?.textContent || ""), null, { timeout: 15000 });
    const code = await host.page.evaluate(() => document.querySelector(".over .t").textContent);
    ok("部屋ができてコードが出る", /^[A-Z2-9]{5}$/.test(code), code);

    const guest = await open("ゲスト");
    await enterMenu(guest); await guest.page.fill("#cd", code); await guest.page.click("[data-act=join]", F);
    await host.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト"), null, { timeout: 15000 });
    await guest.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("★ゲスト"), null, { timeout: 15000 });
    ok("ホストの部屋に、ゲストが出る。ゲストの画面では自分に★", true);

    await host.page.click("[data-act=go]", F);
    // 始めると、まず自分のパッシブを選ぶ。先に選んだ人から地図に出る
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "passive", null, { timeout: 15000 });
    ok("始めると、両方がパッシブを選ぶ画面になる（3つずつ）", (await host.page.$$("[data-act=pas]")).length === 3 && (await guest.page.$$("[data-act=pas]")).length === 3);
    await bot(guest);
    await guest.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 15000 });
    ok("ゲストが選んでも、ホストはまだ自分の分を選べる", (await screen(host.page)) === "passive");
    await bot(host);
    await host.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 15000 });
    await guest.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 15000 });
    ok("選び終わると、両方が地図の画面になる", true);
    const names = async p => p.evaluate(() => [...document.querySelectorAll(".pl b")].map(e => e.textContent));
    const hn = await names(host.page), gn = await names(guest.page);
    ok("両方に、2人の名前が出る（自分に★）", hn[0] === "★ホスト" && hn[1] === "ゲスト" && gn[0] === "ホスト" && gn[1] === "★ゲスト", hn.join() + " / " + gn.join());

    // 両方がしばらく遊ぶ
    let rounds = 0, watched = false, watchText = "", loots = 0, lootBad = "";
    for (let i = 0; i < 30; i++)
    {
        await bot(host); await bot(guest); await sleep(120);
        const [a, b] = [await screen(host.page), await screen(guest.page)];
        if (!watched)
            for (const u of [host, guest])
            {
                const w = await u.page.$("[data-act=watch]");
                if (w) { await w.click(F); await sleep(200); const t = await u.page.evaluate(() => document.querySelector(".bar")?.textContent || ""); watched = t.includes("観戦中"); watchText = t; if (watched && process.env.SHOT) await u.page.screenshot({ path: process.env.SHOT });
                if (watched) await u.page.click("[data-act=unwatch]", F).catch(() => {}); break; }
            }
        if (process.env.DBG) console.log(i, a, b, await bar(host.page));
        // ご褒美の画面が出ている間も、2人の画面の数が同じか（押すまで足さずに見せると、ここで食い違う）
        if (await host.page.$("[data-act=lootgo]") || await guest.page.$("[data-act=lootgo]"))
        {
            await sleep(400); loots++;
            const [x, y] = [await bar(host.page), await bar(guest.page)];
            if (x !== y) lootBad ||= x + " ≠ " + y;
        }
        if (a === "end" || b === "end") break;
        rounds++;
    }
    ok("待っている間に、ほかの人の画面を観戦できた（見るだけの表示）", watched, watchText);
    if (loots) ok("ご褒美の画面が出ている間も、2人の画面の「体力と状態」が一致する（" + loots + "回）", !lootBad, lootBad);
    else console.log("--  ご褒美の画面は、今回は出なかった（未確認）");
    await sleep(600);
    const [hb, gb] = [await bar(host.page), await bar(guest.page)];
    ok("しばらく遊んだあとも、2人の画面の「体力と状態」が一致する", hb === gb, hb + " ≠ " + gb);
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    const sc = await screen(host.page);
    if (sc === "end") { ok("（全滅かクリアで終わったので、切断の試験は省略）", true); }
    else
    {
        const hpBefore = await bar(host.page);
        const saved = await host.page.evaluate(() => localStorage.getItem("mazemaw-save-mp") !== null);
        ok("ホストは、みんなで遊ぶ保存を持っている", saved);
        // ゲストの通信が切れる
        await guest.ctx.close();
        await host.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("止まった"), null, { timeout: 70000 });
        const t = await host.page.evaluate(() => document.querySelector(".over").textContent);
        ok("ゲストが切れると、ホストの画面が「止まった」になり、理由が出る", t.includes("ゲスト") && t.includes("保存"), t);
        // 続きから
        await host.page.click("[data-act=leave]", F);
        await host.page.waitForFunction(() => document.querySelector("[data-act=mpresume]") !== null, null, { timeout: 5000 });
        await host.page.click("[data-act=mpresume]", F);
        await host.page.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector(".over .t")?.textContent || ""), null, { timeout: 15000 });
        const code2 = await host.page.evaluate(() => document.querySelector(".over .t").textContent);
        const g2 = await open("ゲスト"); await enterMenu(g2); await g2.page.fill("#cd", code2); await g2.page.click("[data-act=join]", F);
        await host.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト"), null, { timeout: 15000 });
        await host.page.click("[data-act=go]", F);
        await host.page.waitForFunction(() => ["passive", "map", "battle", "event", "floorclear"].includes(document.getElementById("stage").dataset.screen), null, { timeout: 15000 });
        await g2.page.waitForFunction(() => ["passive", "map", "battle", "event", "floorclear"].includes(document.getElementById("stage").dataset.screen), null, { timeout: 15000 });
        await sleep(500);
        const [h2, g2b] = [await bar(host.page), await bar(g2.page)];
        ok("続きから再開すると、止まる前と同じ体力・状態で始まる", h2 === hpBefore, hpBefore + " → " + h2);
        ok("再開後も、2人の画面が一致する", h2 === g2b, h2 + " ≠ " + g2b);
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
