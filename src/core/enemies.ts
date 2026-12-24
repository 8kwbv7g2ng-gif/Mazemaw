import data from "../../data/enemies.json";
import type { EnemySpec } from "./battle";

/** 階ごとの、ふつうの敵の種類（data/enemies.json）。無い階は空（その階は floors.json の solo を使う） */
export const enemiesFor = (floorIndex: number): EnemySpec[] => ((data.floors[floorIndex] ?? []) as unknown as EnemySpec[]);

/** 敵が複数になる確率（％）と、そのときの体力と攻撃の割合（％）。data/enemies.json の group */
export const groupRule = (): { twoPercent: number; threePercent: number; hpPercent: number; hitPercent: number } => (data as unknown as { group: { twoPercent: number; threePercent: number; hpPercent: number; hitPercent: number } }).group;
