// クロエ：部品の付け方と、技の光。動きの数字は Tools/puppet/kuroe.json から作る（art/puppet/kuroe_moves.json）。場所は、決まった立ち絵（Tools/character-src/stand15/kuroe.webp）の画素
//IMPORT//
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の腕は、立ち絵ではそでのかげに隠れている。構えのままなら出さず、動いたら、手前の腕の絵を暗くして描く */
const out = (q: Pose): boolean => Math.hypot((q.Lwx ?? 0) - REST[0], (q.Lwy ?? 0) - REST[1]) > 5, REST = [154.2, 186.1] as const;
/** くつは、立っている間だけ、すそから見える（ひざをつくと、ローブの中に入る） */
const stands = (q: Pose): boolean => (q.hy ?? 0) < 240;

export const KUROE: Cast = {
    parts: [
        ["hair-b", { on: { from: "head", a: [268, 188], b: [178, 505], points: 6, stiff: 130, drag: 5.5, wind: 130, flutter: 1.8, limit: 13 } }],
        ["hand-b", { on: "handL", as: "R", when: out }],
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.6, when: out }],
        ["fore-b", { on: "L", as: "R", seg: 1, fabric: 0.6, sleeve: 0.9, when: out }],
        ["tassel-b", { on: { from: "hip", a: [216, 648], b: [172, 706], points: 1, stiff: 260, drag: 7, wind: 60, limit: 20, push: ["fR", 0.3] } }],
        ["shoe-b", { on: "fL", when: stands }],
        ["shoe-f", { on: "fR", when: stands }],
        ["robe", { on: "legs", fabric: 0.8 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["braid", { on: { from: "hip", a: [404, 556], via: [[428, 660]], b: [402, 822], points: 2, stiff: 240, drag: 8, wind: 40, limit: 8, push: ["fL", 0.7] } }],
        ["belt", { on: "hip" }],
        ["rope", { on: { from: "hip", a: [270, 484], via: [[262, 575]], b: [236, 682], points: 2, stiff: 170, drag: 5, wind: 70, limit: 14, push: ["fR", 0.2] } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hair-f", { on: { from: "head", a: [326, 160], via: [[346, 245]], b: [398, 346], points: 2, stiff: 220, drag: 7, wind: 80, flutter: 1, limit: 10 } }],
        ["orb", { on: { free: "orb", at: [560.5, 313], from: "handR" } }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6, sleeve: 0.9 }],
    ],
    tall: [70, 354],
    round: { arm: 15, leg: 26, foot: 9 },
    marks: { eye: [366, 126] },
    sway: { hx: [0, 0, 0.5], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 1, -0.4], Ru: [0, 1.2, 0], Rf: [0, -1.6, 0], Rh: [0, 1.2, 0] },
    // 水晶玉は、いつもぼんやり光り、中の光がゆっくり回る
    always: (f, b) =>
    {
        const c = b.thing("orb"), g = b.now.og ?? 0.35, t = f.t;
        f.glow(c, 0.2 + 0.2 * g, C.iris, 0.35 + 0.4 * g);
        f.glow(b.thing("orb", 0.05 * Math.cos(t * 1.1), 0.045 * Math.sin(t * 1.1)), 0.05, C.lilac, 0.55, true, 1, 9);
        f.twinkle(b.thing("orb", -0.045 * Math.cos(t * 0.8), 0.05 * Math.sin(t * 0.8 + 1)), 0.035, C.cream, 0.5 + 0.4 * Math.sin(t * 2.3), t * 40);
        if (g > 0.5) f.glow(c, 0.1 + 0.08 * (g - 0.5), C.white, (g - 0.5) * 0.8);
    },
    acts: {
//ACTS//
    },
};
//FIX// light: f => { const T = f.t, a = f.on(0.22, 0.92, 0.15); if (a > 0) for (let i = 1; i < 9; i++) { const h = f.stageAt(T - i * 0.012); ==> light: (f, b) => { const a = f.on(0.22, 0.92, 0.15); if (a > 0) for (let i = 1; i < 9; i++) { const h = b.ago("orb", i * 0.012);
//FIX// const t1 = [0.56, 0.65, 0.74, 0.83, 0.94][i], t0 = ==> const t1 = [0.56, 0.65, 0.74, 0.83, 0.94][i] as number, t0 =
//FIX// if (T < 0.56) { f.t = Math.min(T, 0.266); f.t = T; } ==>
//FIX// const c = b.thing("orb"); f.friend(-1.05 ==> const big = f.on(0.3, 2.1, 0.16), turn = f.k(0.36, 1.45) ** 2; f.clock([0, 1.25, -0.6], 0.98 * (0.5 + 0.5 * f.k(0.3, 0.5)), C.wisteria, big * 0.9, turn * 720, turn * 4320); const c = b.thing("orb"); f.friend(-1.05
//FIX// f.friend(-1.05, 1.55, 0.5); f.friend(-1.6, 1.75, 0.42); ==> const crew = f.crew([[-1.05, 1.55], [-1.6, 1.75]], 1.6); crew.forEach((m, i) => f.friend(m, 0.5 - i * 0.08));
//FIX// for (const [i, x, h] of [[0, -1.05, 1], [1, -1.6, 1.12]] as const) ==> for (const [i, who] of crew.entries())
//FIX// bb: P3 = [x, h, 0.3] ==> bb = f.spot(who, 0.645)
//FIX// for (const x of [-1.05, -1.6] as const) { const g = f.on(1.8, 2.5, 0.3); f.glow([x, 0.9, -0.1], 0.75, C.gold, g * 0.7, false, 1.2); f.rise(x, 0.5, 8, 1.6, C.gold, g, x * 10, 1.2); } ==> for (const m of crew) f.bless(m, C.gold, f.on(1.8, 2.5, 0.3));
