// キリの待機と、くないの3連撃。向きは元の絵（斜め前）のまま。姿勢は、横向きの12枚の絵（kiri-side.webp）とマネキン（index.html）に合わせた。
// 踏み込む足は、当たる瞬間はまだ少し浮かせ、次のこまで着ける（床の上をすべらせないため）
// 数値の書き方は src/client/rigs.ts と同じ。ユーザーがよいと決めたら、そのまま rigs.ts へ移す
import { Ease, Key, Pose, REST, RigSpec } from "../../src/client/rig";
import { KIRI } from "../../src/client/rigs";
import grips from "./grips.json";

const at = (base: Pose) => (t: number, ease: Ease, p: Partial<Pose>): Key =>
    ({ t, ease, p: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v as number) - base[k as keyof Pose]])) });

// 構え：手前の手を腰のくないに添え、奥の手は軽く前へ
const BASE: Pose = { ...REST, hx: 0, hy: 13, pel: 2, lean: 9, twist: -0.1, head: -5, af: 38, afe: -62, afw: 0, ab: -28, abe: -62, abw: 0, ffx: -22, bfx: 20 };
/** 1こま。刃の軌跡の向き（kf・kb）は、手首の向きにそろえる */
const k = (t: number, ease: Ease, p: Partial<Pose>): Key => at(BASE)(t, ease, { ...p, kf: p.afw ?? 0, kb: p.abw ?? 0 });

/** 12場面の名前と説明。t＝秒 */
export const SCENES: [number, string, string][] = [
    [0, "構え", "手前の手をくないに添え、奥の手は前。待機と同じ姿勢"],
    [0.13, "奥の手もくないへ", "腰を落とし、両手でくないを握る"],
    [0.21, "ため", "一瞬だけ止まる。ここで「来る」と分かる"],
    [0.29, "1撃目：斬り上げ", "踏み込みながら抜いて、下から上へ"],
    [0.36, "斬り上げの振り抜き", "手前の手は上へ。奥の手がもう上がり始める"],
    [0.44, "2撃目：斬り下ろし", "奥の手で、上から下へ切り返す"],
    [0.51, "斬り下ろしの振り抜き", "体が沈み、次のばねになる"],
    [0.65, "大きく振りかぶる", "両手のくないを頭の上へ。一番長くためる"],
    [0.73, "3撃目：両手で斬り下ろす", "大きく踏み込んで、重い一撃"],
    [0.77, "振り抜き", "低い姿勢まで一気に落ちる"],
    [0.9, "止め", "振り抜いたまま止まる。見せ場"],
    [1.04, "下がって納める", "後ろへ軽く跳び、くないを腰へ戻す"],
];
export const LEN = 1.2;

