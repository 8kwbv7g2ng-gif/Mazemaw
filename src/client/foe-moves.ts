// 敵30体（2026-12-26 からの1階の33体は foe-moves1.ts）の、1体ずつの専用の動き：大技（力をためる構え ready と、技 skill）と、倒れ方（2026-12-24 ユーザー決定。形と数値は仮）。
// 書き方は foes.ts の FoeMotion と同じ。技の名前と、何番目に出すかは data/enemies.json の skill。
// 腕と武器は to（向ける方向。0＝右、90＝下、180＝左＝プレイヤーの側、270＝上）で書くと、構えに関係なく同じ向きになる。
import type { Ease } from "./ease";
import type { FoeKey, FoeMotion, FoePose, Fx, Loose, Move } from "./foes";

export const at = (t: number, ease: Ease, p: FoePose): FoeKey => ({ t, ease, p });
export const step = (x: number, y = 0): Move => ({ x, y });      // 足の行き先。y が−なら、持ち上げている
export const QUICK = { foreR: 0.02, itemR: 0.03, foreL: 0.02, itemL: 0.04, head2: 0.05, back: 0.09, wingL: 0.05, wingR: 0.07, tail: 0.08 };

/** 構えのまま、力をこめてふるえる姿勢（ready の、くり返しの山） */
const swell = (p: FoePose): FoePose => Object.fromEntries(Object.entries<Move>({ torso: {}, head: {}, ...p }).map(([n, v]): [string, Move] =>
    [n, n === "torso" ? { ...v, y: (v.y ?? 0) + 2.5, r: (v.r ?? 0) + 1.5 } : n === "head" ? { ...v, r: (v.r ?? 0) - 3 } : v.to !== undefined ? { ...v, to: v.to + 3 } : v.r !== undefined ? { ...v, r: v.r + 3 } : v]));
/** 技から立ち姿へ戻る途中の姿勢。足は、引きずらずに持ち上げて運ぶ */
const half = (p: FoePose): FoePose => Object.fromEntries(Object.entries(p).map(([n, v]): [string, Move] =>
    [n, { ...(v.r !== undefined && Math.abs(v.r) < 180 ? { r: v.r * 0.45 } : {}), x: (v.x ?? 0) * 0.45, y: /^(foot|hand)/.test(n) && v.x ? -6 : n === "root" && v.x ? -7 : (v.y ?? 0) * 0.45, s: 1 + ((v.s ?? 1) - 1) * 0.45, h: 1 + ((v.h ?? 1) - 1) * 0.45, w: 1 + ((v.w ?? 1) - 1) * 0.45 }]));

/** 大技1つ。hit＝当たる瞬間、ready＝前の番から取っている構え、keys＝構えから技の終わりまで（立ち姿へ戻る分は、自動で足す）。shake＝構えのまま力をこめてふるえる姿勢（人の形でない敵は、1体ずつ書く）、beat＝ふるえの1回の秒数 */
export function skill(hit: number, ready: FoePose, keys: FoeKey[], fx: Fx[], lag: Record<string, number> = QUICK, shake: FoePose = swell(ready), beat = 1.1): { ready: FoeMotion; skill: FoeMotion }
{
    const last = keys[keys.length - 1] as FoeKey, end = last.t;
    return {
        ready: { len: beat, loop: true, blend: 0.3, base: ready, keys: [at(beat / 2, "both", shake), at(beat, "both", ready)] },
        skill: { len: end + 0.44, hit, base: ready, lag, fx, keys: [...keys.map(k => k.ease === "in" ? { ...k, ease: "swing" as const } : k), at(end + 0.2, "both", half(last.p)), at(end + 0.44, "both", {})] },
    };
}

