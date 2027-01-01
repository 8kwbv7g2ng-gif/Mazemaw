// ノア：部品の付け方と、技の光。動きの数字は Tools/puppet/noa.json から作る（art/noa_moves.json）。場所は、決まった立ち絵（Tools/character-src/turned/noa.webp）の画素
import { type Lamp, type P3 } from "../lamp";
import type { Cast, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act;
/** 剣を大きく振って、盾の手がうしろへ下がったら、盾は体の向こう側に描く */
const far = (q: Pose): boolean => (q.Lz ?? 0) < -0.125, near = (q: Pose): boolean => !far(q);
/** 前腕の絵は2通り：立ち絵の、手前へ曲げて短く見える腕と、まっすぐのばした長い腕。画面で見た長さが、これをこえたら、のばした腕にする（立ち絵の短い腕を引きのばすと、つぶれて見える）。手前の腕は、剣を顔の前へ上げたときも（途中で短い腕へ戻ると、ちらつく） */
const LONG = { R: 38.4, L: 35.5 }, long = (k: "R" | "L") => (_: Pose, s: Skeleton): boolean => { const a = s.arm[k], x = a.w[0] - a.e[0], y = a.w[1] - a.e[1], n = Math.hypot(x, y); return n > LONG[k] || (k === "R" && n > 33 && y < -1.6 * Math.abs(x)); };
const short = (k: "R" | "L") => (q: Pose, s: Skeleton): boolean => !long(k)(q, s);
/** のばした腕の絵は、上の側に光が当たっている。下・うしろへ向けたときは、上下を返した絵にして、光がいつも上と左（体の外側）から当たって見えるようにする */
const down = (a: readonly number[], b: readonly number[]): boolean => { const d = Math.atan2((b[1] as number) - (a[1] as number), (b[0] as number) - (a[0] as number)) * 180 / Math.PI; return d > 45 || d < -150; };
const fore = (back: boolean) => (q: Pose, s: Skeleton): boolean => long("R")(q, s) && down(s.arm.R.e, s.arm.R.w) === back, upper = (back: boolean) => (_: Pose, s: Skeleton): boolean => down(s.arm.R.s, s.arm.R.e) === back;

const TOWER: [number, number][] = [[-0.36, 0.94], [0, 1], [0.36, 0.94], [0.38, -0.76], [0, -1], [-0.38, -0.76]];
const groundWave = (f: Lamp, t0: number, x0: number, x1: number, n: number = 7): void => { for (let i = 0; i < n; i++) { const k = f.k(t0 + i * 0.03, t0 + i * 0.03 + 0.34); if (k <= 0 || k >= 1) continue; const u = i / (n - 1), x = x0 + (x1 - x0) * u, h = (0.34 + 0.95 * u) * Math.min(1, k * 5) * (1 - k * 0.35), a = 1 - k; for (const [q, w, c] of [[-0.13, 0.06, C.azure], [0.13, 0.06, C.azure], [0, 0.1, C.azure], [0, 0.045, C.white]] as const) f.dash([x + q * 0.5, 0, 0.35], [x + q + 0.1, h * (q ? 0.62 : 1), 0.35], w, 0.002, c, a, false, 7); f.glow([x, 0.16, 0.3], 0.34, C.azure, a * 0.7); } };

export const NOA: Cast = {
    parts: [
        ["upper-lb", { on: "L", as: "R4", seg: 0 }],
        ["fore-b", { on: "L", as: "R", seg: 1, when: short("L") }],
        ["hand-b", { on: "handL", as: "R" }],
        ["fore-lb", { on: "L", as: "R2", seg: 1, when: long("L") }],
        ["shield", { on: "item2", flip: true, when: far }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["cloth", { on: { from: "hip", a: [475, 605], b: [450, 872], points: 3, stiff: 220, drag: 7, wind: 90, flutter: 1.2, limit: 16, push: ["fR", 0.25], flat: true } }],
        ["torso", { on: "body" }],
        ["tasset-b", { on: { from: "hip", a: [490, 560], b: [508, 680], points: 1, stiff: 420, drag: 14, wind: 10, limit: 14, push: ["fL", 0.4] } }],
        ["tasset-f", { on: { from: "hip", a: [365, 560], b: [345, 712], points: 1, stiff: 420, drag: 14, wind: 10, limit: 12, push: ["fR", 0.35] } }],
        ["head", { on: "head" }],
        ["shield", { on: "item2", flip: true, when: near }],
        ["upper-l", { on: "R", as: "R4", seg: 0, when: upper(false) }],
        ["upper2-l", { on: "R", as: "R5", seg: 0, when: upper(true) }],
        ["collar", { on: { tilt: "R", at: [340, 250], k: 0.08 } }],
        ["pauldron", { on: { tilt: "R", at: [314, 318], k: 1 } }],
        ["fore-f", { on: "R", seg: 1, when: short("R") }],
        ["sword", { on: "item" }],
        ["hand-f", { on: "handR" }],
        ["fore-l", { on: "R", as: "R2", seg: 1, when: fore(false) }],
        ["fore2-l", { on: "R", as: "R3", seg: 1, when: fore(true) }],
    ],
    tall: [29, 354],
    round: { arm: 10, leg: 22, foot: 9 },
    marks: { eye: [437, 205] },
    sway: { hx: [0, 0, 0.3], hy: [-0.35, 0, 0], ca: [-0.7, 0, 0.2], puff: [0.02, 0, 0], ha: [0, 0.6, -0.2], Ru: [0, 0.7, 0], Rf: [0, -0.6, 0], Lu: [0, 0.5, 0], Lf: [0, -0.5, 0] },
    acts: {
        // 盾で殴って、斬り下ろす：剣は肩にかついだまま、体ごと盾でぶつかる。よろけた敵へ、剣を頭の上まで大きく振りかぶって、斬り下ろす。重く、ゆっくり、力強く
        attack: {
            wide: true,
            shake: [{ t: 0.46, px: 6, sec: 0.28 }, { t: 1.08, px: 5, sec: 0.25 }], hits: [[0.46, [1.66, 1.12], 2, C.gold], [1.08, [2.02, 1.1], 1.9, C.steel]], trail: [{ item: "item", f: [0.24, 1], n: 22, c: C.steel, t: [0.97, 1.1] }],
            light: (f, b) => { f.shock(0.46, 0.3, [1.62, 1.12, 0.5], 0.95, C.gold, 1, 0.45); f.dust(0.46, 1.1, 1.6); f.dust(0.44, 0.05, 1.2); f.dust(1.09, 1, 1.1); },
        },
        // 大盾を地面に突き立てる：大盾を高く持ち上げて、地面にドンと突く。青い光が床を走り、敵の足もとからふき上がる
        magic: {
            wide: true,
            shake: [{ t: 0.45, px: 8, sec: 0.32 }, { t: 0.64, px: 4, sec: 0.22 }], hits: [[0.64, [2.24, 0.95], 2, C.sky]],
            light: (f, b) =>
            {
                const x = 1.02; f.shock(0.45, 0.45, [x, 0.05, 0.35], 1, C.azure, 0.22); f.shock(0.5, 0.5, [x, 0.05, 0.35], 1.4, C.steel, 0.22); f.crack(0.45, x, 1.6); f.dust(0.45, x, 1.7); f.glow([x, 0.1, 0.4], 0.6, C.azure, f.on(0.44, 0.84, 0.2));
                groundWave(f, 0.46, 1.2, 2.34); f.shock(0.64, 0.4, [2.26, 0.9, 0.5], 0.9, C.azure); f.rise(2.28, 0.7, 12, 1.5, C.steel, f.on(0.62, 1.15, 0.3), 5, 1.5);
            },
        },
        // 盾を前へ突き出して受ける：盾をぐっと前へ突き出して受け止め、押されたぶんを、体ごと押し返す
        guard: { shake: [{ t: 0.26, px: 3, sec: 0.2 }], light: f => { f.star(0.27, [1, 1.16, 0.6], 1.5); f.shock(0.27, 0.3, [0.98, 1.16, 0.5], 0.55, C.steel, 1, 0.45); f.dust(0.29, -0.38, 0.8); } },
        // 上半身を、大きくのけぞらせる：まともに受けて、上半身が大きくのけぞる。それでも足はその場に残し、前へ戻って構え直す
        damage: { shake: [{ t: 0.05, px: 3, sec: 0.2 }], light: f => { f.star(0.05, [0.4, 1.42, 0.6], 1.5, C.hurt); f.dust(0.1, 0.26, 0.7); } },
        // 剣を肩にかつぐ：剣を肩にかついだまま、静かに息をする。息を2回するうちに1回だけ、肩で剣を軽くはねて、のせ直す
        idle: {},
        // 不動：盾を大地に突き、腰を落とす。体の倍もある青い光の盾が立ち、続けて来る攻撃をまとめて受け止める。本人は、1歩も動かない
        special: {
            wide: true,
            shake: [{ t: 0.24, px: 5, sec: 0.24 }, { t: 0.66, px: 2, sec: 0.17 }, { t: 0.86, px: 2, sec: 0.17 }, { t: 1.08, px: 3, sec: 0.2 }],
            light: (f, b) =>
            {
                const hit = [0.66, 0.86, 1.08], at: P3[] = [[1.42, 1.78, 0.45], [1.42, 0.82, 0.45], [1.42, 1.3, 0.45]], g = 1 - (1 - f.k(0.24, 0.46)) ** 3, bump = hit.reduce((a: number, h: number) => a + (f.t > h ? Math.exp(-(f.t - h) * 9) : 0), 0), a = f.on(0.24, 1.8, 0.1);
                f.crew([[-0.95, 1.55], [-1.45, 1.75]]).forEach((m, i) => { f.friend(m, 0.5 - i * 0.08); f.row(m, C.azure, a); }); f.shock(0.24, 0.5, [0.66, 0.05, 0.35], 1, C.azure, 0.22); f.crack(0.24, 0.66, 1.1); f.dust(0.24, 0.66, 1.3);
                f.wall([1.24, 1.3 * (0.35 + 0.65 * g), 0.35], TOWER, 1.34 * (0.35 + 0.65 * g), C.azure, a * (0.92 + bump * 0.5), 0.98); f.circle(-0.3, 1.45, C.azure, a * 0.75, f.t * 0.5); f.rise(-0.3, 2.4, 12, 1.7, C.steel, a * 0.7, 8, 0.7);
                hit.forEach((h: number, i: number) => { f.star(h, [(at[i] as P3)[0] - 0.02, (at[i] as P3)[1], 0.6], i === 2 ? 1.8 : 1.3, C.steel); f.shock(h, 0.32, [1.3, (at[i] as P3)[1], 0.5], i === 2 ? 0.9 : 0.6, C.white, 1, 0.45); });
            },
        },
        // 立ったまま力つき、剣をにぎり直す：剣は手から落ちても、盾を構えて立ったまま動かなくなる。かぶとの目に光がともり、剣が手にもどると、顔を上げて肩にかつぐ
        revive: {
            shake: [{ t: 1.3, px: 2, sec: 0.16 }],
            light: (f, b) =>
            {
                f.star(0.06, [0.4, 1.42, 0.6], 1.5, C.hurt); f.dust(1.3, -0.7, 0.8); f.revive(1.75, 3.35, C.steel, 0); const e = b.head(0.13, 0.01), a = f.k(2.18, 2.4) * (1 - f.k(3.3, 3.8)); f.glow(e, 0.16, C.sky, a);
                f.twinkle(e, 0.12, C.mist, f.on(2.2, 2.62, 0.3), 20); if ((b.now.d ?? 0) > 0.02 && f.t > 2.3) f.glow(b.item(0.45), 0.55, C.steel, f.on(2.3, 3, 0.3) * 0.8);
            },
        },
    },
};
