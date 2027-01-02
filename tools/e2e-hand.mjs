// 手札の確かめ：持ち上げて出す・やめる・ねらう・読むだけの操作と、引く動き・山札から勝手に出るカード（狂乱）・手札を残すカード（軽い足取り）・捨て札から戻すカード（弔いの静けさ）の見せ方を、本物のブラウザで調べる。ゲスト（ホストの返事を待つ側）でも同じ操作ができるかを見る。
// 使い方：npm run build && node tools/e2e-hand.mjs   （CI の npm run check には含めない。画面を残すなら SHOTS=フォルダ）
import http from "node:http";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { PeerServer } from "peer";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-hand-"));
for (const [from, to] of [["hand", "s"], ["meet", "m"]]) await build({ entryPoints: ["tools/" + from + "-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, to + ".mjs"), logLevel: "error" });
const made = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));

const PEER_PORT = 9186, WEB_PORT = 8186;
PeerServer({ port: PEER_PORT, host: "127.0.0.1", path: "/", allow_discovery: false });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(WEB_PORT, "127.0.0.1");
const url = `http://127.0.0.1:${WEB_PORT}/index.html?broker=127.0.0.1:${PEER_PORT}`;

const out = []; const ok = (n, c, x = "") => out.push([n, !!c, x]);
const F = { force: true }, W = 844, H = 390, K = H / 450, LEFT = (W - 800 * K) / 2;      // K・LEFT＝舞台（800×450）の値を、画面の座標にする
const at = (x, y) => [LEFT + x * K, y * K];
const browser = await chromium.launch(), errors = [];
async function open(name, touch, seed)
{
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage();
    page.setDefaultTimeout(15000); page.on("pageerror", e => errors.push(name + ":" + e.message));
    if (seed) await page.addInitScript(s => localStorage.setItem("mazemaw-save-mp", s), seed);
    await page.goto(url, { waitUntil: "load" });
    return page;
}
/** 手札と敵のようす。lift＝指で押して大きく見えているカード、held＝持ち上げているカード */
const look = p => p.evaluate(() => ({
    hand: document.querySelectorAll(".card.hand").length, lift: document.querySelector(".card.lift")?.dataset.i ?? "", held: document.querySelectorAll(".holding").length, hidden: document.querySelectorAll(".card.out").length,
    disc: Number(document.querySelector("[data-pile=disc] b")?.textContent ?? 0), bar: document.querySelector("#stage>.bar")?.textContent ?? "", big: ((document.querySelector(".card.lift") ?? document.querySelector(".card.hand:hover"))?.getBoundingClientRect().width ?? 0) / document.getElementById("stage").getBoundingClientRect().width * 800,
}));
/** 種類（t-atk・t-def）の、出せるカードを1枚選び、見えている左のほうの場所を返す */
const find = (p, kind) => p.evaluate(k => { const e = [...document.querySelectorAll(".card.hand" + k)][0]; return e ? [e.offsetLeft + 28, e.offsetTop + 90] : null; }, kind);
const foeSpot = p => p.evaluate(() => { const f = [...document.querySelectorAll(".foebtn")].at(-1); return [f.offsetLeft + f.offsetWidth / 2, 150]; });
const wait = (p, ms) => p.waitForTimeout(ms);
/** 大きくなる動きが終わるまで待つ（同時に走らせると遅くなるので、決まった時間では待たない） */
const grown = p => p.waitForFunction(() => ((document.querySelector(".card.lift") ?? document.querySelector(".card.hand:hover"))?.getBoundingClientRect().width ?? 0) / document.getElementById("stage").getBoundingClientRect().width * 800 > 134, null, { timeout: 3000 }).catch(() => {});
/** 持ち上げたカードが、手札へ戻り終わるまで待つ（これも、決まった時間では待たない。混んでいると、戻る動きが遅れて終わる） */
const landed = p => p.waitForFunction(() => !document.querySelector(".holding,.card.out"), null, { timeout: 3000 }).catch(() => {});
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/hand-" + name + ".png" }); };

/** マウス：パソコン */
async function mouse(p)
{
    const move = (x, y, steps = 5) => p.mouse.move(...at(x, y), { steps }), drag = async (from, to) => { await move(...from); await p.mouse.down(); await move(...to, 8); await wait(p, 60); };
    const s0 = await look(p), d = await find(p, ".t-def"), a = await find(p, ".t-atk");
    ok("戦いの始まりに、手札が山札から飛んでくる", await p.evaluate(() => window.dealt));
    await wait(p, 1300);
    ok("飛び終わると、全部のカードが手札に見えている", await p.evaluate(() => [...document.querySelectorAll(".card.hand")].every(e => getComputedStyle(e).opacity === "1") && !document.getAnimations().some(x => x.effect.target.matches(".card.hand"))));
    ok("ふだんのカードは、画面の高さの4分の1より低い", await p.evaluate(() => { const r = document.querySelectorAll(".card.hand")[2].getBoundingClientRect(); return r.height / document.getElementById("stage").getBoundingClientRect().height < 0.25; }));
    await move(...a); await grown(p);
    ok("乗せると大きく見え、説明の文字が 12 以上になる", (await look(p)).big > 130 && await p.evaluate(() => { const e = document.querySelector(".card.hand:hover"), t = e.querySelector(".ln"); return parseFloat(getComputedStyle(t).fontSize) * e.getBoundingClientRect().width / e.offsetWidth / (document.getElementById("stage").getBoundingClientRect().width / 800) >= 12; }));
    await shot(p, "hover");
    await drag(d, [400, 300]); const s1 = await look(p); await p.mouse.up(); await landed(p); const s2 = await look(p);
    ok("線より下で離すと、出ずに手札へ戻る", s1.held === 1 && s1.hidden === 1 && s2.held === 0 && s2.hidden === 0 && s2.hand === s0.hand, JSON.stringify([s1, s2]));
    await drag(d, [400, 180]); await p.keyboard.press("Escape"); await p.mouse.up(); await landed(p); const s3 = await look(p);
    ok("Esc で、持ち上げるのをやめられる（設定は開かない）", s3.hand === s0.hand && s3.held === 0 && (await p.$(".settings")) === null, JSON.stringify(s3));
    await drag(d, [400, 180]); await p.mouse.click(...at(400, 180), { button: "right" }); await p.mouse.up(); await landed(p); const sr = await look(p);
    ok("右クリックでも、やめられる", sr.hand === s0.hand && sr.held === 0, JSON.stringify(sr));
    await drag(d, [400, 180]); const s4 = await look(p); await shot(p, "guard"); await p.mouse.up(); await wait(p, 60);
    const s5 = await look(p), flying = await p.evaluate(() => document.querySelectorAll(".ghost.hand").length); await wait(p, 900);
    ok("線より上で離すと1枚だけ出て、捨て札へ飛んでいく", s4.bar.includes("離すと") && s5.hand === s0.hand - 1 && s5.disc === 1 && s5.held === 0 && flying === 1 && await p.evaluate(() => document.querySelectorAll(".ghost").length === 0), JSON.stringify([s4, s5, flying]));
    ok("守りのカードを出したので、守りが付いた", await p.evaluate(() => Number(document.querySelector(".hp.big em b")?.textContent ?? 0) > 0));
    const hp = () => p.evaluate(() => [...document.querySelectorAll(".hp.foe")].map(e => e.textContent).join()), h0 = await hp();
    await drag(await find(p, ".t-atk"), await foeSpot(p)); await wait(p, 120);
    ok("攻撃のカードは手札の上に残り、矢印と、ねらう敵のかぎが出る", await p.evaluate(() => document.querySelectorAll(".holding path").length === 2 && !document.querySelector(".holding .aim").hidden && document.querySelector(".holding .card").getBoundingClientRect().top > document.getElementById("stage").getBoundingClientRect().height * 0.55));
    await shot(p, "aim"); await p.mouse.up(); await wait(p, 100); const thrown = (await look(p)).hand;
    for (let i = 0; i < 20 && await hp() === h0; i++) await wait(p, 100);      // 敵の体力の棒は、武器が当たる瞬間に減る（変更前は、離したときに減った）
    ok("敵の上で離すと、その敵に当たる", (await hp()) !== h0 && thrown === s0.hand - 2, h0 + " → " + await hp());
    await wait(p, 900);
    // エネルギーを使い切ってから、もう1枚
    const e1 = await find(p, ""); await p.mouse.click(...at(...e1)); await wait(p, 900);
    const s6 = await look(p); ok("短く押しても、いままでどおり出る", s6.hand === s0.hand - 3, s6.hand + "枚");
    await drag(await find(p, ""), [400, 180]); const s7 = await look(p); await p.mouse.up(); await landed(p); const s8 = await look(p);
    ok("エネルギーが足りないと、理由が出て、手札へ戻る", s7.bar.includes("エネルギーが足りない") && s8.hand === s6.hand && s8.held === 0 && s8.hidden === 0, s7.bar);
    await p.click("[data-act=end]", F); const y = await p.$("[data-act=endyes]"); if (y) await y.click(F);
    const s9 = await p.evaluate(() => ({ foe: document.getElementById("stage").classList.contains("foeturn"), fly: document.querySelectorAll(".ghost.hand .card").length, seen: [...document.querySelectorAll(".ghost.hand .card")].every(e => getComputedStyle(e).opacity === "1" && e.getBoundingClientRect().width > 5) }));      // 濃さだけでは、重ねごと隠れていても気づけない
    ok("番が終わると、敵のターンの始まりに、残った手札が捨て札へ飛ぶ", s9.foe && s9.fly === s6.hand && s9.seen, JSON.stringify(s9) + " 残り " + s6.hand);
    await p.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 });
    const s10 = await look(p), again = await p.evaluate(() => document.querySelectorAll(".ghost.hand").length), deal = await p.evaluate(() => document.getAnimations().some(x => x.effect.target.matches(".card.hand") && x.effect.getKeyframes().length > 8));
    ok("自分のターンになると、新しい5枚を引く（前の手札が、もう1度飛ばない）", s10.hand === 5 && again === 0 && deal, s10.hand + "枚・飛んだ " + again + "・引く動き " + deal);
}

