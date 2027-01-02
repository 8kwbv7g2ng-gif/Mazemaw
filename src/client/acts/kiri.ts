// キリ：部品の付け方と、技の光。動きの数字は Tools/puppet/kiri.json から作る（art/kiri_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/kiri.webp）の画素
import { type Lamp, rnd } from "../lamp";
import type { Cast, Drape, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の手は、ふだんは印を結んでいる（hide2＝1）。2本目のクナイを抜いて持つ間だけ、手の絵が替わる。替わるのは、手が腰のうしろに隠れている間 */
const sign = (q: Pose): boolean => (q.hide2 ?? 0) > 0.5, armed = (q: Pose): boolean => !sign(q);
/** 印を結ぶ腕の絵は、手を上げる側へ深く曲げてある。腕をのばす時と、ほかの側へ曲げる時は、まっすぐな腕の絵に替える */
const raised = (q: Pose, s: Skeleton): boolean => sign(q) && s.arm.L.bend < -55, straight = (q: Pose, s: Skeleton): boolean => !raised(q, s);
/** 口布をつまむ間だけ、印の手を顔の手前に描く */
const pinch = (q: Pose): boolean => (q.mk ?? 0) > 0.5;
/** 結い髪：束ごとに少しずつずれてなびく。玉ひもは、いちばん軽く揺れる */
const lock = (a: [number, number], b: [number, number], stiff: number, limit: number): Drape => ({ from: "head", a, b, points: 4, stiff, drag: 8, wind: 190, limit });
const SCARF: Drape = { from: "body", a: [430, 230], b: [450, 318], points: 2, stiff: 620, drag: 14, wind: 50, limit: 4 };

/** 影分身の1人。t0＝出る秒、i＝何人目か、far＝前へ走る長さ、up＝跳ぶ高さ。走って斬りつけ、けむりになって消える */
const clone = (f: Lamp, t0: number, i: number, far: number, up = 0): void =>
{
    const u = f.t - t0;
    if (u < 0 || u > 0.92) return;
    const run = 1 - (1 - Math.min(1, u / 0.2)) ** 1.6, sec = u < 0.2 ? 0.14 + u / 0.2 * 0.17 : 0.31 + (u - 0.2);
    f.ghost(Math.min(0.66, sec), C.shade, 0.8 * Math.min(1, u * 14) * (1 - f.k(t0 + 0.52, t0 + 0.74)), { move: "attack", dx: far * run, dy: up * Math.sin(Math.min(1, u / 0.42) * Math.PI), eye: C.sky, reach: 1.25 });
    f.smoke([far + 0.34 + 0.5, 0.85 + up * 0.2], 0.42, C.smoke, 0.55 * f.on(t0 + 0.5, t0 + 0.92, 0.3), i * 7, 8);
};

export const KIRI: Cast = {
    parts: [
        ["sword", { on: "body" }],
        ["cape-in", { on: { from: "body", a: [335, 250], b: [225, 470], points: 7, stiff: 110, drag: 6, wind: 260, flutter: 3, keep: true, limit: 24, late: 0 } }],
        ["cape-out", { on: { from: "body", a: [335, 243], b: [100, 420], points: 7, stiff: 115, drag: 6, wind: 260, flutter: 3, keep: true, limit: 24, late: 0.1 } }],
        ["tail-bead", { on: { from: "head", a: [374, 99], b: [350, 152], points: 3, stiff: 200, drag: 5, wind: 60, limit: 30 } }],
        ["tail-low", { on: lock([388, 88], [306, 146], 300, 22) }],
        ["tail-mid", { on: lock([388, 86], [282, 104], 320, 20) }],
        ["tail-top", { on: lock([390, 80], [312, 74], 340, 20) }],
        // 奥の手がクナイを持つときの腕は、手前の腕の絵を、奥の肩へ（160, 30）ずらして使う（tools/make-rig-art.py の BACK）
        ["knife-back", { on: "item2", when: armed }],
        ["fist-back", { on: "handL", as: "L2", when: armed }],
        ["arm-back", { on: "L", as: "L2", fabric: 0.4, when: straight }],
        ["sign-upper", { on: "L", seg: 0, when: raised }],
        ["sign-fore", { on: "L", seg: 1, when: (q, s) => raised(q, s) && !pinch(q) }],
        ["sign-hand", { on: "handL", when: q => sign(q) && !pinch(q) }],
        ["pelvis", { on: "hip" }],
        ["leg-back", { on: "fL", fabric: 0.9 }],
        ["leg-front", { on: "fR", fabric: 0.9 }],
        ["torso", { on: "body", fabric: 0.4 }],
        // 上着のすそ：前と横の2枚。ももが上がると、押されて付いていく
        ["skirt-r", { on: { from: "hip", a: [505, 530], b: [515, 660], points: 3, stiff: 280, drag: 9, wind: 60, limit: 14, push: ["fL", 0.5], flat: true } }],
        ["skirt-l", { on: { from: "hip", a: [430, 530], b: [430, 660], points: 3, stiff: 260, drag: 8, wind: 60, limit: 16, push: ["fR", 0.45], flat: true }, fabric: 0.4 }],
        ["belt", { on: "body" }],
        // かばんとクナイ入れ：帯からぶら下がり、体が動くと振れる
        ["bag", { on: { from: "hip", a: [345, 520], b: [335, 665], points: 1, stiff: 300, drag: 5, wind: 12, down: true, limit: 16 } }],
        ["pouch", { on: { from: "hip", a: [412, 505], b: [402, 620], points: 1, stiff: 380, drag: 6, wind: 12, down: true, limit: 12 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hair-bang", { on: { from: "head", a: [545, 104], b: [540, 165], points: 2, stiff: 520, drag: 12, wind: 150, limit: 5 } }],
        ["scarf", { on: SCARF }],
        ["sign-fore", { on: "L", seg: 1, when: (q, s) => raised(q, s) && pinch(q) }],
        ["sign-hand", { on: "handL", when: q => sign(q) && pinch(q) }],
        ["knife-front", { on: "item" }],
        ["fist-front", { on: "handR" }],
        ["arm-front", { on: "R", fabric: 0.4 }],
        ["band", { on: SCARF }],
    ],
    tall: [55.3, 354],
    round: { arm: 13, leg: 24, foot: 8 },
    marks: { eye: [512, 152], tie: [393, 88] },
    // 立ち絵がまっすぐな姿勢なので、腰はほとんど動かさず、胸・肩・腕の息で見せる
    sway: { hx: [0, 0, 1.1], hy: [-0.5, 0, 0], pa: [0, 0, 0.5], ca: [-1.1, 0, 1.1], puff: [0.03, 0, 0], ha: [0, 1.5, -1.1], Ru: [0, 1.6, 0], Rf: [0, -2.6, 0], Lu: [0, 1.5, 0], Lf: [0, -2, 0], Lh: [0, 1.5, 1.5] },
    acts: {
        // 左右へ、影が分かれて、また重なる。うしろの影は2本のクナイを十字に組み（防ぐ の構え）、前の影は低く身を沈める（攻撃 の入り）
        idle:
        {
            light: (f, b) =>
            {
                const k = f.k(0.4, 0.95) * (1 - f.k(1.62, 2.06)), e = k * k * (3 - 2 * k);
                f.ghost(0.2 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "guard", dx: -0.36 * e + 0.014 * Math.sin(f.t * 5), eye: C.sky });
                f.ghost(0.13 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "attack", dx: 0.5 * e + 0.014 * Math.sin(f.t * 5 + 2), eye: C.sky });
                f.glow(b.mark("eye"), 0.06, C.sky, 0.8 * f.on(2.06, 2.62, 0.25)); f.twinkle(b.head(0.1, 0.03), 0.045, C.steel, f.on(2.1, 2.5, 0.3), 20);
            },
        },
        // 二連斬り：手前のクナイで斬り上げ、奥のクナイで斬り下ろす
        attack: {
            wide: true, shake: [{ t: 0.31, px: 3, sec: 0.16 }, { t: 0.53, px: 4, sec: 0.2 }], hits: [[0.31, [1.24, 1.18], 1.2, C.steel], [0.53, [1.24, 1.02], 1.4]],
            trail: [{ item: "item", f: [0.07, 1], n: 14, c: C.steel }, { item: "item2", f: [0.07, 1], n: 14, c: C.steel, t: [0.44, 0.62] }],
            light: f =>
            {
                if (f.t > 0.23 && f.t < 0.48) for (let i = 1; i <= 3; i++) f.ghost(f.t - i * 0.035, C.shade, 0.42 - 0.1 * i);
                f.dust(0.16, -0.25, 0.8); f.dust(0.8, 0.5, 0.7);
            },
        },
        // 影分身：両手で印を結ぶと、黒いけむりの中から3人の影が飛び出して、次々に斬りつける
        magic: {
            wide: true, shake: [{ t: 0.4, px: 2, sec: 0.12 }, { t: 0.52, px: 2, sec: 0.12 }, { t: 0.66, px: 3, sec: 0.14 }, { t: 0.88, px: 4, sec: 0.2 }],
            hits: [[0.38, [1.75, 1.3], 1, C.sky], [0.5, [1.78, 1.1], 1, C.sky], [0.62, [1.74, 1.36], 1.1], [0.74, [1.78, 1.02], 1.1, C.sky], [0.86, [1.76, 1.18], 1.4]],
            light: (f, b) =>
            {
                f.glow(b.mark("eye"), 0.07, C.sky, 0.6 * f.on(0.1, 1.05, 0.2));
                f.smoke([0.02, 0.62], 0.4, C.smoke, 0.62 * f.on(0.13, 0.62, 0.28), 3, 9); f.smoke([0.16, 0.34], 0.46, C.smoke, 0.5 * f.on(0.14, 0.74, 0.28), 21, 8);
                clone(f, 0.18, 1, 0.56); clone(f, 0.3, 2, 0.6, 0.46); clone(f, 0.42, 3, 0.72);
            },
        },
        // 2本のクナイを、十字に組んで受ける
        guard: { shake: [{ t: 0.21, px: 3, sec: 0.2 }], light: f => { f.star(0.21, [0.62, 1.3], 1.05); f.dust(0.25, -0.36, 0.7); } },
        // のけぞって、すぐ立て直す
        damage: { light: f => { f.star(0.05, [0.16, 1.2], 1.2, C.hurt); f.dust(0.17, -0.44, 0.6); } },
        // 残像：敵の刃が切ったのは残像で、本人はもう、低く身を沈めて、刃の下をくぐりぬけている
        special: {
            wide: true,
            light: (f, b) =>
            {
                const cut = f.k(0.26, 0.72), a = f.t > 0.1 ? 0.85 * (1 - cut) : 0;
                f.ghost(0, C.navy, a, { dx: 0.1 * cut, eye: C.steel });
                if (f.t > 0.1 && f.t < 0.42) for (const i of [2, 3, 4]) f.ghost(0.1 + (i - 1) * 0.027, C.navy, 0.34 * (1 - f.k(0.16, 0.42)));
                if (f.raid) f.blade(0, 0.26, [0.1, 1.18], [2.2, 1.25]);      // 自分の番に出すとき（影走りなど）は、敵の刃が無い。残像だけを残す
                if (f.raid && f.t >= 0.26 && f.t < 0.46)
                {
                    const k = f.k(0.26, 0.46), x = 0.1 - 1.75 * k;
                    f.glow([x, 1.18], 0.26, C.ember, 0.8 * (1 - k)); f.moon([x + 0.2, 1.18], 0.3, 180, 130, 0.11, C.ember, 1 - k, { add: false }); f.moon([x + 0.2, 1.18], 0.27, 180, 100, 0.05, C.cream, 1 - k, { add: false, z: 7 }); f.dash([x + 0.1, 1.18], [x + 0.9, 1.2], 0.05, 0.002, C.ember, 0.5 * (1 - k));
                }
                if (f.raid) f.cut(0.25, [0.5, 1.22], [-0.46, 1.12]);
                f.smoke([0.02, 0.8], 0.46, C.haze, 0.45 * f.on(0.3, 0.86, 0.35), 5, 9); f.twinkle(b.mark("eye"), 0.07, C.sky, f.on(0.4, 0.72, 0.3), 20); f.dust(0.2, 0.1, 0.8);
            },
        },
        // 影に沈み、影から立つ：ひざからくずれ、足もとの影に沈んで消える。影に青い目が2つ光ると、影の中からせり上がって立つ
        revive: {
            light: (f, b) =>
            {
                f.star(0.06, [0.16, 1.2], 1.2, C.hurt); f.dust(0.46, -0.02, 0.6);
                f.pool(0, 0.56 * f.k(0.4, 0.62) ** 0.7 - 0.44 * f.k(1, 1.24) + 0.46 * f.k(1.52, 1.7) - 0.3 * f.k(2.28, 2.62), Math.min(f.k(0.4, 0.48), 1 - f.k(2.44, 2.72)));
                for (const [t, r] of [[1.02, 0.62], [1.14, 0.44], [1.66, 0.85], [1.84, 0.8]] as const) f.shock(t, 0.5, [0, 0], r, C.sky, 0.2);
                const eye = f.on(1.24, 1.74, 0.2), k = Math.min(1, eye * 1.4);
                for (const q of [-1, 1]) { f.glow([q * 0.062 + 0.01, 0.006], 0.085, C.sky, eye); f.poly([q * 0.062 + 0.01, 0.006], [[-0.04, -0.004 * q], [-0.012, 0.017 * k - 0.002 * q], [0.018, 0.015 * k + 0.002 * q], [0.04, 0.004 * q], [0.01, -0.013 * k], [-0.02, -0.012 * k]], C.mist, eye, false, 9, q * 9); }
                f.glow(b.mark("eye"), 0.08, C.sky, 0.7 * f.on(1.7, 2.6, 0.25));
                for (let i = 0; i < 9; i++) { const q = f.k(1.66 + i * 0.05, 2.16 + i * 0.05); if (q > 0 && q < 1) f.glow([(rnd(i + 3) - 0.5) * 0.9, 0.02 + q * (0.35 + 0.5 * rnd(i))], 0.055 * (1 - q * 0.5), C.night, 0.85 * (1 - q), false); }
            },
        },
    },
};
