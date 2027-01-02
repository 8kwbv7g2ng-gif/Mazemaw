// 敵99体の案の下絵を描く。ゲームの敵（tools/make-enemies.mjs）と同じ道具・同じ塗りで、1体を1枚の絵にする（ゲームの絵には触らない）。
// 使い方：OUT=出す場所 SCALE=2 SS=1.5 WHO=a1,a2 node Tools/style-samples/foe-look/src/draw.mjs （WHO が無ければ全部。FLOOR=1〜3 で階だけ）
// 仕上げ：FIT=600 を付けると、小さく試し描きして絵のある範囲を測り、長い辺が 600 点になるように切り取って描く（ボスは 1.25 倍）
import { mkdirSync, writeFileSync } from "node:fs";
import { glsl, openPainter, paint3d } from "../../../../tools/paint3d/render.mjs";
import { FOES } from "./list.mjs";

const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1), FIT = Number(process.env.FIT || 0), OUT = process.env.OUT || new URL("../img", import.meta.url).pathname;
// 絵の枠 [左の端（敵のまん中から）, 上の端（舞台の y）, 幅, 高さ]。ボスは大きいので、枠も広い
const VIEW = [-168, 6, 336, 224], BOSS = [-232, -46, 464, 272];
/** 仕上げの前の試し描きの枠（はみ出しを測るので、ふだんの枠より広い） */
const WIDE = [-190, -26, 380, 280], WIDE_BOSS = [-270, -90, 540, 350];
const LIGHTS = [{ uGlow: "#b4cdd8", uLamp: "#e08a4a" }, { uGlow: "#8fd6c0", uLamp: "#cf7f45" }, { uGlow: "#fb9aae", uLamp: "#cf7f45" }];

const base = glsl("enemy/shape.glsl").replace("//#parts", glsl("enemy/parts.glsl") + "\n" + glsl("enemy/more.glsl")), paint = glsl("enemy/paint.glsl");

const want = FOES.filter(e => (!process.env.WHO || process.env.WHO.split(",").includes(e.id)) && (!process.env.FLOOR || e.floor === Number(process.env.FLOOR) - 1));
/** ブラウザの中で動く。絵のある範囲 [左, 上, 右, 下] を返す */
async function measure(url)
{
    const i = new Image(); i.src = url; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    return [x0, y0, x1, y1];
}
mkdirSync(OUT, { recursive: true });
const { browser, page } = await openPainter();
try
{
    for (const e of want)
    {
        const t0 = Date.now();
        const shape = base.replace("//#creature", "void creature(vec3 p)\n{\n" + e.glsl + "\n}");
        /** 枠 [左, 上, 幅, 高さ] を、舞台の1の長さを k 点にして描く */
        const draw = async ([uX, uY, uW, uH], k, ss, q) => (await paint3d(page, {
            shape, paint, ints: { uFloor: e.floor, uX, uY, uW, uH, uPart: -1, uWide: e.boss ? 1 : 0 }, vals: { uJ: [...e.joints.flat(), ...Array(12).fill(0)], uTurn: e.turn, uSize: e.size, uAt: e.at },
            colors: { uCloth: "#4a4038", uCloth2: "#4a4038", uMetal: "#6a6f78", ...e.colors, ...LIGHTS[e.floor], uBig: e.big, uThroat: e.throat, uJoint: [-9, -9, -9, -9] },
            w: Math.round(uW * k), h: Math.round(uH * k), ss, q, shots: [{}],
        }))[0];
        try
        {
            let view = e.view ?? (e.boss ? BOSS : VIEW), k = SCALE * (e.scale ?? 1);
            if (FIT)
            {
                const wide = e.boss ? WIDE_BOSS : WIDE, b = await page.evaluate(measure, await draw(wide, 0.75, 1, 0.9));
                view = [wide[0] + Math.floor(b[0] / 0.75) - 5, wide[1] + Math.floor(b[1] / 0.75) - 5, Math.ceil((b[2] - b[0]) / 0.75) + 10, Math.ceil((b[3] - b[1]) / 0.75) + 10]; k = FIT * (e.boss ? 1.25 : 1) / Math.max(view[2], view[3]);
            }
            const data = Buffer.from((await draw(view, k, SS, 0.84)).split(",")[1], "base64"); writeFileSync(OUT + "/" + e.id + ".webp", data); console.log(e.id, ((Date.now() - t0) / 1000).toFixed(1) + "秒", Math.round(data.length / 1024) + "KB", view.join(","));
        }
        catch (x) { console.log(e.id, "失敗：" + String(x.message).split("\n").slice(0, 4).join(" / ")); process.exitCode = 1; }
    }
}
finally { await browser.close(); }
