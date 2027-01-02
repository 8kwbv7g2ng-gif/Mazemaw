// ロッタ：部品の付け方と、技の光。動きの数字は Tools/puppet/lotta.json から作る（art/puppet/lotta_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/lotta3.webp）の画素
//IMPORT//
import type { Body, Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 財布を手に持っている間（ふだんは、帯に下がっている） */
const taken = (q: Pose): boolean => (q.purse_k ?? 0) > 0.02, hung = (q: Pose): boolean => !taken(q);
/** ふり回した財布のうしろに残る、金の光 */
const tail = (f: Lamp, b: Body): void => { for (let i = 1; i < 16; i++) { const p = b.ago("purse", i * 0.008); f.glow([p[0], p[1], 0.3, 1], 0.17 * (1 - i / 16 * 0.6), C.sun, 0.5 * (1 - i / 16), false); } };

export const LOTTA: Cast = {
    parts: [
        ["lining", { on: { from: "hip", a: [400, 560], b: [400, 812], points: 3, stiff: 190, drag: 7, wind: 45, flutter: 0.7, limit: 11, flat: true } }],
        ["coat-b", { on: { from: "hip", a: [472, 512], b: [600, 800], points: 4, stiff: 180, drag: 7, wind: 55, flutter: 0.8, limit: 12, push: ["fL", 0.3], flat: true } }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.5 }],
        ["hand-b", { on: "handL" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.5 }],
        ["leg-b", { on: "fL", fabric: 0.3 }],
        ["leg-f", { on: "fR", fabric: 0.3 }],
        ["coat-f", { on: { from: "hip", a: [326, 540], b: [140, 790], points: 4, stiff: 170, drag: 7, wind: 60, flutter: 0.9, limit: 12, push: ["fR", 0.3], flat: true } }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["belt", { on: "hip" }],
        ["purse", { on: "hip", when: hung }],
        ["tail-b", { on: { from: "head", a: [272, 164], via: [[238, 214], [186, 246]], b: [162, 312], points: 3, stiff: 150, drag: 5.5, wind: 90, limit: 13, keep: true } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["collar", { on: "body", fabric: 0.2 }],
        ["purse", { on: { free: "purse", at: [387, 562], from: "world" }, when: taken }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6 }],
        ["tail-f", { on: { from: "head", a: [306, 168], via: [[322, 214], [288, 268]], b: [262, 332], points: 3, stiff: 170, drag: 6, wind: 60, limit: 12 } }],
        ["bow", { on: "head" }],
    ],
    tall: [55, 354],
    round: { arm: 11, leg: 15, foot: 9 },
    marks: { eye: [418, 164] },
    sway: { hx: [0, 0, 0.5], hy: [-0.5, 0, 0], pa: [0, 0, 0.25], ca: [-1, 0, 0.4], puff: [0.022, 0, 0], ha: [0, 1.5, -0.5], Ru: [0, 0.8, 0], Lu: [0, 0.8, 0] },
    // 財布をふり回す間の、ひも
    always: (f, b) =>
    {
        const q = b.now;
        if ((q.wh ?? 0) < 0.5 || !taken(q)) return;
        const h = b.hand("R", 0.02, 0), p = b.thing("purse", 0, 0.045), a: P3 = [h[0], h[1], 0.3, 1], e: P3 = [p[0], p[1], 0.3, 1];
        f.dash(a, e, 0.013, 0.013, C.ink, 1, false, 4); f.dash(a, e, 0.008, 0.008, C.wood, 1, false, 5);
    },
    acts: {
//ACTS//
    },
};
//SKIP// purseAt
//FIX// tail(f, purseAt, 0.16, C.gold, 0.75, 14, 0.009) ==> tail(f, b)
//FIX// b.TODO(move(lerp((b.hand("R")), (b.hand("L")), 0.5), 0.04, 0.16, 0.02)) ==> b.thing("purse", 0, 0.13)
//FIX// b.TODO(move(lerp((b.hand("R")), (b.hand("L")), 0.5), 0.04, 0.1, 0.1)) ==> b.thing("purse", 0, 0.06)
//FIX// b.TODO(v.add(v.add((b.hip()), f.J.pf, 0.06), f.J.pr, 0.16)) ==> b.thing("purse")
//FIX// k * (1 - k), q[2] + 0.15] ==> k * (1 - k), 0.5]
//FIX// q[1] + 0.1, q[2] + 0.2] ==> q[1] + 0.1, 0.5]
//FIX// let p, sp = T * 16 ==> let p: P3, sp = T * 16
//FIX// [h[0], h[1], h[2] + 0.05] ==> [h[0], h[1], 0.4]
