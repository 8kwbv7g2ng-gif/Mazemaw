// ユノ：部品の付け方と、技の光。動きの数字は Tools/puppet/yuno.json から作る（art/puppet/yuno_moves.json）。場所は、決まった立ち絵（Tools/character-src/repaint/yuno.webp）の画素
import { lerp, type P3, rnd } from "../lamp";
import type { Body, Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act, PURPLE = C.wisteria, LILAC = C.lilac;
/** 奥の腕は、立ち絵では、そで口だけが見えている。構えのままなら立ち絵のそで口を出し、動いたら、手前の広いそでの絵を暗くして描く */
const REST = [160.5, 197.7] as const, HOLD = [160.5, 212.5] as const, UP = -89.1;
const out = (q: Pose): boolean => Math.hypot((q.Lwx ?? 0) - REST[0], (q.Lwy ?? 0) - REST[1]) > 5, still = (q: Pose): boolean => !out(q);
/** つえは、立ち絵ではローブのすその後ろ。持ち上げたり傾けたりしたら、体の手前に描く */
const front = (q: Pose): boolean => Math.abs((q.itema ?? UP) - UP) > 4 || Math.hypot((q.Rwx ?? 0) - HOLD[0], (q.Rwy ?? 0) - HOLD[1]) > 4, behind = (q: Pose): boolean => !front(q);
/** 盾の円の形（まん中からの向き） */
const DISC = Array.from({ length: 24 }, (_, i): [number, number] => [Math.sin(i / 24 * 6.283), Math.cos(i / 24 * 6.283)]);

export const YUNO: Cast = {
    parts: [
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.6, when: out }],
        ["fore-b", { on: "L", as: "R", seg: 1, fabric: 0.6, sleeve: 0.9, when: out }],
        ["rest-b", { on: "L", seg: 1, when: still }],
        ["cuff-b", { on: "handL" }],
        ["staff", { on: "item", when: behind }],
        ["boot-b", { on: "fL" }],
        ["boot-f", { on: "fR" }],
        ["robe", { on: "legs", fabric: 0.8 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["tab-b", { on: { from: "hip", a: [257, 612], b: [266, 815], points: 3, stiff: 230, drag: 9, wind: 34, limit: 11, push: ["fL", 0.55], flat: true } }],
        ["tab-f", { on: { from: "hip", a: [150, 612], b: [153, 820], points: 3, stiff: 230, drag: 9, wind: 34, limit: 11, push: ["fR", 0.55], flat: true } }],
        ["belt", { on: "hip" }],
        ["bag", { on: { from: "hip", a: [108, 580], b: [72, 770], points: 1, stiff: 320, drag: 8, wind: 12, down: true, limit: 14 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hair-b", { on: { from: "head", a: [132, 200], b: [102, 292], points: 2, stiff: 300, drag: 10, wind: 36, flutter: 0.6, limit: 8 } }],
        ["collar", { on: "body", fabric: 0.3 }],
        ["staff", { on: "item", when: front }],
        ["drop", { on: { from: "item", a: [438, 157], b: [434, 236], points: 1, stiff: 300, drag: 5, wind: 0, swing: "drop", limit: 38 } }],
        ["hand-b", { on: "handL" }],
        ["cuff-f", { on: "handR" }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.6 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.6, sleeve: 0.9 }],
    ],
    tall: [90, 354],
    round: { arm: 14, leg: 24, foot: 9 },
    marks: { eye: [215, 238] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-0.8, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 0.8, -0.4], Ru: [0, 0.9, 0], Rf: [0, -1.2, 0], Rh: [0, 0.6, 0] },
    // しずくは、いつもぼんやり光る（dg＝光の強さ）
    always: (f, b) => { const g = b.now.dg ?? 0.3; f.glow(b.thing("drop"), 0.16 + 0.22 * g, C.amethyst, 0.35 + 0.6 * g); },
    acts: {
        // 目をつぶって、つえで思いきり叩く：両手でつえを振りかぶり、目をぎゅっとつぶって、全身で振り下ろす。当たったかどうか、しばらくしてから、そっと目を開けて確かめる
        attack: {
            wide: true,
            shake: [{ t: 0.56, px: 4, sec: 0.21 }], hits: [[0.56, [1.5, 0.96], 1.6, C.wisteria]], trail: [{ item: "item", f: [0.488, 1.047], n: 20, c: C.wisteria, t: [0.38, 0.59] }],
            light: (f, b) => { f.motes(b.at(1.7, 1.02, 0.4), 10, 0.1, 0.55, f.k(0.56, 1.05), C.lilac, 0.03, 3, 0.9); f.dust(0.56, 0.5, 0.7); },
        },
        // 地面を突いて、光の柱を立てる：つえを持ち上げて、地面をトンと突く。敵の足もとから、紫の光の柱がまっすぐ立つ。本人は、つえにすがって祈る
        magic: {
            wide: true,
            shake: [{ t: 0.52, px: 2, sec: 0.16 }, { t: 0.62, px: 3, sec: 0.2 }], hits: [[0.63, [1.78, 0.95], 1.2, C.lilac]],
            light: (f, b) =>
            {
                const x = 0.39, a = f.on(0.59, 1.3, 0.14); f.motes(b.thing("drop"), 9, 0.55, 0.05, f.k(0.04, 0.5), C.amethyst, 0.025, 9, 0.9); f.shock(0.52, 0.42, [x, 0.04, 0.35], 0.8, C.amethyst, 0.22); f.dust(0.52, x, 0.6);
                f.circle(1.8, 0.52, C.amethyst, f.on(0.5, 1.4, 0.2), f.t * 2.2); f.beam(1.8, 0.52, 3.2, C.amethyst, a * 1.5); f.shock(0.62, 0.45, [1.8, 0.05, 0.3], 0.9, C.lilac, 0.22); f.rise(1.8, 0.7, 14, 1.7, C.lilac, f.on(0.62, 1.5, 0.3), 5, 1.4);
            },
        },
        // しずくの光で、丸い盾を張る：つえを前へかざすと、しずくから光があふれて、自分より大きな丸い盾になる。押されても、盾は最後まで消さない
        guard: {
            shake: [{ t: 0.44, px: 2, sec: 0.17 }],
            light: (f, b) =>
            {
                const g = 1 - (1 - f.k(0.1, 0.24)) ** 3, bump = f.t > 0.44 ? Math.exp(-(f.t - 0.44) * 8) : 0, a = f.on(0.1, 0.98, 0.14), c: P3 = [0.94 - bump * 0.05, 0.86, 0.3], R = 0.8 * (0.25 + 0.75 * g) * (1 + bump * 0.05);
                f.wall(c, DISC, R, C.amethyst, a * (1 + bump * 0.7), 0.4); for (const q of [0.62, 0.34] as const) f.ring(c, R * q, 0.01, C.lilac, a * 0.8, { rx: 0.4 });
                for (let i = 0; i < 12; i++) { const k = f.k(0.08 + i * 0.012, 0.24 + i * 0.012), u = i / 12 * 6.283; if (k > 0 && k < 1) f.glow(lerp(b.thing("drop"), [c[0] + Math.sin(u) * R * 0.4, c[1] + Math.cos(u) * R, 0.4], k), 0.07, C.lilac, 0.95); }
                f.star(0.44, [1.28, 0.92, 0.6], 1.4, C.lilac); f.shock(0.44, 0.32, [1.2, 0.92, 0.5], 0.5, C.white, 1, 0.45);
            },
        },
        // よろけて、つえにすがる：うしろへよろけて、つえをついて体を支える。頭を下げて痛みをこらえ、また立ち直る
        damage: { light: (f, b) => { f.star(0.05, [0.16, 1.04, 0.6], 1.2, C.hurt); f.dust(0.3, -0.28, 0.5); } },
        // 静かに息をする：つえを持って、静かに息をする。髪もすそも、ほとんどゆれない。しずくだけが、ときどきキラッと光る
        idle: { light: (f, b) => { f.twinkle(b.thing("drop"), 0.11, C.white, f.on(1.45, 2.05, 0.4), 20 + f.t * 12); } },
        // 奇跡の手：つえを胸に抱いて祈ると、しずくに光が集まる。高くかかげると、光が2つぶずつ、仲間みんなに降りそそぐ。2回ぶんの癒やし
        special: {
            wide: true,
            light: (f, b) =>
            {
                const d = b.thing("drop"), X = [-1.2, -0.66, 0.98], H = [1.75, 1.6, 1.68]; f.motes(d, 16, 0.85, 0.04, f.k(0.15, 1.25), C.lilac, 0.03, 2, 1); f.twinkle(d, 0.13 + 0.14 * f.k(1.3, 1.44), C.white, f.on(1.05, 2.45, 0.25), f.t * 50);
                f.shock(1.4, 0.5, d, 0.75, C.lilac); f.circle(-0.1, 1.75, C.fern, f.on(1.55, 2.6, 0.25), f.t * 0.6);
                X.forEach((x: number, i: number) => { const t1 = 1.76 + i * 0.05, t2 = t1 + 0.24, on = f.k(t1, t1 + 0.14) * (1 - f.k(2.45, 2.8)); f.friend(x, (H[i] as number), 0.42 + 0.3 * on, on > 0.3 ? C.sprout : C.dust); if (on > 0.02) { f.glow([x, (H[i] as number) * 0.5, -0.35], (H[i] as number) * 0.56, C.fern, on * 0.5, false, 1.1); f.rise(x, 0.42, 9, (H[i] as number), C.sprout, on, 20 + i, 1.1); } [t1, t2].forEach((q: number, j: number) => { const k = f.k(q - 0.34, q); if (k > 0 && k < 1) { const to: P3 = [x, (H[i] as number) * 0.8, 0.2], p = f.arc(d, to, 0.35 + j * 0.22, k), o = f.arc(d, to, 0.35 + j * 0.22, Math.max(0, k - 0.16)); f.dash(p, o, 0.035, 0.004, C.cream, 0.95, false, 7); f.glow(p, 0.13, C.sprout, 0.95); } f.star(q, [x, (H[i] as number) * 0.8, 0.3], 0.75, C.sprout); f.shock(q, 0.34, [x, (H[i] as number) * 0.62, 0.2], 0.42 + j * 0.14, C.sprout); }); });
            },
        },
        // 前に倒れ、つえにつかまって立つ：つえから手が離れ、ひざをついて、前へばたりと倒れる。しずくが光ると、手をのばしてつえをつかむ。床に突いて、ひざ、足の順に立ち上がり、そでで涙をふく
        revive: {
            wide: true,
            shake: [{ t: 0.68, px: 3, sec: 0.19 }],
            light: (f, b) =>
            {
                f.star(0.05, [0.16, 1.04, 0.6], 1.2, C.hurt); f.dust(0.46, 0, 0.9); f.dust(0.68, 0.55, 1.1); f.dust(0.69, 1.2, 0.8); const d = b.thing("drop"), a = f.on(1.6, 3.8, 0.22); f.twinkle(d, 0.16, C.white, f.on(1.62, 2.6, 0.3), f.t * 40);
                for (let i = 0; i < 16; i++) { const q = (f.t * 0.8 + i / 16) % 1, to = b.at(0.05 + rnd(i) * 0.75, 0.06 + rnd(i + 4) * 0.3 + 0.5 * f.k(2.4, 3.6) * rnd(i + 9), 0.3); f.glow(lerp(d, to, q * q * (3 - 2 * q)), 0.055, C.lilac, a * Math.sin(q * 3.14)); }
                f.revive(1.7, 3.8, C.lilac, 0.16);
                if (f.t > 4.12 && f.t < 4.8) for (let i = 0; i < 3; i++) { const q = f.k(4.24 + i * 0.1, 4.56 + i * 0.1); if (q > 0 && q < 1) { const p = b.head(0.13, 0); f.glow([p[0] + 0.05 + q * 0.14 + i * 0.02, p[1] + 0.03 * Math.sin(q * 3.1) - q * q * 0.16, 0.4], 0.03, C.steel, 1 - q); } }
            },
        },
    },
};
