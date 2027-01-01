// ヴィオ：部品の付け方と、技の光。動きの数字は Tools/puppet/vio.json から作る（art/puppet/vio_moves.json）。場所は、体を太くした立ち絵（Tools/character-src/redraw/vio_wide.webp）の画素。太くするしくみは Tools/puppet/parts/vio.json の fat
//IMPORT//
import type { Cast, Drape, Pose, Skeleton } from "../puppet";
import { SKIN } from "../skin";

const C = SKIN.act, PAPER = C.cream, GOLD = C.sun;
/** 上着のすそ（表と、足の間に見える裏地） */
const TAIL: Drape = { from: "hip", a: [259.6, 500], b: [81.2, 975], points: 4, stiff: 170, drag: 7, wind: 50, flutter: 0.7, limit: 12, push: ["fR", 0.3], flat: true };
const LINING: Drape = { from: "hip", a: [279.9, 500], b: [233.3, 940], points: 4, stiff: 190, drag: 8, wind: 40, flutter: 0.5, limit: 11, push: ["fL", 0.25], flat: true };
/** 帽子は、頭からはなれることがある。眼鏡は、はなれる（sk）か、鼻の上でずり落ちる（spec）。はなれたら、帽子も眼鏡もない頭の絵に替える */
const capOn = (q: Pose): boolean => (q.hk ?? 0) < 0.01, capOff = (q: Pose): boolean => !capOn(q), worn = (q: Pose): boolean => (q.sk ?? 0) < 0.01, lost = (q: Pose): boolean => !worn(q);
const usual = (q: Pose): boolean => capOn(q) && worn(q) && Math.abs(q.spec ?? 0) < 0.06, nude = (q: Pose): boolean => !usual(q);
/** 奥の手を、体の手前へのばしているとき（束から地図を引き出す）は、ひじから先だけを、体の手前に描く */
const near = (q: Pose): boolean => (q.Lz ?? 0) > 0.1, far = (q: Pose): boolean => !near(q), points = (q: Pose): boolean => (q.ptL ?? 0) > 0.5, holds = (q: Pose): boolean => (q.hide2 ?? 1) < 0.5;
/** 待機の案だけで使う物：cmp＝羅針盤をのせた手、scr＝ひもで結んだ地図。案が選ばれなければ、parts/vio.json・vio.json の同じ名前といっしょに消す */
const compass = (q: Pose): boolean => (q.cmp ?? 0) > 0.5, tied = (q: Pose): boolean => (q.scr ?? 0) > 0.5;
/** 腕の絵は2通り：立ち絵の、ひじを深く曲げた腕（80度くらい）と、まっすぐのばした腕（long）。ひじがこの角度より開いたときと、立ち絵と反対の側へ曲がったときは、のばした腕にする（曲げた腕の絵を開くと、ひじの先の布が、角のように飛び出す） */
const OPEN = { R: 96, L: 80 }, open = (k: "R" | "L") => (_: Pose, s: Skeleton): boolean => { const a = s.arm[k], u = [a.s[0] - a.e[0], a.s[1] - a.e[1]] as const, v = [a.w[0] - a.e[0], a.w[1] - a.e[1]] as const; return u[0] * v[1] > u[1] * v[0] === false || (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1) < Math.cos(OPEN[k] * Math.PI / 180); };
/** のばした腕の絵は、上の側に光が当たっている。うしろ・下へ向けたときは、上下を返した絵（long2）にする */
const back = (a: readonly number[], b: readonly number[]): boolean => { const d = Math.atan2((b[1] as number) - (a[1] as number), (b[0] as number) - (a[0] as number)) * 180 / Math.PI; return d > 60 || d < -95; };
const fore = (k: "R" | "L", turned: boolean) => (q: Pose, s: Skeleton): boolean => open(k)(q, s) && back(s.arm[k].e, s.arm[k].w) === turned, upper = (turned: boolean) => (q: Pose, s: Skeleton): boolean => open("L")(q, s) && back(s.arm.L.s, s.arm.L.e) === turned;
const bent = (k: "R" | "L") => (q: Pose, s: Skeleton): boolean => !open(k)(q, s);

