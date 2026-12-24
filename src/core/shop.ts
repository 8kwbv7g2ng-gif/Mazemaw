import economy from "../../data/economy.json";
import { Good } from "./map";
import { Card, rarityOf, roundHalfUp } from "./cards";
import { cardsForChar } from "./characters";
import { RELICS, relicDef, relicSum } from "./relic";
import { passiveSum } from "./passives";
import { GearKind, ITEM_MAX, gearDef, gearList, sellPrice } from "./gear";
import { Member, Run, withRng } from "./run";

/**
 * 通貨と商人。通貨は人ごとに持ち、商人の在庫は全員で共通（1人が買えば、その分は無くなる）。
 * 数値は仮（data/economy.json・data/gear.json）。名前・額・値段は、カードと一緒に決める（docs/shared-decisions.md「通貨と商人」）。
 * 商品は、カード・武器・防具・アイテム。
 */
export const currencyName: string = economy.currency;

export type IncomeKind = "fightWin" | "chest" | "rest" | "trap";

/** その階での、収入の額 */
export function income(run: Run, kind: IncomeKind): number
{
    const row = economy.income[kind] as number[];
    return row[Math.min(run.floorIndex, row.length - 1)] ?? 0;
}

export function gainCoin(run: Run, p: number, n: number): void { (run.members[p] as Member).coin += n; }

/** 商人に並ぶカードの値段。攻撃と守りの数字で決め、レアリティごとの最低の値段より安くしない（回復・エネルギーなど、効果だけのカードは数字が 0 なので、最低が無いとタダになる） */
export function cardPrice(c: Card): number
{
    return Math.max(roundHalfUp((c.a + c.g) * economy.shop.cardPriceRate), economy.shop.cardPriceMin[rarityOf(c) - 1] ?? 0);
}

/** 商人の在庫を作る（最初に店に入った人が決める。カード4枚・武器2・防具2・アイテム3・レリック2。階が深いほど、強いカードが並ぶ） */
export function makeStock(run: Run): Good[]
{
    const scale = (run.floorIndex === 0 ? 1.0 : run.floorIndex === 1 ? 1.4 : 1.8);
    const n = economy.shop.cardsPerShop;
    return withRng(run, rng =>
    {
        const party = run.floor.players;
        const cards = Array.from({ length: n }, (_, i) => cardsForChar((run.members[party[i % party.length] as number] as { char: string }).char, 1, scale, rng)[0]).filter((c): c is NonNullable<typeof c> => c !== undefined);   // 人ごとの役割を順に回して並べる
        const goods: Good[] = cards.map((c, i) => ({ sid: "c" + i, kind: "card" as const, card: { ...c }, price: cardPrice(c) }));
        const per = { weapon: economy.shop.weaponsPerShop, armor: economy.shop.armorsPerShop, item: economy.shop.itemsPerShop };
        for (const kind of ["weapon", "armor", "item"] as GearKind[])
            rng.shuffle(gearList(kind).filter(d => run.players > 1 || d.group !== "multi")).slice(0, per[kind]).forEach((d, i) => goods.push({ sid: kind.charAt(0) + i, kind, id: d.id, price: d.price }));
        rng.shuffle([...RELICS]).slice(0, economy.shop.relicsPerShop).forEach((d, i) => goods.push({ sid: "r" + i, kind: "relic", id: d.id, price: d.price }));
        return goods;
    });
}

/** 商人の値段（レリックとパッシブの値引きを入れる）。1つは必ず払う */
export function priceFor(m: { relics: string[]; passives?: string[] }, price: number): number
{
    const off = relicSum(m.relics, "shopDiscount") + passiveSum(m.passives, "shopOff");
    return off > 0 ? Math.min(price, Math.max(1, Math.round(price * (100 - off) / 100))) : price;      // 値引きで、もとの値段より高くなることはない
}

/** 店の置き場所（makeStock が付ける sid と同じ並び）。売れた所を空けたまま見せるために、画面が使う */
export function shopSlots(): { sid: string; kind: Good["kind"] }[]
{
    const n = economy.shop, row = (kind: Good["kind"], count: number): { sid: string; kind: Good["kind"] }[] => Array.from({ length: count }, (_, i) => ({ sid: kind.charAt(0) + i, kind }));
    return [...row("card", n.cardsPerShop), ...row("weapon", n.weaponsPerShop), ...row("armor", n.armorsPerShop), ...row("item", n.itemsPerShop), ...row("relic", n.relicsPerShop)];
}

/** 買えない理由（買えるなら null）。画面が、押す前に理由を見せるのにも使う */
export function buyBlock(m: Member, good: Good): string | null
{
    const price = priceFor(m, good.price);
    if (m.coin < price) return currencyName + "が足りない（あと " + (price - m.coin) + "）";
    if (good.kind === "item" && m.items.length >= ITEM_MAX) return "アイテムは " + ITEM_MAX + " 個まで。先に1つ売ろう";
    if (good.kind === "relic" && m.relics.includes(good.id)) return "そのレリックは、もう持っている";
    return null;
}

export type BuyResult = { ok: true; good: Good; msg: string } | { ok: false; reason: string };

/** 買う。通貨が足りない・もう売り切れ・持ちきれない、のときは断る。買えたら、在庫から無くなる（ほかの人も、もう買えない） */
export function buy(run: Run, p: number, stock: Good[], sid: string): BuyResult
{
    const i = stock.findIndex(g => g.sid === sid);
    if (i < 0) return { ok: false, reason: "その商品は、もう売り切れ" };
    const good = stock[i] as Good, m = run.members[p] as Member;
    const price = priceFor(m, good.price), block = buyBlock(m, good);
    if (block) return { ok: false, reason: block };
    let msg: string;
    if (good.kind === "card")
    {
        m.deck.push({ ...good.card }); msg = "カードを買った";
    }
    else if (good.kind === "item")
    {
        m.items.push(good.id); msg = (gearDef("item", good.id)?.name ?? "アイテム") + "を買った";
    }
    else if (good.kind === "relic")
    {
        m.relics.push(good.id); msg = (relicDef(good.id)?.name ?? "レリック") + "を買った";
    }
    else
    {
        const old = gearDef(good.kind, good.kind === "weapon" ? m.weapon : m.armor);
        const refund = old ? sellPrice(old) : 0;                           // 買い替えると、前のは半値で売れる
        if (good.kind === "weapon") m.weapon = good.id; else m.armor = good.id;
        m.coin += refund;
        msg = (gearDef(good.kind, good.id)?.name ?? "") + "を装備した" + (old ? "（前の" + old.name + "は、" + refund + " " + currencyName + "で売れた）" : "");
    }
    m.coin -= price;
    stock.splice(i, 1);
    return { ok: true, good, msg: msg + "（-" + price + " " + currencyName + "）" };
}

/** 売る。武器・防具・アイテムを、半値で。店の中だけ */
export function sell(run: Run, p: number, slot: GearKind, i = 0): { ok: true; msg: string } | { ok: false; reason: string }
{
    const m = run.members[p] as Member;
    const id = slot === "weapon" ? m.weapon : slot === "armor" ? m.armor : m.items[i] ?? null;
    const d = gearDef(slot, id);
    if (!d) return { ok: false, reason: "売るものがない" };
    if (slot === "weapon") m.weapon = null; else if (slot === "armor") m.armor = null; else m.items.splice(i, 1);
    const g = sellPrice(d); m.coin += g;
    return { ok: true, msg: d.name + "を売った（+" + g + " " + currencyName + "）" };
}
