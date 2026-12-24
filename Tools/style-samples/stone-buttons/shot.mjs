// 見本を画像にする。使い方：npm run build && node Tools/style-samples/stone-buttons/shot.mjs <出す所>（playwright が入っている環境で）
import { build } from "esbuild";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PeerServer } from "peer";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../../.."), tmp = path.join(root, ".tmp/stone-buttons"), out = path.resolve(process.argv[2] || tmp);
mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
await build({ entryPoints: [path.join(here, "overlay.ts")], bundle: true, format: "iife", outfile: path.join(tmp, "overlay.js"), logLevel: "error" });
await build({ entryPoints: [path.join(here, "save.ts")], bundle: true, platform: "node", format: "esm", outfile: path.join(tmp, "save.mjs"), logLevel: "error" });
const saves = JSON.parse(execFileSync(process.execPath, [path.join(tmp, "save.mjs")], { encoding: "utf8" })), overlay = readFileSync(path.join(tmp, "overlay.js"), "utf8");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp" };
const web = http.createServer((q, r) => { const u = q.url.split("?")[0], p = path.join(root, "dist", u === "/" ? "index.html" : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); r.end(readFileSync(p)); }).listen(8197, "127.0.0.1");
PeerServer({ port: 9197, host: "127.0.0.1", path: "/", allow_discovery: false });
const browser = await chromium.launch(), F = { force: true, timeout: 4000 };

/** 1画面ぶん：開いて、その画面まで進め、0（いまのまま）〜5 の見た目で撮る */
async function scene(name, save, steps)
{
    const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
    p.on("pageerror", e => { console.error(name, e.message); process.exitCode = 1; });
    await p.addInitScript(s => { localStorage.setItem("mazemaw-name", "なまえ"); if (s) localStorage.setItem("mazemaw-save", s); }, save);
    await p.goto("http://127.0.0.1:8197/?broker=127.0.0.1:9197"); await p.evaluate(() => document.fonts.ready);
    await steps(p); await p.addScriptTag({ content: overlay }); await p.waitForTimeout(700);
    for (let n = 0; n <= 5; n++) { await p.evaluate(n => window.stoneMode(n), n); await p.waitForTimeout(60); await p.screenshot({ path: path.join(out, name + n + ".png") }); }
    await ctx.close();
}
const go = (want, to = "event") => async p => { await p.click("[data-act=resume]", F); const [x, y] = saves[want].at; await p.click(`.tile[data-x='${x}'][data-y='${y}']`, F); await p.waitForFunction(t => document.getElementById("stage").dataset.screen === t, to, { timeout: 5000 }); };
await Promise.all([
    scene("menu", "", async p => { await p.click("[data-act=menu]", F); }),
    scene("lobby", "", async p => { await p.click("[data-act=menu]", F); await p.click("[data-act=create]", F); await p.waitForFunction(() => /^[A-Z2-9]{5}$/.test(document.querySelector(".over .t")?.textContent || ""), null, { timeout: 15000 }); }),
    scene("ask", saves.shop.save, async p => { await p.click("[data-act=new]", F); }),
    scene("map", saves.shop.save, async p => { await p.click("[data-act=resume]", F); }),
    scene("shop", saves.shop.save, go("shop")),
    scene("rest", saves.rest.save, go("rest")),
    scene("battle", saves.fight.save, go("fight", "battle")),
]);
await browser.close(); web.close(); process.exit();