/** 指：スマホ */
async function touch(p, who)
{
    const cdp = await p.context().newCDPSession(p), send = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: at(x, y)[0], y: at(x, y)[1] }] });
    const go = async (from, to) => { await send("touchStart", ...from); for (let i = 1; i <= 8; i++) await send("touchMove", from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await wait(p, 120); };
    await wait(p, 1300);
    const s0 = await look(p), a = await find(p, ".t-atk"), x = i => p.evaluate(i => document.querySelectorAll(".card.hand")[i].offsetLeft + 28, i);
    // 敵を押して出した説明は、長いと手札の上までのびる（ここでは、わざとのばす）。閉じようとして押したとき、下のカードが出てはいけない
    await p.touchscreen.tap(...at(...await foeSpot(p))); await wait(p, 300);
    const over = await p.evaluate(() => { const t = document.querySelector(".tips.open"); if (!t) return null; t.lastElementChild.style.minHeight = "300px"; const r = t.getBoundingClientRect(), c = document.querySelectorAll(".card.hand")[2].getBoundingClientRect(); return [Math.max(r.left + 8, Math.min(r.right - 8, c.left + 20)), c.top + 40]; });
    if (over) await p.touchscreen.tap(...over); await wait(p, 500);
    ok(who + "敵の説明を押すと、閉じるだけ。下のカードは出ない", over && (await look(p)).hand === s0.hand && !(await p.$(".tips.open")), over ? (await look(p)).hand + "枚" : "説明が出ない");
    await send("touchStart", await x(1), 370); await grown(p); const s1 = await look(p); await send("touchMove", await x(3), 368); await wait(p, 60); const s2 = await look(p);
    ok(who + "指で押すと大きく見え、横へすべらせると、その下のカードに移る", s1.lift === "1" && s1.big > 130 && s2.lift === "3", s1.lift + " → " + s2.lift);
    await send("touchEnd"); await wait(p, 200); await send("touchStart", await x(2), 370); await wait(p, 450); await send("touchEnd"); await wait(p, 300);
    const s3 = await look(p); ok(who + "すべらせたり、長く押したりしただけでは、出ない", s3.hand === s0.hand && s3.lift === "", s3.hand + "枚");
    // 合成する2枚を選ぶ間も、押すと大きく読める。上へ動かしても、持ち上がらない
    await p.click("[data-act=merge]", F); await send("touchStart", await x(1), 370); await grown(p); const m1 = await look(p); await send("touchMove", await x(1), 250); await wait(p, 60); const m2 = await look(p); await send("touchEnd"); await wait(p, 200);
    ok(who + "合成を選ぶ間も、押すと大きく見える。持ち上がらない", m1.lift === "1" && m1.big > 130 && m2.held === 0, JSON.stringify([m1, m2]));
    await p.touchscreen.tap(...at(await x(1), 370)); await wait(p, 250);
    ok(who + "合成で選んだカードは、大きくならずに上がる（隣をふさがない）", await p.evaluate(() => { const e = document.querySelector(".card.hand.sel"), t = new DOMMatrix(getComputedStyle(e).transform), n = document.querySelectorAll(".card.hand")[2]; return Math.hypot(t.a, t.b) < 0.85 && t.f < -10 && Number(getComputedStyle(e).zIndex) <= Number(getComputedStyle(n).zIndex); }));
    await p.click("[data-act=merge]", F); await wait(p, 200);
    await go(a, [400, 370]); await send("touchEnd"); await go(a, [500, 290]); await send("touchEnd"); await wait(p, 300);
    ok(who + "途中で離すと、手札へ戻る", (await look(p)).hand === s0.hand && (await look(p)).held === 0);
    await go(a, await foeSpot(p)); await shot(p, "touch"); await send("touchEnd");
    await p.waitForFunction(n => document.querySelectorAll(".card.hand").length === n - 1 && !document.querySelector(".holding"), s0.hand, { timeout: 5000 }).catch(() => {});
    const s4 = await look(p); ok(who + "敵の上まで持ち上げて離すと、出る", s4.hand === s0.hand - 1 && s4.held === 0 && s4.disc === 1, JSON.stringify(s4));
    await wait(p, 700); await p.touchscreen.tap(...at(await x(0), 370)); await wait(p, 500);
    ok(who + "短く押しても、いままでどおり出る", (await look(p)).hand === s0.hand - 2, (await look(p)).hand + "枚");
}

