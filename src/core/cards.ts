import cardsData from "../../data/cards.json";
import floors from "../../data/floors.json";

/** a=攻撃 g=守り n=合成の回数 */
export interface Card { a: number; g: number; n: number }

/** 四捨五入（.5 は切り上げ）。他の言語の丸めの違いで結果がずれないように自前で書く */
export const roundHalfUp = (x: number): number => Math.floor(x + 0.5);

export function mergeCard(x: Card, y: Card, rate: number = floors.player.mergeRate): Card
{
    const a = x.a + y.a;
    const g = x.g + y.g;
    return { a: roundHalfUp(a * (a > 0 ? rate : 1)), g: roundHalfUp(g * (g > 0 ? rate : 1)), n: Math.max(x.n, y.n) + 1 };
}

export function starterDeck(): Card[]
{
    const d: Card[] = [];
    for (const s of cardsData.starter) for (let i = 0; i < s.count; i++) d.push({ a: s.a, g: s.g, n: 0 });
    return d;
}

/** 宝箱・ご褒美に出るカードの候補（階ごとに強くなる） */
export function chestCards(scale: number, pick3: <T>(a: readonly T[]) => T[]): Card[]
{
    const pool = cardsData.chestPool.map(([a, g]) => ({ a: roundHalfUp((a as number) * scale), g: roundHalfUp((g as number) * scale), n: 0 }));
    return pick3(pool);
}

export function cardName(c: Card): string
{
    const base = c.a > 0 && c.g > 0 ? "反撃" : c.a > 0 ? (c.n > 0 ? "強打" : "打") : (c.n > 0 ? "鉄壁" : "守");
    return base + "+".repeat(c.n);
}