/** 敵の id → 大技の動き */
export const SKILLS: Record<string, { ready: FoeMotion; skill: FoeMotion }> = {
    // ---------- 1階 ----------
    /** 石ネズミ：高く飛びついて、かじり続ける */
    s6: skill(0.46, { torso: { x: 12, y: 8, r: -4 }, head: { r: 14 }, back: { r: 20 } }, [
        at(0.14, "out", { torso: { x: 18, y: 11, r: -6 }, head: { r: 18 }, back: { r: 26 } }),
        at(0.32, "out", { root: { x: -60, y: -70, r: -12 }, torso: { r: 6 }, head: { r: 16 }, back: { r: -20 }, handL: step(-16, -10), handR: step(-10, -8), footL: step(14, 6), footR: step(16, 6) }),
        at(0.46, "in", { root: { x: -120 }, torso: { y: 6 }, head: { r: -20 }, back: { r: 10 } }),
        at(0.54, "out", { root: { x: -120 }, torso: { y: 4 }, head: { r: 12 } }), at(0.61, "in", { root: { x: -124 }, torso: { y: 7 }, head: { r: -22 } }),
        at(0.69, "out", { root: { x: -122 }, torso: { y: 4 }, head: { r: 10 } }), at(0.76, "in", { root: { x: -126 }, torso: { y: 7 }, head: { r: -22 } }), at(0.84, "both", { root: { x: -126 }, torso: { y: 6 }, head: { r: -18 } }),
    ], [{ k: "streak", t: 0.24, d: 0.3, c: "dust", s: 0.7 }, { k: "jaws", t: 0.36, d: 0.34, c: "bone", s: 0.75 }, { k: "chips", t: 0.46, d: 0.5, c: "rock", n: 9 }, { k: "impact", t: 0.61, d: 0.22, c: "bone", s: 0.55, x: 12 }, { k: "impact", t: 0.76, d: 0.24, c: "bone", s: 0.6, x: -10 }]),
    /** こけ茸：ちぢんでから、かさをふくらませて胞子をふき出す */
    s7: skill(0.62, { root: { h: 0.9 }, head: { y: 4 } }, [
        at(0.22, "out", { root: { h: 0.7 }, head: { y: 10, r: 3 }, armL: { r: 30 }, armR: { r: -30 } }),
        at(0.36, "in", { root: { h: 1.16, x: -6 }, head: { y: -16, r: -10, s: 1.12 }, armL: { r: -40 }, armR: { r: 40 } }),
        at(0.46, "out", { root: { h: 0.94, x: -8 }, head: { y: -4, r: -12, s: 1.05 }, armL: { r: -20 }, armR: { r: 20 } }), at(0.56, "both", { root: { h: 1.06, x: -8 }, head: { y: -9, r: -6, s: 1.08 }, armL: { r: -30 }, armR: { r: 30 } }),
        at(0.68, "both", { root: { h: 0.97, x: -8 }, head: { y: -3, r: -10, s: 1.03 } }),
    ], [{ k: "cloud", t: 0.32, d: 1.0, c: "moss", n: 22 }, { k: "chips", t: 0.34, d: 0.6, c: "moss", on: "self", y: -40, n: 10 }]),
    /** 小鬼：骨のこん棒で、めったやたらに3回なぐる */
    s1: skill(0.72, { torso: { x: 6, y: 3, r: 8 }, head: { r: -6 }, armR: { r: -12 }, foreR: { to: 285 }, itemR: { to: 318 }, armL: { r: 14 } }, [
        at(0.12, "out", { torso: { x: 9, y: 3, r: 12 }, head: { r: -8 }, armR: { r: -20 }, foreR: { to: 290 }, itemR: { to: 330 }, footL: step(-8, -8) }),
        at(0.24, "in", { root: { x: -34 }, torso: { x: -14, y: 7, r: -14 }, armR: { to: 128 }, foreR: { to: 188 }, itemR: { to: 200 }, footL: step(-14) }),
        at(0.35, "out", { root: { x: -42, y: -8 }, torso: { x: -4, y: 0, r: 4 }, armR: { r: -14 }, foreR: { to: 280 }, itemR: { to: 312 } }),
        at(0.46, "in", { root: { x: -56 }, torso: { x: -14, y: 8, r: -15 }, armR: { to: 128 }, foreR: { to: 188 }, itemR: { to: 200 }, footL: step(-14) }),
        at(0.6, "out", { root: { x: -66, y: -34 }, torso: { r: 14 }, head: { r: -8 }, armR: { r: -20 }, foreR: { to: 290 }, itemR: { to: 335 }, armL: { to: 235 }, foreL: { to: 262 } }),
        at(0.72, "in", { root: { x: -84 }, torso: { x: -14, y: 16, r: -24 }, head: { r: 10 }, armR: { to: 138 }, foreR: { to: 176 }, itemR: { to: 172 }, armL: { r: 10 }, footL: step(-18), footR: step(8) }),
        at(0.84, "out", { root: { x: -84 }, torso: { x: -14, y: 18, r: -26 }, head: { r: 12 }, armR: { to: 140 }, foreR: { to: 172 }, itemR: { to: 166 }, armL: { r: 10 }, footL: step(-18), footR: step(8) }),
    ], [{ k: "slash", t: 0.22, d: 0.24, c: "bone", r: 200, s: 0.7 }, { k: "impact", t: 0.26, d: 0.2, c: "bone", s: 0.5 }, { k: "slash", t: 0.44, d: 0.24, c: "bone", r: 170, s: 0.8 }, { k: "impact", t: 0.48, d: 0.2, c: "bone", s: 0.6, y: -16 }, { k: "slash", t: 0.69, d: 0.3, c: "bone", r: 190, s: 1.1 }, { k: "impact", t: 0.72, d: 0.34, c: "bone", s: 1.1 }, { k: "chips", t: 0.72, d: 0.5, c: "bone", n: 8 }]),
    /** ともしび盗り：灯りをかくして、暗やみから一気に突く */
    s8: skill(0.4, { torso: { x: 8, y: 11, r: -5 }, head: { r: 6 }, armL: { r: -18 }, foreL: { r: -14 }, armR: { r: -14 } }, [
        at(0.16, "out", { torso: { x: 14, y: 16, r: -3 }, head: { r: 8 }, armL: { r: -34 }, foreL: { r: -26 }, itemL: { s: 0.7 }, armR: { r: -26 }, foreR: { r: 10 } }),
        at(0.26, "both", { torso: { x: 16, y: 17, r: -3 }, head: { r: 9 }, armL: { r: -36 }, foreL: { r: -26 }, itemL: { s: 0.7 }, armR: { r: -28 }, foreR: { r: 10 } }),
        at(0.4, "in", { root: { x: -112 }, torso: { x: -18, y: 14, r: -20 }, head: { r: 12 }, armR: { to: 162 }, foreR: { to: 184 }, itemR: { to: 182 }, armL: { r: 62 }, foreL: { r: 20 }, footL: step(-22), footR: step(10) }),
        at(0.58, "out", { root: { x: -120 }, torso: { x: -20, y: 15, r: -22 }, head: { r: 13 }, armR: { to: 164 }, foreR: { to: 182 }, itemR: { to: 180 }, armL: { r: 66 }, foreL: { r: 20 }, footL: step(-22), footR: step(10) }),
    ], [{ k: "veil", t: 0.02, d: 0.72, c: "dark" }, { k: "streak", t: 0.3, d: 0.26, c: "steel" }, { k: "slash", t: 0.38, d: 0.3, c: "steel", r: 182, s: 1.15, n: 1 }, { k: "impact", t: 0.4, d: 0.24, c: "steel", s: 0.7 }]),
    /** 殴り鬼：左右の連打から、下からの突き上げ */
    s2: skill(0.68, { torso: { x: 6, y: 5, r: 6 }, head: { r: -4 }, armR: { r: -10 }, armL: { r: 4 } }, [
        at(0.1, "in", { root: { x: -16 }, torso: { x: -10, y: 5, r: -8 }, armR: { to: 160 }, foreR: { to: 186 }, armL: { r: 6 }, footL: step(-8) }), at(0.19, "in", { root: { x: -26 }, torso: { x: -14, y: 5, r: -11 }, armR: { r: -12 }, armL: { to: 150 }, foreL: { to: 184 }, footL: step(-10) }),
        at(0.28, "in", { root: { x: -36 }, torso: { x: -12, y: 5, r: -9 }, armR: { to: 160 }, foreR: { to: 186 }, armL: { r: 6 }, footL: step(-10) }), at(0.37, "in", { root: { x: -46 }, torso: { x: -15, y: 5, r: -12 }, armR: { r: -14 }, armL: { to: 150 }, foreL: { to: 184 }, footL: step(-10) }),
        at(0.54, "out", { root: { x: -54 }, torso: { x: 6, y: 17, r: 8 }, head: { r: 8 }, armR: { r: -34 }, foreR: { r: -20 }, armL: { r: 8 }, footL: step(-14) }),
        at(0.67, "in", { root: { x: -78, y: -26 }, torso: { x: -10, y: -6, r: -4 }, head: { r: 12 }, armR: { to: 176 }, foreR: { to: 214 }, armL: { r: -30 }, footL: step(-6, 4), footR: step(8, 8) }),
        at(0.8, "out", { root: { x: -80, y: -30 }, torso: { x: -10, y: -7, r: -2 }, head: { r: 14 }, armR: { to: 184 }, foreR: { to: 226 }, armL: { r: -32 }, footL: step(-6, 6), footR: step(8, 10) }),
        at(0.92, "in", { root: { x: -78 }, torso: { x: -6, y: 9, r: -6 }, armR: { r: 10 }, armL: { r: -8 } }),
    ], [{ k: "impact", t: 0.1, d: 0.18, c: "bone", s: 0.45, x: 10, y: -8 }, { k: "impact", t: 0.19, d: 0.18, c: "bone", s: 0.45, x: -8, y: 10 }, { k: "impact", t: 0.28, d: 0.18, c: "bone", s: 0.5, x: 12, y: 14 }, { k: "impact", t: 0.37, d: 0.18, c: "bone", s: 0.5, x: -6, y: -12 }, { k: "slash", t: 0.64, d: 0.26, c: "ember", r: 250, s: 0.95 }, { k: "impact", t: 0.68, d: 0.36, c: "ember", s: 1.25, y: -14 }]),
    /** 突進鬼：床をかいてから、角でつき上げる */
    s4: skill(0.4, { torso: { x: 14, y: 11, r: 4 }, head: { r: -14 }, armL: { r: -14 }, armR: { r: -14 }, footR: step(8) }, [
        at(0.1, "both", { torso: { x: 16, y: 12, r: 5 }, head: { r: -15 }, armL: { r: -18 }, armR: { r: -18 }, footR: step(18, -5) }),
        at(0.24, "out", { torso: { x: 22, y: 13, r: 8 }, head: { r: -18 }, armL: { r: -20 }, armR: { r: -22 }, footR: step(4) }),
        at(0.4, "in", { root: { x: -112 }, torso: { x: -20, y: 11, r: -18 }, head: { r: -14 }, armL: { r: -36 }, foreL: { r: -14 }, armR: { r: -40 }, footL: step(-24), footR: step(14, -4) }),
        at(0.5, "out", { root: { x: -122 }, torso: { x: -10, y: 2, r: 2 }, head: { r: 28 }, armL: { r: 14 }, armR: { r: -20 }, footL: step(-20), footR: step(6) }),
        at(0.64, "both", { root: { x: -122 }, torso: { x: -8, y: 3, r: 4 }, head: { r: 24 }, armL: { r: 12 }, armR: { r: -16 }, footL: step(-20), footR: step(6) }),
    ], [{ k: "dust", t: 0.12, d: 0.4, c: "dust", on: "self", x: 24, n: 6 }, { k: "streak", t: 0.26, d: 0.34, c: "dust", s: 1.2 }, { k: "impact", t: 0.4, d: 0.36, c: "ember", s: 1.3 }, { k: "dust", t: 0.4, d: 0.5, c: "dust", n: 9 }, { k: "chips", t: 0.42, d: 0.5, c: "rock", n: 8 }]),
    /** 石鬼：飛び上がって、つちで床を割る */
    s3: skill(0.72, { torso: { x: 6, y: 4, r: 9 }, head: { r: -6 }, armR: { r: -16 }, foreR: { r: 8 }, itemR: { to: 312 }, armL: { r: 22 }, foreL: { r: 10 } }, [
        at(0.2, "out", { torso: { x: 10, y: 12, r: 13 }, head: { r: -8 }, armR: { r: -22 }, foreR: { r: 10 }, itemR: { to: 330 }, armL: { r: 34 }, foreL: { r: 14 } }),
        at(0.42, "out", { root: { x: -24, y: -56 }, torso: { r: 14 }, head: { r: -8 }, armR: { r: -30 }, foreR: { to: 292 }, itemR: { to: 326 }, armL: { to: 205 }, foreL: { to: 240 }, footL: step(-6, 6), footR: step(8, 10) }),
        at(0.56, "in", { root: { x: -40 }, torso: { x: -22, y: 17, r: -24 }, head: { r: 12 }, armR: { to: 132 }, foreR: { to: 180 }, itemR: { to: 166 }, armL: { r: -6 }, footL: step(-18), footR: step(8) }),
        at(0.78, "out", { root: { x: -40 }, torso: { x: -22, y: 19, r: -26 }, head: { r: 13 }, armR: { to: 134 }, foreR: { to: 178 }, itemR: { to: 163 }, armL: { r: -8 }, footL: step(-18), footR: step(8) }),
    ], [{ k: "dust", t: 0.56, d: 0.5, c: "dust", on: "self", x: -70, n: 8 }, { k: "shock", t: 0.56, d: 0.75, c: "rock", s: 1 }, { k: "spikes", t: 0.7, d: 0.7, c: "rock", n: 5, s: 1 }, { k: "chips", t: 0.72, d: 0.6, c: "rock", n: 12 }]),
    /** 荒れ鬼：2本のおのを、右・左・最後は両方 */
    s5: skill(0.7, { torso: { x: 5, y: 4, r: 7 }, head: { r: 8 }, armR: { r: -14 }, foreR: { r: 6 }, armL: { to: 200 }, foreL: { to: 236 }, itemL: { to: 250 } }, [
        at(0.13, "out", { torso: { x: 9, y: 3, r: 12 }, head: { r: 12 }, armR: { r: -22 }, foreR: { r: 10 }, itemR: { to: 305 }, armL: { to: 205 }, foreL: { to: 244 }, itemL: { to: 262 }, footL: step(-8, -9) }),
        at(0.26, "in", { root: { x: -30 }, torso: { x: -20, y: 8, r: -15 }, head: { r: 4 }, armR: { to: 128 }, foreR: { to: 188 }, itemR: { to: 202 }, armL: { to: 208 }, foreL: { to: 250 }, itemL: { to: 268 }, footL: step(-20) }),
        at(0.42, "in", { root: { x: -50 }, torso: { x: -16, y: 9, r: -18 }, head: { r: 6 }, armR: { r: -8 }, foreR: { to: 275 }, itemR: { to: 298 }, armL: { to: 148 }, foreL: { to: 170 }, itemL: { to: 166 }, footL: step(-20) }),
        at(0.57, "out", { root: { x: -62, y: -30 }, torso: { x: 0, r: 13 }, head: { r: 14 }, armR: { r: -22 }, foreR: { to: 282 }, itemR: { to: 310 }, armL: { to: 212 }, foreL: { to: 252 }, itemL: { to: 275 }, footL: step(-4, 6), footR: step(8, 8) }),
        at(0.7, "in", { root: { x: -84 }, torso: { x: -20, y: 16, r: -24 }, head: { r: 12 }, armR: { to: 132 }, foreR: { to: 182 }, itemR: { to: 172 }, armL: { to: 140 }, foreL: { to: 160 }, itemL: { to: 156 }, footL: step(-22), footR: step(8) }),
        at(0.86, "out", { root: { x: -84 }, torso: { x: -20, y: 18, r: -26 }, head: { r: 13 }, armR: { to: 134 }, foreR: { to: 178 }, itemR: { to: 168 }, armL: { to: 138 }, foreL: { to: 156 }, itemL: { to: 150 }, footL: step(-22), footR: step(8) }),
    ], [{ k: "slash", t: 0.23, d: 0.26, c: "ember", r: 215, s: 0.85 }, { k: "slash", t: 0.39, d: 0.26, c: "ember", r: 150, s: 0.85 }, { k: "slash", t: 0.67, d: 0.34, c: "ember", r: 220, s: 1.2 }, { k: "slash", t: 0.67, d: 0.34, c: "ember", r: 140, s: 1.2 }, { k: "impact", t: 0.7, d: 0.34, c: "ember", s: 1.1 }]),
    /** かぶと鬼：盾でくずして、できたすきを槍で突く */
    s9: skill(0.56, { torso: { x: 4, y: 7, r: 2 }, head: { r: -2 }, armL: { r: 12 }, armR: { r: -20 }, foreR: { r: 14 }, itemR: { to: 214 } }, [
        at(0.13, "out", { torso: { x: 12, y: 8, r: 8 }, armL: { r: -10 }, foreL: { r: -8 }, armR: { r: -24 }, foreR: { r: 16 }, itemR: { to: 210 }, footL: step(-8, -9) }),
        at(0.26, "in", { root: { x: -44 }, torso: { x: -18, y: 8, r: -12 }, armL: { to: 158 }, foreL: { to: 186 }, armR: { r: -26 }, foreR: { r: 14 }, itemR: { to: 200 }, footL: step(-22) }),
        at(0.42, "out", { root: { x: -52 }, torso: { x: 10, y: 9, r: 7 }, armL: { r: 16 }, armR: { r: -36 }, foreR: { r: 18 }, itemR: { to: 188 }, footL: step(-16) }),
        at(0.55, "in", { root: { x: -82 }, torso: { x: -26, y: 12, r: -14 }, head: { r: 6 }, armL: { r: -14 }, armR: { to: 126 }, foreR: { to: 184 }, itemR: { to: 182 }, footL: step(-26), footR: step(6) }),
        at(0.72, "out", { root: { x: -84 }, torso: { x: -28, y: 13, r: -15 }, head: { r: 7 }, armL: { r: -16 }, armR: { to: 126 }, foreR: { to: 183 }, itemR: { to: 181 }, footL: step(-26), footR: step(6) }),
    ], [{ k: "impact", t: 0.26, d: 0.26, c: "bone", s: 0.8 }, { k: "streak", t: 0.46, d: 0.24, c: "steel" }, { k: "beam", t: 0.52, d: 0.24, c: "steel", s: 0.45, x: -92 }, { k: "impact", t: 0.56, d: 0.34, c: "steel", s: 1 }]),
    /** さまよう鎧：かかげた剣に力をこめ、とぶ斬撃を放つ */
    s10: skill(0.7, { torso: { x: 3, y: 2, r: 5 }, armR: { r: -10 }, foreR: { to: 262 }, itemR: { to: 276 }, armL: { to: 178 }, foreL: { to: 214 } }, [
        at(0.24, "out", { torso: { x: 9, y: 1, r: 11 }, head: { r: -7 }, armR: { r: -20 }, foreR: { to: 280 }, itemR: { to: 318 }, armL: { to: 184 }, foreL: { to: 222 }, back: { r: -8 }, footL: step(-8, -9) }),
        at(0.34, "both", { torso: { x: 10, y: 1, r: 12 }, head: { r: -8 }, armR: { r: -21 }, foreR: { to: 282 }, itemR: { to: 322 }, armL: { to: 184 }, foreL: { to: 222 }, back: { r: -8 }, footL: step(-8, -9) }),
        at(0.46, "in", { root: { x: -16 }, torso: { x: -26, y: 9, r: -17 }, head: { r: 8 }, armR: { to: 130 }, foreR: { to: 184 }, itemR: { to: 176 }, armL: { r: -20 }, back: { r: 18 }, footL: step(-26), footR: step(6) }),
        at(0.66, "out", { root: { x: -16 }, torso: { x: -27, y: 11, r: -19 }, head: { r: 9 }, armR: { to: 134 }, foreR: { to: 178 }, itemR: { to: 166 }, armL: { r: -22 }, back: { r: 10 }, footL: step(-26), footR: step(6) }),
    ], [{ k: "rings", t: 0.06, d: 0.4, c: "soul", on: "self", x: 26, y: -56, s: 0.5, n: 2 }, { k: "slash", t: 0.42, d: 0.26, c: "soul", on: "self", x: -40, r: 190, s: 1 }, { k: "wave", t: 0.45, d: 0.27, c: "soul", s: 1 }, { k: "impact", t: 0.7, d: 0.36, c: "soul", s: 1.1 }]),

    // ---------- 2階 ----------
    /** 骸骨の剣士：斬り下ろし・斬り上げ・突きの三段 */
    t1: skill(0.66, { torso: { x: 4, y: 4, r: 6 }, armR: { r: -10 }, foreR: { r: 6 }, itemR: { to: 300 }, armL: { r: 10 } }, [
        at(0.11, "out", { torso: { x: 8, y: 3, r: 11 }, head: { r: -6 }, armR: { r: -18 }, foreR: { r: 8 }, itemR: { to: 316 }, footL: step(-8, -9) }),
        at(0.23, "in", { root: { x: -26 }, torso: { x: -20, y: 8, r: -14 }, armR: { to: 130 }, foreR: { to: 186 }, itemR: { to: 190 }, armL: { r: -8 }, footL: step(-20) }),
        at(0.39, "in", { root: { x: -40 }, torso: { x: -12, y: 2, r: -2 }, head: { r: 8 }, armR: { to: 150 }, foreR: { to: 224 }, itemR: { to: 248 }, armL: { r: 14 }, footL: step(-16) }),
        at(0.53, "out", { root: { x: -50 }, torso: { x: 12, y: 8, r: 9 }, head: { r: -4 }, armR: { r: -34 }, foreR: { to: 210 }, itemR: { to: 186 }, armL: { r: 6 }, footL: step(-12) }),
        at(0.65, "in", { root: { x: -86 }, torso: { x: -26, y: 13, r: -16 }, head: { r: 9 }, armR: { to: 146, x: -12 }, foreR: { to: 184 }, itemR: { to: 182 }, armL: { r: -26, x: 12 }, footL: step(-28), footR: step(8) }),
        at(0.8, "out", { root: { x: -88 }, torso: { x: -27, y: 14, r: -17 }, head: { r: 10 }, armR: { to: 147, x: -12 }, foreR: { to: 183 }, itemR: { to: 181 }, armL: { r: -28, x: 12 }, footL: step(-28), footR: step(8) }),
    ], [{ k: "slash", t: 0.2, d: 0.26, c: "soul", r: 215, s: 0.9 }, { k: "slash", t: 0.35, d: 0.26, c: "soul", r: 145, s: 0.9 }, { k: "streak", t: 0.56, d: 0.24, c: "soul" }, { k: "beam", t: 0.62, d: 0.22, c: "soul", s: 0.4, x: -96 }, { k: "impact", t: 0.66, d: 0.34, c: "soul", s: 1.1 }]),
    /** むくろ犬：かみついて、はなさずに振り回す */
    t2: skill(0.42, { torso: { x: 13, y: 8, r: -4 }, head: { r: 12 }, back: { r: 18 } }, [
        at(0.14, "out", { torso: { x: 18, y: 11, r: -6 }, head: { r: 18 }, back: { r: 26 } }),
        at(0.3, "out", { root: { x: -56, y: -38, r: -6 }, torso: { r: 5 }, head: { r: 18 }, back: { r: -20 }, handL: step(-26, -12), handR: step(-18, -14), footL: step(14, 6), footR: step(16, 6) }),
        at(0.42, "in", { root: { x: -100 }, torso: { x: -8, y: 5 }, head: { r: -18 }, back: { r: 10 }, handL: step(-14), handR: step(-10) }),
        at(0.52, "both", { root: { x: -98 }, torso: { x: 2, y: 3, r: 5 }, head: { r: 14 }, back: { r: -16 }, handL: step(-14), handR: step(-10) }), at(0.61, "both", { root: { x: -98 }, torso: { x: -8, y: 7, r: -4 }, head: { r: -20 }, back: { r: 18 }, handL: step(-14), handR: step(-10) }),
        at(0.71, "both", { root: { x: -98 }, torso: { x: 2, y: 3, r: 5 }, head: { r: 14 }, back: { r: -16 }, handL: step(-14), handR: step(-10) }), at(0.8, "both", { root: { x: -98 }, torso: { x: -8, y: 7, r: -4 }, head: { r: -20 }, back: { r: 14 }, handL: step(-14), handR: step(-10) }),
    ], [{ k: "streak", t: 0.24, d: 0.26, c: "bone" }, { k: "jaws", t: 0.25, d: 0.56, c: "bone", s: 1 }, { k: "chips", t: 0.44, d: 0.5, c: "bone", n: 8 }, { k: "impact", t: 0.61, d: 0.22, c: "soul", s: 0.7, x: 8 }, { k: "impact", t: 0.8, d: 0.26, c: "soul", s: 0.8, x: -8 }, { k: "chips", t: 0.62, d: 0.5, c: "bone", n: 7 }]),
    /** 骨の射手：つづけて3本の矢を放つ */
    t3: skill(0.78, { torso: { x: 5, y: 4, r: 4 }, head: { r: -3 }, armR: { x: 6 }, foreR: { x: 2 } }, [
        at(0.22, "out", { torso: { x: 9, y: 6, r: 7 }, head: { r: -4 }, armR: { x: 9 }, foreR: { x: 3 }, itemL: { r: 2 }, footL: step(-10) }),
        at(0.27, "in", { torso: { x: 3, y: 6, r: 2 }, head: { r: 2 }, armR: { r: -10, x: 6 }, foreR: { r: 46 }, armL: { x: -4 }, itemL: { r: -9 }, footL: step(-10) }), at(0.4, "out", { torso: { x: 9, y: 6, r: 7 }, armR: { x: 9 }, foreR: { x: 3 }, itemL: { r: 2 }, footL: step(-10) }),
        at(0.45, "in", { torso: { x: 3, y: 6, r: 2 }, head: { r: 2 }, armR: { r: -10, x: 6 }, foreR: { r: 46 }, armL: { x: -4 }, itemL: { r: -9 }, footL: step(-10) }), at(0.6, "out", { torso: { x: 12, y: 8, r: 10 }, head: { r: -6 }, armR: { x: 11 }, foreR: { x: 4 }, itemL: { r: 3 }, footL: step(-10) }),
        at(0.65, "in", { torso: { x: 1, y: 7, r: 0 }, head: { r: 3 }, armR: { r: -14, x: 7 }, foreR: { r: 62 }, armL: { x: -5 }, itemL: { r: -13 }, back: { r: 8 }, footL: step(-10) }), at(0.8, "out", { torso: { x: 8, y: 6, r: 7 }, head: { r: 4 }, armR: { r: -16, x: 8 }, foreR: { r: 70 }, armL: { r: 5 }, itemL: { r: -18 }, back: { r: 10 }, footL: step(-10) }),
    ], [{ k: "arrow", t: 0.26, d: 0.13, c: "bone", y: -14 }, { k: "impact", t: 0.39, d: 0.2, c: "bone", s: 0.5, y: -14 }, { k: "arrow", t: 0.44, d: 0.13, c: "bone", y: 12 }, { k: "impact", t: 0.57, d: 0.2, c: "bone", s: 0.5, y: 12 }, { k: "arrow", t: 0.64, d: 0.14, c: "soul", s: 1.5 }, { k: "impact", t: 0.78, d: 0.36, c: "soul", s: 1.15 }], { back: 0.08 }),
    /** 骨ぐも：足を振り上げ、床から骨の檻をつき出させる */
    t4: skill(0.56, { torso: { x: 6, y: -6, r: 6 }, head: { r: 8 }, handL: step(-8, -26), legL3: { r: 14 } }, [
        at(0.26, "out", { torso: { x: 14, y: -26, r: 18 }, head: { r: 14 }, legL3: { r: 30 }, legR3: { r: -10 }, handL: step(-20, -74), handR: step(-6, -58) }),
        at(0.34, "both", { torso: { x: 15, y: -27, r: 19 }, head: { r: 15 }, legL3: { r: 32 }, legR3: { r: -10 }, handL: step(-22, -78), handR: step(-8, -62) }),
        at(0.46, "in", { root: { x: -20 }, torso: { x: -20, y: 10, r: -8 }, head: { r: -14 }, legL3: { r: -4 }, legR3: { r: 10 }, handL: step(-34), handR: step(-18) }),
        at(0.74, "out", { root: { x: -20 }, torso: { x: -20, y: 12, r: -9 }, head: { r: -17 }, legL3: { r: -4 }, legR3: { r: 10 }, handL: step(-34), handR: step(-18) }),
    ], [{ k: "dust", t: 0.46, d: 0.4, c: "dust", on: "self", x: -70, n: 6 }, { k: "shock", t: 0.46, d: 0.5, c: "bone", s: 0.7 }, { k: "spikes", t: 0.54, d: 0.85, c: "bone", n: 8, s: 1.25 }, { k: "chips", t: 0.56, d: 0.5, c: "bone", n: 8 }]),
    /** 骨の祈り手：つえの光を手に集め、大きな火の玉にして放つ */
    t5: skill(0.76, { armL: { to: 196 }, foreL: { to: 250 }, itemL: { s: 1.35 }, armR: { y: -4 }, head: { r: 4 } }, [
        at(0.24, "out", { root: { x: 5, r: 2 }, torso: { r: 3 }, head: { r: 8 }, armL: { to: 205 }, foreL: { to: 262 }, itemL: { s: 2 }, armR: { y: -12, r: -8 }, itemR: { r: 6 } }),
        at(0.46, "both", { root: { x: 7, r: 3 }, torso: { r: 4 }, head: { r: 10 }, armL: { to: 206 }, foreL: { to: 268 }, itemL: { s: 2.9 }, armR: { y: -15, r: -10 }, itemR: { r: 8 } }),
        at(0.57, "in", { root: { x: -13, r: -5 }, torso: { r: -8 }, head: { r: -10 }, armL: { to: 178, x: -8 }, foreL: { to: 186 }, itemL: { s: 0.2, x: -14 }, armR: { y: -6, r: 14 }, itemR: { r: -22 } }),
        at(0.82, "out", { root: { x: -14, r: -6 }, torso: { r: -9 }, head: { r: -11 }, armL: { to: 178, x: -9 }, foreL: { to: 184 }, itemL: { s: 0.2, x: -14 }, armR: { y: -6, r: 15 }, itemR: { r: -24 } }),
    ], [{ k: "rings", t: 0.08, d: 0.5, c: "soul", on: "self", x: -46, y: -64, s: 0.6, n: 3 }, { k: "orb", t: 0.55, d: 0.21, c: "soul", s: 1.2, y: -10 }, { k: "impact", t: 0.76, d: 0.4, c: "soul", s: 1.4 }, { k: "pillar", t: 0.76, d: 0.6, c: "soul", s: 0.8 }]),
    /** 苔まとい：木のこん棒を大きく振りかぶり、泥ごとたたきつける */
    t6: skill(0.6, { torso: { x: 6, y: 4, r: 8 }, head: { r: -5 }, armR: { r: -34 }, foreR: { r: -24 }, itemR: { to: 350 } }, [
        at(0.24, "out", { torso: { x: 11, y: 0, r: 15 }, head: { r: -9 }, armR: { r: -58 }, foreR: { to: 320 }, itemR: { to: 312 }, armL: { r: 24 }, footL: step(-10, -9) }),
        at(0.36, "out", { root: { x: -16, y: -14 }, torso: { x: 11, y: -4, r: 17 }, head: { r: -10 }, armR: { r: -62 }, foreR: { to: 300 }, itemR: { to: 292 }, armL: { r: 32 }, foreL: { r: 12 }, footL: step(-10, -4) }),
        at(0.52, "in", { root: { x: -40 }, torso: { x: -24, y: 17, r: -23 }, head: { r: 10 }, armR: { to: 140, x: -20, y: 4 }, foreR: { to: 178 }, itemR: { to: 166 }, armL: { r: -8 }, footL: step(-20), footR: step(8) }),
        at(0.74, "out", { root: { x: -40 }, torso: { x: -24, y: 19, r: -25 }, head: { r: 11 }, armR: { to: 140, x: -20, y: 4 }, foreR: { to: 176 }, itemR: { to: 163 }, armL: { r: -9 }, footL: step(-20), footR: step(8) }),
    ], [{ k: "dust", t: 0.52, d: 0.5, c: "moss", on: "self", x: -72, n: 8 }, { k: "shock", t: 0.52, d: 0.6, c: "moss", s: 0.9 }, { k: "cloud", t: 0.54, d: 0.5, c: "moss", n: 9, y: 30 }, { k: "chips", t: 0.58, d: 0.7, c: "moss", n: 16 }, { k: "impact", t: 0.6, d: 0.32, c: "moss", s: 1 }]),
    /** 骸骨騎士：盾をかざして、墓標のようにメイスを落とす */
    t7: skill(0.6, { torso: { x: 3, y: 5, r: 4 }, armL: { r: 12 }, foreL: { r: 8 }, armR: { r: -12 }, itemR: { to: 296 } }, [
        at(0.16, "in", { root: { x: -26 }, torso: { x: -12, y: 7, r: -7 }, armL: { r: 24 }, foreL: { r: 12 }, armR: { r: -16 }, itemR: { to: 306 }, footL: step(-14) }),
        at(0.38, "out", { root: { x: -40, y: -30 }, torso: { x: 5, y: -2, r: 14 }, head: { r: -8 }, armL: { r: 10 }, armR: { r: -24 }, foreR: { to: 288 }, itemR: { to: 326 }, back: { r: -10 }, footL: step(-6, 6), footR: step(8, 8) }),
        at(0.52, "in", { root: { x: -66 }, torso: { x: -22, y: 15, r: -22 }, head: { r: 10 }, armL: { r: -14 }, armR: { to: 134, x: -10 }, foreR: { to: 180 }, itemR: { to: 168 }, back: { r: 18 }, footL: step(-22), footR: step(8) }),
        at(0.74, "out", { root: { x: -66 }, torso: { x: -22, y: 17, r: -24 }, head: { r: 11 }, armL: { r: -15 }, armR: { to: 135, x: -10 }, foreR: { to: 178 }, itemR: { to: 164 }, back: { r: 8 }, footL: step(-22), footR: step(8) }),
    ], [{ k: "impact", t: 0.16, d: 0.22, c: "bone", s: 0.6 }, { k: "cross", t: 0.46, d: 0.62, c: "soul", s: 1.1 }, { k: "impact", t: 0.6, d: 0.36, c: "soul", s: 1.1 }, { k: "dust", t: 0.56, d: 0.5, c: "dust", n: 8, y: 50 }]),
    /** 石の門番：両腕を上げ、石の扉を落とす */
    t8: skill(0.62, { torso: { x: 4, y: 2, r: 6 }, head: { r: 4 }, armL: { to: 168 }, foreL: { to: 214 }, armR: { r: -34 }, foreR: { r: -40 } }, [
        at(0.3, "out", { torso: { x: 8, y: -3, r: 13 }, head: { r: 10 }, armL: { to: 214 }, foreL: { to: 262 }, armR: { r: -66 }, foreR: { to: 288 } }),
        at(0.42, "both", { torso: { x: 9, y: -4, r: 14 }, head: { r: 11 }, armL: { to: 216 }, foreL: { to: 266 }, armR: { r: -68 }, foreR: { to: 284 } }),
        at(0.58, "in", { root: { x: -18 }, torso: { x: -20, y: 14, r: -19 }, head: { r: -6 }, armL: { to: 142 }, foreL: { to: 128 }, armR: { to: 140 }, foreR: { to: 134 }, footL: step(-14) }),
        at(0.86, "out", { root: { x: -18 }, torso: { x: -20, y: 16, r: -21 }, head: { r: -8 }, armL: { to: 140 }, foreL: { to: 124 }, armR: { to: 140 }, foreR: { to: 130 }, footL: step(-14) }),
    ], [{ k: "rings", t: 0.1, d: 0.5, c: "soul", on: "self", y: -10, s: 0.7, n: 2 }, { k: "slab", t: 0.38, d: 0.85, c: "rock", s: 1.1 }, { k: "shock", t: 0.6, d: 0.6, c: "rock", s: 0.9 }, { k: "dust", t: 0.62, d: 0.6, c: "dust", n: 12, y: 46 }, { k: "chips", t: 0.62, d: 0.6, c: "rock", n: 10 }]),
    /** 双頭の鬼：2つの口でほえて足を止め、こん棒でつぶす */
    t9: skill(0.84, { torso: { x: 6, y: 3, r: 8 }, head: { r: 6 }, head2: { r: 2 }, armR: { r: -10 }, armL: { r: 16 } }, [
        at(0.16, "out", { torso: { x: 9, y: 2, r: 13 }, head: { r: 12 }, head2: { r: 8 }, armR: { r: -16 }, armL: { r: 26 }, foreL: { r: 10 } }),
        at(0.28, "in", { torso: { x: -12, y: 6, r: -8 }, head: { r: -4, s: 1.12 }, head2: { r: -8, s: 1.14 }, armR: { r: -20 }, foreR: { r: 8 }, armL: { r: 46 }, foreL: { r: 14 } }),
        at(0.5, "both", { torso: { x: -14, y: 7, r: -10 }, head: { r: 2, s: 1.15 }, head2: { r: -2, s: 1.17 }, armR: { r: -22 }, foreR: { r: 8 }, armL: { r: 50 }, foreL: { r: 14 } }),
        at(0.68, "out", { root: { x: -26, y: -24 }, torso: { x: 6, y: -2, r: 14 }, head: { r: -8 }, head2: { r: -8 }, armR: { r: -28 }, foreR: { to: 288 }, itemR: { to: 318 }, armL: { r: 24 }, footL: step(-6, 6), footR: step(8, 8) }),
        at(0.82, "in", { root: { x: -62 }, torso: { x: -24, y: 16, r: -23 }, head: { r: 9 }, head2: { r: 9 }, armR: { to: 140, x: -26, y: 4 }, foreR: { to: 184 }, itemR: { to: 168 }, armL: { r: 24, x: 8 }, footL: step(-20), footR: step(8) }),
        at(1.0, "out", { root: { x: -62 }, torso: { x: -24, y: 18, r: -25 }, head: { r: 10 }, head2: { r: 10 }, armR: { to: 140, x: -26, y: 4 }, foreR: { to: 182 }, itemR: { to: 164 }, armL: { r: 24, x: 8 }, footL: step(-20), footR: step(8) }),
    ], [{ k: "rings", t: 0.27, d: 0.45, c: "ember", on: "self", x: -36, y: -50, s: 1.7, n: 4 }, { k: "impact", t: 0.84, d: 0.38, c: "ember", s: 1.35 }, { k: "shock", t: 0.82, d: 0.6, c: "rock", s: 0.9 }, { k: "chips", t: 0.84, d: 0.55, c: "rock", n: 10 }]),
    /** あばらの巨人：大きくとび上がって、あばら骨を床からつき出させる */
    t10: skill(0.72, { torso: { x: 6, y: 8, r: 6 }, head: { r: -4 }, armR: { r: -12 }, itemR: { to: 300 }, armL: { r: 12 } }, [
        at(0.18, "out", { torso: { x: 8, y: 20, r: 8 }, head: { r: -6 }, armR: { r: -16 }, itemR: { to: 306 }, armL: { r: 4 } }),
        at(0.44, "out", { root: { x: -44, y: -66 }, torso: { x: 4, y: -4, r: 14 }, head: { r: -8 }, armR: { r: -26 }, foreR: { to: 288 }, itemR: { to: 322 }, armL: { to: 190 }, foreL: { to: 226 }, footL: step(-6, 8), footR: step(10, 12) }),
        at(0.6, "in", { root: { x: -72 }, torso: { x: -20, y: 20, r: -22 }, head: { r: 10 }, armR: { to: 138, x: -22, y: 4 }, foreR: { to: 182 }, itemR: { to: 166 }, armL: { r: 28, x: 8 }, footL: step(-20), footR: step(10) }),
        at(0.9, "out", { root: { x: -72 }, torso: { x: -20, y: 22, r: -24 }, head: { r: 11 }, armR: { to: 138, x: -22, y: 4 }, foreR: { to: 180 }, itemR: { to: 163 }, armL: { r: 28, x: 8 }, footL: step(-20), footR: step(10) }),
    ], [{ k: "dust", t: 0.6, d: 0.6, c: "dust", on: "self", x: -80, n: 12 }, { k: "shock", t: 0.6, d: 0.8, c: "bone", s: 1.2 }, { k: "spikes", t: 0.7, d: 0.9, c: "bone", n: 9, s: 1.6 }, { k: "impact", t: 0.72, d: 0.36, c: "bone", s: 1.2 }, { k: "chips", t: 0.72, d: 0.6, c: "bone", n: 12 }]),

    // ---------- 3階 ----------
    /** 目玉の番人：まぶたをちぢめて力をため、目から光を撃つ */
    u2: skill(0.56, { torso: { x: 8, y: -6 }, head: { r: 4, s: 0.9 }, armL: { r: -10 }, armR: { r: 12 }, thighL: { r: -10 }, thighR: { r: 10 } }, [
        at(0.34, "both", { torso: { x: 14, y: -10 }, head: { r: 6, s: 0.8 }, armL: { r: -18 }, armR: { r: 18 }, thighL: { r: -18 }, thighR: { r: 18 }, thighM: { r: 12 } }),
        at(0.45, "in", { torso: { x: -10, y: -3 }, head: { r: -4, s: 1.24 }, armL: { r: 28 }, armR: { r: -28 }, thighL: { r: 18 }, thighR: { r: -20 }, thighM: { r: -12 } }),
        at(0.6, "both", { torso: { x: 2, y: -5 }, head: { r: -2, s: 1.18 }, armL: { r: 24 }, armR: { r: -24 }, thighL: { r: 14 }, thighR: { r: -16 }, thighM: { r: -8 } }),
        at(0.74, "both", { torso: { x: -2, y: -3 }, head: { r: -4, s: 1.23 }, armL: { r: 28 }, armR: { r: -28 }, thighL: { r: 18 }, thighR: { r: -20 }, thighM: { r: -12 } }), at(0.88, "both", { torso: { x: 6, y: -5 }, head: { r: -2, s: 1.14 }, armL: { r: 22 }, armR: { r: -22 }, thighL: { r: 12 }, thighR: { r: -14 } }),
    ], [{ k: "rings", t: 0.04, d: 0.38, c: "blood", on: "self", x: -36, y: -30, s: -0.7, n: 3 }, { k: "beam", t: 0.44, d: 0.5, c: "blood", s: 1.25, y: -30 }, { k: "impact", t: 0.56, d: 0.3, c: "blood", s: 0.9 }, { k: "impact", t: 0.74, d: 0.34, c: "blood", s: 1.2 }], { armL: 0.04, armR: 0.05, thighL: 0.06, thighR: 0.07, thighM: 0.08 }),
    /** 裂け口：口を大きく開けて、丸のみにする */
    u1: skill(0.48, { torso: { x: 8, y: 2, r: 9 }, head: { r: 8, s: 1.06 }, armL: { r: 34 }, foreL: { r: 12 }, armR: { r: -16 } }, [
        at(0.24, "out", { torso: { x: 13, y: -4, r: 17 }, head: { r: 14, s: 1.2 }, armL: { r: 56 }, foreL: { r: 22 }, armR: { r: -26 }, foreR: { r: -12 }, footL: step(-10, -9) }),
        at(0.42, "in", { root: { x: -78 }, torso: { x: -22, y: 11, r: -16 }, head: { r: -4, s: 1.42 }, armL: { r: 20 }, foreL: { r: -14 }, armR: { r: 34 }, foreR: { r: 22 }, footL: step(-22), footR: step(6) }),
        at(0.5, "in", { root: { x: -90 }, torso: { x: -24, y: 14, r: -20 }, head: { r: -14, s: 1.12 }, armL: { r: -4 }, foreL: { r: -26 }, armR: { r: 46 }, foreR: { r: 30 }, footL: step(-22), footR: step(6) }),
        at(0.64, "both", { root: { x: -88 }, torso: { x: -14, y: 6, r: -4 }, head: { r: 6, s: 1.2 }, armL: { r: 2 }, foreL: { r: -20 }, armR: { r: 40 }, foreR: { r: 26 }, footL: step(-22), footR: step(6) }),
        at(0.76, "in", { root: { x: -88 }, torso: { x: -18, y: 11, r: -12 }, head: { r: -8, s: 1.02 }, armL: { r: 0 }, foreL: { r: -20 }, armR: { r: 38 }, foreR: { r: 24 }, footL: step(-22), footR: step(6) }),
    ], [{ k: "rings", t: 0.14, d: 0.34, c: "blood", on: "self", x: -26, y: -24, s: 0.8, n: 2 }, { k: "jaws", t: 0.31, d: 0.56, c: "blood", s: 1.7 }, { k: "impact", t: 0.48, d: 0.36, c: "blood", s: 1.2 }, { k: "chips", t: 0.5, d: 0.5, c: "bone", n: 6 }]),
    /** 処刑人：ゆっくりとおのを振り上げ、首切り台のように落とす */
    u3: skill(0.7, { torso: { x: 4, y: 1, r: 7 }, head: { r: 4 }, armR: { r: -14 }, foreR: { to: 280 }, itemR: { to: 304 }, armL: { r: 10 } }, [
        at(0.34, "both", { torso: { x: 11, y: -4, r: 15 }, head: { r: -6 }, armR: { r: -30 }, foreR: { to: 292 }, itemR: { to: 328 }, armL: { to: 188 }, foreL: { to: 232 }, footL: step(-10, -11) }),
        at(0.5, "both", { torso: { x: 12, y: -5, r: 16 }, head: { r: -7 }, armR: { r: -31 }, foreR: { to: 293 }, itemR: { to: 332 }, armL: { to: 190 }, foreL: { to: 236 }, footL: step(-12, -13) }),
        at(0.62, "in", { root: { x: -30 }, torso: { x: -26, y: 17, r: -25 }, head: { r: 12 }, armR: { to: 138, x: -14 }, foreR: { to: 184 }, itemR: { to: 168 }, armL: { r: -14 }, footL: step(-28), footR: step(8) }),
        at(0.92, "out", { root: { x: -30 }, torso: { x: -26, y: 19, r: -27 }, head: { r: 13 }, armR: { to: 138, x: -14 }, foreR: { to: 182 }, itemR: { to: 164 }, armL: { r: -15 }, footL: step(-28), footR: step(8) }),
    ], [{ k: "veil", t: 0.2, d: 0.6, c: "dark" }, { k: "blade", t: 0.56, d: 0.6, c: "blood", s: 1.3 }, { k: "impact", t: 0.7, d: 0.4, c: "blood", s: 1.4 }, { k: "shock", t: 0.62, d: 0.6, c: "rock", s: 0.8 }]),
    /** 翼の悪鬼：舞い上がり、空から急降下して引きさく */
    u4: skill(0.7, { torso: { x: 4, y: 7, r: 4 }, wingL: { r: 16 }, wingR: { r: -16 }, armL: { r: 10 }, armR: { r: -8 } }, [
        at(0.12, "out", { torso: { x: 4, y: 14, r: 4 }, wingL: { r: 34 }, wingR: { r: -34 } }),
        at(0.32, "out", { root: { x: 10, y: -62 }, torso: { r: 6 }, wingL: { r: -26 }, wingR: { r: 26 }, armL: { r: 34 }, foreL: { r: 10 }, armR: { r: -16 }, footL: step(6, 10), footR: step(8, 14) }),
        at(0.42, "both", { root: { x: 12, y: -58 }, torso: { r: 8 }, wingL: { r: 24 }, wingR: { r: -24 }, armL: { r: 40 }, foreL: { r: 12 }, armR: { r: -20 }, footL: step(6, 10), footR: step(8, 14) }),
        at(0.53, "both", { root: { x: 12, y: -74 }, torso: { r: 10 }, head: { r: -6 }, wingL: { r: -20 }, wingR: { r: 20 }, armL: { r: 52 }, foreL: { r: 16 }, armR: { r: -24 }, footL: step(8, 10), footR: step(10, 14) }),
        at(0.7, "in", { root: { x: -112, y: -8, r: -14 }, torso: { x: -8, y: 6, r: -14 }, head: { r: 10 }, wingL: { r: 40 }, wingR: { r: -30 }, armL: { to: 160 }, foreL: { to: 150 }, armR: { to: 150 }, foreR: { to: 184 }, footL: step(12, 4), footR: step(22, 0) }),
        at(0.86, "out", { root: { x: -122 }, torso: { x: -12, y: 14, r: -16 }, head: { r: 8 }, wingL: { r: 24 }, wingR: { r: -20 }, armL: { to: 128 }, foreL: { to: 104 }, armR: { to: 140 }, foreR: { to: 160 }, footL: step(-10), footR: step(10) }),
    ], [{ k: "dust", t: 0.14, d: 0.5, c: "dust", on: "self", n: 9 }, { k: "streak", t: 0.54, d: 0.28, c: "blood", s: 1.3, r: 22 }, { k: "claws", t: 0.66, d: 0.4, c: "blood", s: 1.35 }, { k: "impact", t: 0.7, d: 0.34, c: "blood", s: 1.1 }]),
    /** 百の手：たくさんの手で、かわるがわるたたきつぶす */
    u5: skill(0.84, { torso: { x: 5, y: 1, r: 5 }, head: { r: 4, s: 1.05 }, armL: { r: 26 }, armL2: { r: 14 }, armR2: { r: 12 }, armR3: { r: 12 }, armR: { r: -14 } }, [
        at(0.16, "out", { torso: { x: 9, y: 1, r: 8 }, head: { r: 6, s: 1.08 }, armL: { r: 44 }, foreL: { r: 16 }, armL2: { r: 22 }, armR2: { r: 20 }, armR3: { r: 20 }, armR: { r: -24 } }),
        at(0.28, "in", { root: { x: -26 }, torso: { x: -16, y: 3, r: -7 }, head: { r: -6, s: 1.1 }, armL: { r: -14 }, foreL: { r: -16 }, armL2: { r: 24 }, armR2: { r: 22 }, armR3: { r: 22 }, armR: { r: -22 }, footL: step(-10) }),
        at(0.42, "in", { root: { x: -36 }, torso: { x: -12, y: 2, r: -4 }, head: { r: -2, s: 1.1 }, armL: { r: 34 }, foreL: { r: 12 }, armL2: { r: -40 }, armR2: { r: -44 }, armR3: { r: 16 }, armR: { r: -24 }, footL: step(-10) }),
        at(0.56, "in", { root: { x: -46 }, torso: { x: -18, y: 3, r: -8 }, head: { r: -6, s: 1.12 }, armL: { r: 38 }, foreL: { r: 14 }, armL2: { r: 20 }, armR2: { r: 18 }, armR3: { r: -44 }, armR: { r: 34 }, foreR: { r: 22 }, footL: step(-10) }),
        at(0.7, "out", { root: { x: -52, y: -16 }, torso: { x: 0, y: 0, r: 8 }, head: { r: 8, s: 1.16 }, armL: { r: 48 }, foreL: { r: 18 }, armL2: { r: 28 }, armR2: { r: 26 }, armR3: { r: 26 }, armR: { r: -26 } }),
        at(0.83, "in", { root: { x: -74 }, torso: { x: -22, y: 4, r: -12 }, head: { r: -10, s: 1.14 }, armL: { r: -16 }, foreL: { r: -18 }, armL2: { r: -44 }, armR2: { r: -50 }, armR3: { r: -46 }, armR: { r: 38 }, foreR: { r: 26 }, footL: step(-12) }),
        at(0.98, "out", { root: { x: -74 }, torso: { x: -22, y: 5, r: -13 }, head: { r: -11, s: 1.1 }, armL: { r: -18 }, foreL: { r: -18 }, armL2: { r: -46 }, armR2: { r: -52 }, armR3: { r: -48 }, armR: { r: 38 }, foreR: { r: 26 }, footL: step(-12) }),
    ], [{ k: "impact", t: 0.28, d: 0.22, c: "blood", s: 0.6, x: 16, y: 10 }, { k: "impact", t: 0.4, d: 0.22, c: "blood", s: 0.6, x: -14, y: -22 }, { k: "impact", t: 0.46, d: 0.22, c: "blood", s: 0.65, x: 10, y: -30 }, { k: "impact", t: 0.56, d: 0.22, c: "blood", s: 0.65, x: -12, y: 18 }, { k: "claws", t: 0.8, d: 0.38, c: "blood", s: 1.2 }, { k: "impact", t: 0.84, d: 0.4, c: "blood", s: 1.4 }, { k: "dust", t: 0.84, d: 0.5, c: "dust", n: 9, y: 48 }], { foreL: 0.03, foreR: 0.03, armL2: 0.02, armR2: 0.03, armR3: 0.04 }),
    /** 肉鎧の戦士：骨の刃と剣で、赤い十字に斬る */
    u6: skill(0.52, { torso: { x: 4, y: 5, r: 7 }, head: { r: -5 }, armL: { r: 18 }, armR: { r: -14 }, foreR: { r: 6 }, itemR: { to: 306 } }, [
        at(0.18, "out", { torso: { x: 10, y: 5, r: 13 }, head: { r: -8 }, armL: { r: -20 }, foreL: { r: -10 }, armR: { r: -24 }, foreR: { to: 285 }, itemR: { to: 326 }, footL: step(-10, -9) }),
        at(0.32, "in", { root: { x: -40 }, torso: { x: -16, y: 6, r: -9 }, head: { r: 2 }, armL: { to: 188 }, foreL: { to: 208 }, armR: { r: -28 }, foreR: { to: 286 }, itemR: { to: 330 }, footL: step(-20) }),
        at(0.5, "in", { root: { x: -66 }, torso: { x: -26, y: 14, r: -23 }, head: { r: 10 }, armL: { to: 206 }, foreL: { to: 232 }, armR: { to: 142, x: -22, y: 2 }, foreR: { to: 188 }, itemR: { to: 176 }, footL: step(-26), footR: step(8) }),
        at(0.74, "out", { root: { x: -66 }, torso: { x: -26, y: 16, r: -25 }, head: { r: 11 }, armL: { to: 208 }, foreL: { to: 236 }, armR: { to: 142, x: -22, y: 2 }, foreR: { to: 185 }, itemR: { to: 170 }, footL: step(-26), footR: step(8) }),
    ], [{ k: "streak", t: 0.2, d: 0.24, c: "blood" }, { k: "slash", t: 0.29, d: 0.5, c: "blood", r: 140, s: 1.3 }, { k: "slash", t: 0.47, d: 0.42, c: "blood", r: 220, s: 1.4 }, { k: "impact", t: 0.52, d: 0.4, c: "blood", s: 1.3 }, { k: "chips", t: 0.52, d: 0.6, c: "blood", n: 10 }]),
    /** 鎖の獄卒：鉄球を頭の上でぐるぐる回し、勢いをつけてたたきつける */
    u7: skill(0.86, { torso: { x: 4, y: 4, r: 5 }, armR: { r: -8 }, itemR: { r: -20 } }, [
        at(0.18, "in", { torso: { x: 6, y: 3, r: 7 }, armR: { r: -14 }, foreR: { r: 8 }, itemR: { r: -140 }, armL: { r: 14 } }), at(0.36, "line", { torso: { x: 2, y: 4, r: 3 }, armR: { r: -10 }, foreR: { r: 4 }, itemR: { r: -400 }, armL: { r: 18 } }),
        at(0.52, "line", { torso: { x: 8, y: 3, r: 9 }, head: { r: -4 }, armR: { r: -16 }, foreR: { r: 8 }, itemR: { r: -680 }, armL: { r: 22 } }), at(0.66, "line", { root: { x: -10 }, torso: { x: 11, y: 2, r: 13 }, head: { r: -6 }, armR: { r: -22 }, foreR: { r: 10 }, itemR: { r: -725 }, armL: { r: 26 }, footL: step(-10, -9) }),
        at(0.82, "in", { root: { x: -48 }, torso: { x: -24, y: 13, r: -20 }, head: { r: 8 }, armR: { to: 140, x: -20 }, foreR: { to: 186 }, itemR: { to: 184 }, armL: { r: -10 }, footL: step(-26), footR: step(8) }),
        at(1.04, "out", { root: { x: -48 }, torso: { x: -24, y: 15, r: -22 }, head: { r: 9 }, armR: { to: 140, x: -20 }, foreR: { to: 182 }, itemR: { to: 176 }, armL: { r: -11 }, footL: step(-26), footR: step(8) }),
    ], [{ k: "rings", t: 0.14, d: 0.56, c: "steel", on: "self", x: 58, y: -76, s: 0.9, n: 3 }, { k: "chain", t: 0.76, d: 0.42, c: "steel", s: 1 }, { k: "impact", t: 0.86, d: 0.4, c: "steel", s: 1.4 }, { k: "shock", t: 0.86, d: 0.5, c: "rock", s: 0.7 }, { k: "chips", t: 0.86, d: 0.6, c: "rock", n: 12 }], {}),
    /** 三つ首の番犬：3つの口から、順番に炎をはく */
    u8: skill(0.68, { torso: { x: 10, y: 7, r: -3 }, head: { r: 10 }, headL: { r: 12 }, headR: { r: 9 }, tail: { r: 14 } }, [
        at(0.16, "out", { torso: { x: 15, y: 9, r: -5 }, head: { r: 17 }, headL: { r: 18 }, headR: { r: 15 }, tail: { r: 22 } }),
        at(0.28, "in", { torso: { x: -14, y: 5, r: 0 }, head: { r: 12 }, headL: { r: -8, s: 1.08 }, headR: { r: 12 }, tail: { r: -10 }, handL: step(-18), handR: step(-12) }),
        at(0.44, "in", { torso: { x: -18, y: 6, r: 0 }, head: { r: 12 }, headL: { r: 4 }, headR: { r: -10, s: 1.08 }, tail: { r: 10 }, handL: step(-18), handR: step(-12) }),
        at(0.62, "in", { torso: { x: -28, y: 7, r: -2 }, head: { r: -12, s: 1.12 }, headL: { r: -9, s: 1.06 }, headR: { r: -10, s: 1.06 }, tail: { r: -16 }, handL: step(-18), handR: step(-12) }),
        at(0.92, "both", { torso: { x: -24, y: 7, r: -1 }, head: { r: -9, s: 1.1 }, headL: { r: -6, s: 1.05 }, headR: { r: -7, s: 1.05 }, tail: { r: -10 }, handL: step(-18), handR: step(-12) }),
    ], [{ k: "fire", t: 0.27, d: 0.42, c: "ember", n: 9, x: -40, y: -16, s: 0.7 }, { k: "fire", t: 0.43, d: 0.42, c: "ember", n: 9, x: -34, y: 4, s: 0.75 }, { k: "fire", t: 0.58, d: 0.6, c: "ember", n: 18, x: -44, y: -8, s: 1.15 }, { k: "pillar", t: 0.68, d: 0.6, c: "ember", s: 0.8 }, { k: "impact", t: 0.68, d: 0.34, c: "ember", s: 1.1 }], { tail: 0.08, headL: 0.02, headR: 0.02 }),
    /** 心臓の騎士：胸の心臓が2回鳴り、赤い大きな斬撃をとばす */
    u9: skill(0.84, { torso: { x: 5, y: 3, r: 6 }, head: { r: -3 }, armR: { r: -8 }, foreR: { r: 14 }, itemR: { to: 214 }, armL: { to: 150 }, foreL: { to: 210 } }, [
        at(0.1, "out", { torso: { x: 6, y: 0, r: 8, s: 1.03 }, head: { r: -4 }, armR: { r: -10 }, foreR: { r: 18 }, itemR: { to: 224 }, armL: { to: 152 }, foreL: { to: 214 } }), at(0.2, "both", { torso: { x: 5, y: 3, r: 6 }, head: { r: -3 }, armR: { r: -10 }, foreR: { r: 20 }, itemR: { to: 232 }, armL: { to: 152 }, foreL: { to: 214 } }),
        at(0.46, "out", { torso: { x: 10, y: -3, r: 13, s: 1.03 }, head: { r: -8 }, armR: { r: -22 }, foreR: { to: 276 }, itemR: { to: 306 }, armL: { to: 178 }, foreL: { to: 226 }, back: { r: -10 }, footL: step(-10, -10) }),
        at(0.54, "both", { torso: { x: 11, y: -3, r: 14 }, head: { r: -8 }, armR: { r: -23 }, foreR: { to: 280 }, itemR: { to: 314 }, armL: { to: 178 }, foreL: { to: 226 }, back: { r: -10 }, footL: step(-10, -10) }),
        at(0.69, "in", { root: { x: -30 }, torso: { x: -26, y: 13, r: -20 }, head: { r: 9 }, armR: { to: 136 }, foreR: { to: 184 }, itemR: { to: 170 }, armL: { r: -26 }, back: { r: 12 }, footL: step(-28), footR: step(8) }),
        at(0.94, "out", { root: { x: -30 }, torso: { x: -26, y: 15, r: -22 }, head: { r: 10 }, armR: { to: 136 }, foreR: { to: 180 }, itemR: { to: 164 }, armL: { r: -28 }, back: { r: 5 }, footL: step(-28), footR: step(8) }),
    ], [{ k: "rings", t: 0.04, d: 0.3, c: "blood", on: "self", y: -36, s: 1.1, n: 1 }, { k: "rings", t: 0.24, d: 0.32, c: "blood", on: "self", y: -36, s: 1.4, n: 1 }, { k: "slash", t: 0.62, d: 0.3, c: "blood", on: "self", x: -44, r: 190, s: 1.4 }, { k: "wave", t: 0.63, d: 0.225, c: "blood", s: 1.5 }, { k: "impact", t: 0.84, d: 0.42, c: "blood", s: 1.5 }]),
    /** 深みの魔人：手の炎と剣の炎を1つにして、火の柱を呼ぶ */
    u10: skill(0.8, { torso: { x: 5, y: 3, r: 7 }, head: { r: 4 }, itemL: { s: 1.4 }, armL: { r: 12 }, armR: { r: -12 }, wingL: { r: 10 }, wingR: { r: -10 } }, [
        at(0.24, "out", { torso: { x: 9, y: -2, r: 12 }, head: { r: 12 }, armL: { to: 188 }, foreL: { to: 222 }, itemL: { s: 2 }, armR: { r: -22 }, foreR: { to: 284 }, itemR: { to: 300 }, wingL: { r: -14 }, wingR: { r: 14 } }),
        at(0.5, "both", { root: { y: -14 }, torso: { x: 10, y: -4, r: 14 }, head: { r: 16 }, armL: { to: 194 }, foreL: { to: 230 }, itemL: { s: 2.6 }, armR: { r: -28 }, foreR: { to: 288 }, itemR: { to: 318 }, wingL: { r: 16 }, wingR: { r: -16 }, footL: step(0, 4), footR: step(6, 6) }),
        at(0.66, "in", { root: { x: -46 }, torso: { x: -26, y: 18, r: -24 }, head: { r: 8 }, armL: { r: -22 }, itemL: { s: 0.5 }, armR: { to: 140, x: -20 }, foreR: { to: 186 }, itemR: { to: 168 }, wingL: { r: -30 }, wingR: { r: 30 }, footL: step(-28), footR: step(8) }),
        at(1.0, "out", { root: { x: -46 }, torso: { x: -26, y: 20, r: -26 }, head: { r: 9 }, armL: { r: -24 }, itemL: { s: 0.6 }, armR: { to: 140, x: -20 }, foreR: { to: 183 }, itemR: { to: 164 }, wingL: { r: -22 }, wingR: { r: 22 }, footL: step(-28), footR: step(8) }),
    ], [{ k: "rings", t: 0.12, d: 0.5, c: "ember", on: "self", y: -10, s: 1.4, n: 3 }, { k: "shock", t: 0.66, d: 0.8, c: "ember", s: 1.2 }, { k: "pillar", t: 0.76, d: 1.0, c: "ember", s: 1.6 }, { k: "impact", t: 0.8, d: 0.44, c: "ember", s: 1.6 }, { k: "chips", t: 0.8, d: 0.7, c: "ember", n: 14 }]),
};