/** その名前のカードを、短く押して出す。先にマウスを手札の外へ動かす（地図のマスを押した所に残っていると、下のカードが大きくなって、となりのカードをふさぐ） */
async function playName(p, name)
{
    await p.mouse.move(...at(400, 150)); await wait(p, 250);
    await p.mouse.click(...at(...await p.evaluate(n => { const e = [...document.querySelectorAll(".card.hand")].find(c => c.querySelector(".nm").textContent === n); return [e.offsetLeft + 28, e.offsetTop + 90]; }, name)));
}

/** 手札を残すカード（軽い足取り）：番を終えても捨て札へ飛ばず、次の番も同じ並びで残り、引いたカードが右に足される */
async function stay(p)
{
    await wait(p, 1300); await playName(p, "軽い足取り"); await wait(p, 1100);
    const names = () => p.evaluate(() => [...document.querySelectorAll(".card.hand .nm")].map(e => e.textContent)), a = await names();
    ok("手札を残すカードを出すと、2枚引き、名前の下に「手札を残す」と出る", a.length === 6 && await p.evaluate(() => document.querySelector("#stage").textContent.includes("手札を残す")), a.join());
    await p.click("[data-act=end]", F); const y = await p.$("[data-act=endyes]"); if (y) await y.click(F);
    await p.waitForSelector("#stage.foeturn"); const fly = await p.evaluate(() => document.querySelectorAll(".ghost.hand .card").length), kept = (await names()).length; await shot(p, "stay");
    await p.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 }); await wait(p, 1300);
    const b = await names(); await shot(p, "stay2");
    ok("残した手札は、番が終わっても捨て札へ飛ばず、次の番に引いた5枚の左に残る", fly === 0 && kept === 6 && b.length === 10 && a.every((n, i) => b[i] === n), "飛んだ " + fly + "・敵の番に見えていた " + kept + "・" + a.join() + " → " + b.join());
}

