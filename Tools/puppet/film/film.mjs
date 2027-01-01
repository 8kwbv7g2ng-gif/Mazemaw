// 本物の戦いの画面を、時計を止めて1こまずつ進めながら、60こま/秒の動画にする（重い機械でも、なめらかな動画になる）。
// 1本の動画に、上＝近くで見たところ、下＝敵まで入れたところ、の2段が入る。場面は scenes.ts。
// 使い方（Playwright と ffmpeg が要る。export NODE_PATH=$(npm root -g)）：
//   node Tools/puppet/film/film.mjs <出す場所>                         撮る用に、ゲームを組み立てる（src・data・scenes.ts を直したら、もう一度）
//   node Tools/puppet/film/film.mjs <出す場所> kiri:attack,noa:magic   撮る。<id>_<動き>.mp4 と、表紙の <id>_<動き>.webp と、こまごとの [動きの名前, 秒] の <id>_<動き>.json（音を重ねるときに使う）ができる（1本 30〜60秒）
//   node Tools/puppet/film/film.mjs <出す場所> all                     20人の142本を、3つ同時に撮る（30分くらい）
// 選んでもらっている間の案（<id>.json の trial。idle1〜5）を撮るとき：TRIAL=<場所> node Tools/puppet/bake.mjs kiri のあと、上の2つにも同じ TRIAL を付ける（kiri:idle1 のように書く。光は trial.ts）
// 動き：attack・magic・guard・damage・idle・special（マリンは special1＝狼・special2＝鷹・special3＝熊、herd＝番の終わりに来る獣）・revive
import http from "node:http";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFile, execFileSync, spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url), ROOT = resolve(dirname(SELF), "../../.."), [outArg, names] = process.argv.slice(2);
if (!outArg) { console.log("使い方は、このファイルの先頭"); process.exit(1); }
const OUT = resolve(outArg), WEB = OUT + "/.web", SCENES = WEB + "/scenes.mjs", ART = ROOT + "/src/client/art/";
process.chdir(ROOT);

/** 案の数字がある場所。無ければ、ゲームの数字だけで撮る */
const TRIAL = process.env.TRIAL && resolve(process.env.TRIAL);
const FPS = 60, DPR = 3, LEAD = .3, TAIL = .4;      // LEAD・TAIL＝動きの前とあとに入れる、立っている秒数
/** 写す所（舞台の値。[左, 上, 幅]）：near＝上の段、far＝下の段。co＝仲間がいる画面（左の仲間の枠も入れる） */
const VIEW = { near: [54, 46, 352], far: [60, 46, 632] }, CO = { near: [4, 46, 352], far: [4, 30, 696] };
const TOP = 28, TALL = 250;                          // 画面のうち、1こまずつ写す帯（上の位置と高さ）
const W = 1056, HN = 594, HF = 372, GAP = 8;         // 動画の幅・上の段の高さ・下の段の高さ・すき間

// ---------- ゲームを組み立てる ----------
/** 動きを外から見たり、仲間の操作を足したりできるように、撮る用の版だけ、入口を開ける */
const openUp = (file, more) => b => b.onLoad({ filter: new RegExp("src/client/" + file + "\\.ts$") }, a => ({ contents: readFileSync(a.path, "utf-8") + more, loader: "ts" }));
if (!names)
{
    const { build } = createRequire(ROOT + "/package.json")("esbuild");
    const fonts = b => b.onLoad({ filter: /@fontsource[\\/].*\.css$/ }, a => ({ contents: readFileSync(a.path, "utf-8").replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ""), loader: "css", resolveDir: dirname(a.path) }));
    const plugin = { name: "film", setup(b) { fonts(b); openUp("hero", "\n;(globalThis as any).HERO={play:playHero,rig:()=>rig};")(b); if (TRIAL) openUp("acts/index", '\nimport { LIGHTS } from "../../../Tools/puppet/trial";\nfor (const [id, acts] of Object.entries(LIGHTS)) Object.assign(CASTS[id]?.acts ?? {}, acts);')(b); } };
    mkdirSync(WEB, { recursive: true });
    await build({ entryPoints: ["src/client/main.ts"], bundle: true, format: "esm", outdir: WEB, loader: { ".woff2": "file", ".webp": "file", ".mp3": "file" }, assetNames: "assets/[name]-[hash]", define: { APP_VERSION: '"film"' }, plugins: [plugin], logLevel: "warning" });
    await build({ entryPoints: [dirname(SELF) + "/scenes.ts"], bundle: true, platform: "node", format: "esm", outfile: SCENES, logLevel: "error" });
    copyFileSync("src/client/index.html", WEB + "/index.html");
    for (const d of ["cards", "crests", "puppet"]) { mkdirSync(WEB + "/assets/" + d, { recursive: true }); for (const f of readdirSync(ART + d)) copyFileSync(ART + d + "/" + f, WEB + "/assets/" + d + "/" + f); }
    if (TRIAL) for (const f of readdirSync(TRIAL).filter(f => f.endsWith("_moves.json"))) copyFileSync(TRIAL + "/" + f, WEB + "/assets/puppet/" + f);
    console.log("組み立てた：" + WEB);
    process.exit(0);
}
if (!existsSync(SCENES)) { console.log("先に、動きの名前を付けずに流して、ゲームを組み立てる"); process.exit(1); }

