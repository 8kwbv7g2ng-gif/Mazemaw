// 新しい立ち絵のお手本を1枚作る：待機の構えのまま、ほぼ横（敵の方）を向く。使い方：THREE_DIR=… node Tools/pose-guides/kiri-moves/src/stand.mjs
// 出力：../kiri-request/0-stand.png
import { build } from "esbuild";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
/** ユーザーが選んだ向き（2026-12-23。angles.png の5）。体と顔（度。0＝見る人の方、90＝真横） */
const BODY = 68, FACE = 74;
const here = dirname(fileURLToPath(import.meta.url));
const js = (await build({ entryPoints: [join(here, "guide.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
const png = await p.evaluate(([y, f]) => turned(y, f, 1200, 1600, 12.4, 0.02, 0.87).toDataURL("image/png").split(",")[1], [BODY, FACE]); await b.close();
writeFileSync(join(here, "../../kiri-request/0-stand.png"), Buffer.from(png, "base64"));
