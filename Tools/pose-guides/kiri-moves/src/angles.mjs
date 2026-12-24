// 立ち絵を、どのくらい敵（画面の右）の方へ向けるかの見比べ。使い方：THREE_DIR=… node Tools/pose-guides/kiri-moves/src/angles.mjs
// 出力：../kiri-request/angles.png（上＝5つの向き、下＝今の立ち絵と、横を向きすぎだった前の12枚の1人目）
import { build } from "esbuild";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), tools = join(here, "../../.."), uri = f => "data:image/webp;base64," + readFileSync(join(tools, f)).toString("base64");
/** [番号, 体の向き（度。0＝見る人の方、90＝真横）, 顔の向き, 説明] */
const TURN = [[1, 20, 34, "前回のお手本"], [2, 30, 42, "少し敵の方"], [3, 40, 50, "はっきり斜め"], [4, 52, 60, "かなり敵の方"], [5, 68, 74, "ほぼ横向き"]];
const js = (await build({ entryPoints: [join(here, "guide.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
const png = await p.evaluate(async ([TURN, body, side]) =>
{
    const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }, [A, B] = [await load(body), await load(side)], W = 2000, H = 1960, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), font = (n, w = "bold") => `${w} ${n}px "Noto Sans CJK JP","IPAGothic",sans-serif`;
    g.fillStyle = "#ececec"; g.fillRect(0, 0, W, H); g.textAlign = "center";
    TURN.forEach(([n, yaw, head, note], i) =>
    {
        const x = i * 400; g.drawImage(turned(yaw, head, 800, 1120), 200, 40, 400, 1040, x, 130, 400, 1040); g.fillStyle = "#c0504d"; g.beginPath(); g.arc(x + 200, 60, 40, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = font(48); g.fillText(n, x + 200, 78);
        g.fillStyle = "#222"; g.font = font(34); g.fillText(note, x + 200, 150); g.font = font(26, "normal"); g.fillStyle = "#555"; g.fillText(`体 ${yaw}度`, x + 200, 188);
    });
    g.fillStyle = "#fff"; g.fillRect(0, 1140, W, H - 1140);
    // 緑の背景を消して、絵だけを置く
    const cut = (im, sx, sy, sw, sh, h) => { const q = document.createElement("canvas"); q.width = sw; q.height = sh; const o = q.getContext("2d"); o.drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh); const d = o.getImageData(0, 0, sw, sh), a = d.data; for (let k = 0; k < a.length; k += 4) { const s = a[k + 1] - Math.max(a[k], a[k + 2]); if (s > 60) a[k + 3] = 0; else if (s > 0) a[k + 1] -= s; } o.putImageData(d, 0, 0); return [q, sw * h / sh, h]; };
    g.textAlign = "left"; g.fillStyle = "#222"; g.font = font(34); g.fillText("くらべる絵", 60, 1210);
    const [q1, w1, h1] = cut(A, 660, 140, 560, 880, 700), [q2, w2, h2] = cut(B, 56, 280, 504, 690, 660); g.drawImage(q1, 330, 1210, w1, h1); g.drawImage(q2, 1110, 1235, w2, h2);
    g.textAlign = "center"; g.font = font(30); g.fillText("今の立ち絵（体 約15度）", 330 + w1 / 2, 1935); g.fillText("前の12枚の1人目（体 約35度。「横を向きすぎ」の絵）", 1110 + w2 / 2, 1935); g.textAlign = "right"; g.fillStyle = "#c0504d"; g.font = font(34); g.fillText("敵はこちら →", W - 50, 1210);
    return c.toDataURL("image/png").split(",")[1];
}, [TURN, uri("character-src/kiri_body.webp"), uri("prototype-kiri-motion/kiri-side.webp")]);
await b.close(); writeFileSync(join(here, "../../kiri-request/angles.png"), Buffer.from(png, "base64"));
