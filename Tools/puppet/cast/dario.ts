// ダリオ：部品の付け方と、技の光。動きの数字は Tools/puppet/dario.json から作る（art/dario_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/dario.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 武器を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);

export const DARIO: Cast = {
    parts: [
        ["upper-b", { on: "L", seg: 0, fabric: 0.4 }],
        ["fore-b", { on: "L", seg: 1 }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["cloth", { on: { from: "hip", a: [690, 760], b: [682, 985], points: 3, stiff: 220, drag: 7, wind: 110, flutter: 1.2, limit: 16, push: ["fR", 0.25], flat: true } }],
        ["torso", { on: "body" }],
        ["tab", { on: "hip" }],
        ["tasset-b", { on: { from: "hip", a: [735, 722], b: [780, 802], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [600, 712], b: [556, 846], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fR", 0.4] } }],
        ["belt", { on: "hip" }],
        ["pauldron-b", { on: { tilt: "L", at: [745, 430], k: 0.25, slip: 0.3 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["pauldron", { on: { tilt: "R", at: [545, 430], k: 0.35 } }],
        ["hammer", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [76, 354],
    round: { arm: 10, leg: 22, foot: 9 },
    marks: { eye: [693, 344] },
    sway: { hx: [0, 0, 0.7], hy: [-0.7, 0, 0], pa: [0, 0, 0.3], ca: [-1.4, 0, 0.6], puff: [0.035, 0, 0], ha: [0, 1.4, -0.6], Ru: [0, 1.6, 0], Rf: [0, -1.2, 0], Lu: [0, 1.2, 0], Lf: [0, -1.4, 0] },
    acts: {
//ACTS//
    },
};
