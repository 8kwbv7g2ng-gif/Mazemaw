import gear from "../../data/gear.json";
import type { PerkSum } from "./battle";
import { RelicEffect, relicSum } from "./relic";
import type { Rng } from "./rng";

/**
 * 持ち物と装備。アイテムは3個まで。武器と防具は1つずつ装備する（買い替えると、前のは半値で売れる）。
 * 武器は攻撃カードのダメージに＋、防具は守りカードの守りに＋（戦闘の計算に入る）。
 * 武器・防具には段がある（tier：1 ノーマル＝＋だけ／2 特殊効果＝＋と効果1つ／3 レア＝大きい＋と効果2つ）。だれでも装備できる。もとの持ち主（from）が装備すると、さらに少し強い。
 * 数値・名前は仮の見本（data/gear.json）。種類と効果は、カードと一緒に決める。
 */
export type GearKind = "weapon" | "armor" | "item";
export type ItemUse = "move" | "jump" | "warpSeen" | "gatherAll" | "gatherOne" | "swap" | "healOne" | "healAll" | "giveCoin" | "moveWith"
    | "healSelf" | "buffAtk" | "buffDef" | "hitEnemy" | "energy";   // 後ろの5つは、戦闘で使う
/** solo＝ひとり用（自分だけが動く。ひとりで遊ぶときも買える）、multi＝みんな用（仲間に効く。ひとりで遊ぶときは売られない）、無ければ、どちらでも */
export type ItemGroup = "solo" | "multi";
/** 武器・防具の特殊効果。レリックと同じ効果（RelicEffect）は、レリックと足し合わさる。戦いの中で効くものは battle.ts の equipPerks、説明の文は data/gear.json の effects */
export type GearEffectKind = RelicEffect | "firstDraw" | "charge" | "lowHpAtk" | "wager" | "bleed" | "splash" | "endAtk" | "assist" | "counter" | "cut" | "gAll" | "regen" | "last" | "startPoison" | "startSummon" | "healDmg" | "luck";
export interface GearEffect { effect: GearEffectKind; amount: number }
export type GearTier = 1 | 2 | 3;
/** use：マップで使うアイテムの種類（無ければ、まだ使い道がない／戦闘用）。range：移動できるマス数。text：画面に出す説明。tier・effects・hint（持ち主を考える手がかりの文）・from（もとの持ち主として考えたキャラ。名前は画面に出さない。この人が装備すると、少し強くなる）は、武器・防具だけ */
export interface GearDef { id: string; name: string; price: number; bonus?: number; use?: ItemUse; range?: number; amount?: number; group?: ItemGroup; text?: string; tier?: GearTier; effects?: GearEffect[]; hint?: string; from?: string[] }
export interface Carry { weapon: string | null; armor: string | null; items: string[]; relics?: string[]; char?: string }

/** 戦闘で使うアイテムか */
export const isBattleUse = (u: ItemUse | undefined): boolean => u === "healSelf" || u === "buffAtk" || u === "buffDef" || u === "hitEnemy" || u === "energy";

export const ITEM_MAX: number = gear.itemMax;
const TABLE: Record<GearKind, readonly GearDef[]> = { weapon: gear.weapons as readonly GearDef[], armor: gear.armors as readonly GearDef[], item: gear.items as readonly GearDef[] };

export const gearList = (kind: GearKind): readonly GearDef[] => TABLE[kind];
export const gearDef = (kind: GearKind, id: string | null): GearDef | undefined => id === null ? undefined : TABLE[kind].find(g => g.id === id);
export const sellPrice = (g: GearDef): number => Math.floor(g.price * gear.sellPercent / 100);

/** 段（書いていない物はノーマル） */
export const tierOf = (g: GearDef | undefined): GearTier => g?.tier ?? 1;
export const TIER_NAMES: readonly string[] = gear.tiers;

