// ジャック：部品の付け方と、技の光。動きの数字は Tools/puppet/jack.json から作る（art/puppet/jack_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/jack.webp）の画素
//IMPORT//
import type { Cast, Drape, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 上着のすそ。表と裏地は、同じ布として揺らす（すき間があかない）。ユーザーに「動きすぎ」と言われたので、ふだんの揺れは小さくする */
const TAIL: Drape = { from: "hip", a: [225, 500], b: [96, 930], points: 4, stiff: 170, drag: 7, wind: 45, flutter: 0.6, limit: 13, push: ["fR", 0.3], flat: true };
/** 帽子は、頭からはなれると、下から、くせ毛がふくらんで出る */
const on = (q: Pose): boolean => (q.hk ?? 0) < 0.01, off = (q: Pose): boolean => !on(q);
/** 奥の二の腕は、立ち絵では、えり巻きのかげ。構えから動いたら、手前の腕の絵を暗くして描く */
const REST = [174.3, 98.5] as const, moved = (q: Pose): boolean => Math.hypot((q.Lwx ?? 0) - REST[0], (q.Lwy ?? 0) - REST[1]) > 6;

/** コインが、a から b へ、山なりに飛ぶ */
const flyCoin = (f: Lamp, t0: number, t1: number, a: P3, b: P3, h: number, n: number, r = 0.055): void =>
{
    const k = f.k(t0, t1);
    if (k <= 0 || k >= 1) return;
    const p = f.arc(a, b, h, k);
    f.glow(p, r * 4.2, C.sun, 0.75); f.coin(p, r, k * n * Math.PI * 2);
};

/** 扇に広げた札の1枚。下の札は、見えている角に小さな印だけを付ける */
const fanCard = (f: Lamp, p: P3, s: number, a: number, i: number, top: boolean): void =>
{
    f.card(p, s, a, 0, C.cream, top ? C.blood : C.cream);
    const u = a / 57.3, at = (x: number, y: number): P3 => [p[0] + (Math.cos(u) * x - Math.sin(u) * y) * s, p[1] + (Math.sin(u) * x + Math.cos(u) * y) * s, p[2], p[3]];
    f.poly(at(0.5, 0.31), [[-0.11, 0], [0, -0.09], [0.11, 0], [0, 0.09]], i % 2 ? C.ink : C.blood, 0.9, false, 8, a, s);
};

export const JACK: Cast = {
    parts: [
        ["flap", { on: { from: "hip", a: [330, 500], b: [332, 915], points: 4, stiff: 190, drag: 8, wind: 35, flutter: 0.5, limit: 11, push: ["fL", 0.25], flat: true } }],
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.4, when: moved }],
        ["sleeve", { on: "L", seg: 0, when: q => !moved(q) }],
        ["coin", { on: { free: "coin", at: [458, 146], from: "handL" }, when: q => (q.cn ?? 1) > 0.5 }],
        ["hand-b", { on: "handL" }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.3 }],
        ["lining", { on: TAIL }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["hips", { on: "hip" }],
        ["pouch", { on: { from: "hip", a: [290, 486], b: [288, 556], points: 1, stiff: 420, drag: 12, wind: 6, limit: 9 } }],
        ["tail-f", { on: TAIL }],
        ["head", { on: "head", when: on }],
        ["bare", { on: "head", when: off }],
        ["lids", { on: "head" }],
        ["scarf", { on: "body", fabric: 0.5 }],
        ["scarf-t", { on: { from: "body", a: [330, 284], b: [380, 432], points: 4, stiff: 170, drag: 6, wind: 90, flutter: 0.8, limit: 14 } }],
        ["plume", { on: { from: "head", a: [246, 70], b: [112, 62], via: [[180, 20]], points: 2, stiff: 260, drag: 6, wind: 50, flutter: 0.8, limit: 12 }, when: on }],
        ["hat", { on: "head", when: on }],
        ["plume", { on: { free: "cap", at: [276, 118], from: "world" }, when: off }],
        ["hat", { on: { free: "cap", at: [276, 118], from: "world" }, when: off }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.3 }],
    ],
    tall: [68, 354],
    round: { arm: 12, leg: 22, foot: 9 },
    marks: { eye: [305, 147] },
    // 待機は、体は静かな呼吸だけ（手はコイントス）
    sway: { hx: [0, 0, 0.3], hy: [-0.4, 0, 0], pa: [0, 0, 0.15], ca: [-0.8, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 0.8, -0.3], Ru: [0, 0.8, 0], Rf: [0, -0.8, 0] },
    // 防ぐときの、扇に広げた札
    always: (f, b) =>
    {
        const q = b.now, n = Math.round(q.fn ?? 0), k = q.fk ?? 1, c = b.hand("L", 0.01, 0.03);
        for (let i = 0; i < n; i++) { const a = (q.fa ?? 88) + (q.fan ?? 2) * (0.5 - i / Math.max(1, n - 1)), r = 0.085 * k * b.s; fanCard(f, [c[0] + Math.cos(a / 57.3) * r, c[1] + Math.sin(a / 57.3) * r, -0.2, 1], 0.088 * k * b.s, a, i, i === n - 1); }
    },
    acts: {
//ACTS//
    },
};
//SKIP// holdL
//FIX// holdL(f) ==> b.thing("coin")
//FIX// , undefined, undefined); ==> );
//FIX// a: P3 = [0.93 * s, 1.36 * s, 0.3], ==> a = b.thing("coin"),
//FIX// const s = b.s, a = b ==> const a = b
//FIX// [0.46 * s, 1.365 * s, 0.1] ==> b.thing("coin")
//FIX// o = b.at((b.now.HA ?? 0)[0] + 0.1, (b.now.HA ?? 0)[1], 0.1), ==> o = b.thing("hat", 0, -0.02),
//FIX// damage: { light: f => ==> damage: { light: (f, b) =>
//FIX// [0.4, 1.66, 0.2], [0.37, 1.69, 0.1], ==> b.thing("coin"), b.thing("coin"),
//FIX// const u = 2 * k - 1, y = 1.6 + 0.5 * (1 - u * u), p = b.at(0.35, y, -0.02); ==> const u = 2 * k - 1, p = b.thing("coin", 0, 0.5 * (1 - u * u));
//FIX// p: P3 = [0.36 * s + 0.04 * k, (1.8 + 1.55 * (1 - u * u) - 0.6 * k) * s, 0.2]; ==> p = b.thing("coin", 0, 1.55 * (1 - u * u));
//FIX// [c[0], c[1], c[2] + 0.12], ==> [c[0], c[1], 0.62],
//FIX// (_: number, i: number) => { const u = i / 10 * 6.283 + 1.571 ==> (_, i): [number, number] => { const u = i / 10 * 6.283 + 1.571
//FIX// const s = b.s; flyCoin(f, 0.14, 0.66, [0.3, 1.56, 0.2], ==> flyCoin(f, 0.14, 0.66, b.thing("coin"),
//FIX// [0.36 * s, 1.455 * s, 0.1] ==> b.thing("coin")
//FIX// C.brass, 1, false, 7, 0, R * 0.42 ==> C.brass, a > 0.97 ? 1 : a, false, 9, 0, R * 0.42
//FIX// if (a > 0.97) f.poly( ==> f.poly(
