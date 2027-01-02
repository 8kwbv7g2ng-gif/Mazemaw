// ジャック：部品の付け方と、技の光。動きの数字は Tools/puppet/jack.json から作る（art/puppet/jack_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/jack.webp）の画素
import { type Lamp, lerp, type P3, rnd } from "../lamp";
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
        // コインを指ではじいて、撃つ：敵へ手を向けて、親指でコインをピンとはじく。コインは金色の弾になって当たり、はね返って、手もとへもどってくる
        attack: {
            wide: true,
            shake: [{ t: 0.33, px: 4, sec: 0.21 }], hits: [[0.33, [1.86, 1.3], 1.7, C.sun]],
            light: (f, b) =>
            {
                const a = b.thing("coin"), bb: P3 = [1.86, 1.3, 0.4], k = f.k(0.268, 0.33);
                if (k > 0 && k < 1) { const p = lerp(a, bb, k), q = lerp(a, bb, Math.max(0, k - 0.75)); f.dash(p, q, 0.075, 0.012, C.sun, 0.95, true); f.dash(p, q, 0.034, 0.004, C.cream, 1, true); f.glow(p, 0.34, C.sun, 1); f.coin(p, 0.075, k * 14); }
                f.star(0.268, a, 0.7, C.cream); flyCoin(f, 0.33, 1.045, [1.82, 1.34, 0.4], b.thing("coin"), 0.85, 5, 0.055); f.twinkle(b.thing("coin"), 0.1, C.cream, f.on(1.04, 1.26, 0.3), 20);
            },
        },
        // 帽子から、大当たり：帽子をさっと取って、口を敵へ向ける。中から金の光が吹き出し、コインと札がなだれのように飛んでいく
        magic: {
            wide: true,
            shake: [{ t: 0.56, px: 2, sec: 0.17 }, { t: 0.68, px: 2, sec: 0.17 }, { t: 0.82, px: 4, sec: 0.21 }], hits: [[0.56, [1.98, 1.34], 1, C.sun], [0.68, [2.02, 1.02], 1.1, C.sun], [0.82, [1.98, 1.18], 1.8, C.cream]],
            light: (f, b) =>
            {
                const T = f.t, o = b.thing("hat", 0, -0.02), a = f.on(0.42, 0.98, 0.1);
                if (a > 0.02) { f.glow(o, 0.55, C.sun, a); f.glow(o, 0.24, C.core, a); for (const [y, w, q] of [[0.3, 0.05, 0.5], [0.12, 0.1, 0.8], [-0.05, 0.1, 0.8], [-0.22, 0.05, 0.5]] as const) f.dash(o, [2.05, 1.18 + y * 1.5, 0.25], 0.05, w * 1.6, C.sun, a * q * 0.55, true); }
                for (let i = 0; i < 16; i++) { const t0 = 0.43 + i * 0.026, t1 = t0 + 0.15 + rnd(i) * 0.05, k = f.k(t0, t1); if (k <= 0 || k >= 1) continue; const p = f.arc(o, [1.98, 0.86 + rnd(i + 5) * 0.72, 0.3 + rnd(i + 9) * 0.2], (rnd(i + 3) - 0.62) * 0.5, k); f.glow(p, 0.13, C.sun, 0.6); if (i % 3 === 1) f.card(p, 0.101, 20 + rnd(i) * 140 + T * 700, T * 16 + i); else f.coin(p, 0.045 + 0.02 * rnd(i + 2), T * 22 + i); }
                f.confetti(0.82, 0.8, [2, 1.2, 0.4], 0.75, 18, 0.6, 3); f.star(0.44, o, 1.1, C.cream);
            },
        },
        // トランプを扇に広げて、盾にする：トランプをぱっと扇に広げて受け止める。すました顔で、くるりとたたむ
        guard: { shake: [{ t: 0.3, px: 2, sec: 0.18 }], light: f => { f.star(0.3, [1.02, 1.34, 0.6], 1.5); f.shock(0.3, 0.3, [0.96, 1.32, 0.5], 0.5, C.gold, 1, 0.45); f.dust(0.38, -0.3, 0.6); } },
        // 帽子が飛び、あわてて受け止める：のけぞった拍子に、帽子が頭からぽんと飛ぶ。あわてて両手をのばし、落ちてきた帽子を受け止めて、深くかぶり直す
        damage: { light: (f, b) => { f.star(0.05, [0.14, 1.54, 0.6], 1.4, C.hurt); flyCoin(f, 0.055, 1.195, b.thing("coin"), b.thing("coin"), 2.3, 12, 0.04); } },
        // コインを軽くはじいて、受ける：コインを親指でピンとはじき上げて、落ちてきたところを受ける。動くのは手と指だけで、体は静かに息をする
        idle: {
            light: (f, b) =>
            {
                const k = f.k(0.36, 1.12); if (k > 0 && k < 1) { const u = 2 * k - 1, p = b.thing("coin", 0, 0.5 * (1 - u * u)); f.glow(p, 0.13, C.sun, 0.45); f.coin(p, 0.036 * b.s, k * 5 * Math.PI * 2 + 0.3); }
                f.twinkle(b.thing("coin"), 0.07, C.cream, f.on(1.13, 1.4, 0.3), 20);
            },
        },
        // 必中の一撃：コインを空高くはじき、落ちてきたコインを手の甲で受けて、そっと開く。「当たり」。指さした敵の上に、大きな金貨がドスンと落ちる
        special: {
            wide: true,
            shake: [{ t: 1.72, px: 8, sec: 0.32 }], hits: [[1.72, [2, 1.15], 2.1, C.gold]],
            light: (f, b) =>
            {
                const s = b.s, k = f.k(0.242, 0.9); if (k > 0 && k < 1) { const u = 2 * k - 1, p = b.thing("coin", 0, 1.55 * (1 - u * u)); f.glow(p, 0.2, C.sun, 0.8); f.coin(p, 0.046 * s, k * 9 * Math.PI * 2); }
                f.star(0.9, b.at(0.42, 1.24, 0.2), 0.8, C.cream); const h = b.hand("L", 0, 0.08); f.twinkle(h, 0.2, C.cream, f.on(1.28, 1.52, 0.25), f.t * 60); f.shock(1.3, 0.42, h, 0.55, C.sun); f.beam(2, 0.3, 3.4, C.sun, f.on(1.46, 1.76, 0.3) * 0.9);
                f.circle(2, 0.62, C.sun, f.on(1.44, 2.2, 0.2), f.t * 2.4); const q = f.k(1.54, 1.72), y = f.t < 1.72 ? 3.9 - 2.75 * q * q : 1.15, a = f.on(1.53, 2.26, 0.04) * (1 - f.k(1.98, 2.26)), c: P3 = [2, y, 0.5], R = 0.62;
                if (a > 0.02) { f.glow([c[0], c[1], -0.2], R * 1.9, C.sun, a * 0.75, false); f.coin(c, R, f.t < 1.72 ? 0.5 * (1 - q) : 0, a > 0.97 ? 1 : a); f.poly([c[0], c[1], 0.62], Array.from({ length: 10 }, (_, i): [number, number] => { const u = i / 10 * 6.283 + 1.571, l = i % 2 ? 0.42 : 1; return [Math.cos(u) * l * (f.t < 1.72 ? Math.max(0.14, Math.cos(0.5 * (1 - q))) : 1), Math.sin(u) * l]; }), C.brass, a > 0.97 ? 1 : a, false, 9, 0, R * 0.42); if (f.t > 1.55 && f.t < 1.74) for (const x of [-0.5, -0.2, 0.2, 0.5] as const) f.dash([2 + x, y + 0.5, 0.4], [2 + x, y + 1.6, 0.4], 0.03, 0.004, C.cream, 0.7, true); }
                f.dust(1.72, 2, 1.9); f.crack(1.72, 2, 1); f.confetti(1.74, 0.9, [2, 1.4, 0.5], 0.95, 26, 0.7, 8);
            },
        },
        // 帽子の下で笑って、はね起きる：あお向けに倒れて、飛んだ帽子が顔にふわりとのる。ぴくりとも動かない……と思ったら、帽子を持ち上げてニヤリ。はね起きて帽子をかぶり、コインを受ける
        revive: {
            shake: [{ t: 0.58, px: 3, sec: 0.2 }],
            light: (f, b) =>
            {
                f.star(0.05, [0.18, 1.42, 0.6], 1.5, C.hurt); f.dust(0.58, -0.55, 1.2); flyCoin(f, 0.14, 0.66, b.thing("coin"), [0.42, 0.05, 0.45], 0.55, 5, 0.04); if (f.t >= 0.66 && f.t < 3.12) { f.coin([0.42, 0.045, 0.45], 0.04, 1.25); }
                f.revive(1.45, 3, C.sun, -0.35); flyCoin(f, 3.12, 3.915, [0.42, 0.05, 0.45], b.thing("coin"), 0.55, 6, 0.04); f.twinkle(b.thing("coin"), 0.1, C.cream, f.on(3.92, 4.16, 0.3), 20);
            },
        },
    },
};
