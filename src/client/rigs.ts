// キャラごとの骨組みと、動きの中身。数値は手で合わせた値（姿勢の座標は 260×380 の枠の中）
import art from "./art/kiri_rig.json";
import type { Ease } from "./ease";
import { asDrawn, type Chain, type Key, type Pose, type RigSpec } from "./rig";

/** 動きの1こまを、構えからの差ではなく、その瞬間の姿勢そのもので書くための道具。書かなかった所は、構えのまま */
const at = (base: Pose) => (t: number, ease: Ease, p: Partial<Pose>): Key =>
    ({ t, ease, p: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as number) - base[k as keyof Pose]])) });

// 関節の場所は、決まった立ち絵（Tools/character-src/redraw/kiri.webp）の画素で書く。枠の座標への直し方は、部品の絵と一緒に作られる（身長を変えて作り直しても、ずれない）
const [LEFT, TOP] = art.at as [number, number];
const P = (x: number, y: number): [number, number] => [LEFT + x * art.scale, TOP + y * art.scale];
const D = (x: number, y: number): [number, number] => [x * art.scale, y * art.scale];

const KIRI_CHAINS: Record<string, Chain> = {
    "pelvis": { a: P(440, 560), b: P(440, 700) },
    "torso": { a: P(440, 610), b: P(425, 250), joints: [22, 58], soft: 34 },
    "head": { a: P(430, 235), b: P(465, 45) },
    "arm-front": { a: P(347, 268), via: P(326, 420), b: P(346, 570), soft: 13 },
    "hand-front": { a: P(345, 572), b: P(471, 742) },
    // 奥の手が小刀を抜いたときの腕。手前の腕の絵を、奥の肩へ（160, 30）ずらして使う（tools/make-rig-art.py の BACK）
    "arm-back": { a: P(507, 298), via: P(486, 450), b: P(506, 600), soft: 13 },
    "hand-back": { a: P(505, 602), b: P(631, 772) },
    "sign-upper": { a: P(525, 300), b: P(558, 455) },
    "sign-fore": { a: P(558, 455), b: P(610, 365) },
    "sign-hand": { a: P(612, 364), b: P(632, 230) },
    "leg-front": { a: P(412, 610), b: P(318, 1045), joints: [63.8, 118], soft: 30 },
    "leg-back": { a: P(490, 610), b: P(471, 1030), joints: [62.4, 112], soft: 30 },
    "skirt-l": { a: P(430, 530), b: P(430, 660), flat: true },
    "skirt-r": { a: P(505, 530), b: P(515, 660), flat: true },
    "belt": { a: P(430, 490), b: P(430, 545) },
    "bag": { a: P(345, 520), b: P(335, 665) },
    "pouch": { a: P(412, 505), b: P(402, 620) },
    "tail-low": { a: P(388, 88), b: P(306, 146) },
    "tail-mid": { a: P(388, 86), b: P(282, 104) },
    "tail-top": { a: P(390, 80), b: P(312, 74) },
    "tail-bead": { a: P(374, 99), b: P(350, 152) },
    "hair-bang": { a: P(545, 104), b: P(540, 165) },
    "scarf": { a: P(430, 230), b: P(450, 318) },
    "cape-in": { a: P(335, 250), b: P(225, 470) },
    "cape-out": { a: P(335, 243), b: P(100, 420) },
};
// キリの構え：決まった立ち絵のまま。まっすぐに立ち、手前の手に小刀、奥の手で印を結ぶ（変更前：腰を落として、両手に小刀）
const KIRI_BASE: Pose = asDrawn(KIRI_CHAINS);
const kiri = at(KIRI_BASE);

