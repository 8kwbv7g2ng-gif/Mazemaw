// 報酬画面の案5つを、本物の画面の上に描いて、画像にする。
// 使い方（リポジトリの一番上で）：npm run build && node Tools/style-samples/reward-look/src/run.cjs <出す場所> [案の番号,…]
//   1〜5 は1回目の案（reward.ts）、A〜E と open は2回目の案（list.ts：1つずつ押して受け取る流れ）
//   save.json は、ご褒美を選んでいる最中のセーブ（版7）
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../../../.."), [out, only] = process.argv.slice(2);
const esbuild = require(require.resolve("esbuild", { paths: [ROOT] }));
const NAMES = ["倒した場所でひろう", "迷宮の口", "夜の古地図に書きとめる", "壁のくぼみ", "たき火のそばで広げる"], LOOT = { coin: 10, relic: "古い護符", text: "戦闘のはじめに、守りが5ある" };
const LIST = { A: "A　石の口", B: "B　地図のきれはし", C: "C　牙のすその旗", D: "D　あばら骨", E: "E　床に落ちた物", open: "「カードを1枚えらぶ」を押したあと（A〜E 共通）" };
const types = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", webp: "image/webp" };
(async () =>
{
    // 地図の窓を、報酬画面の広さに広げて使う（ゲームのコードは変えない）。2つめの置きかえは、門の上の牙が消えているのを出すため（弧を0等分して場所が数にならない）
    const wide = { name: "wide", setup(b) { b.onLoad({ filter: /mapsheet\.ts$/ }, a => ({ contents: fs.readFileSync(a.path, "utf8").replace("{ x: 154, y: 66, w: 492, h: 336 }", "{ x: 14, y: 66, w: 772, h: 342 }").replace("158, t, t, 0)", "158, t, t, 1)"), loader: "ts" })); } };
    const js = (await esbuild.build({ entryPoints: [path.join(__dirname, "list.ts")], bundle: true, write: false, logLevel: "error", format: "iife", plugins: [wide] })).outputFiles[0].text;
    const web = http.createServer((q, r) => { const u = q.url.split("?")[0], p = u.startsWith("/art/") ? ROOT + "/src/client" + u : ROOT + "/dist" + (u === "/" ? "/index.html" : u); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[p.split(".").pop()] || "application/octet-stream" }); r.end(fs.readFileSync(p)); }).listen(0, "127.0.0.1");
    await new Promise(k => web.once("listening", k));
    const b = await chromium.launch(), text = fs.readFileSync(path.join(__dirname, "save.json"), "utf8");
    const shot = async (n, open, file, label) =>
    {
        const p = await (await b.newContext({ viewport: { width: 800, height: 494 }, deviceScaleFactor: Number(process.env.SCALE || 2) })).newPage();
        p.on("pageerror", e => console.log("エラー", n, e.message));
        await p.addInitScript(s => localStorage.setItem("mazemaw-save", s), text);
        await p.goto("http://127.0.0.1:" + web.address().port + "/"); await p.click("[data-act=resume]"); await p.addScriptTag({ content: js });
        await p.evaluate(([n, l, o]) => typeof n === "string" ? window.paintList("ABCDE".indexOf(n) + 1 || 6, l) : window.paint(n, l, o), [n, LOOT, open]);
        await p.evaluate(t => { document.body.style.alignItems = "flex-end"; document.body.insertAdjacentHTML("beforeend", '<div style="position:fixed;left:0;top:0;width:100%;height:44px;line-height:44px;padding:0 16px;font:20px/44px var(--font-head);color:var(--dark);background:var(--gold)">' + t + "</div>"); return document.fonts.ready; }, label);
        await p.waitForTimeout(150); await p.screenshot({ path: path.join(out, file) }); console.log(file);
    };
    const want = only ? only.split(",").map(s => Number(s) || s) : [1, 2, 3, 4, 5];
    await Promise.all([...want.map(n => shot(n, true, n + ".png", LIST[n] ?? "案" + n + "　" + NAMES[n - 1])), ...(want.includes(4) ? [shot(4, false, "4_closed.png", "案4　壁のくぼみ（レリックが無いとき：扉は閉じたまま）")] : [])]);
    await b.close(); web.close();
})();