/** 捨て札から戻すカード（弔いの静けさ）：戻ったカードは、山札ではなく、捨て札の束から飛んでくる。どれが戻るかは、捨て札の一覧に、出す前から書いてある */
async function back(p)
{
    await wait(p, 1300); await p.click("[data-act=end]", F); const y = await p.$("[data-act=endyes]"); if (y) await y.click(F);
    await p.waitForSelector("#stage.foeturn"); await p.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 }); await wait(p, 1500);
    const names = () => p.evaluate(() => [...document.querySelectorAll(".card.hand .nm")].map(e => e.textContent)), a = await names();
    await p.click('[data-pile="disc"]', F); await p.waitForSelector(".over.piles"); const told = await p.evaluate(() => /戻るのは、(.*?)(。|$)/.exec([...document.querySelectorAll(".over.piles>div")][1].textContent)?.[1] ?? ""); await shot(p, "back-list"); await p.click("[data-act=pileclose]", F);
    // 引く動きは、はじめのこまの場所が、束のある側（捨て札は右＝プラス、山札は左＝マイナス）になる
    await p.evaluate(() => { window.from = []; const see = () => { const l = document.getAnimations().filter(x => x.effect.target?.matches?.(".card.hand") && x.effect.getKeyframes().length > 8).map(x => Math.round(parseFloat(x.effect.getKeyframes()[0].translate))); if (l.length) window.from = l; else requestAnimationFrame(see); }; see(); });
    await playName(p, "弔いの静けさ"); await p.waitForFunction(() => window.from.length > 0, null, { polling: "raf" }); await wait(p, 420); await shot(p, "back");
    const from = await p.evaluate(() => window.from); await wait(p, 900); const b = await names(), got = b.slice(a.length - 1);
    ok("捨て札から戻したカードは、捨て札の束から飛んでくる", b.length === a.length + 1 && from.length === 2 && from.every(x => x > 0), a.length + "枚 → " + b.length + "枚・はじめの場所 " + from.join("・"));
    ok("どのカードが戻るかは、捨て札の一覧に書いてあるとおり", got.length === 2 && got.every(n => told.includes(n)), told + " → " + got.join("・"));
}