export const KIRI: RigSpec = {
    order: ["sword", "cape-in", "cape-out", "tail-bead", "tail-low", "tail-mid", "tail-top", "hand-back", "arm-back", "sign-upper", "sign-fore", "sign-hand", "pelvis", "leg-back", "leg-front",
        "torso", "skirt-r", "skirt-l", "belt", "bag", "pouch", "head", "lids", "hair-bang", "scarf", "hand-front", "arm-front", "band"],
    chains: KIRI_CHAINS,
    hip: P(440, 610),
    tall: [55.3, 354],
    soles: { ff: D(22, 85), bf: D(19, 64) },
    turn: { front: [12, 7], back: [10, 3] },
    cloths: [
        { n: "cape-in", from: "body", points: 7, stiff: 110, drag: 6, wind: 260, flutter: 3, keep: true, limit: 24, late: 0 },
        { n: "cape-out", from: "body", points: 7, stiff: 115, drag: 6, wind: 260, flutter: 3, keep: true, limit: 24, late: 0.1 },
        // 上着のすそ：前と横の2枚。ももが上がると、押されて付いていく
        { n: "skirt-l", from: "hip", points: 3, stiff: 260, drag: 8, wind: 60, limit: 16, push: ["leg-front", 0.45] },
        { n: "skirt-r", from: "hip", points: 3, stiff: 280, drag: 9, wind: 60, limit: 14, push: ["leg-back", 0.5] },
        // 結い髪：束ごとに少しずつずれてなびく。玉ひもは、いちばん軽く揺れる
        { n: "tail-low", from: "head", points: 4, stiff: 300, drag: 8, wind: 190, limit: 22 },
        { n: "tail-mid", from: "head", points: 4, stiff: 320, drag: 8, wind: 190, limit: 20 },
        { n: "tail-top", from: "head", points: 4, stiff: 340, drag: 8, wind: 190, limit: 20 },
        { n: "tail-bead", from: "head", points: 3, stiff: 200, drag: 5, wind: 60, limit: 30 },
        { n: "hair-bang", from: "head", points: 2, stiff: 520, drag: 12, wind: 150, limit: 5 },
        { n: "scarf", from: "body", points: 2, stiff: 620, drag: 14, wind: 50, limit: 4 },
        // かばんと小刀入れ：帯からぶら下がり、体が動くと振れる
        { n: "bag", from: "hip", points: 1, stiff: 300, drag: 5, wind: 12, down: true, limit: 16 },
        { n: "pouch", from: "hip", points: 1, stiff: 380, drag: 6, wind: 12, down: true, limit: 12 },
    ],
    fabric: { "torso": 0.4, "arm-front": 0.4, "arm-back": 0.4, "leg-front": 0.9, "leg-back": 0.9, "skirt-l": 0.4 },
    same: { sword: "torso", lids: "head", band: "scarf" },
    // 奥の手は、ふだんは印を結んでいる。小刀を抜いて振るときだけ、腕の絵が替わる（替わるのは、体のうしろに隠れている間）
    show: Object.fromEntries(["sign-upper", "sign-fore", "sign-hand"].map(n => [n, (p: Pose) => p.held <= 0.5]).concat(["arm-back", "hand-back"].map(n => [n, (p: Pose) => p.held > 0.5]))),
    base: KIRI_BASE,
    // 立ち絵がまっすぐな姿勢なので、腰はほとんど動かさず、胸・肩・腕の息で見せる
    sway: { hx: [0, 0, 1.1], hy: [-0.5, 0, 0], pel: [0, 0, 0.5], lean: [-1.1, 0, 0.6], puff: [0.03, 0, 0], twist: [0, 0.06, 0], head: [0, 1.5, -1.1], af: [0, 1.6, 0], afe: [0, -2.6, 0], kf: [0, 0, 1.5], ab: [0, 1.5, 0], abe: [0, -2, 0], abw: [0, 1.5, 1.5] },
    motions: {
        // 二連斬り：沈んで飛び込み、手前の小刀で斬り上げ、奥の小刀で斬り下ろして、跳んで戻る
        attack: {
            len: 1.12, hit: 0.31, ghost: [0.24, 0.4], slash: [{ hand: "front", t: [0.255, 0.35] }, { hand: "back", t: [0.45, 0.55] }],
            steps: [{ foot: "bfy", t: [0.15, 0.345], up: 15 }, { foot: "bfy", t: [0.645, 0.93], up: 20 }],
            keys: [
                kiri(0.14, "out", { hx: -14, hy: 26, lean: 18, twist: -0.8, head: -9, af: 78, afe: -26, kf: 4, ab: 40, abe: -38, kb: 150 }),
                kiri(0.23, "line", { hx: -18, hy: 30, lean: 21, twist: -0.9, head: -11, af: 88, afe: -28, kf: 4, ab: 40, abe: -42, kb: 150, held: 1, bfx: 5 }),
                kiri(0.33, "in", { hx: 66, hy: 27, pel: 4, lean: 4, twist: 1, head: -3, af: -108, afe: -10, kf: -34, ab: -4, abe: -62, kb: 10, held: 1, bfx: 108, ffx: 2, ffy: -10, ffa: 26 }),
                kiri(0.44, "out", { hx: 74, hy: 24, pel: 3, lean: -1, twist: 0.4, head: -1, af: -72, afe: -40, kf: -34, ab: -158, abe: -34, kb: 30, held: 1, bfx: 108, ffx: 4, ffy: -12, ffa: 28 }),
                kiri(0.53, "in", { hx: 84, hy: 40, pel: 8, lean: 24, twist: -0.5, head: -10, af: 40, afe: -40, kf: 4, ab: -66, abe: -8, kb: 10, held: 1, bfx: 110, ffx: 8, ffy: -12, ffa: 30 }),
                kiri(0.66, "snap", { hx: 86, hy: 42, pel: 9, lean: 26, twist: -0.6, head: -11, af: 58, afe: -36, kf: 4, ab: -56, abe: -8, kb: 12, held: 1, bfx: 110, ffx: 9, ffy: -12, ffa: 30 }),
                kiri(0.80, "swing", { hx: 44, hy: 18, pel: 3, lean: 12, twist: -0.3, head: -5, af: 40, afe: -28, kf: -16, ab: 40, abe: -40, kb: 150, held: 1, bfx: 64, bfa: -8, ffx: 4, ffy: -8, ffa: 10 }),
                kiri(0.92, "out", { hx: 6, hy: 9, pel: 1, lean: 5, twist: -0.1, head: -2, af: 20, afe: -21, kf: -28, ab: 38, abe: -44, kb: 150, bfx: 2 }),
                { t: 1.12, ease: "both", p: {} },
            ],
        },
    },
};
