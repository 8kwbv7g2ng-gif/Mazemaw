// 骨組みキャラの動きを、画像の一覧と数字で点検する。
// 使い方：node tools/motion-check.mjs kiri attack [出力先のフォルダ]   （playwright が入っている環境で。CI には含めない）
// 出力：<動き>.png（こまの一覧。上＝絵、下＝影だけ）と、足のすべり・両手の重なり・急な飛び・戻りのずれ
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const [id = "kiri", motion = "attack", out = "/tmp/motion-check"] = process.argv.slice(2);
const FPS = 60, SHOTS = 12, SIZE = 300;
const FLOOR = 3, SLIP = 6, NEAR = 22, JUMP = 60;      // 床から何まで「着いている」とみなすか、許すすべり、手の重なり、1こまで動いてよい距離（絵の座標）

const entry = `import { Rig } from "./src/client/rig"; import * as S from "./src/client/rigs"; import d from "./src/client/art/${id}_rig.json"; import a from "./src/client/art/${id}_rig.webp"; import b from "./src/client/art/${id}_glow.webp";
const load=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=u});
(async()=>{const c=document.createElement("canvas");c.width=c.height=${SIZE * 2};window.rig=new Rig(c,S[${JSON.stringify(id.toUpperCase())}],d.parts,[await load(a),await load(b)],[-60,-60,480,480]);window.ok=1})();`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, loader: { ".webp": "dataurl" }, logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch(), page = await browser.newPage();
page.on("pageerror", e => { console.log("NG  " + e.message); process.exitCode = 1; });
await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); await page.waitForFunction("window.ok");
const r = await page.evaluate(({ motion, FPS, SHOTS, SIZE }) =>
{
    const rig = window.rig, m = rig.spec.motions[motion], n = Math.round(m.len * FPS), cols = SHOTS / 2;
    const sheet = document.createElement("canvas"); sheet.width = cols * SIZE; sheet.height = 4 * SIZE;
    const g = sheet.getContext("2d"); g.fillStyle = "#1e1a24"; g.fillRect(0, 0, sheet.width, sheet.height); g.font = "16px sans-serif";
    const tmp = document.createElement("canvas"); tmp.width = tmp.height = SIZE; const h = tmp.getContext("2d");
    const end = k => { const p = rig.curves[k].pos; return [...p[p.length - 1]]; };
    const read = () => ({ ff: end("leg-front"), bf: end("leg-back"), hf: end("arm-front"), hb: end("arm-back") });
    const rows = [{ t: 0, ...read() }], at = new Set(Array.from({ length: SHOTS }, (_, i) => Math.round(i * n / (SHOTS - 1))));
    let shot = 0; rig.play(motion);
    for (let i = 0; i <= n; i++)
    {
        if (i) { for (let k = 0; k < 4; k++) rig.step(1 / FPS / 4); rows.push({ t: i / FPS, ...read() }); }
        if (!at.has(i)) continue;
        rig.draw();
        const x = shot % cols * SIZE, y = Math.floor(shot / cols) * 2 * SIZE;
        g.drawImage(rig.canvas, x, y, SIZE, SIZE);
        h.globalCompositeOperation = "source-over"; h.clearRect(0, 0, SIZE, SIZE); h.drawImage(rig.canvas, 0, 0, SIZE, SIZE); h.globalCompositeOperation = "source-in"; h.fillStyle = "#e8dcc0"; h.fillRect(0, 0, SIZE, SIZE);
        g.drawImage(tmp, x, y + SIZE); g.fillStyle = "#ffb85c"; g.fillText((i / FPS).toFixed(2) + "秒", x + 8, y + 22); shot++;
    }
    return { rows, hit: m.hit ?? null, len: m.len, png: sheet.toDataURL("image/png") };
}, { motion, FPS, SHOTS, SIZE });
await browser.close();
mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${motion}.png`, Buffer.from(r.png.split(",")[1], "base64"));

const note = (ok, s) => console.log((ok ? "OK  " : "注意 ") + s), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
console.log(`${id} / ${motion}：${r.len}秒、当たるまで ${r.hit ?? "なし"}秒`);
if (r.hit !== null) note(r.hit <= 0.35, "押してから当たるまで 0.35 秒以内");
for (const [k, name] of [["ff", "左に見える足"], ["bf", "右に見える足"]])
{
    const floor = r.rows[0][k][1]; let slip = 0, worst = 0, when = 0;
    r.rows.forEach((q, i) => { const p = r.rows[i - 1]; if (!p || floor - q[k][1] > FLOOR || floor - p[k][1] > FLOOR) return; const v = Math.abs(q[k][0] - p[k][0]); slip += v; if (v > worst) { worst = v; when = q.t; } });
    note(slip <= SLIP, `${name}が床に着いたまま動いた距離 ${slip.toFixed(0)}` + (slip > SLIP ? `（一番ひどいのは ${when.toFixed(2)}秒）` : ""));
}
const near = r.rows.filter(q => d(q.hf, q.hb) < NEAR);
note(!near.length, "両手が重ならない" + (near.length ? `：${near[0].t.toFixed(2)}〜${near[near.length - 1].t.toFixed(2)}秒で重なる` : ""));
for (const [k, name] of [["hf", "左に見える手"], ["hb", "右に見える手"]])
{
    const i = r.rows.reduce((b, q, i) => i && d(q[k], r.rows[i - 1][k]) > (b ? d(r.rows[b][k], r.rows[b - 1][k]) : 0) ? i : b, 0), v = d(r.rows[i][k], r.rows[i - 1][k]);
    note(v <= JUMP, `${name}の、1こまで一番大きい動き ${v.toFixed(0)}（${r.rows[i].t.toFixed(2)}秒）`);
}
const last = r.rows[r.rows.length - 1]; note(["ff", "bf", "hf", "hb"].every(k => d(last[k], r.rows[0][k]) < 12), "最後に構えへ戻る");
console.log(`画像：${out}/${motion}.png（必ず目で見る）`);
