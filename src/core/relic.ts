import relics from "../../data/relics.json";

/**
 * レリック：持っているだけで、ずっと効く（常時発動）。キャラ専用と共通がある（いまは共通だけ。キャラは Issue #36・#37）。
 * 効果の種類：startBlock＝戦闘のはじめの守り／atkPlus＝攻撃のダメージ＋／winCoin＝戦いに勝ったときのコイン＋／restPlus＝休憩の回復＋／chestCoin＝宝箱でコイン＋／shopDiscount＝商人の値引き（％）／defPlus＝守り＋／firstEnergy＝最初の番のエネルギー＋／winHeal＝勝ったときの回復／trapHalf＝罠のダメージを減らす（％）／noDot＝継続ダメージを受けない／（restPlus）
 * 数値・名前は仮の見本（data/relics.json）。種類と効果は、カードと一緒に決める。
 */
export type RelicEffect = "startBlock" | "atkPlus" | "winCoin" | "restPlus" | "chestCoin" | "shopDiscount" | "defPlus" | "firstEnergy" | "winHeal" | "trapHalf" | "noDot";
export interface RelicDef { id: string; name: string; price: number; owner: string | null; effect: RelicEffect; amount: number; text: string }

export const RELICS: readonly RelicDef[] = relics.relics as RelicDef[];
/** 戦いに勝ったとき、レリックが落ちる確率（％）。めったに落ちない「レアドロップ」にする */
export const RELIC_DROP_PERCENT: number = relics.dropPercent;
export const relicDef = (id: string): RelicDef | undefined => RELICS.find(r => r.id === id);

/** 持っているレリックの、その効果の合計 */
export function relicSum(owned: readonly string[], effect: RelicEffect): number
{
    let n = 0;
    for (const id of owned) { const d = relicDef(id); if (d && d.effect === effect) n += d.amount; }
    return n;
}
