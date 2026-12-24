import data from "../../data/enemies.json";
import type { EnemySpec } from "./battle";

/** 階ごとの、ふつうの敵の種類（data/enemies.json）。無い階は空（その階は floors.json の solo を使う） */
export const enemiesFor = (floorIndex: number): EnemySpec[] => ((data.floors[floorIndex] ?? []) as unknown as EnemySpec[]);

/** 群れの決まり（data/enemies.json の group）。two・threePercent＝2体・3体になる確率（％）、hpPercent＝1体ずつの体力の割合（％）、two・threeAttackPercent＝2体・3体のときの、1体ずつの攻撃の割合（％） */
export interface GroupRule { twoPercent: number; threePercent: number; hpPercent: number; twoAttackPercent: number; threeAttackPercent: number }
export const groupRule = (): GroupRule => (data as unknown as { group: GroupRule }).group;

/** [名前, id] の並び（古いセーブの敵に、id を付けるため） */
export const enemyIds = (): [string, string][] => data.floors.flat().map(e => [e.name, e.id]);
