// 設定の画面と、プレイヤーの表記を、実際のブラウザで確かめる（1つずつ変えて、本当に効くかを見る）。仲間がいるときの設定は e2e-room.mjs。
// 使い方：npm run build && node tools/e2e-settings.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const PORT = Number(process.env.PORT || 8176);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const out = []; const ok = (n, c, x = "") => out.push([n, !!c, x]);
const F = { force: true };
const browser = await chromium.launch();
try
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    // 毎回同じ種で始める（カードの配り方も同じになる）。変更前は毎回ちがう種だったので、100回に1回ほど、最初の手札に守りのカードが1枚も無く、下の「2回押す」で押すカードが見つからずに止まった
    await page.addInitScript(() => { const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = a => { real(a); if (a instanceof Uint32Array) a.fill(1); return a; }; });
    const load = async () => { await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" }); await page.waitForTimeout(300); };
    const ev = f => page.evaluate(f), screen = () => ev(() => document.getElementById("stage").dataset.screen);
    const tap = s => page.click(s, F), tip = () => ev(() => document.querySelector(".settip").textContent);
    const set = async (card, key, i) => { await tap("[data-act=set]"); await tap(`[data-card=${card}]`); await tap(`[data-set=${key}][data-i='${i}']`); await tap("[data-do=close]"); };
    /** 引いたカードが手札に着き、山札の枠のはねも終わるまで待つ（動いている間は、押したい場所にまだ無い） */
    const dealt = () => page.waitForFunction(() => !document.getAnimations().some(a => a.effect.target.matches(".card.hand,.pile")));
    const hand = () => ev(() => document.querySelectorAll(".card[data-act=card]").length);
    const block = () => ev(() => Number(document.querySelector(".hp.big em b")?.textContent ?? 0));
    const energy = () => ev(() => Number(document.querySelector(".orb b").textContent.split("／")[0]));

    // 隣のマスを全部「戦闘」にしたセーブを作って、戦いから始められるようにする。相手は、カードにも番の流れにも手を出さない敵（石割り根）に決めておく
    await load(); await tap("[data-act=new]"); await tap("[data-act=char][data-id=noa]"); await tap("[data-act=charok]"); await tap("[data-act=pas]"); await tap("[data-act=pasok]");      // 階の最初に、パッシブを選ぶ
    execFileSync("npx", ["esbuild", "tools/meet-save.ts", "--bundle", "--platform=node", "--format=esm", "--log-level=error", "--outfile=.tmp/meet-save.mjs"]);
    const meet = execFileSync(process.execPath, [".tmp/meet-save.mjs", "a20"], { input: await ev(() => localStorage.getItem("mazemaw-save")), encoding: "utf8" });
    await page.evaluate(t => localStorage.setItem("mazemaw-save", t), meet);
    const before = await ev(() => localStorage.getItem("mazemaw-save"));
    await load(); await tap("[data-act=resume]");
    ok("上の帯に、自分の名前・体力・コインが出る", await ev(() => { const t = document.querySelector(".pl.me").textContent; return t.includes("★自分") && t.includes("40／40") && document.querySelectorAll(".pl").length === 1; }));

    // 開く・閉じる・見た目
    await tap("[data-act=set]");
    ok("右上のボタンで開き、カードが5枚。はじめは「画面」", await ev(() => document.querySelectorAll(".setcard").length === 5 && document.querySelector(".setcard[aria-pressed=true]").dataset.card === "view"));
    const small = await ev(() =>
    {
        const k = document.getElementById("stage").getBoundingClientRect().width / 800, bad = [];
        for (const c of ["sound", "view", "control", "play", "party"])
        {
            document.querySelector(`[data-card=${c}]`).click();
            for (const e of document.querySelectorAll(".settings button:not(.setcard),.settings input")) { const r = e.getBoundingClientRect(); if (r.height / k < 39.9 || r.width / k < 39.9) bad.push(c + ":" + e.textContent + Math.round(r.width / k) + "x" + Math.round(r.height / k)); }
            // 石板の絵は、灯りのぶんボタンの外まであるので、測る間だけ消す（見たいのは、文字のはみ出し）
            const noArt = document.head.appendChild(document.createElement("style")); noArt.textContent = ".btn canvas{display:none}";
            for (const e of document.querySelectorAll(".setrow,.settip,.picks button")) if (e.scrollWidth > e.clientWidth + 1) bad.push(c + " はみ出し:" + e.textContent.slice(0, 20));
            noArt.remove();
        }
        return bad;
    });
    ok("押す所が40以上で、文字がはみ出さない（5枚とも）", small.length === 0, small.join(" / "));
    await tap("[data-card=view]"); await tap("[data-row=size]");
    ok("まだ効かない項目は薄く、押すと理由が出て、値は変わらない", (await tip()).includes("まだ使えない") && await ev(() => getComputedStyle(document.querySelector("[data-row=size]")).opacity === "0.4" && document.querySelector("[data-set=size]").disabled));
    await tap("[data-card=party]"); await tap("[data-set=turn][data-i='2']");
    ok("「光る＋音」は、まだ選べない", (await tip()).includes("まだ選べない") && await ev(() => document.querySelector("[data-set=turn][data-i='1']").getAttribute("aria-checked") === "true"));

    // 画面
    await tap("[data-card=view]");
    await ev(() => { const e = document.querySelector("[data-set=bright]"); e.value = "8"; e.dispatchEvent(new Event("input", { bubbles: true })); });
    ok("明るさを上げると、画面が明るくなる", await ev(() => document.getElementById("stage").style.filter === "brightness(1.27)" && document.querySelectorAll(".pips .on").length === 8));
    await tap("[data-set=shake][data-i='1']");
    ok("画面の揺れを選ぶと、その強さで1回揺れる", await ev(() => document.getElementById("stage").getAnimations().length === 1));
    await page.waitForTimeout(500); await tap("[data-set=shake][data-i='0']");
    ok("「なし」では、揺れない", await ev(() => document.getElementById("stage").getAnimations().length === 0));
    await tap("[data-set=dust][data-i='0']");
    await ev(() => document.querySelector("[data-set=full][data-i='1']").click()); await page.waitForTimeout(400);
    const full = await ev(() => [document.fullscreenEnabled, document.fullscreenElement !== null, document.querySelector("[data-set=full][data-i='1']").getAttribute("aria-checked")]);
    ok("全画面：使える端末では切りかわり、使えない端末では薄くなる", full[0] ? full[1] === (full[2] === "true") : await ev(() => document.querySelector("[data-row=full]").classList.contains("off")), full.join());
    await ev(() => document.fullscreenElement && document.exitFullscreen());
    await page.keyboard.press("Escape");
    ok("Esc で閉じる", (await page.$(".settings")) === null);

    // 開き直しても覚えている。挑戦のセーブは変わらない
    ok("設定は、挑戦のセーブとは別に覚える", (await ev(() => localStorage.getItem("mazemaw-save"))) === before && await ev(() => localStorage.getItem("mazemaw-settings") !== null));
    await load(); await tap("[data-act=resume]");
    ok("ページを開き直しても、設定が残る", await ev(() => document.getElementById("stage").style.filter === "brightness(1.27)" && document.getElementById("stage").classList.contains("still")));

    // 戦い
    await tap(".tile.near"); await page.waitForTimeout(500); await dealt();
    ok("戦いに入った。エネルギーの玉に 3", (await screen()) === "battle" && (await energy()) === 3);
    const piles = async () => [...await ev(() => ["draw", "disc"].map(k => Number(document.querySelector(`[data-pile=${k}] b`).textContent))), await hand()];
    const deck = await ev(() => Number(document.querySelector("[data-act=deck]").textContent.replace(/\D/g, ""))), p0 = await piles();
    ok("山札＋捨て札＋手札が、デッキの枚数と同じ", p0[0] + p0[1] + p0[2] === deck && p0[1] === 0, p0.join("＋") + "＝" + deck);
    const shown = () => ev(() => [...document.querySelectorAll(".piles .one")].reduce((n, e) => n + Number(e.querySelector(":scope>b")?.textContent.slice(1) ?? 1), 0));
    // 枠の下の端（押せる所を40に広げた分）を押しても開くこと
    await ev(() => { const r = document.querySelector("[data-pile=draw]").getBoundingClientRect(), k = document.getElementById("stage").getBoundingClientRect().width / 800; document.elementFromPoint(r.left + r.width / 2, r.top + 39 * k).click(); });
    ok("山札を押すと、中のカードが全部見られる", (await shown()) === p0[0], (await shown()) + "枚");
    ok("山札は、引く順番のままには並べない（種類の順）", await ev(() => { const k = [...document.querySelectorAll(".piles .card")].map(e => e.classList.contains("t-atk") ? 0 : 1); return k.every((x, i) => i === 0 || k[i - 1] <= x) && document.querySelector(".piles").textContent.includes("引く順番ではなく"); }));
    await tap(".piles [data-act=pile][data-i='1']");
    ok("捨て札に切りかえられる。空なら、そう書いてある", (await shown()) === 0 && await ev(() => document.querySelector(".piles").textContent.includes("まだ無い")));
    await page.keyboard.press("Escape");
    ok("Esc で、戦いにもどる（設定は開かない）", (await page.$(".piles")) === null && (await page.$(".settings")) === null);
    await tap("[data-act=deck]");
    ok("「デッキ」も同じ見せ方で、全部のカードが名前つきで出る", await ev(() => [...document.querySelectorAll(".bagview .one")].reduce((n, e) => n + Number(e.querySelector(":scope>b")?.textContent.slice(1) ?? 1), 0)) === deck && await ev(() => [...document.querySelectorAll(".bagview .nm")].every(e => e.textContent.length > 1)));
    await tap("[data-act=invclose]");
    ok("敵の体力も、自分と同じ形の棒で出る", await ev(() => { const [a, b] = [document.querySelector(".hp.big:not(.foe)"), document.querySelector(".hp.foe")].map(e => e.getBoundingClientRect()); return document.querySelectorAll(".hp.foe").length === 1 ? Math.abs(a.width - b.width) < 1 && Math.abs(a.top - b.top) < 1 : document.querySelectorAll(".hp.foe").length > 1; }));
    const dots = () => ev(() => document.querySelector(".dust").toDataURL().length + ":" + document.querySelector(".dust").toDataURL().slice(-400));
    await page.waitForTimeout(200); const d0 = await dots();
    for (let k = 0; k < 2; k++) { await tap("[data-act=merge]"); await page.waitForTimeout(150); }      // 画面を作り直しても（合成のオン・オフ）、チリが1コマも動かないこと
    await page.waitForTimeout(200);
    ok("背景の動きがオフの間、灯りもチリも止まっている", (await dots()) === d0 && await ev(() => getComputedStyle(document.querySelector(".backdrop .lit")).animationName === "none"));
    await set("view", "dust", 1); await page.waitForTimeout(400);
    const d1 = await dots(); await page.waitForTimeout(400);
    ok("オンに戻すと、また動く", (await dots()) !== d1);

    await set("control", "play", 1);
    const n0 = await hand(); await tap(".card.hand.t-def");
    ok("2回押す：1回めは、上がるだけで出ない", (await hand()) === n0 && (await page.$(".card.rdy")) !== null);
    await tap(".card.rdy");
    ok("2回押す：もう1回で出る。守りが、棒の左の盾に出る", (await hand()) === n0 - 1 && (await block()) > 0, "守り " + await block());

    const p1 = await piles();
    ok("使ったカードは、捨て札に数えられる", p1[1] === 1 && p1[0] === p0[0] && p1[2] === p0[2] - 1, p1.join("＋"));
    await tap("[data-pile=disc]");
    ok("使ったカードが、捨て札の中に見える", (await shown()) === 1 && await ev(() => document.querySelector(".piles .card").classList.contains("t-def")));
    await tap("[data-act=pileclose]");

    await tap("[data-act=end]");
    ok("出せるカードが残っていると、聞き返す", (await page.$("[data-act=endyes]")) !== null && (await energy()) === 2);
    await tap("[data-act=endno]");
    ok("「まだ続ける」で、番は続く", (await page.$("[data-act=endyes]")) === null && (await energy()) === 2);
    // ラウンドの区切り：「敵のターン」→「ラウンド 2　自分のターン」
    const foeTurn = () => ev(() => document.getElementById("stage").classList.contains("foeturn")), band = () => ev(() => document.querySelector(".turnband")?.textContent ?? ""), endBtn = () => ev(() => document.querySelector("[data-act=end]").textContent);
    ok("ターン終了のボタンに、ラウンドの番号が出る", (await endBtn()).includes("ラウンド 1"), await endBtn());
    await tap("[data-act=end]"); await tap("[data-act=endyes]");
    ok("ターンを終えると、「敵のターン」の帯が出る", (await foeTurn()) && (await band()) === "敵のターン" && (await endBtn()) === "敵のターン", await band());
    await tap(".bar"); ok("押してすぐ（2度押し）では、とばない", await foeTurn());
    await page.waitForTimeout(350);
    ok("敵のターンの間は、手札が消えている", await ev(() => [...document.querySelectorAll(".card[data-act=card]")].every(c => getComputedStyle(c).opacity === "0")));
    await tap(".bar");
    ok("画面を押すと、とばして「ラウンド 2　自分のターン」になる", !(await foeTurn()) && (await band()) === "ラウンド 2自分のターン" && (await endBtn()).includes("ラウンド 2"), await band());
    await dealt();
    ok("「終える」で、次の番になる", (await energy()) === 3);
    const p2 = await piles();
    ok("次の番でも、合計はデッキの枚数のまま", p2[0] + p2[1] + p2[2] === deck, p2.join("＋"));
    await set("control", "end", 0); await tap(".card.hand"); await tap(".card.rdy"); await tap("[data-act=end]");
    ok("押さなければ、敵の番を見せてから、ひとりでに次のラウンドになる", (await foeTurn()) && await page.waitForFunction(() => document.querySelector(".turnband")?.textContent === "ラウンド 3自分のターン", null, { timeout: 6000 }).then(() => true, () => false));
    ok("「なし」では、聞き返さずに終わる", (await page.$("[data-act=endyes]")) === null && (await energy()) === 3);

    const x = s => ev(`document.querySelector("${s}").getBoundingClientRect().left / innerWidth`);
    const r0 = await x("[data-act=end]"), o0 = await x(".orb");
    await set("control", "left", 1);
    ok("左きき用の並び：ボタンが左、エネルギーが右になる", r0 > 0.5 && o0 < 0.5 && (await x("[data-act=end]")) < 0.5 && (await x(".orb")) > 0.5);

    // はじめの値・中断
    await tap("[data-act=set]"); await tap("[data-card=control]"); await tap("[data-do=reset]");
    ok("はじめの値にもどす：開いているカードだけ戻る", await ev(() => { const s = JSON.parse(localStorage.getItem("mazemaw-settings")).set; return s.play === 0 && s.end === 1 && s.left === false && s.bright === 8; }));
    await tap("[data-do=quit]");
    ok("中断する：どこから再開できるかを、先に言う", await ev(() => document.querySelector(".settings .askbox").textContent.includes("手前から")));
    await page.keyboard.press("Escape");
    ok("聞かれている途中の Esc は、聞き返しだけを閉じる", (await page.$(".settings .askbox")) === null && (await page.$(".settings")) !== null);
    await tap("[data-do=quit]"); await tap("[data-do=leave]");
    ok("「タイトルへ」で、タイトルにもどる", (await screen()) === "title" && (await page.$(".settings")) === null);
    await tap("[data-act=resume]");
    ok("「つづきから」で、地図から再開できる", (await screen()) === "map");
    await page.keyboard.press("Escape");
    ok("Esc でも、設定が開く", (await page.$(".settings")) !== null);

    // 壊れた設定でも始められる
    await ev(() => localStorage.setItem("mazemaw-settings", '{"v":1,"set":{"bright":"x","shake":9')); await load();
    ok("設定が壊れていても、はじめの値で始まる", (await screen()) === "title" && await ev(() => document.getElementById("stage").style.filter === ""));
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらずに終わる", false, String(e).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
