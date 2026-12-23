// 敵の動きの表。動きは、まだ1つも無い（あとから足す。2026-12-23 ユーザー決定）。ここに書き足すだけで動く。
// 手順と部品の名前は .claude/skills/character-motion/SKILL.md の「敵の動き」、点検は node tools/foe-check.mjs <id> <動きの名前>
import type { Ease } from "./rig";

/** 部品1つの動き。r＝軸を中心に回す角度（度。＋は時計回り）、x・y＝ずらす量（舞台の値。右・下が＋）、s＝大きさ（1＝そのまま） */
export interface Move { r?: number; x?: number; y?: number; s?: number }
/** 1つの姿勢。部品の名前 → 動き。書かない部品は、立ち姿のまま。root は体全体（軸は足もと） */
export type FoePose = Record<string, Move>;
export interface FoeKey { t: number; ease: Ease; p: FoePose }
/** 1つの動き。どれも立ち姿から始まる。loop＝くり返す、hit＝当たる瞬間（秒）、stay＝終わっても立ち姿へ戻らない（倒れたとき） */
export interface FoeMotion { len: number; keys: FoeKey[]; hit?: number; loop?: boolean; stay?: boolean }

/**
 * 敵の id → 動きの名前 → 動き。id が all の動きは、自分の動きを持たない敵がみんな使う。
 * 名前は4つ：idle＝待機（loop を付ける）、attack＝攻撃、hurt＝ダメージを受けた、down＝倒れた。遊びの中では、書いてあるものだけが、その場面で動く。
 * 例： s1: { attack: { len: 0.7, hit: 0.3, keys: [{ t: 0.15, ease: "out", p: { armR: { r: 30 } } }, { t: 0.3, ease: "in", p: { root: { x: -20 }, armR: { r: -60 } } }, { t: 0.7, ease: "both", p: {} }] } }
 */
export const FOE_MOTIONS: Record<string, Record<string, FoeMotion>> = {};
