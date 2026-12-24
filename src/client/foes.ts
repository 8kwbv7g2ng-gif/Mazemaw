// 敵の動きの表（2026-12-23 ユーザー決定：30体に共通の動き4つ＝待機・攻撃・ダメージ・倒れる）。動きの形と数値は仮。
// 待機・ダメージ・倒れるは体の形（BODIES）ごと、攻撃は武器の使い方（ATTACKS）ごとに共通。1体だけの専用の動きは、FOE_MOTIONS に書くと、そちらが優先になる。
// 手順と部品の名前は .claude/skills/character-motion/SKILL.md の「敵の動き」、点検は node tools/foe-check.mjs <id> <動きの名前>
import type { Ease } from "./ease";

/** 部品1つの動き。r＝軸を中心に回す角度（度。＋は時計回り）、x・y＝ずらす量（右・下が＋。体の大きさ size を掛けて使う）、s＝大きさ（1＝そのまま）。
 * to＝r の代わりに、向ける方向で書く（度。0＝右、90＝下、180＝左、270＝上。体の傾きは別に足される）。構えの違う敵でも、同じ向きになる */
export interface Move { r?: number; to?: number; x?: number; y?: number; s?: number }
/** 1つの姿勢。部品の名前 → 動き。書かない部品は、立ち姿のまま。root は体全体（軸は足もと）、footL・footR・handL・handR は床に着けた足の行き先（BODIES の feet） */
export type FoePose = Record<string, Move>;
export interface FoeKey { t: number; ease: Ease; p: FoePose }
/** 1つの動き。どれも立ち姿から始まる。loop＝くり返す、hit＝当たる瞬間（秒）、stay＝終わっても立ち姿へ戻らない（倒れたとき）、lag＝遅れてくる部品と、その秒数 */
export interface FoeMotion { len: number; keys: FoeKey[]; hit?: number; loop?: boolean; stay?: boolean; lag?: Record<string, number> }

/** 体の形。feet＝床に着けておく足（もも・すね・行き先の名前） */
interface Body { feet: [string, string, string][]; idle: FoeMotion; hurt: FoeMotion; down: FoeMotion }
/** 敵ごとの動き方。size＝動きの大きさ（腰の高さが 50 くらいの敵が 1）、slow＝待機の遅さ（重い敵ほど大きく） */
interface Style { body: BodyName; attack: AttackName; size: number; slow?: number }
type BodyName = "man" | "beast" | "spider" | "robe" | "eye";
type AttackName = "swing" | "scoop" | "cleave" | "ram" | "stab" | "spear" | "punch" | "hook" | "charge" | "hop" | "claw" | "grab" | "bite" | "pounce" | "shoot" | "cast" | "glare";

const LEGS: Body["feet"] = [["thighL", "shinL", "footL"], ["thighR", "shinR", "footR"]];
const PAWS: Body["feet"] = [["armL", "foreL", "handL"], ["armR", "foreR", "handR"]];
const LAG = { head: 0.05, foreL: 0.05, foreR: 0.04, itemL: 0.08, itemR: 0.06, back: 0.1, wingL: 0.08, wingR: 0.08, head2: 0.09 };

