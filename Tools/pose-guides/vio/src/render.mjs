// マネキンの一覧・動画・Muse に渡す見本を作る。
// 使い方：three@0.170 と esbuild を入れた作業フォルダで main.js をまとめ、node render.mjs <まとめたファイル> <出力先> <ideas|motions|idle|angles|lays> [sheet] [film] [guide] [duo] [pair] [grid]
import { createRequire } from "node:module"; import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { join } from "node:path"; import { SHEETS, PLAY, OLD } from "./guides.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"), [, , bundle, out, group, ...what] = process.argv, FPS = 30, SLOW = .3, JOBS = 4;
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async () => { const p = await b.newPage(); p.on("pageerror", e => { console.error("エラー:", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: readFileSync(bundle, "utf8") }); return p; };
const g = await open(), info = await g.evaluate(n => window.groups[n], group), page = await b.newPage();
const css = `*{margin:0;box-sizing:border-box}body{background:#ececec;font-family:IPAGothic,sans-serif;color:#222}b{display:block;background:#2e2838;color:#f0b45c;font-weight:400;font-size:26px;padding:6px 14px;height:44px}.r{display:flex}figure{position:relative}img{display:block}i{position:absolute;left:10px;top:6px;font-style:normal;font-size:20px}s{position:absolute;left:10px;bottom:4px;text-decoration:none;font-size:15px;color:#666}`;
const save = async (name, w, body) => { await page.setViewportSize({ width: w, height: 600 }); await page.setContent(`<style>${css}</style>${body}`); await page.screenshot({ path: join(out, name), fullPage: true }); };
// 姿勢の一覧
if (what.includes("sheet")) {
  const W = 300, H = 240, cols = Math.max(...info.map(m => m.keys.length)); let rows = "";
  for (const [i, m] of info.entries()) { rows += `<b>${i + 1}　${m.name}</b><div class=r>`; for (const [t, n] of m.keys) rows += `<figure><img src="${await g.evaluate(a => window.shot(...a), [m.i, t, W, H])}"><i>${n}${Math.abs(t - m.hit) < .001 && t > 0 && !n.includes("当た") ? "（当たり）" : ""}</i><s>${t.toFixed(2)}秒</s></figure>`; rows += "</div>"; }
  await save(`${group}.png`, W * cols, rows);
}
// 動画：1つずつ、ふつうの速さとゆっくり。くり返す動き（待機）は、ふつうの速さで2周。idle（待機だけ）は、人を大きく映す
if (what.includes("film")) {
  const dir = join(out, `_${group}`), jobs = [], SIZE = group === "idle" ? [720, 900] : [960, 720]; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  for (const [i, m] of info.entries()) for (const slow of m.loop ? [0, 0] : [0, 0, 1]) { const v = slow ? SLOW : 1, total = Math.round(m.loop ? m.len * FPS : ((m.len + m.pre) / v + m.stay) * FPS);
    for (let f = 0; f < total; f++) jobs.push([jobs.length, [m.i, Math.min(m.len, f / FPS * v - m.pre), ...SIZE, `${i + 1}　${m.name}`, group === "idle" ? "" : slow ? "ゆっくり" : "ふつうの速さ"]]); }
  await Promise.all(Array.from({ length: JOBS }, async (_, j) => { const p = await open(); if (group === "idle") await p.evaluate(() => window.plain(0, 1.0, 7.9)); for (let q = j; q < jobs.length; q += JOBS) writeFileSync(join(dir, String(jobs[q][0]).padStart(5, "0") + ".jpg"), Buffer.from((await p.evaluate(a => window.film(...a), jobs[q][1])).split(",")[1], "base64")); }));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-movflags", "+faststart", join(out, `${group}.mp4`)].map(String)); rmSync(dir, { recursive: true });
}
// Muse に渡す見本：人数と大きさは guides.mjs の SHEETS。並びは左上から右へ。目印と床は消す。大きさは Muse の絵と同じ 2048×1152（key だけ縦長）
if (what.includes("guide")) {
  for (const [name, { cols, rows, cells, x, y, m: metre, w: W = 2048, h: H = 1152 }] of Object.entries(SHEETS)) { const w = Math.floor(W / cols), h = H / rows; await g.evaluate(a => window.plain(...a), [x, y, h / (2 * Math.tan(8 * Math.PI / 180) * metre)]); let body = `<div style="width:${W}px;height:${H}px;overflow:hidden">`;
    for (const [m, t] of cells) body += `<img style="float:left${cells.indexOf(cells.find(c => c[0] === m && c[1] === t)) % cols === 0 && W % cols ? ";margin-left:1px" : ""}" src="${await g.evaluate(a => window.shot(...a), [info[m].i, t, w, h])}">`;
    await save(`${name}.png`, W, body + "</div>"); }
}
// 比べ動画：前の16コマと、今のコマ数
if (what.includes("duo")) {
  const dir = join(out, "_duo"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir); let n = 0; const map = L => L.map(([a, m, t]) => [a, info[m].i, t]), jobs = [];
  for (const [i, m] of info.entries()) for (const slow of m.loop ? [0, 0] : [0, 0, 1]) { const v = slow ? SLOW : 1, total = Math.round((m.loop ? m.len : (m.len / v + .5)) * FPS), cnt = L => new Set(L.map(x => x[1] + "/" + x[2])).size;
    for (let f = 0; f < total; f++) jobs.push([n++, [map(OLD[i]), map(PLAY[i]), Math.min(m.len, f / FPS * v), `${i + 1}　${m.name}`, slow ? "ゆっくり" : "ふつうの速さ", `前の案（${cnt(OLD[i])}コマ）`, `今回（${cnt(PLAY[i])}コマ）`]]); }
  await Promise.all(Array.from({ length: JOBS }, async (_, j) => { const p = await open(); for (let q = j; q < jobs.length; q += JOBS) writeFileSync(join(dir, String(jobs[q][0]).padStart(5, "0") + ".jpg"), Buffer.from((await p.evaluate(a => window.duo(...a), jobs[q][1])).split(",")[1], "base64")); }));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "28", "-movflags", "+faststart", join(out, "frames.mp4")].map(String)); rmSync(dir, { recursive: true });
}
// 攻撃の比べ動画：左＝Muse に頼む絵だけ、右＝間の形を足してなめらかにしたあとの目標（1コマ＝1/30秒）
if (what.includes("pair")) {
  const dir = join(out, "_pair"), m = info[1], jobs = [], L = PLAY[1].map(([a, k, t]) => [a, info[k].i, t]); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  for (const slow of [0, 0, 1]) { const v = slow ? SLOW : 1, total = Math.round((m.len / v + .6) * FPS);
    for (let f = 0; f < total; f++) { const t = Math.min(m.len, f / FPS * v); jobs.push([jobs.length, [L, [[0, m.i, t]], t, m.name, slow ? "ゆっくり" : "ふつうの速さ", "描いてもらう絵だけ（8枚）", "間の形を足したあと（目標）", true]]); } }
  await Promise.all(Array.from({ length: JOBS }, async (_, j) => { const p = await open(); for (let q = j; q < jobs.length; q += JOBS) writeFileSync(join(dir, String(jobs[q][0]).padStart(5, "0") + ".jpg"), Buffer.from((await p.evaluate(a => window.duo(...a), jobs[q][1])).split(",")[1], "base64")); }));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-movflags", "+faststart", join(out, "attack.mp4")].map(String)); rmSync(dir, { recursive: true });
}
// 候補の比べ（angles＝広げる角度、lays＝倒し具合）：広げて読んでいる姿勢の画像と、つかんでからしまうまでの動画（2回）
if (what.includes("grid")) {
  const dir = join(out, `_${group}`), L = info.map(m => [m.i, m.name]), n = 11.8 * FPS, CAM = [.05, 1.35, 4.6]; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  const put = async (p, file, t) => writeFileSync(file, Buffer.from((await p.evaluate(a => window.grid(...a), [L, t, 480])).split(",")[1], "base64"));
  await Promise.all(Array.from({ length: JOBS }, async (_, j) => { const p = await open(); await p.evaluate(a => window.plain(...a), CAM); if (!j) await put(p, join(out, `${group}.jpg`), 9.4); for (let q = j; q < n; q += JOBS) await put(p, join(dir, String(q).padStart(5, "0") + ".jpg"), 2.2 + q / FPS); }));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-stream_loop", 1, "-framerate", FPS, "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-movflags", "+faststart", join(out, `${group}.mp4`)].map(String)); rmSync(dir, { recursive: true });
}
await b.close();
