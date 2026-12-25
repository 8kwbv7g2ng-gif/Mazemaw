// 見本5つを、本物のゲームの画面の上に組み立てて、画像にする。
// 使い方（リポジトリの一番上で）：npm run build && node Tools/style-samples/passive-look/src/run.cjs <絵の場所> <出す場所> [案の番号,…] [選んだ番号,…]　2回目の5案は SRC=../src2/samples2.ts を付ける
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../../../.."), [art, out, nos = "1,2,3,4,5", sels = "0,1,2"] = process.argv.slice(2), esbuild = require(require.resolve("esbuild", { paths: [ROOT] }));
const types = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", webp: "image/webp", png: "image/png" };
(async () =>
{
    const js = (await esbuild.build({ entryPoints: [path.resolve(__dirname, process.env.SRC || "samples.ts")], bundle: true, write: false, logLevel: "error", format: "iife" })).outputFiles[0].text;
    const web = http.createServer((q, r) => { const u = q.url.split("?")[0], p = u.startsWith("/sample/") ? path.join(art, u.slice(8)) : u === "/floor.webp" ? ROOT + "/src/client/art/bg_floor1.webp" : ROOT + "/dist" + (u === "/" ? "/index.html" : u); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[p.split(".").pop()] || "application/octet-stream" }); r.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1");
    await new Promise(k => web.once("listening", k)); fs.mkdirSync(out, { recursive: true });
    const url = "http://127.0.0.1:" + web.address().port, files = Object.fromEntries(fs.readdirSync(art).filter(f => /\.(webp|png)$/.test(f)).map(f => [f.replace(/\.\w+$/, ""), url + "/sample/" + f])); files.floor = url + "/floor.webp";
    const items = JSON.parse(fs.readFileSync(ROOT + "/data/passives.json", "utf8")).passives.filter(d => d.char === "kiri" && d.floor === 1).map(({ name, text }) => ({ name, text }));
    const b = await chromium.launch();
    await Promise.all(sels.split(",").map(async s =>
    {
        const sel = Number(s), p = await (await b.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: Number(process.env.SCALE || 2) })).newPage();
        p.on("pageerror", e => console.log("エラー", e.message));
        await p.goto(url + "/"); await p.waitForTimeout(400); await p.click("[data-act=new]", { force: true }); await p.click("[data-act=charok]", { force: true });
        if (sel >= 0) await p.locator("[data-act=pas]").nth(sel).click({ force: true });
        await p.addScriptTag({ content: js });
        for (const no of nos.split(",").map(Number))
        {
            await p.evaluate(async ([no, sel, items, files]) => { window.paintSample(no, sel, items, files); await Promise.all([...document.images].map(i => i.decode().catch(() => console.log(i.src)))); await document.fonts.ready; }, [no, sel, items, files]);
            await p.waitForTimeout(120); await p.screenshot({ path: path.join(out, no + "_" + (sel + 1) + ".png") });
        }
    }));
    await b.close(); web.close();
})();