const BODIES: Record<BodyName, Body> = {
    /** 二本足 */
    man: {
        feet: LEGS,
        idle: { len: 3.2, loop: true, lag: { head: 0.22, armL: 0.12, armR: 0.18, foreL: 0.3, foreR: 0.32, itemL: 0.42, itemR: 0.42, back: 0.5, wingL: 0.3, wingR: 0.36, head2: 0.6 }, keys: [
            { t: 1.5, ease: "both", p: { torso: { x: -2, y: 4.5, r: -2.5 }, head: { r: 4 }, head2: { r: -5 }, armL: { r: 8 }, foreL: { r: 7 }, armR: { r: -6 }, foreR: { r: -5 }, itemL: { r: 4 }, itemR: { r: 5 }, back: { r: 5 }, wingL: { r: -7 }, wingR: { r: 7 } } },
            { t: 3.2, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: LAG, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 9, y: 2, r: 12 }, head: { r: 14 }, head2: { r: 14 }, armL: { r: 20 }, foreL: { r: 16 }, armR: { r: -14 }, foreR: { r: 12 }, itemR: { r: 6 }, back: { r: -8 }, wingL: { r: 10 }, wingR: { r: -10 } } },
            { t: 0.16, ease: "both", p: { torso: { x: 10, y: 3, r: 9 }, head: { r: 6 }, head2: { r: 6 }, armL: { r: 14 }, foreL: { r: 8 }, armR: { r: -8 }, foreR: { r: 8 } } },
            { t: 0.46, ease: "both", p: {} } ] },
        down: { len: 0.72, stay: true, lag: LAG, keys: [
            { t: 0.1, ease: "out", p: { torso: { x: 10, y: 0, r: 15 }, head: { r: 16 }, head2: { r: 16 }, armL: { r: 24 }, foreL: { r: 14 }, armR: { r: -16 }, foreR: { r: 14 } } },
            { t: 0.2, ease: "both", p: { torso: { x: 8, y: 6, r: 10 }, head: { r: 4 }, armL: { r: 10 }, armR: { r: -4 } } },
            { t: 0.5, ease: "in", p: { torso: { x: 2, y: 25, r: -24 }, head: { r: -20 }, head2: { r: -26 }, armL: { r: 34 }, foreL: { r: 8 }, armR: { r: 14 }, foreR: { r: 10 }, itemR: { r: 18 }, back: { r: 14 }, wingL: { r: -24 }, wingR: { r: 24 } } },
            { t: 0.72, ease: "out", p: { torso: { x: 2, y: 27, r: -28 }, head: { r: -26 }, head2: { r: -30 }, armL: { r: 38 }, foreL: { r: 10 }, armR: { r: 18 }, foreR: { r: 14 }, itemR: { r: 24 }, back: { r: 16 }, wingL: { r: -28 }, wingR: { r: 28 } } } ] },
    },
    /** 四つ足 */
    beast: {
        feet: [...LEGS, ...PAWS],
        idle: { len: 2.4, loop: true, lag: { head: 0.2, headL: 0.45, headR: 0.7, tail: 0.3, back: 0.3 }, keys: [
            { t: 1.1, ease: "both", p: { torso: { y: 3, r: 1 }, head: { r: -4 }, headL: { r: 5 }, headR: { r: -5 }, tail: { r: 12 }, back: { r: 3 } } },
            { t: 2.4, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { head: 0.03, headL: 0.06, headR: 0.05, tail: 0.1, back: 0.1 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 10, y: 3, r: 5 }, head: { r: 18 }, headL: { r: 20 }, headR: { r: 16 }, tail: { r: -20 }, back: { r: 6 } } },
            { t: 0.18, ease: "both", p: { torso: { x: 11, y: 4, r: 3 }, head: { r: 8 }, headL: { r: 8 }, headR: { r: 8 } } },
            { t: 0.46, ease: "both", p: {} } ] },
        down: { len: 0.75, stay: true, lag: { head: 0.05, headL: 0.1, headR: 0.08, tail: 0.1 }, keys: [
            { t: 0.1, ease: "out", p: { torso: { x: 10, y: -2, r: 7 }, head: { r: 20 }, headL: { r: 22 }, headR: { r: 18 }, tail: { r: -16 } } },
            { t: 0.55, ease: "in", p: { torso: { x: 8, y: 20, r: -5 }, head: { r: -20 }, headL: { r: -16 }, headR: { r: -20 }, tail: { r: 26 } } },
            { t: 0.75, ease: "out", p: { torso: { x: 8, y: 21, r: -6 }, head: { r: -24 }, headL: { r: -20 }, headR: { r: -24 }, tail: { r: 32 } } } ] },
    },
    /** くも */
    spider: {
        feet: [...LEGS, ...PAWS],
        idle: { len: 2.2, loop: true, lag: { head: 0.2, legL3: 0.3, legR3: 0.6 }, keys: [
            { t: 1, ease: "both", p: { torso: { y: 4, r: -1 }, head: { r: 4 }, legL3: { r: -3 }, legR3: { r: 2 } } },
            { t: 2.2, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { head: 0.04 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 10, y: -4, r: 5 }, head: { r: 12 }, legL3: { r: 8 }, legR3: { r: 6 } } },
            { t: 0.46, ease: "both", p: {} } ] },
        down: { len: 0.75, stay: true, lag: { head: 0.05 }, keys: [
            { t: 0.1, ease: "out", p: { torso: { x: 8, y: -6, r: 6 }, head: { r: 12 } } },
            { t: 0.55, ease: "in", p: { torso: { x: 4, y: 22, r: -3 }, head: { r: -12 }, legL3: { r: 12 }, legR3: { r: -8 }, footL: { x: 14 }, footR: { x: -12 }, handL: { x: 16 }, handR: { x: 16 } } },
            { t: 0.75, ease: "out", p: { torso: { x: 4, y: 23, r: -4 }, head: { r: -16 }, legL3: { r: 14 }, legR3: { r: -10 }, footL: { x: 18 }, footR: { x: -16 }, handL: { x: 20 }, handR: { x: 20 } } } ] },
    },
    /** 足の見えないローブ */
    robe: {
        feet: [],
        idle: { len: 3.6, loop: true, lag: { head: 0.3, armL: 0.2, foreL: 0.4, armR: 0.35, foreR: 0.45, itemL: 0.5, itemR: 0.5 }, keys: [
            { t: 1.7, ease: "both", p: { torso: { r: -1.4 }, head: { r: 4 }, armL: { r: 7, y: -1.5 }, foreL: { r: 6 }, armR: { r: -4 }, foreR: { r: 2 }, itemR: { r: 3 } } },
            { t: 3.6, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: LAG, keys: [
            { t: 0.07, ease: "out", p: { root: { x: 7, r: 5 }, torso: { r: 4 }, head: { r: 14 }, armL: { r: 22 }, foreL: { r: 12 }, armR: { r: -12 } } },
            { t: 0.18, ease: "both", p: { root: { x: 8, r: 4 }, torso: { r: 2 }, head: { r: 6 }, armL: { r: 12 }, armR: { r: -6 } } },
            { t: 0.46, ease: "both", p: {} } ] },
        down: { len: 0.8, stay: true, lag: LAG, keys: [
            { t: 0.12, ease: "out", p: { root: { x: 7, r: 7 }, head: { r: 16 }, armL: { r: 24 }, armR: { r: -12 } } },
            { t: 0.62, ease: "in", p: { root: { x: 4, r: -12, s: 0.86 }, torso: { r: -14 }, head: { r: -26 }, armL: { r: -26 }, foreL: { r: -30 }, armR: { r: 16 }, itemR: { r: 20 } } },
            { t: 0.8, ease: "out", p: { root: { x: 4, r: -14, s: 0.84 }, torso: { r: -18 }, head: { r: -32 }, armL: { r: -34 }, foreL: { r: -34 }, armR: { r: 20 }, itemR: { r: 28 } } } ] },
    },
    /** 浮いている目玉 */
    eye: {
        feet: [],
        idle: { len: 2.8, loop: true, lag: { head: 0.05, armL: 0.35, foreL: 0.5, armR: 0.45, thighL: 0.3, shinL: 0.5, thighR: 0.4, thighM: 0.6 }, keys: [
            { t: 1.3, ease: "both", p: { torso: { y: -5 }, head: { r: 4 }, armL: { r: 9 }, armR: { r: -9 }, thighL: { r: 7 }, thighR: { r: -8 }, thighM: { r: -10 } } },
            { t: 2.8, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { armL: 0.06, armR: 0.06, thighL: 0.08, thighR: 0.08, thighM: 0.1 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 11, y: -3 }, head: { r: 16, s: 0.94 }, armL: { r: -20 }, armR: { r: -14 }, thighL: { r: -16 }, thighR: { r: -12 } } },
            { t: 0.46, ease: "both", p: {} } ] },
        down: { len: 0.75, stay: true, lag: { armL: 0.05, armR: 0.05 }, keys: [
            { t: 0.1, ease: "out", p: { torso: { x: 9, y: -9 }, head: { r: 18 }, armL: { r: -16 }, armR: { r: 12 } } },
            { t: 0.5, ease: "in", p: { torso: { x: 6, y: 38 }, head: { r: -16 }, armL: { r: 34 }, armR: { r: -34 }, thighL: { r: 14 }, thighR: { r: -18 }, thighM: { r: -12 } } },
            { t: 0.75, ease: "out", p: { torso: { x: 5, y: 38 }, head: { r: -24, s: 0.97 }, armL: { r: 38 }, armR: { r: -38 }, thighL: { r: 16 }, thighR: { r: -20 }, thighM: { r: -14 } } } ] },
    },
};

