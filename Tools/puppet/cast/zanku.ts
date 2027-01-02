// ザンク：部品の付け方と、技の光。動きの数字は Tools/puppet/zanku.json から作る（art/zanku_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/zanku.webp）の画素
//IMPORT//
import type { Cast } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;

export const ZANKU: Cast = {
    parts: [
        ["cape-b", { on: { from: "body", a: [515, 300], b: [545, 850], points: 5, stiff: 130, drag: 7, wind: 120, flutter: 1.5, limit: 14, flat: true, late: 0.2 } }],
        ["cape-f", { on: { from: "body", a: [235, 300], b: [170, 930], points: 6, stiff: 120, drag: 6, wind: 170, flutter: 2, limit: 16, flat: true } }],
        ["upper-b", { on: "L", seg: 0 }],
        ["fore-b", { on: "L", seg: 1 }],
        ["leg-b", { on: "fL", fabric: 0.5 }],
        ["leg-f", { on: "fR", fabric: 0.5 }],
        ["torso", { on: "body" }],
        ["tunic", { on: { from: "hip", a: [400, 535], b: [400, 675], points: 2, stiff: 300, drag: 9, wind: 40, limit: 12, push: ["fL", 0.25], flat: true } }],
        ["belt", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [290, 500], b: [280, 630], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["sword", { on: "item" }],
        ["hand-b", { on: "handL" }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0 }],
        ["fur", { on: "body" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [0, 354],
    round: { arm: 10, leg: 24, foot: 9 },
    marks: { eye: [455, 112] },
    sway: { hx: [0, 0, 0.8], hy: [-0.7, 0, 0], pa: [0, 0, 0.4], ca: [-1.4, 0, 0.8], puff: [0.04, 0, 0], ha: [0, 1.6, -0.8], Ru: [0, 1.2, 0], Rf: [0, -1.6, 0], Lu: [0, 1.2, 0], Lf: [0, -1.6, 0] },
    acts: {
//ACTS//
    },
};
