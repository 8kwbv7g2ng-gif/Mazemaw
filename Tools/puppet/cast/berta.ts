// ベルタ：部品の付け方と、技の光。動きの数字は Tools/puppet/berta.json から作る（art/berta_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/berta.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 武器を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);

export const BERTA: Cast = {
    parts: [
        ["cape", { on: { from: "body", a: [410, 520], via: [[380, 690], [300, 840], [205, 960]], b: [120, 1040], points: 4, stiff: 120, drag: 6, wind: 200, flutter: 2.2, limit: 18, flat: true } }],
        ["arm-b", { on: "L" }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["braid-b", { on: { from: "head", a: [553, 480], b: [588, 564], points: 2, stiff: 260, drag: 8, wind: 40, limit: 16 } }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["skirt", { on: "legs", fabric: 0.4, wrap: 0.8 }],
        ["torso", { on: "body" }],
        ["tasset-b", { on: { from: "hip", a: [560, 790], b: [630, 965], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [450, 785], b: [440, 990], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fR", 0.4] } }],
        ["belt-2", { on: "hip" }],
        ["belt", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [415, 730], b: [370, 835], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["braid-f", { on: { from: "head", a: [392, 452], via: [[352, 520]], b: [328, 655], points: 2, stiff: 200, drag: 7, wind: 60, limit: 18 }, when: q => (q.hf ?? 1) > 0 }],      // ふり返っている間は、背中にかくれる
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["pauldron", { on: { tilt: "R", at: [430, 500], k: 0.35 } }],
        ["spear", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [63, 354],
    round: { arm: 10, leg: 18, foot: 8 },
    marks: { eye: [530, 390] },
    sway: { hx: [0, 0, 0.5], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-0.9, 0, 0.4], puff: [0.025, 0, 0], ha: [0, 0.9, -0.4], Ru: [0, 0.9, 0], Rf: [0, -0.9, 0], Lu: [0, 0.9, 0], Lf: [0, -0.9, 0] },
    acts: {
        // 石づきを立てた所に、ほこりと小さな輪
        idle: { light: (f, b) => { f.dust(0.92, -0.42, 0.7); f.shock(0.92, 0.4, [-0.42, 0.01], 0.34, C.gold, 0.2); f.twinkle(b.item(0.94), 0.07, C.cream, f.on(1.2, 1.66, 0.3), f.t * 60); }, trail: [{ item: "item", f: [0.35, 0.98], n: 18, c: C.steel, t: [0.34, 0.86] }] },
//ACTS//
    },
};
//FIX// f.friend(-0.95, 1.55, 0.55); f.friend(-1.45, 1.75, 0.45); ==> f.crew([[-0.95, 1.55], [-1.45, 1.75]]).forEach((m, i) => { f.friend(m, 0.55 - i * 0.1); f.row(m, C.gold, a); });
//OWN// idle