export const LIMP = { head: 0.05, foreL: 0.05, foreR: 0.05, itemL: 0.08, itemR: 0.07, back: 0.1, wingL: 0.08, wingR: 0.08, head2: 0.08, tail: 0.1, headL: 0.06, headR: 0.09 };
/** 倒れ方1つ。thud＝床に着く瞬間（ほこりが立つ）。loose＝外れて落ちる部品 */
export function down(thud: number, keys: FoeKey[], loose: Record<string, Loose> = {}, dust = 7, lag: Record<string, number> = LIMP): FoeMotion
{
    const last = keys[keys.length - 1] as FoeKey, { x = 0, r = 0 } = last.p.root ?? {}, side = Math.abs(r) > 30 && Math.abs(r) < 150 ? Math.sign(r) * 45 : 0;      // ほこりは、体が倒れた側に立てる
    return { len: last.t, stay: true, lie: true, lag, keys, loose, fx: [{ k: "dust", t: thud, d: 0.5, c: "dust", on: "self", x: x + side + (last.p.torso?.x ?? 0) * 0.7, n: dust }] };
}
/** ばらばらにくずれるときの、体の部品の落ち方 */
export const fallApart = (t: number, o: Record<string, Loose>): Record<string, Loose> => ({ torso: { t, x: 0, r: 8 }, armL: { t: t - 0.06, x: -26, r: -70 }, armR: { t: t - 0.03, x: 26, r: 80 }, foreL: { t: t + 0.02, x: -18, r: -40 }, foreR: { t: t + 0.03, x: 16, r: 50 }, thighL: { t: t + 0.05, x: -18, r: -60 }, thighR: { t: t + 0.06, x: 18, r: 60 }, shinL: { t: t + 0.04, x: -22, r: -80 }, shinR: { t: t + 0.05, x: 24, r: 80 }, ...o });

