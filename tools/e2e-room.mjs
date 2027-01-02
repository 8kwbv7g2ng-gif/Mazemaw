// 仲間と遊ぶ流れの確かめ：本物のブラウザ2つを、WebRTC でつなぎ、部屋→始める→同じ状態で遊ぶ→通信が切れて止まる→続きから再開、まで。
// 受付係は、この PC の中に立てた PeerJS サーバー。使い方：npm run build && node tools/e2e-room.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { PeerServer } from "peer";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const PEER_PORT = Number(process.env.PEER_PORT || 9181), WEB_PORT = Number(process.env.PORT || 8181);      // 変えると、いくつか同時に走らせられる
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
// 適当に遊ぶので、早く全滅したり、1人が先に倒れたりすると、見たい場面が来ないうちに終わることがある。そのときだけ、最初から遊び直す（3回まで）。運に左右されない項目が落ちたら、やり直さない
let wiped = false, fell = false; const TRY = Number(process.env.TRY || 1), LUCK = ["観戦できた", "押さなくても観戦に入った", "ふちが光った"];
const screen = p => p.evaluate(() => document.getElementById("stage").dataset.screen);
const bar = async p => { await p.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 }); return bar0(p); };      // 「敵のターン」を見せている間は、前のラウンドの画面なので、終わるまで待つ
const bar0 = p => p.evaluate(() => [...document.querySelectorAll(".pl")].map(e => [e.dataset.p, "体力" + e.dataset.hp, e.dataset.coin + "コイン", e.dataset.doing].join(" ")).join("|"));      // 画面の言葉ではなく、同じ値を出しているかを比べる（src/client/hud.ts の facts）

