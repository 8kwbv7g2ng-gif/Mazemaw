// ヨハン：部品の付け方と、技の光。動きの数字は Tools/puppet/yohan.json から作る（art/puppet/yohan_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/yohan2hat.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** びんを持った手は、体の前へ来たら（くちばしへ運ぶときなど）、腕ごと体の手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? -1) > 0.02, far = (q: Pose): boolean => !near(q), held = (q: Pose): boolean => !((q.vh ?? 0) > 0.5), spread = (q: Pose): boolean => (q.cloak ?? 0) > 0.02;

export const YOHAN: Cast = {
    parts: [
        ["cape-b", { on: { from: "body", a: [530, 360], b: [500, 500], points: 2, stiff: 200, drag: 7, wind: 90, flutter: 1, limit: 14, flat: true } }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.6, when: far }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.6, when: far }],
        ["tail-b", { on: { from: "hip", a: [440, 620], b: [450, 950], points: 3, stiff: 170, drag: 7, wind: 120, flutter: 1.4, limit: 12, push: ["fL", 0.3], flat: true } }],
        ["leg-b", { on: "fL", fabric: 0.4 }],
        ["leg-f", { on: "fR", fabric: 0.4 }],
        ["skirt-b", { on: { from: "hip", a: [448, 545], b: [562, 800], points: 3, stiff: 220, drag: 7, wind: 90, flutter: 1, limit: 14, push: ["fL", 0.45], flat: true } }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["skirt-f", { on: { from: "hip", a: [380, 540], b: [235, 985], points: 5, stiff: 150, drag: 6, wind: 170, flutter: 1.8, limit: 13, push: ["fR", 0.25], flat: true } }],
        ["sheath", { on: { from: "hip", a: [312, 480], b: [252, 590], points: 1, stiff: 380, drag: 9, wind: 12, limit: 14 } }],
        ["buckle", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [345, 505], b: [335, 595], points: 1, stiff: 340, drag: 6, wind: 12, down: true, limit: 14 } }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["cape", { on: { from: "body", a: [440, 300], via: [[340, 335], [225, 380]], b: [130, 440], points: 3, stiff: 170, drag: 6, wind: 210, flutter: 2.4, limit: 16 } }],
        ["hood", { on: "body" }],
        ["head", { on: "head" }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.6, when: near }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.6, when: near }],
        ["smoke", { on: { from: "handL", a: [797, 400], via: [[834, 365], [800, 290], [812, 235], [788, 188], [812, 130]], b: [858, 45], points: 6, stiff: 46, drag: 3.4, wind: 240, flutter: 2.6, limit: 24 }, when: q => held(q) && !((q.nosmoke ?? 0) > 0.5) }],
        ["vial", { on: { free: "vial", at: [772, 374], from: "handL" }, when: held }],
        ["hand-b", { on: "handL" }],
        ["cloak", { on: { veil: "cloak", a: [262, 560], b: [430, 560], foot: 985, hang: ["L", "R"], long: 1.02 }, when: spread }],
        ["lantern", { on: { from: "handR", a: [197, 606], b: [192, 795], points: 1, stiff: 0, drag: 0, wind: 0, swing: "lamp" } }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6 }],
    ],
    tall: [47, 354],
    round: { arm: 13, leg: 24, foot: 9 },
    marks: { eye: [549, 193], beak: [668, 292] },
    sway: { hx: [0, 0, 0.6], hy: [-0.6, 0, 0], pa: [0, 0, 0.3], ca: [-1.4, 0, 0.5], puff: [0.03, 0, 0], ha: [0, 1.6, -0.6], Ru: [0, 1.4, 0], Rf: [0, -1, 0], Lu: [0, 1.6, 0], Lf: [0, -1.8, 0], Lh: [0, 1.2, 0] },
    // 毒のびんは、いつもぼんやり光る。目とランタンは、動きの数字のとおりに光る
    always: (f, b) =>
    {
        const lt = b.now.lt ?? 0, eye = b.now.eye ?? 0;
        if (held(b.now)) f.glow(b.thing("vial", 0, -0.12), 0.17, C.iris, 0.7);
        if (lt > 0.05) f.glow(lerp(b.hand("R"), b.thing("lantern"), 0.62), 0.16 + 0.22 * lt, C.iris, lt);
        f.glow(b.mark("eye"), 0.05 + 0.07 * eye, C.amethyst, 0.25 + 0.75 * eye, true, 1, 9);
    },
    acts: {
//ACTS//
    },
};
//FIX// const P = b.now, a = f.on(0.3, ==> const a = f.on(0.3,
//FIX// b.hand("L", 0.02 + Math.sin((P.va ?? 0) / 57.3) * 0.2, -0.02 - Math.cos((P.va ?? 0) / 57.3) * 0.2 + 0.02), bb = b.head(0.33, -0.12) ==> b.thing("vial", 0, -0.03), bb = b.mark("beak")
//FIX// a = f.on(1.6, 2.16, 0.2), P = b.now ==> a = f.on(1.6, 2.16, 0.2)
//FIX// const u = (P.va ?? 0) / 57.3, c = b.hand("L", 0.02 + Math.sin(u) * 0.2, -0.02 - Math.cos(u) * 0.2 + 0.02), bb = b.head(0.3, -0.08) ==> const c = b.thing("vial", 0, -0.03), bb = b.mark("beak")