/** 敵の id → 倒れ方 */
export const DOWNS: Record<string, FoeMotion> = {
    // ---------- 1階 ----------
    /** 石ネズミ：はね上がって、あおむけにひっくり返る */
    s6: down(0.6, [
        at(0.1, "out", { torso: { x: 8, y: -2, r: 6 }, head: { r: 20 }, back: { r: -20 } }), at(0.34, "out", { root: { x: 20, y: -70, r: 90 }, head: { r: 24 }, back: { r: -30 }, handL: step(-8, -8), handR: step(6, -8), footL: step(-6, -6), footR: step(8, -6) }),
        at(0.6, "in", { root: { x: 34, y: 0, r: 180 }, head: { r: 14 }, handL: step(6, -14), handR: step(12, -10), footL: step(-10, -12), footR: step(-4, -8) }), at(0.7, "out", { root: { x: 34, y: 0, r: 184 }, head: { r: 24 }, handL: step(10, -4), handR: step(14, -2), footL: step(-14, -2), footR: step(-6, 0) }),
        at(0.9, "both", { root: { x: 34, y: 0, r: 182 }, head: { r: 30 }, back: { r: 10 }, handL: step(12, -18), handR: step(18, -16), footL: step(-16, -18), footR: step(-10, -14) }) ], {}, 5),
    /** こけ茸：体がしぼんで、かさが上からかぶさる */
    s7: down(0.72, [
        at(0.12, "out", { root: { h: 1.12 }, head: { y: -8, r: 8 } }), at(0.3, "both", { root: { h: 0.86 }, head: { r: -6 }, armL: { r: 30 }, armR: { r: -30 } }), at(0.46, "both", { root: { h: 0.92, r: 3 }, head: { r: 6 }, armL: { r: -20 }, armR: { r: 24 } }),
        at(0.8, "in", { root: { h: 0.34, r: 4 }, armL: { r: -40 }, armR: { r: 44 } }), at(0.95, "out", { root: { h: 0.3, r: 4 }, armL: { r: -44 }, armR: { r: 48 } }) ], { head: { t: 0.5, x: -8, r: -13, up: 20 } }, 6),
    /** 小鬼：骨を放り投げて、きりもみ気味にあおむけ */
    s1: down(0.62, [
        at(0.1, "out", { torso: { x: 10, r: 16 }, head: { r: 20 }, armL: { r: 50 }, foreL: { r: 20 }, armR: { r: -30 } }), at(0.32, "out", { root: { x: 22, y: -22, r: 34 }, torso: { r: 10 }, head: { r: 18 }, armL: { to: 230 }, foreL: { to: 250 }, footL: step(-14, -16), footR: step(-4, -4) }),
        at(0.6, "in", { root: { x: 34, y: 6, r: 88 }, torso: { r: 4 }, head: { r: -8 }, armL: { r: 60 }, armR: { r: -40 }, footL: step(-10, -22), footR: step(0, -8) }), at(0.72, "out", { root: { x: 34, y: 2, r: 84 }, head: { r: 6 }, armL: { r: 40 }, armR: { r: -30 }, footL: step(-10, -28), footR: step(0, -14) }),
        at(0.92, "in", { root: { x: 34, y: 6, r: 90 }, head: { r: 10 }, armL: { r: 24 }, armR: { r: -44 }, footL: step(0, 0), footR: step(0, 0) }) ], { itemR: { t: 0.12, x: 60, r: 420, up: 260 } }),
    /** ともしび盗り：逃げようとしてつまずき、灯りが転がる */
    s8: down(0.66, [
        at(0.1, "out", { torso: { x: 9, r: 12 }, head: { r: 14 }, armL: { r: 20 } }), at(0.28, "both", { root: { x: -14 }, torso: { x: -8, y: 4, r: -12 }, head: { r: 6 }, armL: { r: 40 }, armR: { r: 20 }, footL: step(-14, -10), footR: step(6) }),
        at(0.62, "in", { root: { x: -26, y: 4, r: -84 }, torso: { r: -8 }, head: { r: 16 }, armL: { to: 170 }, foreL: { to: 180 }, armR: { r: 40 }, back: { r: -16 }, footL: step(-10, -6), footR: step(6, -14) }),
        at(0.78, "out", { root: { x: -28, y: 4, r: -88 }, torso: { r: -4 }, head: { r: 22 }, armL: { to: 172 }, foreL: { to: 184 }, armR: { r: 30 }, back: { r: 6 }, footL: step(0, 0), footR: step(4, -4) }), at(0.96, "both", { root: { x: -28, y: 4, r: -89 }, head: { r: 20 }, armL: { to: 176 }, foreL: { to: 186 }, armR: { r: 24 } }) ],
        { itemL: { t: 0.24, x: -46, r: -260, up: 110 }, itemR: { t: 0.3, x: 30, r: 152, up: 140 } }),
    /** 殴り鬼：目を回してふらつき、まっすぐ後ろへ */
    s2: down(0.98, [
        at(0.1, "out", { torso: { x: 10, r: 14 }, head: { r: 22 }, armL: { r: 24 }, armR: { r: -14 } }), at(0.3, "both", { torso: { x: -6, y: 4, r: -8 }, head: { r: -16 }, armL: { r: -18 }, foreL: { r: -20 }, armR: { r: 14 }, foreR: { r: -40 }, footL: step(-8, -5) }),
        at(0.5, "both", { torso: { x: 7, y: 4, r: 8 }, head: { r: 18 }, armL: { r: -24 }, foreL: { r: -34 }, armR: { r: 8 }, foreR: { r: -60 }, footR: step(8, -4) }), at(0.66, "both", { torso: { x: 3, y: 2, r: 4 }, head: { r: -4 }, armL: { r: -28 }, foreL: { r: -40 }, armR: { r: 6 }, foreR: { r: -70 } }),
        at(0.96, "in", { root: { x: 14, y: 4, r: 90 }, head: { r: 6 }, armL: { r: -10 }, foreL: { r: -20 }, armR: { r: 0 }, foreR: { r: -50 } }), at(1.05, "out", { root: { x: 14, y: 0, r: 87 }, head: { r: -4 }, armL: { r: 4 }, armR: { r: -8 }, foreR: { r: -40 } }), at(1.16, "in", { root: { x: 14, y: 4, r: 90 }, head: { r: 8 }, armL: { r: 10 }, armR: { r: -14 }, foreR: { r: -36 } }) ], {}, 9),
    /** 突進鬼：勢いのまま、腹ばいで前へすべる */
    s4: down(0.5, [
        at(0.09, "out", { torso: { x: 9, r: 12 }, head: { r: 20 } }), at(0.28, "out", { root: { x: -20, y: -10, r: -16 }, torso: { r: -14 }, head: { r: 6 }, armL: { r: 30 }, armR: { r: -36 }, footL: step(8, -6), footR: step(14, -8) }),
        at(0.5, "in", { root: { x: -44, y: 6, r: -64 }, torso: { r: -14 }, head: { r: 24 }, armL: { r: 46 }, armR: { to: 110 }, foreR: { to: 120 }, footL: step(6, -10), footR: step(10, -18) }), at(0.8, "out", { root: { x: -74, y: 6, r: -80 }, torso: { r: -4 }, head: { r: 50 }, armL: { r: 60 }, armR: { to: 100 }, foreR: { to: 115 }, footL: step(2, -2), footR: step(4, -10) }),
        at(1.0, "in", { root: { x: -76, y: 6, r: -84 }, torso: { r: -2 }, head: { r: 44 }, armL: { r: 56 }, armR: { to: 96 }, foreR: { to: 110 }, footL: step(0, 0), footR: step(4, 0) }) ], {}, 10),
    /** 石鬼：ひびが入って、石のかたまりにくずれる */
    s3: down(0.62, [
        at(0.08, "out", { torso: { x: 6, r: 8 }, head: { r: 10 } }), at(0.16, "both", { torso: { x: 2, y: 2, r: -3 }, head: { r: -4 } }), at(0.24, "both", { torso: { x: 5, y: 3, r: 4 }, head: { r: 4 } }), at(0.32, "both", { torso: { x: 1, y: 5, r: -4 }, head: { r: -6 } }), at(1.0, "in", { torso: { x: 0, y: 10 } }) ],
        fallApart(0.38, { itemR: { t: 0.14, x: 34, r: 54 }, armL: { t: 0.22, x: -30, r: -60 }, foreL: { t: 0.24, x: -40, r: -30 }, head: { t: 0.5, x: -24, r: -110, up: 40 } }), 12),
    /** 荒れ鬼：天に向かってほえ、ひざをついて前へくずれる */
    s5: down(1.0, [
        at(0.12, "out", { torso: { x: 8, r: 14 }, head: { r: 20 }, armL: { r: 40 }, armR: { r: -24 } }), at(0.34, "both", { torso: { x: 6, y: -3, r: 16 }, head: { r: 26, s: 1.05 }, armL: { r: 54 }, foreL: { r: 16 }, armR: { r: -32 }, foreR: { r: 14 } }),
        at(0.56, "in", { torso: { x: 2, y: 30, r: 4 }, head: { r: 12 }, armL: { r: 10 }, armR: { r: -8 }, footL: step(4), footR: step(6) }), at(0.7, "both", { torso: { x: 0, y: 31, r: -4 }, head: { r: -6 }, armL: { r: -4 }, armR: { r: 4 }, footL: step(4), footR: step(6) }),
        at(0.98, "in", { root: { x: -14, y: 4, r: -62 }, torso: { y: 26, r: -20 }, head: { r: 14 }, armL: { r: 30 }, armR: { to: 104 }, foreR: { to: 122 }, footL: step(4), footR: step(6) }), at(1.14, "out", { root: { x: -14, y: 4, r: -62 }, torso: { y: 24, r: -24 }, head: { r: 20 }, armL: { r: 40 }, armR: { to: 100 }, foreR: { to: 118 }, footL: step(6), footR: step(10) }) ],
        { itemL: { t: 0.5, x: -18, r: -40, up: 30 }, itemR: { t: 0.54, x: 40, r: 258, up: 60 } }, 9),
    /** かぶと鬼：槍を落とし、盾をかかえてしりもちをつく */
    s9: down(0.52, [
        at(0.1, "out", { torso: { x: 10, r: 14 }, head: { r: 14 }, armL: { r: 24 }, armR: { r: -16 } }), at(0.26, "both", { torso: { x: 14, y: 8, r: 8 }, head: { r: 4 }, armL: { r: 10 }, footL: step(-10, -8) }),
        at(0.5, "in", { torso: { x: 26, y: 42, r: 14 }, head: { r: -8 }, armL: { r: 8 }, armR: { r: 14 }, footL: step(-14, -4), footR: step(2) }), at(0.6, "out", { torso: { x: 26, y: 39, r: 10 }, head: { r: 6 }, armL: { r: 4 }, armR: { r: 8 }, footL: step(-14, -8), footR: step(2) }),
        at(0.72, "in", { torso: { x: 26, y: 43, r: 12 }, head: { r: -14 }, armL: { r: -8 }, armR: { r: 16 }, footL: step(-14), footR: step(2) }), at(1.0, "both", { torso: { x: 26, y: 43, r: 8 }, head: { r: -30 }, armL: { r: -14 }, armR: { r: 22 }, footL: step(-14), footR: step(2) }) ], { itemR: { t: 0.22, x: 46, r: 80 } }, 8),
    /** さまよう鎧：中身が消えて、よろいだけがその場にくずれる。かぶとは最後に転がる */
    s10: down(0.6, [
        at(0.16, "out", { torso: { x: 3, r: 5 }, head: { r: 10 } }), at(0.34, "both", { torso: { y: 3, r: -3 }, head: { r: -10 }, armL: { r: -10 }, armR: { r: 8 } }), at(1.1, "both", { torso: { y: 3, r: -3 } }) ],
        fallApart(0.36, { torso: { t: 0.38, x: 0, r: -6 }, armL: { t: 0.34, x: -20, r: -30 }, armR: { t: 0.35, x: 18, r: 40 }, back: { t: 0.42, x: 14, r: 70 }, itemR: { t: 0.3, x: 40, r: 96 }, head: { t: 0.44, x: -50, r: -300, up: 120 } }), 10),

    // ---------- 2階 ----------
    /** 骸骨の剣士：糸が切れたように、骨がばらばらに散る */
    t1: down(0.5, [
        at(0.07, "out", { torso: { x: 8, r: 10 }, head: { r: 16 } }), at(0.14, "both", { torso: { x: 2, r: -6 }, head: { r: -10 }, armL: { r: 10 }, armR: { r: -10 } }), at(0.21, "both", { torso: { x: 6, r: 6 }, head: { r: 10 }, armL: { r: -10 }, armR: { r: 10 } }), at(1.0, "both", { torso: { x: 3 } }) ],
        fallApart(0.24, { torso: { t: 0.24, x: 4, r: 70 }, armL: { t: 0.22, x: -40, r: -160, up: 60 }, foreL: { t: 0.24, x: -60, r: -120, up: 40 }, itemL: { t: 0.2, x: -50, r: -200, up: 80 }, armR: { t: 0.22, x: 34, r: 160, up: 70 }, foreR: { t: 0.24, x: 50, r: 140, up: 60 }, itemR: { t: 0.18, x: 74, r: 250, up: 160 }, head: { t: 0.26, x: -20, r: -200, up: 190 } }), 8),
    /** むくろ犬：足が開いてへたりこみ、頭骨だけが前へ転がる */
    t2: down(0.5, [
        at(0.1, "out", { torso: { x: 10, y: -2, r: 7 }, head: { r: 20 }, back: { r: -16 } }), at(0.28, "both", { torso: { x: 4, y: 4, r: -4 }, head: { r: -12 }, handL: step(-8), handR: step(6) }),
        at(0.5, "in", { torso: { x: 4, y: 27, r: -6 }, back: { r: 26 }, handL: step(-22), handR: step(10), footL: step(-12), footR: step(16) }), at(0.95, "out", { torso: { x: 4, y: 28, r: -7 }, back: { r: 34 }, handL: step(-24), handR: step(12), footL: step(-14), footR: step(18) }) ], { head: { t: 0.3, x: -44, r: -340, up: 90 } }, 7),
    /** 骨の射手：弓を取り落とし、くるりとよろけて、うつぶせ */
    t3: down(0.86, [
        at(0.1, "out", { torso: { x: 9, r: 12 }, head: { r: 16 }, armR: { r: -20 }, foreR: { r: 40 } }), at(0.32, "both", { torso: { x: 8, y: 8, r: 8 }, head: { r: -10 }, armL: { r: 40 }, armR: { r: 40 }, foreR: { r: 60 }, footL: step(-8, -5) }), at(0.52, "in", { torso: { x: 2, y: 34, r: -6 }, head: { r: -20 }, armL: { r: -40 }, armR: { r: 60 }, foreR: { r: 30 }, footR: step(12) }),
        at(0.84, "in", { root: { x: -10, y: 4, r: -60 }, torso: { y: 26, r: -20 }, head: { r: 6 }, armL: { r: 30 }, armR: { r: 50 }, back: { r: -12 }, footR: step(12) }), at(1.0, "out", { root: { x: -10, y: 4, r: -62 }, torso: { y: 24, r: -24 }, head: { r: 16 }, armL: { r: 40 }, armR: { r: 44 }, back: { r: 4 }, footR: step(14) }) ], { itemL: { t: 0.16, x: -40, r: -100, up: 80 } }),
    /** 骨ぐも：ひっくり返り、足をちぢめて動かなくなる */
    t4: down(0.56, [
        at(0.1, "out", { torso: { x: 8, y: -8, r: 8 }, head: { r: 12 } }), at(0.32, "out", { root: { x: 10, y: -84, r: 100 }, handL: step(-10, -20), handR: step(10, -20), footL: step(-10, -20), footR: step(14, -20), legL3: { r: 16 }, legR3: { r: -16 } }),
        at(0.56, "in", { root: { x: 20, y: 0, r: 180 }, handL: step(-10, -6), handR: step(6, -8), footL: step(-6, -6), footR: step(10, -6) }), at(0.66, "out", { root: { x: 20, y: 0, r: 184 }, handL: step(-16, 0), handR: step(4, -2), footL: step(-4, -2), footR: step(16, 0) }),
        at(1.02, "both", { root: { x: 20, y: 0, r: 180 }, head: { r: 20 }, legL3: { r: 26 }, legR3: { r: -26 }, handL: step(20, -20), handR: step(12, -26), footL: step(-10, -26), footR: step(-22, -20) }) ], {}, 9),
    /** 骨の祈り手：中身がすっと消えて、ローブが床にたまる */
    t5: down(0.8, [
        at(0.12, "out", { root: { x: 6, r: 5 }, head: { r: 14 }, armL: { r: 24 } }), at(0.34, "both", { root: { r: -2 }, torso: { r: -2 }, head: { r: 10 }, armL: { to: 214 }, foreL: { to: 262 }, itemL: { s: 1.5 } }), at(0.48, "both", { root: { r: -2 }, head: { r: 12 }, armL: { to: 214 }, foreL: { to: 264 }, itemL: { s: 0.05 } }),
        at(0.86, "in", { root: { h: 0.24, s: 1.08, r: 0 }, armL: { r: -40 }, foreL: { r: -60 }, itemL: { s: 0.05 } }), at(1.05, "out", { root: { h: 0.2, s: 1.12 }, armL: { r: -46 }, foreL: { r: -70 }, itemL: { s: 0.05 } }) ], { itemR: { t: 0.5, x: 30, r: 86 }, head: { t: 0.56, x: -20, r: -30 } }, 6),
    /** 苔まとい：ゆっくり座りこみ、苔のかたまりにもどる */
    t6: down(0.6, [
        at(0.12, "out", { torso: { x: 8, r: 10 }, head: { r: 12 }, armL: { r: 16 } }), at(0.34, "both", { torso: { x: 4, y: 8, r: -4 }, head: { r: -8 }, armL: { r: 8 }, armR: { r: 8 } }), at(0.6, "in", { torso: { x: 8, y: 34, r: -4 }, head: { r: -12 }, armL: { r: -8 }, armR: { r: 14 }, footL: step(-10), footR: step(8) }),
        at(0.76, "out", { torso: { x: 8, y: 32, r: -6 }, head: { r: -14 }, armL: { r: -10 }, armR: { r: 16 }, footL: step(-10), footR: step(8) }), at(1.1, "both", { root: { h: 0.72, s: 1.05 }, torso: { x: 6, y: 36, r: -16 }, head: { r: -26 }, armL: { r: -14 }, armR: { r: 26 }, footL: step(-10), footR: step(8) }) ], { itemR: { t: 0.32, x: 36, r: -42 } }, 9),
    /** 骸骨騎士：盾を立てて片ひざをつき、そのまま頭が落ちる */
    t7: down(0.46, [
        at(0.1, "out", { torso: { x: 9, r: 12 }, head: { r: 12 }, armL: { r: 16 } }), at(0.44, "in", { torso: { x: -6, y: 27, r: -10 }, head: { r: -8 }, armL: { r: -8 }, foreL: { r: 8 }, armR: { r: 20 }, footL: step(-8), footR: step(10) }), at(0.6, "both", { torso: { x: -6, y: 28, r: -12 }, head: { r: -14 }, armL: { r: -8 }, foreL: { r: 8 }, armR: { r: 24 }, footL: step(-8), footR: step(10) }),
        at(0.74, "both", { torso: { x: -6, y: 27, r: -9 }, armL: { r: -8 }, foreL: { r: 8 }, armR: { r: 22 }, footL: step(-8), footR: step(10) }), at(1.15, "both", { torso: { x: -7, y: 31, r: -20 }, armL: { r: -10 }, foreL: { r: 14 }, armR: { r: 32 }, back: { r: 12 }, footL: step(-8), footR: step(10) }) ], { itemR: { t: 0.24, x: 40, r: 66, up: 30 }, head: { t: 0.66, x: -34, r: -230, up: 30 } }, 7),
    /** 石の門番：光が消えて固まり、板のように前へ倒れる */
    t8: down(0.86, [
        at(0.1, "out", { torso: { x: 5, r: 6 }, head: { r: 6 } }), at(0.3, "both", {}), at(0.44, "both", { root: { r: 3 } }), at(0.84, "in", { root: { x: -8, y: 4, r: -86 }, armL: { r: -8 }, armR: { r: 6 } }), at(0.93, "out", { root: { x: -8, y: -2, r: -80 }, armL: { r: -4 }, armR: { r: 0 } }), at(1.02, "in", { root: { x: -8, y: 4, r: -86 }, armL: { r: -8 }, armR: { r: 6 } }), at(1.15, "out", { root: { x: -8, y: 4, r: -86 }, armL: { r: -8 }, armR: { r: 8 } }) ], {}, 14, {}),
    /** 双頭の鬼：2つの頭がごつんとぶつかり、しりもちからあおむけ */
    t9: down(0.94, [
        at(0.1, "out", { torso: { x: 8, r: 9 }, head: { r: 16 }, head2: { r: -14 }, armL: { r: 24 } }), at(0.24, "in", { torso: { x: 4, y: 2, r: 2 }, head: { r: -20 }, head2: { r: 20 }, armL: { r: 30 }, armR: { r: -8 } }), at(0.38, "out", { torso: { x: 5, y: 4, r: 4 }, head: { r: 12 }, head2: { r: -12 }, armL: { r: 16 }, armR: { r: -6 } }),
        at(0.6, "in", { torso: { x: 20, y: 34, r: 10 }, head: { r: -6 }, head2: { r: 6 }, armL: { r: 10 }, armR: { r: 8 }, footL: step(-16, -3), footR: step(2) }), at(0.92, "in", { root: { x: 14, y: 4, r: 52 }, torso: { x: 14, y: 30, r: 26 }, head: { r: 8 }, head2: { r: 14 }, armL: { r: 40 }, armR: { r: -20 }, footL: step(-16, -10), footR: step(0, -6) }), at(1.12, "out", { root: { x: 14, y: 4, r: 54 }, torso: { x: 14, y: 30, r: 30 }, head: { r: 16 }, head2: { r: 20 }, armL: { r: 30 }, armR: { r: -30 }, footL: step(-14), footR: step(0) }) ], { itemR: { t: 0.42, x: 44, r: 100 } }, 12),
    /** あばらの巨人：手をついてこらえるが、力つきて前へどっと倒れる */
    t10: down(1.02, [
        at(0.12, "out", { torso: { x: 9, r: 12 }, head: { r: 14 }, armL: { r: 16 } }), at(0.38, "in", { torso: { x: 0, y: 28, r: -14 }, head: { r: -10 }, armL: { r: 10 }, armR: { r: 16 }, footL: step(-6), footR: step(8) }), at(0.5, "both", { torso: { x: 0, y: 25, r: -9 }, head: { r: 8 }, armL: { r: 6 }, armR: { r: 10 }, footL: step(-6), footR: step(8) }),
        at(0.7, "both", { torso: { x: -2, y: 29, r: -16 }, head: { r: -12 }, armL: { r: 12 }, armR: { r: 18 }, footL: step(-6), footR: step(8) }), at(1.0, "in", { root: { x: -10, y: 4, r: -50 }, torso: { y: 24, r: -28 }, head: { r: 6 }, armL: { r: 50 }, armR: { to: 104 }, foreR: { to: 124 }, footL: step(-4), footR: step(10) }), at(1.16, "out", { root: { x: -10, y: 4, r: -52 }, torso: { y: 22, r: -31 }, head: { r: 16 }, armL: { r: 58 }, armR: { to: 100 }, foreR: { to: 120 }, footL: step(-4), footR: step(12) }) ], { itemR: { t: 0.32, x: 36, r: 68, up: 50 } }, 14),

    // ---------- 3階 ----------
    /** 目玉の番人：ふくらんで、しゅうっとしぼむ */
    u2: down(0.76, [
        at(0.1, "out", { torso: { x: 9, y: -8 }, head: { r: 16 }, armL: { r: -16 }, armR: { r: 12 } }), at(0.36, "both", { torso: { x: 4, y: -10 }, head: { r: -4, s: 1.2 }, armL: { r: 30 }, armR: { r: -30 }, thighL: { r: 20 }, thighR: { r: -20 }, thighM: { r: 8 } }), at(0.44, "both", { torso: { x: 6, y: -9 }, head: { r: 4, s: 1.24 }, armL: { r: 34 }, armR: { r: -34 }, thighL: { r: 24 }, thighR: { r: -24 } }),
        at(0.78, "in", { root: { h: 0.4, s: 1.06 }, torso: { x: 4, y: 40 }, head: { r: -10, s: 0.92 }, armL: { r: 38 }, armR: { r: -40 }, thighL: { r: 18 }, thighR: { r: -22 }, thighM: { r: -12 } }), at(1.05, "out", { root: { h: 0.3, s: 1.1 }, torso: { x: 4, y: 40 }, head: { r: -14, s: 0.9 }, armL: { r: 42 }, armR: { r: -44 }, thighL: { r: 20 }, thighR: { r: -24 }, thighM: { r: -14 } }) ], {}, 6),
    /** 裂け口：前へ倒れ、のばした手が最後に落ちる */
    u1: down(0.62, [
        at(0.12, "out", { torso: { x: 10, r: 15 }, head: { r: 16, s: 1.1 }, armL: { r: 40 }, armR: { r: -14 } }), at(0.32, "both", { torso: { x: 0, y: 12, r: -10 }, head: { r: -6 }, armL: { r: 30 }, armR: { r: 14 } }), at(0.6, "in", { root: { x: -14, y: 4, r: -44 }, torso: { y: 24, r: -26 }, head: { r: 6 }, armL: { to: 196 }, foreL: { to: 206 }, armR: { r: 30 }, footL: step(-4), footR: step(8) }),
        at(0.86, "both", { root: { x: -16, y: 4, r: -46 }, torso: { y: 24, r: -28 }, head: { r: 14 }, armL: { to: 206 }, foreL: { to: 222 }, armR: { r: 36 }, footL: step(-4), footR: step(8) }), at(1.0, "in", { root: { x: -16, y: 4, r: -47 }, torso: { y: 24, r: -30 }, head: { r: 4 }, armL: { to: 176 }, foreL: { to: 178 }, armR: { r: 38 }, footL: step(-4), footR: step(8) }), at(1.14, "out", { root: { x: -16, y: 4, r: -47 }, torso: { y: 24, r: -30 }, head: { r: 0 }, armL: { to: 172 }, foreL: { to: 176 }, armR: { r: 38 }, footL: step(-4), footR: step(8) }) ], {}, 9),
    /** 処刑人：おのの重さに引かれて、後ろへ倒れる */
    u3: down(0.84, [
        at(0.12, "out", { torso: { x: 9, r: 13 }, head: { r: 12 }, armL: { r: 24 } }), at(0.4, "both", { torso: { x: 6, y: 6, r: 8 }, head: { r: -12 }, armR: { r: -20 }, itemR: { to: 340 }, armL: { r: 14 }, footL: step(-6, -4) }), at(0.54, "both", { root: { x: 4, r: 8 }, torso: { x: 10, y: 5, r: 14 }, head: { r: 4 }, armR: { r: -26 }, itemR: { to: 346 }, armL: { r: 40 }, footL: step(-8, -10) }),
        at(0.84, "in", { root: { x: 16, y: 4, r: 82 }, torso: { r: 8 }, head: { r: 0 }, armR: { r: -52 }, itemR: { to: 278 }, armL: { r: 70 }, foreL: { r: 20 }, footL: step(-6, -16), footR: step(0, -6) }), at(0.94, "out", { root: { x: 16, y: 0, r: 78 }, torso: { r: 6 }, head: { r: -8 }, armR: { r: -50 }, itemR: { to: 280 }, armL: { r: 50 }, foreL: { r: 10 }, footL: step(-6, -18), footR: step(0, -8) }), at(1.14, "in", { root: { x: 16, y: 4, r: 86 }, torso: { r: 4 }, head: { r: 8 }, armR: { r: -52 }, itemR: { to: 268 }, armL: { r: 26 }, footL: step(0), footR: step(0) }) ], {}, 13),
    /** 翼の悪鬼：飛んで逃げようとして、力つきて落ちる */
    u4: down(0.8, [
        at(0.1, "out", { torso: { x: 9, r: 12 }, head: { r: 14 }, wingL: { r: 20 }, wingR: { r: -20 } }), at(0.26, "out", { root: { x: 12, y: -34, r: 6 }, torso: { r: 4 }, head: { r: 10 }, wingL: { r: -30 }, wingR: { r: 30 }, footL: step(6, 8), footR: step(8, 12) }), at(0.4, "both", { root: { x: 18, y: -46, r: 12 }, torso: { r: 6 }, head: { r: 16 }, wingL: { r: 26 }, wingR: { r: -26 }, armL: { r: 40 }, footL: step(6, 8), footR: step(8, 12) }),
        at(0.52, "both", { root: { x: 20, y: -40, r: -4 }, head: { r: -6 }, wingL: { r: -10 }, wingR: { r: 14 }, armL: { r: 30 }, footL: step(8, 6), footR: step(10, 12) }), at(0.8, "in", { root: { x: 4, y: 4, r: -62 }, torso: { r: -12 }, head: { r: 10 }, wingL: { r: -40 }, wingR: { r: 44 }, armL: { r: 40 }, armR: { r: 20 }, footL: step(4, -6), footR: step(8, -12) }), at(1.08, "out", { root: { x: 4, y: 4, r: -72 }, torso: { r: -10 }, head: { r: 16 }, wingL: { r: -54 }, wingR: { r: 58 }, armL: { r: 46 }, armR: { r: 30 }, footL: step(0), footR: step(4) }) ], {}, 9),
    /** 百の手：手が1本ずつ力をなくして、横へかたむきながらつぶれる */
    u5: { ...down(0.94, [
        at(0.12, "out", { torso: { x: 9, r: 9 }, head: { r: 10, s: 1.06 }, armL: { r: 24 }, armL2: { r: 16 }, armR2: { r: 16 }, armR3: { r: 14 } }), at(0.28, "both", { torso: { x: 4, y: 2, r: 2 }, head: { r: -4 }, armL: { r: -20 }, foreL: { r: -30 }, armL2: { r: 10 }, armR2: { r: 10 }, armR3: { r: 10 } }), at(0.42, "both", { torso: { x: 2, y: 3, r: 0 }, head: { r: -8 }, armL: { r: -22 }, foreL: { r: -34 }, armL2: { r: -70 }, armR2: { r: 12 }, armR3: { r: 10 }, armR: { r: 10 } }),
        at(0.56, "both", { torso: { x: 0, y: 3, r: -3 }, head: { r: -10 }, armL: { r: -22 }, foreL: { r: -34 }, armL2: { r: -76 }, armR2: { r: 76 }, armR3: { r: 12 }, armR: { r: 12 } }), at(0.92, "in", { root: { x: -20, r: -18, h: 0.84 }, torso: { y: 0 }, head: { r: -12, s: 0.96 }, armL: { r: -4 }, foreL: { r: -10 }, armL2: { r: -84 }, armR2: { r: 84 }, armR3: { r: 64 }, armR: { r: 16 } }), at(1.18, "out", { root: { x: -22, r: -22, h: 0.76 }, torso: { y: 0 }, head: { r: -16, s: 0.92 }, armL: { r: 2 }, foreL: { r: -6 }, armL2: { r: -92 }, armR2: { r: 92 }, armR3: { r: 74 }, armR: { r: 24 } }) ], {}, 11, {}), lie: false },      // 丸い体は、もとから床に着いているので、持ち上げない
    /** 肉鎧の戦士：剣をつえにして立とうとするが、すべってくずれる */
    u6: down(0.92, [
        at(0.12, "out", { torso: { x: 9, r: 12 }, head: { r: 12 }, armL: { r: 14 } }), at(0.4, "in", { torso: { x: -2, y: 26, r: -8 }, head: { r: -12 }, armR: { r: 0 }, foreR: { to: 176 }, itemR: { to: 96 }, armL: { r: 6 }, footL: step(-8), footR: step(10) }), at(0.62, "both", { torso: { x: -2, y: 15, r: -2 }, head: { r: 6 }, armR: { r: -4 }, foreR: { to: 180 }, itemR: { to: 93 }, armL: { r: 4 }, footL: step(-8), footR: step(10) }), at(0.7, "both", { torso: { x: -3, y: 17, r: -4 }, head: { r: 0 }, armR: { r: -4 }, foreR: { to: 180 }, itemR: { to: 90 }, armL: { r: 4 }, footL: step(-8), footR: step(10) }),
        at(0.92, "in", { root: { x: -8, y: 4, r: -26 }, torso: { x: -4, y: 32, r: -26 }, head: { r: -16 }, armR: { to: 96 }, foreR: { to: 116 }, armL: { r: 40 }, footL: step(-8), footR: step(14) }), at(1.15, "out", { root: { x: -8, y: 4, r: -30 }, torso: { x: -4, y: 33, r: -34 }, head: { r: -24 }, armR: { to: 92 }, foreR: { to: 112 }, armL: { r: 48 }, footL: step(-8), footR: step(16) }) ], { itemR: { t: 0.72, x: 40, r: -92, up: 40 } }, 11),
    /** 鎖の獄卒：頭の檻の重さで、前へおじぎするように沈む */
    u7: down(0.78, [
        at(0.12, "out", { torso: { x: 8, r: 11 }, head: { r: 12 }, armL: { r: 14 } }), at(0.34, "both", { torso: { x: 2, y: 8, r: -8 }, head: { r: -18 }, armL: { r: 10 }, armR: { r: 14 } }), at(0.48, "both", { torso: { x: 3, y: 8, r: -4 }, head: { r: -8 }, armL: { r: 6 }, armR: { r: 10 } }),
        at(0.76, "in", { root: { y: 4, r: -14 }, torso: { x: -4, y: 28, r: -52 }, head: { r: -34 }, armL: { r: 46 }, armR: { to: 100 }, foreR: { to: 118 }, footL: step(-2), footR: step(8) }), at(0.86, "out", { root: { y: 4, r: -14 }, torso: { x: -4, y: 26, r: -48 }, head: { r: -28 }, armL: { r: 40 }, armR: { to: 96 }, foreR: { to: 114 }, footL: step(-2), footR: step(8) }), at(1.15, "both", { root: { y: 4, r: -16 }, torso: { x: -4, y: 31, r: -56 }, head: { r: -36 }, armL: { r: 50 }, armR: { to: 98 }, foreR: { to: 116 }, footL: step(-2), footR: step(8) }) ], { itemR: { t: 0.3, x: 40, r: 60 } }, 12),
    /** 三つ首の番犬：首が1つずつ力つき、最後に体がふせる */
    u8: down(0.86, [
        at(0.1, "out", { torso: { x: 10, y: -2, r: 7 }, head: { r: 18 }, headL: { r: 22 }, headR: { r: 16 }, tail: { r: -16 } }), at(0.32, "in", { torso: { x: 6, y: 5, r: 0 }, head: { r: 6 }, headL: { r: -30 }, headR: { r: 8 }, tail: { r: 6 } }), at(0.56, "in", { torso: { x: 6, y: 9, r: 0 }, head: { r: 12 }, headL: { r: -34 }, headR: { r: -32 }, tail: { r: -8 } }),
        at(0.86, "in", { torso: { x: 6, y: 30, r: -5 }, head: { r: -24 }, headL: { r: -18 }, headR: { r: -20 }, tail: { r: 26 }, handL: step(-16), handR: step(-8), footL: step(-6), footR: step(10) }), at(1.12, "out", { torso: { x: 6, y: 31, r: -6 }, head: { r: -28 }, headL: { r: -16 }, headR: { r: -18 }, tail: { r: 36 }, handL: step(-18), handR: step(-10), footL: step(-6), footR: step(12) }) ], {}, 11, { tail: 0.1 }),
    /** 心臓の騎士：剣を床につき立て、ひざまずいたまま動かなくなる */
    u9: down(0.5, [
        at(0.12, "out", { torso: { x: 9, r: 12 }, head: { r: 12 }, armL: { r: 20 } }), at(0.48, "in", { torso: { x: -2, y: 33, r: -5 }, head: { r: -6 }, armR: { to: 118 }, foreR: { to: 196 }, itemR: { to: 95 }, armL: { to: 128 }, foreL: { to: 176 }, footL: step(-10), footR: step(16) }), at(0.7, "both", { torso: { x: -2, y: 30, r: -2 }, head: { r: 8 }, armR: { to: 118 }, foreR: { to: 198 }, itemR: { to: 94 }, armL: { to: 126 }, foreL: { to: 176 }, footL: step(-10), footR: step(16) }),
        at(1.2, "both", { torso: { x: -4, y: 35, r: -13 }, head: { r: -28 }, armR: { to: 124 }, foreR: { to: 194 }, itemR: { to: 95 }, armL: { to: 134 }, foreL: { to: 170 }, back: { r: 10 }, footL: step(-10), footR: step(16) }) ], {}, 7),
    /** 深みの魔人：天をあおいでほえ、炎が消えて、翼をかぶるようにくずれる */
    u10: down(0.92, [
        at(0.12, "out", { torso: { x: 9, r: 12 }, head: { r: 14 }, armL: { r: 20 }, wingL: { r: 14 }, wingR: { r: -14 } }), at(0.4, "both", { torso: { x: 7, y: -4, r: 15 }, head: { r: 24, s: 1.06 }, armL: { to: 214 }, foreL: { to: 256 }, itemL: { s: 2 }, armR: { r: -30 }, wingL: { r: -30 }, wingR: { r: 30 } }), at(0.54, "both", { torso: { x: 8, y: -4, r: 16 }, head: { r: 26, s: 1.07 }, armL: { to: 216 }, foreL: { to: 260 }, itemL: { s: 0.05 }, armR: { r: -32 }, wingL: { r: -34 }, wingR: { r: 34 } }),
        at(0.9, "in", { root: { x: -6, y: 4, r: -14 }, torso: { x: -2, y: 33, r: -26 }, head: { r: -14 }, armL: { r: 24 }, foreL: { r: -30 }, itemL: { s: 0.05 }, armR: { r: 22 }, wingL: { r: 40 }, wingR: { r: -56 }, footL: step(-6), footR: step(12) }), at(1.22, "out", { root: { x: -6, y: 4, r: -18 }, torso: { x: -2, y: 35, r: -34 }, head: { r: -26 }, armL: { r: 32 }, foreL: { r: -34 }, itemL: { s: 0.05 }, armR: { r: 30 }, wingL: { r: 50 }, wingR: { r: -72 }, footL: step(-6), footR: step(14) }) ], { itemR: { t: 0.6, x: 44, r: 80, up: 60 } }, 14),
};
