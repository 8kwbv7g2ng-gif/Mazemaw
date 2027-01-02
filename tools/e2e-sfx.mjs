// 効果音を、実際のブラウザで確かめる（どの音が、動きの何秒に鳴り始めたかを書きとめて、音の表 src/client/cues.ts と比べる）。良い音かどうかは分からないので、耳で確かめるのは人がする。
// 使い方：npm run build && node tools/e2e-sfx.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const tmp = mkdtempSync(join(tmpdir(), "mazemaw-sfx-"));
await Promise.all([["tools/show-save.ts", "s.mjs"], ["src/client/cues.ts", "cues.mjs"]].map(([from, to]) => build({ entryPoints: [from], bundle: true, platform: "node", format: "esm", outfile: join(tmp, to), logLevel: "error" })));
const saves = JSON.parse(execFileSync(process.execPath, [join(tmp, "s.mjs")], { encoding: "utf8" })), { ringsFor } = await import(join(tmp, "cues.mjs"));
const PORT = Number(process.env.PORT || 8196), types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp", ".mp3": "audio/mpeg", ".json": "application/json" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

/** ページの中：読んだ音に名前を付けて、鳴らし始めた音を書きとめる。効果音の出口には、測る器具をつなぐ */
function spy()
{
    const S = window.__sfx = { plays: [], read: [], meter: null, top: 0 }, heads = {}, names = new WeakMap(), bufs = new WeakMap(), fetch0 = window.fetch;
    window.fetch = async (...a) =>
    {
        const r = await fetch0(...a), m = /assets\/sfx\/(\w+)\.mp3/.exec(String(a[0]));
        if (m) { const get = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const b = await get(); names.set(b, m[1]); return b; }; }
        return r;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData, start = AudioBufferSourceNode.prototype.start, connect = AudioNode.prototype.connect;
    BaseAudioContext.prototype.decodeAudioData = async function (b, ...r) { const n = names.get(b), out = await decode.call(this, b, ...r); if (n) { bufs.set(out, n); S.read.push(n); heads[n] = Math.max(0, out.getChannelData(0).findIndex(v => Math.abs(v) > 0.02)) / out.sampleRate; } return out; };
    AudioNode.prototype.connect = function (to, ...r)
    {
        if (to instanceof AudioDestinationNode && this instanceof WaveShaperNode) { S.meter = this.context.createAnalyser(); S.meter.fftSize = 2048; connect.call(this, S.meter); }
        return connect.call(this, to, ...r);
    };
    AudioBufferSourceNode.prototype.start = function (when = 0, ...r)
    {
        const n = bufs.get(this.buffer);
        if (n) S.plays.push({ n, t: performance.now() / 1000 + Math.max(0, when - this.context.currentTime), rate: this.playbackRate.value, cut: (r[0] ?? 0) - heads[n] });
        return start.call(this, when, ...r);
    };
    const v = new Float32Array(2048), look = () => { if (S.meter) { S.meter.getFloatTimeDomainData(v); for (const x of v) S.top = Math.max(S.top, Math.abs(x)); } requestAnimationFrame(look); };
    look();
}

const out = [], errors = [], F = { force: true }, ok = (n, c, x = "") => out.push([n, !!c, x]), browser = await chromium.launch();
async function open(save, reduce = false)
{
    const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, reducedMotion: reduce ? "reduce" : "no-preference" }), page = await ctx.newPage();
    page.setDefaultTimeout(15000); page.on("pageerror", e => errors.push(save + ":" + e.message));
    await page.addInitScript(spy);
    await page.addInitScript(s => localStorage.setItem("mazemaw-save", s), saves[save]);
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "load" });
    await page.click("[data-act=resume]", F); await page.waitForSelector(".card.hand");
    await page.waitForFunction(() => document.querySelector(".hero canvas"), null, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(900);
    return page;
}
const plays = p => p.evaluate(() => window.__sfx.plays), clear = p => p.evaluate(() => { window.__sfx.plays.length = 0; window.__sfx.top = 0; });
/** 手札の i 枚目を出す（すぐ出す設定でも、2回押す設定でも） */
const play = async (p, i = 0) => { const count = () => p.$$eval(".card.hand", l => l.length), was = await count(); for (let k = 0; k < 2; k++) { await p.click(`.card.hand >> nth=${i}`, F); if (await p.$(".reel") || await count() !== was) return; } };
/** 鳴った音が、表のとおりか：その動きの音が、ぜんぶあって、音どうしの間が、表と 0.06 秒以内で合う。cut＝始めるのが遅れて、とばした頭の長さ（その分だけ、遅く鳴り始めるのが正しい）。頭をぜんぶとばした音（機械が重くて、はじめのこまが遅れた）は、0.2 秒まで遅れてよい */
function same(list, who, move)
{
    const got = [...list], gaps = [], late = [], miss = [];
    for (const w of ringsFor(who, move).sort((a, b) => a.start - b.start))
    {
        const k = got.findIndex(g => g.n === w.name && Math.abs(g.rate - w.rate) < 0.001);
        if (k < 0) miss.push(w.name); else { const [g] = got.splice(k, 1); gaps.push(g.t - g.cut / g.rate - w.start); late.push(g.cut / g.rate > w.at - w.start - 0.002); }
    }
    if (miss.length) return [false, "鳴らない：" + miss.join("・") + "／鳴った：" + list.map(g => g.n).join("・")];
    const mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1], off = gaps.map(g => Math.round((g - mid) * 1000));
    return [off.every((o, i) => Math.abs(o) < 60 || (late[i] && o > 0 && o < 200)), "ずれ " + off.join("・") + "ミリ秒"];
}

