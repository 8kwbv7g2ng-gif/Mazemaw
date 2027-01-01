// ユノ：部品の付け方と、技の光。動きの数字は Tools/puppet/yuno.json から作る（art/puppet/yuno_moves.json）。場所は、決まった立ち絵（Tools/character-src/repaint/yuno.webp）の画素
//IMPORT//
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
//ACTS//
    },
};
//SKIP// dropAt
//FIX// dropAt(f) ==> b.thing("drop")
//FIX// light: f => ==> light: (f, b) =>
//FIX// H: P3 = [1.75, ==> H = [1.75,
//FIX// C.blush ==> C.white
//FIX// H[i] ==> (H[i] as number)
//FIX// X = [-1.2, -0.66, 0.98], H = [1.75, 1.6, 1.68]; ==> crew = f.crew([[-0.66, 1.6], [-1.2, 1.75], [0.98, 1.68]], 1.5);
//FIX// X.forEach((x: number, i: number) => { ==> crew.forEach((m, i) => { const { x, h } = m;
//FIX// f.friend(x, (H[i] as number), ==> f.friend(m,
//FIX// ? C.sprout : C.dust); if (on > 0.02) { ==> ? C.sprout : C.dust); f.row(m, C.sprout, on); if (!m.row && on > 0.02) {
//FIX// const to: P3 = [x, (H[i] as number) * 0.8, 0.2], ==> const to = f.spot(m, 0.8, 0.2),
//FIX// f.star(q, [x, (H[i] as number) * 0.8, 0.3], ==> f.star(q, f.spot(m, 0.8),
//FIX// f.shock(q, 0.34, [x, (H[i] as number) * 0.62, 0.2], ==> f.shock(q, 0.34, f.spot(m, 0.62, 0.2),
//FIX// (H[i] as number) ==> h
