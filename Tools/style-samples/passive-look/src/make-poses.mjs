// 見本で使うキリの姿を作る。ゲームの骨組み（src/client/rig.ts・rigs.ts）に、見本だけの姿勢を渡して、1枚ずつ絵にする。
// 使い方（リポジトリの一番上で）：node Tools/style-samples/passive-look/src/make-poses.mjs <出す場所>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const OUT = process.argv[2] || ".", ROOT = new URL("../../../../", import.meta.url).pathname, PX = Number(process.env.PX || 3);
const entry = `
import { Rig } from "${ROOT}src/client/rig"; import { KIRI } from "${ROOT}src/client/rigs"; import parts from "${ROOT}src/client/art/kiri_rig.json";
window.pose = async (urls, base, px, view, lit, play) =>
{
    document.body.innerHTML = '<div id="stage"' + (lit ? ' data-backdrop="1"' : "") + "></div>";
    const ims = await Promise.all(urls.map(async u => { const im = new Image(); im.src = u; await im.decode(); return im; }));
    const cv = document.createElement("canvas"); cv.width = view[2] * px; cv.height = view[3] * px; cv.style.width = view[2] * 0.73 + "px"; document.getElementById("stage").append(cv);
    const rig = new Rig(cv, { ...KIRI, base: { ...KIRI.base, ...base } }, parts.parts, ims, view);
    if (play) { rig.play("attack"); for (let i = 0; i < play * 240; i++) { rig.step(1 / 240); if (i % 8 === 0) rig.draw(); } }
    rig.draw(); return cv.toDataURL("image/png");
};`;
const js = (await build({ stdin: { contents: entry, resolveDir: ROOT, loader: "ts" }, bundle: true, write: false, format: "iife", logLevel: "error" })).outputFiles[0].text;
const uri = f => "data:image/webp;base64," + readFileSync(ROOT + "src/client/art/" + f).toString("base64"), urls = [uri("kiri_rig.webp"), uri("kiri_glow.webp")];
// 姿勢（角度は度）：dash＝低く飛びこむ、leap＝宙でひざをたたむ
const DASH = { hx: 34, hy: 52, pel: 14, lean: 44, twist: -0.9, head: -34, af: 78, afe: -34, kf: -6, ab: -96, abe: -10, kb: 6, ffx: -74, ffy: -2, ffa: 36, bfx: 92, bfy: 0 };
const LEAP = { hx: 10, hy: -58, pel: -8, lean: 16, twist: 0.8, head: -10, af: 118, afe: -50, kf: 30, ab: -112, abe: -34, kb: -30, ffx: -58, ffy: -76, ffa: 48, bfx: 30, bfy: -128, bfa: -14 };
const V = [-90, -110, 520, 500];
const JOBS = { stand: [{}, true, 0], stand_glow: [{}, false, 0], flurry: [{}, false, 0.345], cross: [{}, false, 0.52], dash: [DASH, false, 0], leap: [LEAP, false, 0], dash_lit: [DASH, true, 0], leap_lit: [LEAP, true, 0], flurry_lit: [{}, true, 0.345] };
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage();
page.on("pageerror", e => console.error(e.message)); await page.addScriptTag({ content: js });
for (const [n, [base, lit, play]] of Object.entries(JOBS)) { const url = await page.evaluate(([u, b, px, v, l, p]) => window.pose(u, b, px, v, l, p), [urls, base, PX, V, lit, play]); writeFileSync(OUT + "/" + n + ".png", Buffer.from(url.split(",")[1], "base64")); }
await browser.close();
