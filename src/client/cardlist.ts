// カードの一覧（デッキ・山札・捨て札）の、まとめ方と並べる順。画面の部品には頼らない（テストから読めるように）。見た目は cardview.ts の cardGrid。
import type { Card } from "../core";

/** 並べる順：攻撃・反撃・守り・効果だけ */
const kindOf = (c: Card): number => c.a > 0 ? (c.g > 0 ? 1 : 0) : c.g > 0 ? 2 : 3;

/** 必ず種類の順に並べる（山札の引く順番が分からないように）。同じカードは1つにまとめて、枚数（n）を数える。効果が違うカードは、数字が同じでもまとめない */
export function groupCards(cards: readonly Card[]): { c: Card; n: number }[]
{
    const same = new Map<string, { c: Card; n: number }>();
    for (const c of cards) { const id = [kindOf(c), c.id ?? "", c.n, c.a, c.g].join("/"), e = same.get(id); if (e) e.n++; else same.set(id, { c, n: 1 }); }
    return [...same.entries()].sort(([x, p], [y, q]) => kindOf(p.c) - kindOf(q.c) || q.c.a + q.c.g - p.c.a - p.c.g || (x < y ? -1 : 1)).map(([, e]) => e);
}
