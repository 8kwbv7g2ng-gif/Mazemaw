// ロッタ：部品の付け方と、技の光。動きの数字は Tools/puppet/lotta.json から作る（art/puppet/lotta_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/lotta3.webp）の画素
import { clamp } from "../bones";
import { type Lamp, lerp, move, type P3, rnd } from "../lamp";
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
        // 財布をふり回して、ガツン：ぱんぱんの財布を、ひもでぶんとふり回し、上から思いきりたたきつける。中身がつまっているので、とても重い
        attack: {
            wide: true,
            shake: [{ t: 0.31, px: 5, sec: 0.24 }], hits: [[0.31, [1.08, 0.98], 1.5, C.sun]],
            light: (f, b) =>
            {
                if (f.t > 0.12 && f.t < 0.36) tail(f, b);
                for (let i = 0; i < 5; i++) { const k = f.k(0.31, 0.78); if (k > 0 && k < 1) { const a = 1.9 + i * 0.55; f.coin([1.08 + Math.cos(a) * k * 0.55, 1 + Math.sin(a) * k * 0.6 - 1.1 * k * k + 0.2 * k, 0.5], 0.032, f.t * 18 + i, 1); } }
            },
        },
        // 金の雨：財布に手をつっこんで、つかんだコインを空へばらまく。きらきら光るコインが、雨のように敵へふりそそぐ
        magic: {
            wide: true,
            shake: [{ t: 1.16, px: 2, sec: 0.18 }], hits: [[0.72, [1.8, 1.42], 0.75, C.sun], [0.82, [1.9, 1.28], 0.85, C.sun], [0.93, [1.8, 1.14], 0.95, C.sun], [1.04, [1.9, 1], 1.05, C.sun], [1.16, [1.8, 0.86], 1.15, C.sun]],
            light: (f, b) =>
            {
                const h = b.at(0.5, 1.82, 0.2);
                for (let i = 0; i < 26; i++) { const t0 = 0.36 + rnd(i) * 0.1, d = 0.34 + 0.5 * rnd(i + 3), k = f.k(t0, t0 + d), x = 1.72 + 0.42 * rnd(i + 9), y = 0.55 + 0.95 * rnd(i + 14); if (k <= 0) continue; const land = t0 + d; if (k < 1) { const p = f.arc([h[0], h[1], 0.45], [x, y, 0.45], 0.75 + 0.5 * rnd(i + 21), k); if (k > 0.5) f.dash(p, [p[0] - 0.02, p[1] + 0.16, 0.4], 0.012, 0.001, C.sun, 0.6, false, 5); f.coin(p, 0.04, f.t * 14 + i * 2); } else { const q = f.k(land, land + 0.34); if (q < 1) f.coin([x + (rnd(i + 30) - 0.5) * 0.5 * q, y + 0.28 * q - 0.95 * q * q * y, 0.5], 0.036, f.t * 14 + i * 2, 1); } }
                f.glow([h[0], h[1], 0.3], 0.3, C.sun, f.on(0.36, 0.62, 0.3) * 0.9, false);
            },
        },
        // 腕を組んで、一歩も引かない：両足をふんばり、腕を組んで真正面から受ける。攻撃は、度胸にはじかれて金の粒になる
        guard: {
            shake: [{ t: 0.27, px: 3, sec: 0.19 }],
            light: (f, b) =>
            {
                f.star(0.27, b.at(0.38, 1.06, 0.6), 1.4, C.sun); f.shock(0.27, 0.42, b.at(0.34, 1.04, 0.55), 0.72, C.sun, 1, 0.6); const k = f.k(0.27, 0.95);
                if (k > 0 && k < 1) for (let i = 0; i < 20; i++) { const a = rnd(i) * 6.283, r = 0.15 + 0.6 * (1 - (1 - k) ** 2) * (0.4 + 0.7 * rnd(i + 4)); f.glow([0.36 + Math.cos(a) * r, 0.92 + Math.sin(a) * r * 0.9 - 0.35 * k * k, 0.5], 0.04, C.sun, (1 - k) * 0.95, false); }
                f.dust(0.28, -0.05, 0.7);
            },
        },
        // 財布だけは、はなさない：とっさに財布を両手でだきしめて、よろける。中身をのぞいて、ぶじを確かめると、にっこり
        damage: { light: (f, b) => { f.star(0.05, b.at(0.16, 1.2, 0.5), 1.1, C.hurt); const p = b.thing("purse", 0, 0.13); f.twinkle([p[0], p[1], 0.5], 0.06, C.sun, f.on(0.9, 1.26, 0.3), f.t * 90); } },
        // 腰に手、ときどき財布をぽんぽん：腰に手を当てて、堂々と立つ。ときどき財布をぽんぽんとたたき、チャリンという音に、にんまりする
        idle: {
            light: (f, b) =>
            {
                const t = f.t % 7;
                for (const t0 of [2.7, 3.06] as const) { const k = clamp((t - t0) / 0.46); if (k > 0 && k < 1) { const q = b.thing("purse"); f.coin([q[0] + 0.1 * k, q[1] + 0.1 + 1.15 * k * (1 - k), 0.5], 0.034, k * 14); f.twinkle([q[0] + 0.05, q[1] + 0.1, 0.5], 0.05, C.cream, Math.sin(k * 3.14), 20); } }
            },
        },
        // 大もうけ：財布の口を開けると、コインが噴水のようにあふれ出す。落ちてくるコインを右へ左へ全部受け止めて、財布はぱんぱんにふくらむ
        special: {
            wide: true,
            shake: [{ t: 0.42, px: 3, sec: 0.19 }],
            light: (f, b) =>
            {
                const p0 = b.at(0.38, 1.24, 0.1);
                for (let i = 0; i < 44; i++) { const t0 = 0.42 + i * 0.018, q = f.t - t0; if (q < 0) continue; const vx = (rnd(i) - 0.5) * 1.7, vy = 2.75 + 0.85 * rnd(i + 5), y = p0[1] + vy * q - 3.6 * q * q, x = p0[0] + vx * q * 0.62, floor = i % 5 === 0 ? 0.04 : 0.98; if (y < floor && q > 0.3) continue; f.coin([x, y, 0.3 + 0.25 * rnd(i + 8)], 0.04, f.t * 13 + i); }
                const h = b.thing("purse", 0, 0.06), a = f.on(0.38, 1.75, 0.12); f.glow([h[0], h[1], 0.1], 0.55, C.sun, a * 0.85, false); const s = f.on(1.7, 2.6, 0.2);
                f.glow([h[0], h[1], 0], 0.5, C.sun, s * 0.8, false);
                for (let i = 0; i < 4; i++) f.twinkle([h[0] + Math.cos(i * 1.9 + 1) * 0.3, h[1] + Math.sin(i * 1.9 + 1) * 0.28, 0.6], 0.06, C.cream, s * clamp(Math.sin(f.t * 9 + i * 1.6) + 0.4), f.t * 60);
            },
        },
        // コインの音で、目をさます：ばたんと倒れて動かない。財布からこぼれたコインがチャリンと鳴ると、手がさっと伸びてつかまえ、はね起きる
        revive: {
            light: (f, b) =>
            {
                const T = f.t; f.star(0.06, b.at(0.14, 1.2, 0.5), 1.1, C.hurt); f.dust(0.54, -0.45, 0.9); const s = b.s, a: P3 = [-0.02 * s, 0.3 * s, 0.5], bb: P3 = [-0.16 * s, 0.05, 0.5];
                if (T > 0.56 && T < 1.62) { let p: P3, sp = T * 16; if (T < 0.78) p = f.arc(a, bb, 0.3, f.k(0.56, 0.78)); else if (T < 0.98) p = [bb[0], bb[1] + 0.26 * f.k(0.78, 0.98) * (1 - f.k(0.78, 0.98)) * 4 * 0.6, 0.5]; else { p = bb; sp = T * 16 * (1 - 0.35 * f.k(1, 1.6)); } f.coin(p, 0.046, sp); for (const t0 of [0.78, 0.98] as const) { f.shock(t0, 0.34, [bb[0], bb[1] + 0.04, 0.5], 0.3, C.sun); f.twinkle([bb[0], bb[1] + 0.05, 0.6], 0.08, C.cream, f.on(t0, t0 + 0.22, 0.3), 20); } f.glow([bb[0], bb[1], 0.3], 0.16, C.sun, 0.8, false); } else if (T >= 1.62 && T < 3.62) { const h = b.hand("R", 0.01, 0.06); f.coin([h[0], h[1], 0.4], 0.04, 0.3 + (T > 2.8 ? Math.sin(T * 6) * 0.5 : 0)); if (T > 2.84) f.twinkle([h[0] + 0.05, h[1] + 0.05, 0.7], 0.09, C.cream, f.on(2.84, 3.3, 0.3), 20); }
                f.revive(1.6, 2.75, C.cream, -0.1);
            },
        },
    },
};
