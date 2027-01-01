// 20人の動きの、何秒に、どの音を鳴らすか。鳴らすのは sfx.ts、音を作るのは tools/make-sfx.py。
// ここは document や音の機能に頼らない（テストで確かめられるように）。
import { type Prefs, RANGE_MAX } from "./settings";
import table from "./sfx/sfx.json";

export type Sound = keyof typeof table;
/** [動きの中の秒, 音, 大きさ（書かなければ 1）, 高さ（1.2 なら高く、0.8 なら低く）]。秒には、音の頭ではなく、いちばん大きい所（SOUNDS の at）を合わせる */
export type Cue = readonly [number, Sound, number?, number?];

/** 音ごとの数字。first＝音の頭、at＝動きに合わせる所、len＝長さ（どれも秒）、v＝中身のしるし（tools/make-sfx.py が書く） */
export const SOUNDS: Readonly<Record<Sound, { first: number; at: number; len: number; v: string }>> = table;

/** まともに受けた音。大きい人は低く、小さい人は高く */
const ouch = (rate = 1): Cue => [0.05, "hurt", 1, rate];
const steps = (times: readonly number[], vol = 0.8, rate = 1): Cue[] => times.map(t => [t, "step", vol, rate]);

/**
 * 人 → 動き → 音。秒は、動きの数字（Tools/pose-guides/all20/src/moves/ の手足の速さ・足の着く所）と、光の出る所（acts/）から決めた。仮。
 * 待機には付けない（ずっと続くので、うるさくなる）。人の声は使わない。
 * 同じ「斬る」でも、軽い人は高く、重い人は低くして、だれの動きか、音だけでも分かるようにする
 */
