// ネロ：部品の付け方と、技の光。動きの数字は Tools/puppet/nero.json から作る（art/puppet/nero_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/nero.webp）の画素
//IMPORT//
import type { Cast, Drape, Leg, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 肩からさげたかばん。帯・かばん・さしてあるステッキは、いっしょに揺れる */
const BAG: Drape = { from: "body", a: [140, 426], via: [[106, 575]], b: [146, 775], points: 2, stiff: 330, drag: 7, wind: 14, limit: 9 };
const book = (q: Pose): boolean => !((q.nobook ?? 0) > 0.5), wide = (q: Pose): boolean => book(q) && (q.bo ?? 1) > 0.4, closed = (q: Pose): boolean => book(q) && !wide(q), drawn = (q: Pose): boolean => !((q.hide2 ?? 1) > 0.5);

/** 立ち絵の、本の上のきらめき（4つの角の星） */
const SPARK = Array.from({ length: 8 }, (_, i): [number, number] => { const u = i / 4 * Math.PI, l = i % 2 ? 0.2 : 1; return [Math.cos(u) * l, Math.sin(u) * l]; });
/** くつは、ひざをつくと、すその中にかくれる（足を前へ出してすわったときは、すそから出る） */
const shown = (k: Leg) => (q: Pose, s: Skeleton): boolean => (q.hy ?? 0) < 258 || s.leg[k].a[0] > s.hip[0] + 40;

/** 片眼鏡がずれている間は、片眼鏡の無い顔をかぶせて、輪とくさりを別に描く */
const slip = (q: Pose): boolean => Math.abs(q.spec ?? 0) > 0.05;

export const NERO: Cast = {
    parts: [
        ["upper-b", { on: "L", seg: 0, fabric: 0.5 }],
        ["shoe-b", { on: "fL", when: shown("fL") }],
        ["shoe-f", { on: "fR", when: shown("fR") }],
        ["robe", { on: "legs", fabric: 0.7 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["sash", { on: { from: "hip", a: [342, 600], b: [346, 860], points: 4, stiff: 190, drag: 7, wind: 60, flutter: 0.8, limit: 12, push: ["fL", 0.55], flat: true } }],
        ["belt", { on: "hip" }],
        ["stick", { on: BAG, when: q => !drawn(q) }],
        ["strap-b", { on: BAG }],
        ["strap", { on: BAG }],
        ["bag", { on: BAG }],
        ["head", { on: "head" }],
        ["bare", { on: "head", when: slip }],
        ["chain", { on: { free: "chain", at: [243, 196], from: "head" }, when: slip }],
        ["lids", { on: "head" }],
        ["mono", { on: { free: "mono", at: [308, 180], from: "head" }, when: slip }],
        ["fur", { on: "body" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.5, sleeve: 0.8 }],
        ["book", { on: { free: "book", at: [500, 470], from: "handL" }, when: wide }],
        ["cover", { on: { free: "book", at: [500, 470], from: "handL" }, when: closed }],
        ["hand-b", { on: "handL" }],
        ["wand", { on: "item2", when: drawn }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6, sleeve: 0.85 }],
    ],
    tall: [107, 354],
    round: { arm: 13, leg: 22, foot: 8 },
    marks: { eye: [308, 176] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 1.2, -0.4], Ru: [0, 1, 0], Rf: [0, -1.2, 0], Rh: [0, 1, 0], Lu: [0, 1, 0], Lf: [0, -1.2, 0], Lh: [0, 1, 0] },
    // 開いた本から、紫の光がもれ、紙と星がまわりに浮いている
    always: (f, b) =>
    {
        const q = b.now, g = q.bg ?? 0.35, open = wide(q) ? 1 : 0, c = b.thing("book"), t = f.t, fly = q.pg ?? 0.5;
        if (book(q)) f.glow([c[0], c[1] + 0.02, -0.2, 1], 0.3 + 0.22 * g, C.iris, 0.3 + 0.55 * g);
        if (!open) return;
        for (const [i, x, y, s] of [[0, -0.02, 0.35, 0.05], [1, 0.13, 0.33, 0.028], [2, -0.1, 0.3, 0.036], [3, 0.06, 0.27, 0.032], [4, 0.29, 0.2, 0.034], [5, 0.24, 0.12, 0.03]] as const) { const p = b.thing("book", x, y + 0.012 * Math.sin(t * 1.3 + i * 2)), k = 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.7 + i * 1.9)); f.glow(p, s * 1.1, C.lilac, 0.35 * k); f.poly(p, SPARK, C.white, k, false, 7, 0, s); }
        // 紙は、いつもは2枚が本の右に浮く。ページがめくれる間（pg が大きいとき）は、上へ舞い上がる
        for (const [i, name, x, y] of [[0, "paper1", 0.245, 0.36], [1, "paper2", 0.27, 0]] as const) if (fly > 0.02) f.prop(name, b.thing("book", x + 0.02 * Math.sin(t * 0.9 + i * 2), y + 0.025 * Math.sin(t * 1.2 + i * 2.6)), 7 * Math.sin(t * 0.8 + i), 1, { a: Math.min(1, fly * 2) });
        if (fly > 0.55) for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i / 4) % 1; f.prop(i % 2 ? "paper1" : "paper2", b.thing("book", 0.05 + 0.2 * Math.sin(k * 5 + i * 2), 0.1 + 0.5 * k), 60 + 200 * k + i * 70, 0.75, { a: Math.sin(k * Math.PI) ** 0.5 * (fly - 0.5) * 2 }); }
    },
    acts: {
//ACTS//
    },
};
//FIX// f.glow(tip, 0.15, C.violet, f.on(0.1, 1.16, 0.2) * 0.8); ==> const back = f.k(0.72, 0.84); f.glow(tip, 0.15 - 0.09 * back, C.violet, f.on(0.1, 1.16, 0.2) * (0.8 - 0.4 * back)); /* back＝くるくる回して、しまう間。石の光を小さくする（変更前は同じ大きさのままで、顔と髪が紫にそまって見えた） */
//FIX// f.ring([p[0], p[1], p[2] + 0.1], ==> f.ring([p[0], p[1], 0.7],
//FIX// tl = k < 1 ? k * 420 : 0; p[1] += Math.sin(k * 3.14) * 0.15; const q = lerp(p, ==> tl = k < 1 ? k * 420 : 0; const q = lerp([p[0], p[1] + Math.sin(k * 3.14) * 0.15, 0.02, 1],
//FIX// f.world.put(q, [Math.cos(tl / 57.3), Math.sin(tl / 57.3), 0], [-Math.sin(tl / 57.3), Math.cos(tl / 57.3), 0], (e: number) => { e.box([0, 0, 0], [0.07, 0.27, 0.19], C.plum); e.box([0, 0.004, 0.006], [0.05, 0.24, 0.19], C.cream, { bare: 1 }); }, 0.85); ==> if (T < 2.98) f.prop(k < 1 ? "cover" : "tome", [q[0] + 0.14 * k, q[1], -0.3 * k, 1], k < 1 ? 30 + tl : -62, 0.9);
//FIX// f.twinkle(b.head(0.13, 0), 0.07, C.white, ==> f.twinkle(b.mark("eye"), 0.035, C.white,
//FIX// f.twinkle(b.head(0.13, 0), 0.06, C.white, ==> f.twinkle(b.mark("eye"), 0.035, C.white,