/** 山札から勝手に出るカード（狂乱）：まん中に並べて見せる間も、そのうちに番を終えても、大事な文字を隠さない。数えた結果を返す */
async function frenzy(p)
{
    await wait(p, 1300);
    await playName(p, "斬撃"); await wait(p, 900);          // エネルギーを使い切るように、先に1枚。残っていると、「ターンを終える？」の聞き返しで、並んだカードが先に消える
    // 1こまずつ記録する。font＝3枚とも読めるときの説明の文字の大きさ、rest＝3枚が止まっていたこま数、over＝そのとき体力の数字に重なったこま数、band・hid＝敵のターンの帯が見えていたこま数と、その文字に重なったこま数
    await p.evaluate(() =>
    {
        const log = window.log = { font: 0, rest: 0, over: 0, band: 0, hid: 0 }, words = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const near = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, dense = e => Number(getComputedStyle(e).opacity);
        const frame = () =>
        {
            const ghosts = [...document.querySelectorAll(".ghost.hand")].filter(g => dense(g) > 0.3), at = ghosts.map(g => g.firstElementChild.getBoundingClientRect()), band = document.querySelector(".turnband.foe");
            const fonts = ghosts.map(g => { const m = new DOMMatrix(getComputedStyle(g).transform); return parseFloat(getComputedStyle(g.querySelector(".ln")).fontSize) * Math.hypot(m.a, m.b); }), least = fonts.length === 3 ? Math.min(...fonts) : 0;
            if (!band && least > 9) { log.font = Math.max(log.font, least); log.rest++; if ([...document.querySelectorAll(".hp")].some(h => at.some(r => near(r, words(h.querySelector("span") ?? h))))) log.over++; }
            if (band && dense(band) > 0.5) { log.band++; if (at.some(r => near(r, words(band.querySelector("b"))))) log.hid++; }
            requestAnimationFrame(frame);
        };
        frame();
    });
    await playName(p, "狂乱"); await p.waitForFunction(() => window.log.rest > 2, null, { polling: "raf", timeout: 4000 }).catch(() => {}); await shot(p, "frenzy");      // 重くて3こま数えられないときは、下で測り直す
    await p.click("[data-act=end]", F); await p.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 });
    return p.evaluate(() => window.log);
}
/** 狂乱を、数え終わるまで測る。ほかの確かめと同時に走らせて重いと、数えるこまが足りないので、そのときだけ測り直す（5回まで）。文字に重なったときは、測り直さない */
async function frenzies()
{
    let log = { font: 0, rest: 0, over: 0, band: 0, hid: 0 };
    for (let k = 0; k < 5 && !log.over && !log.hid && (log.rest < 3 || log.band < 3); k++)
    {
        const p = await open("狂乱", false); await solo(p, { id: "k16", a: 0, g: 0, n: 0 });
        log = await frenzy(p); await p.context().close();
    }
    const x = JSON.stringify(log);
    ok("勝手に出たカードは、3枚が並び、説明の文字が 10 以上で読める", log.font > 9.95, x);
    ok("並んだカードは、自分と敵の体力の数字を隠さない", log.rest > 2 && log.over === 0, x);
    ok("並んでいるうちに番を終えても、「敵のターン」の帯の文字を隠さない", log.band > 2 && log.hid === 0, x);
}