export const CUES: Readonly<Record<string, Readonly<Record<string, readonly Cue[]>>>> = {
    kiri: {
        attack: [[0.27, "swish"], [0.31, "slash", 0.9, 1.15], [0.49, "swish", 1, 1.1], [0.53, "slash", 1, 1.28], ...steps([0.12, 0.91])],
        magic: [[0.12, "smoke", 0.8, 1.2], [0.38, "slash", 0.7, 1.2], [0.52, "slash", 0.75, 1.32], [0.66, "slash", 0.8, 1.22], [0.88, "cleave", 0.8, 1.3]],
        guard: [[0.1, "draw", 1, 1.2], [0.21, "clang", 1, 1.15], [0.51, "swish", 0.5]],
        damage: [ouch(1.05), ...steps([0.17])],
        special: [[0.2, "shadow"], [0.25, "swing", 0.8], [0.44, "shine", 0.7, 0.9], ...steps([1.05], 0.6)],
        revive: [ouch(1.05), [0.46, "step"], [0.72, "shadow", 1, 0.8], [1.32, "shine", 0.9, 0.7], [1.62, "shadow", 1, 1.1], ...steps([2.81], 0.6)],
    },
    zakuro: {
        attack: [[0.31, "heave", 0.9, 1.1], [0.34, "cleave", 1, 1.12], [0.54, "swing", 0.6, 0.8], ...steps([0.97], 0.7)],
        magic: [[0.22, "swing", 0.7, 0.9], [0.4, "swing", 0.8, 1.05], [0.56, "heave", 1, 1.1], [0.8, "slash", 1, 0.85], [0.8, "bolt", 0.8, 0.75], ...steps([1.19], 0.6)],
        guard: [[0.14, "swing", 0.5, 0.9], [0.27, "clang", 1, 0.85], [0.42, "draw", 0.7, 0.8]],
        damage: [ouch(), ...steps([0.22])],
        special: [[0.35, "stomp", 0.9], [0.35, "clang", 0.45, 0.7], [0.5, "dark"], [1.16, "swing", 0.6, 0.9], [1.58, "heave"], [1.62, "cleave", 1.05], ...steps([2.2], 0.6)],
        revive: [ouch(), [0.5, "fall"], [0.53, "clang", 0.4, 0.7], [1.3, "heal", 0.6, 0.85], [1.64, "cloth"], ...steps([2.31, 2.87]), [3.12, "swing", 0.6, 0.9]],
    },
    kanna: {
        attack: [[0.06, "draw", 0.6, 0.7], [0.31, "heave", 1, 0.95], [0.34, "cleave", 1, 0.95], [0.7, "heave", 0.6, 0.85], [0.74, "slam", 0.8]],
        magic: [[0.08, "charge", 0.8, 1.35], [0.44, "dark", 0.8, 1.15], [0.62, "quake"], [0.98, "quake", 0.75, 0.85]],
        guard: [[0.18, "heave", 0.5], [0.2, "slam", 0.7], [0.3, "clang", 1, 0.72]],
        damage: [ouch(1.1), ...steps([0.78], 0.7)],
        special: [[0.06, "heart", 0.8], [0.38, "heart"], [0.66, "blast", 0.9, 0.9], [0.85, "dark", 0.9, 0.9], [1.56, "heave", 1, 0.9], [1.6, "roar", 0.8], [2.68, "swing", 0.6, 0.7]],
        revive: [ouch(1.1), [0.36, "clang", 0.5, 0.6], [0.38, "fall", 0.9], [1.62, "heart", 1.1], [2.02, "heart", 1.2], [2.2, "charge", 0.9, 0.95], [3, "roar", 0.75, 1.1], [3.3, "swing", 0.7, 0.8], [3.44, "clang", 0.6, 0.8]],
    },
    zanku: {
        attack: [[0.16, "heave", 0.6, 0.9], [0.42, "heave", 1, 0.85], [0.46, "cleave", 1, 0.85], [0.47, "slam", 0.9, 0.9], ...steps([1.18], 0.9, 0.85)],
        magic: [[0.28, "slam", 0.7], [0.42, "roar"], [0.68, "blast", 0.9, 0.85]],
        guard: [[0.12, "swing", 0.5, 0.8], [0.27, "bash", 0.9, 0.85], [0.63, "flap", 0.7, 0.9]],
        damage: [ouch(0.82)],
        special: [[0.4, "roar"], [0.81, "heave", 0.7, 0.9], [0.99, "heave", 1, 0.85], [1.02, "cleave", 0.9, 0.95], [1.2, "cleave", 0.95, 0.88], [1.63, "heave", 1, 0.8], [1.66, "cleave", 1, 0.8], [1.67, "quake"], ...steps([2.44], 0.9, 0.85)],
        revive: [ouch(0.82), [0.52, "fall", 1, 0.85], [1.35, "heal", 0.5, 0.75], [2.47, "step", 1, 0.8], [2.72, "roar", 1, 0.95]],
    },
    noa: {
        attack: [[0.44, "swing", 0.7, 0.8], [0.46, "bash", 1, 0.95], [0.8, "flap", 0.6, 0.9], [1.05, "heave", 1, 0.95], [1.08, "cleave", 1, 0.95], ...steps([1.82, 2.02], 0.9, 0.85)],
        magic: [[0.42, "heave", 0.6], [0.45, "slam"], [0.45, "ring", 0.5, 0.8], [0.64, "beam"], ...steps([1.64], 0.7, 0.85)],
        guard: [[0.17, "swing", 0.5, 0.8], [0.27, "block", 1, 0.9], ...steps([1.07], 0.7, 0.85)],
        damage: [ouch(0.88), [0.07, "clang", 0.45, 0.72], ...steps([0.38], 0.9, 0.85)],
        special: [[0.24, "slam", 0.9], [0.3, "barrier", 1, 0.9], [0.66, "block"], [0.66, "bolt", 0.6, 0.7], [0.86, "block", 1, 1.08], [1.08, "block", 1, 0.95], ...steps([1.82], 0.7, 0.85)],
        revive: [ouch(0.88), [1.3, "clang", 0.7, 0.6], [1.32, "stomp", 0.6], [1.85, "heal", 0.6, 0.85], [2.2, "shine", 1, 0.8], [2.71, "swing", 0.7, 0.85], [3.46, "tink", 1, 0.8]],
    },
    dario: {
        attack: [[0.28, "heave", 0.9, 1.1], [0.31, "bash"], ...steps([0.92])],
        magic: [[0.24, "swing", 0.8, 0.9], [0.27, "ring"], [0.58, "blast", 0.8, 1.05]],
        guard: [[0.13, "swing", 0.6, 0.85], [0.27, "block"], [0.42, "block", 0.6, 1.15]],
        damage: [ouch(), [0.5, "stomp"], [0.72, "stomp", 1, 0.94]],
        special: [[0.27, "block"], [0.33, "charge", 0.9, 1.35], [0.93, "heave"], [0.96, "bash"], [0.97, "blast"], [1.06, "slam", 0.6], ...steps([1.81])],
        revive: [ouch(), [0.5, "fall"], [0.52, "block", 0.5, 0.8], [1.05, "heal", 0.5, 0.9], [1.33, "wood", 1, 0.9], ...steps([1.83, 2.16]), [2.78, "roar", 0.8, 1.15], [3.36, "stomp"], [3.64, "ring", 0.8], [3.9, "ring", 0.9, 1.08]],
    },
    berta: {
        attack: [[0.27, "swing", 0.8, 1.05], [0.29, "stab"], [0.49, "swish", 0.6, 0.9], ...steps([0.72], 0.7)],
        magic: [[0.33, "shine"], [0.67, "swing", 0.8], [0.72, "beam"]],
        guard: [[0.12, "cloth"], [0.27, "block", 1, 1.06]],
        damage: [ouch(1.05), [0.06, "block", 0.55], ...steps([0.22])],
        special: [[0.34, "barrier", 1, 1.1], [1.02, "block"], [1.02, "bolt", 0.7, 0.85], [1.1, "shine", 0.8]],
        revive: [ouch(1.05), [0.28, "step"], [0.52, "fall", 0.8, 1.1], [1.2, "heal", 0.7], [1.99, "wood"], ...steps([2.25, 2.58]), [2.95, "flap", 0.8]],
    },
    rei: {
        attack: [[0.28, "swish", 1, 0.9], [0.3, "punch"], [0.36, "wind", 0.8, 1.3], ...steps([0.86], 0.7)],
        magic: [[0.36, "wind", 0.9, 0.9], [0.6, "swing", 0.7, 0.9], [0.84, "blast", 0.5, 1.35], [0.86, "wind", 1, 1.25]],
        guard: [[0.27, "punch", 0.7, 1.1], [0.55, "wind"], [1.25, "shine", 0.7, 0.9]],
        damage: [ouch(), [0.2, "cloth", 1, 0.9], ...steps([0.63])],
        special: [[0.26, "swish"], [0.5, "wind", 1, 1.1], [0.76, "heave", 0.8, 1.1], [0.9, "blast", 0.9, 1.1]],
        revive: [ouch(), [0.5, "fall"], [1.15, "heal", 0.6, 0.95], [2.04, "swing", 0.8], ...steps([2.21, 2.33], 1)],
    },
    vio: {
        attack: [[0.14, "paper"], [0.33, "beam"], ...steps([1.19], 0.7)],
        magic: [[0.12, "cast", 0.8, 1.3], [0.58, "swish"], [0.72, "bolt"], [0.8, "bolt", 0.9, 1.12], [0.9, "bolt", 1, 1.26], ...steps([1.27], 0.6)],
        guard: [[0.14, "paper", 0.8, 0.85], [0.62, "punch", 0.8, 0.85], [0.62, "block", 0.35, 0.8]],
        damage: [ouch(), ...steps([0.26]), [0.32, "cloth"]],
        special: [[0.42, "cast"], [0.8, "shine"], [1.22, "swing", 0.7], [1.24, "beam", 0.9, 1.1], ...steps([2.03], 0.6)],
        revive: [ouch(), [0.74, "step"], [1.33, "fall"], [1.75, "heal", 0.8], [3.29, "tink", 0.7, 1.2], [3.72, "cloth"], ...steps([3.83, 4.42])],
    },
    kuroe: {
        attack: [[0.07, "shine", 0.8, 1.1], [0.22, "swish", 0.8, 1.1], [0.33, "punch", 0.6, 1.3], [0.33, "star", 1.1]],
        magic: [[0.08, "cast", 0.7, 1.4], [0.56, "star"], [0.65, "star", 1, 1.12], [0.74, "star", 1, 1.26], [0.83, "star", 1, 1.34], [0.94, "star", 1.1, 1.5], [0.94, "blast", 0.55, 1.3]],
        guard: [[0.1, "barrier", 0.9, 1.3], [0.27, "block", 0.5, 1.3], [0.28, "star", 0.9, 0.8], [0.52, "tick"], [0.64, "tick", 0.8], [0.76, "shine", 0.6]],
        damage: [ouch(1.1), ...steps([0.23])],
        // 針の音がだんだん速くなり、ためた時間が星になる
        special: [[0.36, "tick"], [0.58, "tick"], [0.77, "tick"], [0.93, "tick", 1, 1.05], [1.07, "tick", 1, 1.05], [1.19, "tick", 1, 1.1], [1.3, "tick", 1, 1.1], [1.4, "tick", 1, 1.15], [0.45, "cast", 0.7, 0.85], [1.48, "shine"], [1.8, "heal"]],
        revive: [ouch(1.1), [0.7, "fall", 0.9, 1.1], [1.15, "rewind"], [1.3, "tick", 0.8], [1.5, "tick", 0.8], [1.7, "tick", 0.8], [1.9, "tick", 0.8], [2.1, "tick", 0.8], [2.3, "tick", 0.8], [2.65, "shine"]],
    },
    yohan: {
        attack: [[0.24, "swing", 0.9, 0.9], [0.31, "bash", 0.8, 1.15], [0.32, "tink", 0.9, 0.8], ...steps([0.84], 0.7)],
        magic: [[0.23, "swish", 0.9], [0.5, "glass"], [0.62, "smoke", 0.8], [0.75, "bubble", 0.9]],
        guard: [[0.13, "flap"], [0.27, "punch", 0.6, 0.85], [0.45, "smoke", 0.7, 0.9]],
        damage: [ouch(), ...steps([0.23])],
        special: [[0.5, "gulp"], [0.76, "gulp", 0.9, 0.9], [0.95, "bubble", 0.8, 0.8], [1.28, "flap"], [1.36, "smoke", 1.1, 0.85], [1.56, "dark", 0.8], [1.9, "bubble"]],
        revive: [ouch(), [0.52, "fall"], [1.6, "bubble", 0.8, 1.2], [1.95, "gulp"], [2.25, "swing", 0.6, 0.8], [2.32, "stomp", 0.9], ...steps([3.13])],
    },
    tomoe: {
        attack: [[0.06, "draw", 1, 1.1], [0.28, "swish", 1, 0.9], [0.3, "slash", 1.1], ...steps([1.01], 0.7), [1.42, "tink"]],
        magic: [[0.08, "draw", 0.7, 1.3], [0.48, "tink", 1.1], [0.56, "slash", 0.85, 1.1], [0.66, "slash", 0.9, 1.2], [0.78, "slash", 1, 1.05]],
        guard: [[0.13, "cloth", 0.8], [0.27, "wood", 1.1, 1.1], [0.27, "clang", 0.4, 1.1]],
        damage: [ouch(1.05), ...steps([0.2])],
        // 2人の太刀すじ：2つめだけ、弟のクナイのように高い
        special: [[0.1, "draw", 0.9, 1.1], [0.5, "swish"], [0.52, "slash", 0.9], [0.62, "slash", 0.95, 1.22], [0.82, "cleave", 0.8, 1.3], ...steps([1.29], 0.7), [1.88, "tink"]],
        revive: [ouch(1.05), [0.56, "fall", 0.7, 1.1], [1.2, "heal", 0.6], [2.01, "wood", 0.9], ...steps([2.27, 2.63])],
    },
    yuno: {
        attack: [[0.13, "cloth", 0.7], [0.53, "swing", 0.9, 1.05], [0.56, "punch", 0.8, 1.2], [0.56, "wood", 1.1, 1.15], ...steps([1.7], 0.6)],
        magic: [[0.5, "wood"], [0.62, "beam", 1, 1.15], [0.68, "shine", 0.8]],
        guard: [[0.1, "barrier", 1, 1.25], [0.44, "bolt", 1, 0.85], [0.44, "block", 0.35, 1.3]],
        damage: [ouch(1.15), [0.3, "wood", 0.6], ...steps([1.03], 0.5)],
        special: [[0.2, "cast", 0.8, 1.1], [1.05, "shine"], [1.4, "bolt", 0.5, 1.4], [1.76, "heal", 1, 1.1], [2.1, "heal", 0.9, 1.25]],
        revive: [ouch(1.15), [0.42, "wood", 0.7], [0.46, "step"], [0.68, "fall", 0.9, 1.15], [1.62, "shine", 0.9], [1.8, "heal", 0.7, 1.1], [2.5, "cloth", 0.8], [3.25, "wood"], ...steps([3.55, 3.89], 0.7), [4.55, "cloth", 0.7]],
    },
    carlo: {
        attack: [[0.32, "heave", 0.8], [0.33, "bash"], [0.34, "ring", 0.5, 1.15], ...steps([0.92])],
        magic: [[0.36, "flame", 0.7, 1.3], [0.62, "bolt", 0.8, 0.8], [0.77, "bolt", 0.85, 0.9], [0.92, "blast", 0.7, 1.1], [0.95, "flame", 0.8]],
        guard: [[0.13, "swing", 0.6, 0.9], [0.27, "clang", 1, 0.8]],
        damage: [[0.05, "hurt", 0.7], [0.06, "bones", 0.9, 1.1], [0.7, "bone", 1.3, 0.9]],
        special: [[0.33, "slam", 0.6], [0.5, "bell"], [1.2, "flame"], [1.25, "heal", 0.8, 0.8]],
        // 骨がばらばらに落ち、黒い火の中で、足から順にカチカチとはまる
        revive: [[0.05, "hurt", 0.7], [0.13, "bones", 1.2], [0.6, "bones", 0.9, 0.85], [0.6, "fall", 0.5], [1.42, "dark", 1, 0.85], [1.6, "flame", 0.9, 0.8], [1.95, "bone"], [2.1, "bone", 1, 1.1], [2.25, "bone", 1, 0.95], [2.41, "bone", 1, 1.15], [2.62, "bones", 1, 1.15], [3.02, "flap", 1.1, 0.9], [3.34, "swing", 0.5, 0.9]],
    },
    marin: {
        attack: [[0.21, "flute"], [0.34, "bolt", 0.9, 1.2], ...steps([0.76], 0.5)],
        magic: [[0.1, "tune"], [0.62, "star"], [0.8, "star", 1, 1.12], [0.95, "star", 1, 1.26]],
        guard: [[0.27, "splash"], [0.27, "punch", 0.35, 1.2]],
        damage: [ouch(1.15), ...steps([0.17, 0.3], 0.6)],
        // 獣を呼ぶ：1＝狼、2＝鷹、3＝熊（dolls.ts の CALLS）
        special1: [[0.14, "call"], [0.72, "wolf", 0.7], [1.12, "swish", 0.7, 0.8], [1.32, "slash", 1, 0.85], [1.34, "wolf", 0.9, 1.1], ...steps([1.79], 0.6), [2.74, "howl", 0.9]],
        special2: [[0.14, "call"], [0.7, "hawk", 0.7], [1.06, "hawk", 0.8, 1.1], [1.26, "heave", 0.6, 1.4], [1.32, "slash", 1, 1.15], [1.58, "flap", 0.7, 1.25], [2.95, "flap", 0.7, 1.1]],
        special3: [[0.14, "call"], [0.74, "stomp", 0.5, 0.8], [0.88, "stomp", 0.6, 0.8], [1.02, "stomp", 0.7, 0.8], [1.04, "bear"], [1.3, "heave", 0.8, 0.9], [1.32, "slam"], [1.33, "quake", 0.8]],
        revive: [ouch(1.15), [0.56, "fall", 0.8, 1.15], [1.05, "bark", 0.8], [1.22, "bark", 0.8, 1.08], [1.45, "heal", 0.6, 1.1], [2.35, "bark", 0.7, 1.15], [3.18, "cloth", 0.8], ...steps([3.52], 0.6)],
    },
    nero: {
        attack: [[0.12, "swish", 0.7, 0.9], [0.32, "swing", 1, 1.05], [0.34, "punch", 0.6, 1.2], [0.34, "wood", 1.1, 1.2], [0.36, "zap"], [0.72, "whirl", 0.8, 1.15], [1.14, "tink", 0.8, 0.9]],
        magic: [[0.1, "page"], [0.24, "page", 0.8, 1.15], [0.14, "dark", 0.7, 1.3], [0.48, "swish", 0.8], [0.64, "blast", 0.9, 1.05]],
        guard: [[0.08, "page"], [0.1, "barrier", 0.9, 0.85], [0.27, "bolt", 0.9, 0.8], [0.27, "block", 0.4, 1.1]],
        damage: [ouch(1.15), [0.16, "tink", 0.6, 1.3], [1.06, "tink", 0.5, 1.45]],
        special: [[0.2, "heal", 0.8], [1.08, "snap"], [1.1, "dark", 1, 0.9], [1.2, "blast", 0.9, 0.85]],
        revive: [ouch(1.15), [0.54, "fall", 0.8, 1.15], [0.72, "page", 0.7], [1.3, "heal", 0.7, 0.95], ...steps([2.72, 2.96], 0.6), [3.44, "cloth"], [3.7, "cloth", 0.8], [3.92, "page"]],
    },
    jack: {
        attack: [[0.17, "flip", 1.2], [0.33, "bolt"], [0.33, "coin", 1.1], [1.04, "coin", 0.8, 1.15], ...steps([1.02], 0.6)],
        magic: [[0.07, "cloth"], [0.44, "bolt", 0.7, 0.9], [0.5, "cards", 0.8], [0.56, "blast", 0.7, 1.2], [0.56, "coins"], [0.68, "coin", 1, 1.1], [0.82, "coins", 0.8, 1.1], ...steps([1.24], 0.6)],
        guard: [[0.14, "cards", 1.1], [0.3, "punch", 0.4, 1.2], [0.3, "block", 0.6, 1.25], [0.92, "cards", 0.7, 1.2]],
        damage: [ouch(), [0.12, "swish", 0.5], [0.85, "cloth"], [1.14, "cloth", 0.8, 1.1]],
        special: [[0.23, "flip", 1.2], [0.9, "coin"], [1.3, "shine"], [1.47, "swish", 0.8], [1.66, "heave", 0.7, 0.9], [1.72, "drop"], ...steps([2.38], 0.6)],
        revive: [ouch(), [0.58, "fall"], [1.05, "cloth", 0.7], [1.55, "heal", 0.6], [3.07, "swing", 0.6], ...steps([3.17, 3.29], 1), [3.92, "coin", 1, 1.1]],
    },
    tobi: {
        attack: [[0.07, "puppet"], [0.29, "swish"], [0.31, "punch", 1, 1.15], ...steps([0.77], 0.6), [0.86, "puppet", 0.7]],
        magic: [[0.08, "puppet"], [0.16, "cast", 0.5, 1.5], [0.46, "swish"], [0.68, "pop"], [0.9, "cards", 0.6, 1.2]],
        guard: [[0.13, "puppet"], [0.27, "punch", 0.6], [0.27, "wood", 1.1, 1.1], [0.5, "puppet", 0.9, 1.1]],
        damage: [ouch(1.1), [0.2, "puppet"], ...steps([0.48])],
        special: [...steps([0.67, 0.96, 1.23, 1.52], 1.1), [0.69, "puppet", 0.8], [0.98, "puppet", 0.8, 1.1], [1.25, "puppet", 0.8], [1.52, "heal", 0.8, 1.2], [1.55, "shine"], [1.82, "star", 0.7], [2.02, "star", 0.7, 1.2]],
        revive: [ouch(1.1), [0.56, "fall", 0.9, 1.1], [0.6, "puppet"], [1.64, "puppet"], [1.78, "puppet", 1, 1.1], [1.95, "heal", 0.6, 1.2], ...steps([2.39, 2.62])],
    },
    lotta: {
        attack: [[0.07, "coins", 0.5, 1.1], [0.28, "heave", 0.9, 1.1], [0.31, "bash", 0.9, 1.1], [0.31, "coins", 1.1], ...steps([0.92], 0.7)],
        magic: [[0.2, "coins", 0.6, 1.2], [0.4, "swish"], [0.46, "coins", 0.7, 1.15], [0.72, "coin"], [0.8, "coin", 0.9, 1.1], [0.88, "coin", 1, 0.95], [0.97, "coin", 0.9, 1.15], [1.06, "coin"], [1.16, "punch", 0.5], [1.16, "coins", 1.1]],
        guard: [[0.1, "stomp", 0.7, 1.1], [0.27, "block", 0.7, 0.8], [0.29, "coins", 0.6, 1.2]],
        damage: [ouch(1.1), [0.08, "coins", 0.6, 1.1], ...steps([0.21], 0.7), [0.95, "coin", 0.8, 1.2]],
        special: [[0.4, "coins", 1.2], [0.72, "coin"], [0.86, "coin", 0.8, 1.1], [1, "coin", 0.9, 0.95], [1.14, "coin", 0.8, 1.15], [1.3, "coin"], [1.44, "coin", 0.8, 1.1], [1.58, "coin", 0.9], [1.74, "coins", 0.9], [2.3, "shine", 1.1]],
        revive: [ouch(1.1), [0.54, "fall", 0.9, 1.1], [0.78, "coin"], [0.98, "coin", 0.9, 1.08], [1.55, "swish", 0.7], [1.64, "heal", 0.5, 1.2], ...steps([2.43, 2.55], 1), [2.86, "coin", 0.8, 1.15]],
    },
    noel: {
        attack: [[0.06, "card"], [0.22, "swish", 1, 1.15], [0.35, "slash", 0.8, 1.3], [0.35, "bolt", 0.5, 1.3]],
        magic: [[0.08, "cards"], [0.37, "swing", 0.9, 1.1], [0.58, "slash", 0.7, 1.3], [0.7, "slash", 0.7, 1.42], [0.82, "slash", 0.75, 1.25], [0.92, "blast", 0.8, 1.1]],
        guard: [[0.12, "flap", 1, 1.15], [0.27, "punch", 0.5, 1.1], [0.37, "flap", 0.8]],
        damage: [ouch(), ...steps([0.19], 0.7), [0.95, "tink", 0.6, 1.3]],
        // 命を賭ける前の、2回の鼓動。自分を傷つける音は入れない
        special: [[0.06, "heart"], [0.38, "heart", 1.1], [0.5, "dark", 0.7, 1.1], [0.66, "flame", 1.1], [1.04, "swish", 1.1], [1.2, "blast", 1, 0.85], [1.28, "quake", 0.9], ...steps([2.17], 0.7)],
        revive: [ouch(), [0.14, "cards", 0.9], [0.46, "step"], [0.64, "fall"], [2.06, "card", 1.2], [2.2, "shine"], [2.25, "heal", 0.6], ...steps([2.83, 3.14], 0.7)],
    },
};

