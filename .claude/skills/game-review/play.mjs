// 「遊ぶ人レビュー」で、AI の遊び手がゲームを本物の画面で遊ぶための道具。
// 遊び手には、人と同じもの（画面の写真）だけを見せる。押せる所の一覧や、画面の内部の名前は教えない（教えると「どこを押すか分からない」に気づけないため）。
//
//   node play.mjs prepare <場所>                         dist/ を <場所>/site に写す（先に npm run build）
//   node play.mjs start   <場所>/<名前> [--device pc|phone] [--save 前の save.json]
//   node play.mjs look    <場所>/<名前>                   いまの画面を撮る
//   node play.mjs tap     <場所>/<名前> <x> <y>            写真の上の位置で押す
//   node play.mjs key     <場所>/<名前> <キー>             例：Escape
//   node play.mjs wait    <場所>/<名前> <秒>
//   node play.mjs stop    <場所>/<名前>                   終える（続きは save.json に残る）
//   node play.mjs summary <場所>/<名前> [...]             まとめ役だけが使う：手数・空振り・通った画面・エラー
import http from "node:http";
import { spawn } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const [cmd, target, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] ?? d : d; };
const die = m => { console.error(m); process.exit(1); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** 画面の大きさ。scale は写真の倍率。写真の長い辺が 1560 を超えると、AI に渡すときに縮んで押す位置がずれるので、それ以下にする */
const DEVICES = { pc: { width: 1280, height: 720, scale: 1 }, phone: { width: 844, height: 390, scale: 1.8 } };
const IDLE_MS = 20 * 60 * 1000;      // 遊び手が途中で止まっても、ブラウザが残り続けないように、自分で終わる
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", webp: "image/webp" };

if (!cmd || !target) die("使い方は、このファイルの先頭を見る");
const dir = resolve(target);

if (cmd === "prepare")
{
    if (!existsSync("dist/index.html")) die("dist/ が無い。先に npm run build");
    if (existsSync(join(dir, "site"))) die("もうある：" + join(dir, "site") + "（別の場所にする）");
    mkdirSync(dir, { recursive: true });
    cpSync("dist", join(dir, "site"), { recursive: true });
    console.log("用意できた：" + dir);
}
else if (cmd === "start") await start();
else if (cmd === "daemon") await daemon();
else if (cmd === "summary") for (const d of [target, ...rest]) summary(resolve(d));
else if (["look", "tap", "key", "wait", "stop"].includes(cmd)) await send({ cmd, args: rest });
else die("知らない命令：" + cmd);

async function start()
{
    const device = opt("device", "pc"), save = opt("save", "");
    if (!DEVICES[device]) die("--device は pc か phone");
    if (!existsSync(join(dirname(dir), "site/index.html"))) die("先に prepare する：" + dirname(dir));
    if (save && !existsSync(save)) die("続きのファイルが無い：" + save);
    if (existsSync(join(dir, "port"))) die("この名前は、もう遊んでいる途中。別の名前にするか、stop する");
    mkdirSync(dir, { recursive: true });
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), "daemon", dir, "--device", device, ...(save ? ["--save", resolve(save)] : [])], { detached: true, stdio: "ignore" });
    p.unref();
    for (let i = 0; i < 100 && !existsSync(join(dir, "port")); i++)
    {
        if (existsSync(join(dir, "failed.txt"))) die("始められない：" + readFileSync(join(dir, "failed.txt"), "utf-8"));
        await sleep(200);
    }
    if (!existsSync(join(dir, "port"))) die("20秒待っても始まらない");
    await send({ cmd: "look", args: [] });
}

async function send(body)
{
    if (!existsSync(join(dir, "port"))) die("遊んでいない：" + dir + "（start から）");
    try
    {
        const r = await fetch("http://127.0.0.1:" + readFileSync(join(dir, "port"), "utf-8"), { method: "POST", body: JSON.stringify(body) });
        const t = await r.text();
        if (!r.ok) die(t);
        console.log(t);
    }
    catch (e) { die("つながらない（時間切れで終わったかもしれない）：" + e.message); }
}

