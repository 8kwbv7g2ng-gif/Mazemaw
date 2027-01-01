// ノア：部品の付け方と、技の光。動きの数字は Tools/puppet/noa.json から作る（art/noa_moves.json）。場所は、決まった立ち絵（Tools/character-src/turned/noa.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 剣を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);

export const NOA: Cast = {
    parts: [
        ["upper-b", { on: "L", as: "R", seg: 0 }],
        ["fore-b", { on: "L", as: "R", seg: 1 }],
        ["hand-b", { on: "handL", as: "R" }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["cloth", { on: { from: "hip", a: [475, 605], b: [450, 872], points: 3, stiff: 220, drag: 7, wind: 90, flutter: 1.2, limit: 16, push: ["fR", 0.25], flat: true } }],
        ["torso", { on: "body" }],
        ["tasset-b", { on: { from: "hip", a: [490, 560], b: [508, 680], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [365, 560], b: [345, 712], points: 1, stiff: 420, drag: 14, wind: 10, limit: 12, push: ["fR", 0.35] } }],
        ["head", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-f", { on: "R", seg: 0 }],
        ["pauldron", { on: { tilt: "R", at: [316, 300], k: 0.35 } }],
        ["sword", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [29, 354],
    round: { arm: 10, leg: 22, foot: 9 },
    marks: { eye: [437, 205] },
    sway: { hx: [0, 0, 0.3], hy: [-0.35, 0, 0], ca: [-0.7, 0, 0.2], puff: [0.02, 0, 0], ha: [0, 0.6, -0.2], Ru: [0, 0.7, 0], Rf: [0, -0.6, 0], Lu: [0, 0.5, 0], Lf: [0, -0.5, 0] },
    acts: {
//ACTS//
    },
};
//FIX// f.friend(-0.95, 1.55, 0.5); f.friend(-1.45, 1.75, 0.42); ==> f.crew([[-0.95, 1.55], [-1.45, 1.75]]).forEach((m, i) => { f.friend(m, 0.5 - i * 0.08); f.row(m, C.azure, a); });
