import gear from "../../data/gear.json";
import { relicSum } from "./relic";

/**
 * 持ち物と装備。アイテムは3個まで。武器と防具は1つずつ装備する（買い替えると、前のは半値で売れる）。
 * 武器は攻撃カードのダメージに＋、防具は守りカードの守りに＋（戦闘の計算に入る）。
 * 数値・名前は仮の見本（data/gear.json）。種類と効果は、カードと一緒に決める。
 */
export type GearKind = "weapon" | "armor" | "item";
export type ItemUse = "move" | "jump" | "warpSeen" | "gatherAll" | "gatherOne" | "swap" | "healOne" | "healAll" | "giveCoin" | "moveWith"
    | "healSelf" | "buffAtk" | "buffDef" | "hitEnemy" | "energy";   // 後ろの5つは、戦闘で使う
/** solo＝ひとり用（自分だけが動く。ひとりで遊ぶときも買える）、multi＝みんな用（仲間に効く。ひとりで遊ぶときは売られない）、無ければ、どちらでも */
export type ItemGroup = "solo" | "multi";
/** use：マップで使うアイテムの種類（無ければ、まだ使い道がない／戦闘用）。range：移動できるマス数。text：画面に出す説明 */
export interface GearDef { id: string; name: string; price: number; bonus?: number; use?: ItemUse; range?: number; amount?: number; group?: ItemGroup; text?: string }
export interface Carry { weapon: string | null; armor: string | null; items: string[]; relics?: string[] }

/** 戦闘で使うアイテムか */
export const isBattleUse = (u: ItemUse | undefined): boolean => u === "healSelf" || u === "buffAtk" || u === "buffDef" || u === "hitEnemy" || u === "energy";

export const ITEM_MAX: number = gear.itemMax;
const TABLE: Record<GearKind, readonly GearDef[]> = { weapon: gear.weapons as readonly GearDef[], armor: gear.armors as readonly GearDef[], item: gear.items as readonly GearDef[] };

export const gearList = (kind: GearKind): readonly GearDef[] => TABLE[kind];
export const gearDef = (kind: GearKind, id: string | null): GearDef | undefined => id === null ? undefined : TABLE[kind].find(g => g.id === id);
export const sellPrice = (g: GearDef): number => Math.floor(g.price * gear.sellPercent / 100);

/** 戦闘に入る＋の値。a = 攻撃カードのダメージに足す分、g = 守りカードの守りに足す分 */
export function bonusOf(m: Carry): { a: number; g: number }
{
    return { a: (gearDef("weapon", m.weapon)?.bonus ?? 0) + relicSum(m.relics ?? [], "atkPlus"), g: (gearDef("armor", m.armor)?.bonus ?? 0) + relicSum(m.relics ?? [], "defPlus") };
}
