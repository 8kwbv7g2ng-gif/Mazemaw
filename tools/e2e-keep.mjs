// ボスに勝ったあと、その戦いで合成したカードを1枚だけデッキに残せるか（#76）を、実際のブラウザで確かめる。
// 使い方：npm run build && node tools/e2e-keep.mjs   （playwright が入っている環境で。CI の npm run check には含めない。画面を残すなら SHOTS=フォルダ）
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-keep-"));
await build({ entryPoints: ["tools/keep-save.ts"], bundle: true, platform: "node", format: "esm", outfile: join(tmp, "s.mjs"), logLevel: "error" });
const S = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" }));

const PORT = Number(process.env.PORT || 8188), shots = process.env.SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

const browser = await chromium.launch(), out = [], errors = [];
const ok = (n, c, x = "") => out.push([n, !!c, x]);

/** セーブを読んで、続きから始める */
async function open(save)
{
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => m.type() === "error" && errors.push(m.text()));
    await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
    await page.evaluate(s => localStorage.setItem("mazemaw-save", s), save);
    await page.reload({ waitUntil: "load" });
    await page.click("[data-act=resume]");
    await page.waitForTimeout(200);
    return {
        page,
        /** 押す（カードは重なっているので、場所ではなく要素を押す） */
        tap: async q => { await page.evaluate(q => document.querySelector(q).click(), q); await page.waitForTimeout(80); },
        text: q => page.evaluate(q => document.querySelector(q)?.textContent ?? "", q),
        shot: async n => { if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: shots + "/keep-" + n + ".png" }); } },
        screen: () => page.evaluate(() => document.getElementById("stage").dataset.screen),
        deck: () => page.evaluate(() => JSON.parse(localStorage.getItem("mazemaw-save")).members[0].deck.length),
    };
}

/** 残すカードと見出しが、舞台の中に収まり、ボタン・下の帯・上の帯・仲間の行・ほかのカードに重なっていないか。重なった物の名前を返す（無ければ空） */
const clash = page => page.evaluate(() =>
{
    const st = document.getElementById("stage").getBoundingClientRect(), box = s => [...document.querySelectorAll(s)].filter(e => e.offsetWidth).map(e => [s, e.getBoundingClientRect()]);
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const cards = box("[data-act=keeppick]"), rest = ["[data-act=keepno]", "[data-act=keepok]", "#stage>.bar", ".pl.me", ".pl.mate", ".keept"].flatMap(box), bad = [];
    cards.forEach(([, c], i) =>
    {
        if (c.left < st.left || c.right > st.right || c.top < st.top) bad.push("はみ出し" + i);
        for (const [s, b] of rest) if (hit(b, c)) bad.push(i + "と" + s);
        if (cards.some(([, d], j) => i !== j && hit(c, d))) bad.push("カード" + i);
    });
    return bad.join();
});

try
{
    // ボス戦で合成して、勝つ
    const b = await open(S.boss);
    await b.tap("[data-act=merge]"); await b.tap('#stage>.card[data-i="0"]'); await b.tap('#stage>.card[data-i="1"]');
    const say = await b.text(".mgprev");
    ok("ボス戦：決める前の見本に、1枚だけ残せる、と出る", say.includes("ボスに勝つと1枚だけ、残せる") && !say.includes("もとの2枚に戻る"), say);
    ok("見本の文が、板からはみ出さず、ボタンにも重ならない", await b.page.evaluate(() => { const p = document.querySelector(".mgprev").getBoundingClientRect(), t = document.querySelector(".mgprev .mgtx").getBoundingClientRect(), g = document.querySelector(".mgprev .btn").getBoundingClientRect(); return t.right <= p.right && t.bottom <= g.top + 1; }));
    await b.shot("1-preview");
    await b.tap("[data-act=mergeok]");
    ok("合成すると、下の帯にも出る", (await b.text("#stage>.bar")).includes("1枚だけデッキに残せる"), await b.text("#stage>.bar"));
    await b.tap('#stage>.card[data-i="0"]');
    await b.page.waitForFunction(() => document.getElementById("stage").dataset.screen === "keep", null, { timeout: 8000 }).catch(() => {});
    ok("勝つと、残すカードを選ぶ画面になる", (await b.screen()) === "keep", await b.screen());
    ok("合成したカード1枚が並ぶ", (await b.page.$$("[data-act=keeppick]")).length === 1 && (await clash(b.page)) === "", await clash(b.page));

    // 選んで残す
    const c = await open(S.keep3);
    ok("選んでいる途中でやめても、続きから選べる。選ぶまで決められない", (await c.screen()) === "keep" && (await c.page.$$("[data-act=keeppick]")).length === 3 && (await c.page.$("[data-act=keepok]:disabled")) !== null);
    await c.tap('[data-act=keeppick][data-i="1"]');
    ok("選ぶと、デッキから何が無くなるかが出る", (await c.text("#stage>.bar")).includes("この1枚になる"), await c.text("#stage>.bar"));
    await c.shot("2-pick");
    const n0 = await c.deck();
    await c.tap("[data-act=keepok]");
    ok("残すと、2枚が1枚になり、次へ進める", (await c.screen()) === "floorclear" && (await c.deck()) === n0 - 1);

    // 並べ方と、残さない
    for (const [name, save, n] of [["3枚", S.keep3, 3], ["7枚", S.keep7, 7], ["6枚", S.keep6, 6], ...S.mates.map((m, i) => [i + 3 + "枚・4人", m, i + 3])])
    {
        const d = await open(save), bad = await clash(d.page), got = (await d.page.$$("[data-act=keeppick]")).length;
        ok(name + "：舞台の中に、何にも重ならずに並ぶ", got === n && bad === "", bad || got + "枚");
        await d.shot("3-" + n + (name.includes("人") ? "-mates" : ""));
        if (save !== S.keep7) continue;
        const n1 = await d.deck();
        await d.tap("[data-act=keepno]");
        ok("残さないと、デッキは変わらない", (await d.screen()) === "floorclear" && (await d.deck()) === n1);
    }
    ok("エラーが出ていない", errors.length === 0, errors.slice(0, 3).join(" | "));
}
catch (e) { ok("途中で止まらない", false, String(e).slice(0, 300)); }
finally
{
    await browser.close(); web.close();
    for (const [n, c, x] of out) console.log((c ? "OK  " : "NG  ") + n + (x ? "：" + x : ""));
    process.exit(out.every(o => o[1]) ? 0 : 1);
}