/** 光る地図の上の場所。c＝まん中、x・y＝−1〜1、k＝ひらき。敵の方へ少しねじれているので、横はばは縦より短い。ヴィオの前に浮かぶ物なので、敵の所へは移さない（4つ目の 1） */
const spot = (c: P3, x: number, y: number, k = 1): P3 => [c[0] + x * 0.273 * k, c[1] + (y * 0.4 + x * 0.16) * k, c[2], 1];
/** 指でなぞる道すじ */
const ROUTE = [[-0.8, -0.62], [-0.42, 0.1], [-0.1, -0.3], [0.24, 0.42], [0.52, 0.02], [0.84, 0.62]] as const;
/** 空中に浮かぶ、光る地図。a＝濃さ、n＝なぞった線の長さ（0〜1） */
const lightMap = (f: Lamp, c: P3, k: number, a: number, n: number): void =>
{
    if (a <= 0.02) return;
    const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, y]) => spot(c, x, y, k)), line = (x0: number, y0: number, x1: number, y1: number): void => f.dash(spot(c, x0, y0, k), spot(c, x1, y1, k), 0.004, 0.004, C.cream, a * 0.6, false);
    f.glow(c, 0.72, GOLD, a * 0.35, false);
    f.poly(c, q.map((p): [number, number] => [p[0] - c[0], p[1] - c[1]]), PAPER, a * 0.34, false, 5);
    q.forEach((p, i) => f.dash(p, q[(i + 1) % 4] as P3, 0.012, 0.012, C.white, a, false));
    for (const u of [-0.5, 0, 0.5]) { line(u, -0.95, u, 0.95); line(-0.95, u, 0.95, u); }
    ROUTE.slice(1).forEach(([x, y], i) =>
    {
        const from = ROUTE[i] as readonly [number, number], p = spot(c, from[0], from[1], k), g = Math.max(0, Math.min(1, n * 5 - i));
        if (g > 0) { f.dash(p, lerp(p, spot(c, x, y, k), g), 0.017, 0.017, C.hurt, a, false, 7); f.glow(p, 0.07, C.amber, a); }
    });
};
/** 待機で、指がなぞる道すじ（−1〜1）。Tools/pose-guides/all20/src/moves/five.mjs の、待機・案3の手の通り道と同じ数 */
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
/** 光の矢。t0 に a を出て、t1 に b に当たる。up＝山なりの高さ */
const arrow = (f: Lamp, t0: number, t1: number, a: P3, b: P3, up: number, c: string = GOLD): void =>
{
    const k = f.k(t0, t1);
    if (k <= 0 || k >= 1) return;
    const p = f.arc(a, b, up, k), q = f.arc(a, b, up, Math.max(0, k - 0.22)), l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, u = (p[0] - q[0]) / l, w = (p[1] - q[1]) / l;
    f.glow(p, 0.16, c, 0.9); f.dash(p, q, 0.03, 0.002, c, 0.95, false, 7);
    for (const s of [-1, 1]) f.dash(p, [p[0] - u * 0.13 - w * s * 0.075, p[1] - w * 0.13 + u * s * 0.075, p[2]], 0.018, 0.004, C.core, 1, false, 8);
};

