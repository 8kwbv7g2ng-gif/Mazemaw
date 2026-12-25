// 見本を撮る：npm run build && node Tools/style-samples/side-look/src/run.cjs <出す場所>
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright"), http = require("node:http"), fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const out = process.argv[2] || ".tmp/side-look", scale = Number(process.env.SCALE || 2), only = process.env.ONLY?.split(",");
fs.mkdirSync(out, { recursive: true });
const pack = (src, to, extra) => execFileSync("npx", ["esbuild", path.join(__dirname, src), "--bundle", "--outfile=" + to, "--log-level=error", ...extra]);
pack("map-save.ts", ".tmp/map-save.mjs", ["--platform=node", "--format=esm"]);
pack("samples.ts", ".tmp/side-samples.js", ["--format=iife"]);
const save = n => execFileSync("node", [".tmp/map-save.mjs", String(n)]).toString().trim();
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const web = http.createServer((q, s) => { const p = "dist" + (q.url === "/" ? "/index.html" : q.url.split("?")[0]); if (!fs.existsSync(p)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); s.end(fs.readFileSync(p)); }).listen(8391);
(async () =>
{
    const b = await chromium.launch();
    await Promise.all([[3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5]].map(async ([n, look]) =>
    {
        if (only && !only.includes(n + "-" + look)) return;
        const page = await (await b.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: scale })).newPage();
        page.on("pageerror", e => console.log("ERR", e.message));
        await page.addInitScript(s => localStorage.setItem("mazemaw-save", s), save(n));
        await page.goto("http://127.0.0.1:8391/"); await page.waitForTimeout(400);
        await page.click("[data-act=resume]", { force: true }); await page.waitForTimeout(500);
        await page.addScriptTag({ path: ".tmp/side-samples.js" });
        await page.evaluate(([l]) => window.sideLook(l), [look]); await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(out, n + "-" + look + ".png") });
        await page.close();
    }));
    await b.close(); web.close();
})();