async function daemon()
{
    const portFile = join(dir, "port"), logFile = join(dir, "log.jsonl"), site = join(dirname(dir), "site");
    let browser;
    try
    {
        const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
        const D = DEVICES[opt("device", "pc")], save = opt("save", "");
        const web = http.createServer((req, res) =>
        {
            const u = decodeURIComponent(req.url.split("?")[0]), p = resolve(site, "." + (u === "/" ? "/index.html" : u));
            if (!p.startsWith(site + sep) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
            res.writeHead(200, { "content-type": TYPES[p.slice(p.lastIndexOf(".") + 1)] ?? "application/octet-stream" }); res.end(readFileSync(p));
        });
        await new Promise(r => web.listen(0, "127.0.0.1", r));
        browser = await chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: D.width, height: D.height }, deviceScaleFactor: D.scale });
        const page = await ctx.newPage(), url = "http://127.0.0.1:" + web.address().port + "/";
        const log = o => appendFileSync(logFile, JSON.stringify({ at: new Date().toISOString(), ...o }) + "\n");
        page.on("pageerror", e => log({ error: e.message }));
        page.on("console", m => m.type() === "error" && log({ error: m.text() }));
        await page.goto(url, { waitUntil: "load" });
        if (save)
        {
            await page.evaluate(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, JSON.parse(readFileSync(save, "utf-8")));
            await page.reload({ waitUntil: "load" });
        }

        // 画面が変わったかは、文字と部品の並びで見る。絵は待っている間も動くので、写真では比べられない
        const sign = () => page.evaluate(() => [...document.body.querySelectorAll("*")].map(e => e.tagName + "." + e.getAttribute("class")).join() + document.body.innerText);
        const settle = async () => { let a = await sign(); for (let i = 0; i < 10; i++) { await page.waitForTimeout(400); const b = await sign(); if (a === b) return b; a = b; } return a; };
        const screen = () => page.evaluate(() => document.getElementById("stage")?.dataset.screen ?? "");
        const keep = async () => writeFileSync(join(dir, "save.json"), JSON.stringify(await page.evaluate(() => ({ ...localStorage }))));
        const from = existsSync(logFile) ? readFileSync(logFile, "utf-8").split("\n").filter(l => l.includes("\"step\":")).length : 0;
        let step = from, last = Date.now(), queue = Promise.resolve();
        await settle();

        const run = async ({ cmd: c, args }) =>
        {
            const before = await sign(), was = await screen();
            if (c === "tap")
            {
                const [x, y] = args.map(Number);
                if (!(x >= 0 && y >= 0 && x < D.width * D.scale && y < D.height * D.scale)) throw new Error("写真の外。横 0〜" + Math.floor(D.width * D.scale) + "・縦 0〜" + Math.floor(D.height * D.scale) + " で指定する");
                await page.mouse.click(x / D.scale, y / D.scale);
            }
            else if (c === "key") await page.keyboard.press(args[0] ?? "");
            else if (c === "wait") await page.waitForTimeout(Math.min(30, Math.max(0, Number(args[0]) || 1)) * 1000);
            const after = await settle(), changed = after !== before;
            const shot = join(dir, String(++step).padStart(3, "0") + ".png");
            await page.screenshot({ path: shot });
            await keep();
            log({ step, cmd: c, args, was, now: await screen(), changed });
            return "写真：" + shot + (c === "tap" || c === "key" ? "\n" + (changed ? "画面が変わった" : "何も変わらなかった") : "");
        };
        const quit = async () => { rmSync(portFile, { force: true }); await browser.close(); process.exit(0); };
        const api = http.createServer((req, res) =>
        {
            let t = ""; req.on("data", d => t += d); req.on("end", () =>
            {
                last = Date.now();
                queue = queue.then(async () =>      // 続けて届いても、1つずつ順に行う
                {
                    try
                    {
                        const b = JSON.parse(t);
                        if (b.cmd === "stop") { await keep(); res.end("終わった。続き：" + join(dir, "save.json"), () => void quit()); return; }
                        res.end(await run(b));
                    }
                    catch (e) { res.writeHead(400); res.end(e.message); }
                });
            });
        });
        await new Promise(r => api.listen(0, "127.0.0.1", r));
        setInterval(() => { if (Date.now() - last > IDLE_MS) void quit(); }, 30000);
        writeFileSync(portFile, String(api.address().port));
    }
    catch (e) { writeFileSync(join(dir, "failed.txt"), String(e.message)); await browser?.close(); process.exit(1); }
}

function summary(d)
{
    if (!existsSync(join(d, "log.jsonl"))) { console.log("記録が無い：" + d); return; }
    const all = readFileSync(join(d, "log.jsonl"), "utf-8").trim().split("\n").map(l => JSON.parse(l));
    const steps = all.filter(x => x.step), taps = steps.filter(x => x.cmd === "tap"), dead = taps.filter(x => !x.changed), errors = all.filter(x => x.error);
    const per = {}; for (const x of taps) per[x.was] = (per[x.was] ?? 0) + 1;
    const path = []; for (const x of steps) if (path.at(-1) !== x.now) path.push(x.now);
    console.log("■ " + d);
    console.log("押した数：" + taps.length + "　空振り（何も変わらない）：" + dead.length);
    console.log("空振りの場所：" + (dead.map(x => x.was + " " + String(x.step).padStart(3, "0") + ".png の (" + x.args.join(",") + ")").join(" / ") || "なし"));
    console.log("画面ごとに押した数：" + Object.entries(per).map(([k, v]) => k + " " + v).join("・"));
    console.log("通った画面：" + path.join(" → "));
    console.log("エラー：" + (errors.length ? errors.map(x => x.error).join(" | ") : "なし"));
}