export const VIO: Cast = {
    parts: [
        ["upper-b", { on: "L", seg: 0, fabric: 0.4, when: bent("L") }],
        ["long-u", { on: "L", as: "L5", seg: 0, fabric: 0.3, when: upper(false) }],
        ["long2-u", { on: "L", as: "L6", seg: 0, fabric: 0.3, when: upper(true) }],
        ["fold", { on: "item2", when: q => far(q) && holds(q) && !tied(q) }],
        ["scroll", { on: "item2", when: q => far(q) && holds(q) && tied(q) }],
        ["hand-b", { on: "handL", when: q => far(q) && !points(q) }],
        ["point", { on: "handL", as: "L2", when: q => far(q) && points(q) && !compass(q) }],
        ["comp", { on: "handL", as: "L2", when: q => far(q) && points(q) && compass(q) }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.3, when: (q, s) => far(q) && bent("L")(q, s) }],
        ["long-f", { on: "L", as: "L3", seg: 1, fabric: 0.3, when: (q, s) => far(q) && fore("L", false)(q, s) }],
        ["long2-f", { on: "L", as: "L4", seg: 1, fabric: 0.3, when: (q, s) => far(q) && fore("L", true)(q, s) }],
        ["coat-b", { on: LINING }],
        ["leg-b", { on: "fL" }],
        ["leg-f", { on: "fR" }],
        ["coat-f", { on: TAIL }],
        ["torso", { on: "body", fabric: 0.4 }],
        ["pouch", { on: { from: "hip", a: [260, 497], b: [252.8, 585.8], points: 1, stiff: 420, drag: 12, wind: 6, limit: 9 } }],
        ["hair-b", { on: { from: "head", a: [262, 158], b: [134.9, 330], via: [[243.6, 206], [210.5, 250], [172, 290]], points: 4, stiff: 170, drag: 6, wind: 70, flutter: 0.8, limit: 13 } }],
        ["head", { on: "head", when: usual }],
        ["bare", { on: "head", when: nude }],
        ["lids", { on: "head" }],
        ["specs", { on: { free: "specs", at: [350, 180], from: "world" }, when: lost }],
        ["specs", { on: { free: "slip", at: [350, 180], from: "head" }, when: worn }],
        ["lock", { on: { from: "head", a: [303, 156], b: [326, 296], points: 3, stiff: 260, drag: 8, wind: 40, flutter: 0.6, limit: 10 } }],
        ["plume", { on: { from: "head", a: [272, 92], b: [70, 60], via: [[170, 40]], points: 2, stiff: 260, drag: 6, wind: 50, flutter: 0.8, limit: 12 }, when: capOn }],
        ["hat", { on: "head", when: capOn }],
        ["plume", { on: { free: "cap", at: [318, 132], from: "world" }, when: capOff }],
        ["hat", { on: { free: "cap", at: [318, 132], from: "world" }, when: capOff }],
        ["hang", { on: { from: "item", a: [197, 484.7], b: [197, 1004.7], points: 4, stiff: 170, drag: 7, wind: 60, flutter: 1, down: true, limit: 9, flat: true, grow: "mu" }, when: q => (q.mu ?? 0) > 0.03 }],
        ["tatter", { on: { from: "item", a: [182, 504.7], b: [170, 620.7], points: 2, stiff: 240, drag: 8, wind: 40, flutter: 0.8, down: true, limit: 14, flat: true, grow: "mh" }, when: q => (q.mh ?? 0) > 0.03 }],
        ["tube", { on: "item" }],
        ["rolls", { on: "item" }],
        ["fold", { on: "item2", when: q => near(q) && holds(q) && !tied(q) }],
        ["scroll", { on: "item2", when: q => near(q) && holds(q) && tied(q) }],
        ["hand-b", { on: "handL", when: near }],
        ["fore-b", { on: "L", seg: 1, fabric: 0.3, when: (q, s) => near(q) && bent("L")(q, s) }],
        ["long-f", { on: "L", as: "L3", seg: 1, fabric: 0.3, when: (q, s) => near(q) && fore("L", false)(q, s) }],
        ["long2-f", { on: "L", as: "L4", seg: 1, fabric: 0.3, when: (q, s) => near(q) && fore("L", true)(q, s) }],
        ["chart", { on: { free: "chart", at: [232, 878], from: "world" }, when: q => (q.mo ?? 0) > 0.5 }],
        ["hand-f", { on: "handR" }],
        ["upper-f", { on: "R", seg: 0, fabric: 0.4, when: bent("R") }],
        ["upper2-f", { on: "R", seg: 0, fabric: 0.4, when: open("R") }],
        ["fore-f", { on: "R", seg: 1, fabric: 0.3, when: bent("R") }],
        ["long-f", { on: "R", as: "L3", seg: 1, fabric: 0.3, when: fore("R", false) }],
        ["long2-f", { on: "R", as: "L4", seg: 1, fabric: 0.3, when: fore("R", true) }],
    ],
    tall: [28, 354],
    round: { arm: 13, leg: 22, foot: 9 },
    marks: { eye: [345, 170] },
    sway: { hx: [0, 0, 0.4], hy: [-0.4, 0, 0], pa: [0, 0, 0.2], ca: [-0.8, 0, 0.3], puff: [0.025, 0, 0], ha: [0, 0.8, -0.4], Ru: [0, 0.8, 0], Rf: [0, -0.8, 0], Lu: [0, 0.6, 0], Lf: [0, -0.6, 0] },
    acts: {
        // 光の地図：指でなぞった所に、道すじが残る。手をにぎると、粒になって消える
        idle: {
            light: (f, b) =>
            {
                const c: P3 = [0.6, 1.27, -0.2, 1], k = 0.6 * (1 - (1 - f.k(0.24, 0.5)) ** 3) * (1 - 0.7 * f.k(2.36, 2.54)), a = f.on(0.24, 2.54, 0.07);
                lightMap(f, c, k, a, 0); chart(f, c, k, a, f.k(0.62, 1.92));
                if (f.t > 0.6 && f.t < 2.2) f.glow(b.hand("L", 0.15, 0.01), 0.06, C.amber, 0.8);
                f.motes([c[0], c[1], 0.45, 1], 14, 0.08, 0.34, f.k(2.44, 2.98), C.sun, 0.02, 3, 1 - f.k(2.6, 2.98));
            },
        },
//ACTS//
    },
};
//OWN// idle
//SKIP// arrow
//SKIP// ROUTE
//SKIP// lightMap
//FIX// const s = (i: number, j: number) => { const [x, y] = ROUTE[i]; return [c[0] + x * 0.44 * 0.62, c[1] + y * 0.4 + x * 0.16, 0.5]; }; ==> const s = (i: number): P3 => { const [x, y] = ROUTE[i] as readonly [number, number]; return spot(c, x, y); };
//FIX// b.TODO(move((b.now.SP ?? 0), 0, 0.05, 0.05)) ==> b.thing("specs", 0, 0.05)
//FIX// b.TODO((b.now.HA ?? 0)) ==> b.thing("hat")
//FIX// b.TODO((b.now.D ?? 0)) ==> b.item(0)
//FIX// h = [1.75, 1.55, 1.7][i]; ==> h = [1.75, 1.55, 1.7][i] as number;
//FIX// c: P3 = [0.86, 1.32, 0.4] ==> c: P3 = [0.86, 1.32, 0.4, 1]
//FIX// X = [-1.35, -0.8, 0.95]; ==> crew = f.crew([[-0.8, 1.55], [-1.35, 1.75], [0.95, 1.7]], 1.76);
//FIX// X.forEach((x: number, i: number) => { ==> crew.forEach((m, i) => { const { x, h } = m;
//FIX// , h = [1.75, 1.55, 1.7][i] as number; f.friend(x, h, ==> ; f.friend(m,
//FIX// ? C.cream : C.dust); if (on > 0.02) { ==> ? C.cream : C.dust); f.row(m, C.sun, on); if (!m.row && on > 0.02) {
