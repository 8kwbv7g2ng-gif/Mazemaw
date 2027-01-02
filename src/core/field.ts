// 戦いの場を読む、小さな道具。battle.ts（戦いの流れ）と traits.ts（敵の強み）の両方が使うので、分けてある（互いに読み込み合わないように）
import floors from "../../data/floors.json";
import type { Battle, Bleed, Foe, PlayerBattle, Pst } from "./battle";
import { passiveSum } from "./passives";

export const isUp = (b: Battle, p: number): boolean => b.hp[p] !== undefined && b.hp[p] > 0 && !b.down.includes(p);
/** 戦える人（入っていて、倒れていない） */
export const alive = (b: Battle): number[] => b.ps.filter(p => isUp(b, p));

// ---- 敵が複数のとき：0 が1体目（Battle.enemy）、1以降が Battle.mobs ----
export const foeCount = (b: Battle): number => 1 + (b.mobs?.length ?? 0);
export const foeHp = (b: Battle, i: number): Foe => (i === 0 ? b.enemy : (b.mobs as Foe[])[i - 1] as Foe);
/** 出血・毒・弱体・しびれ・刻印の入れもの（1体目は Battle 自身） */
export const foeSt = (b: Battle, i: number): { bleed?: Bleed[]; poison?: number; weak?: number; stun?: number; vuln?: number; vulnNext?: number; curse?: number } => (i === 0 ? b : (b.mobs as Foe[])[i - 1] as Foe);
export const allFoes = (b: Battle): number[] => Array.from({ length: foeCount(b) }, (_, i) => i);
export const liveFoes = (b: Battle): number[] => allFoes(b).filter(i => foeHp(b, i).hp > 0);
export const defeated = (b: Battle): boolean => liveFoes(b).length === 0;
/** 敵ごとの残り体力（倒れた敵は0）。前後を比べて、当たった敵を調べるのに使う */
export const foeHps = (b: Battle): number[] => allFoes(b).map(i => Math.max(0, foeHp(b, i).hp));
/** 敵全員の残り体力の合計 */
export const totalFoeHp = (b: Battle): number => foeHps(b).reduce((n, x) => n + x, 0);

// ---- 人の側 ----
/** 戦いの中での体力の上限（パッシブ・イベント・「体を張る」で変わる） */
export const maxHpIn = (b: Battle, p: number): number => floors.player.hp + (b.hpPlus?.[p] ?? 0) + (b.st[p]?.pst?.maxUp ?? 0) + passiveSum(b.st[p]?.pas, "hpMax");
/** 体力が半分以下か */
export const isLow = (b: Battle, p: number): boolean => (b.hp[p] ?? 0) * 2 <= maxHpIn(b, p);
export const newPst = (a0 = 0, coin = 0): Pst => ({ turn: 0, a0, coin, atk: 0, atkAll: 0, buf: 0, used: [], tu: [], arm: [], lost: 0, rage: 0, carried: 0, soak: 0, nextBlock: 0, nextDraw: 0, streak: 0, missed: false, hitAtk: 0 });
export const pstOf = (s: PlayerBattle): Pst => (s.pst = s.pst ?? newPst());
/** いま持っているコイン（この操作で増えた・払った・ぬすまれた分も入れる） */
export const coinNow = (b: Battle, p: number): number => Math.max(0, (b.st[p]?.pst?.coin ?? 0) + (b.coinGain?.[p] ?? 0));
/** カードなどで自分の体力を減らす（1は残る）。減った量を返す */
export function loseHp(b: Battle, p: number, n: number): number
{
    const before = b.hp[p] ?? 0, after = Math.max(1, before - n);
    b.hp[p] = after;
    const lost = Math.max(0, before - after), s = b.st[p];
    if (s) pstOf(s).lost += lost;
    return lost;
}
