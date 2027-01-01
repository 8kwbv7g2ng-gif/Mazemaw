// ダリオ：部品の付け方と、技の光。動きの数字は Tools/puppet/dario.json から作る（art/dario_moves.json）。場所は、決まった立ち絵（Tools/character-src/redraw/dario.webp）の画素
import { lerp, move, rnd } from "../lamp";
import type { Cast, Pose } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 武器を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);

export const DARIO: Cast = {
    parts: [
        ["upper-b", { on: "L", seg: 0, fabric: 0.4 }],
        ["fore-b", { on: "L", seg: 1 }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["cloth", { on: { from: "hip", a: [690, 760], b: [682, 985], points: 3, stiff: 220, drag: 7, wind: 110, flutter: 1.2, limit: 16, push: ["fR", 0.25], flat: true } }],
        ["torso", { on: "body" }],
        ["tab", { on: "hip" }],
        ["tasset-b", { on: { from: "hip", a: [735, 722], b: [780, 802], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [600, 712], b: [556, 846], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fR", 0.4] } }],
        ["belt", { on: "hip" }],
        ["pauldron-b", { on: { tilt: "L", at: [745, 430], k: 0.25, slip: 0.3 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4 }],
        ["pauldron", { on: { tilt: "R", at: [545, 430], k: 1 } }],
        ["hammer", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1 }],
    ],
    tall: [76, 354],
    round: { arm: 10, leg: 22, foot: 9 },
    marks: { eye: [693, 344] },
    sway: { hx: [0, 0, 0.7], hy: [-0.7, 0, 0], pa: [0, 0, 0.3], ca: [-1.4, 0, 0.6], puff: [0.035, 0, 0], ha: [0, 1.4, -0.6], Ru: [0, 1.6, 0], Rf: [0, -1.2, 0], Lu: [0, 1.2, 0], Lf: [0, -1.4, 0] },
    acts: {
        // 鉄つちで、上からなぐる：いらいらと大またで踏みこみ、盾の腕をうしろへ引いて、鉄つちを頭の上から力いっぱいふり下ろす
        attack: { wide: true, shake: [{ t: 0.31, px: 5, sec: 0.25 }], hits: [[0.31, [1.42, 1.02], 1.5, C.hurt]], trail: [{ item: "item", f: [0.435, 1.087], n: 16, c: C.blush }], light: f => { f.dust(0.31, 0.78, 1); } },
        // 盾をたたいて、衝撃を飛ばす：鉄つちで自分の盾をガーンとたたき、その音と衝撃を、敵へまっすぐ飛ばす
        magic: {
            wide: true,
            shake: [{ t: 0.27, px: 4, sec: 0.22 }, { t: 0.58, px: 3, sec: 0.2 }], hits: [[0.27, [0.62, 1.1], 0.9, C.gold], [0.58, [1.84, 1.05], 1.5, C.hurt]],
            light: (f, b) => { f.shock(0.27, 0.3, [0.62, 1.1, 0.5], 0.6, C.sun); f.wave(0.29, 0.58, [0.75, 1.08, 0.4], [1.85, 1.05, 0.4], 0.46, C.amber, 0.12, 4); },
        },
        // とげの盾を突き出す：とげの盾をドンと前へ突き出して受け、そのまま押し返す
        guard: { shake: [{ t: 0.27, px: 3, sec: 0.2 }, { t: 0.42, px: 3, sec: 0.19 }], light: f => { f.star(0.27, [0.84, 1.12, 0.6], 1.4); f.wave(0.42, 0.62, [0.95, 1.12, 0.4], [1.7, 1.12, 0.4], 0.34, C.amber, 0.09, 2); } },
        // よろけて、地だんだをふむ：よろけたのがくやしくて、かっとなり、ドン、ドンと足をふみ鳴らして怒る
        damage: { shake: [{ t: 0.5, px: 2, sec: 0.17 }, { t: 0.72, px: 2, sec: 0.17 }], light: f => { f.star(0.05, [0.28, 1.12, 0.5], 1.2, C.hurt); f.dust(0.5, 0.22, 0.9); f.dust(0.72, -0.48, 0.9); } },
        // つま先トントン、盾をコツン：待ちきれずに、つま先で床をトントン。ときどき、鉄つちで盾をコツンコツンとたたいて、かかって来いとさそう
        idle: {
            light: (f, b) =>
            {
                const t = f.t % 5.6;
                for (const q of [3.39, 3.68] as const) { const k = (t - q) / 0.2; if (k > 0 && k < 1) { f.ring([0.6, 1.12, 0.6], 0.1 + 0.18 * k, 0.02, C.sun, 1 - k); f.twinkle([0.6, 1.12, 0.65], 0.07 * (1 - k), C.cream, 1 - k, k * 60); } }
            },
        },
        // 倍返し（カウンター）：わざと盾で受け、その力を盾にためる。ため終わったら、2倍にしてなぐり返す
        special: {
            wide: true,
            shake: [{ t: 0.27, px: 4, sec: 0.22 }, { t: 0.96, px: 8, sec: 0.32 }, { t: 1.06, px: 4, sec: 0.22 }], hits: [[0.27, [0.8, 1.12], 1.2, C.gold], [0.96, [1.52, 1.02], 1.7, C.ember], [1.06, [1.6, 1.1], 2.2, C.amber]], trail: [{ item: "item", f: [0.435, 1.13], n: 20, c: C.amber, t: [0.8, 99] }],
            light: (f, b) =>
            {
                const g = f.on(0.27, 1, 0.25), s = move(b.item(0, "item2"), 0.16, 0), h = b.item(0.4); f.glow([s[0], s[1], 0.5], 0.62, C.ember, g * f.k(0.27, 0.5) * (1 - f.k(0.6, 0.84)));
                for (let i = 0; i < 12; i++) { const k = (f.t * 2.2 + rnd(i)) % 1, q = lerp([s[0], s[1], 0.5], [h[0], h[1], 0.5], k); q[1] += Math.sin(k * 3.14) * 0.25 * rnd(i + 4); f.glow(q, 0.07, C.sun, f.on(0.5, 0.92, 0.2) * Math.sin(k * 3.14)); }
                f.glow([h[0], h[1], 0.5], 0.46, C.ember, f.on(0.58, 1.1, 0.3)); f.shock(0.96, 0.4, [1.52, 1.02, 0.5], 0.8, C.ember); f.shock(1.06, 0.5, [1.58, 1.06, 0.5], 1.25, C.sun); f.crack(0.96, 1.5, 1.2); f.dust(0.96, 1.3, 1.4);
            },
        },
        // 起き上がってから、かんかんに怒る：盾を持ったまま、あお向けに倒れる。鉄つちをつえにして、どっこいしょと立つ。うつむいて、ぶるぶるふるえ、顔を上げて大声でほえる。床を踏み鳴らし、盾を鉄つちで2回たたく
        revive: {
            shake: [{ t: 0.5, px: 4, sec: 0.22 }, { t: 2.78, px: 5, sec: 0.25 }, { t: 3.36, px: 5, sec: 0.25 }, { t: 3.64, px: 2, sec: 0.17 }, { t: 3.9, px: 2, sec: 0.18 }],
            light: (f, b) =>
            {
                const s = b.s; f.star(0.06, [0.28, 1.14, 0.5], 1.3, C.hurt); f.dust(0.5, -0.5, 1.3); f.revive(0.95, 2.15, C.gold, -0.16);
                const puff = (t0: number, z: number, n: number, up: number) => { const k = f.k(t0, t0 + 0.55); if (k <= 0 || k >= 1) return; const p = b.head(-0.02, 0.02); for (let i = 0; i < n; i++) f.glow([p[0] + (z > 0 ? -1 : 1) * (0.06 + k * (0.26 + 0.1 * i)) * s, p[1] + (0.04 + k * (up + 0.12 * i)) * s, 0.42 + z], (0.06 + 0.11 * k + 0.02 * i) * s, C.core, (1 - k) * 0.9, false); };
                for (let i = 0; i < 4; i++) puff(2.32 + i * 0.1, i % 2 ? 0.12 : -0.12, 2, 0.3); const a = f.on(2.74, 4.1, 0.12); f.aura(C.ember, a * 0.9, 0.72, 1.75); f.glow([0, 0.9, -0.3], 0.95, C.crimson, a * 0.35, false, 1.1);
                for (let i = 0; i < 9; i++) { const q = (f.t * 1.5 + i / 9) % 1, u = i * 2.4; f.flame([(-0.32 + 0.64 * rnd(i + 2)) * s, (0.55 + q * 1.35) * s, i % 2 ? 0.45 : -0.35], 0.055 * (1 - q * 0.5) * s, C.ember, a * Math.sin(q * 3.14) * 0.9, i); void u; }
                for (let i = 0; i < 3; i++) for (const z of [-0.12, 0.12] as const) puff(2.78 + i * 0.16, z, 3, 0.16); f.roar(2.8, b.head(0.12, -0.06), C.hurt, 3, 1, 24); f.dust(3.36, -0.24, 1.5); f.crack(3.36, -0.22, 1.3);
                for (const t0 of [3.64, 3.9] as const) f.star(t0, b.at(0.34, 1.18, 0.45), 0.95, C.gold);
            },
        },
    },
};