async function open(name)
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(name + ":" + e.message));
    await page.goto(url, { waitUntil: "load" });
    return { page, ctx, name };
}
async function enterMenu(u) { await u.page.click("[data-act=menu]", F); await u.page.fill("#nm", u.name); }
// 押す直前に画面が作り直されて、ボタンが消えたか。消えるのが「見える位置に動かした（done scrolling）あと」だと、「not visible」と言われる
const missed = e => /not attached|detached|Timeout|closed|done scrolling/i.test(String(e));
async function bot(u) { try { await bot0(u); } catch (e) { if (!missed(e)) throw e; } }   // 画面が切り替わる瞬間に押そうとして外れるのは、ボットの都合。無視してやり直す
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
            const c = (await p.$(".card.hand.t-atk")) || (await p.$(".card.hand"));
            if (!c) break; await c.evaluate(e => e.click()); await sleep(40);      // 引いた直後のカードは、山札から飛んでくる途中なので、場所ではなくカードそのものを押す（場所を押す・持ち上げる操作は e2e-hand.mjs で確かめる）
        }
        if ((await screen(p)) === "battle") { await p.click("[data-act=end]", F).catch(() => {}); const y = await p.$("[data-act=endyes]"); if (y) await y.click(F); }      // 出せるカードが残っていると、聞き返される
    }
    else if (s === "event" && await p.$("[data-act=potpick]"))      // 錬金の釜：光っているカードをメインに選び、その相手を選んで、合成する
    {
        const l = await p.$$(".mg-can[data-act=potpick]"); await l[Math.floor(Math.random() * l.length)].click(F);
        await p.click(".mg-mate[data-act=potpick]", F); await p.click("[data-act=potok]", F);
    }
    else if (s === "event" && await p.$("[data-act=uppick]")) { const l = await p.$$("[data-act=uppick]"); await l[Math.floor(Math.random() * l.length)].click(F); await p.click("[data-act=upok]", F); }      // 強くするカードを選ぶ画面
    else if (s === "event") { const g = await p.$("[data-act=shoppick]:not(.poor)"); if (g) await g.click(F); const b = await p.$("[data-act=buy]:not(.dim)"); if (b) await b.click(F); const up = Math.random() < 0.5 && await p.$("[data-act=up]:not([disabled])"); if (up) { await up.click(F); return; } const a = await p.$("[data-act=lootpick],[data-act=lootgo],[data-act=pick],[data-act=heal],[data-act=hit],[data-act=opt]:not([disabled]),[data-act=shopout]"); if (a) await a.click(F); }
    else if (s === "passive") { const l = await p.$$("[data-act=pas]"); if (l.length) { await l[Math.floor(Math.random() * l.length)].click(F).catch(() => {}); await p.click("[data-act=pasok]", F).catch(() => {}); } }
    else if (s === "result") await p.click("[data-act=evnext]", F);
    else if (s === "keep") { const c = await p.$("[data-act=keeppick]"); if (c) { await c.click(F).catch(() => {}); await p.click("[data-act=keepok]", F).catch(() => {}); } }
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

    // キャラ：ゲストがジャックを選ぶ。選んでいる間にホストが選んでも、ゲストの画面は切りかわらない
    await guest.page.click("[data-act=chars]", F); await guest.page.click("[data-act=char][data-id=jack]", F);
    await host.page.click("[data-act=chars]", F); await host.page.click("[data-act=char][data-id=yuno]", F); await host.page.click("[data-act=charok]", F);
    await guest.page.waitForFunction(() => document.querySelector("[data-act=char][data-id=yuno] em")?.textContent === "ホスト", null, { timeout: 15000 });
    ok("選んでいる途中に、ほかの人が選んだキャラが分かり、自分の選びかけは残る", await guest.page.evaluate(() => document.querySelector(".chr.on")?.dataset.id === "jack"));
    await guest.page.click("[data-act=char][data-id=yuno]", F);
    ok("ほかの人が選んだキャラは、押しても選べない", await guest.page.evaluate(() => document.querySelector(".chr[data-id=yuno]").disabled && document.querySelector(".chr.on").dataset.id === "jack"));
    // 選びかけていたジャックを、ホストに先に取られる → 決められない。ホストが手放すと、また選べる
    const hostPick = async id => { await host.page.click("[data-act=chars]", F); await host.page.click("[data-act=char][data-id=" + id + "]", F); await host.page.click("[data-act=charok]", F); };
    await hostPick("jack"); await guest.page.waitForFunction(() => document.querySelector("[data-act=charok]").disabled, null, { timeout: 15000 });
    if (process.env.SHOTS) await guest.page.screenshot({ path: process.env.SHOTS + "/room-chars.png" });
    // 画面に届く前に押したつもりで、ボタンの「押せない」を外して送る。ホストが断り、理由が出る
    await guest.page.evaluate(() => { const b = document.querySelector("[data-act=charok]"); b.disabled = false; b.click(); });
    await guest.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ジャックは、ほかの人が先に選んだ"), null, { timeout: 15000 });
    ok("同時に選んで先に取られたら、理由が出て、前のキャラのまま", (await guest.page.textContent(".over")).includes("★ゲスト（ノア）"));
    await hostPick("yuno"); await guest.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ホスト（ユノ）"), null, { timeout: 15000 });
    await guest.page.click("[data-act=chars]", F); await guest.page.click("[data-act=char][data-id=jack]", F);
    await guest.page.click("[data-act=charok]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => { const t = document.querySelector(".over")?.textContent ?? ""; return t.includes("ホスト（ユノ）") && t.includes("ゲスト（ジャック）"); }, null, { timeout: 15000 });
    ok("選んだキャラが、両方の部屋の画面に出る", true);
    if (process.env.SHOTS) await host.page.screenshot({ path: process.env.SHOTS + "/room-lobby.png" });

    // テストプレイを入れた人は、解放していないキャラも部屋で選べる（ホストの側にも、そのキャラが出る）。確かめたら、ジャックに戻す
    await guest.page.click("[data-act=chars]", F); await guest.page.click("[data-act=set]", F); await guest.page.click("[data-card=play]", F); await guest.page.click("[data-set=test][data-i='1']", F); await guest.page.click("[data-do=close]", F);
    await guest.page.click("[data-act=char][data-id=zakuro]", F); await guest.page.click("[data-act=charok]", F);
    for (const u of [host, guest]) await u.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト（ザクロ）"), null, { timeout: 15000 });
    ok("テストプレイを入れたゲストは、解放していないキャラを選べて、ホストの部屋にも出る", true);
    await guest.page.click("[data-act=chars]", F); await guest.page.click("[data-act=char][data-id=jack]", F); await guest.page.click("[data-act=charok]", F);
    await host.page.waitForFunction(() => document.querySelector(".over")?.textContent.includes("ゲスト（ジャック）"), null, { timeout: 15000 });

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
    const chars = await host.page.evaluate(() => { const r = JSON.parse(JSON.parse(localStorage.getItem("mazemaw-save-mp")).run); return Object.values((r.run ?? r).members).map(m => m.char).join(); });
    ok("選んだキャラで始まる", chars === "yuno,jack", chars);
    const names = async p => p.evaluate(() => [...document.querySelectorAll(".pl .who b,.pl.mate>b")].map(e => e.textContent));
    const hn = await names(host.page), gn = await names(guest.page);
    ok("両方に、2人の名前が出る（自分に★）", hn[0] === "★ホスト" && hn[1] === "ゲスト" && gn[0] === "ホスト" && gn[1] === "★ゲスト", hn.join() + " / " + gn.join());

    // 設定：ゲストは「自動で観戦」をオンにする。ホストは設定を開いたまま、ゲストが動いても画面が閉じない・作り直されないことを見る
    await guest.page.click("[data-act=set]", F); await guest.page.click("[data-card=party]", F); await guest.page.click("[data-set=watch][data-i='1']", F); await guest.page.click("[data-do=close]", F);
    await host.page.click("[data-act=set]", F); await host.page.evaluate(() => { document.querySelector(".settings").mark = 1; });
    ok("設定の「つながり」に、2人いると出る", await host.page.evaluate(() => { document.querySelector("[data-card=party]").click(); return document.querySelector("[data-row=conn]").textContent; }).then(t => t.includes("2人")));
    // ゲストが、何か起きるマスに着くまで歩く（何も無いマスでは番が終わらず、上の帯や仲間の行の中身が変わらない）
    const seenHost = await bar(host.page);
    for (let k = 0; k < 12 && (await bar(host.page)) === seenHost; k++) { await bot(guest); await sleep(200); }
    ok("設定を開いている間も、ゲームは進む", (await bar(host.page)) !== seenHost, await bar(host.page));
    ok("仲間が動いても、開いている設定の画面は、作り直されずに残る", await host.page.evaluate(() => document.querySelector(".settings")?.mark === 1));
    await host.page.keyboard.press("Escape");
    ok("Esc で、設定が閉じる", (await host.page.$(".settings")) === null);
    for (const u of [host, guest]) await u.page.evaluate(() => { window.flashes = 0; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.className === "turnflash") window.flashes++; }))).observe(document.getElementById("stage"), { childList: true }); });
    let auto = false, lost = 0;

    // 両方がしばらく遊ぶ
    let rounds = 0, watched = false, watchText = "", loots = 0, lootBad = "";
    for (let i = 0; i < 60 && (i < 30 || !watched || !auto); i++)      // 場面は運で決まるので、見たい場面が来ていなければ、少し長く遊ぶ
    {
        await bot(host); await bot(guest); await sleep(120);
        const [a, b] = [await screen(host.page), await screen(guest.page)];
        // 自動の観戦を1度見たら、ゲストの設定をオフにもどす（あとは2人とも、手で開くほうを確かめる）
        if (!auto && b === "map" && await guest.page.evaluate(() => (document.querySelector(".bar")?.textContent ?? "").includes("観戦中")))
        {
            auto = true;
            await guest.page.evaluate(() => { for (const q of ["[data-act=set]", "[data-card=party]", "[data-set=watch][data-i='0']", "[data-do=close]", "[data-act=unwatch]"]) document.querySelector(q)?.click(); });
        }
        // 自分が待っていて、相手が戦っているか選んでいるなら、観戦のボタンが必ずある
        for (const u of [host, guest]) lost += await u.page.evaluate(() => { const d = [...document.querySelectorAll(".pl")], me = d.find(e => e.classList.contains("me")), it = d.find(e => e !== me); return me?.dataset.doing === "wait" && document.getElementById("stage").dataset.screen === "map" && ["battle", "event"].includes(it.dataset.doing) && !document.querySelector("[data-act=watch],[data-act=unwatch]") ? 1 : 0; });
        if (!watched)
            for (const u of auto ? [host, guest] : [host])      // 自動で観戦に入る間のゲストは、手で開く確かめに数えない
            {
                const w = await u.page.$("[data-act=watch]");
                if (w) { await w.click(F).catch(e => { if (!missed(e)) throw e; }); await sleep(200); const t = await u.page.evaluate(() => document.querySelector(".bar")?.textContent || ""); watched = t.includes("観戦中"); watchText = t; if (watched && process.env.SHOT) await u.page.screenshot({ path: process.env.SHOT });
                if (watched) await u.page.click("[data-act=unwatch]", F).catch(() => {}); break; }
            }
        if (process.env.DBG) console.log(i, a, b, await bar(host.page));
        // ご褒美の画面が出ている間も、2人の画面の数が同じか（押すまで足さずに見せると、ここで食い違う）
        if (await host.page.$("[data-act=lootgo]") || await guest.page.$("[data-act=lootgo]"))
        {
            await sleep(400); loots++;
            let [x, y] = [await bar(host.page), await bar(guest.page)];
            for (let k = 0; k < 13 && x !== y; k++) { await sleep(200); [x, y] = [await bar(host.page), await bar(guest.page)]; }      // 機械が重いと、届くのが 0.4 秒より遅れる。本物の食い違いは、受け取るまで残るので、3秒待っても消えない
            if (x !== y) lootBad ||= x + " ≠ " + y;
        }
        if (a === "end" || b === "end") break;
        rounds++;
    }
    ok("待っている間に、ほかの人の画面を観戦できた（見るだけの表示）", watched, watchText);
    if (loots) ok("ご褒美の画面が出ている間も、2人の画面の「体力と状態」が一致する（" + loots + "回）", !lootBad, lootBad);
    else console.log("--  ご褒美の画面は、今回は出なかった（未確認）");
    ok("待っている間、相手が戦っているか選んでいれば、観戦のボタンがいつもある", lost === 0, "無かった回数 " + lost);
    ok("「自動で観戦」をオンにしたゲストは、押さなくても観戦に入った", auto);
    const flashes = [await host.page.evaluate(() => window.flashes), await guest.page.evaluate(() => window.flashes)];
    ok("待ったあと自分の番が来ると、画面のふちが光った", flashes[0] + flashes[1] > 0, flashes.join("回／") + "回");
    await sleep(600);
    const [hb, gb] = [await bar(host.page), await bar(guest.page)];
    ok("しばらく遊んだあとも、2人の画面の「体力と状態」が一致する", hb === gb, hb + " ≠ " + gb);
    fell = / down(\||$)/.test(hb);      // 1人が先に倒れると、「片方が待って、もう片方が戦う」場面は、もう来ない（敵が手ごわくなって、増えた）
    // キャラの解放の数え：ホストもゲストも、自分の番号の分を端末に覚える（ゲストがホストの分を数えない）
    const kept = await host.page.evaluate(() => { const r = JSON.parse(JSON.parse(localStorage.getItem("mazemaw-save-mp")).run); return { id: r.id, tally: [r.members[0].tally ?? {}, r.members[1].tally ?? {}] }; });
    const mine = u => u.page.evaluate(id => JSON.parse(localStorage.getItem("mazemaw-unlock") ?? "{}").seen?.find(e => e[0] === id)?.[1] ?? null, kept.id);
    const got = [await mine(host), await mine(guest)], same = (a, b) => a !== null && Object.keys({ ...a, ...b }).every(k => (a[k] ?? 0) === (b[k] ?? 0));
    ok("解放の数えは、ホストもゲストも、自分の分だけを覚える", same(got[0], kept.tally[0]) && same(got[1], kept.tally[1]), JSON.stringify({ kept: kept.tally, got }));
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    const sc = await screen(host.page);
    if (sc === "end") { wiped = true; ok("（全滅かクリアで終わったので、切断の試験は省略）", true); }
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
        ok("続きからの部屋では、キャラは選べない（前のキャラのまま）", (await host.page.$("[data-act=chars]")) === null && (await g2.page.$("[data-act=chars]")) === null);
        await host.page.click("[data-act=go]", F);
        await host.page.waitForFunction(() => ["passive", "map", "battle", "event", "result", "keep", "floorclear"].includes(document.getElementById("stage").dataset.screen), null, { timeout: 15000 });
        await g2.page.waitForFunction(() => ["passive", "map", "battle", "event", "result", "keep", "floorclear"].includes(document.getElementById("stage").dataset.screen), null, { timeout: 15000 });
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
    if (bad && (wiped || fell) && TRY < 3 && out.every(([n, c]) => c || LUCK.some(k => n.includes(k))))
    {
        console.log("--  見たい場面の前に、全滅したか1人が倒れたので、最初から遊び直す（" + (TRY + 1) + "回目）");
        const again = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", env: { ...process.env, TRY: String(TRY + 1), PORT: String(WEB_PORT + 20), PEER_PORT: String(PEER_PORT + 20) } });      // この回の受付係はまだ動いているので、番号をずらす
        process.exit(again.status ?? 1);
    }
    process.exit(bad ? 1 : 0);
}
