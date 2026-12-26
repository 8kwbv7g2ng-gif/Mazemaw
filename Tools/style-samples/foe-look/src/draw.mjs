// 敵99体の案の下絵を描く。ゲームの敵（tools/make-enemies.mjs）と同じ道具・同じ塗りで、1体を1枚の絵にする（ゲームの絵には触らない）。
// 使い方：OUT=出す場所 SCALE=2 SS=1.5 WHO=a1,a2 node Tools/style-samples/foe-look/src/draw.mjs （WHO が無ければ全部。FLOOR=1〜3 で階だけ）
// 仕上げ：FIT=600 を付けると、小さく試し描きして絵のある範囲を測り、長い辺が 600 点になるように切り取って描く（ボスは 1.25 倍）
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { glsl, openPainter, paint3d } from "../../../../tools/paint3d/render.mjs";
import { FOES } from "./list.mjs";

const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1), FIT = Number(process.env.FIT || 0), OUT = process.env.OUT || new URL("../img", import.meta.url).pathname;
// 絵の枠 [左の端（敵のまん中から）, 上の端（舞台の y）, 幅, 高さ]。ボスは大きいので、枠も広い
const VIEW = [-168, 6, 336, 224], BOSS = [-232, -46, 464, 272];
/** 仕上げの前の試し描きの枠（はみ出しを測るので、ふだんの枠より広い） */
const WIDE = [-190, -26, 380, 280], WIDE_BOSS = [-270, -90, 540, 350];
const LIGHTS = [{ uGlow: "#b4cdd8", uLamp: "#e08a4a" }, { uGlow: "#8fd6c0", uLamp: "#cf7f45" }, { uGlow: "#fb9aae", uLamp: "#cf7f45" }];

const more = readFileSync(new URL("more.glsl", import.meta.url), "utf-8"), base = glsl("enemy/shape.glsl").replace("//#parts", glsl("enemy/parts.glsl") + "\n" + more);
/** 絵の道具に無い材質（21〜28）の色を足す */
const paint = glsl("enemy/paint.glsl")
    .replace("    vec3 col = v < 0.5 ?", `
    if (mt == 21.0) { v *= 1.0 - 0.6 * m.w; sh = vec3(0.09, 0.05, 0.03); mid = mix(vec3(0.46, 0.31, 0.12), vec3(0.24, 0.25, 0.18), smoothstep(0.48, 0.66, f3(P * 17.0 * big + 2.0)) * 0.75); light = vec3(0.97, 0.80, 0.45); }
    else if (mt == 22.0) { sh = uGlow * 0.16; mid = mix(uGlow * 0.42, uMouth * 0.80, clamp(m.z, 0.0, 1.0)); light = mix(uGlow * 1.02, uMouth * 1.25 + 0.10, clamp(m.z, 0.0, 1.0)); v = 0.22 + 0.68 * v; v *= 1.0 - 0.8 * m.w; }
    else if (mt == 23.0) { sh = vec3(0.26, 0.14, 0.09); mid = vec3(0.70, 0.56, 0.38); light = vec3(0.98, 0.91, 0.74); v = 0.16 + 0.80 * v; }
    else if (mt == 24.0) { sh = vec3(0.17, 0.14, 0.19); mid = mix(vec3(0.62, 0.59, 0.63), vec3(0.52, 0.43, 0.42), smoothstep(0.55, 0.78, blot) * 0.6); light = vec3(0.97, 0.95, 0.93); v = min(v * 1.08 + 0.03, 1.0) * (1.0 - 0.75 * m.w); }
    else if (mt == 25.0) { sh = vec3(0.20, 0.12, 0.08); mid = mix(vec3(0.62, 0.50, 0.33), vec3(0.45, 0.31, 0.18), smoothstep(0.50, 0.75, blot) * 0.7); light = vec3(0.92, 0.83, 0.64); v = (0.10 + 0.86 * v) * (1.0 - 0.72 * m.w); }
    else if (mt == 26.0) { sh = vec3(0.10, 0.01, 0.03); mid = mix(vec3(0.46, 0.05, 0.09), vec3(0.30, 0.03, 0.08), blot); light = vec3(0.90, 0.24, 0.24); v *= 1.0 - 0.6 * m.w; }
    else if (mt == 27.0) { sh = vec3(0.025, 0.020, 0.040); mid = vec3(0.085, 0.070, 0.120); light = vec3(0.22, 0.19, 0.29); }
    else if (mt == 28.0) { sh = vec3(0.05, 0.08, 0.06); mid = mix(vec3(0.22, 0.34, 0.17), vec3(0.34, 0.36, 0.16), smoothstep(0.40, 0.70, blot)); light = vec3(0.62, 0.73, 0.40); }
    vec3 col = v < 0.5 ?`)
    .replace("    // 細かい傷としわ", `    if (mt == 21.0 || mt == 22.0 || mt == 26.0 || mt == 23.0 || mt == 24.0) { float sp = max(dot(reflect(rd, normalize(mix(n, nb, 0.25))), normalize(vec3(-0.60, 0.72, -0.62))), 0.0), wet = mt == 26.0 || mt == 22.0 ? 0.85 : mt == 21.0 ? 0.55 : 0.22; col += vec3(1.0, 0.95, 0.90) * pow(sp, mt == 26.0 || mt == 22.0 ? 26.0 : 12.0) * wet * smoothstep(0.0, 0.25, lit.x); }
    // 細かい傷としわ`)
    .replace("mt != 10.0 && mt != 18.0)\n    {", "mt != 10.0 && mt != 18.0 && mt != 22.0 && mt != 23.0 && mt != 26.0)\n    {");
if (!paint.includes("mt == 28.0") || !paint.includes("float sp =") || !paint.includes("mt != 23.0 && mt != 26.0)")) throw new Error("paint.glsl の形が変わった。足し込む場所を直すこと");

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
        let shape = base.replace("//#creature", "void creature(vec3 p)\n{\n" + e.glsl + "\n}");
        if (e.boss) shape = shape.replace("box(p - uAt - vec3(0.0, 0.95, Z), vec3(1.75, 1.10, 1.45))", "box(p - uAt - vec3(0.0, 1.30, Z), vec3(2.55, 1.48, 1.75))").replace("float t = 3.8,", "float t = 3.3,");
        /** 枠 [左, 上, 幅, 高さ] を、舞台の1の長さを k 点にして描く */
        const draw = async ([uX, uY, uW, uH], k, ss, q) => (await paint3d(page, {
            shape, paint, ints: { uFloor: e.floor, uX, uY, uW, uH, uPart: -1 }, vals: { uJ: [...e.joints.flat(), ...Array(12).fill(0)], uTurn: e.turn, uSize: e.size, uAt: e.at },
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