const tests = {
    // 攻撃：斬撃（手札の2枚目。1枚目は「大鷲を呼ぶ」）
    async attack()
    {
        const p = await open("call"); ok("戦いに入るまでに、その人の音を読んである", (await p.evaluate(() => window.__sfx.read)).includes("swing"));
        await p.waitForTimeout(1500); ok("待っている間は、音が鳴らない", !(await plays(p)).length, JSON.stringify(await plays(p)));
        await clear(p); await play(p, 1); await p.waitForTimeout(2600);
        const [good, more] = same(await plays(p), "yuno", "attack"); ok("ユノの攻撃：表の音が、表の秒に鳴る", good, more);
        const top = await p.evaluate(() => window.__sfx.top); ok("音の波が出ていて、割れていない", top > 0.05 && top <= 1, top.toFixed(2));
    },
    // 番の終わりに、敵の攻撃を受ける：防ぐかダメージの音
    async hurt()
    {
        const p = await open("heal"); await clear(p); await p.click("[data-act=end]", F); if (await p.$("[data-act=endyes]")) await p.click("[data-act=endyes]", F);
        for (let i = 0; i < 30 && !(await plays(p)).length; i++) await p.waitForTimeout(150);
        await p.waitForTimeout(1600); const l = await plays(p); ok("敵の攻撃を受けると、音が鳴る", ["damage", "guard"].some(m => same(l, "yuno", m)[0]), JSON.stringify(l.map(x => x.n)));
    },
    // とどめ：敵が床に着く音
    async fall()
    {
        const p = await open("last"); await clear(p); await play(p);
        for (let i = 0; i < 40 && !(await plays(p)).some(x => x.n === "fall"); i++) await p.waitForTimeout(150);
        ok("敵が倒れると、床に着く音がする", (await plays(p)).some(x => x.n === "fall"), JSON.stringify((await plays(p)).map(x => x.n)));
    },
    async prefs()
    {
        const p = await open("call"), drag = (k, v) => p.evaluate(([k, v]) => { const e = document.querySelector(`[data-set=${k}]`); e.value = String(v); e.dispatchEvent(new Event("input", { bubbles: true })); }, [k, v]);
        const sound = async () => { await p.click("[data-act=set]", F); await p.click("[data-card=sound]", F); }, close = () => p.click("[data-do=close]", F);
        await sound(); await clear(p); await drag("se", 9); await p.waitForTimeout(700); ok("設定の「効果音」を動かすと、その大きさで、ためしに1回鳴る", (await plays(p)).length === 1, JSON.stringify(await plays(p)));
        await clear(p); await drag("bgm", 5); await p.waitForTimeout(500); ok("「音楽」を動かしても、効果音は鳴らない", !(await plays(p)).length);
        await drag("se", 0); await p.waitForTimeout(500); await close(); await clear(p); await play(p, 1); await p.waitForTimeout(1200); ok("「効果音」が 0 なら、鳴らない", !(await plays(p)).length);
        const end = async () => { await p.click("[data-act=end]", F); if (await p.$("[data-act=endyes]")) await p.click("[data-act=endyes]", F); };
        await sound(); await drag("se", 8); await p.waitForTimeout(500); await close(); await clear(p); await end();
        for (let i = 0; i < 30 && !(await plays(p)).length; i++) await p.waitForTimeout(150);
        ok("上げると、また鳴る", (await plays(p)).length > 0); await p.waitForTimeout(2500);
        await p.evaluate(() => { document.hasFocus = () => false; window.dispatchEvent(new Event("blur")); }); await clear(p); await play(p, 1); await p.waitForTimeout(1500);
        ok("「裏では消す」：ほかのアプリを見ている間は、鳴らない", !(await plays(p)).length, JSON.stringify((await plays(p)).map(x => x.n)));
    },
    async calm()
    {
        const p = await open("call", true); await clear(p); await play(p, 1); await p.waitForTimeout(900); const l = await plays(p), at = ringsFor("yuno", "attack").filter(r => Math.abs(r.at - 0.56) < 0.04).map(r => r.name).sort();      // 0.56＝当たる秒
        ok("「動きを減らす」設定：当たる瞬間の音だけが、すぐ鳴る", l.map(x => x.n).sort().join() === at.join(), JSON.stringify(l.map(x => x.n)));
    },
    async bad()
    {
        const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } }), p = await ctx.newPage(); p.on("pageerror", e => errors.push("音なし：" + e.message));
        await p.route("**/*.mp3*", r => r.abort()); await p.addInitScript(s => localStorage.setItem("mazemaw-save", s), saves.call);
        await p.goto(`http://127.0.0.1:${PORT}/index.html`); await p.click("[data-act=resume]", F); await p.waitForSelector(".card.hand"); await p.waitForTimeout(600); await play(p, 1); await p.waitForTimeout(700);
        ok("音を読めなくても、戦える", await p.evaluate(() => document.querySelector("#stage").dataset.screen === "battle"));
    },
};
const only = process.env.ONLY?.split(","), queue = Object.entries(tests).filter(([k]) => !only || only.includes(k));
try { await Promise.all([0, 1].map(async () => { for (let t; (t = queue.shift());) try { await t[1](); } catch (e) { ok(t[0] + "：最後まで進む", false, e.message.split("\n")[0]); } })); }
finally { await browser.close(); web.close(); }
ok("ページのエラーが無い", !errors.length, errors.join(" / "));
for (const [name, good, more] of out) console.log((good ? "OK  " : "NG  ") + name + (more ? "  " + more : ""));
process.exit(out.every(x => x[1]) ? 0 : 1);
