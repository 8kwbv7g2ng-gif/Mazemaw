// 音楽を、実際のブラウザで確かめる（出ている音の波を測り、どの曲が流れているかを見る）。良い音かどうかは分からないので、耳で確かめるのは人がする。
// 使い方：npm run build && node tools/e2e-music.mjs   （CI の npm run check には含めない）
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const PORT = Number(process.env.PORT || 8178), LENS = JSON.parse(readFileSync("src/client/music/lens.json", "utf-8"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const web = http.createServer((req, res) =>
{
    const u = req.url.split("?")[0], p = "dist" + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); res.end(readFileSync(p));
}).listen(PORT, "127.0.0.1");

/** ページの中：音の出口に測る器具をつなぎ、流し始めた曲を書きとめる */
function spy()
{
    const S = window.__snd = { plays: [], ctx: null, meter: null, buffers: {} }, connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start, stop = AudioBufferSourceNode.prototype.stop;
    AudioNode.prototype.connect = function (to, ...r)
    {
        if (to instanceof AudioDestinationNode && !S.meter) { S.ctx = this.context; S.meter = this.context.createAnalyser(); S.meter.fftSize = 32768; connect.call(this, S.meter); }
        if (this instanceof AudioBufferSourceNode) this.__gain = to;
        return connect.call(this, to, ...r);
    };
    AudioBufferSourceNode.prototype.start = function (when, at) { this.__p = { len: this.loopEnd - this.loopStart, at: at - this.loopStart, stopped: false, loop: this.loop, gain: this.__gain }; S.plays.push(this.__p); S.buffers[this.__p.len.toFixed(3)] = this.buffer; return start.call(this, when, at); };
    AudioBufferSourceNode.prototype.stop = function (when) { if (this.__p) this.__p.stopped = true; return stop.call(this, when); };
}

const out = []; const ok = (n, c, x = "") => out.push([n, !!c, x]);
const F = { force: true };
const browser = await chromium.launch();
try
{
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } }), page = await ctx.newPage(), errors = [], fetched = []; ctx.setDefaultTimeout(6000);
    await page.addInitScript(spy);
    page.on("pageerror", e => errors.push(e.message)); page.on("request", r => { if (r.url().endsWith(".mp3")) fetched.push(r.url().split("/").pop().split("-")[0]); });
    const ev = (f, a) => page.evaluate(f, a), tap = s => page.click(s, F), wait = ms => page.waitForTimeout(ms);
    const load = async () => { await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" }); await wait(300); };
    /** いま流れている曲（止めかけの曲は数えない）と、出ている音の大きさ（dB） */
    const heard = () => ev(L =>
    {
        const S = window.__snd, on = S.plays.filter(p => p.loop && !p.stopped), v = new Float32Array(S.meter?.fftSize ?? 1); S.meter?.getFloatTimeDomainData(v);
        const names = on.map(p => Object.keys(L).find(k => Math.abs(L[k] - p.len) < 0.001) ?? "?"), rms = Math.sqrt(v.reduce((a, x) => a + x * x, 0) / v.length);
        return { name: names.join("＋"), at: on[0]?.at ?? -1, db: S.ctx?.state === "running" ? Math.round(20 * Math.log10(rms + 1e-9)) : -180, state: S.ctx?.state };
    }, LENS);
    const until = async (name, ms = 8000) => { for (let t = 0; t < ms; t += 200) { const h = await heard(); if (h.name === name && h.db > -60) { await wait(1500); return heard(); } await wait(200); } return heard(); };
    const show = h => h.name + " " + h.db + "dB " + h.state;
    const around = kind => ev(k =>
    {
        const s = JSON.parse(localStorage.getItem("mazemaw-save")), r = s.run ?? s, [x, y] = r.floor.pos[0];
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = r.floor.map.tiles[y + b]?.[x + a]; if (t && t.type !== "wall") t.type = k; }
        localStorage.setItem("mazemaw-save", JSON.stringify(s));
    }, kind);

    await load(); await wait(600);
    let h = await heard();
    ok("画面を押すまでは、音が出ない", h.db < -100, show(h));
    await tap("[data-act=guide]"); h = await until("title");
    ok("1度押すと、タイトルの曲が出る", h.name === "title" && h.db > -50 && h.db < -12, show(h));
    await tap("[data-act=back]"); await tap("[data-act=new]"); await wait(500);
    ok("キャラを選ぶ画面でも、同じ曲が続く（始めからにならない）", (await heard()).name === "title" && await ev(() => window.__snd.plays.filter(p => p.loop).length === 1));
    await tap("[data-act=char][data-id=noa]"); await tap("[data-act=charok]"); h = await until("map");
    ok("迷宮に入ると、地図の曲", h.name === "map" && h.db > -50, show(h));
    await tap("[data-act=pas]"); await tap("[data-act=pasok]");
    ok("4曲とも、先に読んである（1曲につき1回だけ）", [...fetched].sort().join() === "battle,map,shop,title", fetched.join());

    await around("fight"); await load(); await tap("[data-act=resume]"); h = await until("map"); await wait(1500);
    await tap(".tile.near"); h = await until("battle");
    ok("戦いに入ると、戦闘の曲。前の曲と重なったままにならない", h.name === "battle" && h.db > -50, show(h));
    await tap("[data-act=set]"); await tap("[data-card=sound]");
    const drag = (k, v) => ev(([k, v]) => { const e = document.querySelector(`[data-set=${k}]`); e.value = String(v); e.dispatchEvent(new Event("input", { bubbles: true })); }, [k, v]);
    const base = (await heard()).db;
    await drag("bgm", 10); await drag("master", 10); await wait(1500); const loud = (await heard()).db;
    ok("設定の「音楽」「全体の音」を上げると、大きくなる", loud > base + 2, base + " → " + loud + "dB");
    ok("カードの下に、いまの値が出る", await ev(() => document.querySelector(".setcard[data-card=sound] small").textContent === "音楽 10"));
    // 瞬間の音の大きさは、曲の拍で10dB以上ゆれるので、曲ごとの大きさは、その曲のつまみの値を直接読む
    const level = () => ev(() => Math.round((window.__snd.plays.filter(p => p.loop && !p.stopped)[0]?.gain?.gain.value ?? -1) * 100) / 100);
    const was = await level(); await drag("bgmBattle", 10); await wait(600); const full = await level();
    ok("「戦いの曲」は、はじめは半分。上げると、すぐ大きくなる", was === 0.5 && full === 1, was + " → " + full);
    await drag("bgmMap", 0); await wait(600);
    ok("「地図の曲」を 0 にしても、戦いの曲は変わらない", await level() === 1);
    await drag("bgmBattle", 0); await wait(1500); h = await heard();
    ok("「戦いの曲」を 0 にすると、戦いの曲が聞こえない", h.db < -100, show(h));
    await drag("bgmBattle", 5); await drag("bgmMap", 10);
    await drag("bgm", 0); await wait(900); h = await heard();
    ok("「音楽」を 0 にすると、止まる", h.state === "suspended", show(h));
    await drag("bgm", 6); h = await until("battle");
    ok("上げると、また流れる", h.name === "battle" && h.db > -50, show(h));
    const look = async on => { await ev(on => { document.hasFocus = () => on; window.dispatchEvent(new Event(on ? "focus" : "blur")); }, on); await wait(900); return heard(); };
    h = await look(false); ok("「裏では消す」：ほかのアプリを見ている間は、止まる", h.state === "suspended", show(h));
    h = await look(true); ok("もどると、また流れる", h.state === "running", show(h));
    await tap("[data-set=mute][data-i='0']"); h = await look(false);
    ok("「裏では消す」をオフにすると、流れたまま", h.state === "running" && h.db > -60, show(h));
    await look(true); await tap("[data-set=mute][data-i='1']"); await tap("[data-do=close]");

    await tap("[data-act=set]"); await tap("[data-do=quit]"); await tap("[data-do=leave]"); h = await until("title");
    ok("中断してタイトルにもどると、タイトルの曲", h.name === "title", show(h));
    await tap("[data-act=resume]"); h = await until("map");
    ok("地図の曲は、前に止めた所の続きから", h.name === "map" && h.at > 1, h.at.toFixed(1) + "秒から");
    await around("shop"); await load(); await tap("[data-act=resume]"); await until("map"); await tap(".tile.near"); h = await until("shop");
    ok("商人の店では、ショップの曲", h.name === "shop" && h.db > -50, show(h));

    // つなぎ目：終わりの前後 0.2 秒と、頭の前後 0.2 秒が、同じ波かを見る（ずれていると、プツッと鳴る）
    const seams = await ev(async L =>
    {
        const urls = performance.getEntriesByType("resource").map(r => r.name).filter(n => n.endsWith(".mp3")), res = {}, S = window.__snd;
        for (const u of urls)
        {
            const k = Object.keys(L).find(k => u.includes("/" + k + "-")), b = await S.ctx.decodeAudioData(await (await fetch(u)).arrayBuffer()), d = b.getChannelData(0), sr = b.sampleRate, w = Math.round(sr * 0.2), a = Math.round(sr * 0.25), z = Math.round(sr * (0.25 + L[k]));
            let xy = 0, xx = 0, yy = 0; for (let i = -w; i < w; i++) { const x = d[a + i] ?? 0, y = d[z + i] ?? 0; xy += x * y; xx += x * x; yy += y * y; }
            res[k] = Math.round(xy / Math.sqrt(xx * yy + 1e-12) * 1000) / 1000;
        }
        return res;
    }, LENS);
    ok("4曲とも、つなぎ目の波がそろっている", Object.keys(seams).length === 4 && Object.values(seams).every(v => v > 0.98), JSON.stringify(seams));

    // 曲を読めなくても、遊べる
    const bad = await ctx.newPage(); bad.on("pageerror", e => errors.push("曲なし：" + e.message)); bad.on("console", () => {});
    await bad.route("**/*.mp3", r => r.abort()); await bad.goto("http://127.0.0.1:" + PORT + "/index.html"); await bad.click("[data-act=resume]", F); await bad.waitForTimeout(500);
    ok("曲を読めなくても、ゲームは動く", await bad.evaluate(() => document.getElementById("stage").dataset.screen === "map" || document.getElementById("stage").dataset.screen === "event"));
    ok("エラーが出ていない", errors.length === 0, errors.join(" / "));
}
catch (e) { ok("最後まで動く", false, String(e).slice(0, 400)); }
finally
{
    for (const [n, c, x] of out) console.log((c ? "○" : "×") + " " + n + (x ? "（" + x + "）" : ""));
    await browser.close(); web.close();
    process.exit(out.every(o => o[1]) ? 0 : 1);
}
