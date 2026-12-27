// 2階「あばらの通路」の33体のために足した、体の形（待機・ダメージ）と、ふだんの攻撃（2026-12-27。形と数値は仮）。書き方は foes.ts と同じで、foes.ts の表に混ぜて使う。
// 人・獣・虫・蛾・つり下がり・番人の形は、1階のものを使い回す。ここにあるのは、どれにも当てはまらない形だけ
import { at, step } from "./foe-moves";
import type { Body, FoeMotion } from "./foes";

const LEGS: Body["feet"] = [["thighL", "shinL", "footL"], ["thighR", "shinR", "footR"]];
const pinned = (...n: string[]): [string, string][] => n.map(v => [v, v]);
export type BodyName2 = "hand" | "pile" | "bag" | "sprout" | "mist" | "flower" | "gnat" | "worm" | "bird" | "fish" | "cage" | "bier" | "wraith";
export type AttackName2 = "slap" | "pipe" | "gust" | "blow" | "butt" | "lash" | "jab" | "needle" | "push" | "drill" | "shove" | "toss" | "carve" | "lidslap" | "chainlash" | "dig" | "tusk" | "peck" | "nudge" | "sway" | "stomp" | "conduct" | "flagjab" | "kick" | "exhale";

export const BODIES2: Record<BodyName2, Body> = {
    /** 手首から上だけの、大きな手。指は1本ずつゆれる。legL・legR＝手首の骨 */
    hand: {
        feet: [], pins: pinned("legL", "legR"),
        idle: { len: 2.8, loop: true, lag: { eye: 0.05, up1: 0.1, thumb: 0.15, thumbOut: 0.2, fold12: 0.2, up2: 0.25, fold34: 0.3, up34: 0.4 }, keys: [
            at(1.3, "both", { torso: { y: 1.5, r: -3 }, eye: { r: -14 }, up1: { r: -5 }, up2: { r: 4 }, up34: { r: 5 }, thumbOut: { r: -7 }, thumb: { r: 3 }, fold12: { s: 1.03, r: -1.5 }, fold34: { s: 1.03, r: 1.5 } }), at(2.8, "both", {}) ] },
        hurt: { len: 0.46, lag: { up1: 0.03, up2: 0.04, up34: 0.05, thumbOut: 0.03, eye: 0.02 }, keys: [
            at(0.07, "out", { torso: { x: 6, y: 2, r: 17 }, eye: { s: 0.82 }, up1: { r: 12 }, up2: { r: 13 }, up34: { r: 14 }, thumbOut: { r: 18 }, fold12: { r: 3 }, fold34: { r: 3 } }), at(0.18, "both", { torso: { x: 6, y: 2, r: 9 }, up1: { r: 3 }, up2: { r: 4 }, up34: { r: 5 }, thumbOut: { r: 7 } }), at(0.46, "both", {}) ] },
    },
    /** 骨の山。片腕だけが、起き上がろうとして動く */
    pile: {
        feet: [],
        idle: { len: 2.6, loop: true, lag: { head: 0.2, foreR: 0.25, armL: 0.4, ribs: 0.3 }, keys: [
            at(0.6, "both", { head: { r: -4 }, armR: { r: 6 }, foreR: { r: 14 }, armL: { r: -3 } }), at(1.2, "both", { head: { r: 3 }, armR: { r: -4 }, foreR: { r: -10 }, ribs: { r: 1.5 }, armL: { r: 2 } }), at(1.8, "both", { head: { r: -3 }, armR: { r: 5 }, foreR: { r: 12 } }), at(2.6, "both", {}) ] },
        hurt: { len: 0.5, lag: { head: 0.03, foreR: 0.04, ribs: 0.02, armL: 0.04 }, keys: [
            at(0.08, "out", { torso: { x: 5, h: 0.9, w: 1.04 }, head: { x: 5, y: -10, r: 16 }, armR: { r: 14 }, foreR: { r: 20 }, armL: { r: -14 }, ribs: { y: -5, r: 5 } }), at(0.24, "both", { torso: { x: 3, h: 1.03 }, head: { x: 2, y: 2, r: -4 }, armR: { r: -5 } }), at(0.5, "both", {}) ] },
    },
    /** 空気でふくらむ、やわらかいふくろ。足は、ももとすねで床に着く */
    bag: {
        feet: LEGS,
        idle: { len: 2.6, loop: true, lag: { pipe: 0.1, puff: 0.3 }, keys: [
            at(1.2, "both", { torso: { s: 1.06, r: -1 }, pipe: { r: 4 }, puff: { y: -6, s: 1.18 } }), at(2.6, "both", {}) ] },
        hurt: { len: 0.5, lag: { pipe: 0.03, puff: 0.06 }, keys: [
            at(0.08, "out", { torso: { x: 9, y: 2, h: 0.84, w: 1.1, r: 7 }, pipe: { r: -14 }, puff: { y: -10, s: 1.5 } }), at(0.24, "both", { torso: { x: 7, h: 1.07, w: 0.96, r: 2 }, pipe: { r: 6 } }), at(0.5, "both", {}) ] },
    },
    /** 床から生えたきのこ。kid1〜kid3＝まわりの小さいきのこ */
    sprout: {
        feet: [],
        idle: { len: 2.4, loop: true, lag: { head: 0.12, armL: 0.2, armR: 0.25, kid1: 0.35, kid2: 0.6, kid3: 0.9 }, keys: [
            at(0.6, "both", { torso: { h: 0.95, w: 1.02, r: -2 }, head: { r: -3 }, armL: { r: 9 }, armR: { r: -9 }, kid1: { r: 3, h: 0.96 }, kid2: { r: -4, h: 0.96 }, kid3: { r: 4 } }), at(1.8, "both", { torso: { h: 1.03, r: 2 }, head: { r: 4 }, armL: { r: -5 }, armR: { r: 6 }, kid1: { r: -3 }, kid2: { r: 4 }, kid3: { r: -4 } }), at(2.4, "both", {}) ] },
        hurt: { len: 0.46, lag: { head: 0.03, kid1: 0.05, kid2: 0.05, kid3: 0.06 }, keys: [
            at(0.08, "out", { torso: { x: 3, h: 0.82, w: 1.08, r: 9 }, head: { r: 12, h: 0.92 }, armL: { r: 20 }, armR: { r: -18 }, kid1: { r: 10 }, kid2: { r: 12 }, kid3: { r: 12 } }), at(0.22, "both", { torso: { h: 1.06, r: -3 }, head: { r: -5 }, kid1: { r: -4 }, kid2: { r: -4 } }), at(0.46, "both", {}) ] },
    },
    /** 宙にうかぶ、息の顔。back＝なびく髪、breath＝口から出ている息 */
    mist: {
        feet: [],
        idle: { len: 3.4, loop: true, lag: { back: 0.35, tail: 0.55, breath: 0.2 }, keys: [
            at(1.6, "both", { torso: { y: -8, r: -2, s: 1.02 }, back: { r: 5, w: 1.05 }, tail: { r: -9 }, breath: { x: -5, r: 4, s: 1.1 } }), at(3.4, "both", {}) ] },
        hurt: { len: 0.55, lag: { back: 0.05, tail: 0.08, breath: 0.02 }, keys: [
            at(0.08, "out", { torso: { x: 14, y: -3, s: 0.88, r: 7 }, back: { w: 0.78, r: -12 }, tail: { r: 16 }, breath: { s: 0.5 } }), at(0.28, "both", { torso: { x: 7, y: -5, s: 1.05, r: 2 }, back: { w: 1.1, r: 4 }, tail: { r: -8 }, breath: { s: 0.8 } }), at(0.55, "both", {}) ] },
    },
    /** 根の生えた大きな花。軸は土の所。armL・armR＝葉とつる */
    flower: {
        feet: [],
        idle: { len: 3.4, loop: true, lag: { head: 0.2, petals: 0.35, puff: 0.5, armL: 0.25, armR: 0.4 }, keys: [
            at(1.6, "both", { torso: { r: -3 }, head: { r: 5 }, petals: { r: 7, s: 1.03 }, puff: { x: -6, y: -3, s: 1.12 }, armL: { r: 7 }, armR: { r: -6 } }), at(3.4, "both", {}) ] },
        hurt: { len: 0.5, lag: { head: 0.03, petals: 0.05, armL: 0.04, armR: 0.05, puff: 0.06 }, keys: [
            at(0.08, "out", { torso: { r: 13 }, head: { r: 14 }, petals: { r: -12, s: 0.9 }, puff: { x: -8 }, armL: { r: 20 }, armR: { r: -16 } }), at(0.26, "both", { torso: { r: -4 }, head: { r: -5 }, petals: { r: 6 }, armL: { r: -6 }, armR: { r: 5 } }), at(0.5, "both", {}) ] },
    },
    /** 細い足で立つ、羽のある虫（蚊）。羽は、ときどき細かくふるえる */
    gnat: {
        feet: [], pins: pinned("legL1", "legL2", "legL3", "legR1", "legR2", "legR3"),
        idle: { len: 2, loop: true, lag: { head: 0.15 }, keys: [
            at(0.08, "both", { wingL: { r: 9 }, wingR: { r: -9 }, wingL2: { r: 7 }, wingR2: { r: -7 } }), at(0.16, "both", { torso: { y: 0.6 }, wingL: { r: -4 }, wingR: { r: 4 } }), at(0.24, "both", { torso: { y: 1 }, wingL: { r: 9 }, wingR: { r: -9 }, wingL2: { r: 7 }, wingR2: { r: -7 } }), at(0.32, "both", { torso: { y: 1.6 }, wingL: { r: -3 }, wingR: { r: 3 } }), at(0.42, "both", { torso: { y: 2.2, r: -0.6 }, head: { r: 1 } }), at(1.05, "both", { torso: { y: 5, r: -1.6 }, head: { r: 4 } }), at(2, "both", {}) ] },
        hurt: { len: 0.46, lag: { head: 0.03 }, keys: [
            at(0.07, "out", { torso: { x: 11, y: -6, r: 8 }, head: { r: 10 }, wingL: { r: 16 }, wingR: { r: -14 }, wingL2: { r: 12 }, wingR2: { r: -12 } }), at(0.2, "both", { torso: { x: 9, y: 4, r: 2 }, head: { r: -4 }, wingL: { r: -4 }, wingR: { r: 4 } }), at(0.46, "both", {}) ] },
    },
    /** しっぽで立つ、大きな幼虫。head＝先の、ねじれた角 */
    worm: {
        feet: [],
        idle: { len: 1.8, loop: true, lag: { head: 0.08, legs: 0.2, chips: 0.35 }, keys: [
            at(0.45, "both", { torso: { r: -1.6, s: 1.012 }, head: { h: 1.05, r: 1.5 }, legs: { r: 4 }, chips: { y: -4 } }), at(0.9, "both", { torso: { r: -2.6 }, head: { h: 0.95, r: -1.5 }, legs: { r: -3 }, chips: { y: -6 } }), at(1.35, "both", { torso: { r: -1.4, s: 1.012 }, head: { h: 1.05, r: 1.5 }, legs: { r: 4 }, chips: { y: -3 } }), at(1.8, "both", {}) ] },
        hurt: { len: 0.5, lag: { head: 0.03, legs: 0.05, chips: 0.05 }, keys: [
            at(0.08, "out", { torso: { x: 9, r: 11, s: 0.95 }, head: { r: 12 }, legs: { r: -12 }, chips: { x: -8, y: -8 } }), at(0.26, "both", { torso: { x: 5, r: -3, s: 1.02 }, head: { r: -5 }, legs: { r: 5 } }), at(0.5, "both", {}) ] },
    },
    /** 羽をひろげて立つ鳥。armL→foreL・armR→foreR＝羽の骨 */
    bird: {
        feet: [], pins: pinned("legL", "legR"),
        idle: { len: 2.6, loop: true, lag: { head: 0.2, ruff: 0.1, foreL: 0.14, foreR: 0.14, tail: 0.3 }, keys: [
            at(0.2, "out", { torso: { y: 0.6 }, head: { r: 10 }, armL: { r: -1 }, armR: { r: 1 } }), at(1.2, "both", { torso: { y: 3, r: -2 }, head: { r: 7 }, armL: { r: -6 }, foreL: { r: -7 }, armR: { r: 6 }, foreR: { r: 8 }, tail: { r: 6 } }), at(1.4, "out", { torso: { y: 3, r: -2 }, head: { r: -5 }, armL: { r: -6 }, foreL: { r: -7 }, armR: { r: 6 }, foreR: { r: 8 }, tail: { r: 6 } }), at(2.6, "both", {}) ] },
        hurt: { len: 0.46, lag: { head: 0.03, foreL: 0.04, foreR: 0.04, tail: 0.06 }, keys: [
            at(0.07, "out", { torso: { x: 9, y: -5, r: 11 }, head: { r: 16 }, armL: { r: 18 }, foreL: { r: 14 }, armR: { r: -16 }, foreR: { r: -14 }, tail: { r: -14 } }), at(0.2, "both", { torso: { x: 8, y: 2, r: 5 }, head: { r: 3 }, armL: { r: -8 }, foreL: { r: -8 }, armR: { r: 8 }, foreR: { r: 8 } }), at(0.46, "both", {}) ] },
    },
    /** 宙をおよぐ、骨の魚。rod→lamp＝頭からたらした灯り */
    fish: {
        feet: [],
        idle: { len: 3, loop: true, lag: { rod: 0.18, lamp: 0.45, back: 0.1, tail: 0.25, armL: 0.3, armR: 0.2, ribs: 0.4 }, keys: [
            at(1.4, "both", { torso: { y: -7, r: -2.5 }, rod: { r: 5 }, lamp: { r: -10 }, back: { r: 2 }, tail: { r: 11 }, armL: { r: 9 }, armR: { r: -12 }, ribs: { r: 3 } }), at(3, "both", {}) ] },
        hurt: { len: 0.5, lag: { rod: 0.04, lamp: 0.08, tail: 0.05, armR: 0.03 }, keys: [
            at(0.08, "out", { torso: { x: 13, y: -4, r: 10 }, rod: { r: 12 }, lamp: { r: 26 }, tail: { r: -18 }, armL: { r: -14 }, armR: { r: 18 }, ribs: { r: -6 } }), at(0.28, "both", { torso: { x: 6, y: 2, r: -3 }, rod: { r: -6 }, lamp: { r: -14 }, tail: { r: 8 }, armR: { r: -8 } }), at(0.5, "both", {}) ] },
    },
    /** 迷宮のあばら骨。armL・armR＝上のあばら、foreL・foreR＝下のあばら、chest＝胸の骨。息をするたびに、あばらが広がる */
    cage: {
        feet: [], pins: pinned("legL1", "legL2", "legR1", "legR2"),
        idle: { len: 3.8, loop: true, lag: { head: 0.2, chest: 0.05, foreL: 0.12, foreR: 0.12, moss: 0.5, wisp: 0.2 }, keys: [
            at(1.7, "both", { torso: { y: 1, h: 1.014, r: -0.5 }, head: { r: 2.5, y: -2 }, chest: { x: -3 }, armR: { w: 1.03, r: -1 }, armL: { w: 1.04, r: 1 }, foreR: { w: 1.035, r: -0.7 }, foreL: { w: 1.045, r: 0.7 }, lungR: { s: 1.09 }, lungL: { s: 1.09 }, pipe: { y: -2 }, moss: { r: 4 }, wisp: { h: 1.18 } }), at(3.8, "both", {}) ] },
        hurt: { len: 0.5, lag: { head: 0.03, chest: 0.02, foreR: 0.03, foreL: 0.03, moss: 0.06 }, keys: [
            at(0.08, "out", { torso: { x: 7, r: 3 }, head: { x: 4, r: 10 }, chest: { x: 3, r: -3 }, armR: { r: 3, w: 0.97 }, armL: { r: -3 }, foreR: { r: 4, w: 0.97 }, foreL: { r: -4 }, lungR: { s: 0.88 }, lungL: { s: 0.88 }, moss: { r: -12 }, wisp: { h: 0.8 } }), at(0.24, "both", { torso: { x: 5, r: 1 }, head: { r: -3 }, chest: { r: 1 }, lungR: { s: 1.05 }, lungL: { s: 1.05 } }), at(0.5, "both", {}) ] },
    },
    /** 2人でかつぐ棺。軸は棒の高さ。lid＝ふた、fingers＝すきまから出た指 */
    bier: {
        feet: [],
        idle: { len: 2.8, loop: true, lag: { lid: 0.1, lamp: 0.3, fingers: 0.2, wisp: 0.15 }, keys: [
            at(0.7, "both", { torso: { y: 1.6, r: -0.7 }, lid: { y: -1, r: -1 }, lamp: { r: 6 }, wisp: { h: 1.12 } }), at(1.4, "both", { lid: { y: -2.5, r: 1.6 }, lamp: { r: -2 }, fingers: { x: -2, y: -2 }, wisp: { h: 0.95 } }), at(2.1, "both", { torso: { y: 1.6, r: 0.7 }, lid: { y: -1, r: -0.6 }, lamp: { r: -6 }, wisp: { h: 1.1 } }), at(2.8, "both", {}) ] },
        hurt: { len: 0.5, lag: { lid: 0.02, lamp: 0.06, fingers: 0.03 }, keys: [
            at(0.08, "out", { torso: { x: 6, y: -2, r: 2.5 }, lid: { x: 3, y: -7, r: 6 }, lamp: { r: -24 }, fingers: { y: 5, s: 0.7 }, wisp: { h: 1.35 } }), at(0.24, "both", { torso: { x: 4, y: 2, r: -1 }, lid: { y: 1, r: -2 }, lamp: { r: 14 } }), at(0.5, "both", {}) ] },
    },
    /** 棺から上半身を出した主。box・lid は床に置いたまま。右手は、棺のふちをつかんでいる */
    wraith: {
        feet: [],
        idle: { len: 3.6, loop: true, lag: { head: 0.25, cloak: 0.15, armL: 0.15, foreL: 0.35, fire: 0.1, wisp: 0.3 }, keys: [
            at(1.7, "both", { torso: { h: 1.012, r: -1 }, head: { r: 4 }, cloak: { r: 0.8 }, armL: { r: 6 }, foreL: { r: 7 }, fire: { s: 1.1 }, wisp: { h: 1.18 } }), at(3.6, "both", {}) ] },
        hurt: { len: 0.5, lag: { head: 0.04, armL: 0.03, foreL: 0.06, cloak: 0.03 }, keys: [
            at(0.08, "out", { torso: { x: 5, r: 5 }, head: { r: 11 }, cloak: { r: 1.5 }, armL: { r: 18 }, foreL: { r: 12 }, armR: { r: -4 }, foreR: { r: 5 }, fire: { s: 0.8 }, wisp: { h: 0.8 }, box: { x: 2 } }), at(0.22, "both", { torso: { x: 4, r: 2 }, head: { r: 3 }, armL: { r: 7 } }), at(0.5, "both", {}) ] },
    },
};

