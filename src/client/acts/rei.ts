// レイ：部品の付け方と、技の光。動きの数字は Tools/puppet/rei.json から作る（art/rei_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/rei.webp）の画素
import { smooth } from "../bones";
import { blend, lerp, move, type P3, rnd } from "../lamp";
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 奥の手は、体の前へ来たら（両手で円をえがくときなど）、体の手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? -1) > -0.1, far = (q: Pose): boolean => !near(q);

export const REI: Cast = {
    parts: [
        ["tail", { on: { from: "hip", a: [365, 480], via: [[270, 530]], b: [85, 620], points: 2, stiff: 150, drag: 6, wind: 190, flutter: 2.2, limit: 18, flat: true } }],
        ["hand-b", { on: "handL", when: far }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.8, when: far }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.8, when: far }],
        ["foot-b", { on: "fL" }],
        ["leg-b", { on: "fL", fabric: 0.7 }],
        ["foot-f", { on: "fR" }],
        ["leg-f", { on: "fR", fabric: 0.7 }],
        ["torso", { on: "body", fabric: 0.5 }],
        ["knot", { on: { from: "hip", a: [545, 482], b: [540, 690], points: 3, stiff: 200, drag: 7, wind: 90, flutter: 1, limit: 16, push: ["fL", 0.3], flat: true } }],
        ["obi", { on: "hip" }],
        ["hair", { on: { from: "head", a: [402, 60], b: [262, 125], points: 4, stiff: 150, drag: 6, wind: 260, flutter: 2.4, limit: 22 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["hand-b", { on: "handL", when: near }],
        ["upper-b", { on: "L", seg: 0, fabric: 0.8, when: near }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.8, when: near }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.8 }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.8 }],
    ],
    tall: [36, 354],
    round: { arm: 14, leg: 26, foot: 9 },
    marks: { eye: [507, 120] },
    sway: { hx: [0, 0, 0.6], hy: [-0.5, 0, 0], pa: [0, 0, 0.2], ca: [-1, 0, 0.4], puff: [0.03, 0, 0], ha: [0, 0.8, -0.3], Ru: [0, 1.4, 0], Rf: [0, -1.4, 0], Rh: [0, 1.5, 0], Lu: [0, 1.4, 0], Lf: [0, -1.4, 0], Lh: [0, 1.5, 0] },
    acts: {
        // 手のひらで、押し飛ばす：すっとふところに入り、両方の手のひらで、押し出すように打つ。なぐらずに、遠くまで飛ばす
        attack: {
            wide: true,
            shake: [{ t: 0.3, px: 2, sec: 0.18 }], hits: [[0.3, [1.22, 1.22], 1.3, C.mist]],
            light: (f, b) => { f.shock(0.3, 0.35, [1.18, 1.22, 0.5], 0.55, C.steel, 1, 0.5); f.shock(0.36, 0.35, [1.32, 1.22, 0.5], 0.75, C.mist, 1, 0.5); f.dust(0.3, 1.5, 1); },
        },
        // 風を集めて、放つ：両手をゆっくり回して、風を丸く集める。腰まで引いて、敵へそっと放つ
        magic: {
            wide: true,
            shake: [{ t: 0.84, px: 3, sec: 0.19 }], hits: [[0.84, [1.92, 1.1], 1.4, C.mist]],
            light: (f, b) =>
            {
                const c = lerp(b.hand("R"), b.hand("L"), 0.5), g = f.k(0.06, 0.46), a = f.t < 0.62 ? g : 0; f.swirl([c[0], c[1], 0.4], 0.1 + 0.16 * g, C.mist, a); f.motes([c[0], c[1], 0.4], 16, 0.9, 0.1, f.k(0.05, 0.6), C.mist, 0.025, 6, 0.9);
                const k = f.k(0.62, 0.84);
                if (k > 0 && k < 1) { const p: P3 = [0.92 + (1.95 - 0.92) * k, 1.2, 0.4]; f.swirl(p, 0.26 + 0.1 * k, C.mist, 1, 14, 6); for (let i = 0; i < 5; i++) f.dash([p[0] - 0.2, p[1] + (i - 2) * 0.1, 0.4], [p[0] - 0.75, p[1] + (i - 2) * 0.14, 0.4], 0.012, 0.001, C.white, 0.7, false); }
                f.shock(0.84, 0.4, [1.98, 1.15, 0.5], 0.8, C.mist, 1, 0.6);
            },
        },
        // 力を、自分のまわりで回して消す：敵の攻撃を、手のひらで受ける。その力を、自分のまわりでぐるぐる回す。輪はだんだん小さくなり、両手の間で消える
        guard: {
            light: (f, b) =>
            {
                const s = b.s, end: P3 = [0.35, 1.165, 0.09], at = (u: number) => { const q = Math.PI * 2 * 2.5 * u ** 1.12, r = 0.62 * (1 - u) ** 0.72, m = smooth((u - 0.45) / 0.55), c = lerp([0, 1.2, 0], end, m); return b.at(c[0] + Math.cos(q) * r, c[1] - Math.sin(q) * r * 0.3 + 0.06 * Math.cos(q) * (1 - m), c[2] + Math.sin(q) * r * 0.95); };
                const u = f.k(0.27, 1.13), on = u > 0 && u < 1, c = blend(C.ember, C.mint, smooth((u - 0.25) / 0.6));
                if (on) { f.comet(at, u, 0.3 * (1 - u * 0.35), 0.085 * (1 - u * 0.55) * s, c, 1, 26); for (let i = 1; i < 3; i++) f.comet((q: number) => move(at(q), 0, (i - 1.5) * 0.17 * (1 - q) * s, 0), Math.max(0, u - 0.05 * i), 0.2, 0.026 * (1 - u * 0.4) * s, i % 2 ? C.mist : c, 0.8, 16); }
                const w = f.on(0.28, 1.18, 0.25), fl = f.t * 420; for (let i = 0; i < 3; i++) f.ring([0, 0.035, 0.1], (0.42 + 0.14 * i) * s, 0.016, C.mist, w * 0.75, { from: -fl - i * 120, to: -fl - i * 120 + 110, ry: 0.22, add: false });
                const k = f.k(1.12, 1.5), p = b.at(end[0], end[1], end[2]);
                if (k > 0 && k < 1) { f.glow([p[0], p[1], 0.3], 0.3 * (1 - k), C.white, (1 - k) * 0.9); f.ring([p[0], p[1], 0.4], 0.06 + 0.34 * (1 - (1 - k) ** 2), 0.03 * (1 - k) + 0.004, C.mist, (1 - k) * 0.95, { add: false }); f.motes([p[0], p[1], 0.3], 12, 0.04, 0.42, k, C.mist, 0.022, 4, 0.9); }
            },
        },
        // 片足で、後ろへすべる：力にさからわず、片足のまま後ろへすうっとすべって、勢いを逃がす
        damage: {
            light: (f, b) =>
            {
                f.star(0.05, b.at(0.16, 1.18, 0.5), 1.2, C.hurt); const k = f.k(0.08, 0.5);
                if (k > 0 && k < 1) for (let i = 0; i < 9; i++) { const u = rnd(i) * k; f.glow([b.at(-0.29 - 0.27 * u, 0, 0)[0], 0.04 + 0.1 * rnd(i + 3) * k, 0.3], 0.09, C.dust, (1 - k) * 0.7, false); }
            },
        },
        // 両手をゆっくり回す：半身にかまえて、両手で小さな円をゆっくりえがく。息と動きが、ぴったり合っている
        idle: {},
        // 力を、そのまま返す：敵の攻撃をぎりぎりでかわし、流れる力を両手で丸くからめとる。そのまま、もとの持ち主へ返す
        special: {
            wide: true,
            shake: [{ t: 0.9, px: 5, sec: 0.25 }], hits: [[0.9, [1.96, 1.12], 1.9, C.hurt]],
            light: (f, b) =>
            {
                const c = lerp(b.hand("R"), b.hand("L"), 0.5), a = f.on(0.28, 0.8, 0.2); if (a > 0) { f.swirl([c[0], c[1], 0.5], 0.24 + 0.08 * Math.sin(f.t * 20), C.hurt, a, 13, 6); f.glow([c[0], c[1], 0.5], 0.5, C.ember, a * 0.7); }
                f.wave(0.78, 0.92, [1, 1.18, 0.4], [2.05, 1.15, 0.4], 0.62, C.ember, 0.22, 3);
            },
        },
        // はね起きる：あお向けに倒れて、ふうっと1つ息を吐く。足を大きくふり上げ、その反動だけで、ひらりと立つ
        revive: { shake: [{ t: 0.5, px: 2, sec: 0.17 }], light: (f, b) => { f.star(0.06, b.at(0.18, 1.18, 0.5), 1.2, C.hurt); f.dust(0.5, -0.6, 1); f.revive(1.05, 2.2, C.mist, -0.16); f.dust(2.34, 0.02, 0.7); } },
    },
};
