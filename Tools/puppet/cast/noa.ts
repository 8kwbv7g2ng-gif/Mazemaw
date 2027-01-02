// ノア：部品の付け方と、技の光。動きの数字は Tools/puppet/noa.json から作る（art/noa_moves.json）。場所は、決まった立ち絵（Tools/character-src/turned/noa.webp）の画素
//IMPORT//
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
//ACTS//
    },
};
//FIX// f.friend(-0.95, 1.55, 0.5); f.friend(-1.45, 1.75, 0.42); ==> f.crew([[-0.95, 1.55], [-1.45, 1.75]]).forEach((m, i) => { f.friend(m, 0.5 - i * 0.08); f.row(m, C.azure, a); });
