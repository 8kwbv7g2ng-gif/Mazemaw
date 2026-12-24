// キャラごとの骨組みと、動きの中身。数値は手で合わせた値（座標は 260×380 の枠の中。tools/make-rig-art.py の出力と同じ）
import type { Ease } from "./ease";
import { Key, Pose, REST, RigSpec } from "./rig";

/** 動きの1こまを、構えからの差ではなく、その瞬間の姿勢そのもので書くための道具。書かなかった所は、構えのまま */
const at = (base: Pose) => (t: number, ease: Ease, p: Partial<Pose>): Key =>
    ({ t, ease, p: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as number) - base[k as keyof Pose]])) });

// キリの構え：軽く腰を落とし、両手の小刀を低く下げて、いつでも飛び込める姿勢
const KIRI_BASE: Pose = { ...REST, hx: 0, hy: 17, pel: 2, lean: 11, twist: -0.1, head: -7, af: 34, afe: -30, kf: -22, ab: -34, abe: -22, kb: 4, ffx: -32, bfx: 35 };
const kiri = at(KIRI_BASE);

export const KIRI: RigSpec = {
    order: ["cloth-a", "cloth-b", "pelvis", "knife-back", "hand-back", "arm-back", "bag-strap", "bag-back", "leg-back", "leg-front", "torso", "sash-r", "sash-l", "bag-front",
        "belt", "bag-side", "hair-nape", "head", "lids", "hair-l3", "hair-l2", "hair-l1", "hair-top", "hair-r", "hair-bang", "scarf", "knife-front", "hand-front", "arm-front"],
    chains: {
        "pelvis": { a: [169, 188], b: [169, 230], joints: [], soft: 10 },
        "torso": { a: [170, 194], b: [173, 92], joints: [24, 60], soft: 36 },
        "head": { a: [174, 87], b: [173, 29], joints: [30], soft: 30 },
        "arm-front": { a: [159.3, 104.4], b: [109.3, 174.4], joints: [40], soft: 13 },
        "arm-back": { a: [181.5, 108], b: [229.5, 174], joints: [40], soft: 13 },
        "hand-front": { a: [108.3, 174.4], b: [103.3, 197.4], joints: [], soft: 5 },
        "hand-back": { a: [228.5, 175], b: [234.5, 198], joints: [], soft: 5 },
        "knife-front": { a: [0, 0], b: [40, 0], joints: [], soft: 5 },
        "knife-back": { a: [0, 0], b: [40, 0], joints: [], soft: 5 },
        "leg-front": { a: [158.3, 197.5], b: [136.7, 327.6], joints: [64, 125], soft: 26 },
        "leg-back": { a: [182.2, 197.5], b: [172.9, 324.3], joints: [63, 120], soft: 26 },
        "sash-l": { a: [186, 190.8], b: [184.6, 228.9], joints: [], soft: 8 },
        "sash-r": { a: [188.4, 190.8], b: [188.4, 225.7], joints: [], soft: 8 },
        "hair-nape": { a: [164.6, 64.4], b: [160.4, 76.7], joints: [], soft: 8 },
        "hair-l3": { a: [163.4, 58.4], b: [146.9, 61.1], joints: [], soft: 8 },
        "hair-l2": { a: [163.4, 47.9], b: [146, 49.1], joints: [], soft: 8 },
        "hair-l1": { a: [167, 38.3], b: [150.2, 41.9], joints: [], soft: 8 },
        "hair-top": { a: [172.4, 38.3], b: [168.8, 29.6], joints: [], soft: 8 },
        "hair-r": { a: [194, 47.9], b: [199.7, 67.7], joints: [], soft: 8 },
        "hair-bang": { a: [189.2, 44.3], b: [177.2, 67.4], joints: [], soft: 8 },
        "scarf": { a: [170.3, 81.8], b: [172.4, 108], joints: [], soft: 8 },
        "belt": { a: [178, 166.1], b: [178, 188], joints: [], soft: 8 },
        "bag-front": { a: [168.9, 186.5], b: [164.6, 214.7], joints: [], soft: 8 },
        "bag-side": { a: [155.6, 163], b: [150.1, 192], joints: [], soft: 8 },
        "bag-strap": { a: [186.9, 177.1], b: [188.9, 196.7], joints: [], soft: 8 },
        "bag-back": { a: [189.3, 167.7], b: [193.2, 190.4], joints: [], soft: 8 },
        "cloth-a": { a: [151, 92], b: [87, 253], joints: [], soft: 30 },
        "cloth-b": { a: [157, 95], b: [98, 276], joints: [], soft: 30 },
    },
    hip: [169, 194],
    knee: { ff: 63, bf: 62 },
    cloths: [
        { n: "cloth-a", from: "body", points: 9, stiff: 105, drag: 6, wind: 300, flutter: 6, keep: true },
        { n: "cloth-b", from: "body", points: 9, stiff: 125, drag: 6, wind: 240, flutter: 5, keep: true },
        { n: "sash-l", from: "hip", points: 4, stiff: 150, drag: 6, wind: 90, flutter: 1.2, limit: 38 },
        { n: "sash-r", from: "hip", points: 4, stiff: 190, drag: 6, wind: 110, flutter: 1, limit: 34 },
        // 毛束：細い先ほど大きく、束ごとに少しずつずれてなびく。顔のそばの2つ（hair-r・hair-bang）は、目にかぶらないように小さく
        { n: "hair-nape", from: "head", points: 3, stiff: 420, drag: 10, wind: 150, limit: 16 },
        { n: "hair-l3", from: "head", points: 3, stiff: 380, drag: 9, wind: 170, limit: 20 },
        { n: "hair-l2", from: "head", points: 3, stiff: 400, drag: 9, wind: 170, limit: 20 },
        { n: "hair-l1", from: "head", points: 3, stiff: 420, drag: 9, wind: 170, limit: 20 },
        { n: "hair-top", from: "head", points: 2, stiff: 520, drag: 10, wind: 150, limit: 18 },
        { n: "hair-r", from: "head", points: 3, stiff: 480, drag: 10, wind: 150, limit: 6 },
        { n: "hair-bang", from: "head", points: 2, stiff: 560, drag: 12, wind: 130, limit: 3 },
        { n: "scarf", from: "body", points: 2, stiff: 620, drag: 14, wind: 60, limit: 7 },
        // かばん：帯からぶら下がり、体が動くと振れる
        { n: "bag-front", from: "hip", points: 1, stiff: 260, drag: 4, wind: 14, down: true, limit: 38 },
        { n: "bag-side", from: "hip", points: 1, stiff: 420, drag: 6, wind: 10, down: true, limit: 20 },
        { n: "bag-back", from: "hip", points: 1, stiff: 460, drag: 6, wind: 10, down: true, limit: 22 },
        { n: "bag-strap", from: "hip", points: 2, stiff: 240, drag: 4, wind: 24, down: true, limit: 34 },
    ],
    fabric: { "torso": 0.55, "scarf": 0.6, "arm-front": 1, "arm-back": 1, "leg-front": 1.1, "leg-back": 1.1, "pelvis": 0.4 },
    same: { lids: "head" },
    base: KIRI_BASE,
    motions: {
        // 二連斬り：沈んで飛び込み、後ろの小刀で斬り上げ、前の小刀で斬り下ろして、跳んで戻る
        attack: {
            len: 1.12, hit: 0.31, ghost: [0.24, 0.4], slash: [{ hand: "front", t: [0.255, 0.35] }, { hand: "back", t: [0.45, 0.55] }],
            keys: [
                kiri(0.15, "out", { hx: -20, hy: 36, lean: 24, twist: -0.8, head: -14, af: 84, afe: -26, kf: 8, ab: -30, abe: -104, bfx: 33 }),
                kiri(0.23, "line", { hx: -25, hy: 40, lean: 27, twist: -0.9, head: -16, af: 92, afe: -28, kf: 8, ab: -26, abe: -104, bfx: 35, bfy: -4 }),
                kiri(0.33, "in", { hx: 58, hy: 24, pel: 4, lean: 6, twist: 1, head: -4, af: -132, afe: -6, kf: -10, ab: -20, abe: -96, bfx: 111, ffx: -10, ffy: -10, ffa: 26 }),
                kiri(0.44, "out", { hx: 66, hy: 20, pel: 3, lean: 2, twist: 0.7, head: -2, af: -146, afe: -14, kf: -14, ab: -158, abe: -34, kb: 30, bfx: 111, ffx: -6, ffy: -12, ffa: 28 }),
                kiri(0.53, "in", { hx: 78, hy: 38, pel: 8, lean: 27, twist: -0.5, head: -12, af: 40, afe: -40, kf: 4, ab: -66, abe: -8, kb: 10, bfx: 113, ffx: -2, ffy: -12, ffa: 30 }),
                kiri(0.66, "snap", { hx: 80, hy: 41, pel: 9, lean: 29, twist: -0.6, head: -13, af: 58, afe: -36, kf: 4, ab: -56, abe: -8, kb: 12, bfx: 113, ffx: 0, ffy: -12, ffa: 30 }),
                kiri(0.88, "both", { hx: 14, hy: 12, pel: 2, lean: 10, twist: -0.3, head: -6, af: 46, afe: -28, kf: -16, ab: -44, abe: -40, kb: 2, bfx: 51, bfy: -16, bfa: -8, ffx: -30, ffy: -6 }),
                { t: 1.12, ease: "both", p: {} },
            ],
        },
    },
};
