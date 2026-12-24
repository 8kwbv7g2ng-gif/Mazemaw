// 案のページ・動画・一覧の画像を作る。使い方：three（0.170）を入れた node_modules の場所を書いて、THREE_DIR=… node Tools/pose-guides/kiri-moves/src/build.mjs [出力フォルダ（既定 .tmp/kiri-moves）]
// ページ（kiri-moves.html）と動画（防御などの .mp4。ffmpeg が要る）は出力フォルダへ、一覧の画像（overview_*.png）は1つ上のフォルダへ置く
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2] ?? ".tmp/kiri-moves"); mkdirSync(out, { recursive: true });
const bundle = async f => (await build({ entryPoints: [join(here, f)], bundle: true, write: false, minify: true, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const [js, pageJs] = await Promise.all([bundle("guide.ts"), bundle("page.ts")]);
writeFileSync(join(out, "kiri-moves.html"), `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>キリの動きの案（防御・被ダメージ・待機・死亡）</title>
<style>*{box-sizing:border-box}body{margin:0;background:#15121c;color:#efe6d0;font:16px/1.5 "Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif}main{max-width:1100px;margin:auto;padding:12px 12px 90px}h1{font-size:19px;margin:0 0 4px}.k{color:#b9b0a0;font-size:14px;margin:0 0 8px}
button{min-height:48px;border:1px solid #6a5f55;border-radius:10px;background:#2a2435;color:inherit;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#4a3a20;border-color:#ffb85c}:focus-visible{outline:3px solid #7fe3ff}.row{display:flex;gap:6px;margin:8px 0}.row button{flex:1}
#cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:8px}.card{padding:0 0 10px;text-align:left;display:flex;flex-direction:column;overflow:hidden;border-width:2px}.card canvas{width:100%;aspect-ratio:1;background:#ececec}.card b{padding:6px 10px 0;color:#ffb85c}.card span{padding:2px 10px 0;font-size:14px}.card[aria-pressed=true]{outline:3px solid #ffb85c}
input{width:100%;height:36px;accent-color:#ffb85c}#sum{position:fixed;left:0;right:0;bottom:0;padding:12px;background:#2a2435;border-top:1px solid #6a5f55;text-align:center;font-weight:bold}</style>
<main><h1>キリの動きの案</h1><p class="k">敵は画面の右にいます。橙＝右の手足、青＝左の手足（敵の側）。絵を押すと選べて、いちばん下に番号が出ます。</p><div class="row" id="tabs"></div><div id="cards"></div><input id="s" type="range" min="0" value="0" aria-label="時間">
<div class="row"><button id="play">止める</button><button data-v="1" aria-pressed="true">ふつう</button><button data-v="0.4">ゆっくり</button><button data-v="0.15">スロー</button></div></main><div id="sum"></div><script>${pageJs}</script></html>`);

const b = await chromium.launch();
/** 1種類（防御など）の一覧の画像と、動画 */
const one = async i =>
{
    const p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
    const sheet = await p.evaluate(k =>
    {
        const K = KINDS[k], Z = 420, L = 330, c = document.createElement("canvas"); c.width = L + Z * 4; c.height = Z * 5; const g = c.getContext("2d"); g.fillStyle = "#ececec"; g.fillRect(0, 0, c.width, c.height);
        K.moves.forEach((m, j) =>
        {
            m.draw.forEach((t, n) => { g.drawImage(shoot(m, t, Z, Z, K.cx, true), L + n * Z, j * Z); burst(g, m, t, L + n * Z, j * Z, Z); g.fillStyle = "#777"; g.font = "18px 'Noto Sans CJK JP',sans-serif"; g.fillText(`${t.toFixed(2)}秒`, L + n * Z + 12, j * Z + 28); });
            g.fillStyle = "#c25b52"; g.beginPath(); g.arc(46, j * Z + 56, 28, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText(j + 1, 46, j * Z + 67); g.textAlign = "left"; g.fillStyle = "#222"; g.font = "bold 23px 'Noto Sans CJK JP',sans-serif";
            const wrap = (s, x, y, w, h) => { let line = ""; for (const q of s) { if (g.measureText(line + q).width > w) { g.fillText(line, x, y); y += h; line = ""; } line += q; } g.fillText(line, x, y); return y + h; };
            const y = wrap(m.name, 20, j * Z + 122, L - 40, 32); g.font = "20px 'Noto Sans CJK JP',sans-serif"; g.fillStyle = "#555"; const y2 = wrap(m.note, 20, y + 6, L - 40, 30); g.fillText(`約${m.clip.len.toFixed(1)}秒${m.clip.loop ? "で1周" : ""}`, 20, y2 + 6);
            g.strokeStyle = "#cfcfcf"; g.beginPath(); g.moveTo(0, (j + 1) * Z); g.lineTo(c.width, (j + 1) * Z); g.stroke();
        });
        return { png: c.toDataURL("image/png").split(",")[1], name: K.name, key: K.key };
    }, i);
    writeFileSync(join(here, "..", `overview_${sheet.key}.png`), Buffer.from(sheet.png, "base64"));
    // 動画：2列×3段。ふつうの速さで2回、ゆっくり1回（待機は、ふつうの速さだけ）
    const [n, idle] = await p.evaluate(k =>
    {
        const K = KINDS[k], Z = 540, H = 640, c = document.createElement("canvas"); c.width = Z * 2; c.height = H * 3; const g = c.getContext("2d"), idle = !K.rest, T = idle ? 6 : Math.max(...K.moves.map(m => m.clip.len)) + K.rest;
        window.frame = f =>
        {
            const t = f / 60; g.fillStyle = "#ececec"; g.fillRect(0, 0, c.width, c.height);
            K.moves.forEach((m, j) =>
            {
                const x = j % 2 * Z, y = Math.floor(j / 2) * H + 90, q = m.clip.loop ? t % m.clip.len : Math.min(t, m.clip.len); g.drawImage(shoot(m, q, Z, Z, K.cx, true), x, y); burst(g, m, t, x, y, Z);
                g.fillStyle = "#c25b52"; g.beginPath(); g.arc(x + 44, y - 42, 27, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText(j + 1, x + 44, y - 31); g.textAlign = "left"; g.fillStyle = "#222"; g.font = "bold 28px 'Noto Sans CJK JP',sans-serif"; g.fillText(m.name, x + 84, y - 32, Z - 96);
            });
            g.strokeStyle = "#cfcfcf"; g.strokeRect(0, 0, Z, H); g.strokeRect(Z, 0, Z, H); g.strokeRect(0, H, Z, H); g.strokeRect(Z, H, Z, H); g.strokeRect(0, H * 2, Z, H); g.fillStyle = "#222"; g.font = "bold 44px 'Noto Sans CJK JP',sans-serif"; g.fillText(`${K.name}の5案`, Z + 60, H * 2 + 250); g.fillStyle = "#666"; g.font = "28px 'Noto Sans CJK JP',sans-serif"; g.fillText("敵は右にいます", Z + 60, H * 2 + 310); g.fillText("橙＝右の手足　青＝左の手足", Z + 60, H * 2 + 355);
            return c.toDataURL("image/jpeg", 0.92).split(",")[1];
        };
        return [Math.round(T * 60), idle];
    }, i);
    const step = idle ? 2 : 1, ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", idle ? "30" : "60", "-i", "-", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(out, `${i + 1}_${sheet.name}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
    const frames = []; for (let f = 0; f < n; f += step) frames.push(Buffer.from(await p.evaluate(q => frame(q), f), "base64"));
    const put = async (q, times) => { for (let r = 0; r < times; r++) if (!ff.stdin.write(q)) await new Promise(ok => ff.stdin.once("drain", ok)); };
    for (const slow of idle ? [1] : [1, 1, 3]) for (const q of frames) await put(q, slow);
    ff.stdin.end(); await new Promise((ok, ng) => ff.on("close", c => c ? ng(new Error(`ffmpeg ${c}`)) : ok())); console.log(`${sheet.name}：${frames.length}コマ`); await p.close();
};
await Promise.all([0, 1, 2, 3].map(one)); await b.close();
