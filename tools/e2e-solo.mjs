// ひとり用の画面を、実際のブラウザで最後まで遊ばせて確かめる（地図・戦闘・イベントを通る）。
// 使い方：npm run build && node tools/e2e-solo.mjs   （playwright が入っている環境で。CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

// 遊ぶ回数と入口の番号。時間がかかるので、GAMES=1 で PORT を変えて3つ同時に走らせてもよい
const GAMES = Number(process.env.GAMES || 3), PORT = Number(process.env.PORT || 8172);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0];
    const p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const shots = process.env.SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch();
const out = []; const ok = (n, c, x = "") => out.push([n, !!c, x]);
try
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => m.type() === "error" && errors.push(m.text()));
    await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
    await page.waitForTimeout(500);
    const screen = () => page.evaluate(() => document.getElementById("stage").dataset.screen);
    const F = { force: true };
    const backdrop = () => page.evaluate(() => document.getElementById("stage").dataset.backdrop ?? "");
    ok("最初はタイトルの画面", (await screen()) === "title" && (await backdrop()) === "title");
    if (shots) await page.screenshot({ path: shots + "/0-title.png" });

    // タイトルから開く画面と、版の番号
    for (const v of ["guide", "credits"])
    {
        await page.click("[data-act=" + v + "]", F); ok("タイトルから開ける：" + v, (await screen()) === v);
        if (shots) await page.screenshot({ path: shots + "/0-" + v + ".png" });
        await page.click("[data-act=back]", F);
    }
    ok("版の番号が出ている", /版 \d+\.\d+/.test(await page.evaluate(() => document.querySelector(".ver")?.textContent ?? "")));

    // 続きがあるときの「はじめから」：聞いてから消す。みんなの続きは、ひとりで始めなおしても残る
    await page.click("[data-act=new]", F); await page.click("[data-act=pas]", F); await page.click("[data-act=pasok]", F);      // はじめに、パッシブを1つ選ぶ
    const saved = k => page.evaluate(k => localStorage.getItem(k), k);
    const solo = await saved("mazemaw-save");
    await page.evaluate(() => localStorage.setItem("mazemaw-save-mp", JSON.stringify({ names: ["A", "B"], run: localStorage.getItem("mazemaw-save") })));
    await page.click("[data-act=set]", F); await page.click("[data-do=quit]", F);
    // 設定の画面のボタンにも石板が付き、後ろのゲームの画面からも無くなっていない
    const sets = await page.evaluate(() => [...document.querySelectorAll(".btn")].filter(b => b.querySelectorAll("canvas.up").length !== 1 || b.querySelectorAll("canvas.down").length !== 1).map(b => b.textContent));
    ok("設定を開いても、前と後ろの全部のボタンに石板が付いている", sets.length === 0, sets.join(","));
    await page.click("[data-do=leave]", F); ok("地図から、設定の「中断する」でタイトルへ戻れる（続きは残る）", (await screen()) === "title" && (await saved("mazemaw-save")) === solo);
    await page.click("[data-act=new]", F); ok("はじめから：消す前に確認が出る", (await page.$("[data-act=newyes]")) !== null && (await saved("mazemaw-save")) === solo);
    await page.click("[data-act=askno]", F); ok("やめると、続きが残る", (await screen()) === "title" && (await saved("mazemaw-save")) === solo);
    // 画面を作り直したあとも、石板の絵（ふだん・押したとき）が、どのボタンにも1組ずつ付いている
    const slabs = await page.evaluate(() => [...document.querySelectorAll(".stone")].map(b => b.querySelectorAll("canvas.up").length + "-" + b.querySelectorAll("canvas.down").length));
    ok("タイトルのボタンに石板の絵が付いている", slabs.length >= 3 && slabs.every(x => x === "1-1"), slabs.join(","));
    await page.click("[data-act=menu]", F); await page.click("[data-act=create]", F); ok("部屋を作る：みんなの続きが消える前に確認が出る", (await page.$("[data-act=createyes]")) !== null);
    await page.click("[data-act=askno]", F); await page.click("[data-act=back]", F);
    await page.click("[data-act=new]", F); await page.click("[data-act=newyes]", F);
    ok("消して始めると、新しい迷宮になる（タイトルの背景は消える）", (await screen()) === "passive" && (await backdrop()) === "" && (await saved("mazemaw-save")) !== solo);
    ok("ひとりで始めなおしても、みんなの続きは残る", (await saved("mazemaw-save-mp")) !== null);
    ok("ここまでエラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);

    // みんなで遊ぶ保存の目印。ひとりで何回遊んでも（はじめから・全滅・もう一度）、消えてはいけない
    await page.evaluate(() => localStorage.setItem("mazemaw-save-mp", "keep"));
    const seen = new Set(); const endings = []; let picked = 0, used = 0;
    // ボタンは全部「石板」：通ったどの画面でも、石の絵（ふだん・押したとき）が1組ずつ付いているか
    const bare = new Set(), noStone = async s => { for (const x of await page.evaluate(() => [...document.querySelectorAll(".btn")].filter(b => b.querySelectorAll("canvas.up").length !== 1 || b.querySelectorAll("canvas.down").length !== 1).map(b => b.dataset.act))) bare.add(s + ":" + x); };
    let shot = { passive: 0, map: 0, battle: 0, event: 0, floorclear: 0, end: 0 };
    for (let game = 0; game < 6 && endings.length < GAMES; game++)
    {
        await page.click("[data-act=new],[data-act=again]", F);
        let steps = 0, last = "";
        while (steps++ < 600)
        {
            const s = await screen(); seen.add(s); await noStone(s);
            if (s === "end") { endings.push(await page.evaluate(() => document.querySelector(".over .t").textContent)); break; }
            if (shots && shot[s] === 0 && s !== "title") { await page.screenshot({ path: shots + "/1-" + s + ".png" }); shot[s]++; }
            if (s === "map") { const fog = await page.$$(".tile.near.fog"); const n = fog.length ? fog : await page.$$(".tile.near"); await n[Math.floor(Math.random() * n.length)].click(F); }   // 人と同じく、まだ見ていない所を先に選ぶ
            else if (s === "passive")
            {
                // 階の最初：3つのどれかを押して、「これにする」で決める
                const p3 = await page.$$("[data-act=pas]");
                if (p3.length !== 3) throw new Error("パッシブの選択肢が3つでない：" + p3.length);
                await p3[Math.floor(Math.random() * 3)].click(F); await page.click("[data-act=pasok]", F); picked++;
            }
            else if (s === "battle")
            {
                const sk = await page.$("[data-act=skill].go"); if (sk && Math.random() < 0.5) { await sk.click(F); used++; }      // ボタンで使うパッシブ
                // 敵の次の行動の守りを足し、残りを攻撃に使う。2枚の攻撃があれば1回合成する
                const cards = await page.$$(".card");
                if (cards.length >= 2 && await page.$("[data-act=merge]:not(.dim)") && Math.random() < 0.3)      // エネルギーが無いと合成に入れず、1枚目がそのまま出て、2枚目が無くなることがある
                {
                    await page.click("[data-act=merge]", F);
                    const c2 = await page.$$(".card"); await c2[0].click(F); const c3 = await page.$$(".card"); await c3[1].click(F);
                }
                for (let k = 0; k < 4; k++)
                {
                    const c4 = await page.$$(".card");
                    if (!c4.length || (await screen()) !== "battle") break;
                    await c4[0].click(F);
                }
                if ((await screen()) === "battle") { await page.click("[data-act=end]", F); const y = await page.$("[data-act=endyes]"); if (y) await y.click(F); }      // 出せるカードが残っていると、聞き返される
            }
            else if (s === "event") { const g = await page.$("[data-act=shoppick]:not(.poor)"); if (g) await g.click(F); const b = await page.$("[data-act=buy]:not(.dim)"); if (b) await b.click(F); const a = await page.$("[data-act=lootpick],[data-act=lootgo],[data-act=pick],[data-act=heal],[data-act=hit],[data-act=opt]:not([disabled]),[data-act=shopout]"); if (a) await a.click(F); else await page.click("[data-act]:not([data-act=inv]):not(.top)", F); }
            else if (s === "floorclear") await page.click("[data-act=next]", F);
            if (shots && s === "map" && steps === 40 && shot.map < 2) { await page.screenshot({ path: shots + "/1-map-later.png" }); shot.map++; }
            last = s;
        }
        if (steps >= 600) ok("1回の遊びが600手以内に終わる", false, "game " + game + " last=" + last);
    }
    ok("地図・戦闘・イベントの画面を通った", ["map", "battle", "event"].every(x => seen.has(x)), [...seen].join(","));
    ok("どの画面のボタンにも石板の絵が付いている", bare.size === 0, bare.size ? [...bare].join(",") : [...seen].join(","));
    ok("最後まで遊べた（全滅かクリア）", endings.length >= 1, endings.join(" / "));
    ok("階の最初に、パッシブを選んだ", picked >= endings.length && picked > 0, "選んだ数 " + picked + "・ボタンで使った数 " + used);
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    ok("ひとりで遊んでも、みんなで遊ぶ保存は消えない", (await page.evaluate(() => localStorage.getItem("mazemaw-save-mp"))) === "keep");
    // 保存と続き
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);
    await page.click("[data-act=new]", F);
    ok("新しく始めると、まずパッシブを選ぶ画面になる", (await screen()) === "passive");
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await page.click("[data-act=resume]", F);
    ok("選ぶ前にページを開き直しても、選ぶ画面から続けられる", (await screen()) === "passive");
    await page.click("[data-act=pas]", F); await page.click("[data-act=pasok]", F);
    for (let i = 0; i < 3; i++) { const n = await page.$$(".tile.near"); if (!n.length) break; await n[0].click(F); if ((await screen()) !== "map") break; }
    if ((await screen()) === "map")
    {
        await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);
        ok("遊びの途中でページを開き直すと「つづきから」が出る", (await page.$("[data-act=resume]")) !== null);
        if (await page.$("[data-act=resume]")) { await page.click("[data-act=resume]", F); ok("つづきから、地図の画面に戻る", (await screen()) === "map"); }
    }
}
catch (e) { ok("途中で止まらずに終わる", false, String(e.stack).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
