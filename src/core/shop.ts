import economy from "../../data/economy.json";
import { Good } from "./map";
import { chestCards, roundHalfUp } from "./cards";
import { Member, Run, withRng } from "./run";

/**
 * 通貨と商人。通貨は人ごとに持ち、商人の在庫は全員で共通（1人が買えば、その分は無くなる）。
 * 数値は仮（data/economy.json）。名前・額・値段は、カードと一緒に決める（docs/shared-decisions.md「通貨と商人」）。
 * いまの商品はカードだけ。アイテム・武器・防具は、L2〜L4 で足す。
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

/** 商人の在庫を作る（最初に店に入った人が決める。階が深いほど、強いカードが並ぶ） */
export function makeStock(run: Run): Good[]
{
    const scale = (run.floorIndex === 0 ? 1.0 : run.floorIndex === 1 ? 1.4 : 1.8);
    const n = economy.shop.goodsPerShop;
    const cards = withRng(run, rng => chestCards(scale, pool => rng.shuffle(pool).slice(0, n)));
    return cards.map((c, i) => ({ sid: "c" + i, kind: "card" as const, card: { ...c }, price: roundHalfUp((c.a + c.g) * economy.shop.cardPriceRate) }));
}

export type BuyResult = { ok: true; good: Good } | { ok: false; reason: string };

/** 買う。通貨が足りない・もう売り切れ、のときは断る。買えたら、在庫から無くなる（ほかの人も、もう買えない） */
export function buy(run: Run, p: number, stock: Good[], sid: string): BuyResult
{
    const i = stock.findIndex(g => g.sid === sid);
    if (i < 0) return { ok: false, reason: "その商品は、もう売り切れ" };
    const good = stock[i] as Good, m = run.members[p] as Member;
    if (m.coin < good.price) return { ok: false, reason: currencyName + "が足りない（あと " + (good.price - m.coin) + "）" };
    m.coin -= good.price;
    stock.splice(i, 1);
    m.deck.push({ ...good.card });
    return { ok: true, good };
}