const step = (x: number, y = 0): Move => ({ x, y });      // 足の行き先。y が−なら、持ち上げて運んでいる
const FAST = { foreR: 0.02, itemR: 0.03, foreL: 0.03, itemL: 0.05, head: 0.02, back: 0.09, wingL: 0.05, wingR: 0.07 };
/** 攻撃。0.3〜0.34秒で当たる：ため → 踏み込み → 当たって一瞬止まる → ゆっくり戻る */
const ATTACKS: Record<AttackName, FoeMotion> = {
    /** 右手の武器を、上から振り下ろす */
    swing: { len: 0.95, hit: 0.32, lag: { ...FAST, itemR: 0.02, head2: 0.05 }, keys: [
        { t: 0.14, ease: "out", p: { torso: { x: 7, y: 2, r: 8 }, head: { r: -6 }, head2: { r: -6 }, armR: { r: -14 }, foreR: { r: 6 }, itemR: { r: -10 }, armL: { r: 12 }, foreL: { r: 8 }, back: { r: -6 }, wingL: { r: 10 }, wingR: { r: -10 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -26, y: 7, r: -14 }, head: { r: 6 }, head2: { r: 6 }, armR: { to: 128 }, foreR: { to: 192 }, itemR: { to: 212 }, armL: { r: -12 }, foreL: { r: 6 }, back: { r: 16 }, wingL: { r: -14 }, wingR: { r: 14 }, footL: step(-24) } },
        { t: 0.37, ease: "out", p: { torso: { x: -27, y: 9, r: -17 }, head: { r: 8 }, head2: { r: 8 }, armR: { to: 138 }, foreR: { to: 184 }, itemR: { to: 184 }, armL: { r: -14 }, foreL: { r: 6 }, back: { r: 8 }, footL: step(-24) } },
        { t: 0.47, ease: "out", p: { torso: { x: -27, y: 9, r: -17 }, head: { r: 8 }, head2: { r: 8 }, armR: { to: 140 }, foreR: { to: 180 }, itemR: { to: 178 }, armL: { r: -14 }, foreL: { r: 6 }, footL: step(-24) } },
        { t: 0.72, ease: "both", p: { torso: { x: -9, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 12 }, foreR: { r: -34 }, itemR: { r: -18 }, armL: { r: -8 }, footL: step(-10, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 下げた棍棒を、下からすくい上げる */
    scoop: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 7, y: 3, r: 8 }, head: { r: -6 }, armR: { r: -20 }, foreR: { r: -12 }, itemR: { r: -14 }, armL: { r: 12 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -22, y: 7, r: -14 }, head: { r: 7 }, armR: { r: 44 }, foreR: { r: 34 }, itemR: { r: 34 }, armL: { r: 16 }, foreL: { r: 10 }, footL: step(-20) } },
        { t: 0.42, ease: "out", p: { torso: { x: -22, y: 7, r: -14 }, head: { r: 7 }, armR: { r: 44 }, foreR: { r: 34 }, itemR: { r: 34 }, armL: { r: 16 }, foreL: { r: 10 }, footL: step(-20) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 16 }, foreR: { r: 10 }, itemR: { r: 10 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 前へ下げた大剣を、振り上げてから叩きつける */
    cleave: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: 0, r: 10 }, head: { r: -8 }, armR: { r: 6 }, foreR: { r: 8 }, itemR: { r: 74 }, armL: { r: 16 }, back: { r: -6 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -22, y: 7, r: -14 }, head: { r: 7 }, armR: { r: 24 }, foreR: { r: -14 }, itemR: { r: 0 }, armL: { r: -16 }, foreL: { r: -12 }, back: { r: 14 }, footL: step(-20) } },
        { t: 0.42, ease: "out", p: { torso: { x: -22, y: 7, r: -14 }, head: { r: 7 }, armR: { r: 24 }, foreR: { r: -14 }, itemR: { r: 0 }, armL: { r: -16 }, foreL: { r: -12 }, back: { r: 14 }, footL: step(-20) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 8 }, foreR: { r: -4 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 両手で持った大おのごと、体で打ち込む */
    ram: { len: 0.95, hit: 0.32, lag: { back: 0.09 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 11, y: 3, r: 14 }, head: { r: -9 }, armR: { r: -5 }, itemR: { r: 5 }, footL: step(-12, -12) } },
        { t: 0.31, ease: "in", p: { torso: { x: -36, y: 11, r: -21 }, head: { r: 12 }, armR: { r: 6 }, itemR: { r: -13 }, armL: { r: -6 }, footL: step(-32), footR: step(-10, -3) } },
        { t: 0.42, ease: "out", p: { torso: { x: -37, y: 13, r: -24 }, head: { r: 14 }, armR: { r: 7 }, itemR: { r: -15 }, armL: { r: -7 }, footL: step(-32), footR: step(-10) } },
        { t: 0.7, ease: "both", p: { torso: { x: -13, y: 4, r: -7 }, head: { r: 4 }, itemR: { r: -4 }, footL: step(-13, -7), footR: step(-4) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 低く構えた短剣で突く */
    stab: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 7, y: 3, r: 8 }, head: { r: -6 }, armR: { r: -18 }, foreR: { r: 8 }, armL: { r: 10 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -26, y: 9, r: -13 }, head: { r: 8 }, armR: { to: 146 }, foreR: { to: 188 }, itemR: { to: 190 }, armL: { r: 14 }, foreL: { r: 8 }, back: { r: 10 }, footL: step(-24) } },
        { t: 0.42, ease: "out", p: { torso: { x: -26, y: 9, r: -13 }, head: { r: 8 }, armR: { to: 146 }, foreR: { to: 188 }, itemR: { to: 190 }, armL: { r: 14 }, foreL: { r: 8 }, back: { r: 10 }, footL: step(-24) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 20 }, foreR: { r: -14 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 立てた槍を前へ倒して突く */
    spear: { len: 0.95, hit: 0.32, lag: { ...FAST, foreR: 0, itemR: 0 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: 4, r: 6 }, head: { r: -4 }, armR: { r: -22 }, foreR: { r: 14 }, itemR: { r: -66 }, armL: { r: 8 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -24, y: 9, r: -10 }, head: { r: 6 }, armR: { to: 124 }, foreR: { to: 188 }, itemR: { to: 190 }, armL: { r: -10 }, footL: step(-22) } },
        { t: 0.42, ease: "out", p: { torso: { x: -24, y: 9, r: -10 }, head: { r: 6 }, armR: { to: 124 }, foreR: { to: 188 }, itemR: { to: 190 }, armL: { r: -10 }, footL: step(-22) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 14 }, foreR: { r: -12 }, itemR: { r: -34 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** こぶしを、まっすぐ打ち出す */
    punch: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 7, y: 3, r: 8 }, head: { r: -6 }, armR: { r: -20 }, foreR: { r: 10 }, armL: { r: 6 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -22, y: 6, r: -12 }, head: { r: 8 }, armR: { to: 165 }, foreR: { to: 188 }, armL: { r: -14 }, foreL: { r: 14 }, footL: step(-20) } },
        { t: 0.42, ease: "out", p: { torso: { x: -22, y: 6, r: -12 }, head: { r: 8 }, armR: { to: 165 }, foreR: { to: 188 }, armL: { r: -14 }, foreL: { r: 14 }, footL: step(-20) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 18 }, foreR: { r: -14 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 垂らした重い腕を、振り回してぶつける */
    hook: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 9, y: 4, r: 10 }, head: { r: -7 }, armR: { r: -26 }, foreR: { r: -16 }, armL: { r: 10 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -20, y: 6, r: -13 }, head: { r: 8 }, armR: { to: 142 }, foreR: { to: 186 }, armL: { r: -8 }, foreL: { r: 14 }, footL: step(-20) } },
        { t: 0.42, ease: "out", p: { torso: { x: -20, y: 6, r: -13 }, head: { r: 8 }, armR: { to: 142 }, foreR: { to: 186 }, armL: { r: -8 }, foreL: { r: 14 }, footL: step(-20) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armR: { r: 16 }, foreR: { r: 10 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 頭を下げて、体ごと突っ込む */
    charge: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 10, y: 8, r: 6 }, head: { r: -10 }, armL: { r: -16 }, armR: { r: -16 }, foreR: { r: 14 }, footL: step(-6, -6) } },
        { t: 0.31, ease: "in", p: { torso: { x: -34, y: 8, r: -15 }, head: { r: -12 }, armL: { r: -34 }, foreL: { r: -14 }, armR: { r: -26 }, foreR: { r: -10 }, footL: step(-36), footR: step(-10, -5) } },
        { t: 0.42, ease: "out", p: { torso: { x: -34, y: 8, r: -15 }, head: { r: -12 }, armL: { r: -34 }, foreL: { r: -14 }, armR: { r: -26 }, foreR: { r: -10 }, footL: step(-36), footR: step(-10, -5) } },
        { t: 0.7, ease: "both", p: { torso: { x: -14, y: 4, r: -5 }, head: { r: -4 }, armR: { r: -8 }, armL: { r: -8 }, footL: step(-16, -7), footR: step(-4) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 飛びはねて、頭からぶつかる */
    hop: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { root: { x: 6, y: 0 }, torso: { y: 6, r: 6 }, head: { r: 6 }, armL: { r: -18 }, armR: { r: 18 } } },
        { t: 0.31, ease: "in", p: { root: { x: -30, y: -9, r: -12 }, torso: { y: -2, r: -8 }, head: { r: -16 }, armL: { r: 34 }, armR: { r: -30 } } },
        { t: 0.42, ease: "out", p: { root: { x: -31, y: -6, r: -10 }, torso: { y: 0, r: -6 }, head: { r: -12 }, armL: { r: 30 }, armR: { r: -24 } } },
        { t: 0.7, ease: "both", p: { root: { x: -12, y: -7 }, head: { r: 4 } } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 両手の爪を、振りかぶって引きさく */
    claw: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: 0, r: 10 }, head: { r: -8 }, armL: { r: 46 }, foreL: { r: 20 }, armR: { r: -22 }, foreR: { r: -10 }, wingL: { r: 16 }, wingR: { r: -16 }, footL: step(-10, -9) } },
        { t: 0.31, ease: "in", p: { torso: { x: -24, y: 7, r: -15 }, head: { r: 6 }, armL: { r: 4 }, foreL: { r: -18 }, armR: { r: 40 }, foreR: { r: 26 }, wingL: { r: -18 }, wingR: { r: 18 }, footL: step(-20) } },
        { t: 0.42, ease: "out", p: { torso: { x: -24, y: 7, r: -15 }, head: { r: 6 }, armL: { r: 4 }, foreL: { r: -18 }, armR: { r: 40 }, foreR: { r: 26 }, wingL: { r: -18 }, wingR: { r: 18 }, footL: step(-20) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 3, r: -5 }, head: { r: 2 }, armL: { r: 4 }, armR: { r: 12 }, foreR: { r: 6 }, footL: step(-9, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** たくさんの手で、いっせいにつかみかかる */
    grab: { len: 0.95, hit: 0.32, lag: { foreL: 0.03, foreR: 0.03, armL2: 0.03, armR2: 0.05, armR3: 0.07 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: 3, r: 6 }, head: { r: 4 }, armL: { r: 30 }, foreL: { r: 14 }, armL2: { r: 18 }, armR2: { r: 16 }, armR3: { r: 16 }, armR: { r: -16 } } },
        { t: 0.31, ease: "in", p: { torso: { x: -22, y: 4, r: -9 }, head: { r: -8, s: 1.07 }, armL: { r: -10 }, foreL: { r: -14 }, armL2: { r: -30 }, armR2: { r: -40 }, armR3: { r: -34 }, armR: { r: 28 }, foreR: { r: 20 }, footL: step(-14) } },
        { t: 0.42, ease: "out", p: { torso: { x: -22, y: 4, r: -9 }, head: { r: -8, s: 1.07 }, armL: { r: -10 }, foreL: { r: -14 }, armL2: { r: -30 }, armR2: { r: -40 }, armR3: { r: -34 }, armR: { r: 28 }, foreR: { r: 20 }, footL: step(-14) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 2, r: -3 }, armL2: { r: -8 }, armR2: { r: -12 }, armR3: { r: -10 }, armR: { r: 8 }, footL: step(-6, -5) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 低くためて、飛びついてかむ */
    bite: { len: 0.95, hit: 0.32, lag: { headL: 0.05, headR: 0.03, tail: 0.08 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 13, y: 7, r: -4 }, head: { r: 14 }, headL: { r: 14 }, headR: { r: 12 }, tail: { r: 14 }, back: { r: -3 } } },
        { t: 0.31, ease: "in", p: { torso: { x: -40, y: -5, r: 5 }, head: { r: 4 }, headL: { r: 5 }, headR: { r: 3 }, tail: { r: -18 }, back: { r: 4 }, handL: step(-52, -10), handR: step(-44, -14), footL: step(-14, -2), footR: step(-10, -2) } },
        { t: 0.42, ease: "out", p: { torso: { x: -42, y: 1, r: -2 }, head: { r: -16 }, headL: { r: -15 }, headR: { r: -17 }, tail: { r: -10 }, handL: step(-46), handR: step(-40), footL: step(-16), footR: step(-14) } },
        { t: 0.7, ease: "both", p: { torso: { x: -16, y: 3 }, head: { r: -3 }, headL: { r: -3 }, headR: { r: -3 }, handL: step(-22, -8), handR: step(-18, -4), footL: step(-6), footR: step(-6, -3) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 前足を振り上げて突き刺す */
    pounce: { len: 0.95, hit: 0.32, lag: { head: 0.03, legL3: 0.03 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: -4, r: 5 }, head: { r: 10 }, legL3: { r: 22 }, handL: step(-8, -34), handR: step(4, -8) } },
        { t: 0.31, ease: "in", p: { torso: { x: -22, y: 4, r: -6 }, head: { r: -16 }, legL3: { r: -2 }, legR3: { r: 8 }, handL: step(-30), handR: step(-14) } },
        { t: 0.42, ease: "out", p: { torso: { x: -22, y: 4, r: -6 }, head: { r: -16 }, legL3: { r: -2 }, legR3: { r: 8 }, handL: step(-30), handR: step(-14) } },
        { t: 0.7, ease: "both", p: { torso: { x: -8, y: 1, r: -2 }, head: { r: -4 }, handL: step(-14, -10), handR: step(-6, -4) } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 弓を引きしぼって、放つ */
    shoot: { len: 0.95, hit: 0.32, lag: { back: 0.08 }, keys: [
        { t: 0.24, ease: "out", p: { torso: { x: 5, y: 2, r: 4 }, head: { r: -3 }, armR: { x: 5 }, foreR: { x: 2 }, itemL: { r: 2 }, back: { r: -3 } } },
        { t: 0.31, ease: "in", p: { torso: { x: 2, y: 2, r: 1 }, head: { r: 2 }, armR: { r: -10, x: 6 }, foreR: { r: 46 }, armL: { x: -4 }, itemL: { r: -9 }, back: { r: 6 } } },
        { t: 0.4, ease: "out", p: { torso: { x: 6, y: 2, r: 5 }, head: { r: 3 }, armR: { r: -12, x: 7 }, foreR: { r: 54 }, armL: { r: 4 }, itemL: { r: -14 }, back: { r: 8 } } },
        { t: 0.72, ease: "both", p: { torso: { x: 1, y: 1 }, armR: { r: -3, x: 2 }, foreR: { r: 14 }, itemL: { r: -2 } } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** つえをかかげ、手の光を放つ */
    cast: { len: 0.95, hit: 0.32, lag: { foreL: 0.02, itemL: 0.03, itemR: 0.03, head: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { root: { x: 5, r: 2 }, torso: { r: 3 }, head: { r: 6 }, armL: { r: 22 }, foreL: { r: 16 }, itemL: { s: 1.25 }, armR: { y: -5, r: -8 }, itemR: { r: 8 } } },
        { t: 0.31, ease: "in", p: { root: { x: -9, r: -4 }, torso: { r: -6 }, head: { r: -8 }, armL: { r: 10, x: -10 }, foreL: { r: -34 }, itemL: { s: 1.7, x: -6 }, armR: { y: -9, r: 12 }, itemR: { r: -20 } } },
        { t: 0.42, ease: "out", p: { root: { x: -9, r: -4 }, torso: { r: -6 }, head: { r: -8 }, armL: { r: 10, x: -10 }, foreL: { r: -34 }, itemL: { s: 1.7, x: -6 }, armR: { y: -9, r: 12 }, itemR: { r: -20 } } },
        { t: 0.7, ease: "both", p: { root: { x: -3, r: -1 }, torso: { r: -2 }, armL: { r: 4 }, foreL: { r: -8 }, itemL: { s: 1.1 }, armR: { r: 4 }, itemR: { r: -6 } } },
        { t: 0.95, ease: "both", p: {} } ] },
    /** 目を見開いて、にらみつける */
    glare: { len: 0.95, hit: 0.32, lag: { armL: 0.05, armR: 0.05, thighL: 0.07, thighR: 0.07, thighM: 0.09 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 9, y: -3 }, head: { r: 12, s: 0.9 }, armL: { r: -12 }, armR: { r: 12 }, thighL: { r: -10 }, thighR: { r: 12 }, thighM: { r: 10 } } },
        { t: 0.31, ease: "in", p: { torso: { x: -24, y: 2 }, head: { r: -7, s: 1.17 }, armL: { r: 20 }, armR: { r: -20 }, thighL: { r: 9 }, thighR: { r: -11 }, thighM: { r: -7 } } },
        { t: 0.42, ease: "out", p: { torso: { x: -24, y: 2 }, head: { r: -7, s: 1.17 }, armL: { r: 20 }, armR: { r: -20 }, thighL: { r: 9 }, thighR: { r: -11 }, thighM: { r: -7 } } },
        { t: 0.7, ease: "both", p: { torso: { x: -8 }, head: { r: -2, s: 1.03 }, armL: { r: 8 }, armR: { r: -8 }, thighL: { r: 6 }, thighR: { r: -6 } } },
        { t: 0.95, ease: "both", p: {} } ] },
};

/** 敵ごとの、体の形・攻撃のしかた・動きの大きさ・重さ */
const STYLES: Record<string, Style> = {
    // 1階
    s6: { body: "beast", attack: "bite", size: 0.55, slow: 0.7 }, s7: { body: "man", attack: "hop", size: 0.6 }, s1: { body: "man", attack: "swing", size: 0.85 }, s8: { body: "man", attack: "stab", size: 0.85, slow: 0.9 }, s2: { body: "man", attack: "punch", size: 0.9, slow: 0.7 },
    s4: { body: "man", attack: "charge", size: 0.95 }, s3: { body: "man", attack: "swing", size: 1, slow: 1.25 }, s5: { body: "man", attack: "swing", size: 1.05, slow: 0.8 }, s9: { body: "man", attack: "spear", size: 1 }, s10: { body: "man", attack: "swing", size: 1.1, slow: 1.2 },
    // 2階
    t1: { body: "man", attack: "swing", size: 1.1 }, t2: { body: "beast", attack: "bite", size: 0.9 }, t3: { body: "man", attack: "shoot", size: 1.1 }, t4: { body: "spider", attack: "pounce", size: 0.9 }, t5: { body: "robe", attack: "cast", size: 1.1 },
    t6: { body: "man", attack: "scoop", size: 1.05, slow: 1.25 }, t7: { body: "man", attack: "swing", size: 1.15, slow: 1.1 }, t8: { body: "man", attack: "hook", size: 1, slow: 1.5 }, t9: { body: "man", attack: "swing", size: 1.1, slow: 1.3 }, t10: { body: "man", attack: "swing", size: 1.15, slow: 1.3 },
    // 3階
    u2: { body: "eye", attack: "glare", size: 1 }, u1: { body: "man", attack: "claw", size: 1.05 }, u3: { body: "man", attack: "ram", size: 1.15, slow: 1.25 }, u4: { body: "man", attack: "claw", size: 1.15, slow: 0.85 }, u5: { body: "man", attack: "grab", size: 1, slow: 1.2 },
    u6: { body: "man", attack: "swing", size: 1.15, slow: 1.25 }, u7: { body: "man", attack: "swing", size: 1.15, slow: 1.3 }, u8: { body: "beast", attack: "bite", size: 1.1, slow: 1.1 }, u9: { body: "man", attack: "cleave", size: 1.2, slow: 1.1 }, u10: { body: "man", attack: "swing", size: 1.2, slow: 1.15 },
};
const DEFAULT: Style = { body: "man", attack: "swing", size: 1 };

/** 共通の動きの、1つの部品だけを変えたもの */
const change = (m: FoeMotion, part: string, moves: Move[]): FoeMotion => ({ ...m, keys: m.keys.map((k, i) => ({ ...k, p: { ...k.p, [part]: moves[i] ?? {} } })) });
/** 1体だけの、専用の動き。敵の id → 動きの名前（idle・attack・hurt・down）→ 動き */
export const FOE_MOTIONS: Record<string, Record<string, FoeMotion>> = {
    u5: { down: change(BODIES.man.down, "torso", [{ x: 10, y: 0, r: 10 }, { x: 8, y: 1, r: 6 }, { x: 0, y: 5, r: -13 }, { x: 0, y: 6, r: -16 }]) },      // 腹が床に着いているので、沈まずに前へつぶれる
    u3: { down: change(BODIES.man.down, "itemR", [{ r: 4 }, { r: 0 }, { r: -26 }, { r: -32 }]) },      // 両手で持つ柄が、顔にかぶらないように
};

export function styleOf(id: string): Style & { feet: Body["feet"] } { const s = STYLES[id] ?? DEFAULT; return { ...s, feet: BODIES[s.body].feet }; }
/** その敵の、動きの名前 → 動き */
export function motionsOf(id: string): Record<string, FoeMotion>
{
    const s = STYLES[id] ?? DEFAULT, { idle, hurt, down } = BODIES[s.body];
    return { idle, hurt, down, attack: ATTACKS[s.attack], ...FOE_MOTIONS[id] };
}
