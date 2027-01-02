// ひと目で見る並べ絵（floor1.webp〜floor3.webp と bosses.webp）を作る。使い方：node Tools/style-samples/foe-look/src/sheet.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const ROOT = new URL("../", import.meta.url), D = JSON.parse(readFileSync(new URL("foes.json", ROOT), "utf-8"));
const img = id => "data:image/webp;base64," + readFileSync(new URL("img/" + id + ".webp", ROOT)).toString("base64"), STAGE = ["#8a6a55,#5b4b52 46%,#352d3d", "#64897a,#485a61 46%,#2d303d", "#94606a,#634654 46%,#382c3c"], ACC = ["#ffb85c", "#9fdcb6", "#f5a49b"];
const cell = (e, f, tag) => `<div class="c"><div class="p" style="background:radial-gradient(120% 110% at 26% 22%,${STAGE[f]})"><img src="${img(e.id)}"></div><b>${e.name}</b><span>${e.power}</span>${tag ? `<i>${tag}</i>` : ""}</div>`;
const page0 = (title, body, cols) => `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Yusei+Magic&family=Zen+Maru+Gothic:wght@500;700&display=block"><style>
body{margin:0;width:1500px;background:#1e1a24;color:#efe6d0;font:500 22px/1.35 "Zen Maru Gothic",sans-serif;padding:34px 36px 40px;box-sizing:border-box}h1{font:400 50px/1.2 "Yusei Magic";color:#e8dcc0;margin:0 0 10px}h2{font:400 32px/1.2 "Yusei Magic";margin:30px 0 12px}
.g{display:grid;grid-template-columns:repeat(${cols},1fr);gap:16px}.c{background:#2f2838;border-radius:16px 12px 18px 11px;overflow:hidden;padding-bottom:12px;display:grid;justify-items:center;text-align:center}.p{width:100%;height:${cols === 3 ? 350 : 214}px;display:flex;align-items:flex-end;justify-content:center;padding:14px 12px 10px;box-sizing:border-box;margin-bottom:8px}.p img{max-width:100%;max-height:100%;object-fit:contain}
b{font:400 ${cols === 3 ? 34 : 28}px/1.3 "Yusei Magic";color:#e8dcc0}span{color:#ffb85c}i{font-style:normal;color:#c3b9a8;font-size:20px}</style><h1>${title}</h1>${body}`;
const sheets = D.floors.map((f, n) => ["floor" + f.floor, page0(`${f.floor}階 ${f.name}　ふつうの敵30体の案`, f.groups.map((g, i) => `<h2 style="color:${ACC[n]}">${g.name}</h2><div class="g">${f.foes.filter(e => e.group === i).map(e => cell(e, n)).join("")}</div>`).join(""), 5)]);
sheets.push(["bosses", page0("ボス9体の案", D.floors.map((f, n) => `<h2 style="color:${ACC[n]}">${f.floor}階 ${f.name}</h2><div class="g">${f.bosses.map(e => cell(e, n, e.kind)).join("")}</div>`).join(""), 3)]);

const browser = await chromium.launch();
try
{
    await Promise.all(sheets.map(async ([name, html]) =>
    {
        const p = await browser.newPage({ viewport: { width: 1500, height: 1000 } }); await p.setContent(html, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready);
        const png = (await p.screenshot({ fullPage: true })).toString("base64");
        const url = await p.evaluate(async s => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.84); }, png);
        const data = Buffer.from(url.split(",")[1], "base64"); writeFileSync(new URL(name + ".webp", ROOT), data); console.log(name, Math.round(data.length / 1024) + "KB");
    }));
}
finally { await browser.close(); }