// ---------- まとめて撮る ----------
if (names === "all")
{
    const list = ["special", "magic", "revive", "attack", "guard", "damage", "idle"].flatMap(k => JSON.parse(readFileSync("data/characters.json", "utf8")).characters.flatMap(c => c.id === "marin" && k === "special" ? [1, 2, 3].map(i => c.id + ":" + k + i) : [c.id + ":" + k]));
    const one = key => new Promise(ok => execFile(process.execPath, [SELF, OUT, key], { timeout: 420000 }, (e, text) => { console.log((e ? "NG " + key + " " : "") + text.trim()); ok(); }));
    await Promise.all([0, 1, 2].map(async () => { while (list.length) await one(list.shift()); }));
    process.exit(0);
}

// ---------- 1本ずつ撮る ----------
const { chromium } = createRequire(import.meta.url)("playwright");
const scenes = JSON.parse(execFileSync(process.execPath, [SCENES, names], { encoding: "utf8", maxBuffer: 1e8 }));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp", ".json": "application/json" };
const srv = http.createServer((q, r) =>
{
    const u = q.url.split("?")[0], p = WEB + (u === "/" ? "/index.html" : u);
    if (!existsSync(p)) { r.writeHead(404); r.end(); if (!u.includes("favicon")) console.log("404", u); return; }
    r.writeHead(200, { "content-type": TYPES[p.slice(p.lastIndexOf("."))] || "application/octet-stream" }); r.end(readFileSync(p));
});
await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

/** 画面の時計（時間・くり返し・CSS の動き）を、こちらの手で進める物に置きかえる。TICK(ミリ秒) で進めて、いまの動きの [名前, 秒, 動いている, 倒れている] を返す */
const CLOCK = () =>
{
    let now = 0, id = 1;
    const base = 1.8e12, timers = new Map(), rafs = new Map(), seen = new WeakSet(), D = Date;
    performance.now = () => now;
    globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(base + now); } static now() { return base + now; } };
    globalThis.setTimeout = (fn, ms = 0, ...a) => { timers.set(id, { at: now + Math.max(0, +ms || 0), fn, a }); return id++; };
    globalThis.setInterval = (fn, ms = 0, ...a) => { const every = Math.max(1, +ms || 0); timers.set(id, { at: now + every, fn, a, every }); return id++; };
    globalThis.clearTimeout = globalThis.clearInterval = i => { timers.delete(i); };
    globalThis.requestAnimationFrame = fn => { rafs.set(id, fn); return id++; };
    globalThis.cancelAnimationFrame = i => { rafs.delete(i); };
    const grab = dt =>
    {
        for (const a of document.getAnimations())
        {
            if (!seen.has(a)) { seen.add(a); a.pause(); a.currentTime = 0; continue; }
            if (!dt || a.playState !== "paused") continue;
            const t = Number(a.currentTime ?? 0) + dt * a.playbackRate, end = Number(a.effect?.getComputedTiming().endTime ?? Infinity);
            if (t >= end) a.finish(); else a.currentTime = t;
        }
    };
    globalThis.GRAB = () => grab(0);
    globalThis.TICK = dt =>
    {
        const to = now + dt;
        for (let n = 0; n < 500; n++)
        {
            let best = null;
            for (const [i, t] of timers) if (t.at <= to && (!best || t.at < best[1].at)) best = [i, t];
            if (!best) break;
            const [i, t] = best;
            now = Math.max(now, t.at);
            if (t.every) t.at += t.every; else timers.delete(i);
            if (typeof t.fn === "function") t.fn(...t.a);
        }
        now = to; grab(dt);
        const list = [...rafs.values()];
        rafs.clear();
        for (const fn of list) fn(now);
        grab(0);
        const r = globalThis.HERO?.rig?.();
        return r ? [r.name, r.mt ?? 0, !!r.busy, !!r.down] : ["", 0, false, false];
    };
};

