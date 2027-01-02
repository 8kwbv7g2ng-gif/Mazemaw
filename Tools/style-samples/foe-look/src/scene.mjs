// 新しい敵を、いまのゲームの背景と、いまのキャラのとなりに置いた見本（img/scene1〜3.webp）を作る。使い方：node Tools/style-samples/foe-look/src/scene.mjs
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const ROOT = new URL("../", import.meta.url), ART = new URL("../../../../src/client/art/", import.meta.url), url = (dir, f) => "data:image/webp;base64," + readFileSync(new URL(f, dir)).toString("base64");
// [階, キャラ, 敵, 敵の枠（draw.mjs の FIT が出す4つの数。左＝敵のまん中から、上＝舞台の y）]
const SCENES = [[1, "kiri", "a11", [-77, 101, 149, 132]], [2, "noa", "b26", [-127, 86, 201, 138]], [3, "jack", "c12", [-105, 42, 186, 185]]];
// 戦闘の画面での置き場所（800×450 の舞台）。キャラは style.css の .hero、敵は skin.ts の one と同じ
const HERO = [166, 62, 111, 162], FOOT = 214, MID = 615, ROOM = 284, TALL = 150, TOP = 6, HIGH = 240, K = 2;

const browser = await chromium.launch(), page = await browser.newPage();
try
{
    for (const [floor, hero, foe, view] of SCENES)
    {
        const out = await page.evaluate(async ({ bg, he, fo, view, HERO, FOOT, MID, ROOM, TALL, TOP, HIGH, K }) =>
        {
            const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }, [b, h, f] = await Promise.all([bg, he, fo].map(load));
            const c = document.createElement("canvas"); c.width = 800 * K; c.height = HIGH * K; const g = c.getContext("2d"); g.setTransform(K, 0, 0, K, 0, -TOP * K); g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, 800, 450);
            const shade = (x, y, w) => { g.save(); g.translate(x, y); g.scale(1, 0.13); const r = g.createRadialGradient(0, 0, 0, 0, 0, w); r.addColorStop(0, "rgba(12,9,16,.75)"); r.addColorStop(0.6, "rgba(12,9,16,.45)"); r.addColorStop(1, "rgba(12,9,16,0)"); g.fillStyle = r; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); };
            shade(HERO[0] + HERO[2] * 0.56, 213, 46); g.drawImage(h, ...HERO);
            const k = Math.min(1, ROOM / view[2], TALL / (FOOT - view[1])), w = view[2] * k; shade(MID + (view[0] + view[2] / 2) * k, FOOT + 1, w * 0.52); g.drawImage(f, MID + view[0] * k, FOOT + (view[1] - FOOT) * k, w, view[3] * k);
            return c.toDataURL("image/webp", 0.84);
        }, { bg: url(ART, `bg_floor${floor}_lit.webp`), he: url(ART, hero + ".webp"), fo: url(ROOT, `img/${foe}.webp`), view, HERO, FOOT, MID, ROOM, TALL, TOP, HIGH, K });
        const data = Buffer.from(out.split(",")[1], "base64"); writeFileSync(new URL(`img/scene${floor}.webp`, ROOT), data); console.log("scene" + floor, Math.round(data.length / 1024) + "KB");
    }
}
finally { await browser.close(); }