/** 番の終わりに来る獣1頭：どの獣が、何秒に当たるか（lamp.ts の Comer と同じ形。lamp.ts は画面が要るので、ここでは読まない） */
export interface Visit { kind: string; sec: number }
/** 番の終わりに、呼んである獣が1頭ずつ来て、敵に当たる（マリン）。いつ、どの獣が来るかは、そのつど変わる */
export function herdCues(herd: readonly Visit[]): Cue[]
{
    return herd.flatMap(({ kind, sec }): Cue[] => kind === "wolf" ? [[sec - 0.42, "wolf", 0.6], [sec, "slash", 0.9, 0.85]]
        : kind === "hawk" ? [[sec - 0.34, "hawk", 0.7], [sec, "slash", 0.9, 1.15]]
        : [[sec - 0.3, "bear", 0.7], [sec, "slam", 0.9]]);
}

/** 鳴らす音1つ。start＝鳴らし始める秒、at＝いちばん大きい所が来る秒（どちらも、動きの中の秒） */
export interface Ring { start: number; at: number; name: Sound; vol: number; rate: number }
export const ringsOf = (cues: readonly Cue[]): Ring[] => cues.map(([at, name, vol = 1, rate = 1]) => ({ start: at - (SOUNDS[name].at - SOUNDS[name].first) / rate, at, name, vol, rate }));
/** その人の、その動きの音。herd＝番の終わりに来る獣（マリンの herd のときだけ使う） */
export const ringsFor = (id: string, move: string, herd: readonly Visit[] = []): Ring[] => ringsOf(move === "herd" ? herdCues(herd) : CUES[id]?.[move] ?? []);

