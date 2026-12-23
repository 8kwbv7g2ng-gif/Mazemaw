// 一覧（overview.png）と動画（motions.mp4）を作る。
// 使い方：three@0.170 と esbuild を入れた作業フォルダで、node render.mjs <まとめた main.js> <出力先> [still]
import { createRequire } from "node:module"; import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright"), [, , bundle, out, still] = process.argv, FPS = 30, SLOW = .3;
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), g = await b.newPage();
g.on("pageerror", e => console.error("エラー:", e.message));
await g.setContent("<body></body>"); await g.addScriptTag({ content: readFileSync(bundle, "utf8") });
const info = await g.evaluate(() => window.info), shot = (m, t, w, h) => g.evaluate(a => window.shot(...a), [m, t, w, h]);
const head = (n, name) => `<b>${n}　${name}</b>`, css = `*{margin:0;box-sizing:border-box}body{background:#ececec;font-family:IPAGothic,sans-serif;color:#222}b{display:block;background:#2e2838;color:#f0b45c;font-weight:400}`;
const page = await b.newPage();
// 一覧
const W = 300, H = 240, cols = Math.max(...info.map(m => m.keys.length)); let rows = "";
for (const [i, m] of info.entries()) { rows += head(i + 1, m.name) + `<div class=r>`; for (const [t, n] of m.keys) rows += `<figure><img src="${await shot(i, t, W, H)}"><i>${n}${Math.abs(t - m.hit) < .001 ? (n.includes("当た") ? "" : "（当たり）") : ""}</i><s>${t.toFixed(2)}秒</s></figure>`; rows += "</div>"; }
await page.setViewportSize({ width: W * cols, height: 800 });
await page.setContent(`<style>${css}b{font-size:26px;padding:6px 14px;height:44px}.r{display:flex}figure{position:relative;width:${W}px;height:${H}px}img{display:block}i{position:absolute;left:10px;top:6px;font-style:normal;font-size:20px}s{position:absolute;left:10px;bottom:4px;text-decoration:none;font-size:15px;color:#666}</style>${rows}`);
await page.screenshot({ path: join(out, "overview.png"), fullPage: true });
// 動画：1案ずつ、ふつうの速さで2回、ゆっくりで1回
if (!still) {
  const dir = join(out, "_frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir); let n = 0;
  await page.setViewportSize({ width: 960, height: 720 });
  await page.setContent(`<style>${css}b{font-size:34px;height:60px;padding:11px 18px}img{display:block;width:960px;height:660px}i{position:absolute;right:20px;top:14px;font-style:normal;font-size:26px;color:#fff}</style><b></b><i></i><img>`);
  for (const [i, m] of info.entries()) for (const slow of [0, 0, 1]) {
    const v = slow ? SLOW : 1, total = Math.round((m.len / v + .35) * FPS);
    for (let f = 0; f < total; f++) { const src = await shot(i, Math.min(m.len, f / FPS * v), 960, 660);
      await page.evaluate(async ([s, h, l]) => { document.querySelector("b").textContent = h; document.querySelector("i").textContent = l; const im = document.querySelector("img"); im.src = s; await im.decode(); }, [src, `${i + 1}　${m.name}`, slow ? "ゆっくり" : "ふつうの速さ"]);
      await page.screenshot({ path: join(dir, String(n++).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 }); }
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", join(dir, "%05d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-movflags", "+faststart", join(out, "motions.mp4")].map(String)); rmSync(dir, { recursive: true });
}
await b.close();
