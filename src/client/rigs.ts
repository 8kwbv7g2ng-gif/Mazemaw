// キャラごとの骨組みと、動きの中身。数値は手で合わせた値（座標は 260×380 の枠の中。tools/make-rig-art.py の出力と同じ）
import { Ease, Key, Pose, REST, RigSpec } from "./rig";

/** 動きの1こまを、構えからの差ではなく、その瞬間の姿勢そのもので書くための道具。書かなかった所は、構えのまま */
const at = (base: Pose) => (t: number, ease: Ease, p: Partial<Pose>): Key =>
    ({ t, ease, p: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as number) - base[k as keyof Pose]])) });

// キリの構え：腰を深く落とし、右に見える手の小刀を顔の前に立て、左に見える手の小刀を後ろ低くに隠す
const KIRI_BASE: Pose = { ...REST, hx: -4, hy: 24, pel: 4, lean: 15, twist: -0.3, head: -9, af: 60, afe: -58, kf: 58, ab: -38, abe: -122, kb: 78, ffx: -38, bfx: 24 };
const kiri = at(KIRI_BASE);

export const KIRI: RigSpec = {
    order: ["cloth-a", "cloth-b", "pelvis", "knife-back", "hand-back", "arm-back", "leg-back", "leg-front", "sash", "head", "torso", "knife-front", "hand-front", "fist", "arm-front"],
    chains: {
        "pelvis": { a: [169, 188], b: [169, 230], joints: [], soft: 10 },
        "torso": { a: [169, 194], b: [170, 92], joints: [24, 60], soft: 36 },
        "head": { a: [170, 90], b: [168, 32], joints: [30], soft: 30 },
        "arm-front": { a: [135, 113], b: [85, 183], joints: [40], soft: 26 },
        "arm-back": { a: [196, 117], b: [244, 183], joints: [40], soft: 26 },
        "hand-front": { a: [84, 183], b: [79, 206], joints: [], soft: 5 },
        "hand-back": { a: [243, 184], b: [249, 207], joints: [], soft: 5 },
        "fist": { a: [0, 0], b: [20, 0], joints: [], soft: 5 },
        "knife-front": { a: [0, 0], b: [40, 0], joints: [], soft: 5 },
        "knife-back": { a: [0, 0], b: [40, 0], joints: [], soft: 5 },
        "leg-front": { a: [152, 197], b: [138, 326], joints: [63, 123], soft: 26 },
        "leg-back": { a: [185, 197], b: [188, 322], joints: [62, 118], soft: 26 },
        "sash": { a: [177, 189], b: [174, 226], joints: [], soft: 12 },
        "cloth-a": { a: [137, 96], b: [73, 257], joints: [], soft: 30 },
        "cloth-b": { a: [143, 99], b: [84, 280], joints: [], soft: 30 },
    },
    hip: [169, 194],
    knee: { ff: 63, bf: 62 },
    cloths: [
        { n: "cloth-a", from: "body", points: 7, stiff: 105, drag: 6, wind: 300, flutter: 6 },
        { n: "cloth-b", from: "body", points: 7, stiff: 125, drag: 6, wind: 240, flutter: 5 },
        { n: "sash", from: "hip", points: 3, stiff: 160, drag: 7, wind: 60, flutter: 0 },
    ],
    base: KIRI_BASE,
    motions: {
        // 二連斬り：沈んで飛び込み、後ろの小刀で斬り上げ、前の小刀で斬り下ろして、跳んで戻る
        attack: {
            len: 1.12, hit: 0.31, ghost: [0.24, 0.4], slash: [{ hand: "front", t: [0.255, 0.35] }, { hand: "back", t: [0.45, 0.55] }],
            keys: [
                kiri(0.15, "out", { hx: -20, hy: 36, lean: 24, twist: -0.8, head: -14, af: 84, afe: -26, kf: 8, ab: -30, abe: -104, bfx: 18 }),
                kiri(0.23, "line", { hx: -25, hy: 40, lean: 27, twist: -0.9, head: -16, af: 92, afe: -28, kf: 8, ab: -26, abe: -104, bfx: 20, bfy: -4 }),
                kiri(0.33, "in", { hx: 58, hy: 24, pel: 4, lean: 6, twist: 1, head: -4, af: -132, afe: -6, kf: -10, ab: -20, abe: -96, bfx: 96, ffx: -10, ffy: -10, ffa: 26 }),
                kiri(0.44, "out", { hx: 66, hy: 20, pel: 3, lean: 2, twist: 0.7, head: -2, af: -146, afe: -14, kf: -14, ab: -158, abe: -34, kb: 30, bfx: 96, ffx: -6, ffy: -12, ffa: 28 }),
                kiri(0.53, "in", { hx: 78, hy: 38, pel: 8, lean: 27, twist: -0.5, head: -12, af: 40, afe: -40, kf: 4, ab: -66, abe: -8, kb: 10, bfx: 98, ffx: -2, ffy: -12, ffa: 30 }),
                kiri(0.66, "snap", { hx: 80, hy: 41, pel: 9, lean: 29, twist: -0.6, head: -13, af: 58, afe: -36, kf: 4, ab: -56, abe: -8, kb: 12, bfx: 98, ffx: 0, ffy: -12, ffa: 30 }),
                kiri(0.88, "both", { hx: 14, hy: 12, pel: 2, lean: 10, twist: -0.3, head: -6, af: 56, afe: -50, kf: 48, ab: -42, abe: -96, kb: 64, bfx: 40, bfy: -16, bfa: -8, ffx: -30, ffy: -6 }),
                { t: 1.12, ease: "both", p: {} },
            ],
        },
    },
};
