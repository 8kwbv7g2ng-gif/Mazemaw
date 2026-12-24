// ヴィオの待機で、何秒に何をしているか。画面には頼らない計算だけを置く（描くのは vio.ts）。数は Tools/character-src/vio/idle_rig.py が書き出したものを使い、ここには書かない

import { clamp01, smooth } from "./bend";

export type Marks = Record<string, number[][]>;
export type Span = "down" | "reach" | "pull" | "lift" | "underhand" | "both" | "apart" | "back" | "sink" | "stow" | "leave" | "raise" | "push";
/** parts＝[まとめた絵の中の x, y, 幅, 高さ, もとの絵の中の左上 x, y]。t＝何秒から何秒に何をするか */
export interface VioSheet
{
    k: number; foot: number[]; parts: Record<string, number[]>; sheet: number[];
    map: Marks; up: Marks; low: Marks; right: Marks; rolls: Marks;
    elbow3: number[]; elbowA: number[]; hip: number[]; hipTurn: number; aim3: number; aimA: number; upper: number[][];
    loop: number; read: number; breath: number; wind: number; size: number; live: number[];
    t: Record<Span, number[]>;
}
/** その瞬間に、何をどこまでしているか（0〜1。low だけは、手が眼鏡＝0・あごの前＝2） */
export interface VioPose { low: number; reach: number; pull: number; lift: number; both: number; right: number; push: number; look: number; eyes: number; wave: number }

/** ゆっくり始まって、止まらずに次の動きへ渡す／前の動きの速さを受けついで、ゆっくり止まる */
const start = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (2 - t); };
const stop = (a: number, b: number, x: number): number => 1 - start(-b, -a, -x);

/** 1周の中の t 秒に、何をしているか */
export function vioPose(d: VioSheet, t: number): VioPose
{
    const s = d.t, at = (k: Span, i: number): number => s[k][i] as number;
    // on の間に 0→1、off の間に 1→0
    const during = (on: number[], off: number[], up = smooth, down = smooth): number => up(on[0] as number, on[1] as number, t) * (1 - down(off[0] as number, off[1] as number, t));
    return {
        low: 2 * during(s.down, s.raise, start, stop), reach: during(s.reach, s.leave, stop, start), pull: during(s.pull, s.stow, start, stop), lift: during(s.lift, s.sink, stop, start), both: during(s.both, s.apart),
        right: during(s.underhand, s.back), push: during(s.push, s.push.slice(2)),
        look: during([at("down", 0) + 0.1, at("reach", 1)], [at("leave", 0), at("raise", 1)]), eyes: during([at("reach", 0) + 0.1, at("reach", 0) + 0.3], [at("leave", 1) - 0.3, at("leave", 1) - 0.1]),
        wave: (t - at("both", 1)) * d.read,
    };
}
