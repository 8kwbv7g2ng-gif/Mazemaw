import data from "../../data/enemies.json";
import type { EnemySpec } from "./battle";
import { roundHalfUp } from "./cards";

/** 階ごとの、ふつうの敵の種類（data/enemies.json）。無い階は空（その階は floors.json の solo を使う） */
export const enemiesFor = (floorIndex: number): EnemySpec[] => ((data.floors[floorIndex] ?? []) as unknown as EnemySpec[]);

/** 群れの決まり（data/enemies.json の group）。two・threePercent＝2体・3体になる確率（％）、hpPercent＝1体ずつの体力の割合（％）、two・threeAttackPercent＝2体・3体のときの、1体ずつの攻撃の割合（％） */
export interface GroupRule { twoPercent: number; threePercent: number; hpPercent: number; twoAttackPercent: number; threeAttackPercent: number }
export const groupRule = (): GroupRule => (data as unknown as { group: GroupRule }).group;

/**
 * ボスに負けたあとの、ボスの残り体力。減らした分の一部を、ボスが取り戻す（data/enemies.json の boss）。
 * 減らした分が全部残ると、何度でも挑めば必ず勝ててしまう。最大体力に対する割合にしないのは、少ししか削れなかった人の分も、いくらかは必ず残すため
 */
export const bossHpAfterLoss = (max: number, hp: number): number => hp + roundHalfUp((max - hp) * (data as unknown as { boss: { recoverPercent: number } }).boss.recoverPercent / 100);

/** [名前, id] の並び（古いセーブの敵に、id を付けるため） */
export const enemyIds = (): [string, string][] => data.floors.flat().map(e => [e.name, e.id]);
