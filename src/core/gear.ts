import gear from "../../data/gear.json";

/**
 * 持ち物と装備。アイテムは3個まで。武器と防具は1つずつ装備する（買い替えると、前のは半値で売れる）。
 * 武器は攻撃カードのダメージに＋、防具は守りカードの守りに＋（戦闘の計算に入る）。
 * 数値・名前は仮の見本（data/gear.json）。種類と効果は、カードと一緒に決める。
 */
export type GearKind = "weapon" | "armor" | "item";
export interface GearDef { id: string; name: string; price: number; bonus?: number }
export interface Carry { weapon: string | null; armor: string | null; items: string[] }

export const ITEM_MAX: number = gear.itemMax;
const TABLE: Record<GearKind, readonly GearDef[]> = { weapon: gear.weapons, armor: gear.armors, item: gear.items };

export const gearList = (kind: GearKind): readonly GearDef[] => TABLE[kind];
export const gearDef = (kind: GearKind, id: string | null): GearDef | undefined => id === null ? undefined : TABLE[kind].find(g => g.id === id);
export const sellPrice = (g: GearDef): number => Math.floor(g.price * gear.sellPercent / 100);

/** 戦闘に入る＋の値。a = 攻撃カードのダメージに足す分、g = 守りカードの守りに足す分 */
export function bonusOf(m: Carry): { a: number; g: number }
{
    return { a: gearDef("weapon", m.weapon)?.bonus ?? 0, g: gearDef("armor", m.armor)?.bonus ?? 0 };
}
