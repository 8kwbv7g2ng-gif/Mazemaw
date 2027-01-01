// 選んでもらっている間の動き（<id>.json の trial。待機の案 idle1〜5 など）に付ける光。ゲームには入らない。
// 選ばれたら、その光を src/client/acts/<id>.ts（Tools/puppet/cast/<id>.ts）へ移して、ここから消す
import { lightMap, spot } from "../../src/client/acts/vio";
import { move, type Lamp, type P3 } from "../../src/client/lamp";
import type { Act } from "../../src/client/puppet";
import { SKIN } from "../../src/client/skin";

const C = SKIN.act;

/** ヴィオが指でなぞる道すじ（−1〜1）。Tools/pose-guides/all20/src/moves/five.mjs の、ヴィオの待機・案3の手の通り道と同じ数 */
const WAY = [[-0.8, -0.62], [-0.5, -0.06], [-0.14, 0.04], [0.16, -0.3], [0.48, -0.1], [0.78, 0.5]] as const;
/** 光る地図の上の、山・川・方位の印・なぞった道すじ。体のうしろ（z が−）へ描くので、指は地図の手前に見える。n＝なぞった長さ（0〜1） */
const chart = (f: Lamp, c: P3, k: number, a: number, n: number): void =>
{
    if (a <= 0.02 || k <= 0.02) return;
    const at = (x: number, y: number): P3 => spot(c, x, y, k), line = (p: P3, q: P3, w: number, col: string, al: number): void => f.dash(p, q, w, w, col, al, false, 7);
    for (const [x, y, s] of [[-0.55, 0.5, 0.2], [-0.24, 0.64, 0.15], [0.02, 0.5, 0.17]] as const) { line(at(x - s, y - s * 0.8), at(x, y + s * 0.8), 0.007, C.cream, a); line(at(x, y + s * 0.8), at(x + s, y - s * 0.8), 0.007, C.cream, a); }
    const river = [[0.42, 0.95], [0.3, 0.55], [0.5, 0.24], [0.3, -0.06], [0.44, -0.46], [0.3, -0.95]] as const;
    river.slice(1).forEach(([x, y], i) => { const o = river[i] as readonly [number, number]; line(at(o[0], o[1]), at(x, y), 0.01, C.sky, 0.8 * a); });
    const north = at(-0.1, -0.66); for (const [x, y] of [[0, 0.06], [0.034, 0], [0, -0.045], [-0.034, 0]] as const) f.dash(north, move(north, x, y), 0.011, 0.001, C.cream, a, false, 7);      // 方位の印
    WAY.slice(1).forEach(([x, y], i) =>
    {
        const o = WAY[i] as readonly [number, number];
        for (let j = 0; j < 4; j++) { const u = (i + j / 4) / 5, v = (i + (j + 0.55) / 4) / 5; if (n >= v) line(at(o[0] + (x - o[0]) * j / 4, o[1] + (y - o[1]) * j / 4), at(o[0] + (x - o[0]) * (j + 0.55) / 4, o[1] + (y - o[1]) * (j + 0.55) / 4), 0.012, C.hurt, a * Math.min(1, (n - u) * 30)); }
    });
    if (n >= 1) { const p = at(0.78, 0.5), d = 0.034; line(move(p, -d, -d), move(p, d, d), 0.011, C.hurt, a); line(move(p, -d, d), move(p, d, -d), 0.011, C.hurt, a); }
};