/** 戦いの途中のセーブから始めて、人形が出て落ち着くまで進める */
async function open(save)
{
    const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: DPR }), p = await ctx.newPage();
    p.on("pageerror", e => console.log("NG", e.message));
    await p.addInitScript(CLOCK); await p.addInitScript(s => localStorage.setItem("mazemaw-save", s), save);
    await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`, { waitUntil: "load" });
    const tick = (n = 1) => p.evaluate(([dt, n]) => { let r; for (let i = 0; i < n; i++) r = TICK(dt); return r; }, [1000 / FPS, n]);
    const until = async (test, what) => { for (let i = 0; i < 400; i++) { if (await p.evaluate(test)) return; await tick(2); await new Promise(ok => setTimeout(ok, 15)); } throw new Error("出てこない：" + what); };
    await p.addStyleTag({ content: ".turnband,.bossflash,.ghost{visibility:hidden!important}" });      // だれの番かの帯・「ボス発見！」・飛んでいくカードは、動きを隠すので消す
    await until(() => !!document.querySelector("[data-act=resume]"), "つづきから");
    await p.click("[data-act=resume]", { force: true }); await p.mouse.move(400, 150);      // マウスを手札からどける（カードが大きく出て、写りこむ）
    await until(() => !!document.querySelector("#hero.rig canvas"), "人形");
    for (let i = 0; i < 8; i++) { await tick(20); await new Promise(ok => setTimeout(ok, 60)); }
    return { ctx, p, tick };
}
/** 操作する：card0＝手札の1枚目を出す、end＝番を終える、play:名前＝その動きをする */
async function press({ p }, act)
{
    const hand = () => p.evaluate(() => { GRAB(); return [...document.querySelectorAll(".card.hand")].map(e => e.textContent).join("|"); });
    if (act === "card0") { const was = await hand(); for (let i = 0; i < 2; i++) { await p.click(".card.hand >> nth=0", { force: true }); if (await hand() !== was) break; } }
    else if (act === "end") { await p.click("[data-act=end]", { force: true }); if (await p.$("[data-act=endyes]")) await p.click("[data-act=endyes]", { force: true }); }
    else await p.evaluate(k => HERO.play(k, {}), act.slice(5));
    await p.mouse.move(400, 150); await p.evaluate(() => GRAB());
}
const even = v => Math.round(v / 2) * 2;
const cut = ([x, y, w], h) => `crop=${even(w * DPR)}:${even(w * DPR * h / W)}:${even(x * DPR)}:${even((y - TOP) * DPR)},scale=${W}:${h}:flags=lanczos,setsar=1`;
const both = v => `[0:v]split[a][b];[a]${cut(v.near, HN)},pad=${W}:${HN + GAP}:0:0:color=0x120e0d[n];[b]${cut(v.far, HF)}[w];[n][w]vstack`;

/** 撮り始める前の操作（獣を呼んでおくなど）を済ませて、動きが終わって、ひと息つくまで進める */
async function ready(o, rand, before)
{
    if (rand !== undefined) await o.p.evaluate(v => { Math.random = () => v; }, rand);      // 見た目だけのくじ（マリンの獣）を決める
    if (!before) return;
    await press(o, before);
    for (let i = 0, on = false; i < 600; i++) { const r = await o.tick(); if (r[0] && r[0] !== "idle") on = true; else if (on) break; }
    for (let i = 0; i < 30; i++) await o.tick();
}

for (const [key, { save, act, before, rand, co }] of Object.entries(scenes))
{
    const [id, kind] = key.split(":"), at = Date.now(), moves = JSON.parse(readFileSync(WEB + "/assets/puppet/" + id + "_moves.json", "utf8")).moves, move = moves[kind], file = OUT + "/" + id + "_" + kind;
    // 敵の番の動きは、始まるまでが長い。1回、撮らずに流して、始まる時をさがす
    let wait = 0;
    if (act === "end")
    {
        const o = await open(save);
        await ready(o, rand, before); await press(o, act);
        for (; wait < 600; wait++) { const r = await o.tick(); if (r[0] && r[0] !== "idle") break; }
        await o.ctx.close(); wait = Math.max(0, wait - Math.round(LEAD * FPS));
    }
    const o = await open(save), cdp = await o.ctx.newCDPSession(o.p), view = both(co ? CO : VIEW);
    await ready(o, rand, before);
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-filter_complex", view + "[o]", "-map", "[o]",
        "-c:v", "libx264", "-preset", "medium", "-crf", process.env.CRF ?? "28", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-an", file + ".mp4"], { stdio: ["pipe", "inherit", "inherit"] });
    ff.on("exit", c => { if (c) { console.log("ffmpeg が止まった", key, c); process.exit(1); } });      // 止まったのに書き続けると、終わらない
    ff.stdin.on("error", () => { });
    let n = 0, cover = null, seen = "", ended = 0, best = Infinity;
    const aim = kind === "revive" ? .55 : move?.hit ?? (move?.len ?? 1) / 2;      // 表紙にする秒（当たる瞬間）
    const log = [];
    const shot = async r =>
    {
        log.push([r[0], +r[1].toFixed(3)]);
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 94, optimizeForSpeed: true, captureBeyondViewport: false, clip: { x: 0, y: TOP, width: 800, height: TALL, scale: DPR } }), buf = Buffer.from(data, "base64");      // scale を書かないと、粗い絵で返る
        if (!ff.stdin.write(buf)) await new Promise(ok => ff.stdin.once("drain", ok));
        n++; return buf;
    };
    const loop = kind === "idle" && move.loop ? Math.round(move.len * FPS) : 0;      // くり返す待機は、ちょうど1回分（動画も、切れ目なくくり返す）
    if (loop) { let was = 1e9; for (let i = 0; i < 3000; i++) { const r = await o.tick(); if (r[0] === "idle" && r[1] < was && was < 1e9 && i > 200) break; was = r[0] === "idle" ? r[1] : 1e9; } }
    else if (act === "end") { await press(o, act); for (let i = 0; i < wait; i++) await o.tick(); }
    else { for (let i = 0; i < LEAD * FPS; i++) await shot(await o.tick()); await press(o, act); }
    for (let i = 0; i < 25 * FPS; i++)
    {
        const r = await o.tick(), buf = await shot(r);
        if (r[0] && (r[0] !== "idle" || kind === "idle")) seen = r[0];
        if (r[0] === seen && seen && Math.abs(r[1] - aim) < best) { best = Math.abs(r[1] - aim); cover = buf; }
        if (loop) { if (i + 1 >= loop) break; continue; }
        if (seen && (r[0] !== seen || (!r[2] && !r[3]))) { if (!ended) ended = i; if (i - ended >= TAIL * FPS) break; } else ended = 0;
    }
    ff.stdin.end(); await new Promise(ok => ff.on("close", ok));
    const herd = kind === "herd" ? await o.p.evaluate(() => HERO.rig().lamp.herd.map(({ kind, sec }) => ({ kind, sec }))) : undefined;      // どの獣が、何秒に当たるか（音を合わせるため）
    writeFileSync(file + ".json", JSON.stringify({ fps: FPS, log, herd }));
    if (cover) { writeFileSync(file + ".jpg", cover); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file + ".jpg", "-filter_complex", view + ",scale=640:-2[o]", "-map", "[o]", "-c:v", "libwebp", "-quality", "70", file + ".webp"]); unlinkSync(file + ".jpg"); }
    await o.ctx.close();
    console.log(`${seen === kind || (seen === "special" && kind.startsWith("special")) ? "" : "NG 別の動きが出た："}${key} ${seen} ${(n / FPS).toFixed(2)}秒 ${((Date.now() - at) / 1000).toFixed(0)}秒かかった ${(readFileSync(file + ".mp4").length / 1024).toFixed(0)}KB`);
}
await browser.close(); srv.close();
