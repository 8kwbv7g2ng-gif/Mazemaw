// 敵の動きの表。動きの形と数値は仮。
// 待機・ダメージは体の形（BODIES）ごと、ふだんの攻撃は武器の使い方（ATTACKS）ごとに共通（2026-12-23 ユーザー決定）。
// 大技と倒れ方は、1体ずつ専用（2026-12-24 ユーザー決定）。foe-moves.ts（前の30体）・foe-moves1.ts（2026-12-26 からの1階の33体）・foe-moves2.ts（2026-12-27 からの2階の33体）に書く。BODIES の down は、専用の倒れ方をまだ持たない敵が使う。
// 2階だけの体の形と攻撃は foe-bodies2.ts、2階の敵の STYLES は foe-moves2.ts。
// 手順と部品の名前は .claude/skills/character-motion/SKILL.md の「敵の動き」、点検は node tools/foe-check.mjs <id> <動きの名前>
import type { Ease } from "./ease";
import { DOWNS, SKILLS } from "./foe-moves";
import { DOWNS1, MORE1, SKILLS1 } from "./foe-moves1";
import { ATTACKS2, BODIES2, type AttackName2, type BodyName2 } from "./foe-bodies2";
import { CHANGES2, DOWNS2, MORE2, SKILLS2, STYLES2 } from "./foe-moves2";

/** 部品1つの動き。r＝軸を中心に回す角度（度。＋は時計回り）、x・y＝ずらす量（右・下が＋。体の大きさ size を掛けて使う）、s＝大きさ（1＝そのまま）、h＝縦の長さ（1＝そのまま。0.5 なら半分につぶれる）、w＝横の長さ（羽ばたきや、つぶれて広がる体）。
 * to＝r の代わりに、向ける方向で書く（度。0＝右、90＝下、180＝左、270＝上。体の傾きは別に足される）。構えの違う敵でも、同じ向きになる */
export interface Move { r?: number; to?: number; x?: number; y?: number; s?: number; h?: number; w?: number }
/** 1つの姿勢。部品の名前 → 動き。書かない部品は、立ち姿のまま。root は体全体（軸は足もと。部品 floor だけは、床に残る）、footL・footR・handL・handR は床に着けた足の行き先（BODIES の feet）。1本の足（BODIES の pins）は、その部品の x・y が足の行き先 */
export type FoePose = Record<string, Move>;
export interface FoeKey { t: number; ease: Ease; p: FoePose }
/** 技の光やほこりの形（描き方は foe-fx.ts）と、色（skin.ts の foeFx） */
export type FxKind = "slash" | "wave" | "impact" | "shock" | "spikes" | "cloud" | "arrow" | "orb" | "beam" | "jaws" | "fire" | "pillar" | "rings" | "claws" | "chips" | "slab" | "blade" | "veil" | "streak" | "cross" | "chain" | "dust" | "rocks" | "bind";
export type FxColor = "steel" | "bone" | "moss" | "ember" | "soul" | "blood" | "dark" | "dust" | "rock";
/** 技の光やほこり1つ。t＝出る秒、d＝出ている秒数、c＝色、on＝出る場所（hero＝狙われた人、self＝敵自身。無ければ hero）、x・y＝場所のずれ、s＝大きさ（1＝ふつう）、r＝向き（度）、n＝数 */
export interface Fx { k: FxKind; t: number; d: number; c: FxColor; on?: "hero" | "self"; x?: number; y?: number; s?: number; r?: number; n?: number }
/** 体から外れて、床へ落ちる部品（子の部品も一緒に落ちる。子も loose に書けば、別々に落ちる）。t＝外れる秒、x＝落ちる場所のずれ、r＝床に着くまでに回る角度（度）、up＝はじめに跳ね上がる速さ（1秒あたり。無ければ 0）、low＝床に着いたとき、もっと下げる量（輪や鎖のように、いちばん低い所が細い先だけの部品は、計算どおりに置くと浮いて見えるため）。x・up・low は size を掛けて使う */
export interface Loose { t: number; x: number; r: number; up?: number; low?: number }
/** 1つの動き。どれも立ち姿から始まる（base があれば、その姿勢から）。loop＝くり返す、hit＝当たる瞬間（秒）、stay＝終わっても立ち姿へ戻らない（倒れたとき）、lag＝遅れてくる部品と、その秒数。
 * lie＝体が床より下へ出そうなとき、出ない所まで持ち上げる（倒れて、体が横になる動き）、sink＝横になったあと、床へもっと下げる量（翼や糸のように、絵が箱の角まで無い部品が下になると、計算どおりに置いても体が浮いて見えるため）、
 * loose＝外れて落ちる部品、blend＝前の動きからつなぐ秒数、fx＝いっしょに出す、技の光やほこり */
export interface FoeMotion { len: number; keys: FoeKey[]; hit?: number; loop?: boolean; stay?: boolean; lag?: Record<string, number>; base?: FoePose; lie?: boolean; sink?: number; loose?: Record<string, Loose>; blend?: number; fx?: Fx[] }

/** 体の形。feet＝床に着けておく足（もも・すね・行き先の名前）、pins＝床に着けておく、ひざの無い足（部品・行き先の名前。行き先が、足首から先の部品のこともある） */
export interface Body { feet: [string, string, string][]; pins?: [string, string][]; idle: FoeMotion; hurt: FoeMotion; down?: FoeMotion }
/** 敵ごとの動き方。size＝動きの大きさ（腰の高さが 50 くらいの敵が 1）、slow＝待機の遅さ（重い敵ほど大きく）、hide＝いつも見せない部品、shot＝ふだんの攻撃で飛ばす物の光、glow＝攻撃でない行動（守る・火をともす など）の光の色（無ければ bone）、also＝その敵だけにある部品の、待機のゆれ */
export interface Style { body: BodyName; attack: AttackName; size: number; slow?: number; hide?: string[]; shot?: Fx[]; glow?: FxColor; also?: FoePose }
type BodyName = "man" | "beast" | "spider" | "robe" | "eye" | "ball" | "jelly" | "skull" | "trap" | "stone" | "hang" | "moth" | "ghost" | "candle" | "coil" | "bug" | "row" | "maid" | "giant" | BodyName2;
type AttackName = "swing" | "scoop" | "cleave" | "stab" | "spear" | "punch" | "hook" | "charge" | "hop" | "claw" | "grab" | "bite" | "pounce" | "shoot" | "cast" | "glare"
    | "roll" | "bounce" | "snap" | "ram" | "bow" | "flick" | "flutter" | "nip" | "whip" | "reach" | "stream" | "screech" | "swoop" | "lick" | "tool" | "gape" | "lunge" | AttackName2;

const LEGS: Body["feet"] = [["thighL", "shinL", "footL"], ["thighR", "shinR", "footR"]];
const PAWS: Body["feet"] = [["armL", "foreL", "handL"], ["armR", "foreR", "handR"]];
const LAG = { head: 0.05, foreL: 0.05, foreR: 0.04, itemL: 0.08, itemR: 0.06, back: 0.1, wingL: 0.08, wingR: 0.08, head2: 0.09 };