export const LIGHTS: Readonly<Record<string, Readonly<Record<string, Act>>>> = {
    kiri: {
        // 口布を引き上げて、手をはなすと、目が光る
        idle2: { light: (f, b) => { const a = f.on(1.24, 1.84, 0.25); f.glow(b.mark("eye"), 0.06, C.sky, 0.8 * a); f.twinkle(b.head(0.1, 0.03), 0.045, C.steel, f.on(1.3, 1.72, 0.3), 20); } },
        // 床にふれた指先から、気配をさぐる輪が広がる
        idle3: { light: (f, b) => { for (const t of [0.6, 1.12]) f.shock(t, 0.8, [b.hand("L")[0], 0.01], 0.62, C.sky, 0.2); f.glow(b.mark("eye"), 0.07, C.sky, 0.7 * f.on(1.55, 2.75, 0.2)); } },
        // 左右へ、影が分かれて、また重なる。うしろの影は2本のクナイを十字に組み（防ぐ の構え）、前の影は低く身を沈める（攻撃 の入り）
        idle4: {
            light: (f, b) =>
            {
                const k = f.k(0.4, 0.95) * (1 - f.k(1.62, 2.06)), e = k * k * (3 - 2 * k);
                f.ghost(0.2 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "guard", dx: -0.36 * e + 0.014 * Math.sin(f.t * 5), eye: C.sky });
                f.ghost(0.13 * e, C.shade, 0.74 * Math.min(1, k * 2.4), { move: "attack", dx: 0.5 * e + 0.014 * Math.sin(f.t * 5 + 2), eye: C.sky });
                f.glow(b.mark("eye"), 0.06, C.sky, 0.8 * f.on(2.06, 2.62, 0.25)); f.twinkle(b.head(0.1, 0.03), 0.045, C.steel, f.on(2.1, 2.5, 0.3), 20);
            },
        },
    },
    berta: {
        // 石づきを立てた所に、ほこりと小さな輪
        idle1: { light: (f, b) => { f.dust(0.92, -0.42, 0.7); f.shock(0.92, 0.4, [-0.42, 0.01], 0.34, C.gold, 0.2); f.twinkle(b.item(0.94), 0.07, C.cream, f.on(1.2, 1.66, 0.3), f.t * 60); }, trail: [{ item: "item", f: [0.35, 0.98], n: 18, c: C.steel, t: [0.34, 0.86] }] },
        idle2: { light: f => { for (const t of [0.36, 0.76]) { f.dust(t, -0.42, 0.55); f.shock(t, 0.36, [-0.42, 0.01], 0.3, C.gold, 0.2); } } },
        idle4: { light: f => { f.dust(1.42, 0, 0.5); f.dust(1.78, 0.32, 0.8); f.dust(1.78, -0.36, 0.8); f.shock(1.78, 0.36, [0, 0.01], 0.62, C.gold, 0.2); } },
        idle5: { light: (f, b) => { const p = b.item(0.94); f.glow(p, 0.16, C.gold, 0.6 * (f.on(0.42, 0.72, 0.3) + f.on(0.84, 1.54, 0.2))); f.twinkle(p, 0.1, C.cream, f.on(0.44, 0.7, 0.3) + f.on(0.86, 1.5, 0.2), f.t * 60); f.dust(1.98, -0.42, 0.55); } },
    },
    vio: {
        // 指を立てた瞬間に、指先が光る
        idle1: { light: (f, b) => { const p = b.hand("L", 0.01, 0.15), a = f.on(1.86, 2.44, 0.2); f.glow(p, 0.13, C.sun, 0.8 * a); f.twinkle(p, 0.075, C.cream, a, f.t * 40); f.shock(1.88, 0.34, p, 0.2, C.sun); } },
        // 光の地図：指でなぞった所に、道すじが残る。手をにぎると、粒になって消える
        idle3: {
            light: (f, b) =>
            {
                const c: P3 = [0.6, 1.27, -0.2, 1], k = 0.6 * (1 - (1 - f.k(0.24, 0.5)) ** 3) * (1 - 0.7 * f.k(2.36, 2.54)), a = f.on(0.24, 2.54, 0.07);
                lightMap(f, c, k, a, 0); chart(f, c, k, a, f.k(0.62, 1.92));
                if (f.t > 0.6 && f.t < 2.2) f.glow(b.hand("L", 0.15, 0.01), 0.06, C.amber, 0.8);
                f.motes([c[0], c[1], 0.45, 1], 14, 0.08, 0.34, f.k(2.44, 2.98), C.sun, 0.02, 3, 1 - f.k(2.6, 2.98));
            },
        },
    },
};
