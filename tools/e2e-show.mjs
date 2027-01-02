// 見せ方の確かめ：召喚獣の霊（beast.ts）と、運まかせのくじ（reel.ts）を、本物のブラウザで調べる
// 使い方：npm run build && node tools/e2e-show.mjs   （CI の npm run check には含めない。画面を残すなら SHOTS=フォルダ）
import http from "node:http";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-show-"));
await build({ entryPoints: ["tools/show-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const saves = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));
const PORT = 8192, types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const EAGLE = JSON.parse(readFileSync("data/cards.json", "utf8")).cards.find(c => c.summon?.name === "大鷲").summon.a;      // 大鷲の攻撃（強さの調整で変わるので、data から読む）
const UP = [1, 2].map(k => JSON.parse(readFileSync("data/cards.json", "utf8")).cards.find(c => c.name === "聖女の奇跡").evolve.find(e => e.n === k).set.maxHpAll);      // 合成1回・2回で増える、体力の上限
const out = [], errors = [], ok = (n, c, x = "") => out.push([n, !!c, x]), browser = await chromium.launch(), F = { force: true };
async function open(name, reducedMotion = "no-preference")
{
    const page = await (await browser.newContext({ viewport: { width: 800, height: 450 }, reducedMotion })).newPage();
    page.setDefaultTimeout(15000); page.on("pageerror", e => errors.push(name + ":" + e.message));
    await page.addInitScript(s => localStorage.setItem("mazemaw-save", s), saves[name]);
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "load" });
    await page.click("[data-act=resume]", F); await page.waitForSelector(".card.hand");
    await page.waitForTimeout(700);
    return page;
}
let n = 0;
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/" + String(++n).padStart(2, "0") + "-" + name + ".png" }); };
/** いまの画面。ink＝うしろの霊の、色の付いた画素の割合（％）、atk＝手前に出ている、当たった数字、foe＝敵の体力の表示 */
const look = p => p.evaluate(() =>
{
    const c = document.querySelector(".beasts"), px = c ? c.getContext("2d").getImageData(0, 0, c.width, c.height).data : [];
    let on = 0; for (let i = 3; i < px.length; i += 16) if (px[i] > 20) on++;
    return { beasts: !!c, ink: Math.round(on / Math.max(1, px.length / 16) * 100), behind: !c || !!(c.compareDocumentPosition(document.querySelector(".hero")) & 4), strike: !!document.querySelector(".beastfx"), atk: [...document.querySelectorAll(".fx.on:not(#fx)")].map(e => e.textContent), reel: !!document.querySelector(".reel:not(.out)"), rolling: document.querySelector("#stage").classList.contains("rolling"),
        foe: [...document.querySelectorAll(".hp.foe")].map(e => e.textContent.trim()), fx: document.querySelector("#fx.on")?.textContent ?? "", hand: document.querySelectorAll(".card.hand").length, screen: document.querySelector("#stage").dataset.screen, label: document.querySelector("#stage").textContent.includes("召喚獣") };
});
/** すぐ出す設定でも、2回押す設定でも出せるように、出るまで押す */
const play = async p => { const now = (await look(p)).hand; for (let i = 0; i < 2; i++) { await p.click(".card.hand >> nth=0", F); const s = await look(p); if (s.reel || s.hand !== now) return; } };
const end = async p => { await p.click("[data-act=end]", F); if (await p.$("[data-act=endyes]")) await p.click("[data-act=endyes]", F); };
/** cond になるまで待って、そのときの画面を返す。来なければ最後の画面 */
const until = async (p, cond, ms = 5000) => { const t = Date.now(); let s; do { s = await look(p); if (cond(s)) return s; await p.waitForTimeout(30); } while (Date.now() - t < ms); return s; };

const tests = {
    async call()
    {
        const p = await open("call"); let s = await look(p);
        ok("呼ぶ前は、霊がいない", !s.beasts); await play(p); await p.waitForTimeout(900); s = await until(p, x => x.ink > 3);
        ok("大鷲を呼ぶと、主人公のうしろに霊が立つ", s.beasts && s.behind && s.ink > 3, JSON.stringify(s)); ok("名前・攻・残り番数の札も残る", s.label); await shot(p, "call");
        await end(p); s = await until(p, x => x.strike); ok("番の終わりに、とびかかる", s.strike && s.atk.join() === "－" + EAGLE, JSON.stringify(s)); ok("当たるまでは、敵の体力は減らない", s.foe[0] === "60／60", s.foe[0]);
        for (let i = 0; i < 9; i++) { await shot(p, "strike"); await p.waitForTimeout(40); }
        s = await until(p, x => x.foe[0] !== "60／60", 3000); ok("当たると、出た数だけ、敵の体力が減る", s.foe[0] === (60 - EAGLE) + "／60", s.foe[0]);
        s = await until(p, x => x.hand > 2 && !x.strike); s = await until(p, x => x.ink > 3); ok("次の番に、また現れる", s.beasts && s.ink > 3, String(s.ink)); await shot(p, "again");
    },
    async three()
    {
        const p = await open("three"); let s = await until(p, x => x.ink > 5); ok("3体でも立つ", s.beasts && s.ink > 5, String(s.ink)); await shot(p, "three");
        await end(p); s = await until(p, x => x.strike); ok("3体が順にとびかかる", s.atk.length === 3, String(s.atk)); await p.waitForTimeout(700); await shot(p, "three-strike");
        s = await until(p, x => x.hand > 2 && !x.strike); ok("3体分、敵の体力が減る", s.foe[0] === "30／60", s.foe[0]);
    },
    async mobs()
    {
        const p = await open("mobs"), was = await look(p); await shot(p, "mobs"); await end(p); let s = await until(p, x => x.strike); ok("敵が2体：2つの霊が攻撃する", s.atk.length === 2);
        const x = await p.$$eval(".fx.on:not(#fx)", l => l.map(e => parseFloat(e.style.left))); ok("1体目を倒したら、次の霊は、となりの敵へ", x[0] !== x[1], String(x)); await p.waitForTimeout(650); await shot(p, "mobs-strike");
        s = await until(p, x => x.hand > 2 && !x.strike); ok("2体とも体力が減る", s.foe.join() !== was.foe.join(), was.foe + " → " + s.foe);
        await p.waitForTimeout(400); await end(p); await until(p, x => x.strike); await p.waitForTimeout(400); await p.mouse.click(400, 20); s = await look(p); ok("画面を押すと、とばせる", !s.strike && s.hand > 2, JSON.stringify(s));
    },
    async all()
    {
        const p = await open("all"); let s = await until(p, x => x.ink > 3); ok("子蛇も、霊の絵で立つ", s.ink > 3, String(s.ink)); await shot(p, "all"); await end(p); s = await until(p, x => x.strike); ok("大鷲（全体）は敵2体に、子蛇は先頭の敵だけに当たる", s.atk.join() === "－8,－8,－5", String(s.atk));
        await p.waitForTimeout(650); await shot(p, "all-strike"); s = await until(p, x => x.hand > 2 && !x.strike); ok("2体とも、当たった分だけ体力が減る", s.foe.join() === "47／60,52／60", s.foe.join());
        ok("子蛇は、毒も付ける", await p.$eval("#stage", e => /毒\s*2/.test(e.textContent)));
    },
    async bye()
    {
        let p = await open("bye"), s = await until(p, x => x.ink > 3); await shot(p, "bye"); await end(p); s = await until(p, x => x.strike); ok("去る亡霊：とびかかったあとに、最後の全体ダメージも、敵みんなの上に出る", s.atk.join() === "－10,－13,－13", String(s.atk));
        await p.waitForTimeout(700); await shot(p, "bye-strike"); s = await until(p, x => x.hand > 2 && !x.strike); ok("去る亡霊：出た数だけ、敵の体力が減る", s.foe.join() === "37／60,47／60", s.foe.join()); ok("去った亡霊は、もういない", !s.beasts && !s.label);
        p = await open("byewin"); await end(p); s = await until(p, x => x.strike, 1500); ok("去るときのダメージで勝つときも、見せてから、ご褒美へ進む", s.strike && s.screen === "battle" && s.atk.length === 3, String(s.atk)); s = await until(p, x => x.screen === "event", 6000); ok("去るときのダメージで勝った", s.screen === "event");
    },
    async aid()
    {
        const p = await open("aid"), blue = () => p.evaluate(() => { const c = document.querySelector(".beasts"), k = c.width / 500, d = c.getContext("2d").getImageData(205 * k, 70 * k, 30 * k, 100 * k).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) n++; return n; });
        let s = await until(p, x => x.ink > 3); ok("攻撃しない獣（亀・鳥）も、いっしょに立つ", s.ink > 3, String(s.ink)); await shot(p, "aid"); await end(p); s = await until(p, x => x.strike); ok("とびかかるのは、攻撃する獣だけ", s.atk.join() === "－14", String(s.atk));
        s = await until(p, x => x.hand > 2 && !x.strike, 8000); const was = await blue(); let most = 0; for (let i = 0; i < 14; i++) { await p.waitForTimeout(130); most = Math.max(most, await blue()); if (i === 10) await shot(p, "aid-light"); }
        ok("番の始まりに、主人公へ光を送る", most > was + 500, was + " → " + most); ok("ずっといる獣は、次の番も「ずっと」と出る", await p.$eval("#stage", e => /森の主[^番]*ずっと/.test(e.textContent)));
    },
    async kill()
    {
        const p = await open("kill"); await end(p); let s = await until(p, x => x.strike, 1500); ok("霊の攻撃で勝つときも、とびかかる", s.strike && s.screen === "battle"); await p.waitForTimeout(550); await shot(p, "kill");
        s = await until(p, x => x.screen === "event", 6000); ok("そのあと、ご褒美の画面へ進む", s.screen === "event");
    },
    async win()
    {
        const p = await open("win"); await play(p); let s = await look(p); ok("手品：くじが回る。結果は、まだ出ない", s.reel && s.rolling && s.foe[0] === "60／60" && s.fx === "", JSON.stringify(s));
        for (let i = 0; i < 9; i++) { await shot(p, "win"); await p.waitForTimeout(60); }
        s = await until(p, x => x.fx !== ""); ok("回り終わると、ダメージが出る", s.fx.includes("－") && !s.rolling, s.fx); s = await until(p, x => x.foe[0] !== "60／60"); ok("敵の体力が減る", s.foe[0] !== "60／60", s.foe[0]); await p.waitForTimeout(400); await shot(p, "win-hit");
        const at = Date.now(), gone = await p.waitForFunction(() => !document.querySelector(".reel"), null, { timeout: 3000 }).then(() => true, () => false); ok("くじは消える", gone, (Date.now() - at) + "ミリ秒待った");      // 消えるまで 0.25 秒。ほかの確かめと同時に動かすと、遅れることがある
    },
    async lose()
    {
        const p = await open("lose"); await play(p); await p.waitForTimeout(950); await shot(p, "lose"); const s = await until(p, x => x.fx !== ""); ok("はずれ：回り終わると、守りが出る", s.fx.includes("守り ＋8"), s.fx); ok("はずれ：守りの数字は、自分の側に出る", await p.$eval("#fx", e => parseFloat(e.style.left) < 300)); ok("はずれ：敵の体力は減らない", s.foe[0] === "60／60");
    },
    async big()
    {
        const p = await open("big"), hp = () => p.$eval(".pl.me .stat b", e => e.textContent), was = await hp(); await play(p); let s = await look(p); ok("命懸けの一撃：くじが回る間、体力はまだ減らない", s.reel && await hp() === was); await p.waitForTimeout(950); await shot(p, "big");
        s = await until(p, x => x.fx !== ""); ok("命懸けの一撃：当たると、大きなダメージ", /－1\d\d/.test(s.fx), s.fx); ok("命懸けの一撃：体力が1になる", await hp() === "1", await hp()); await p.waitForTimeout(500); await shot(p, "big-hit");
    },
    async bigmiss()
    {
        const p = await open("bigmiss"); await play(p); let s = await look(p); ok("大当たり：くじが回る", s.reel); s = await until(p, x => x.fx !== ""); ok("「大当たり」がはずれたら、「はずれ…」と出る", s.fx === "はずれ…" && s.foe[0] === "200／200", s.fx); await p.waitForTimeout(150); await shot(p, "bigmiss");
    },
    async small()
    {
        const p = await open("small"); await play(p); const s = await until(p, x => x.foe[0] !== "60／60", 3000);      // 体力の棒は、その人の技が当たる瞬間に減る（変更前は、出したときに減ったので、1500）
        ok("小さい運まかせ（賭けの一撃）は、くじを出さず、そのまま当たる", !s.reel && s.foe[0] !== "60／60", JSON.stringify(s));
    },
    async heal()
    {
        const p = await open("heal"), hp = () => p.evaluate(() => [".hp.big:not(.foe) span", ".pl.me .stat b"].map(q => parseInt(document.querySelector(q).textContent, 10))), at = Date.now(); await play(p); const now = await hp(), sec = Date.now() - at;
        ok("回復：カードを出した瞬間は、体力の棒も、上の帯の数字も、まだ増えない", now.join() === "20,20", now + "（" + sec + "ミリ秒）"); await p.waitForFunction(() => parseInt(document.querySelector(".hp.big:not(.foe) span").textContent, 10) > 20, null, { timeout: 4000 }); const [bar, top] = await hp(), long = Date.now() - at;
        ok("回復：光が届いたら、両方いっしょに増える", bar === top && bar > 20 && long > 1500, [bar, top, long + "ミリ秒"].join()); await shot(p, "heal");
    },
    async maxup()
    {
        const p = await open("maxup"), want = (40 + UP[0]) + "／" + (40 + UP[0]), now = () => p.evaluate(() => [".hp.big:not(.foe) span", ".pl.me .stat"].map(q => document.querySelector(q).textContent.trim())); await play(p);
        await p.waitForFunction(w => document.querySelector(".hp.big:not(.foe) span")?.textContent === w, want, { timeout: 5000 }).catch(() => 0); const s = await now(); await shot(p, "maxup");
        ok("戦いの間だけ体力の上限が増えたら、足もとの棒も、上の帯も、増えた上限で出る", s.join() === [want, want].join(), s.join()); await p.click("[data-act=inv]", F); await p.waitForTimeout(300); const bag = await p.evaluate(() => document.querySelector("#stage").textContent.match(/体力 \d+／\d+/)?.[0]);
        ok("戦いの途中で開いた「持ち物」の体力も、同じ数", bag === "体力 " + want, String(bag));
    },
    async burst()
    {
        const max = 40 + UP[1], left = max - Number(saves.burstBy), p = await open("burst");
        // 体力の棒の数を、変わるたびに、画面の中で書きとめる（外から何度も見にいくと、機械が混んでいるときに、途中の数を見のがす）
        await p.evaluate(() => { const now = () => document.querySelector(".hp.big:not(.foe) span")?.textContent ?? "", seen = window.seenHp = [now()]; new MutationObserver(() => { if (now() !== seen.at(-1)) seen.push(now()); }).observe(document.querySelector("#stage"), { childList: true, subtree: true, characterData: true }); });
        await p.click(".card.hand >> nth=0", F); await p.waitForTimeout(900); await shot(p, "burst");      // 1回だけ押す（play は、出るまで押すので、2回めの押しで、勝つ所の見せ方をとばしてしまう）
        await until(p, x => x.screen !== "battle", 8000); const s = (await p.evaluate(() => window.seenHp)).filter(x => x).join(" → ");
        ok("最後の敵がはじけて勝つとき、上限が増えていても、減った分だけ減って見える", s === max + "／" + max + " → " + left + "／" + max, s);
    },
    async skip()
    {
        saves.skip = saves.win; const p = await open("skip"); await play(p); await p.waitForTimeout(300); await p.mouse.click(400, 20); await p.waitForTimeout(60); const s = await look(p); ok("画面を押すと、くじをとばせる", !s.reel && !s.rolling, JSON.stringify(s));
    },
    async esc()
    {
        saves.esc = saves.win; const p = await open("esc"); await play(p); await p.waitForTimeout(100); await p.keyboard.press("Escape"); await p.waitForTimeout(60); const s = await look(p); ok("くじの間に Esc を押すと、くじをとばすだけで、設定は開かない", !s.reel && !await p.$(".settings"));
        await p.keyboard.press("Escape"); await p.waitForTimeout(100); ok("くじのあとの Esc では、設定が開く", !!await p.$(".settings"));
    },
    async last()
    {
        const p = await open("last"); await play(p); let s = await look(p); ok("とどめの手品でも、くじが先", s.reel && s.screen === "battle"); s = await until(p, x => x.screen === "event", 8000); ok("とどめのあと、ご褒美の画面へ進む", s.screen === "event");
    },
    async drag()
    {
        saves.drag = saves.win; const p = await open("drag"), b = await (await p.$(".card.hand")).boundingBox(); await p.mouse.move(b.x + 25, b.y + 60); await p.mouse.down(); await p.mouse.move(400, 250, { steps: 6 }); await p.mouse.move(610, 150, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); await shot(p, "drag");
        let s = await look(p); ok("持ち上げて出しても、くじが回る", s.reel); s = await until(p, x => x.fx !== ""); await p.waitForTimeout(500); ok("持ち上げて出しても、最後に手から離れる", await p.$$eval(".holding", l => l.length === 0) && s.hand === 2, String(s.hand));
    },
    async calm()
    {
        saves.calm = saves.win; let p = await open("calm", "reduce"); await play(p); const s = await look(p); ok("動きを減らす：くじは出ず、すぐ結果", !s.reel && s.foe[0] !== "60／60", s.foe[0]);
        saves.calm2 = saves.three; p = await open("calm2", "reduce"); const a = await until(p, x => x.ink > 5); ok("動きを減らす：霊は、止まった姿で立つ", a.ink > 5, String(a.ink)); await shot(p, "calm"); await end(p); const t = await until(p, x => x.foe[0] !== "60／60" || x.strike); ok("動きを減らす：とびかからずに、体力が減る", !t.strike && t.foe[0] === "30／60", t.foe[0]);
    },
};
const only = process.env.ONLY?.split(","), queue = Object.entries(tests).filter(([k]) => !only || only.includes(k));
/** 2本ずつ、同時に進める（増やすと、画面の動きが遅くなって、動きの途中を見のがす） */
try { await Promise.all([0, 1].map(async () => { for (let t; (t = queue.shift());) try { await t[1](); } catch (e) { ok(t[0] + "：最後まで進む", false, e.message.split("\n")[0]); } })); }
finally { await browser.close(); web.close(); }
ok("ページのエラーが無い", !errors.length, errors.join(" / "));
for (const [name, good, more] of out) console.log((good ? "OK  " : "NG  ") + name + (good ? "" : "  " + more));
process.exit(out.every(x => x[1]) ? 0 : 1);