const BODIES: Record<BodyName, Body> = {
    /** 二本足 */
    man: {
        feet: LEGS,
        idle: { len: 3.2, loop: true, lag: { head: 0.22, armL: 0.12, armR: 0.18, foreL: 0.3, foreR: 0.32, itemL: 0.42, itemR: 0.42, back: 0.5, wingL: 0.3, wingR: 0.36, head2: 0.6 }, keys: [
            { t: 1.5, ease: "both", p: { torso: { x: -2, y: 4.5, r: -2.5 }, float: { y: -5, r: 3 }, puff: { y: -4, s: 1.07 }, wisp: { h: 1.14, r: -4 }, head: { r: 4 }, head2: { r: -5 }, armL: { r: 8 }, foreL: { r: 7 }, armR: { r: -6 }, foreR: { r: -5 }, itemL: { r: 4 }, itemR: { r: 5 }, back: { r: 5 }, wingL: { r: -7 }, wingR: { r: 7 } } },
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
            { t: 1.1, ease: "both", p: { torso: { y: 3, r: 1 }, throat: { s: 1.12 }, tongue: { r: 7 }, head: { r: -4 }, headL: { r: 5 }, headR: { r: -5 }, tail: { r: 12 }, back: { r: 3 } } },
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
    // ---------- ここから、2026-12-26 に足した形（1階の33体のため） ----------
    /** ころがる玉。軸は玉のまん中 */
    ball: {
        feet: [],
        idle: { len: 2.6, loop: true, lag: { small: 0.25 }, keys: [
            { t: 0.65, ease: "both", p: { torso: { x: -3, r: -5 }, small: { x: -4, y: -1, r: 6 } } }, { t: 1.95, ease: "both", p: { torso: { x: 3, r: 5 }, small: { x: 4, y: -1, r: -6 } } }, { t: 2.6, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: { small: 0.04 }, keys: [
            { t: 0.08, ease: "out", p: { torso: { x: 12, r: 24 }, small: { x: 16, y: -8, r: 16 } } }, { t: 0.26, ease: "both", p: { torso: { x: 4, r: -8 }, small: { x: 6, r: -8 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** はずむ、やわらかい玉。軸は床 */
    jelly: {
        feet: [],
        idle: { len: 2, loop: true, lag: { small: 0.3, small2: 0.65 }, keys: [
            { t: 0.5, ease: "both", p: { torso: { h: 0.94, w: 1.03 }, small: { h: 0.92, w: 1.04 }, small2: { h: 0.92, w: 1.04 } } }, { t: 1.2, ease: "both", p: { torso: { h: 1.03, w: 0.98, r: -1.5 }, small: { h: 1.05, w: 0.97, r: 3 }, small2: { h: 1.05, w: 0.97, r: -3 } } }, { t: 2, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: { small: 0.05, small2: 0.08 }, keys: [
            { t: 0.08, ease: "out", p: { torso: { x: 8, r: 7, h: 0.84, w: 1.1 }, small: { x: 6, y: -8, r: 10 }, small2: { x: 4, y: -10, r: 12 } } }, { t: 0.24, ease: "both", p: { torso: { x: 3, r: -3, h: 1.07, w: 0.95 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** 床に置かれた、しゃべる首 */
    skull: {
        feet: [],
        idle: { len: 2.4, loop: true, lag: { mouth: 0.03 }, keys: [
            { t: 0.25, ease: "both", p: { torso: { r: -3 }, jaw: { y: 5 }, mouth: { s: 1.12 } } }, { t: 0.45, ease: "both", p: { torso: { r: -2 }, jaw: { y: 1 } } }, { t: 0.65, ease: "both", p: { torso: { r: 1 }, jaw: { y: 6 }, mouth: { s: 1.15 } } }, { t: 0.95, ease: "both", p: { torso: { r: 3 }, jaw: { y: 0 } } }, { t: 1.7, ease: "both", p: { torso: { r: 2 }, jaw: { y: 1 } } }, { t: 2.4, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { jaw: 0.03 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 10, y: -4, r: 14 }, jaw: { y: 7 } } }, { t: 0.2, ease: "both", p: { torso: { x: 9, r: 6 }, jaw: { y: 3 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 口が開く、わなや箱。head＝ふた */
    trap: {
        feet: [],
        idle: { len: 2.8, loop: true, lag: { tongue: 0.25 }, keys: [
            { t: 1.2, ease: "both", p: { torso: { r: -0.8 }, head: { r: 5 }, tongue: { r: -6 }, card1: { r: 6 }, card2: { r: -6 } } }, { t: 2.8, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { tongue: 0.04, card1: 0.05, card2: 0.05 }, keys: [
            { t: 0.07, ease: "out", p: { root: { x: 8 }, torso: { r: 3 }, head: { r: 14 }, tongue: { r: 16 } } }, { t: 0.18, ease: "both", p: { root: { x: 8 }, torso: { r: 2 }, head: { r: -4 }, tongue: { r: 8 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 重い石の体（扉・壁・鏡・石像・門） */
    stone: {
        feet: [],
        idle: { len: 3.4, loop: true, lag: { head: 0.25, halo: 0.4, armL: 0.3, foreL: 0.5, armR: 0.4, foreR: 0.6, sprout: 0.5, tongue: 0.3, chain: 0.5, jaw: 0.1 }, keys: [
            { t: 1.6, ease: "both", p: { torso: { r: -0.8, h: 1.012 }, head: { y: 1, r: 2 }, halo: { r: 4 }, armL: { r: 5 }, foreL: { r: 6 }, armR: { r: -5 }, foreR: { r: -5 }, sprout: { r: 6 }, tongue: { r: -5, w: 1.05 }, chain: { r: 5 }, chainR: { r: 4 }, jaw: { y: 1.5 }, fireL: { h: 1.08 }, fireR: { h: 1.08 } } },
            { t: 3.4, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { head: 0.03, halo: 0.07, armL: 0.05, foreL: 0.08, armR: 0.05, foreR: 0.08, sprout: 0.04, chain: 0.08, tongue: 0.05 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 6, r: 4 }, head: { x: 2, r: 6 }, halo: { r: 10 }, armL: { r: 16 }, foreL: { r: 14 }, armR: { r: -12 }, foreR: { r: -10 }, sprout: { r: 12 }, chain: { r: -16 }, chainR: { r: -13 }, tongue: { r: 10 }, jaw: { x: 4 } } },
            { t: 0.18, ease: "both", p: { torso: { x: 6, r: 2 }, head: { r: 2 }, armL: { r: 8 }, armR: { r: -4 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 天井から下がっている体。軸は天井 */
    hang: {
        feet: [],
        idle: { len: 3, loop: true, lag: { head: 0.2, lampL: 0.3, lampR: 0.35, tail: 0.45, wingL: 0.2, wingR: 0.25 }, keys: [
            { t: 0.75, ease: "both", p: { torso: { r: -2.2 }, head: { r: 2, h: 1.04 }, lampL: { r: 5 }, lampR: { r: 5 }, tail: { r: 5 }, wingL: { r: 4, w: 0.94 }, wingR: { r: -4, w: 0.94 } } }, { t: 2.25, ease: "both", p: { torso: { r: 2.2 }, head: { r: -2 }, lampL: { r: -5 }, lampR: { r: -5 }, tail: { r: -5 }, wingL: { r: -2 }, wingR: { r: 2 } } }, { t: 3, ease: "both", p: {} } ] },
        hurt: { len: 0.6, lag: { head: 0.03, lampL: 0.06, lampR: 0.06, tail: 0.09, wingL: 0.03, wingR: 0.03 }, keys: [
            { t: 0.09, ease: "out", p: { torso: { r: -10 }, head: { r: -8 }, lampL: { r: 24 }, lampR: { r: 24 }, tail: { r: 24 }, wingL: { r: 20, w: 0.8 }, wingR: { r: -20, w: 0.8 } } }, { t: 0.32, ease: "both", p: { torso: { r: 4 }, lampL: { r: -10 }, lampR: { r: -10 }, tail: { r: -12 } } }, { t: 0.6, ease: "both", p: {} } ] },
    },
    /** 羽ばたいて浮く虫。羽は、横につぶすと羽ばたいて見える */
    moth: {
        feet: [],
        idle: { len: 1.5, loop: true, lag: { head: 0.1, legs: 0.2, wingL2: 0.08, wingR2: 0.08 }, keys: [
            { t: 0.38, ease: "both", p: { torso: { y: -7, r: -1.5 }, legs: { r: 5 }, wingL: { w: 0.7, r: 8 }, wingR: { w: 0.7, r: -8 }, wingL2: { w: 0.74, r: 6 }, wingR2: { w: 0.74, r: -6 } } },
            { t: 0.75, ease: "both", p: { torso: { y: 0 }, wingL: { w: 1.03 }, wingR: { w: 1.03 }, wingL2: { w: 1.03 }, wingR2: { w: 1.03 } } },
            { t: 1.12, ease: "both", p: { torso: { y: -5, r: 1.5 }, legs: { r: -4 }, wingL: { w: 0.72, r: 8 }, wingR: { w: 0.72, r: -8 }, wingL2: { w: 0.76, r: 6 }, wingR2: { w: 0.76, r: -6 } } }, { t: 1.5, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: { head: 0.03, legs: 0.05, wingL2: 0.03, wingR2: 0.03 }, keys: [
            { t: 0.08, ease: "out", p: { torso: { x: 12, y: -8, r: 11 }, head: { r: 9 }, legs: { r: -12 }, wingL: { w: 0.68, r: 11 }, wingR: { w: 0.68, r: -7 }, wingL2: { w: 0.7 }, wingR2: { w: 0.7 } } }, { t: 0.24, ease: "both", p: { torso: { x: 8, y: 6, r: -6 }, wingL: { w: 1.05 }, wingR: { w: 1.05 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** つぼから立ちのぼる、けむりの体 */
    ghost: {
        feet: [],
        idle: { len: 3.2, loop: true, lag: { head: 0.3, smoke: 0.5, plume: 0.5, armL: 0.2, foreL: 0.45, armR: 0.35, foreR: 0.55 }, keys: [
            { t: 1.5, ease: "both", p: { torso: { r: -2.6, h: 1.03 }, head: { r: 5 }, smoke: { r: 6 }, plume: { r: 10 }, armL: { r: 8 }, foreL: { r: 9 }, armR: { r: -6 }, foreR: { r: -5 } } }, { t: 3.2, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: LAG, keys: [
            { t: 0.07, ease: "out", p: { torso: { r: 10, w: 0.92 }, head: { r: 14 }, smoke: { r: -12 }, plume: { r: -19 }, armL: { r: 24 }, foreL: { r: 16 }, armR: { r: -14 }, pot: { x: 3, r: 3 } } }, { t: 0.2, ease: "both", p: { torso: { r: 5 }, head: { r: 4 }, armL: { r: 10 }, armR: { r: -6 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** ろうそくの体。head＝頭の火 */
    candle: {
        feet: [],
        idle: { len: 1.8, loop: true, lag: { armL: 0.1, foreL: 0.25, armR: 0.2, foreR: 0.3 }, keys: [
            { t: 0.4, ease: "both", p: { torso: { r: -1.6 }, head: { h: 1.12, r: -5 }, armL: { r: 6 }, foreL: { r: 6 }, armR: { r: -5 } } }, { t: 0.85, ease: "both", p: { torso: { r: -2 }, head: { h: 0.93, r: 4 }, armL: { r: 8 }, foreL: { r: 8 }, armR: { r: -6 } } }, { t: 1.3, ease: "both", p: { torso: { r: -0.6 }, head: { h: 1.08, r: -3 }, armL: { r: 3 } } }, { t: 1.8, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: LAG, keys: [
            { t: 0.07, ease: "out", p: { root: { x: 6 }, torso: { r: 8 }, head: { r: 24, h: 0.8 }, armL: { r: 24 }, foreL: { r: 14 }, armR: { r: -14 }, dish: { r: 2 } } }, { t: 0.18, ease: "both", p: { root: { x: 6 }, torso: { r: 3 }, head: { r: -10, h: 1.1 }, armL: { r: 12 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 首をもたげた、長い体（縄・根・百足） */
    coil: {
        feet: [],
        idle: { len: 3, loop: true, lag: { neck: 0.12, neck2: 0.28, head: 0.45, hook: 0.6, tag: 0.35, tail: 0.3, root1: 0.3, root2: 0.5, root3: 0.7, root4: 0.2, root5: 0.35 }, keys: [
            { t: 1.4, ease: "both", p: { torso: { r: -1 }, neck: { r: -3.5 }, neck2: { r: 5 }, head: { r: -5 }, hook: { r: 9 }, tag: { r: -9 }, tail: { r: 5 }, root1: { r: 4 }, root2: { r: -4 }, root3: { r: 7 }, root4: { r: -5 }, root5: { r: 5 } } }, { t: 3, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: { neck: 0.02, neck2: 0.04, head: 0.06, hook: 0.08, tag: 0.06, tail: 0.06, root5: 0.05 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 3, r: 4 }, neck: { r: 9 }, neck2: { r: 12 }, head: { r: 14 }, hook: { r: 20 }, tail: { r: -8 }, root1: { r: 8 }, root2: { r: 8 }, root3: { r: 12 }, root5: { r: 14 } } }, { t: 0.22, ease: "both", p: { torso: { r: 1 }, neck: { r: -2 }, neck2: { r: -3 }, head: { r: -4 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** 足の多い虫 */
    bug: {
        feet: [], pins: [["legL1", "legL1"], ["legL2", "legL2"], ["legL3", "legL3"], ["legR1", "legR1"], ["legR2", "legR2"], ["legR3", "legR3"]],
        idle: { len: 2.2, loop: true, lag: { head: 0.2, horn: 0.3, back: 0.12, candles: 0.25, shell: 0.15, armL: 0.2, foreL: 0.4, armR: 0.3, foreR: 0.5, fire1: 0.1, fire2: 0.35, fire3: 0.6, fire4: 0.25, fire5: 0.5 }, keys: [
            { t: 0.5, ease: "both", p: { fire1: { h: 1.14 }, fire2: { h: 1.12 }, fire3: { h: 1.14 }, fire4: { h: 1.12 }, fire5: { h: 1.14 }, torso: { y: 1.7, r: -0.7 }, head: { r: 3 }, horn: { r: -2 }, candles: { r: 1.5 }, shell: { r: 1.5 }, armL: { r: 4 }, foreL: { r: -5 }, armR: { r: 5 } } },
            { t: 1.1, ease: "both", p: { fire1: { h: 0.94 }, fire2: { h: 0.95 }, fire3: { h: 0.93 }, fire4: { h: 0.95 }, fire5: { h: 0.94 }, torso: { y: 3.4, r: -1.2 }, head: { r: 5 }, horn: { r: -4 }, candles: { r: 2.5 }, shell: { r: 2.5 }, armL: { r: 7 }, foreL: { r: -9 }, armR: { r: 8 } } }, { t: 2.2, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { head: 0.03, horn: 0.04, candles: 0.04, shell: 0.03, foreL: 0.05 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 10, y: -3, r: 5 }, head: { r: 12 }, candles: { r: 10 }, shell: { r: 6 }, armL: { r: 14 }, foreL: { r: 12 }, armR: { r: -14 }, legL1: { x: 3, y: -6 } } }, { t: 0.18, ease: "both", p: { torso: { x: 10, y: 3, r: 2 }, head: { r: 4 }, candles: { r: -5 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 列になった、小さい生き物。torso＝先頭 */
    row: {
        feet: [],
        idle: { len: 1.6, loop: true, lag: { itemL: 0.1, rat2: 0.2, rat3: 0.4, rat4: 0.6, rat5: 0.8, rat6: 1 }, keys: [
            { t: 0.4, ease: "both", p: { torso: { y: -3, r: -2 }, itemL: { r: 3 }, rat2: { y: -3, r: -3 }, rat3: { y: -3, r: -3 }, rat4: { y: -3, r: -3 }, rat5: { y: -3, r: -3 }, rat6: { y: -3, r: -3 } } }, { t: 0.8, ease: "both", p: {} }, { t: 1.6, ease: "both", p: {} } ] },
        hurt: { len: 0.5, lag: { rat2: 0.03, rat3: 0.05, rat4: 0.07, rat5: 0.09, rat6: 0.11, itemL: 0.04 }, keys: [
            { t: 0.08, ease: "out", p: { torso: { x: 9, y: -4, r: 12 }, itemL: { r: 10 }, rat2: { x: 6, y: -12, r: 12 }, rat3: { x: 5, y: -12, r: 10 }, rat4: { x: 5, y: -12, r: 10 }, rat5: { x: 4, y: -12, r: 10 }, rat6: { x: 4, y: -12, r: 10 } } }, { t: 0.24, ease: "in", p: { torso: { x: 6 } } }, { t: 0.5, ease: "both", p: {} } ] },
    },
    /** 迷宮の番人たち（長いすそ。足は、くつだけ見える） */
    maid: {
        feet: [],
        idle: { len: 3.4, loop: true, lag: { head: 0.25, armL: 0.15, foreL: 0.35, itemL: 0.5, armR: 0.25, foreR: 0.4, itemR: 0.5, frame: 0.2, bell: 0.45, back: 0.25, arch: 0.2, fire: 0.1 }, keys: [
            { t: 1.6, ease: "both", p: { torso: { r: -1.4, h: 1.012 }, head: { r: 4 }, armL: { r: 6 }, foreL: { r: 7 }, itemL: { r: -5 }, armR: { r: -4 }, foreR: { r: 3 }, itemR: { r: 3 }, frame: { r: 1.2 }, bell: { r: -5 }, back: { r: 2 }, arch: { r: 2 }, fire: { h: 1.12 } } }, { t: 3.4, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { ...LAG, bell: 0.08, frame: 0.03, arch: 0.05 }, keys: [
            { t: 0.07, ease: "out", p: { root: { x: 7, r: 4 }, torso: { r: 4 }, head: { r: 14 }, armL: { r: 20 }, foreL: { r: 12 }, itemL: { r: 14 }, armR: { r: -10 }, itemR: { r: 8 }, bell: { r: 20 }, arch: { r: 8 } } }, { t: 0.18, ease: "both", p: { root: { x: 8, r: 3 }, torso: { r: 2 }, head: { r: 5 }, armL: { r: 10 }, armR: { r: -5 }, bell: { r: -10 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    /** 太い1本足の巨像。足首から先は、床に置いた別の部品 */
    giant: {
        feet: [], pins: [["legL", "footL"], ["legR", "footR"]],
        idle: { len: 3.6, loop: true, lag: { head: 0.25, armL: 0.2, foreL: 0.4, bowl2: 0.4, armR: 0.3, foreR: 0.5, bowl4: 0.5, bowl1: 0.15, bowl3: 0.2, fire1: 0.1, fire2: 0.5, fire3: 0.9, fire4: 1.3 }, keys: [
            { t: 0.6, ease: "both", p: { fire1: { h: 1.1 }, fire2: { h: 1.1 }, fire3: { h: 1.1 }, fire4: { h: 1.1 }, torso: { y: 1, r: -0.3 }, head: { r: 0.8, h: 1.03 }, armL: { r: 1.6 }, foreL: { r: 1.2 }, bowl2: { r: -2.6 }, armR: { r: -1.6 }, foreR: { r: -1.2 }, bowl4: { r: 2.8 } } },
            { t: 1.7, ease: "both", p: { fire1: { h: 0.96 }, fire2: { h: 0.96 }, fire3: { h: 0.96 }, fire4: { h: 0.96 }, torso: { y: 3.4, r: -1 }, head: { r: 2.5 }, armL: { r: 5 }, foreL: { r: 4 }, bowl2: { r: -8 }, armR: { r: -5 }, foreR: { r: -4 }, bowl4: { r: 9 } } },
            { t: 2.6, ease: "both", p: { fire1: { h: 1.08 }, fire2: { h: 1.08 }, fire3: { h: 1.08 }, fire4: { h: 1.08 }, torso: { y: 1.5, r: -0.5 }, head: { r: 1.2, h: 1.03 }, armL: { r: 2.4 }, foreL: { r: 2 }, bowl2: { r: -4 }, armR: { r: -2.4 }, foreR: { r: -2 }, bowl4: { r: 4.4 } } }, { t: 3.6, ease: "both", p: {} } ] },
        hurt: { len: 0.46, lag: { head: 0.05, armL: 0.03, foreL: 0.06, armR: 0.03, foreR: 0.06, bowl1: 0.05, bowl2: 0.08, bowl3: 0.05, bowl4: 0.08 }, keys: [
            { t: 0.07, ease: "out", p: { torso: { x: 6, y: 1, r: 5 }, head: { r: 7 }, armL: { r: 10 }, foreL: { r: 6 }, bowl2: { r: -12 }, armR: { r: -8 }, bowl4: { r: 8 }, bowl1: { r: 5 }, bowl3: { r: 5 }, fire1: { r: 12 }, fire2: { r: 14 }, fire3: { r: 12 }, fire4: { r: 14 } } }, { t: 0.18, ease: "both", p: { torso: { x: 6, y: 2, r: 3 }, head: { r: 2 }, armL: { r: 5 }, armR: { r: -4 } } }, { t: 0.46, ease: "both", p: {} } ] },
    },
    ...BODIES2,      // 2階だけの形（手・ふくろ・花・鳥 など。foe-bodies2.ts）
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
    // ---------- ここから、2026-12-26 に足した攻撃 ----------
    /** 玉がころがって、かじる */
    roll: { len: 0.95, hit: 0.32, lag: { small: 0.03 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 12, r: 24 }, small: { x: 10, y: -2, r: -16 } } }, { t: 0.31, ease: "in", p: { torso: { x: -44, y: -9, r: -72 }, small: { x: -40, y: -14, r: 40 } } }, { t: 0.42, ease: "out", p: { torso: { x: -48, y: 0, r: -84 }, small: { x: -46, y: 2, r: 46 } } }, { t: 0.74, ease: "both", p: { torso: { x: -14, r: -22 }, small: { x: -14, y: -4, r: 14 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** ちぢんで、はずんで、ぶつかる */
    bounce: { len: 0.95, hit: 0.32, lag: { small: 0.06, small2: 0.1 }, keys: [
        { t: 0.15, ease: "out", p: { torso: { x: 5, h: 0.72, w: 1.14 }, small: { h: 0.76, w: 1.12 }, small2: { h: 0.76, w: 1.12 } } }, { t: 0.31, ease: "in", p: { torso: { x: -40, y: -16, r: -14, h: 1.1, w: 0.94 }, small: { x: -12, y: -20, h: 1.1 }, small2: { x: -10, y: -16, h: 1.1 } } }, { t: 0.42, ease: "out", p: { torso: { x: -44, r: -3, h: 0.8, w: 1.14 }, small: { x: -14, h: 0.86, w: 1.08 }, small2: { x: -12, h: 0.86, w: 1.08 } } },
        { t: 0.72, ease: "both", p: { torso: { x: -16, y: -10, h: 1.04 }, small: { x: -5, y: -7 }, small2: { x: -4, y: -5 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** ふたを大きく開けて跳び、ぱくっと閉じる */
    snap: { len: 0.95, hit: 0.32, lag: { tongue: 0.03 }, keys: [
        { t: 0.14, ease: "out", p: { root: { x: 6 }, torso: { r: 4 }, head: { r: 12, h: 1.06 }, tongue: { r: 8 } } }, { t: 0.24, ease: "in", p: { root: { x: -26, y: -8 }, torso: { r: -6 }, head: { r: 16, h: 1.12 }, tongue: { r: 10, s: 0.8 } } }, { t: 0.32, ease: "in", p: { root: { x: -36 }, torso: { r: -5 }, head: { r: -5, h: 0.3 }, tongue: { s: 0.1 } } }, { t: 0.46, ease: "out", p: { root: { x: -36 }, torso: { r: -4 }, head: { r: -4, h: 0.36 }, tongue: { s: 0.1 } } },
        { t: 0.72, ease: "both", p: { root: { x: -13, y: -5 }, head: { h: 0.86 }, tongue: { s: 0.8 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 重い体を前へたおして、ぶつける */
    ram: { len: 0.95, hit: 0.32, lag: { head: 0.02, armL: 0.03, foreL: 0.06, armR: 0.03, foreR: 0.06, back: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { root: { x: 8, r: 5 }, torso: { r: 2 }, head: { r: 2 }, armL: { r: -14 }, foreL: { r: -8 }, armR: { r: -14 } } }, { t: 0.31, ease: "in", p: { root: { x: -38, y: -7, r: -13 }, torso: { r: -4 }, head: { r: -4 }, armL: { r: 24 }, foreL: { r: 18 }, armR: { r: 18 }, foreR: { r: 14 } } }, { t: 0.42, ease: "out", p: { root: { x: -40, y: -6, r: -11 }, torso: { r: -3 }, head: { r: -3 }, armL: { r: 10 }, foreL: { r: 8 }, armR: { r: 8 } } },
        { t: 0.72, ease: "both", p: { root: { x: -15, y: -4, r: -3 }, armL: { r: -4 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 台の上から、おじぎするように頭をぶつける */
    bow: { len: 0.95, hit: 0.32, lag: { head: 0.02, halo: 0.05, sprout: 0.04 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 2, r: 9 }, head: { r: 8 }, sprout: { r: 8 } } }, { t: 0.31, ease: "in", p: { torso: { x: -16, y: -2, r: -40 }, head: { r: -16 }, sprout: { r: -14 } } }, { t: 0.42, ease: "out", p: { torso: { x: -17, y: -1, r: -43 }, head: { r: -18 }, sprout: { r: -8 } } }, { t: 0.72, ease: "both", p: { torso: { x: -5, r: -11 }, head: { r: -4 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 手をふって、しずくやけむりを飛ばす */
    flick: { len: 0.95, hit: 0.32, lag: { foreL: 0.02, head: 0.03, smoke: 0.05, plume: 0.05 }, keys: [
        { t: 0.15, ease: "out", p: { root: { x: 3 }, torso: { r: 8 }, head: { r: 8, h: 1.12 }, smoke: { r: -8 }, plume: { r: -13 }, armL: { r: 30 }, foreL: { r: 26 }, armR: { r: -12 } } }, { t: 0.24, ease: "in", p: { root: { x: -9 }, torso: { r: -11 }, head: { r: -12, h: 0.92 }, smoke: { r: 10 }, plume: { r: 16 }, armL: { r: -26 }, foreL: { r: -34 }, armR: { r: 10 } } }, { t: 0.42, ease: "out", p: { root: { x: -10 }, torso: { r: -12 }, head: { r: -10 }, smoke: { r: 8 }, plume: { r: 13 }, armL: { r: -30 }, foreL: { r: -30 }, armR: { r: 10 } } },
        { t: 0.72, ease: "both", p: { root: { x: -4 }, torso: { r: -4 }, armL: { r: -9 }, foreL: { r: -8 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 舞いおりて、羽ではたく */
    flutter: { len: 0.95, hit: 0.32, lag: { head: 0.02, legs: 0.05, wingL2: 0.02, wingR2: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 14, y: -16, r: 9 }, wingL: { w: 0.55, r: 16 }, wingR: { w: 0.55, r: -16 }, wingL2: { w: 0.6, r: 10 }, wingR2: { w: 0.6, r: -10 } } }, { t: 0.31, ease: "in", p: { torso: { x: -52, y: 26, r: -17 }, head: { r: -8 }, legs: { r: -14 }, wingL: { w: 1.08, r: -16 }, wingR: { w: 1.08, r: 14 }, wingL2: { w: 1.08, r: -10 }, wingR2: { w: 1.08, r: 10 } } }, { t: 0.42, ease: "out", p: { torso: { x: -54, y: 22, r: -13 }, wingL: { w: 0.7 }, wingR: { w: 0.7 }, wingL2: { w: 0.74 }, wingR2: { w: 0.74 } } },
        { t: 0.58, ease: "both", p: { torso: { x: -34, y: 4, r: -2 }, wingL: { w: 1.03 }, wingR: { w: 1.03 }, wingL2: { w: 1.03 }, wingR2: { w: 1.03 } } }, { t: 0.76, ease: "both", p: { torso: { x: -13, y: -8 }, wingL: { w: 0.7, r: 8 }, wingR: { w: 0.7, r: -8 }, wingL2: { w: 0.74 }, wingR2: { w: 0.74 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 前へ出て、前足やはさみでつく */
    nip: { len: 0.95, hit: 0.32, lag: { head: 0.02, horn: 0.03, candles: 0.05, shell: 0.04, foreL: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 9, y: -3, r: 4 }, head: { r: 12 }, candles: { r: 5 }, shell: { r: 4 }, armL: { r: 16 }, foreL: { r: 18 }, legL1: step(-4, -34), legL2: step(-2, -8) } }, { t: 0.31, ease: "in", p: { torso: { x: -28, y: 5, r: -6 }, head: { r: -14 }, candles: { r: -9 }, shell: { r: -4 }, armL: { r: -14 }, foreL: { r: -36 }, armR: { r: 12 }, legL1: step(-30), legL2: step(-16) } }, { t: 0.42, ease: "out", p: { torso: { x: -27, y: 5, r: -6 }, head: { r: -16 }, candles: { r: -5 }, shell: { r: -3 }, armL: { r: -14 }, foreL: { r: -40 }, armR: { r: 12 }, legL1: step(-30), legL2: step(-16) } },
        { t: 0.7, ease: "both", p: { torso: { x: -10, y: 1, r: -2 }, head: { r: -4 }, armL: { r: -4 }, foreL: { r: -10 }, legL1: step(-14, -12), legL2: step(-7, -7) } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 首をうしろへ引いて、むちのように打つ */
    whip: { len: 0.95, hit: 0.32, lag: { neck2: 0.015, head: 0.03, hook: 0.05, tag: 0.05, root5: 0.05 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { r: 5 }, neck: { r: 11 }, neck2: { r: 12 }, head: { r: 12 }, hook: { r: 14 }, tail: { r: 6 }, root1: { r: 10 }, root5: { r: 10 } } }, { t: 0.31, ease: "in", p: { torso: { x: -8, r: -12 }, neck: { r: -24 }, neck2: { r: -20 }, head: { r: 14 }, hook: { r: -22 }, tail: { r: -8 }, root1: { r: -12 }, root5: { r: -22 } } }, { t: 0.42, ease: "out", p: { torso: { x: -8, r: -13 }, neck: { r: -26 }, neck2: { r: -22 }, head: { r: 10 }, hook: { r: -10 }, tail: { r: -8 }, root1: { r: -12 }, root5: { r: -18 } } },
        { t: 0.72, ease: "both", p: { torso: { x: -3, r: -4 }, neck: { r: -8 }, neck2: { r: -6 }, head: { r: 4 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 鏡の中から手をのばして、つかみかかる */
    reach: { len: 0.95, hit: 0.32, lag: { foreL: 0.02, armR: 0.03 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { r: 3 }, head: { x: 6, s: 0.92 }, armL: { x: 10, r: 12 }, foreL: { r: 20 }, armR: { x: 4 } } }, { t: 0.31, ease: "in", p: { root: { x: -16 }, torso: { r: -6 }, head: { x: -16, y: 2, r: -8, s: 1.14 }, armL: { x: -22, r: -8, s: 1.1 }, foreL: { r: -8, s: 1.1 }, armR: { x: -10, r: 10 } } }, { t: 0.42, ease: "out", p: { root: { x: -16 }, torso: { r: -6 }, head: { x: -17, y: 2, r: -9, s: 1.15 }, armL: { x: -24, r: -9, s: 1.1 }, foreL: { r: -14, s: 1.1 }, armR: { x: -10, r: 12 } } },
        { t: 0.72, ease: "both", p: { root: { x: -6 }, torso: { r: -2 }, head: { x: -5, s: 1.04 }, armL: { x: -7 }, foreL: { r: 4 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 先頭から順に、とびかかる */
    stream: { len: 1.05, hit: 0.32, lag: { itemL: 0.02, rat2: 0.03, rat3: 0.06, rat4: 0.09, rat5: 0.12, rat6: 0.15 }, keys: [
        { t: 0.14, ease: "out", p: { torso: { x: 7, r: 5, h: 0.92 }, rat2: { x: 5, h: 0.9 }, rat3: { x: 5, h: 0.9 }, rat4: { x: 5, h: 0.9 }, rat5: { x: 5, h: 0.9 }, rat6: { x: 5, h: 0.9 } } }, { t: 0.31, ease: "in", p: { torso: { x: -42, y: -10, r: -16 }, itemL: { r: -14 }, rat2: { x: -48, y: -22, r: -14 }, rat3: { x: -44, y: -26, r: -14 }, rat4: { x: -40, y: -24, r: -14 }, rat5: { x: -36, y: -22, r: -14 }, rat6: { x: -34, y: -20, r: -14 } } }, { t: 0.44, ease: "out", p: { torso: { x: -44, r: -6 }, rat2: { x: -50, r: -4 }, rat3: { x: -46, r: -4 }, rat4: { x: -42, r: -4 }, rat5: { x: -38, r: -4 }, rat6: { x: -36, r: -4 } } },
        { t: 0.76, ease: "both", p: { torso: { x: -16, y: -7 }, rat2: { x: -18, y: -8 }, rat3: { x: -16, y: -8 }, rat4: { x: -15, y: -8 }, rat5: { x: -14, y: -8 }, rat6: { x: -13, y: -8 } } }, { t: 1.05, ease: "both", p: {} } ] },
    /** ぶら下がったまま、羽をひろげて鳴く */
    screech: { len: 0.95, hit: 0.32, lag: { head: 0.02, wingL: 0.02, wingR: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { r: -6, h: 0.96 }, head: { r: -6, s: 0.94 }, wingL: { r: 14, w: 0.72 }, wingR: { r: -14, w: 0.72 } } }, { t: 0.31, ease: "in", p: { torso: { r: 11, h: 1.05 }, head: { r: 8, s: 1.16 }, wingL: { r: -8, w: 1.08 }, wingR: { r: 8, w: 1.08 } } }, { t: 0.46, ease: "out", p: { torso: { r: 12, h: 1.05 }, head: { r: 11, s: 1.18 }, wingL: { r: -12, w: 1.08 }, wingR: { r: 12, w: 1.08 } } }, { t: 0.74, ease: "both", p: { torso: { r: 4 }, head: { r: 2, s: 1.04 }, wingL: { r: 2, w: 0.92 }, wingR: { r: -2, w: 0.92 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 天井から、ふりこのようにぶつかる */
    swoop: { len: 1.05, hit: 0.32, lag: { lampL: 0.03, lampR: 0.04, tail: 0.05, head: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { r: -11 }, lampL: { r: 14 }, lampR: { r: 14 }, tail: { r: 12 } } }, { t: 0.31, ease: "in", p: { torso: { r: 27 }, head: { r: -8, s: 1.1 }, lampL: { r: -34 }, lampR: { r: -34 }, tail: { r: -26 } } }, { t: 0.42, ease: "out", p: { torso: { r: 28 }, head: { r: -4, s: 1.08 }, lampL: { r: 10 }, lampR: { r: 8 }, tail: { r: 6 } } }, { t: 0.76, ease: "both", p: { torso: { r: -5 }, lampL: { r: 12 }, lampR: { r: 12 }, tail: { r: 10 } } }, { t: 1.05, ease: "both", p: {} } ] },
    /** 舌をのばして打つ */
    lick: { len: 0.95, hit: 0.32, lag: { head: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { x: 8, y: 5, r: -3 }, head: { r: 9 }, throat: { s: 1.16 }, tongue: { r: 14, s: 0.55 } } }, { t: 0.31, ease: "in", p: { torso: { x: -12, y: 1, r: 3 }, head: { r: -4 }, throat: { s: 0.8 }, tongue: { r: -34, s: 2 } } }, { t: 0.4, ease: "out", p: { torso: { x: -12, y: 2, r: 3 }, head: { r: -4 }, throat: { s: 0.8 }, tongue: { r: -38, s: 2 } } }, { t: 0.58, ease: "both", p: { torso: { x: 2, y: 4, r: -2 }, head: { r: 6 }, throat: { s: 1.05 }, tongue: { r: -10, s: 0.8 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 番人が、持っている道具を振り下ろす */
    tool: { len: 0.95, hit: 0.32, lag: { foreR: 0.02, itemR: 0.02, foreL: 0.03, itemL: 0.05, head: 0.02, bell: 0.08, frame: 0.02, back: 0.04, arch: 0.04 }, keys: [
        { t: 0.15, ease: "out", p: { root: { x: 5 }, torso: { r: 7 }, head: { r: -6 }, armR: { r: -18 }, foreR: { r: 8 }, itemR: { r: 14 }, armL: { r: 12 }, foreL: { r: 8 }, bell: { r: -8 } } }, { t: 0.31, ease: "in", p: { root: { x: -28, r: -4 }, torso: { r: -10 }, head: { r: 8 }, armR: { to: 146 }, foreR: { to: 194 }, itemR: { to: 208 }, armL: { r: -14 }, foreL: { r: -8 }, bell: { r: 14 } } }, { t: 0.42, ease: "out", p: { root: { x: -28, r: -5 }, torso: { r: -12 }, head: { r: 9 }, armR: { to: 147 }, foreR: { to: 189 }, itemR: { to: 193 }, armL: { r: -16 }, foreL: { r: -8 }, bell: { r: 4 } } },
        { t: 0.72, ease: "both", p: { root: { x: -10, y: -3 }, torso: { r: -3 }, head: { r: 2 }, armR: { r: 14 }, foreR: { r: -20 }, itemR: { r: -22 }, armL: { r: -5 } } }, { t: 0.95, ease: "both", p: {} } ] },
    /** 大きな口を開けて、吸いこむ */
    gape: { len: 1.15, hit: 0.32, lag: { head: 0.03, tongue: 0.04, chain: 0.05, teeth1: 0.02, teeth2: 0.02 }, keys: [
        { t: 0.16, ease: "out", p: { torso: { h: 0.96 }, head: { y: 3 }, tongue: { r: 6, s: 0.9 }, chain: { r: 10 }, chainR: { r: 8 } } }, { t: 0.31, ease: "in", p: { torso: { h: 1.09 }, head: { y: -4, s: 1.02 }, tongue: { x: -8, r: -6, s: 1.12 }, chain: { r: -24 }, chainR: { r: -19 }, fireL: { r: 24 }, fireR: { r: 24 }, jaw: { y: 3 } } }, { t: 0.62, ease: "both", p: { torso: { h: 1.08 }, head: { y: -4, s: 1.02 }, tongue: { x: -4, r: 4, s: 1.06 }, chain: { r: -30 }, chainR: { r: -24 }, fireL: { r: 30 }, fireR: { r: 30 }, jaw: { y: 3 } } }, { t: 1.15, ease: "both", p: {} } ] },
    /** 首だけで跳ねて、かみつく */
    lunge: { len: 0.95, hit: 0.32, lag: { mouth: 0.01 }, keys: [
        { t: 0.15, ease: "out", p: { torso: { x: 8, r: 14 }, jaw: { y: 6 }, mouth: { s: 1.2 } } }, { t: 0.26, ease: "in", p: { torso: { x: -40, y: -26, r: -8 }, jaw: { y: 9 }, mouth: { s: 1.2 } } }, { t: 0.32, ease: "in", p: { torso: { x: -54, y: -14, r: -18 }, jaw: { y: -1 } } }, { t: 0.44, ease: "out", p: { torso: { x: -52, r: -10 }, jaw: { y: 0 } } }, { t: 0.7, ease: "both", p: { torso: { x: -20, y: -12, r: -2 }, jaw: { y: 3 } } }, { t: 0.95, ease: "both", p: {} } ] },
    ...ATTACKS2,      // 2階で足した攻撃（foe-bodies2.ts）
};

/** 敵ごとの、体の形・攻撃のしかた・動きの大きさ・重さ */
const STYLES: Record<string, Style> = {
    // 1階（2026-12-26 からの30体と、ボス3体。a1b＝くっついた歯ころ、a16b＝分かれたこけ玉、z12h＝首なし騎士の首）
    a1: { body: "ball", attack: "roll", size: 0.75 }, a1b: { body: "ball", attack: "roll", size: 1, slow: 1.2 }, a2: { body: "trap", attack: "snap", size: 0.9 }, a3: { body: "stone", attack: "ram", size: 1, slow: 1.2, glow: "rock" }, a4: { body: "stone", attack: "ram", size: 1, slow: 0.9 },
    a5: { body: "man", attack: "swing", size: 1.1, slow: 1.2 }, a6: { body: "candle", attack: "flick", size: 0.9, shot: [{ k: "orb", t: 0.17, d: 0.15, c: "ember", s: 0.5 }, { k: "impact", t: 0.32, d: 0.2, c: "ember", s: 0.45 }] }, a7: { body: "hang", attack: "swoop", size: 1, glow: "ember" }, a8: { body: "moth", attack: "flutter", size: 0.9 }, a9: { body: "bug", attack: "nip", size: 0.95, slow: 0.9 },
    a10: { body: "ghost", attack: "flick", size: 1, shot: [{ k: "cloud", t: 0.14, d: 0.7, c: "dark", n: 12, s: 0.8 }] }, a11: { body: "trap", attack: "snap", size: 1 }, a12: { body: "man", attack: "spear", size: 1, slow: 1.2 }, a13: { body: "coil", attack: "whip", size: 1 }, a14: { body: "bug", attack: "nip", size: 0.85, slow: 0.9 },
    a15: { body: "stone", attack: "reach", size: 1 }, a16: { body: "jelly", attack: "bounce", size: 0.9 }, a16b: { body: "jelly", attack: "bounce", size: 0.9, slow: 0.8, hide: ["small", "small2"] }, a17: { body: "man", attack: "hop", size: 0.7, glow: "moss" }, a18: { body: "man", attack: "hop", size: 0.75 },
    a19: { body: "stone", attack: "bow", size: 1, slow: 1.3, glow: "moss" }, a20: { body: "coil", attack: "whip", size: 1, slow: 1.3, shot: [{ k: "spikes", t: 0.28, d: 0.42, c: "rock", n: 3, s: 0.55 }] }, a21: { body: "row", attack: "stream", size: 0.85 }, a22: { body: "hang", attack: "screech", size: 1, slow: 0.9, shot: [{ k: "rings", t: 0.22, d: 0.4, c: "dust", s: 0.7, n: 2 }] }, a23: { body: "bug", attack: "nip", size: 0.85, slow: 1.1 },
    a24: { body: "coil", attack: "whip", size: 1, slow: 0.8 }, a25: { body: "beast", attack: "lick", size: 0.75, slow: 1.1 }, a26: { body: "maid", attack: "tool", size: 1 }, a27: { body: "maid", attack: "tool", size: 1, slow: 1.1 }, a28: { body: "maid", attack: "tool", size: 1, glow: "ember" }, a29: { body: "maid", attack: "tool", size: 1, slow: 1.2 }, a30: { body: "maid", attack: "tool", size: 1.05, slow: 1.2 },
    z11: { body: "stone", attack: "gape", size: 1.3, slow: 1.3, shot: [{ k: "rings", t: 0.1, d: 0.7, c: "blood", on: "self", s: -1.6, n: 3 }, { k: "streak", t: 0.24, d: 0.4, c: "dust", s: 0.8 }] }, z12: { body: "man", attack: "swing", size: 1.3, slow: 1.3 }, z12h: { body: "skull", attack: "lunge", size: 0.9 }, z13: { body: "giant", attack: "punch", size: 1.25, slow: 1.1 },
    // 前の1階（2026-12-26 まで。もう出ないが、前の版のセーブの戦いの途中に残っていることがある）
    s6: { body: "beast", attack: "bite", size: 0.55, slow: 0.7 }, s7: { body: "man", attack: "hop", size: 0.6 }, s1: { body: "man", attack: "swing", size: 0.85 }, s8: { body: "man", attack: "stab", size: 0.85, slow: 0.9 }, s2: { body: "man", attack: "punch", size: 0.9, slow: 0.7 },
    s4: { body: "man", attack: "charge", size: 0.95 }, s3: { body: "man", attack: "swing", size: 1, slow: 1.25 }, s5: { body: "man", attack: "swing", size: 1.05, slow: 0.8 }, s9: { body: "man", attack: "spear", size: 1 }, s10: { body: "man", attack: "swing", size: 1.1, slow: 1.2 },
    // 前の2階（2026-12-27 まで。もう出ないが、前の版のセーブの戦いの途中に残っていることがある）
    t1: { body: "man", attack: "swing", size: 1.1 }, t2: { body: "beast", attack: "bite", size: 0.9 }, t3: { body: "man", attack: "shoot", size: 1.1 }, t4: { body: "spider", attack: "pounce", size: 0.9 }, t5: { body: "robe", attack: "cast", size: 1.1 },
    t6: { body: "man", attack: "scoop", size: 1.05, slow: 1.25 }, t7: { body: "man", attack: "swing", size: 1.15, slow: 1.1 }, t8: { body: "man", attack: "hook", size: 1, slow: 1.5 }, t9: { body: "man", attack: "swing", size: 1.1, slow: 1.3 }, t10: { body: "man", attack: "swing", size: 1.15, slow: 1.3 },
    // 3階
    u2: { body: "eye", attack: "glare", size: 1 }, u1: { body: "man", attack: "claw", size: 1.05 }, u3: { body: "man", attack: "swing", size: 1.15, slow: 1.25 }, u4: { body: "man", attack: "claw", size: 1.15, slow: 0.85 }, u5: { body: "man", attack: "grab", size: 1, slow: 1.2 },
    u6: { body: "man", attack: "swing", size: 1.15, slow: 1.25 }, u7: { body: "man", attack: "swing", size: 1.15, slow: 1.3 }, u8: { body: "beast", attack: "bite", size: 1.1, slow: 1.1 }, u9: { body: "man", attack: "cleave", size: 1.2, slow: 1.1 }, u10: { body: "man", attack: "swing", size: 1.2, slow: 1.15 },
    ...STYLES2,      // 2階（2026-12-27 からの30体と、ボス3体、途中から出る8体。foe-moves2.ts）
};
const DEFAULT: Style = { body: "man", attack: "swing", size: 1 };
/** 攻撃でない行動（守る・火をともす・眠りから覚める など）。力をこめて、光の輪を出す */
const act = (glow: FxColor): FoeMotion => ({ len: 0.95, lag: { head: 0.03, foreL: 0.03, itemL: 0.05, bell: 0.06 }, fx: [{ k: "rings", t: 0.12, d: 0.6, c: glow, on: "self", s: 0.9, n: 2 }], keys: [
    { t: 0.14, ease: "out", p: { torso: { h: 0.95, w: 1.03 }, head: { r: -4 }, armL: { r: -8 }, armR: { r: 6 } } }, { t: 0.32, ease: "out", p: { torso: { s: 1.05, r: 2 }, head: { r: 6, s: 1.07 }, armL: { r: 16 }, foreL: { r: 12 }, itemL: { s: 1.1 }, armR: { r: -10 }, tongue: { s: 1.15 }, throat: { s: 1.2 }, puff: { s: 1.3 }, fire: { s: 1.3 }, bell: { r: 8 } } }, { t: 0.55, ease: "both", p: { torso: { s: 1.04, r: 1 }, head: { r: 4, s: 1.05 }, armL: { r: 13 }, foreL: { r: 10 }, armR: { r: -8 }, throat: { s: 1.15 }, puff: { s: 1.2 }, fire: { s: 1.2 } } }, { t: 0.95, ease: "both", p: {} } ] });

export function styleOf(id: string): Style & { feet: Body["feet"]; pins: [string, string][] } { const s = STYLES[id] ?? DEFAULT; return { ...s, feet: BODIES[s.body].feet, pins: BODIES[s.body].pins ?? [] }; }
/** その敵だけにある部品のゆれ（also）を、共通の動きの、はじめの山に足す。ダメージのときは、反対へ大きくゆらす */
function withAlso(m: FoeMotion, also: FoePose | undefined, k = 1): FoeMotion
{
    const [first, ...rest] = m.keys;
    if (!also || !first) return m;
    const add = k === 1 ? also : Object.fromEntries(Object.entries(also).flatMap(([n, v]) => v.r ? [[n, { r: v.r * k }]] : []));
    return { ...m, keys: [{ ...first, p: { ...first.p, ...add } }, ...rest] };
}
/** その敵の、動きの名前 → 動き。待機・ダメージ・ふだんの攻撃は共通、大技（ready＝力をためる構え、skill＝技）と倒れ方は1体ずつ（foe-moves.ts・foe-moves1.ts・foe-moves2.ts）。wide（口を開けて待つ）・sleep（眠る）・slump（力が抜けて休む）・away（飛んで逃げる）は、持っている敵だけ */
export function motionsOf(id: string): Record<string, FoeMotion>
{
    const s = STYLES[id] ?? DEFAULT, { idle, hurt, down } = BODIES[s.body], attack = ATTACKS[s.attack];
    return { idle: withAlso(idle, s.also), hurt: withAlso(hurt, s.also, -2.5), down: DOWNS[id] ?? DOWNS1[id] ?? DOWNS2[id] ?? down ?? BODIES.man.down as FoeMotion, attack: s.shot ? { ...attack, fx: s.shot } : attack, act: act(s.glow ?? "bone"), ...SKILLS[id], ...SKILLS1[id], ...SKILLS2[id], ...MORE1[id], ...MORE2[id] };
}
/** 倒れる動きで、体が床に着く秒（はじめのほこりが立つ所）。床に落ちずに消える敵（白い息）は undefined */
export const landsAt = (m: FoeMotion | null | undefined): number | undefined => m?.fx?.find(q => q.k === "dust")?.t;
/** 戦いの途中で、その姿に変わったときの見せ方（fall・rise。無ければ、その場でふくらんで現れる） */
export const changeOf = (id: string): "fall" | "rise" | undefined => CHANGES2[id];
