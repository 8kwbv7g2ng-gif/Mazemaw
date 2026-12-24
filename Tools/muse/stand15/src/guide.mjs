// Muse に渡す「姿勢と服の見本」を作る。Tools/pose-guides/new15 のマネキンから、構えの案を1つずつ選び、役割ごとに3人を1枚に並べる
// 使い方：node src/guide.mjs <three@0.170.0 と esbuild が入った node_modules>   出力：1_attack.png 〜 5_luck.png と、1人ずつの位置 src/place.json
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
import { SHEETS, PICK } from "./people.mjs";
const lib = path.resolve(process.argv[2] ?? "node_modules"), here = path.dirname(fileURLToPath(import.meta.url)), out = path.dirname(here), dolls = path.resolve(out, "../../pose-guides/new15/src");
let pw; for (const d of [lib + "/", import.meta.url, path.dirname(path.dirname(process.execPath)) + "/lib/node_modules/", "/opt/node-tools/"]) try { pw = createRequire(d)("playwright"); break; } catch { /* 次の場所を試す */ }
const { buildSync } = createRequire(lib + "/")("esbuild");
const js = buildSync({ stdin: { contents: 'import {Stage,OPT} from "./doll.js";import {CAST} from "./cast.js";OPT.halo=false;window.S=new Stage();S.shade.visible=false;window.CAST=CAST;', resolveDir: dolls }, bundle: true, write: false, format: "iife", nodePaths: [lib], legalComments: "none" }).outputFiles[0].text;
const W = 2400, H = 1350, b = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage(), place = {};
p.on("pageerror", e => console.log("ERR", e.message)); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
for (const s of SHEETS) {
  const r = await p.evaluate(({ ids, pick, bg, W, H }) => {
    // 1人ずつ、はみ出さない大きさで描いて、絵のある範囲を測る。3人とも同じ縮尺で、床の高さをそろえて並べる
    const Z = 1.5, h = 1800, w = 1890, PPM = h / (2.16 * Z), figs = ids.map(id => { const c = CAST.find(c => c.id === id), o = document.createElement("canvas"), x = o.getContext("2d", { willReadFrequently: true }); o.width = w; o.height = h; x.drawImage(S.draw(c.look, { ...c.stands[(pick[id] ?? 1) - 1].p, zoom: Z, cx: 0 }, w, h), 0, 0); const a = x.getImageData(0, 0, w, h).data; let l = w, r = 0, t = h, m = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (a[(j * w + i) * 4 + 3] > 40) { l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); m = Math.max(m, j); } return { id, o, l, r, t, m }; });
    const gap = 90, floor = h * (1 - .14 / 2.16), wide = figs.reduce((n, f) => n + f.r - f.l, 0), tall = Math.max(...figs.map(f => floor - f.t)), k = Math.min((W - gap * 4) / wide, (H - 150) / tall), c = document.createElement("canvas"), x = c.getContext("2d"), pos = {};
    c.width = W; c.height = H; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = "high"; const free = (W - wide * k) / 4, base = H - 75 - Math.max(0, (H - 150 - tall * k) / 2); let at = free;
    for (const f of figs) { x.drawImage(f.o, f.l, 0, f.r - f.l, h, at, base - floor * k, (f.r - f.l) * k, h * k); pos[f.id] = [at, base - (floor - f.t) * k, at + (f.r - f.l) * k, base].map(n => Math.round(n)); at += (f.r - f.l) * k + free; }
    return { url: c.toDataURL("image/png"), pos, ppm: PPM * k };
  }, { ids: s.ids, pick: PICK, bg: s.bg, W, H });
  fs.writeFileSync(`${out}/${s.file}.png`, Buffer.from(r.url.split(",")[1], "base64")); place[s.file] = { size: [W, H], perMeter: Math.round(r.ppm), box: r.pos }; console.log(s.file, JSON.stringify(place[s.file]));
}
fs.writeFileSync(here + "/place.json", JSON.stringify(place, null, 1) + "\n"); await b.close();
