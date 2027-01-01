// トモエ：部品の付け方と、技の光。動きの数字は Tools/puppet/tomoe.json から作る（art/puppet/tomoe_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/tomoe.webp）の画素
//IMPORT//
import type { Body, Cast, Drape, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 刀を抜いている間。inside＝刃の先が、さやの中（出し入れしている途中） */
const inside = (q: Pose): boolean => (q.slide_f ?? 0) > 0.01, bared = (q: Pose): boolean => (q.hide ?? 1) < 0.5, kept = (q: Pose): boolean => !bared(q);
/** 奥の腕は、立ち絵では、体のうしろ。構えから動いたら、手前の腕と同じ絵で出す。near＝1なら手だけ、2なら袖ごと、体の手前へ来ている */
const REST = [142.6, 198.6] as const, out = (q: Pose): boolean => Math.hypot((q.Lwx ?? 0) - REST[0], (q.Lwy ?? 0) - REST[1]) > 5, near = (q: Pose): boolean => out(q) && (q.near ?? 0) > 0.5, front = (q: Pose): boolean => out(q) && (q.near ?? 0) > 1.5;
/** 奥の腕を前へのばしている（二の腕が、真横に近い）。肩が胸より前へ出るので、付け根の長い絵に替える（短いままだと、胸と腕の間にすき間があく） */
const level = (s: Skeleton): boolean => { const a = s.arm.L; return a.e[1] - a.s[1] < 0.5 * Math.hypot(a.e[0] - a.s[0], a.e[1] - a.s[1]); };
const COAT: Drape = { from: "hip", a: [312, 520], b: [288, 880], points: 4, stiff: 170, drag: 7, wind: 55, flutter: 0.8, limit: 12, push: ["fR", 0.35], flat: true };

export const TOMOE: Cast = {
    parts: [
        ["lining", { on: { from: "hip", a: [340, 560], b: [336, 866], points: 3, stiff: 190, drag: 7, wind: 40, flutter: 0.7, limit: 11, flat: true } }],
        ["coat-b", { on: { from: "hip", a: [424, 520], b: [462, 872], points: 4, stiff: 180, drag: 7, wind: 50, flutter: 0.8, limit: 12, push: ["fL", 0.35], flat: true } }],
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.5, when: (q, s) => out(q) && !level(s) }],
        ["reach-b", { on: "L", as: "R", seg: 0, fabric: 0.5, when: (q, s) => out(q) && level(s) }],
        ["hand-b", { on: "handL", when: q => out(q) && !near(q) }],
        ["fore-b", { on: "L", as: "R", seg: 1, when: q => out(q) && !front(q) }],
        ["sleeve-b", { on: "L", as: "R", seg: 1, fabric: 0.5, sleeve: 0.6, hang: 1, when: q => out(q) && !front(q) }],
        ["rest-b", { on: "handL", when: q => !out(q) }],
        ["leg-b", { on: "fL", fabric: 0.5 }],
        ["leg-f", { on: "fR", fabric: 0.5 }],
        ["tail", { on: { from: "head", a: [268, 72], via: [[238, 150], [226, 260], [218, 370]], b: [218, 560], points: 6, stiff: 120, drag: 5, wind: 130, flutter: 1.6, limit: 14 } }],
        ["coat-f", { on: COAT }],
        ["shade", { on: COAT, when: q => (q.still ?? 1) > 0.5 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["sash", { on: { from: "hip", a: [416, 502], b: [418, 684], points: 3, stiff: 200, drag: 7, wind: 60, flutter: 1, limit: 14, push: ["fL", 0.5] } }],
        ["belt", { on: "hip" }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["cord", { on: { from: "head", a: [276, 94], b: [268, 226], points: 3, stiff: 150, drag: 6, wind: 90, flutter: 1.2, limit: 18 } }],
        ["tie", { on: "head" }],
        ["collar", { on: "body", fabric: 0.3 }],
        ["slide", { on: { free: "slide", at: [60, 1040], from: "world" }, when: inside }],
        ["blade", { on: "item", when: q => bared(q) && !inside(q) }],
        ["saya", { on: "item2" }],
        ["hilt", { on: { free: "hilt", at: [391, 553], from: "world" }, when: kept }],
        ["hilt", { on: "item", when: bared }],
        ["fist-b", { on: "handL", as: "R", when: near }],
        ["fore-b", { on: "L", as: "R", seg: 1, when: front }],
        ["sleeve-b", { on: "L", as: "R", seg: 1, fabric: 0.5, sleeve: 0.6, hang: 1, when: front }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.5 }],
        ["sleeve-f", { on: "R", seg: 1, fabric: 0.5, sleeve: 0.6, hang: 1 }],
    ],
    tall: [58, 354],
    round: { arm: 13, leg: 18, foot: 9 },
    marks: { eye: [385, 157], mouth: [383, 562] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.15], ca: [-0.8, 0, 0.3], puff: [0.02, 0, 0], ha: [0, 0.8, -0.3], Ru: [0, 0.6, 0], Rf: [0, -0.6, 0] },
    acts: {
//ACTS//
    },
};
//FIX// f.friend(-0.95, 1.72, 0.55); f.glow([-0.95, 1, -0.2], 0.8, C.sky, f.on(0.1, 0.6, 0.3) * 0.6, false, 1.1); ==> f.crew([[-0.95, 1.72]]).forEach(m => { const g = f.on(0.1, 0.6, 0.3); f.friend(m, 0.55); f.row(m, C.sky, g); if (m.shade) f.glow([m.x, 1, -0.2], 0.8, C.sky, g * 0.6, false, 1.1); });
