// カードの一覧（デッキ・山札・捨て札）の、まとめ方と並べる順。画面の部品には頼らない（テストから読めるように）。見た目は cardview.ts の cardGrid。
import { MERGE_NO, partnersOf, type Card } from "../core";

/** 見分けのつかない、同じカードか */
export const same = (a: Card, b: Card): boolean => a.a === b.a && a.g === b.g && a.n === b.n && a.id === b.id;

/** 並べる順：攻撃・反撃・守り・効果だけ */
const kindOf = (c: Card): number => c.a > 0 ? (c.g > 0 ? 1 : 0) : c.g > 0 ? 2 : 3;

/** 必ず種類の順に並べる（山札の引く順番が分からないように）。同じカードは1つにまとめて、枚数（n）を数える。効果が違うカードは、数字が同じでもまとめない */
export function groupCards(cards: readonly Card[]): { c: Card; n: number }[]
{
    const same = new Map<string, { c: Card; n: number }>();
    for (const c of cards) { const id = [kindOf(c), c.id ?? "", c.n, c.a, c.g].join("/"), e = same.get(id); if (e) e.n++; else same.set(id, { c, n: 1 }); }
    return [...same.entries()].sort(([x, p], [y, q]) => kindOf(p.c) - kindOf(q.c) || q.c.a + q.c.g - p.c.a - p.c.g || (x < y ? -1 : 1)).map(([, e]) => e);
}

/** 錬金の釜（potview.ts）：カードを押したあとの、選んでいる2枚と案内。i＝押したカード（同じカードは1つにまとめて見せているので、その中のはじめの1枚） */
export function potPick(deck: readonly Card[], pick: readonly number[], i: number): { pick: number[]; msg: string }
{
    const [main, sub] = pick, c = deck[i], is = (k: number | undefined): boolean => k !== undefined && !!c && !!deck[k] && same(deck[k], c);
    if (!c) return { pick: [...pick], msg: "" };
    if (main === undefined) return partnersOf(deck, i).length ? { pick: [i], msg: "次に、光っているカードを押そう。" } : { pick: [], msg: "このカードと合わせられるカードが、デッキにない。" };
    if (sub !== undefined && is(sub)) return { pick: is(main) ? [] : [main], msg: "" };      // もう一度押すと、えらんだのを取りやめる
    const twin = deck.findIndex((d, k) => k !== main && same(d, c));                          // 同じカードが2枚以上あれば、同じ所を2回押して合わせられる
    if (is(main) && (sub !== undefined || twin < 0)) return { pick: [], msg: "" };
    const k = is(main) ? twin : i;
    return partnersOf(deck, main).includes(k) ? { pick: [main, k], msg: "できあがりを見て、よければ「合成する」。もとの2枚は、なくなる。" } : { pick: [main], msg: MERGE_NO + "。" };
}
