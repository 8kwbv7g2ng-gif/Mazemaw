// カンナ：部品の付け方と、技の光。動きの数字は Tools/puppet/kanna.json から作る（art/kanna_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/kanna.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の手は、ふだんは体の向こう側。包帯のはしを口でくわえるときなど、体の前へ来たら、手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? -1) > -0.085, far = (q: Pose): boolean => !near(q);

export const KANNA: Cast = {
    parts: [
        ["hand-b", { on: "handL", when: far }],
        ["arm-b", { on: "L", fabric: 0.5, when: far }],
        ["skirt-in", { on: "legs" }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["skirt", { on: "legs", fabric: 0.4 }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["sash-b", { on: { from: "hip", a: [1140, 415], b: [1165, 520], points: 2, stiff: 280, drag: 8, wind: 60, limit: 14, push: ["fL", 0.3], flat: true } }],
        ["belt", { on: "hip" }],
        ["sash-f", { on: { from: "hip", a: [1040, 440], via: [[985, 520]], b: [950, 655], points: 2, stiff: 220, drag: 7, wind: 90, limit: 18, push: ["fR", 0.2] } }],
        ["ribbons", { on: { from: "head", a: [985, 125], b: [765, 185], points: 5, stiff: 150, drag: 6, wind: 260, flutter: 3, limit: 26 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["arm-b", { on: "L", fabric: 0.5, when: near }],
        ["hand-b", { on: "handL", when: near }],
        ["sword", { on: "item", flip: true }],
        ["hand-f", { on: "handR" }],
        ["arm-f", { on: "R", fabric: 0.5 }],
    ],
    tall: [104, 354],
    round: { arm: 12, leg: 20, foot: 8 },
    marks: { eye: [1107, 125] },
    sway: { hx: [0, 0, 0.4], hy: [-0.3, 0, 0], pa: [0, 0, 0.2], ca: [-0.7, 0, 0.4], puff: [0.02, 0, 0], ha: [0, 0.8, -0.4], Ru: [0, 0.8, 0], Rf: [0, -0.8, 0], Lu: [0, 0.8, 0], Lf: [0, -0.8, 0] },
    acts: {
//ACTS//
    },
};
