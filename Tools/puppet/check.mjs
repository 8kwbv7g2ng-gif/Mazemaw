// 点検：同じ秒の、マネキン（ユーザーが選んだ動き）と、本物の絵を、上下に並べた1枚の絵を作る。ゲームには入らない
// 使い方：node Tools/puppet/check.mjs <three が入った node_modules> <出す png> <人の id> <動きの種類> <秒,秒,…> [1こまの高さ=300] [1行のこま数=6]
//   動きの種類は「attack,guard」のように、いくつでも（all＝全部）。種類ごとに秒を変えるときは、秒を / で区切る。秒を「*12」と書くと、始めから終わりまでを12こまに分ける。環境変数 ART=1 で、本物の絵だけを並べる。SKIN=2 で、2階の背景の光を当てる。ROOM=1.9 で、写す横の広さ（高さの何倍か）を変える
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, "../..");
const [lib0, out, id, kind, list, H = "300", cols = "6"] = process.argv.slice(2), lib = resolve(lib0);
const { build } = createRequire(join(ROOT, "package.json"))("esbuild"), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const def = JSON.parse(readFileSync(join(HERE, id + ".json"), "utf8")), kinds = kind === "all" ? Object.keys(def.moves) : kind.split(","), lists = list.split("/");
const entry = `import { Stage } from "./Tools/pose-guides/all20/src/doll.mjs"; import { ALL } from "./Tools/pose-guides/all20/src/all.mjs"; import { Puppet } from "./src/client/puppet"; import { ${id.toUpperCase()} as cast } from "./src/client/acts/${id}";
import moves from "./src/client/art/puppet/${id}_moves.json"; import sheet from "./src/client/art/puppet/${id}_rig.json"; import art from "./src/client/art/puppet/${id}.webp";
const im = new Image(); im.onload = () => { try { window.stage = new Stage(); window.C = ALL.find(c => c.id === "${id}"); window.make = () => new Puppet(document.createElement("canvas"), cast, sheet, moves, im); window.ok = 1; } catch (e) { console.error(e.stack); throw e; } }; im.src = art;`;
const js = (await build({ stdin: { contents: entry, resolveDir: ROOT }, bundle: true, write: false, format: "iife", loader: { ".webp": "dataurl" }, nodePaths: [lib], logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage();
let bad = false; page.on("pageerror", e => { bad = true; console.log("NG  " + (e.stack ?? e.message).slice(0, 600)); }); page.on("console", m => { if (m.type() === "error" || m.type() === "warning") console.log(m.text().slice(0, 600)); });
await page.setContent(`<body>${process.env.SKIN ? `<div id="stage" data-backdrop="${process.env.SKIN}"></div>` : ""}</body>`); await page.addScriptTag({ content: js });
for (let i = 0; i < 100 && !bad && !await page.evaluate("window.ok"); i++) await page.waitForTimeout(100);
if (bad) { await browser.close(); process.exit(1); }
const png = await page.evaluate(({ jobs, H, cols, only, room }) =>
{
    const all = jobs.map(one), sum = document.createElement("canvas"); sum.width = Math.max(...all.map(q => q.width)); sum.height = all.reduce((n, q) => n + q.height, 0); let top = 0;
    for (const q of all) { sum.getContext("2d").drawImage(q, 0, top); top += q.height; }
    return sum.toDataURL("image/png");
    function one({ kind, own, list })
    {
    const m = window.C.moves.find(q => (q.k === kind || q.k + q.v === kind) && (!own.v || q.v === own.v)), s = window.C.cm / 170, p = window.make(), len = p.data.moves[kind].len, from = own.from ?? 0;
    const secs = list.startsWith("*") ? Array.from({ length: Number(list.slice(1)) }, (_, i) => len * i / (Number(list.slice(1)) - 1)) : list.split(",").map(Number);
    const zoom = (m.zoom ?? 1) * (window.C.zoom ?? 1), high = 2.6 * zoom, w = Math.round(H * (room || (m.wide ? 1.6 : 1.2))), cx = m.cx ?? (m.wide ? 0.42 : 0), rows = Math.ceil(secs.length / cols), each = only ? 1 : 2;
    const sheet = document.createElement("canvas"), g = sheet.getContext("2d"); sheet.width = cols * w; sheet.height = rows * (each * H + 6); g.fillStyle = "#222"; g.fillRect(0, 0, sheet.width, sheet.height); g.font = "12px sans-serif";
    // 本物の絵も、マネキンと同じ範囲（床から 0.385m 下まで）を写す
    const view = [p.origin + (cx - high * w / H / 2) * 175.7, p.floor - (high - 0.385 * zoom) * 175.7, high * w / H * 175.7, high * 175.7];
    p.frame = () => {}; p.view = view; p.canvas.width = w * 2; p.canvas.height = H * 2; p.canvas.dataset.small = ""; document.body.append(p.canvas); p.canvas.style.cssText = "position:absolute;width:" + view[2] * 111 / 260 + "px"; p.relight.body = [(p.cast.tall[0] - view[1]) / view[3], (p.cast.tall[1] - view[1]) / view[3]];
    const foe = m.foe ? [{ x: p.origin + (m.foe + 0.0) * 175.7, y: p.floor - 1.08 * 175.7, foot: p.floor, half: 0.18 * 175.7 }] : [];
    p.play(kind, foe); window.stage.begin(window.C, m); void s;
    let t = 0;
    secs.forEach((sec, i) =>
    {
        while (t < sec - 1e-6) { const dt = Math.min(1 / 240, sec - t); p.step(dt); t += dt; }
        const x = i % cols * w, y = Math.floor(i / cols) * (each * H + 6);
        if (!only) g.drawImage(window.stage.frame(sec + from, w * 2, H * 2, { cx }), x, y, w - 2, H);
        p.draw(); g.fillStyle = "#8c8494"; g.fillRect(x, y + (each - 1) * H, w - 2, H); g.fillStyle = "#6d6478"; g.fillRect(x, y + (each - 1) * H + H * (1 - 0.385 / 2.6), w - 2, H * 0.385 / 2.6);
        g.drawImage(p.canvas, x, y + (each - 1) * H, w - 2, H); g.fillStyle = "#fff"; g.fillText((i ? "" : kind + " ") + sec.toFixed(2), x + 4, y + 14);
    });
    p.canvas.remove(); return sheet;
    }
}, { jobs: kinds.map((k, i) => ({ kind: k, own: def.moves[k], list: lists[i] ?? lists[0] })), H: Number(H), cols: Number(cols), only: !!process.env.ART, room: Number(process.env.ROOM ?? 0) });
await browser.close();
mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, Buffer.from(png.split(",")[1], "base64")); console.log(out);