const keys: Key[] = [
    k(0.13, "out", { hx: -8, hy: 27, lean: 16, twist: -0.3, head: -9, af: 52, afe: -76, ab: -40, abe: 74, bfx: 24 }),
    k(0.21, "line", { hx: -13, hy: 35, lean: 21, twist: -0.6, head: -13, af: 64, afe: -80, ab: -44, abe: 84, bfx: 24, bfy: -5, held: 0.45 }),
    k(0.22, "line", { hx: -8, hy: 35, lean: 21, twist: -0.4, head: -12, af: 56, afe: -62, ab: -44, abe: 82, bfx: 34, bfy: -9, held: 1 }),
    k(0.29, "in", { hx: 54, hy: 28, pel: 4, lean: 13, twist: 0.8, head: -6, af: -112, afe: -10, afw: -6, ab: -30, abe: 62, abw: -20, bfx: 94, bfy: -8, bfa: -8, ffx: -10, ffa: 20, ffy: -9, held: 1 }),
    k(0.36, "out", { hx: 68, hy: 24, pel: 2, lean: 2, twist: 0.8, head: -7, af: -132, afe: -5, afw: -6, ab: -74, abe: -90, abw: 0, bfx: 94, ffx: -6, ffa: 20, ffy: -6, held: 1 }),
    k(0.44, "in", { hx: 69, hy: 30, pel: 4, lean: 19, twist: -0.5, head: -11, af: 34, afe: -36, afw: -26, ab: -64, abe: -6, abw: 2, bfx: 94, ffx: -4, ffa: 20, ffy: -6, held: 1 }),
    k(0.51, "out", { hx: 68, hy: 48, pel: 7, lean: 25, twist: -0.6, head: -13, af: 46, afe: -40, afw: -30, ab: -50, abe: -8, abw: 4, bfx: 94, ffx: -2, ffa: 28, ffy: -8, held: 1 }),
    k(0.65, "out", { hx: 62, hy: 10, pel: -2, lean: -8, twist: 0.1, head: 3, af: -184, afe: -22, afw: -10, ab: -158, abe: -20, abw: -10, bfx: 94, bfy: -18, bfa: -12, ffx: 0, ffa: 10, ffy: -2, held: 1 }),
    k(0.73, "in", { hx: 88, hy: 34, pel: 6, lean: 24, twist: 0.4, head: -12, af: -72, afe: -6, afw: 2, ab: -76, abe: -4, abw: 2, bfx: 134, bfy: -8, bfa: -6, ffx: 12, ffa: 28, ffy: -8, held: 1 }),
    k(0.77, "out", { hx: 91, hy: 52, pel: 8, lean: 33, twist: 0.4, head: -17, af: -50, afe: -8, afw: 6, ab: -62, abe: -4, abw: 8, bfx: 134, ffx: 14, ffa: 34, ffy: -10, held: 1 }),
    k(0.9, "line", { hx: 92, hy: 54, pel: 8, lean: 34, twist: 0.4, head: -17, af: -47, afe: -9, afw: 7, ab: -59, abe: -5, abw: 9, bfx: 134, ffx: 14, ffa: 34, ffy: -10, held: 1 }),
    k(0.95, "both", { hx: 86, hy: 40, pel: 6, lean: 26, twist: 0.3, head: -13, af: -30, afe: -22, afw: 0, ab: -50, abe: -10, abw: 0, bfx: 130, bfy: -9, bfa: 4, ffx: 14, ffa: 30, ffy: -9, held: 1 }),
    k(1.04, "both", { hx: 34, hy: 10, pel: 0, lean: 8, twist: -0.2, head: -5, af: 46, afe: -72, ab: -36, abe: 66, bfx: 56, bfy: -16, bfa: 10, ffx: -12, ffy: -12, ffa: 14, held: 0 }),
    { t: LEN, ease: "both", p: {} },
];

const flat = { a: [0, 0] as [number, number], b: [40, 0] as [number, number], joints: [], soft: 5 };
const out = (p: Pose): boolean => p.held > 0.5, up = (p: Pose): boolean => p.af + p.afe < -95;      // 手前の手は、肩より上へ上げている間だけ、上げたときの絵にする
const own = Object.fromEntries(grips.parts.flatMap(p => p.a && p.b ? [[p.n, { a: p.a as [number, number], b: p.b as [number, number], joints: [], soft: 5 }]] : []));

export const COMBO: RigSpec = {
    ...KIRI,
    order: ["cloth-a", "cloth-b", "kunai-back", "pelvis", "grip-back", "hand-back", "arm-back", "leg-back", "leg-front", "torso", "sash-r", "sash-l", "bag-front",
        "belt", "bag-strap", "bag-back", "bag-side", "kunai-front", "hair-nape", "head", "lids", "hair-l3", "hair-l2", "hair-l1", "hair-top", "hair-r", "hair-bang", "scarf", "grip-up", "grip-down", "hand-front", "arm-front"],
    chains: { ...KIRI.chains, ...own, "knife-front": flat, "knife-back": flat },
    same: { ...KIRI.same, "kunai-front": "pelvis", "kunai-back": "pelvis" },
    grips: { "grip-up": "hand-front", "grip-down": "hand-front", "grip-back": "hand-back" },
    show: { "hand-front": p => !out(p), "hand-back": p => !out(p), "grip-back": out, "grip-up": p => out(p) && up(p), "grip-down": p => out(p) && !up(p), "kunai-front": p => !out(p), "kunai-back": p => !out(p) },
    base: BASE,
    motions: { attack: { len: LEN, hit: 0.29, ghost: [0.24, 0.34], slash: [{ hand: "front", t: [0.235, 0.36] }, { hand: "back", t: [0.385, 0.51] }, { hand: "front", t: [0.67, 0.77] }, { hand: "back", t: [0.672, 0.772] }], keys } },
};
