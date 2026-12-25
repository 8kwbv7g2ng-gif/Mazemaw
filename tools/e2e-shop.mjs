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
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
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
/** 店に並んでいる品（sid と値段） */
const goods = p => p.evaluate(() => [...document.querySelectorAll("[data-act=shoppick]")].map(e => e.dataset.sid + ":" + e.querySelector(".price").textContent.trim()).join(" "));
const waitGoods = (p, n) => p.waitForFunction(n => document.querySelectorAll("[data-act=shoppick]").length === n, n, { timeout: 8000 });
/** 商人の名前・絵・得意な品 */
const who = p => p.evaluate(() => [document.querySelector(".talk b")?.textContent, document.querySelector(".stall")?.src.replace(/.*shop_([a-z]+_\d).*/, "$1"), document.querySelector(".bargain")?.textContent.replace(/\s/g, "")].join(" "));
/** 品を押して、品書きの「買う」を押す */
async function buy(p, sid) { await p.click(`[data-act=shoppick][data-sid='${sid}']`, F); await p.click("[data-act=buy]", F); }
async function open(name, seed)
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: process.env.SHOTS ? 3 : 1 });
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
    const [t0h, t0g] = [await goods(host.page), await goods(guest.page)], count = k => (t0h.match(new RegExp("(^| )" + k + "\\d:", "g")) ?? []).length;
    ok("店の品物（カード4・武器2・防具2・アイテム3・レリック2と、得意な品の1つ）が、2人とも同じ", t0h === t0g && ["c4", "w2", "a2", "i3", "r2", "x1"].every(x => count(x[0]) === Number(x[1])), t0h);
    // 商人：名前と絵。得意な品：吹き出しの札と、赤い値札（増えた1つも赤い）
    const [wh, wg] = [await who(host.page), await who(guest.page)];
    ok("2人とも、同じ商人に会う（名前・絵・得意な品）", wh === wg && /^(荷運びのボッカ bokka|鍛冶屋のホムラ homura|骨董屋のカラン karan|糸つりのイト ito|迷宮の口のアギト agito)_1 (カード|装備|アイテム|レリック)が2割引$/.test(wh), wh + " / " + wg);
    const off = await host.page.evaluate(() => [...document.querySelectorAll(".gd:has(.price.off)")].map(e => e.dataset.sid));
    ok("得意な品だけ、赤い値札が付く", off.includes("x0") && off.length >= 3 && off.length < 14, off.join(" "));
    // ボタンが指で押せる大きさ（縦横40以上、隣と6以上。ui-rules）で、品書きの長い文も枠に収まる（文が長いと、ボタンが枠の下へ押し出される）。商人の品14個と、荷物5個を1つずつ選んで見る
    const tight = await host.page.evaluate(async () =>
    {
        const st = document.getElementById("stage"), bad = new Set(), rest = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const picks = [...st.querySelectorAll("[data-act=shoppick],[data-act=shopbag]")].map(e => e.dataset.sid ? `[data-sid="${e.dataset.sid}"]` : `[data-slot="${e.dataset.slot}"][data-i="${e.dataset.i}"][data-act=shopbag]`);
        if (picks.length !== 19) bad.add("品と荷物が" + picks.length + "個");
        for (const q of picks)
        {
            st.querySelector(q).click(); await rest();
            const k = st.getBoundingClientRect().width / 800, box = e => { const r = e.getBoundingClientRect(); return { l: r.left / k, t: r.top / k, r: r.right / k, b: r.bottom / k, n: e.getAttribute("aria-label") ?? e.textContent.trim() }; };
            const bs = [...st.querySelectorAll("[data-act=shoppick],[data-act=shopbag],[data-act=shopout],.slip .btn,.pl.mate")].map(box);
            bs.forEach((a, i) =>
            {
                if (a.r - a.l < 39.9 || a.b - a.t < 39.9) bad.add(a.n + " 大きさ" + Math.round(a.r - a.l) + "×" + Math.round(a.b - a.t));
                for (const b of bs.slice(i + 1)) if (Math.max(a.l - b.r, b.l - a.r, a.t - b.b, b.t - a.b) < 5.9) bad.add(a.n + "と" + b.n + "が近い");
            });
            // 石板の絵はボタンの外まであるので、文字そのものの場所で見る
            const text = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
            if (text(st.querySelector(".slip p")).bottom > st.querySelector(".slip .btn").getBoundingClientRect().top + 1) bad.add(q + " 説明がボタンにかかる");
            if (st.querySelector(".slip .btn").getBoundingClientRect().bottom > st.querySelector(".slip").getBoundingClientRect().bottom - 2 * k) bad.add(q + " ボタンが品書きの外へ出る");
        }
        // 傾けた絵は、枠の外にはみ出すので、押しても反応しない（隣の品を選んでしまわないように）
        for (const e of st.querySelectorAll(".gd .lay")) if (getComputedStyle(e).pointerEvents !== "none") bad.add("傾けた絵が、押すと反応する");
        return [...bad];
    });
    ok("どの品と荷物を選んでも、ボタンは指で押せる大きさで重ならず、説明が収まる", tight.length === 0, tight.slice(0, 6).join("／"));

    // ホストが、最初のカードを買う
    const coinOf = async (p, who) => Number(((await bar(p)).split("|")[who].match(/(\d+)コイン/) ?? [])[1]);
    const [h0, g0] = [await coinOf(host.page, 0), await coinOf(host.page, 1)];
    await host.page.click("[data-act=shoppick][data-sid='c0']", F); await guest.page.click("[data-act=shoppick][data-sid='c0']", F);
    ok("品を押しただけでは、買わない", (await goods(host.page)) === t0h && (await coinOf(host.page, 0)) === h0);
    await host.page.click("[data-act=buy]", F);
    await waitGoods(host.page, 13); await waitGoods(guest.page, 13);
    ok("ホストが1枚買うと、ゲストの店の品物も1枚減る（共通の在庫）", true);
    ok("売れた所は「売り切れ」になり、ゲストが選んでいても、もう買えない", await guest.page.evaluate(() => document.querySelectorAll(".gd.sold").length === 1 && !document.querySelector("[data-act=buy]")));
    const [h1, g1] = [await coinOf(host.page, 0), await coinOf(guest.page, 1)];
    ok("ホストのコインだけが減った（人ごと）", h1 < h0 && g1 === g0, `ホスト ${h0}→${h1}、ゲスト ${g0}→${g1}`);
    // 仲間のコインは、左の仲間の行を押すと出る、持ち物の画面で見る
    await guest.page.click(".pl.mate", F);
    const bag = await guest.page.evaluate(() => document.querySelector(".over")?.textContent ?? "");
    await guest.page.click("[data-act=invclose]", F);
    ok("ゲストの画面でも、ホストのコインの減りが見える（仲間の行 → 持ち物）", (await coinOf(guest.page, 0)) === h1 && bag.includes("コイン " + h1), bag.slice(0, 60));

    // ゲストが、別のカードを買う
    await buy(guest.page, "c1");
    const flew = p => p.waitForSelector(".fly", { state: "attached", timeout: 4000 }).then(() => true, () => false);
    ok("ゲストが買うと、品物の飛ぶ動きが、2人の画面に出る", (await Promise.all([flew(guest.page), flew(host.page)])).every(Boolean));
    await waitGoods(host.page, 12);
    await sleep(500);
    const g2 = await coinOf(host.page, 1);
    ok("ゲストが買うと、ゲストのコインが減り、ホストの画面にも出る", g2 < g0 && g2 === (await coinOf(guest.page, 1)), `ゲスト ${g0}→${g2}`);

    await sleep(1300);
    ok("動きが終わると、飛んだ絵は残らず、財布の数字は本当の額になる", await guest.page.evaluate(c => !document.querySelector(".fly,.ping") && document.querySelector(".purse b").textContent === String(c), await coinOf(guest.page, 1)));
    ok("ゲストの画面に、買った知らせが出る", await guest.page.evaluate(() => document.querySelector(".bar").textContent.includes("買った")));

    // 装備を押すと、品書きの絵から、くわしく見る画面（手がかりの文つき）が開き、そこからも買える
    const cheap = await host.page.evaluate(() => [...document.querySelectorAll("[data-act=shoppick]")].filter(e => /^[wa]/.test(e.dataset.sid)).map(e => [e.dataset.sid, Number(e.querySelector(".price").textContent)]).sort((a, b) => a[1] - b[1])[0]);
    for (const u of [host, guest]) { await u.page.click(`[data-act=shoppick][data-sid='${cheap[0]}']`, F); await u.page.click(".slip [data-act=look]", F); }
    ok("装備の絵を押すと、くわしく見る画面が開く", (await host.page.$$(".look .t")).length === 1);
    if (process.env.SHOTS) await host.page.screenshot({ path: process.env.SHOTS + "/shop-look.png" });
    await host.page.click(".look [data-act=buy]", F);
    await guest.page.waitForFunction(() => document.querySelector(".look [data-act=buy]")?.textContent.includes("売り切れ"), null, { timeout: 8000 });
    ok("ホストが買うと、同じ品を見ていたゲストの画面が「売り切れ」になる", true);
    await guest.page.click("[data-act=lookclose]", F);
    await waitGoods(host.page, 11); await waitGoods(guest.page, 11);
    ok("買ったあとは、くわしく見る画面が閉じ、2人の店から1つ減る", (await host.page.$$(".look")).length === 0);

    // もとの持ち主が装備を買うと、品書きに「よくなじむ」と出る（ゲストは、買えた知らせが通信で届いてから）。買う前は、だれが持ち主かを教えない
    await guest.page.click(`[data-act=shoppick][data-sid='${made.own}']`, F); await guest.page.click(".slip [data-act=look]", F);
    const told = await guest.page.evaluate(() => document.querySelector(".look")?.textContent ?? "");
    await guest.page.click(".look [data-act=buy]", F);
    const fits = await guest.page.waitForFunction(() => document.querySelector(".slip .word")?.textContent.includes("よくなじむ"), null, { timeout: 8000 }).then(() => true, () => false);
    ok("もとの持ち主が買うと「よくなじむ」と出る。買う前は、教えない", fits && !told.includes("なじむ") && told.includes("もとの持ち主が身につけると"), told.slice(0, 80));
    if (process.env.SHOTS) await guest.page.screenshot({ path: process.env.SHOTS + "/shop-own.png" });
    ok("持ち主でない人（ホスト）が買った装備では、出ない", !(await host.page.evaluate(() => document.querySelector(".slip").textContent)).includes("なじむ"));
    await guest.page.click(`[data-act=shopbag][data-slot='${made.kind}']`, F);
    ok("自分の荷物を選んでも、なじんでいると分かる", (await guest.page.evaluate(() => document.querySelector(".slip p").textContent)).includes("よくなじむ"));
    await guest.page.click("[data-act=inv]:not(.mate)", F);
    ok("持ち物でも、なじんでいると分かる", await guest.page.evaluate(() => [...document.querySelectorAll(".worn")].some(e => e.textContent.includes("よくなじむ"))));
    await guest.page.click("[data-act=invclose]", F);

    // ホストが、自分のアイテムを売る（武器と防具は、このあと「くわしく見る」で使う）
    await sleep(600); const h3 = await coinOf(host.page, 0);
    await host.page.click("[data-act=shopbag][data-slot=item]", F); await host.page.click("[data-act=sell]", F); await sleep(500);
    ok("荷物を売ると、コインが増え、ゲストの画面にも出る", (await coinOf(host.page, 0)) > h3 && (await coinOf(guest.page, 0)) === (await coinOf(host.page, 0)), `${h3}→${await coinOf(host.page, 0)}`);
    if (process.env.SHOTS) for (const u of [host, guest]) await u.page.screenshot({ path: process.env.SHOTS + "/shop-" + (u === host ? "host" : "guest") + ".png" });

    // 先に店を出たゲストが、ホストの買い物を観戦する（見るだけ）
    await guest.page.click("[data-act=shopout]", F); await guest.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 8000 });
    const w = await guest.page.waitForSelector("[data-act=watch]", { timeout: 4000 }).catch(() => null);
    ok("先に出た人は、仲間の買い物を観戦できる", w);
    if (w)
    {
        await w.click(F); await guest.page.click("[data-act=shoppick]", F);
        ok("観戦中は、同じ商人が見え、説明も見られるが、買う・売るボタンは出ない", (await who(guest.page)) === wh && await guest.page.evaluate(() => !!document.querySelector(".slip .nm") && !document.querySelector("[data-act=buy],[data-act=sell],[data-act=shopout]")));
        if (process.env.SHOTS) await guest.page.screenshot({ path: process.env.SHOTS + "/shop-watch.png" });
        await guest.page.click("[data-act=unwatch]", F);
    }

    // 店を出る
    await host.page.click("[data-act=shopout]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "map", null, { timeout: 8000 });
    ok("2人とも、店を出て地図にもどれた", true);

    // くわしく見ている間に、ホストとの通信が切れたとき
    await host.page.click("[data-act=inv]", F); await host.page.click(".worn [data-act=look]", F);
    await guest.page.click("[data-act=inv]", F); await guest.page.click(".worn [data-act=look]", F);
    ok("持ち物の武器を押しても、くわしく見る画面が開く", (await guest.page.$$(".look .t")).length === 1);
    await guest.page.keyboard.press("Escape");
    ok("Esc で、くわしく見る画面だけが閉じる（持ち物は開いたまま）", (await guest.page.$$(".look")).length === 0 && (await guest.page.$$(".worn")).length > 0);
    await guest.page.click(".worn [data-act=look]", F);
    const before = errors.length;                                           // 空のページへ移すと、ホストの側だけ「保存の場所が読めない」エラーが出る。ゲームの不具合ではないので、数えない
    await host.page.goto("about:blank");      // 閉じるだけだと、相手に伝わるまで30秒かかる
    await guest.page.waitForFunction(() => document.body.textContent.includes("止まった"), null, { timeout: 30000 });
    ok("くわしく見ている間に通信が切れても、「止まった」がいちばん上に出る", await guest.page.evaluate(() =>
    {
        const s = document.getElementById("stage").getBoundingClientRect(), top = document.elementFromPoint(s.left + s.width / 2, s.top + s.height / 2)?.closest(".over");
        return !!top && !top.classList.contains("look") && top.textContent.includes("止まった");
    }));
    const bad = errors.slice(0, before).concat(errors.slice(before).filter(e => !(e.startsWith("ホスト:") && e.includes("localStorage"))));
    ok("最後までエラーが出ていない", bad.length === 0, bad.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
