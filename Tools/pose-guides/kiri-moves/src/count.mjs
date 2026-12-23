// 絵が最低何枚いるかを数えて、表で出す（数え方は count.ts）。使い方：THREE_DIR=… node Tools/pose-guides/kiri-moves/src/count.mjs
import { build } from "esbuild";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
/** 選ばれた動きと、お手本に描いた瞬間（秒）。kind・move は moves.ts の並び（0から） */
const LIST = [
    { name: "待機", kind: 2, move: 4, now: [0, 0.86, 1.0, 1.36] }, { name: "防御", kind: 0, move: 0, now: [0.09, 0.145, 0.2, 0.27] }, { name: "被ダメージ", kind: 1, move: 0, now: [0.07, 0.16, 0.24, 0.33] },
    { name: "死亡", kind: 3, move: 3, now: [0.24, 0.4, 0.66, 1.3, 0.333, 0.5, 0.6, 0.8] }, { name: "3連撃", now: [0.13, 0.21, 0.29, 0.36, 0.44, 0.51, 0.54, 0.65, 0.73, 0.77, 0.9, 1.04] },
    { name: "防御（横向き。立ち絵＋お手本4枚）", kind: 4, move: 5, now: [0, 0.09, 0.145, 0.2, 0.27] },
];
const js = (await build({ entryPoints: [join(dirname(fileURLToPath(import.meta.url)), "count.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), rows = await Promise.all(LIST.map(async (m, i) =>
{
    const p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
    const [r, left] = await p.evaluate(([l, i]) => [count(l, i, true), rest(l, i)], [LIST, i]);
    return `${m.name}：全部で${r.frames}コマ（60コマ/秒）。お手本 ${m.now.length}枚\n  いちばん少ない枚数：${Object.entries(r.need).map(([n, q]) => `${n} ${q.length}枚`).join("、")}\n  お手本で足りない瞬間：${left.length}コマ ${left.map(q => `${q.t}秒(${q.where} ${q.e})`).join(" ")}`;
}));
await b.close(); console.log(rows.join("\n"));
