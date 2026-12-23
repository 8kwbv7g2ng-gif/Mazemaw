// キャラごとの骨組みと、動きの中身。数値は手で合わせた値（座標は 260×380 の絵の中）
import { REST, RigSpec } from "./rig";

export const KIRI: RigSpec = {
    order: ["sway-back", "leg-back", "leg-front", "arm-back", "sway", "head", "sway-head", "torso", "arm-front"],
    chains: {
        "torso": { a: [163, 188], b: [162, 90], joints: [22, 58], soft: 34 },
        "head": { a: [163, 96], b: [160, 34], joints: [42], soft: 26 },
        "sway-head": { a: [144, 60], b: [128, 62], joints: [5], soft: 9 },
        "arm-front": { a: [127, 110], b: [127, 226], joints: [53, 92], soft: 22 },
        "arm-back": { a: [187, 108], b: [201, 226], joints: [54, 96], soft: 22 },
        "leg-front": { a: [148, 192], b: [131, 334], joints: [71, 136], soft: 26 },
        "leg-back": { a: [177, 192], b: [181, 328], joints: [69, 131], soft: 26 },
        "sway": { a: [171, 186], b: [171, 227], joints: [], soft: 12 },
        "sway-back": { a: [127, 102], b: [72, 282], joints: [], soft: 30 },
    },
    hip: [163, 188],
    knee: { ff: 71, bf: 69 },
    // 軽くひざを曲げ、手を前に構える
    base: { ...REST, hx: 2, hy: 9, lean: 5, twist: -0.15, head: -3, af: 16, afe: -52, afw: -6, ab: -12, abe: -58, abw: -8, ffx: -12, bfx: 16 },
    motions: {
        attack: {
            len: 1.05, hit: 0.4, ghost: [0.31, 0.46],
            keys: [
                { t: 0.2, ease: "out", p: { hx: -15, hy: 17, pel: -3, lean: 6, twist: -0.8, head: 2, af: 42, afe: -62, afw: -10, ab: -44, abe: -14, bfx: -4, bfy: 0 } },          // 腰を落として、こぶしを引く
                { t: 0.31, ease: "line", p: { hx: -18, hy: 20, pel: -4, lean: 7, twist: -0.95, head: 2, af: 48, afe: -66, afw: -10, ab: -46, abe: -12, bfx: -2, bfy: -5, bfa: -8 } },  // 一瞬ためる
                { t: 0.4, ease: "in", p: { hx: 56, hy: 27, pel: 6, lean: 17, twist: 1.1, head: 0, af: -112, afe: 50, afw: 6, ab: 52, abe: -36, bfx: 74, bfy: 0, bfa: 0, ffx: 10, ffy: -9, ffa: 24 } },  // 踏み込んで突く
                { t: 0.56, ease: "snap", p: { hx: 62, hy: 31, pel: 7, lean: 19, twist: 1.2, head: 1, af: -114, afe: 52, afw: 6, ab: 58, abe: -40, bfx: 74, ffx: 14, ffy: -11, ffa: 28 } },   // 突いたまま残る
                { t: 0.8, ease: "both", p: { hx: 20, hy: 6, pel: 2, lean: 5, twist: 0.2, head: 1, af: -20, afe: -18, ab: 12, abe: -10, bfx: 30, bfy: -7, bfa: -6, ffx: 2 } },
                { t: 1.05, ease: "both", p: {} },
            ],
        },
    },
};
