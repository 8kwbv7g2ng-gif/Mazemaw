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
    /** 引いた直後のカードは、山札から飛んでくる途中なので、場所ではなくカードそのものを押す（場所を押す・持ち上げる操作は e2e-hand.mjs で確かめる） */
    const press = card => card.evaluate(e => e.click());
    const backdrop = () => page.evaluate(() => document.getElementById("stage").dataset.backdrop ?? "");
    ok("最初はタイトルの画面", (await screen()) === "title" && (await backdrop()) === "title");
    if (shots) await page.screenshot({ path: shots + "/0-title.png" });

    // タイトルから開く画面と、版の番号
    for (const v of ["guide", "credits"])
    {
        await page.click("[data-act=" + v + "]", F); ok("タイトルから開ける：" + v, (await screen()) === v);
        if (shots) await page.screenshot({ path: shots + "/0-" + v + ".png" });
        // あそびかたの見本のカード：見出しの大きい字の決まりが、カードの文にかかると、カードから文があふれる
        if (v === "guide") ok("あそびかたのカードの文が、カードの中に収まっている", await page.evaluate(() => { const cards = [...document.querySelectorAll(".card.play")]; return cards.length > 0 && cards.every(c => { const o = c.getBoundingClientRect(); return [...c.querySelectorAll(".tx>div")].every(d => { const r = d.getBoundingClientRect(); return r.height < o.height / 3 && r.top >= o.top && r.bottom <= o.bottom; }); }); }));
        await page.click("[data-act=back]", F);
    }
    ok("版の番号が出ている", /版 \d+\.\d+/.test(await page.evaluate(() => document.querySelector(".ver")?.textContent ?? "")));

    // 続きがあるときの「はじめから」：聞いてから消す。みんなの続きは、ひとりで始めなおしても残る
    // 「ひとりで遊ぶ」→（前の続きがあれば「消して、はじめから」）→ キャラを選ぶ画面
    const toChars = async () => { await page.click("[data-act=new]", F); const y = await page.$("[data-act=newyes]"); if (y) await y.click(F); };
    await toChars(); await page.click("[data-act=charok]", F); await page.click("[data-act=pas]", F); await page.click("[data-act=pasok]", F);      // はじめに、パッシブを1つ選ぶ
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
    ok("「消して、はじめから」のあと、キャラを決めるまでは、続きが残っている", (await screen()) === "chars" && (await saved("mazemaw-save")) === solo);
    await page.click("[data-act=charok]", F);
    ok("消して始めると、新しい迷宮になる（背景は、タイトルから1階の絵に変わる）", (await screen()) === "passive" && (await backdrop()) === "1" && (await saved("mazemaw-save")) !== solo);
    ok("ひとりで始めなおしても、みんなの続きは残る", (await saved("mazemaw-save-mp")) !== null);
    ok("ここまでエラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);

    // みんなで遊ぶ保存の目印。ひとりで何回遊んでも（はじめから・全滅・もう一度）、消えてはいけない
    await page.evaluate(() => localStorage.setItem("mazemaw-save-mp", "keep"));
    const seen = new Set(); const endings = []; let picked = 0, used = 0, pots = 0;
    // ボタンは全部「石板」：通ったどの画面でも、石の絵（ふだん・押したとき）が1組ずつ付いているか
    const bare = new Set(), noStone = async s => { for (const x of await page.evaluate(() => [...document.querySelectorAll(".btn")].filter(b => b.querySelectorAll("canvas.up").length !== 1 || b.querySelectorAll("canvas.down").length !== 1).map(b => b.dataset.act))) bare.add(s + ":" + x); };
    // 「敵のターン」の間は、次のラウンドの画面になるまで待つ。5回に1回は最後まで見て、ほかは画面を押してとばす（押してすぐの0.3秒は、とばさない決まり）
    const foeTurn = async () => { if (Math.random() < 0.8) { await page.waitForTimeout(320); if (await page.$("#stage.foeturn")) await page.click("#stage .bar", F); } await page.waitForSelector("#stage:not(.foeturn)", { timeout: 6000 }); };
    // 地図で押すマス：人と同じく、まだ踏んでいない所を先に選ぶ。変更前は「？」のマスを先に選んでいた。休憩所は、はじめから見えていて「？」ではないので、その先にしか道が無い階で何百手もうろうろし、600手に届くことがあった（10階に1つは550手以上。いまは3000階で最長169手）
    const nextTile = async () =>
    {
        const near = await page.$$(".tile.near"), fresh = await page.evaluate(() => { const { tiles } = JSON.parse(localStorage.getItem("mazemaw-save")).floor.map; return [...document.querySelectorAll(".tile.near")].map(t => !tiles[t.dataset.y][t.dataset.x].trod?.includes(0)); });
        const first = near.filter((_, i) => fresh[i]), n = first.length ? first : near;
        return n[Math.floor(Math.random() * n.length)];
    };
    let shot = { passive: 0, map: 0, battle: 0, event: 0, result: 0, floorclear: 0, end: 0 };
    const must = ["map", "battle", "event"], met = () => must.every(x => seen.has(x));
    for (let game = 0; game < 6 && (endings.length < GAMES || !met()); game++)      // イベントに出会わないうちに倒れて終わったら、出会うまで、もう1回遊ぶ（GAMES=1 で分けて走らせると、たまにある）
    {
        await page.click("[data-act=new],[data-act=again]", F);
        const chars = await page.$$(".chr"); await chars[game % chars.length].click(F); await page.click("[data-act=charok]", F);      // キャラを順に変えて遊ぶ
        let steps = 0, last = "";
        while (steps++ < 600)
        {
            const s = await screen(); seen.add(s); await noStone(s);
            if (s === "end") { endings.push(await page.evaluate(() => document.querySelector(".over .t").textContent)); break; }
            if (shots && shot[s] === 0 && s !== "title") { await page.screenshot({ path: shots + "/1-" + s + ".png" }); shot[s]++; }
            if (s === "map") await (await nextTile()).click(F);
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
                const cards = await page.$$(".card.hand");
                if (cards.length >= 2 && await page.$("[data-act=merge]:not(.dim)") && Math.random() < 0.3)      // エネルギーが無いと合成に入れず、1枚目がそのまま出て、2枚目が無くなることがある
                {
                    await page.click("[data-act=merge]", F);
                    // 合わせられる組み合わせが手札に無いと、合成に入らない。そのまま押すと、1枚目が出て、2枚目が無くなることがある
                    if (await page.$("[data-act=merge].on")) { const c2 = await page.$$(".card.hand"); await press(c2[0]); const c3 = await page.$$(".card.hand"); await press(c3[1]); const go = await page.$("[data-act=mergeok]"); if (go) await go.click(F); else if (await page.$("[data-act=merge].on")) await page.click("[data-act=merge]", F); }      // 合わない2枚なら、合成をやめる
                }
                for (let k = 0; k < 4; k++)
                {
                    const c4 = await page.$$(".card.hand");
                    if (!c4.length || (await screen()) !== "battle") break;
                    await press(c4[0]);
                }
                if ((await screen()) === "battle") { await page.click("[data-act=end]", F); const y = await page.$("[data-act=endyes]"); if (y) await y.click(F); await foeTurn(); }      // 出せるカードが残っていると、聞き返される
            }
            else if (s === "event" && await page.$("[data-act=potpick]"))      // 錬金の釜：光っているカードをメインに選び、その相手を選んで、合成する
            {
                const l = await page.$$(".mg-can[data-act=potpick]"); await l[Math.floor(Math.random() * l.length)].click(F);
                await page.click(".mg-mate[data-act=potpick]", F); await page.click("[data-act=potok]", F); pots++;
            }
            else if (s === "event" && await page.$("[data-act=uppick]")) { const l = await page.$$("[data-act=uppick]"); await l[Math.floor(Math.random() * l.length)].click(F); await page.click("[data-act=upok]", F); }      // 強くするカードを選ぶ画面
            else if (s === "event") { const g = await page.$("[data-act=shoppick]:not(.poor)"); if (g) await g.click(F); const b = await page.$("[data-act=buy]:not(.dim)"); if (b) await b.click(F); const up = Math.random() < 0.5 && await page.$("[data-act=up]:not([disabled])"); if (up) { await up.click(F); continue; } const a = await page.$("[data-act=lootpick],[data-act=lootgo],[data-act=pick],[data-act=heal],[data-act=hit],[data-act=opt]:not([disabled]),[data-act=shopout]"); if (a) await a.click(F); else await page.click("[data-act]:not([data-act=inv]):not(.top)", F); }
            else if (s === "result") await page.click("[data-act=evnext]", F);
            else if (s === "keep") { const c = await page.$("[data-act=keeppick]"); if (c && Math.random() < 0.7) { await c.click(F); await page.click("[data-act=keepok]", F); } else await page.click("[data-act=keepno]", F); }      // ボスに勝ったあと、合成したカードを1枚残す
            else if (s === "floorclear") await page.click("[data-act=next]", F);
            if (shots && s === "map" && steps === 40 && shot.map < 2) { await page.screenshot({ path: shots + "/1-map-later.png" }); shot.map++; }
            last = s;
        }
        if (steps >= 600) ok("1回の遊びが600手以内に終わる", false, "game " + game + " last=" + last);
        if (game === 0 || pots) console.log("錬金の釜で合成した回数（ここまで）：" + pots);      // 運で出会わないこともあるので、数だけ出す
    }
    ok("地図・戦闘・イベントの画面を通った", met(), [...seen].join(","));
    ok("どの画面のボタンにも石板の絵が付いている", bare.size === 0, bare.size ? [...bare].join(",") : [...seen].join(","));
    ok("最後まで遊べた（全滅かクリア）", endings.length >= 1, endings.join(" / "));
    ok("階の最初に、パッシブを選んだ", picked >= endings.length && picked > 0, "選んだ数 " + picked + "・ボタンで使った数 " + used);
    const counted = await page.evaluate(() => JSON.parse(localStorage.getItem("mazemaw-unlock") ?? "{}").progress ?? {});
    ok("遊んだ分が、この端末の解放の記録に数えられる（キリで倒した敵は、ザクロの条件）", counted.zakuro > 0, JSON.stringify(counted));
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
    ok("ひとりで遊んでも、みんなで遊ぶ保存は消えない", (await page.evaluate(() => localStorage.getItem("mazemaw-save-mp"))) === "keep");
    // 保存と続き
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);
    await page.click("[data-act=new]", F);
    ok("「ひとりで遊ぶ」を押すと、キャラを選ぶ画面になる（5人）", (await screen()) === "chars" && (await page.$$(".chr")).length === 5);
    await page.click(".chrlock[data-id=zakuro]", F); if (shots) await page.screenshot({ path: shots + "/2-chars-locked.png" });
    ok("ほかの15人は黒い影の札で並び、押しても名前・得意なこと・物語・カードは出ず、パッシブも開けない", await page.evaluate(() =>
    {
        const q = s => document.querySelector(s), b = q("[data-act=charok]"), all = document.getElementById("stage").textContent;
        return document.querySelectorAll(".chrlock").length === 15 && [...document.querySelectorAll(".chrlock b")].every(e => e.textContent === "？？？") &&
            q(".chrabout .name").textContent === "？？？" && !all.includes("ザクロ") && !all.includes("出血") &&
            q(".chrstory").textContent === "物語？？？" && document.querySelectorAll(".chrcards .chrhidden").length === 2 && !q(".chrcards .card") &&
            q("[data-act=chrpas]").disabled && b.disabled && b.textContent.includes("まだ使えない");
    }));
    await page.evaluate(() => { const b = document.querySelector("[data-act=charok]"); b.disabled = false; b.click(); });
    ok("「押せない」を外して押しても、始まらない", (await screen()) === "chars");
    ok("札とボタンが、舞台からはみ出さず、重ならない", await page.evaluate(() =>
    {
        const s = document.getElementById("stage").getBoundingClientRect(), r = [...document.querySelectorAll(".chr,.chrlock,.chrrole,.chrabout,.chrtitle,[data-act=chrpas],[data-act=set],[data-act=charback],[data-act=charok]")].map(e => e.getBoundingClientRect());
        return r.every((a, i) => a.top >= s.top && a.bottom <= s.bottom && r.every((b, k) => k <= i || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
    }));
    // 影のキャラには、解放の条件と今の数が出る。条件の中の、まだ使えないキャラの名前は「？？？」。遊んで数えた分は消してから見る
    await page.evaluate(() => localStorage.removeItem("mazemaw-unlock"));
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars(); await page.click(".chrlock[data-id=zakuro]", F);
    const goals = await page.evaluate(() =>
    {
        const q = s => document.querySelector(s), goal = () => q(".chrgoal")?.textContent ?? "", zakuro = goal();
        q(".chrlock[data-id=zanku]").click();
        return [zakuro, goal()];
    });
    ok("影のキャラに、解放の条件と今の数が出る", goals[0] === "解放の条件キリを使って、敵を合計50体倒す今：0／50" && goals[1] === "解放の条件？？？を使って、3階に着く今：まだ", goals.join(" / "));
    ok("影の15人とも、条件の欄が決定ボタンにかからない", await page.evaluate(() => [...document.querySelectorAll(".chrlock")].map(e => e.dataset.id).every(id =>
    {
        document.querySelector(".chrlock[data-id=" + id + "]").click();
        const r = s => document.querySelector(s).getBoundingClientRect();
        return document.querySelector(".chrgoal") !== null && r(".chrabout").bottom <= r("[data-act=charok]").top;
    })));
    await page.evaluate(() => localStorage.setItem("mazemaw-unlock", JSON.stringify({ v: 1, progress: { zakuro: 12 }, done: ["kanna"], seen: [] })));
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars();
    await page.click(".chrlock[data-id=zakuro]", F); if (shots) await page.screenshot({ path: shots + "/2-chars-progress.png" });
    const progress = await page.evaluate(() => document.querySelector(".chrgoal")?.textContent ?? "");
    await page.click(".chr[data-id=kanna]", F);
    ok("数えた分が出て（12／50）、解放したキャラは名前と中身が出て選べる", progress.endsWith("今：12／50") && await page.evaluate(() =>
    {
        const q = s => document.querySelector(s), b = q("[data-act=charok]"), name = q(".chrabout .name").textContent, story = q(".chrstory").textContent;
        q(".chrlock[data-id=zanku]").click();
        return name === "カンナ" && !story.includes("？？？") && !b.disabled && b.textContent.includes("カンナで始める") && q(".chrgoal").textContent.includes("カンナを使って");
    }), progress);
    await page.evaluate(() => localStorage.removeItem("mazemaw-unlock"));
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars(); await page.click(".chrlock[data-id=zakuro]", F);
    // テストプレイ（設定に覚える）を入れると、全員の名前と中身が出る。説明や物語の長さはキャラで違うので、重なりは、この状態で20人とも見る
    const setTest = async on => { await page.evaluate(on => { const s = JSON.parse(localStorage.getItem("mazemaw-settings") ?? "{}"); localStorage.setItem("mazemaw-settings", JSON.stringify({ ...s, set: { ...s.set, test: on } })); }, on); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars(); };
    await setTest(true); if (shots) await page.screenshot({ path: shots + "/2-chars-test.png" });
    ok("テストプレイを入れると、20人とも名前が出て選べる", await page.evaluate(() => document.querySelectorAll(".chr").length === 20 && !document.querySelector(".chrlock") && !document.getElementById("stage").textContent.includes("？？？") && document.querySelector(".chrtest") !== null));
    // 説明の長さはキャラで違うので、20人とも、決定ボタンにかからないことを見る
    ok("20人とも、右の説明が、決定ボタンや「もどる」に重ならない", await page.evaluate(() => [...document.querySelectorAll(".chrt")].map(e => e.dataset.id).every(id =>
    {
        document.querySelector(".chrt[data-id=" + id + "]").click();
        const r = s => document.querySelector(s).getBoundingClientRect(), a = r(".chrabout");
        return a.bottom <= r("[data-act=charok]").top && a.top >= r("[data-act=charback]").bottom;
    })));
    ok("20人とも、左に物語とカード2枚が、重ならずに収まる", await page.evaluate(() => [...document.querySelectorAll(".chrt")].map(e => e.dataset.id).every(id =>
    {
        document.querySelector(".chrt[data-id=" + id + "]").click();
        const r = s => document.querySelector(s).getBoundingClientRect(), cards = [...document.querySelectorAll(".chrcards .card")].map(e => e.getBoundingClientRect());
        return cards.length === 2 && r(".chrtitle").bottom <= r(".chrstory").top && r(".chrstory").bottom <= r(".chrcardname").top && cards.every(c => c.bottom <= r(".chrrole").top);
    })));
    ok("20人とも、「パッシブ」で9つの力が見られ、文が札からはみ出さない", await page.evaluate(() => [...document.querySelectorAll(".chrt")].map(e => e.dataset.id).every(id =>
    {
        document.querySelector(".chrt[data-id=" + id + "]").click(); document.querySelector("[data-act=chrpas]").click();
        const p = [...document.querySelectorAll(".chrpas")], fine = p.length === 9 && p.every(e => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth);
        document.querySelector("[data-act=chrpasclose]").click();
        return fine && !document.querySelector(".chrpasview");
    })));
    await setTest(false); await page.click(".chr[data-id=kiri]", F);      // 使えるキャラを選び直す（選びかけが影のキャラのままだと、パッシブを押せない）
    await page.click("[data-act=chrpas]", F); await page.keyboard.press("Escape");
    ok("パッシブの一覧は、Esc でも閉じる", (await page.$(".chrpasview")) === null && (await screen()) === "chars");
    // 何度も切り替えても、描画の部品が増えすぎて止まることがない（ブラウザが持てる数は16くらい）
    const lostGl = []; page.on("console", m => /WebGL/i.test(m.text()) && lostGl.push(m.text()));
    for (let k = 0; k < 40; k++) { await page.evaluate(k => document.querySelectorAll(".chr")[k % 5].click(), k); await page.waitForTimeout(15); }
    await page.click(".chr[data-id=kiri]", F); await page.waitForTimeout(100);
    ok("キャラを40回切り替えても、中央のキャラが動く絵のまま", lostGl.length === 0 && await page.evaluate(() => document.querySelector("#hero.rig canvas") !== null), lostGl[0] ?? "");
    for (const id of ["kiri", "noa", "vio", "yuno", "jack"])
    {
        if ((await screen()) !== "chars") { await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars(); }
        await page.click("[data-act=char][data-id=" + id + "]", F); await page.waitForTimeout(150); if (shots) await page.screenshot({ path: shots + "/2-chars-" + id + ".png" });
        await page.click("[data-act=charok]", F);
        const got = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("mazemaw-save")); return (s.run ?? s).members[0].char; });
        ok("選んだキャラで始まる：" + id, got === id, got);
    }
    const kept = await page.evaluate(() => localStorage.getItem("mazemaw-save"));
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await toChars(); await page.click("[data-act=charback]", F);
    ok("キャラを選ぶ画面で「もどる」を押すと、前の続きは消えずに残る", (await screen()) === "title" && kept !== null && (await page.evaluate(() => localStorage.getItem("mazemaw-save"))) === kept);
    await toChars(); await page.click("[data-act=charok]", F);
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
    // 確認用の近道（アドレスに ?floor=2）：2階から始まり、いつもの続きには触らない。近道を消すときに、ここも消す
    const usual = await saved("mazemaw-save");
    await page.goto("http://127.0.0.1:" + PORT + "/index.html?floor=2", { waitUntil: "load" }); await page.waitForTimeout(300);
    ok("近道のアドレス：タイトルに「確認用」と出て、いつもの続きは出ない", usual !== null && /確認用/.test(await page.evaluate(() => document.querySelector(".ver")?.textContent ?? "")) && (await page.$("[data-act=resume]")) === null);
    if (shots) await page.screenshot({ path: shots + "/3-floor2-title.png" });
    await page.click("[data-act=new]", F); await page.click("[data-act=charok]", F);
    for (let k = 0; k < 2; k++) { if (shots) await page.screenshot({ path: shots + "/3-floor2-passive" + (k + 1) + ".png" }); await page.click("[data-act=pas]", F); await page.click("[data-act=pasok]", F); }
    ok("近道のアドレス：パッシブを2つ選ぶと、2階の地図から始まる", (await screen()) === "map" && await page.evaluate(() => document.getElementById("stage").textContent.replace(/\s/g, "").includes("2階／3階建て")), await screen());
    if (shots) await page.screenshot({ path: shots + "/3-floor2-map.png" });
    ok("近道で遊んでも、いつもの続きは変わらない", (await saved("mazemaw-save")) === usual && (await saved("mazemaw-save-floor2")) !== null);
}
catch (e) { ok("途中で止まらずに終わる", false, String(e.stack).slice(0, 400)); }
finally
{
    await browser.close(); web.close();
    let bad = 0; for (const [n, c, x] of out) { console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : "")); if (!c) bad++; }
    process.exit(bad ? 1 : 0);
}
