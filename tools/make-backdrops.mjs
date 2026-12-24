// 階ごとの戦闘の背景を作る。絵はコードで描く方針なので、素材は使わない。
// 1つの階に2枚：bg_floor1.webp＝奥の光が弱いとき、bg_floor1_lit.webp＝強いとき。ゲームで2枚を行き来させて、光をゆらす（src/client/backdrop.ts）。
// 立体を計算で組み立て（tools/backdrop/shape.glsl）、塗りとペンの線をのせる（paint.glsl）。
// 使い方：node tools/make-backdrops.mjs   （playwright が入っている環境で。1枚だけなら FLOOR=2、下書きは SCALE=1 SS=1 OUT=場所）
import { writeFileSync, mkdirSync } from "node:fs";
import { glsl, openPainter, paint3d } from "./paint3d/render.mjs";

// SCALE＝舞台（800×450）の何倍で書き出すか。SS＝その何倍で描いてから縮めるか（線のぎざぎざを消す）
const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1.5), OUT = process.env.OUT || "src/client/art", QUALITY = 0.82;

// 階ごとの色。暗い所は、画面の地（skin.ts の paper #1e1a24・dark #14111a）に近づける。
// stain（さび・土の汚れ）は、キャラの革・真ちゅう・さびの茶に合わせた色。キャラと背景に同じ色があると、同じ世界に見える。
// lamp（たいまつ・ランタン）は、画面の金（押せる・自分の印 #ffb85c）と紛れないように、赤茶に寄せて暗くする。赤（危険）は使わない
const LAMP = "#cf7f45";
const FLOORS = [
    { name: "石の回廊", shade: "#13111a", mid: "#443f4a", light: "#968e8c", glow: "#a9c2cc", accent: "#46553c", stain: "#6b442c", lamp: LAMP },
    { name: "あばらの通路", shade: "#131015", mid: "#42363a", light: "#8c7763", glow: "#86c6b2", accent: "#d0bf99", stain: "#5f3d28", lamp: LAMP },
    { name: "心臓の間", shade: "#120d1a", mid: "#35254a", light: "#735080", glow: "#fb9aae", accent: "#7f2b4c", stain: "#54302c", lamp: LAMP },
];

const shape = glsl("backdrop/shape.glsl"), paint = glsl("backdrop/paint.glsl");
const only = process.env.FLOOR ? [Number(process.env.FLOOR)] : FLOORS.map((_, i) => i + 1);
mkdirSync(OUT, { recursive: true });
const { browser, page } = await openPainter();
try
{
    for (const no of only)
    {
        const t0 = Date.now();
        const f = FLOORS[no - 1], colors = { uShade: f.shade, uMid: f.mid, uLight: f.light, uGlow: f.glow, uAccent: f.accent, uStain: f.stain, uLamp: f.lamp };
        const urls = await paint3d(page, { shape, paint, ints: { uFloor: no - 1 }, colors, shots: [{ uPow: 0 }, { uPow: 1 }], w: 800 * SCALE, h: 450 * SCALE, ss: SS, q: QUALITY });
        urls.forEach((url, i) =>
        {
            const data = Buffer.from(url.split(",")[1], "base64"), path = OUT + "/bg_floor" + no + (i ? "_lit" : "") + ".webp";
            writeFileSync(path, data);
            console.log(path, FLOORS[no - 1].name, Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
        });
    }
}
finally { await browser.close(); }