/** ひとり用で、最初の戦いに入る。デッキは、攻撃と、守り（half を渡せば、そのカード）が半分ずつ。相手は石割り根（a20）に決めておく：かわす敵（火食い蛾）などに当たると、「離すと当たる」が、操作が正しくても落ちる */
async function solo(p, half = null)
{
    await p.click("[data-act=new]", F); await p.click("[data-act=char][data-id=noa]", F); await p.click("[data-act=charok]", F); await p.click("[data-act=pas]", F); await p.click("[data-act=pasok]", F);
    const edited = await p.evaluate(half =>
    {
        const s = JSON.parse(localStorage.getItem("mazemaw-save")), r = s.run ?? s, [x, y] = r.floor.pos[0], m = r.members[0], one = f => m.deck.find(f);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = r.floor.map.tiles[y + b]?.[x + a]; if (t && t.type !== "wall") t.type = "fight"; }
        const atk = one(c => c.a > 0 && !c.id), def = half ?? one(c => c.g > 0 && !c.id);
        m.deck = Array.from({ length: 16 }, (_, i) => ({ ...(i % 2 ? atk : def) }));
        r.rngState = 1;      // 混ぜ方を決めておく。運にまかせると、攻撃か守りが1枚も来ない手札（それぞれ約1.3％）で、確かめが止まる
        return JSON.stringify(s);
    }, half);
    await p.evaluate(t => localStorage.setItem("mazemaw-save", t), execFileSync(process.execPath, [join(tmp, "m.mjs"), "a20"], { input: edited, encoding: "utf8" }));
    await p.reload({ waitUntil: "load" }); await p.click("[data-act=resume]", F);
    // 引く動きは1秒ほどで終わるので、画面が変わった瞬間に、動いているかを記録する（あとから見に行くと、同時に走らせて遅いとき、終わっていることがある）
    await p.evaluate(() => { window.dealt = false; new MutationObserver(() => { window.dealt ||= document.getAnimations().some(x => x.effect.target.matches(".card.hand") && x.effect.getKeyframes().length > 8); }).observe(document.getElementById("stage"), { childList: true, subtree: true }); });
    await p.click(".tile.near", F);
    await p.waitForFunction(() => document.getElementById("stage").dataset.screen === "battle");
}

async function duo()
{
    const host = await open("ホスト", false, JSON.stringify({ names: ["ホスト", "ゲスト"], run: made.save }));
    await host.click("[data-act=mpresume]", F);
    await host.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector(".over .t")?.textContent || ""));
    const code = await host.evaluate(() => document.querySelector(".over .t").textContent), guest = await open("ゲスト", true);
    await guest.click("[data-act=menu]", F); await guest.fill("#nm", "ゲスト"); await guest.fill("#cd", code); await guest.click("[data-act=join]", F);
    await host.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト"));
    await host.click("[data-act=go]", F);
    for (const p of [host, guest]) { await p.waitForFunction(() => document.getElementById("stage").dataset.screen === "map"); await p.click(`.tile[data-x='${made.fight[0]}'][data-y='${made.fight[1]}']`, F); await p.waitForFunction(() => document.getElementById("stage").dataset.screen === "battle"); }
    await touch(guest, "（ゲスト）");
}

try
{
    // 4つは別々の画面なので、同時に進める。止まったときは、どの行で待っていたかも出す
    const run = (name, f) => f().catch(e => ok(name + "が最後まで動く", false, String(e).slice(0, 300) + "（" + (/e2e-hand\.mjs:(\d+)/.exec(e.stack)?.[1] ?? "？") + " 行め）"));
    await Promise.all([
        run("マウスの確かめ", async () => { const p = await open("マウス", false); await solo(p); await mouse(p); }),
        run("指の確かめ", async () => { const p = await open("指", true); await solo(p); await touch(p, ""); }),
        run("2人の確かめ", duo),
        run("手札を残す確かめ", async () => { const p = await open("残す", false); await solo(p, { id: "k305", a: 0, g: 2, n: 0 }); await stay(p); }),
    ]);
    // 1こまずつ数える確かめは、ほかの画面と同時に動かさない（変更前は、上の4つと同時。重いと、数えるこまが足りずに、ゲームは正しくても落ちた）
    await run("狂乱の確かめ", frenzies);
    await run("捨て札から戻す確かめ", async () => { const p = await open("戻す", false); await solo(p, { id: "k317", a: 0, g: 4, n: 0 }); await back(p); });
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
finally { await browser.close(); web.close(); }
for (const [n, c, x] of out) console.log((c ? "OK  " : "NG  ") + n + (c || !x ? "" : "　→ " + x));
process.exit(out.every(o => o[1]) ? 0 : 1);
