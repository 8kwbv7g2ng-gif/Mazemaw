// パッシブの紋章の絵を作る（階のはじめに選ぶ画面。src/client/crest.ts が使う）。形は tools/crest-art/shapes.mjs、金属の質感は tools/crest-art/relief.py（numpy と Pillow が要る）。
// 使い方：node tools/make-crest-art.mjs [id,…]   id を書くと、その紋章だけ作り直す。MASK=1 で、形だけを .tmp/crest/ に出して止まる
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { CRESTS } from "./crest-art/shapes.mjs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const OUT = "src/client/art/crests", TMP = ".tmp/crest", N = 920, SIZE = 460, BOX = { w: 216, h: 198 };      // BOX＝230 の枠の中で、形をおさめる大きさ（どの紋章も同じ大きさに見えるように）
const ids = process.argv[2] ? process.argv[2].split(",") : Object.keys(CRESTS);
mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });

const browser = await chromium.launch();
await Promise.all([0, 1, 2, 3].map(async w =>
{
    const page = await browser.newPage({ viewport: { width: N, height: N } });
    for (const id of ids.filter((_, i) => i % 4 === w))
    {
        const shape = CRESTS[id](), html = (t, size) => `<body style="margin:0;background:#000"><canvas></canvas><svg style="position:absolute;left:0;top:0" width="${size}" height="${size}" viewBox="-115 -115 230 230" xmlns="http://www.w3.org/2000/svg"><g transform="${t}">${shape}</g></svg>`;
        // 白い所だけの大きさを測って、枠のまん中に、いっぱいの大きさで置く（黒いすきまは数えない）
        const [x0, y0, x1, y1] = await (async () =>
        {
            await page.setContent(html("scale(0.7)", N));
            const png = (await page.screenshot()).toString("base64");
            return page.evaluate(async ([png, N]) =>
            {
                const im = new Image(); im.src = "data:image/png;base64," + png; await im.decode(); const c = new OffscreenCanvas(N, N), g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, N, N).data; let a = N, b = N, e = 0, f = 0;
                for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4] > 128) { a = Math.min(a, x); b = Math.min(b, y); e = Math.max(e, x); f = Math.max(f, y); }
                return [a, b, e, f].map(v => (v / N * 230 - 115) / 0.7);
            }, [png, N]);
        })();
        const k = Math.min(BOX.w / (x1 - x0), BOX.h / (y1 - y0));
        await page.setContent(html(`scale(${k}) translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})`, N)); await page.screenshot({ path: `${TMP}/${id}.png` });
    }
}));
await browser.close();
if (process.env.MASK) process.exit(0);
await Promise.all([0, 1, 2, 3].map(w => ids.filter((_, i) => i % 4 === w)).filter(l => l.length).map(l => new Promise((ok, no) => spawn("python3", ["tools/crest-art/relief.py", TMP, OUT, String(SIZE), ...l], { stdio: "inherit" }).on("exit", c => c ? no(new Error("relief.py が失敗しました")) : ok()))));
// 中身のしるし。URL に付けて、描き直したときに古い絵が残らないようにする（カードの絵と同じ）
const index = {};
for (const f of readdirSync(OUT).filter(f => f.endsWith("_iron.webp")).sort()) { const id = f.replace("_iron.webp", ""); index[id] = createHash("sha1").update(readFileSync(`${OUT}/${id}_iron.webp`)).update(readFileSync(`${OUT}/${id}_hot.webp`)).digest("hex").slice(0, 8); }
writeFileSync(`${OUT}/index.json`, JSON.stringify(index, null, 1) + "\n");
console.log("紋章 " + ids.length + " 個を作りました（全部で " + Object.keys(index).length + " 個）");
