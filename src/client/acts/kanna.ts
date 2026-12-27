// カンナ：部品の付け方と、技の光。動きの数字は Tools/puppet/kanna.json から作る（art/kanna_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/kanna.webp）の画素
import { type P3, rnd } from "../lamp";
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
        // 引きずって、大きく斬り上げる：引きずった大剣を、体ごとふり回して斬り上げる。剣はそのまま頭の上を1周して、後ろへ落ちる
        attack: {
            wide: true,
            shake: [{ t: 0.34, px: 4, sec: 0.23 }, { t: 0.74, px: 3, sec: 0.2 }], hits: [[0.34, [1.62, 1.02], 1.35, C.hurt]], trail: [{ item: "item", f: [0.489, 0.989], n: 18, c: C.blush }],
            light: (f, b) =>
            {
                f.dust(0.74, b.at(-1.75, 0, 0)[0], 1.1); const k = f.k(0.18, 0.3);
                if (k > 0 && k < 1) { const q = b.item(1.7); for (let i = 0; i < 7; i++) f.dash(q, [q[0] - 0.1 - 0.25 * rnd(i), q[1] + 0.03 + 0.22 * rnd(i + 4), 0.5], 0.008, 0.001, C.gold, 0.9); }
            },
        },
        // 赤い力を、地面からふき上げる：左手に赤い力を集めて、前へ突き出す。力は地面を走り、手をふり上げると、敵の足もとから赤い結晶がふき上がる。顔は、少しも変わらない
        magic: {
            wide: true,
            shake: [{ t: 0.62, px: 2, sec: 0.17 }, { t: 0.98, px: 5, sec: 0.25 }], hits: [[0.62, [1.8, 0.62], 1, C.ember], [0.98, [1.86, 1.12], 1.6, C.crimson]],
            light: (f, b) =>
            {
                const s = b.s, h = b.hand("L", 0.05, 0.05), g = f.on(0.04, 0.58, 0.3);
                if (g > 0) { f.motes(h, 16, 0.55, 0.05, f.k(0.02, 0.4), C.crimson, 0.03, 5, 1); f.swirl([h[0], h[1], 0.3], 0.15 + 0.05 * Math.sin(f.t * 24), C.blood, g, 14, 5); f.glow(h, 0.34, C.blood, g); f.glow([h[0], h[1], 0.35], 0.1, C.blush, g); }
                f.shock(0.45, 0.28, [0.74 * s, 1.18 * s, 0.4], 0.36, C.crimson, 1, 0.5); f.crack(0.46, 0.95, 1.5, C.wine); f.crack(0.54, 1.55, 1.4, C.wine);
                for (let i = 0; i < 11; i++) { const x = 0.74 + i * 0.098; f.thorn(0.46 + i * 0.015, x, 0.12 + 0.024 * i + 0.05 * rnd(i + 2), 0.03 + 0.002 * i, 12 - 24 * rnd(i + 7), 0.12); }
                for (const [i, x, hh, w, q] of [[0, 1.62, 0.42, 0.055, 18], [1, 1.78, 0.6, 0.065, 7], [2, 1.96, 0.52, 0.06, -8], [3, 2.12, 0.38, 0.05, -20]] as const) f.thorn(0.6 + i * 0.012, x, hh, w, q, 0.24); const u = f.on(0.95, 1.62, 0.16);
                f.beam(1.9, 0.62, 2.5, C.blood, u); f.shock(0.97, 0.5, [1.9, 0.04, 0.2], 0.95, C.crimson, 0.22); f.dust(0.98, 1.9, 1.6, C.wrap);
                for (const [i, x, hh, w, q, z] of [[0, 1.9, 1.86, 0.125, 1, -0.45], [1, 1.7, 1.3, 0.1, 11, -0.4], [2, 2.1, 1.38, 0.105, -10, -0.4], [3, 1.56, 0.86, 0.08, 22, 0.55], [4, 2.24, 0.9, 0.08, -21, 0.55], [5, 1.76, 0.6, 0.07, 9, 0.7], [6, 2.03, 0.66, 0.072, -8, 0.7]] as const) f.thorn(0.945 + i * 0.01, x, hh, w, q, 0.42);
                f.rise(1.9, 0.9, 16, 2, C.crimson, u, 7, 1.7); const a = f.on(0.3, 1.7, 0.2); f.aura(C.blood, a * 0.7, 0.55, 1.4);
            },
        },
        // 大剣のかげに入る：大剣を目の前の床に突き立て、大きな刃のかげにかくれる
        guard: { shake: [{ t: 0.2, px: 2, sec: 0.17 }, { t: 0.3, px: 2, sec: 0.18 }], light: (f, b) => { f.star(0.3, b.at(0.46, 1.12, 0.4), 1.3); f.dust(0.2, 0.24, 0.8); } },
        // 体だけ飛んで、顔は前のまま：体はくの字に折れて押し下げられるのに、顔はぴくりともせず、敵を見たまま
        damage: { light: (f, b) => { f.star(0.05, b.at(0.1, 1.06, 0.4), 1.2, C.hurt); f.dust(0.08, -0.16, 0.8); } },
        // ほとんど動かず、包帯を巻き直す：人形のように静かに立つ。ときどき、ほどけた包帯のはしを口でくわえて、きゅっと締め直す
        idle: {},
        // 痛みの力：うつむいて力をため、包帯がはじけ飛ぶ。赤い力が吹き出し、あの大剣を片手で高くかかげる
        special: {
            shake: [{ t: 0.66, px: 5, sec: 0.24 }, { t: 1.6, px: 3, sec: 0.2 }],
            light: (f, b) =>
            {
                const g = f.on(0.6, 2.95, 0.14); f.aura(C.blood, g, 0.6, 1.55); f.shock(0.66, 0.5, b.at(0, 1, -0.4), 1.2, C.crimson); f.dust(0.66, 0, 1.2, C.wrap); f.dust(2.7, -1.4, 1); const k = f.k(0.62, 1.5);
                if (k > 0 && k < 1) for (let i = 0; i < 6; i++) { const h = b.hand(i % 2 ? "L" : "R"), a0 = i * 1.05 + 0.4, pts: P3[] = []; for (let j = 0; j <= 16; j++) { const u = j / 16, r = (0.1 + 0.75 * (1 - (1 - k) ** 2)) * (0.25 + u * 0.8), a = a0 + u * 2.2 + k * 2.4; pts.push([h[0] + Math.cos(a) * r, h[1] + Math.sin(a) * r * 0.8 + k * 0.25, 0.2 + Math.sin(a * 2) * 0.1]); } f.ribbon(pts, (u: number) => 0.022 * Math.sin(Math.max(0.05, u) * 3) * (1 - k * 0.6) + 0.002, i % 3 ? C.blush : C.coral); }
                const tip = b.item(1.2); f.glow(tip, 0.75, C.blood, f.on(1.35, 2.8, 0.2) * 0.8);
            },
        },
        // 赤い力で、ひざから立ち上がる：大剣を落とし、両ひざをついて動かなくなる。どくん、と赤い力が脈うち、床からふき上がる力に押されて、うつむいたまま立つ。顔を上げると、大剣が手に飛んでもどる
        revive: {
            shake: [{ t: 0.38, px: 2, sec: 0.18 }, { t: 1.62, px: 2, sec: 0.16 }, { t: 2.02, px: 2, sec: 0.17 }, { t: 3, px: 5, sec: 0.24 }, { t: 3.44, px: 3, sec: 0.19 }],
            light: (f, b) =>
            {
                const s = b.s; f.star(0.06, b.at(0.1, 1.14, 0.4), 1.2, C.hurt); f.dust(0.38, -0.1, 1); f.dust(0.42, -0.9, 1.1); const x = -0.05, a = f.on(1.55, 3.75, 0.14), up = f.k(2.05, 3);
                for (const t0 of [1.62, 2.02] as const) { f.shock(t0, 0.45, b.chest(0, 0), 0.62, C.crimson); f.shock(t0, 0.55, [x, 0.04, 0.2], 0.8, C.crimson, 0.22); } f.circle(x, 0.6, C.crimson, a, f.t * 2.2);
                f.aura(C.blood, a * (0.55 + 0.45 * up), 0.7, 0.7 + 1.05 * up, x); f.rise(x, 1, 18, 1.9, C.crimson, a * (0.4 + 0.6 * up), 3, 1.5); f.beam(x, 0.95, 2.4, C.blood, f.on(2.05, 3.65, 0.3) * 0.62); const T = 1.15, on = f.on(1.75, 3.25, 0.2);
                for (let i = 0; i < 4; i++) { const u = (f.t / T + i / 4) % 1, at = (q: number) => { const w = q * 7.4 + i * 1.57, r = 0.4 * (1 - q * 0.35); return b.at(x + (b.hip())[0] * q * 0.6 + Math.cos(w) * r, 0.06 + q * (0.45 + (b.head())[1]), Math.sin(w) * r); }; f.comet(at, u, 0.26, 0.026 * s, C.crimson, on * Math.sin(u * Math.PI) ** 0.6, 14); }
                f.shock(3, 0.5, b.at(0, 1.05, 0.4), 1.25, C.crimson); f.shock(3, 0.55, [0, 0.04, 0.2], 1.2, C.crimson, 0.22); f.dust(3, 0, 1.4, C.wrap); f.dust(3.46, -1.35, 1); const pull = f.on(2.98, 3.4, 0.3), m = b.item(0.8);
                if (pull > 0) { f.dash(b.hand("R"), b.item(0), 0.03, 0.012, C.crimson, pull * 0.9, false, 7); for (const q of [0.1, 0.7, 1.3] as const) f.glow(b.item(q), 0.34, C.blood, pull * 0.9); void m; }
            },
        },
    },
};