/** いま鳴らす音と、まだ先の音に分ける。t＝動きの中の、いまの秒。ahead＝何秒先の分まで鳴らすか。stop＝倒れたまま止まる秒（その先の音は、起き上がるまで待つ） */
export function split(rings: readonly Ring[], t: number, ahead: number, stop: number): { due: Ring[]; later: Ring[] }
{
    const come = (r: Ring): boolean => r.start <= t + ahead && r.at <= stop;
    return { due: rings.filter(come), later: rings.filter(r => !come(r)) };
}
/** 音の、頭から何秒の所から鳴らすか。始めるのが遅れた分だけ頭をとばして、いちばん大きい所を、動きに合わせる。その所も過ぎていたら、とばすのはそこまで（たたく音は、そこを聞かせないと、何の音か分からない） */
export const skipOf = (r: Ring, t: number): number => Math.min(Math.max(0, t - r.start), r.at - r.start) * r.rate;

/** 効果音の大きさ（0〜1）。「全体の音」と「効果音」のかけ算 */
export const seVolume = (p: Prefs): number => (p.master / RANGE_MAX) * (p.se / RANGE_MAX);

/** その人の動きで使う音の名前（先に読んでおくため） */
export function soundsOf(id: string): Sound[]
{
    const all = Object.values(CUES[id] ?? {}).flat().map(c => c[1]);
    return Array.from(new Set<Sound>(id === "marin" ? [...all, ...herdCues(["wolf", "hawk", "bear"].map(kind => ({ kind, sec: 0 }))).map(c => c[1])] : all));
}
