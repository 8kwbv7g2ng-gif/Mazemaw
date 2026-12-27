import data from "../../data/enemies.json";
import cardsData from "../../data/cards.json";
import { allFoeDefs } from "./enemies";

/** 大技の効果の種類。bleed＝出血、poison＝毒、daze＝よろけ、pierce＝守りくずし、weak＝弱体、snare＝からめ取り、drain＝吸い取り、burn＝やけど、lull＝眠気（次の番に出せる枚数が n 枚まで） */
export type SkillKind = "bleed" | "poison" | "daze" | "pierce" | "weak" | "snare" | "drain" | "burn" | "lull";
/** n＝強さ（pierce・drain は％）、turns＝続く回数。each＝守りをぬけて当たるたびに重なる（ふつうは重ならない。max＝重なる上限）。弱体の強さは、敵に付ける弱体と同じ（cards.json の weakPercent）なので、書かない */
/** sure＝守りきっても付く（ダメージの無い行動の効果など） */
export interface SkillFx { k: SkillKind; n?: number; turns?: number; each?: boolean; max?: number; sure?: boolean }
/** 敵の大技。at＝何番目の行動か（1から）。fx は、効果の無い大技には無い。min があれば、ダメージ（回数も入れた合計）がこの数以上のときだけ大技になる（だんだん強くなる敵） */
export interface Skill { name: string; at: number; fx?: SkillFx; min?: number }

const WEAK_PERCENT = (cardsData as { status: { weakPercent: number } }).status.weakPercent;
const SKILLS: ReadonlyMap<string, Skill> = new Map(allFoeDefs().flatMap(e => (e.skill ? [[e.id, e.skill]] : [])));
const TEXTS = data.effects as Record<SkillKind, { name: string; text: string }>;

/** 敵の id から、大技を引く。id の無い敵（ボス・floors.json の仮の敵）は、大技を持たない */
export const skillById = (id: string | undefined): Skill | null => (id === undefined ? null : SKILLS.get(id) ?? null);
export const fxName = (k: SkillKind): string => TEXTS[k].name;
/** 効果の短い説明（予告と、下の帯に出す） */
export const fxText = (f: SkillFx): string => (f.each ? "守りをぬけるたびに、" : f.sure ? "守っても付く。" : "") + TEXTS[f.k].text.replace("{n}", String(f.k === "weak" ? 100 - WEAK_PERCENT : f.n ?? 0)).replace("{turns}", String(f.turns ?? 0));
/** 弱体のときのダメージ（小数は四捨五入。敵にも人にも、同じ割合を使う） */
export const weaken = (dmg: number): number => Math.floor((dmg * WEAK_PERCENT + 50) / 100);
