// レイ：部品の付け方と、技の光。動きの数字は Tools/puppet/rei.json から作る（art/rei_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/rei.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の手は、体の前へ来たら（両手で円をえがくときなど）、体の手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? -1) > -0.1, far = (q: Pose): boolean => !near(q);

export const REI: Cast = {
    parts: [
        ["tail", { on: { from: "hip", a: [365, 480], via: [[270, 530]], b: [85, 620], points: 2, stiff: 150, drag: 6, wind: 190, flutter: 2.2, limit: 18, flat: true } }],
        ["hand-b", { on: "handL", when: far }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.8, when: far }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.8, when: far }],
        ["foot-b", { on: "fL" }],
        ["leg-b", { on: "fL", fabric: 0.7 }],
        ["foot-f", { on: "fR" }],
        ["leg-f", { on: "fR", fabric: 0.7 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["knot", { on: { from: "hip", a: [545, 482], b: [540, 690], points: 3, stiff: 200, drag: 7, wind: 90, flutter: 1, limit: 16, push: ["fL", 0.3], flat: true } }],
        ["obi", { on: "hip" }],
        ["hair", { on: { from: "head", a: [402, 60], b: [262, 125], points: 4, stiff: 150, drag: 6, wind: 260, flutter: 2.4, limit: 22 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hand-b", { on: "handL", when: near }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.8, when: near }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.8, when: near }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.8 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.8 }],
    ],
    tall: [36, 354],
    round: { arm: 14, leg: 26, foot: 9 },
    marks: { eye: [507, 120] },
    sway: { hx: [0, 0, 0.6], hy: [-0.5, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.4], puff: [0.03, 0, 0], ha: [0, 0.8, -0.3], Ru: [0, 1.4, 0], Rf: [0, -1.4, 0], Rh: [0, 1.5, 0], Lu: [0, 1.4, 0], Lf: [0, -1.4, 0], Lh: [0, 1.5, 0] },
    acts: {
//ACTS//
    },
};
