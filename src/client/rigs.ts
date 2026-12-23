// キャラごとの骨組みと、動きの中身。数値は手で合わせた値（座標は 260×380 の枠の中。tools/make-rig-art.py の出力と同じ）
import { REST, RigSpec } from "./rig";

export const KIRI: RigSpec = {
    order: ["cloth-a", "cloth-b", "pelvis", "hand-back", "arm-back", "leg-back", "leg-front", "sash", "head", "torso", "hand-front", "fist", "arm-front"],
    chains: {
        "pelvis": { a: [169, 188], b: [169, 230], joints: [], soft: 10 },
        "torso": { a: [169, 194], b: [170, 92], joints: [24, 60], soft: 36 },
        "head": { a: [170, 90], b: [168, 32], joints: [30], soft: 30 },
        "arm-front": { a: [135, 113], b: [85, 183], joints: [40], soft: 26 },
        "arm-back": { a: [196, 117], b: [244, 183], joints: [40], soft: 26 },
        "hand-front": { a: [84, 183], b: [79, 206], joints: [], soft: 5 },
        "hand-back": { a: [243, 184], b: [249, 207], joints: [], soft: 5 },
        "fist": { a: [0, 0], b: [20, 0], joints: [], soft: 5 },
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
    // 軽くひざを曲げ、こぶしを前に構える
    base: { ...REST, hx: 0, hy: 10, lean: 6, twist: -0.1, head: -3, af: 26, afe: -104, afw: 0, ab: -30, abe: -92, abw: 0, ffx: -14, bfx: 14 },
    motions: {
        attack: {
            len: 1.05, hit: 0.4, ghost: [0.31, 0.46],
            keys: [
                { t: 0.2, ease: "out", p: { hx: -15, hy: 14, pel: -3, lean: 4, twist: -0.7, head: 2, af: 32, afe: -14, ab: -30, abe: 8, bfx: -4 } },                       // 腰を落として、こぶしを引く
                { t: 0.31, ease: "line", p: { hx: -19, hy: 18, pel: -4, lean: 5, twist: -0.9, head: 2, af: 40, afe: -16, ab: -34, abe: 10, bfx: -2, bfy: -5, bfa: -8 } },    // 一瞬ためる
                { t: 0.4, ease: "in", p: { hx: 56, hy: 24, pel: 6, lean: 17, twist: 1.1, head: 0, af: -122, afe: 102, fist: 1, ab: 70, abe: 0, bfx: 74, ffx: 12, ffy: -9, ffa: 24 } },   // 踏み込んで突く
                { t: 0.56, ease: "snap", p: { hx: 62, hy: 28, pel: 7, lean: 19, twist: 1.2, head: 1, af: -124, afe: 104, fist: 1, ab: 76, abe: -4, bfx: 74, ffx: 15, ffy: -11, ffa: 28 } },  // 突いたまま残る
                { t: 0.8, ease: "both", p: { hx: 20, hy: 5, pel: 2, lean: 5, twist: 0.2, head: 1, af: -24, afe: 0, ab: 16, abe: -4, bfx: 30, bfy: -7, bfa: -6, ffx: 2 } },
                { t: 1.05, ease: "both", p: {} },
            ],
        },
    },
};
