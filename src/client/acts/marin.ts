// マリン：部品の付け方と、技の光。動きの数字は Tools/puppet/marin.json から作る（art/puppet/marin_moves.json）。場所は、決まった立ち絵（Tools/character-src/ideas/marin1.webp）の画素
// 特技は3本ある（special1＝狼、special2＝鷹、special3＝熊）。どれが来るかは、見た目だけの違い
import { clamp, smooth } from "../bones";
import { blend, type Lamp, lerp, type P3 } from "../lamp";
import type { Body, Cast, Drape, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act, NOTE = C.aqua;
/** 首の長い布2本。水の中のように、ゆっくり波うつ */
const LONG: Drape = { from: "body", a: [404, 268], b: [30, 296], via: [[380, 306], [340, 332], [280, 352], [215, 336], [130, 316]], points: 6, stiff: 120, drag: 5, wind: 100, flutter: 1.1, limit: 15 };
const LOW: Drape = { from: "body", a: [408, 270], b: [98, 850], via: [[386, 340], [352, 418], [300, 510], [232, 598], [150, 690], [104, 770]], points: 7, stiff: 120, drag: 5, wind: 80, flutter: 1, limit: 14 };
/** 笛からはなした奥の手（指さす・なでる） */
const palm = (q: Pose): boolean => (q.pm ?? 0) > 0.5, grip = (q: Pose): boolean => !palm(q);
/** 奥の手が笛をにぎっている間だけ、指を笛の手前に描く（離れている間は、体のうしろ） */
const onFlute = (s: Skeleton): boolean => Math.hypot(s.arm.L.g[0] - s.item.item.p[0], s.arm.L.g[1] - s.item.item.p[1]) < 13;

/** 体をめぐる長い布。首の布と同じに、墨のふちと、明るい面・うらの暗い面でぬる。手前を通る所は体の前、奥を通る所は体のうしろ（変更前は1色の帯を、ぜんぶ体の前に描いていた。ゲームの絵の中では、太い線に見えた） */
const cloth = (f: Lamp, path: readonly P3[], w: number, deep: number, a: number): void =>
{
    const z = (i: number): number => ((path[i] as P3)[2] ?? 0) / deep, near = (i: number): boolean => z(i) + z(i + 1) > 0, n = path.length - 1;
    for (let i = 0; i < n; i++)
    {
        const on = near(i), at = (j: number, up: number): P3 => { const p = path[j] as P3; return [p[0], p[1] + up, on ? 0.5 : -0.3]; }, k = Math.abs(z(i) + z(i + 1)) / 2, top = on ? 7 : 5;
        f.ribbon([at(i, 0), at(i + 1, 0)], w, on ? blend(C.teal, C.aqua, 0.25 + 0.7 * k) : blend(C.teal, C.ink, 0.5 - 0.2 * k), a, false, top, true);
        if (on) f.ribbon([at(i, w * 0.42), at(i + 1, w * 0.42)], w * 0.16, C.foam, a * 0.55 * k * k, false, top, true);
        for (const s of [1, -1]) f.ribbon([at(i, w * s), at(i + 1, w * s)], 0.008, C.ink, a, false, top + 1);
        for (const j of [i, i + 1]) if (j === 0 || j === n || near(j - 1) !== near(j)) f.dash(at(j, w + 0.006), at(j, -w - 0.006), 0.008, 0.008, C.ink, a, false, top + 1);
    }
};
/** 獣を呼ぶ高い音：笛の先から、音符が3つのぼる */
const calling = (f: Lamp, b: Body): void =>
{
    const e = b.item(0.4);
    for (let i = 0; i < 3; i++) { const k = f.k(0.22 + i * 0.13, 0.8 + i * 0.13); if (k > 0 && k < 1) f.note([e[0] + 0.1 + k * 0.3, e[1] + 0.1 + k * 0.5, 0.4], 0.13, i % 2 ? C.sea : C.teal, Math.sin(k * 3.14), k * 8); }
};
/** 狼：左からかけて来て、敵にとびかかってかみつく。もどって、すわって、なでてもらい、ひと声ほえて帰る。左から来て、左へ帰る間は、画面の外（x が −3 くらい）から出入りする */
const wolf = (f: Lamp, b: Body): void =>
{
    const T = f.t, sit = smooth(f.k(2.08, 2.26)) - smooth(f.k(2.88, 3));
    calling(f, b);
    if (T < 0.58) return;
    if (T < 1.06)
    {
        const k = f.k(0.58, 1.06), [x, y] = f.pet("wolf", -3.1 + 3.48 * k, 0, { run: T * 3.4 }, 0.55 * k * k, -0.5);
        for (let i = 0; i < 4; i++) f.dash([x - 0.55 - 0.1 * i, y + 0.18 + i * 0.17, -0.6, 1], [x - 1 - 0.1 * i, y + 0.18 + i * 0.17, -0.6, 1], 0.01, 0.001, C.mist, 0.7 * f.on(0.62, 1.1, 0.2), false, 3);
    }
    else if (T < 1.32) { const k = f.k(1.06, 1.32); f.pet("wolf", 0.38 + 0.9 * k, 0.61 * Math.sin(k * 1.9), { run: 0.6 + 0.2 * k, leap: f.k(1.06, 1.13), tilt: 24 - 20 * k, bite: f.k(1.14, 1.26) }, 0.55 + 0.45 * k, k < 0.35 ? -0.5 : 0.4); }
    else if (T < 1.54) { const k = f.k(1.32, 1.54), g = f.k(1.32, 1.38); f.pet("wolf", 1.28 + 0.05 * Math.sin(k * 14) * (1 - k), 0.57 - 0.1 * k * k, { run: 0.8, leap: 1 - g, grab: g, tilt: 4 + 7 * Math.sin(k * 18) * (1 - k), bite: 1 - 0.8 * k, wag: Math.sin(k * 16) }, 1, 0.4); }
    else if (T < 1.8) { const k = f.k(1.54, 1.8); f.pet("wolf", 1.28 - 0.06 * k, 0.47 * (1 - k * k), { grab: 1 - f.k(1.54, 1.68), turn: f.k(1.56, 1.74), tilt: 4 * (1 - k), low: Math.sin(f.k(1.72, 1.92) * 3.14) }, 1, 0.4); }
    else if (T < 2.1) { const k = f.k(1.8, 2.1); f.pet("wolf", 1.22 - 0.2 * k, 0, { run: T * 3.2, turn: 1 }, 1 - smooth(k), -0.4); }
    else if (T < 3) f.pet("wolf", 1.02 - 0.26 * smooth(f.k(2.08, 2.26)), 0, { turn: 1, sit, nod: 0.35 * f.on(2.14, 2.7, 0.2) + 0.1 * Math.sin(T * 9) * f.on(2.2, 2.7, 0.3) - 1.25 * smooth(f.on(2.66, 2.98, 0.35)), bite: 0.55 * f.on(2.7, 2.95, 0.3), wag: Math.sin(T * 15) * 0.7 }, 0, -0.4);
    else f.pet("wolf", 0.76 - 3.9 * f.k(3, 3.52) ** 1.25, 0, { turn: 1, run: T * 3.4 }, 0, -0.5);
    f.cut(1.32, [1.72, 1.36, 0.7], [2.1, 0.92, 0.7], 0.05, C.white, 0.24); f.cut(1.36, [2.1, 1.34, 0.7], [1.74, 0.9, 0.7], 0.044, C.white, 0.24);
    f.dust(1.06, 0.3, 0.8, C.dust, 0.55); f.dust(1.79, 1.15, 0.8, C.dust, 1);
    for (let i = 0; i < 3; i++) { const k = f.k(2.72 + i * 0.08, 3.06 + i * 0.08); if (k > 0 && k < 1) f.ring([0.44 - 0.1 * k, 1.2 + 0.22 * k, 0.4], 0.06 + 0.26 * k, 0.016 * (1 - k * 0.5), C.steel, (1 - k) * 0.9, { add: false }); }
};
/** 熊：どすどすとかけて来て、立ち上がり、前足でたたきつける */
const bear = (f: Lamp, b: Body): void =>
{
    const T = f.t, at = (t: number): number => (t - 0.58) / 0.46;
    calling(f, b);
    if (T < 0.58) return;
    if (T < 1.04) { const k = at(T); f.pet("bear", -3.4 + 4.62 * k, 0, { run: T * 3.2 }, k * k, -0.5); }
    else if (T < 1.62) { const k = smooth(f.k(1.04, 1.17)), e = f.k(1.22, 1.32), d = smooth(f.k(1.44, 1.62)); f.pet("bear", 1.22 + 0.1 * k + 0.08 * e - 0.04 * d, 0, { up: k * (1 - d), paw: k * (1 - e ** 1.6) }, 1, -0.5); }
    else if (T < 2.16) { const k = f.k(1.72, 2.16); f.pet("bear", 1.36 - 0.57 * k, 0, { turn: f.k(1.62, 1.84), run: T * 2.6 }, 1 - smooth(k), -0.5); }
    else if (T < 3) f.pet("bear", 0.79, 0, { turn: 1, sit: smooth(f.k(2.16, 2.34)) - smooth(f.k(2.86, 3)), nod: 0.3 + 0.22 * Math.sin(T * 9) * f.k(2.3, 2.5) }, 0, -0.5);
    else f.pet("bear", 0.79 - 3.9 * f.k(3, 3.56) ** 1.2, 0, { turn: 1, run: T * 2.6 }, 0, -0.5);
    for (const t of [0.74, 0.88, 1.02]) f.dust(t, -3.4 + at(t) * 4.62, 0.9, C.dust, at(t) ** 2);
    f.dust(1.33, 2, 1.4); f.crack(1.32, 2.02, 1.5); f.shock(1.32, 0.34, [1.86, 1.1, 0.5], 0.62, C.gold);
};
/** 鷹：空から来て、まっさかさまに落ち、爪でつかむ。もどって奥の腕にとまり、また空へ帰る */
const hawk = (f: Lamp, b: Body): void =>
{
    const T = f.t, arm = b.fore("L", 0.62, 0.03), on: P3 = [arm[0], arm[1] + 0.19, 0.1];
    calling(f, b);
    if (T < 0.56) return;
    if (T < 1.04) { const k = f.k(0.56, 1.04); f.pet("hawk", -3 + 4.04 * k, 2.02 - 0.22 * Math.sin(k * 3.14) - 0.07 * k, { tilt: -14 + 30 * k, beat: T * 2.9 + 0.04 }, 0.6 * k * k, k < 0.8 ? -0.5 : 0.4); }
    else if (T < 1.32)
    {
        const k = f.k(1.04, 1.32), q = k * k * 0.75 + k * 0.25, x = 1.04 + 0.6 * q, y = 1.95 + 0.06 * Math.sin(Math.min(1, k * 3) * 3.14) - 0.61 * q;
        const p = f.pet("hawk", x, y, { tilt: 16 - 80 * smooth(k * 2.2) + 100 * smooth(k * 2.6 - 1.6), open: 62, fold: 0.85 * Math.sin(Math.min(1, k * 1.25) * 3.14) ** 0.6, claw: f.k(1.18, 1.3) }, 0.6 + 0.4 * k);
        if (k > 0.25) for (let i = 0; i < 3; i++) { const s: P3 = [p[0] - 0.06 + i * 0.08, p[1] + 0.12 + i * 0.05, 0.2, 1]; f.dash(s, [s[0] - 0.16 * k, s[1] + 0.4 * k, 0.2, 1], 0.012, 0.002, C.white, 0.6 * k, false); }
    }
    else if (T < 1.52) { const k = f.k(1.32, 1.52); f.pet("hawk", 1.64 - 0.08 * k, 1.34 + 0.1 * k, { tilt: 36 - 10 * k, beat: 0.2 + k * 0.55, claw: 1 - k * 0.6 }, 1); }
    else if (T < 2.02) { const k = f.k(1.52, 2.02), e = smooth(k), p = lerp(lerp([1.56, 1.44], [1.34, 2.06], e), lerp([1.34, 2.06], on, e), e); f.pet("hawk", p[0], p[1], { turn: clamp(k * 2.6), tilt: 26 - 10 * f.k(1.52, 1.7) + 40 * f.k(1.8, 2), beat: T * 2.7 - 0.35, claw: f.k(1.76, 1.9) * (1 - f.k(1.96, 2.02)), sit: f.k(1.94, 2.02) }, 1 - e); }
    else if (T < 2.9) f.pet("hawk", on[0], on[1], { turn: 1, tilt: 56 - 10 * f.k(2.76, 2.9), open: 48, fold: smooth(f.k(2.04, 2.2) - f.k(2.76, 2.88)), sit: 1, nod: 0.8 * Math.max(0, Math.sin((T - 2.3) * 12)) * f.k(2.28, 2.36) * (1 - f.k(2.62, 2.7)) });
    else
    {
        const k = f.k(2.9, 3.58);
        f.pet("hawk", on[0] - 3.3 * k ** 1.5, on[1] + 1.3 * k ** 1.15, { turn: 1, tilt: 46 - 22 * k, beat: (T - 2.9) * 3 + 0.22, sit: 1 - f.k(2.9, 3) });
        for (let i = 0; i < 3; i++) { const q = f.k(2.92 + i * 0.06, 3.58), x = 0.44 + i * 0.14 + 0.05 * Math.sin(q * 9 + i), y = 1.62 - q * 0.85 + i * 0.06; if (q > 0 && q < 1) f.dash([x, y, 0.5], [x + 0.08, y + 0.08, 0.5], 0.022, 0.005, C.bark, (1 - q) * 0.95, false, 7); }      // 羽根が3枚、舞い落ちる
    }
    f.cut(1.32, [1.7, 1.48, 0.7], [2.08, 1.02, 0.7], 0.042, C.core, 0.26); f.cut(1.35, [1.62, 1.4, 0.7], [1.98, 0.94, 0.7], 0.036, C.core, 0.26);
};
/** 番の終わり：呼んである獣が、1頭ずつ左からかけて来て、敵に当たり、そのまま右へ走りぬける（f.herd＝どの獣が、どの敵に、何秒に当たるか）。体は、構えのまま。場所は、敵の本当の場所を、じかに使う */
const herd = (f: Lamp): void =>
{
    for (const { kind, sec, foes } of f.herd)
    {
        const to = foes.map(i => f.spots[i]).filter(q => q !== undefined), T = f.t - sec, X = to.reduce((n, q) => n + q.x, 0) / Math.max(1, to.length), low = to[0]?.foot ?? 0, at = (a: number, b: number): number => clamp((T - a) / (b - a));
        if (!to.length || T < -0.62 || T > 0.5) continue;
        if (kind === "wolf")
        {
            if (T < -0.17) { const k = at(-0.62, -0.17); f.pet("wolf", -3.5 + (X + 2.2) * k, low * k, { run: f.t * 3.4 }); }
            else if (T < 0) { const k = at(-0.17, 0); f.pet("wolf", X - 1.3 + 0.95 * k, low + 0.6 * Math.sin(k * 1.9), { run: 0.6 + 0.2 * k, leap: clamp(k * 3), tilt: 24 - 20 * k, bite: clamp(k * 2 - 0.8) }); }
            else if (T < 0.07) f.pet("wolf", X - 0.35 + 0.8 * T, low + 0.57, { run: 0.8, leap: 1, tilt: 4, bite: 1 });      // かみついた瞬間だけ、少し止める
            else if (T < 0.24) { const k = at(0.07, 0.24); f.pet("wolf", X - 0.29 + 1.25 * k, low + 0.57 * (1 - k * k), { run: 0.8 + 0.3 * k, leap: 1 - k, tilt: 4 - 14 * k, bite: 1 - k }); }
            else f.pet("wolf", X + 0.96 + 3 * at(0.24, 0.5), low, { run: f.t * 3.4 });
        }
        else if (kind === "bear")
        {
            const x = T < -0.05 ? -4 + (X + 3.1) * at(-0.62, -0.05) : T < 0.1 ? X - 0.9 + 0.5 * at(-0.05, 0.1) : X - 0.4 + 4.2 * at(0.1, 0.5) ** 1.3;      // どすどすと来て、体ごとぶつかる
            f.pet("bear", x, low * clamp((x + 3) / (X + 3)), { run: f.t * 2.9 });
        }
        else
        {
            if (T < -0.2) { const k = at(-0.62, -0.2); f.pet("hawk", -3.2 + (X + 1.7) * k, low + 1.92 - 0.16 * Math.sin(k * 3.14), { tilt: -6 + 22 * k, beat: f.t * 2.9 }); }
            else if (T < 0) { const k = at(-0.2, 0); f.pet("hawk", X - 1.5 + 1.25 * (k * k * 0.5 + k * 0.5), low + 1.92 - 0.57 * k * k, { tilt: 16 - 60 * smooth(k * 2) + 76 * smooth(k * 2 - 1), open: 62, fold: 0.85 * Math.sin(Math.min(1, k * 1.25) * 3.14) ** 0.6, claw: clamp(k * 2 - 0.8) }); }
            else if (T < 0.08) f.pet("hawk", X - 0.25 + 0.6 * T, low + 1.35, { tilt: 32, open: 66, claw: 1 });
            else { const k = at(0.08, 0.5); f.pet("hawk", X - 0.2 + 3.8 * k ** 1.15, low + 1.35 + 0.9 * k, { tilt: 30 - 8 * k, beat: 0.15 + k * 1.2, claw: 1 - clamp(k * 2.5) }); }
        }
        if (!foes.includes(f.pass)) continue;                   // ここから下は、当たった敵1体ずつに
        const z = 0.7;
        if (kind === "bear") { f.star(sec, [1.9, 1.05, 0.6], 1.7, C.gold); f.dust(sec, 2, 1.3); f.shock(sec, 0.3, [1.86, 1.05, 0.5], 0.6, C.gold); }
        else for (let i = 0; i < 3; i++) f.cut(sec + i * 0.03, [1.66 + i * 0.13, 1.42 - i * 0.04, z], [2 + i * 0.12, 0.94 - i * 0.04, z], 0.045, kind === "hawk" ? C.core : C.white, 0.26);
        if (kind !== "bear") f.star(sec, [1.9, 1.12, 0.6], 1.2, C.gold);
    }
};
/** 蘇生：子狼がかけて来て、ほおをなめて起こす。抱きしめてもらったら、左へかけて帰る */
const pup = (f: Lamp): void =>
{
    const T = f.t, lick = Math.sin((T - 1.32) * 19);
    if (T < 0.85) return;
    if (T < 1.32) f.pet("pup", -3.1 + 1.92 * f.k(0.85, 1.32), 0, { run: T * 3.4 });
    else if (T < 2.25) f.pet("pup", -1.18, 0, { nod: 1 + 0.5 * lick * f.k(1.4, 1.5), wag: Math.sin(T * 20), lick: Math.max(0, lick) * f.k(1.4, 1.5) });
    else if (T < 2.55) { const k = f.k(2.25, 2.55); f.pet("pup", -1.18 + 0.56 * k, 0.16 * Math.sin(k * 3.14), { run: T * 2.4 }); }
    else if (T < 3.36) f.pet("pup", -0.62, 0, { sit: 1, nod: 0.1, wag: Math.sin(T * 24) });
    else f.pet("pup", -0.62 - 2.6 * f.k(3.44, 4) ** 1.2, 0, { turn: f.k(3.36, 3.5), run: T * 3.2 });
};

export const MARIN: Cast = {
    parts: [
        ["hair-b", { on: { from: "head", a: [440, 150], b: [345, 436], via: [[424, 214], [398, 276], [372, 340]], points: 4, stiff: 150, drag: 5.5, wind: 80, flutter: 0.9, limit: 13 } }],
        ["tail-b", { on: LOW }],
        ["tail-a", { on: LONG }],
        ["upper-b", { on: "L", as: "R", seg: 0, fabric: 0.5 }],
        ["finger-b", { on: "handL", when: (q, s) => grip(q) && !onFlute(s) }],
        ["palm-b", { on: "handL", when: grip }],
        ["beads-b", { on: "handL", when: grip }],
        ["palm", { on: "handL", as: "L2", when: palm }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.5 }],
        ["leg-f", { on: "fR" }],
        ["leg-b", { on: "fL" }],
        ["skirt", { on: "legs", fabric: 0.8, wrap: 0.72 }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["belt", { on: "hip" }],
        ["beads", { on: { from: "hip", a: [494, 464], b: [490, 543], points: 1, stiff: 420, drag: 10, wind: 8, down: true, limit: 14 } }],
        ["head", { on: "head" }],
        ["lids", { on: "head" }],
        ["collar", { on: "body", fabric: 0.3 }],
        ["lock", { on: { from: "head", a: [472, 136], b: [458, 240], points: 3, stiff: 260, drag: 8, wind: 40, flutter: 0.6, limit: 10 } }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.5 }],
        ["flute", { on: "item" }],
        ["finger-b", { on: "handL", when: (q, s) => grip(q) && onFlute(s) }],
        ["hand-f", { on: "handR" }],
        ["beads-f", { on: "handR" }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.5 }],
    ],
    tall: [86, 356],
    round: { arm: 13, leg: 18, foot: 8 },
    marks: { eye: [508, 145] },
    sway: { hx: [0, 0, 0.3], hy: [-0.3, 0, 0], puff: [0.02, 0, 0] },
    acts: {
        // 笛をふって、音をぶつける：笛をひとふりすると、ひゅうと鳴って、青緑の音の輪が敵に当たる
        attack: { wide: true, hits: [[0.34, [1.48, 1.02], 1.2, C.foam]], trail: [{ item: "item", f: [0.125, 1.05], n: 16, c: C.mint, t: [0.1, 0.4] }], light: f => { f.wave(0.21, 0.34, [0.72, 1.06, 0.4], [1.52, 1.02, 0.4], 0.36, C.aqua, 0.1, 4); } },
        // 音符の波：笛を吹くと、音符が五線の波にのって流れ、次々に敵へぶつかる
        magic: {
            wide: true, hits: [[0.62, [1.84, 1.24], 0.75, C.foam], [0.78, [1.89, 1.15], 0.75, C.foam], [0.94, [1.84, 1.06], 0.75, C.foam], [1.1, [1.89, 0.97], 1.3, C.foam]],
            light: (f, b) =>
            {
                const e = b.item(0.4), a = f.on(0.1, 1.36, 0.16), g = f.k(0.1, 0.56), at = (u: number, o = 0): P3 => [e[0] + (1.86 - e[0]) * u, e[1] + (1.06 - e[1]) * u + Math.sin(u * 7.5 - f.t * 8) * 0.13 * Math.sin(Math.min(1, u * 1.4) * 1.57) + o * (0.4 + u * 0.8), 0.35];
                for (let l = -2; l <= 2; l++) for (let i = 0; i < 26; i++) { const u0 = i / 26 * g, u1 = (i + 1) / 26 * g; f.dash(at(u0, l * 0.045), at(u1, l * 0.045), 0.0055, 0.0055, C.aqua, a * 0.9, false, 5); }
                for (let i = 0; i < 8; i++) { const k = f.k(0.14 + i * 0.08, 0.62 + i * 0.08); if (k <= 0 || k >= 1) continue; const p = at(k, (i % 3 - 1) * 0.045); f.note([p[0], p[1], 0.5], 0.15, i % 2 ? C.teal : C.sea, 1, f.t * 8 + i); }
            },
        },
        // 水の布に、つつまれる：2本の長い布がくるくると体のまわりをめぐり、水の玉のようになって、攻撃をやわらかくはじく
        guard: {
            light: (f, b) =>
            {
                const a = f.on(0.05, 0.96, 0.16), T = f.t, c: P3 = [0.05, 0.82, 0], hit = Math.max(0, 1 - Math.abs(T - 0.3) * 9);
                if (a > 0.02) { const R = 0.74 * (0.7 + 0.3 * f.k(0.05, 0.18)); f.glow([c[0], c[1], -0.3], R * 1.25, C.foam, a * 0.5, false); f.ring([c[0], c[1], 0.5], R + hit * 0.04, 0.02, C.mint, a * 0.9, { add: false }); f.ring([c[0], c[1], 0.5], R * 0.96, 0.05, C.aqua, a * 0.45, { add: false }); for (const s of [0, 1] as const) { const pts: P3[] = []; for (let i = 0; i <= 26; i++) { const u = i / 26, q = u * 5.4 + T * 9 + s * 3.14, h = -0.84 + 1.36 * u; pts.push([c[0] + Math.cos(q) * R * 0.92 * Math.sqrt(Math.max(0.05, 1 - h * h)), c[1] + h * R * 0.95, Math.sin(q) * R * 0.8]); } cloth(f, pts, 0.05, R * 0.8, a); } }
                f.star(0.27, [0.8, 1.02, 0.6], 1, C.mint); f.shock(0.27, 0.4, [0.8, 1.02, 0.6], 0.5, C.foam, 1, 0.5);
            },
        },
        // はだしで、よろける：はだしの足でとととっと下がり、大事な笛を胸に抱きしめる
        damage: { light: (f, b) => { f.star(0.05, b.at(0.12, 1.16, 0.5), 1.1, C.hurt); } },
        // 笛を吹きながら、ゆれる：目を閉じて笛を吹きながら、水草のようにゆらゆらゆれる。ときどき音符が1つ、ふわりとのぼる
        idle: {
            light: (f, b) =>
            {
                const e = b.item(0.4);
                for (let i = 0; i < 2; i++) { const k = (f.t / 5.6 + i / 2) % 1 * 2; if (k < 1) f.note([e[0] + 0.1 + k * 0.3, e[1] + 0.1 + k * 0.55 + Math.sin(k * 9) * 0.03, 0.4], 0.14, i ? C.sea : C.teal, Math.sin(k * 3.14), k * 8); }
            },
        },
        // 獣を呼ぶ（狼）：高い音を吹くと、狼が風のようにかけて来て、敵にとびかかってかみつく。もどってすわった狼の頭をなでてあげると、ひと声ほえて、帰っていく
        special1: { wide: true, shake: [{ t: 1.32, px: 4, sec: 0.22 }], hits: [[1.32, [1.9, 1.1], 1.6, C.gold]], light: wolf },
        // 獣を呼ぶ（鷹）：高い音を吹くと、空から大きな鷹が飛んで来て、まっさかさまに落ち、爪で敵をつかむ。もどって腕にとまると、また空へ帰っていく
        special2: { wide: true, shake: [{ t: 1.32, px: 3, sec: 0.2 }], hits: [[1.32, [1.88, 1.2], 1.4, C.gold]], light: hawk },
        // 獣を呼ぶ（熊）：高い音を吹くと、大きな熊がどすどすとかけて来て、立ち上がり、前足で敵をたたきつける。もどってすわった熊の頭を、よしよしとなでると、のしのし帰っていく
        special3: { wide: true, shake: [{ t: 1.32, px: 5, sec: 0.25 }, { t: 0.86, px: 2, sec: 0.145 }, { t: 1.02, px: 2, sec: 0.15 }], hits: [[1.32, [1.86, 1.12], 1.7, C.gold]], light: bear },
        // 番の終わり：呼んである獣が来て、敵に当たる（前は、緑の霊が敵をすりぬけていた）
        herd: { wide: true, shake: [{ t: 0.62, px: 3, sec: 0.2 }], light: herd },
        // 子狼が、顔をなめて起こす：しずかに倒れる。心配した子狼がかけて来て、ほおをぺろぺろなめると、目をさまして、ぎゅっと抱きしめる
        revive: {
            wide: true,
            light: (f, b) =>
            {
                f.star(0.06, b.at(0.12, 1.16, 0.5), 1.1, C.hurt); f.dust(0.56, -0.45, 0.8); pup(f); f.revive(1.35, 2.9, C.mint, -0.45);
                for (let i = 0; i < 3; i++) { const k = f.k(2.55 + i * 0.14, 3.1 + i * 0.14); if (k > 0 && k < 1) f.twinkle([-0.55 + i * 0.16, 0.85 + k * 0.4, 0.5], 0.06, C.coral, 1 - k, k * 60); }
            },
        },
    },
};
