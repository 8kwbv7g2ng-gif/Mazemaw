// 見本の画像（guide_A〜C.png と overview.png）を作る。使い方：three（0.170）を入れた node_modules の場所を書いて、THREE_DIR=… node Tools/pose-guides/kiri-combo/src/build.mjs
import { build } from "esbuild";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), js = (await build({ entryPoints: [join(here, "main.ts")], bundle: true, write: false, format: "iife", loader: { ".webp": "dataurl" }, nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; });
await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
const make = (ids, cols, w, h, label) => p.evaluate(async ([ids, cols, w, h, label]) =>
{
    const c = document.createElement("canvas"); c.width = cols * w; c.height = Math.ceil(ids.length / cols) * h; const g = c.getContext("2d");
    for (const [n, i] of ids.entries())
    {
        const im = new Image(); im.src = shot(i, w, h); await im.decode(); const x = n % cols * w, y = Math.floor(n / cols) * h; g.drawImage(im, x, y);
        if (label) { g.fillStyle = "#c25b52"; g.beginPath(); g.arc(x + 38, y + 38, 24, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.fillText(n + 1, x + 38, y + 47); g.textAlign = "left"; g.fillStyle = "#222"; g.font = "26px 'Noto Sans CJK JP',sans-serif"; g.fillText(names[i], x + 74, y + 47); }
    }
    return c.toDataURL("image/png").split(",")[1];
}, [ids, cols, w, h, label]);
const out = join(here, ".."), save = (n, s) => writeFileSync(join(out, n), Buffer.from(s, "base64"));
for (const [n, ids] of Object.entries({ A: [1, 2, 3, 4], B: [5, 6, 12, 7], C: [8, 9, 10, 11] })) save(`guide_${n}.png`, await make(ids, 2, 1000, 560, false));
save("overview.png", await make([1, 2, 3, 4, 5, 6, 12, 7, 8, 9, 10, 11], 4, 500, 500, true));
await b.close();