const FAST = { foreR: 0.02, itemR: 0.03, foreL: 0.02, itemL: 0.03, head: 0.02, back: 0.07 };
/** 攻撃。1階と同じく、0.3〜0.34秒で当たる：ため → 踏み込み → 当たって一瞬止まる → ゆっくり戻る */
export const ATTACKS2: Record<AttackName2, FoeMotion> = {
    /** 大きな手で、ひっぱたく。くさりの輪（floor）は、手に付いてくる */
    slap: { len: 0.95, hit: 0.32, lag: { up1: 0.02, up2: 0.025, up34: 0.03, thumbOut: 0.02 }, keys: [
        at(0.15, "out", { root: { x: 6 }, floor: { x: 6 }, torso: { x: 6, y: -4, r: 24 }, up1: { r: 8 }, up2: { r: 8 }, up34: { r: 8 }, thumbOut: { r: 12 } }), at(0.31, "in", { root: { x: -34 }, floor: { x: -34 }, torso: { x: -8, y: 3, r: -52 }, up1: { r: -12 }, up2: { r: -14 }, up34: { r: -16 }, thumbOut: { r: -10 } }), at(0.43, "out", { root: { x: -36 }, floor: { x: -36 }, torso: { x: -8, y: 4, r: -58 }, up1: { r: -4 }, up2: { r: -5 }, up34: { r: -6 }, thumbOut: { r: -4 } }),
        at(0.72, "both", { root: { x: -14, y: -3 }, floor: { x: -14 }, torso: { x: -3, y: 1, r: -15 } }), at(0.95, "both", {}) ] },
    /** 笛をふく。体をそらして吸い、前へたおして音を出す */
    pipe: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        at(0.14, "out", { torso: { x: 5, y: 2, r: 8 }, head: { r: 6 }, armL: { r: -4 }, armR: { r: -3 }, back: { r: -5 } }), at(0.26, "in", { torso: { x: -8, y: 4, r: -9 }, head: { r: -7 }, armL: { r: 5 }, armR: { r: 3 }, back: { r: 10 }, footL: step(-8) }), at(0.46, "out", { torso: { x: -8, y: 5, r: -10 }, head: { r: -8 }, armL: { r: 6 }, armR: { r: 4 }, back: { r: 5 }, footL: step(-8) }), at(0.72, "both", { torso: { x: -3, y: 2, r: -3 }, head: { r: -2 }, footL: step(-4, -4) }), at(0.95, "both", {}) ] },
    /** ふくらんで、しぼんで、息をふき出す */
    gust: { len: 0.95, hit: 0.32, lag: { pipe: 0.02, puff: 0.04 }, keys: [
        at(0.15, "out", { torso: { x: 6, s: 1.12, r: 5 }, pipe: { r: -6 }, puff: { s: 0.5 } }), at(0.28, "in", { torso: { x: -14, s: 0.92, h: 0.95, r: -9 }, pipe: { r: 10 }, puff: { y: -8, s: 1.6 }, footL: step(-10) }), at(0.44, "out", { torso: { x: -14, s: 0.94, r: -9 }, pipe: { r: 6 }, puff: { y: -10, s: 1.4 }, footL: step(-10) }), at(0.72, "both", { torso: { x: -5, r: -3 }, footL: step(-5, -4) }), at(0.95, "both", {}) ] },
    /** ふうっと、冷たい息をふく */
    blow: { len: 0.95, hit: 0.32, lag: { back: 0.05, tail: 0.07 }, keys: [
        at(0.15, "out", { torso: { x: 11, y: -4, s: 1.07, r: 5 }, back: { w: 0.86 }, tail: { r: 10 }, breath: { s: 0.4 } }), at(0.28, "in", { torso: { x: -18, y: 2, s: 0.95, r: -6 }, back: { w: 1.14, r: 5 }, tail: { r: -14 }, breath: { x: -14, s: 1.55, r: 4 } }), at(0.44, "out", { torso: { x: -20, y: 2, s: 0.96, r: -7 }, back: { w: 1.1, r: 3 }, tail: { r: -8 }, breath: { x: -26, s: 1.7, r: 6 } }), at(0.72, "both", { torso: { x: -7, r: -2 }, breath: { x: -8, s: 1.1 } }), at(0.95, "both", {}) ] },
    /** 頭を低く下げて、頭突き */
    butt: { len: 0.95, hit: 0.32, lag: { tail: 0.08, wool1: 0.03, wool2: 0.03, wool3: 0.05, wool4: 0.02, wool5: 0.05, wool6: 0.02 }, keys: [
        at(0.16, "out", { torso: { x: 14, y: 4, r: 4 }, head: { r: -12 }, tail: { r: 12 } }), at(0.31, "in", { torso: { x: -44, y: 1, r: -6 }, head: { r: -22 }, tail: { r: -16 }, handL: step(-52, -6), handR: step(-42, -12), footL: step(-14, -2), footR: step(-10, -4) }), at(0.42, "out", { torso: { x: -46, y: 3, r: -4 }, head: { r: -10 }, tail: { r: -6 }, handL: step(-50), handR: step(-42), footL: step(-18), footR: step(-16) }), at(0.7, "both", { torso: { x: -18, y: 2, r: -1 }, head: { r: -4 }, handL: step(-24, -8), handR: step(-18, -4), footL: step(-8), footR: step(-7, -3) }), at(0.95, "both", {}) ] },
    /** 茎をしならせて、つるでむち打つ */
    lash: { len: 0.95, hit: 0.32, lag: { head: 0.02, petals: 0.04, armR: 0.03, puff: 0.05 }, keys: [
        at(0.16, "out", { torso: { r: 11 }, head: { r: 9 }, petals: { s: 0.94 }, armL: { r: 46 }, armR: { r: -14 } }), at(0.31, "in", { torso: { x: -8, r: -15 }, head: { r: -10 }, petals: { s: 1.06 }, armL: { r: -2, s: 1.5 }, armR: { r: 18 }, puff: { x: 8 } }), at(0.42, "out", { torso: { x: -8, r: -16 }, head: { r: -8 }, petals: { s: 1.04 }, armL: { r: -8, s: 1.45 }, armR: { r: 14 } }), at(0.72, "both", { torso: { x: -3, r: -4 }, head: { r: -2 }, armL: { r: 4, s: 1.12 }, armR: { r: 4 } }), at(0.95, "both", {}) ] },
    /** 長い口で、ちくりと刺す */
    jab: { len: 0.95, hit: 0.32, lag: { head: 0.015 }, keys: [
        at(0.16, "out", { torso: { x: 12, y: -12, r: 10 }, head: { r: 12 }, wingL: { r: 18 }, wingR: { r: -16 }, wingL2: { r: 12 }, wingR2: { r: -12 }, legL1: step(-6, -26) }), at(0.31, "in", { torso: { x: -34, y: 8, r: -12 }, head: { r: -10 }, wingL: { r: -10 }, wingR: { r: 10 }, legL1: step(-34), legL2: step(-20), legR1: step(-10) }), at(0.42, "out", { torso: { x: -34, y: 7, r: -10 }, head: { r: -14 }, wingL: { r: 6 }, wingR: { r: -6 }, legL1: step(-34), legL2: step(-20), legR1: step(-10) }), at(0.7, "both", { torso: { x: -12, y: 2, r: -3 }, head: { r: -3 }, legL1: step(-14, -10), legL2: step(-9, -6), legR1: step(-4, -4) }), at(0.95, "both", {}) ] },
    /** 糸を通した長い針で、突く */
    needle: { len: 0.95, hit: 0.32, lag: { head: 0.02, thread: 0.03 }, keys: [
        at(0.16, "out", { torso: { x: 10, y: -4, r: 5 }, head: { r: 8 }, armL: { r: 24 }, itemL: { to: 150 }, thread: { r: 10 }, legL1: step(-4, -20) }), at(0.31, "in", { torso: { x: -30, y: 5, r: -6 }, head: { r: -10 }, armL: { r: -14 }, itemL: { to: 186, x: -14 }, thread: { r: -14 }, legL1: step(-28), legL2: step(-16) }), at(0.42, "out", { torso: { x: -30, y: 5, r: -6 }, head: { r: -8 }, armL: { r: -16 }, itemL: { to: 188, x: -14 }, thread: { r: -10 }, legL1: step(-28), legL2: step(-16) }), at(0.7, "both", { torso: { x: -11, y: 1, r: -2 }, head: { r: -3 }, armL: { r: -4 }, legL1: step(-13, -10), legL2: step(-7, -6) }), at(0.95, "both", {}) ] },
    /** ふんばって、前足で玉を押し出す */
    push: { len: 0.95, hit: 0.32, lag: {}, keys: [
        at(0.16, "out", { torso: { x: 11, y: 3, r: 7 }, legL1: step(8), legR1: step(8), legR2: step(6, -8) }), at(0.31, "in", { torso: { x: -26, y: -3, r: -10 }, legL1: step(-36), legR1: step(-34), legL2: step(-12), legR2: step(-8), legL3: step(-20), legR3: step(-12, -4) }), at(0.43, "out", { torso: { x: -27, y: -2, r: -9 }, legL1: step(-38), legR1: step(-36), legL2: step(-12), legR2: step(-10), legL3: step(-21), legR3: step(-16) }), at(0.7, "both", { torso: { x: -10, r: -3 }, legL1: step(-14), legR1: step(-13), legL2: step(-6, -7), legL3: step(-8), legR3: step(-6, -5) }), at(0.95, "both", {}) ] },
    /** ねじれた角を押しつけて、がりがりと5回掘る */
    drill: { len: 1.15, hit: 0.32, lag: { legs: 0.04, chips: 0.05 }, keys: [
        at(0.16, "out", { torso: { x: 14, r: 9 }, head: { r: 6 } }), at(0.31, "in", { torso: { x: -34, r: -17 }, head: { r: -9, h: 1.12 }, chips: { x: -20, y: -10 } }), at(0.38, "out", { torso: { x: -28, r: -14 }, head: { r: -7, h: 0.88 }, chips: { x: -8, y: 6 } }), at(0.45, "in", { torso: { x: -36, r: -18 }, head: { r: -10, h: 1.12 }, chips: { x: -22, y: -12 } }), at(0.52, "out", { torso: { x: -29, r: -14 }, head: { r: -7, h: 0.88 }, chips: { x: -8, y: 6 } }), at(0.59, "in", { torso: { x: -37, r: -18 }, head: { r: -10, h: 1.12 }, chips: { x: -22, y: -12 } }), at(0.66, "out", { torso: { x: -30, r: -14 }, head: { r: -7, h: 0.88 } }), at(0.73, "in", { torso: { x: -36, r: -17 }, head: { r: -9, h: 1.1 } }), at(1.15, "both", {}) ] },
    /** 大きな盾を前へ出して、押しのける。盾は立てたまま */
    shove: { len: 0.95, hit: 0.32, lag: { head: 0.02 }, keys: [
        at(0.16, "out", { torso: { x: 9, y: 1, r: 7 }, head: { r: -5 }, armL: { r: -16 }, itemL: { r: 9 }, armR: { r: -8 }, itemR: { y: -4 }, footL: step(-10, -9) }), at(0.31, "in", { torso: { x: -24, y: 0, r: -11 }, head: { r: 8 }, armL: { to: 172 }, foreL: { to: 188 }, itemL: { r: -28 }, armR: { r: 0 }, itemR: { y: -14, r: 6 }, footL: step(-22) }), at(0.43, "out", { torso: { x: -24, y: 1, r: -12 }, head: { r: 9 }, armL: { to: 171 }, foreL: { to: 186 }, itemL: { r: -25 }, armR: { r: 1 }, itemR: { y: -14, r: 6 }, footL: step(-22) }), at(0.7, "both", { torso: { x: -9, y: 0, r: -4 }, head: { r: 2 }, armL: { r: 9 }, itemL: { r: -6 }, footL: step(-12, -6) }), at(0.95, "both", {}) ] },
    /** 荷物から取り出した物を、ほうり投げる */
    toss: { len: 0.95, hit: 0.32, lag: { foreR: 0.02, head: 0.02, box: 0.05, tools: 0.06, lamp: 0.08 }, keys: [
        at(0.13, "out", { torso: { x: 6, y: 2, r: 7 }, head: { r: 6 }, armR: { to: 350 }, foreR: { to: 285 }, box: { y: -6, r: -5 }, tools: { r: 4 } }), at(0.24, "in", { torso: { x: -12, y: 6, r: -12 }, head: { r: 6 }, armR: { to: 150 }, foreR: { to: 190 }, box: { r: 3 }, tools: { r: -4 }, lamp: { r: 14 }, footL: step(-12) }), at(0.42, "out", { torso: { x: -13, y: 7, r: -13 }, head: { r: 7 }, armR: { to: 140 }, foreR: { to: 176 }, box: { r: 2 }, footL: step(-12) }), at(0.72, "both", { torso: { x: -5, y: 2, r: -4 }, armR: { r: 14 }, footL: step(-5, -4) }), at(0.95, "both", {}) ] },
    /** 左手ののみを、打ちつけて刻む */
    carve: { len: 0.95, hit: 0.32, lag: FAST, keys: [
        at(0.16, "out", { torso: { x: 9, y: 2, r: 9 }, head: { r: -6 }, armL: { r: 32 }, foreL: { r: 26 }, armR: { r: 8 }, footL: step(-8, -8) }), at(0.31, "in", { torso: { x: -26, y: 9, r: -13 }, head: { r: 9 }, armL: { to: 158 }, foreL: { to: 176 }, itemL: { to: 190 }, armR: { r: -14 }, back: { r: 8 }, footL: step(-24) }), at(0.43, "out", { torso: { x: -26, y: 10, r: -14 }, head: { r: 10 }, armL: { to: 156 }, foreL: { to: 170 }, itemL: { to: 186 }, armR: { r: -14 }, back: { r: 3 }, footL: step(-24) }), at(0.7, "both", { torso: { x: -9, y: 3, r: -5 }, head: { r: 3 }, armL: { r: 6 }, foreL: { r: -10 }, footL: step(-10, -6) }), at(0.95, "both", {}) ] },
    /** 体ごとふり向くように、棺のふちで打つ。ふたの板は、横から見た細い絵なので動かさない（広げると、やぶれて見える） */
    lidslap: { len: 0.95, hit: 0.32, lag: { head: 0.02, inner: 0.02, chain: 0.05, foreL: 0.02, foreR: 0.03 }, keys: [
        at(0.16, "out", { torso: { x: 10, y: 2, r: 11 }, head: { r: 6 }, inner: { r: 3 }, armL: { r: 26 }, foreL: { r: 16 }, armR: { r: -16 }, footL: step(-8, -7) }), at(0.31, "in", { torso: { x: -24, y: 5, r: -17 }, head: { r: -9 }, inner: { r: -4 }, armL: { to: 176 }, foreL: { to: 190 }, armR: { r: 20 }, foreR: { r: 12 }, chain: { r: -14 }, footL: step(-24) }), at(0.43, "out", { torso: { x: -24, y: 6, r: -18 }, head: { r: -7 }, inner: { r: -3 }, armL: { to: 174 }, foreL: { to: 184 }, armR: { r: 18 }, foreR: { r: 10 }, chain: { r: 8 }, footL: step(-24) }), at(0.7, "both", { torso: { x: -10, y: 2, r: -6 }, head: { r: -2 }, armL: { r: -4 }, armR: { r: 6 }, footL: step(-10, -5) }), at(0.95, "both", {}) ] },
    /** 左手のくさりを、横なぐりにふる */
    chainlash: { len: 0.95, hit: 0.32, lag: { foreL: 0.02, itemL: 0.03, head: 0.03, itemR: 0.06, chains: 0.03 }, keys: [
        at(0.16, "out", { torso: { x: 8, y: 3, r: 9 }, head: { r: -4 }, armL: { r: -42 }, foreL: { r: -18 }, itemL: { r: -30 }, armR: { r: 6 }, footL: step(-8, -8) }), at(0.31, "in", { torso: { x: -28, y: 7, r: -13 }, head: { r: 8 }, armL: { to: 172 }, foreL: { to: 196 }, itemL: { to: 188, s: 1.5 }, armR: { r: -12 }, footL: step(-24) }), at(0.43, "out", { torso: { x: -28, y: 8, r: -14 }, head: { r: 9 }, armL: { to: 178 }, foreL: { to: 206 }, itemL: { to: 206, s: 1.4 }, armR: { r: -12 }, footL: step(-24) }), at(0.7, "both", { torso: { x: -10, y: 3, r: -5 }, head: { r: 2 }, armL: { r: 12 }, itemL: { r: 10 }, footL: step(-10, -6) }), at(0.95, "both", {}) ] },
    /** シャベルで、土ごとすくい上げてなぐる */
    dig: { len: 0.95, hit: 0.32, lag: { foreR: 0.02, itemR: 0.02, head: 0.02, lamp: 0.07, foreL: 0.03 }, keys: [
        at(0.15, "out", { torso: { x: 6, y: 3, r: 5 }, head: { r: -5 }, armR: { r: -8 }, foreR: { r: 4 }, itemR: { r: 5 }, armL: { r: 8 }, footL: step(-8, -7) }), at(0.31, "in", { torso: { x: -26, y: 5, r: -12 }, head: { r: 8 }, armR: { r: 26 }, foreR: { r: 12 }, itemR: { to: 196 }, armL: { r: 18 }, lamp: { r: 16 }, footL: step(-22) }), at(0.43, "out", { torso: { x: -26, y: 5, r: -12 }, head: { r: 8 }, armR: { r: 28 }, foreR: { r: 14 }, itemR: { to: 208 }, armL: { r: 18 }, lamp: { r: -8 }, footL: step(-22) }), at(0.7, "both", { torso: { x: -9, y: 2, r: -4 }, head: { r: 2 }, armR: { r: 8 }, itemR: { r: 16 }, footL: step(-9, -5) }), at(0.95, "both", {}) ] },
    /** 走りこんで、牙でつき上げる */
    tusk: { len: 0.95, hit: 0.32, lag: { tail: 0.08, mane: 0.03 }, keys: [
        at(0.16, "out", { torso: { x: 16, y: 5, r: 3 }, head: { r: -8 }, tail: { r: 14 } }), at(0.31, "in", { torso: { x: -52, y: 4, r: -5 }, head: { r: -14 }, tail: { r: -16 }, handL: step(-60, -6), handR: step(-48, -12), footL: step(-20, -2), footR: step(-14, -4) }), at(0.4, "out", { torso: { x: -56, y: -2, r: 3 }, head: { r: 18 }, tail: { r: -6 }, mane: { r: 3 }, handL: step(-58), handR: step(-50), footL: step(-26), footR: step(-22) }), at(0.7, "both", { torso: { x: -22, y: 2 }, head: { r: 4 }, handL: step(-28, -8), handR: step(-22, -4), footL: step(-10), footR: step(-9, -3) }), at(0.95, "both", {}) ] },
    /** 羽をひろげて飛びかかり、くちばしでつつく */
    peck: { len: 0.95, hit: 0.32, lag: { foreL: 0.03, foreR: 0.03, tail: 0.05 }, keys: [
        at(0.15, "out", { torso: { x: 9, y: -4, r: 12 }, head: { r: 18 }, armL: { r: 16 }, foreL: { r: 12 }, armR: { r: -12 }, foreR: { r: -10 } }), at(0.31, "in", { root: { x: -40, y: -10 }, torso: { x: -8, y: 2, r: -24 }, head: { r: -26 }, armL: { r: -14 }, foreL: { r: -18 }, armR: { r: 16 }, foreR: { r: 20 }, tail: { r: 14 } }), at(0.42, "out", { root: { x: -42, y: -4 }, torso: { x: -8, y: 3, r: -22 }, head: { r: -14 }, armL: { r: 8 }, foreL: { r: 4 }, armR: { r: -6 }, foreR: { r: -4 } }), at(0.7, "both", { root: { x: -16, y: -8 }, torso: { r: -5 }, head: { r: 2 }, armL: { r: -8 }, armR: { r: 8 } }), at(0.95, "both", {}) ] },
    /** 重い体で、のそのそと押す */
    nudge: { len: 1.15, hit: 0.34, lag: { head: 0.02, moss: 0.05 }, keys: [
        at(0.18, "out", { torso: { x: 7, y: 2, r: 3 }, head: { x: 10, s: 0.94 }, handL: step(-8, -7) }), at(0.34, "in", { torso: { x: -20, y: 1, r: -4 }, head: { x: -12, r: -6, s: 1.05 }, handL: step(-24), handR: step(-8, -4) }), at(0.5, "out", { torso: { x: -23, y: 2, r: -4 }, head: { x: -10, r: -4, s: 1.04 }, handL: step(-24), handR: step(-14) }), at(0.84, "both", { torso: { x: -8, y: 1, r: -1 }, head: { x: -3 }, handL: step(-10, -6), handR: step(-6, -4) }), at(1.15, "both", {}) ] },
    /** 頭の灯りを、ゆらりとふる */
    sway: { len: 1.05, hit: 0.32, lag: { lamp: 0.05, tail: 0.05, armR: 0.04, armL: 0.04 }, keys: [
        at(0.16, "out", { torso: { x: 8, y: -4, r: 5 }, rod: { r: 20 }, lamp: { r: 14 }, tail: { r: -10 } }), at(0.31, "in", { torso: { x: -16, y: 3, r: -6 }, rod: { r: -26 }, lamp: { r: -34 }, tail: { r: 14 }, armR: { r: -14 }, armL: { r: 10 } }), at(0.5, "both", { torso: { x: -16, y: 1, r: -5 }, rod: { r: -18 }, lamp: { r: 30 }, tail: { r: 4 }, armR: { r: 8 } }), at(0.78, "both", { torso: { x: -6, r: -1 }, rod: { r: 5 }, lamp: { r: -14 } }), at(1.05, "both", {}) ] },
    /** 長いあばら骨の足をふり上げて、ふみ下ろす */
    stomp: { len: 1, hit: 0.32, lag: { head: 0.02, chest: 0.01, moss: 0.05 }, keys: [
        at(0.16, "out", { torso: { x: 10, y: -4, r: 4 }, head: { r: 7 }, chest: { r: -2 }, lungR: { s: 1.06 }, lungL: { s: 1.06 }, legL1: step(14, -62), legL2: step(2, -10) }), at(0.31, "in", { torso: { x: -20, y: 6, r: -5 }, head: { r: -9 }, chest: { r: 2 }, lungR: { s: 0.94 }, lungL: { s: 0.94 }, legL1: step(-30), legL2: step(-12) }), at(0.44, "out", { torso: { x: -20, y: 7, r: -5 }, head: { r: -7 }, chest: { r: 1 }, legL1: step(-30), legL2: step(-12) }), at(0.74, "both", { torso: { x: -7, y: 2, r: -1.5 }, head: { r: -2 }, legL1: step(-12, -14), legL2: step(-5, -6) }), at(1, "both", {}) ] },
    /** 指揮棒をふる */
    conduct: { len: 1, hit: 0.32, lag: { foreR: 0.02, itemR: 0.03, foreL: 0.03, head: 0.02, back: 0.07, ribR1: 0.02, ribR2: 0.04, ribR3: 0.06, ribR4: 0.08, ribL1: 0.02, ribL2: 0.04, ribL3: 0.06 }, keys: [
        at(0.14, "out", { torso: { x: 4, y: 1, r: 5 }, head: { r: 6 }, armR: { r: -14 }, foreR: { r: 8 }, itemR: { r: 22 }, armL: { r: 14 }, foreL: { r: 10 } }), at(0.28, "in", { torso: { x: -10, y: 5, r: -8 }, head: { r: -4 }, armR: { r: 12 }, foreR: { r: -34 }, itemR: { r: -66 }, armL: { r: -12 }, foreL: { r: -16 }, back: { r: 8 }, footL: step(-10), ribR1: { r: 4 }, ribR2: { r: 5 }, ribR3: { r: 6 }, ribR4: { r: 7 }, ribL1: { r: -4 }, ribL2: { r: -5 }, ribL3: { r: -6 } }), at(0.46, "out", { torso: { x: -10, y: 5, r: -8 }, head: { r: -3 }, armR: { r: 10 }, foreR: { r: -28 }, itemR: { r: -46 }, armL: { r: -8 }, foreL: { r: -8 }, footL: step(-10), ribR1: { r: -2 }, ribR2: { r: -2 }, ribR3: { r: -3 }, ribR4: { r: -3 }, ribL1: { r: 2 }, ribL2: { r: 2 }, ribL3: { r: 3 } }), at(0.76, "both", { torso: { x: -4, y: 2, r: -3 }, foreR: { r: -8 }, itemR: { r: -14 }, footL: step(-5, -4) }), at(1, "both", {}) ] },
    /** 棺をかついだまま、旗ざおを前へ倒して突く */
    flagjab: { len: 0.95, hit: 0.32, lag: { foreL: 0.02, itemL: 0.02, flag: 0.06, head: 0.02 }, keys: [
        at(0.14, "out", { torso: { x: 3, y: 2, r: 2 }, head: { r: 5 }, armL: { r: 10 }, itemL: { r: 10 }, flag: { r: -10 } }), at(0.31, "in", { torso: { x: -9, y: 3, r: -4 }, head: { r: -5 }, armL: { to: 156 }, foreL: { to: 196 }, itemL: { to: 192 }, flag: { r: 40, w: 0.8 }, footR: step(-12) }), at(0.43, "out", { torso: { x: -9, y: 3, r: -4 }, head: { r: -4 }, armL: { to: 158 }, foreL: { to: 194 }, itemL: { to: 190 }, flag: { r: 76, w: 0.8 }, footR: step(-12) }), at(0.7, "both", { torso: { x: -3, y: 1, r: -1 }, armL: { r: 6 }, itemL: { r: -30 }, flag: { r: 20 }, footR: step(-5, -5) }), at(0.95, "both", {}) ] },
    /** 棺をかついだまま、けとばす */
    kick: { len: 0.95, hit: 0.32, lag: { head: 0.02, back: 0.06 }, keys: [
        at(0.16, "out", { torso: { x: 5, y: 2, r: 4 }, head: { r: -4 }, back: { r: -4 }, footL: step(12, -10) }), at(0.31, "in", { torso: { x: -5, y: 1, r: 9 }, head: { r: -8 }, back: { r: 8 }, footL: step(-34, -46) }), at(0.42, "out", { torso: { x: -5, y: 1, r: 9 }, head: { r: -7 }, back: { r: 4 }, footL: step(-35, -44) }), at(0.68, "both", { torso: { x: -3, y: 3, r: 2 }, footL: step(-14, -10) }), at(0.95, "both", {}) ] },
    /** 棺の中から、みどりの息をはく */
    exhale: { len: 1.1, hit: 0.32, lag: { head: 0.02, foreL: 0.03, cloak: 0.03 }, keys: [
        at(0.15, "out", { torso: { x: 4, h: 1.03, r: 4 }, head: { r: 10 }, armL: { r: 14 }, foreL: { r: 10 }, fire: { s: 1.3 }, wisp: { h: 0.8 } }), at(0.28, "in", { torso: { x: -8, r: -7 }, head: { r: -9, s: 1.05 }, armL: { r: -8 }, foreL: { r: -10 }, armR: { r: 5 }, foreR: { r: -5 }, fire: { s: 0.8 }, wisp: { h: 1.5 } }), at(0.56, "out", { torso: { x: -8, r: -7 }, head: { r: -7, s: 1.05 }, armL: { r: -6 }, foreL: { r: -6 }, armR: { r: 5 }, foreR: { r: -5 }, fire: { s: 0.9 }, wisp: { h: 1.35 } }), at(1.1, "both", {}) ] },
};