/** 特殊効果の説明。short＝店のカード用の短い文、text＝くわしい文。数値は amount から入れるので、数値を変えても文とずれない */
export function effectText(e: GearEffect, form: "short" | "text"): string
{
    const t = (gear.effects as Record<string, { short: string; text: string } | undefined>)[e.effect];
    return (t?.[form] ?? "").split("{n}").join(String(e.amount)).split("{wagerAtk}").join(String(e.amount * gear.battle.wagerRate)).split("{bleedTurns}").join(String(gear.battle.bleedTurns)).split("{summonTurns}").join(String(gear.battle.summon.turns));
}

/** 装備中の武器・防具と、持っているレリックの、その効果の合計 */
export function perkSum(m: Carry, effect: GearEffectKind): number
{
    let n = relicSum(m.relics ?? [], effect as RelicEffect);        // 武器・防具だけの効果は、レリックの表に無いので 0 になる
    for (const d of [gearDef("weapon", m.weapon), gearDef("armor", m.armor)]) for (const e of d?.effects ?? []) if (e.effect === effect) n += e.amount;
    return n;
}

/** もとの持ち主が装備しているときだけ、さらに足す＋（持ち主でなければ 0）。手がかりの文から持ち主を考えて選んだ人への、ごほうび */
export function ownerPlus(m: Carry, kind: "weapon" | "armor"): number
{
    return m.char !== undefined && gearDef(kind, m[kind])?.from?.includes(m.char) ? gear.owner[kind] : 0;
}

/** いま着けている武器・防具の＋（もとの持ち主の分を入れる）。効果とレリックの分は入らない */
export const wornPlus = (m: Carry, kind: "weapon" | "armor"): number => (gearDef(kind, m[kind])?.bonus ?? 0) + ownerPlus(m, kind);

/** 戦闘に入る＋の値。a = 攻撃カードのダメージに足す分、g = 守りカードの守りに足す分 */
export function bonusOf(m: Carry): { a: number; g: number }
{
    return { a: wornPlus(m, "weapon") + perkSum(m, "atkPlus") + perkSum(m, "wager") * gear.battle.wagerRate, g: wornPlus(m, "armor") + perkSum(m, "defPlus") };
}

/** 戦いに入るときに渡す、効果の合計（battle.ts の equipPerks が使う） */
export function battlePerks(m: Carry): PerkSum
{
    const s = (e: GearEffectKind): number => perkSum(m, e);
    return {
        startBlock: s("startBlock"), firstEnergy: s("firstEnergy"), firstDraw: s("firstDraw"), charge: s("charge"), lowHpAtk: s("lowHpAtk"), wager: s("wager"),
        splash: s("splash"), endAtk: s("endAtk"), assist: s("assist"), counter: s("counter"), cut: s("cut"), gAll: s("gAll"), regen: s("regen"), last: s("last"),
        startPoison: s("startPoison"), healDmg: s("healDmg"), luck: s("luck"),
        bleed: { dmg: s("bleed"), turns: gear.battle.bleedTurns }, summon: { name: gear.battle.summon.name, a: s("startSummon"), turns: gear.battle.summon.turns },
    };
}

/** 商人に並べる武器・防具を n 個選ぶ（重ならない）。先に段を決めてから、その段の中で同じ確率で選ぶ。種類を足しても、段ごとの出やすさは変わらない */
export function pickGear(kind: "weapon" | "armor", n: number, floorIndex: number, rng: Rng): GearDef[]
{
    const rest = [...TABLE[kind]], out: GearDef[] = [];
    const pct = gear.tierPercent[Math.min(floorIndex, gear.tierPercent.length - 1)] as number[];
    while (out.length < n && rest.length > 0)
    {
        const r = rng.int(100), tier = r < (pct[0] as number) ? 1 : r < (pct[0] as number) + (pct[1] as number) ? 2 : 3;
        const same = rest.filter(d => tierOf(d) === tier), d = rng.pick(same.length ? same : rest);
        out.push(d); rest.splice(rest.indexOf(d), 1);
    }
    return out;
}
