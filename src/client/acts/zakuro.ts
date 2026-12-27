// ザクロ：部品の付け方と、技の光。動きの数字は Tools/puppet/zakuro.json から作る（art/zakuro_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/zakuro.webp）の画素
import { near } from "../bones";
import { lerp, rnd } from "../lamp";
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 大鎌を肩にかついでいる間は、柄が首のうしろを通る。ふるう間は、体の手前に来る */
const rest = (q: Pose): boolean => Math.abs(near(q.itema ?? 0, -155) + 155) < 26, swung = (q: Pose): boolean => !rest(q);

export const ZAKURO: Cast = {
    parts: [
        ["cape", { on: { from: "body", a: [800, 330], via: [[724, 490], [690, 660], [570, 690]], b: [450, 716], points: 4, stiff: 120, drag: 6, wind: 230, flutter: 2.5, keep: true, limit: 24 } }],
        ["blade", { on: "item", flip: true, when: rest }],
        ["scythe", { on: "item", when: rest }],
        ["tail-b", { on: { from: "hip", a: [910, 740], b: [915, 960], points: 3, stiff: 170, drag: 7, wind: 70, limit: 16, push: ["fL", 0.3], flat: true } }],
        ["arm-b", { on: "L", fabric: 0.4 }],
        ["hand-b", { on: "handL", when: rest }],
        ["leg-b", { on: "fL", fabric: 0.6 }],
        ["leg-f", { on: "fR", fabric: 0.6 }],
        ["tail-f", { on: { from: "hip", a: [830, 600], via: [[776, 740], [690, 850]], b: [600, 930], points: 3, stiff: 150, drag: 6, wind: 150, flutter: 1.5, limit: 18, push: ["fR", 0.35] } }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["sash", { on: { from: "hip", a: [905, 590], b: [925, 780], points: 3, stiff: 260, drag: 7, wind: 60, limit: 14, push: ["fL", 0.35], flat: true } }],
        ["hem-b", { on: { from: "hip", a: [945, 555], b: [985, 755], points: 3, stiff: 240, drag: 8, wind: 60, limit: 12, push: ["fL", 0.4], flat: true } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["blade", { on: "item", flip: true, when: swung }],
        ["scythe", { on: "item", when: swung }],
        ["hand-b", { on: "handL", when: swung }],
        ["hand-f", { on: "handR" }],
        ["arm-f", { on: "R", fabric: 0.4 }],
    ],
    tall: [48, 354],
    round: { arm: 13, leg: 22, foot: 9 },
    marks: { eye: [933, 246] },
    sway: { hx: [0, 0, 1], hy: [-0.5, 0, 0], pa: [0, 0, 0.5], ca: [-1, 0, 1], puff: [0.025, 0, 0], ha: [0, 1.3, -1], Ru: [0, 1.5, 0], Rf: [0, -2, 0], Lu: [0, 1.2, 0], Lf: [0, -1.6, 0], Lh: [0, 1, 1] },
    acts: {
        // 大鎌を肩からふり上げ、敵に引っかけて、手前へ引き斬る
        attack: { wide: true, shake: [{ t: 0.34, px: 4, sec: 0.2 }], hits: [[0.34, [1.74, 1.18], 1.2, C.hurt], [0.5, [1.62, 1], 0.9, C.ember]], trail: [{ item: "item", f: [0.62, 0.985], n: 18, c: C.blush }] },
        // 鎌をくるりと1回転させ、赤い三日月の刃を飛ばす
        magic: {
            wide: true, shake: [{ t: 0.8, px: 4, sec: 0.2 }], hits: [[0.8, [1.92, 1.1], 1.35, C.crimson]], trail: [{ item: "item", f: [0.62, 0.985], n: 20, c: C.crimson }],
            light: (f, b) =>
            {
                f.glow(b.at(0.35, 1.3, 0.1), 0.55, C.blood, 0.5 * f.on(0.05, 0.6, 0.4)); f.motes(b.at(0.3, 1.25), 14, 0.9, 0.2, f.k(0.05, 0.55), C.blood, 0.03, 2);
                const k = f.k(0.55, 0.8), q = f.k(0.8, 1.25), x = 0.75 + 1.05 * k;
                if (k > 0 && k < 1) { f.moon([x, 1.12], 0.72, 0, 150, 0.24, C.crimson, 0.95, { add: false }); f.moon([x - 0.02, 1.12], 0.68, 0, 130, 0.12, C.blush, 0.95, { add: false, z: 7 }); f.glow([x + 0.5, 1.12], 0.6, C.blood, 0.8); }
                if (q > 0 && q < 1) for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3, r = 0.2 + q * 0.7; f.glow([1.95 + Math.cos(a) * r, 1.1 + Math.sin(a) * r * 0.8 - q * q * 0.5], 0.06 * (1 - q * 0.5), C.blood, 1 - q, false); }
            },
        },
        // 鎌の柄を立てて受け、力を刃の方へすべらせて逃がす
        guard: { shake: [{ t: 0.27, px: 3, sec: 0.18 }], light: (f, b) => { const k = f.k(0.28, 0.52); f.star(0.27, b.at(0.5, 1.18), 1); if (k > 0 && k < 1) f.dash(b.at(0.48 + 0.1 * k, 1.18 + 0.5 * k), b.at(0.5 + 0.5 * k, 1.35 + k), 0.05, 0.005, C.hurt, 1 - k); } },
        // くの字に折れてよろけ、口をぬぐって、にやりと笑い返す
        damage: { light: (f, b) => { f.star(0.05, b.at(0.14, 1.12), 1.1, C.hurt); f.dust(0.14, -0.35, 0.6); } },
        // 血の宴：鎌を地面に突いて高笑い。敵の傷から赤い霧が吹き出し、鎌に集まったところで刈りとる
        special: {
            wide: true, shake: [{ t: 0.36, px: 2, sec: 0.17 }, { t: 1.62, px: 6, sec: 0.26 }], hits: [[1.62, [1.86, 1.15], 1.7, C.crimson]], trail: [{ item: "item", f: [0.62, 0.985], n: 20, c: C.crimson, t: [1.3, 2.3] }],
            light: (f, b) =>
            {
                const g = f.on(0.36, 1.7, 0.2), tip = b.item(1.28), q = f.k(1.62, 2.1);
                f.circle(0.42, 0.3 + 0.9 * f.k(0.36, 0.8), C.blood, f.on(0.36, 1.5, 0.25) * 0.9, f.t);
                for (let i = 0; i < 26; i++)
                {
                    const k = (f.t * 0.95 + rnd(i)) % 1, p = lerp([1.98 + (rnd(i + 3) - 0.5) * 0.4, 0.9 + rnd(i + 6) * 0.6], [tip[0] + 0.3, tip[1]], k);
                    f.glow([p[0], p[1] + Math.sin(k * Math.PI) * 0.35 * (rnd(i + 9) - 0.1)], 0.1 + 0.07 * rnd(i), C.blood, g * Math.sin(k * Math.PI) * 0.8, false);
                }
                f.glow(tip, 0.5, C.blood, g * f.k(0.5, 1.4));
                if (q > 0 && q < 1) { f.moon([1.5, 1.1], 0.75, -30, 190, 0.22 * (1 - q), C.crimson, 1 - q, { add: false }); f.smoke([1.95, 1.1], 0.55 + 0.3 * q, C.blood, (1 - q) * 0.7, 4, 9); }
            },
        },
        // あお向けに倒れ、鎌だけが床に刺さって残る。その柄をつかみ、笑いながら体を起こす
        revive: { shake: [{ t: 0.52, px: 3, sec: 0.19 }], light: (f, b) => { f.star(0.06, b.at(0.12, 1.18), 1.2, C.hurt); f.dust(0.52, -0.3, 1); f.revive(1.15, 2.7, C.coral, -0.05); } },
    },
};
