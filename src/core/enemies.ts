import data from "../../data/enemies.json";
import { type Battle, type EnemySpec, foeHp, intentOf } from "./battle";

/** 階ごとの、ふつうの敵の種類（data/enemies.json）。無い階は空（その階は floors.json の solo を使う） */
export const enemiesFor = (floorIndex: number): EnemySpec[] => ((data.floors[floorIndex] ?? []) as unknown as EnemySpec[]);

/** 敵が複数になる確率（％）と、そのときの体力の割合（％）。data/enemies.json の group */
export const groupRule = (): { twoPercent: number; threePercent: number; hpPercent: number } => (data as unknown as { group: { twoPercent: number; threePercent: number; hpPercent: number } }).group;

/** 群れで同じ敵がいるときに、名前の後ろへ付く印（run.ts の startSoloBattle） */
const GROUP_MARK = /[ＡＢＣ]$/;
const SKILLS = new Map(data.floors.flat().map(e => [e.name, e.skill]));

/**
 * 敵 i の次の行動が大技なら、その名前。大技でない番・動けない番・大技を持たない敵（ボス）は null。
 * 大技は、いちばん強い攻撃の番に付けた名前で、ダメージは pat のまま。戦いの状態には何も足さない（保存・通信の形を変えないため）
 */
export function skillOf(b: Battle, i: number): string | null
{
    const f = foeHp(b, i), s = SKILLS.get(f.name.replace(GROUP_MARK, ""));
    return s && (b.turn - 1) % f.pat.length === s.at - 1 && intentOf(b, i).dmg > 0 ? s.name : null;
}
