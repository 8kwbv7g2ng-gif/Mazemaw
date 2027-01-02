import { describe, expect, it } from "vitest";
import { groupCards } from "../../src/client/cardlist";
import { Card, CARD_DEFS } from "../../src/core";

const card = (a: number, g: number, id?: string, n = 0): Card => id === undefined ? { a, g, n } : { a, g, n, id };

describe("カードの一覧（デッキ・山札・捨て札）", () =>
{
    it("数字が同じでも、効果が違うカードは、まとめない", () =>
    {
        const [x, y] = CARD_DEFS.filter(d => d.a > 0 && d.g === 0);
        if (!x || !y) throw new Error("攻撃のカードが2種類いる");
        const list = groupCards([card(6, 0), card(6, 0), card(6, 0, x.id), card(6, 0, y.id)]);
        expect(list.map(e => [e.c.id ?? "", e.n]).sort()).toEqual([["", 2], [x.id, 1], [y.id, 1]].sort());
    });
    it("合成した回数が違うカードも、まとめない", () =>
    {
        expect(groupCards([card(9, 0), card(9, 0, undefined, 1)]).map(e => e.n)).toEqual([1, 1]);
    });
    it("「強くする」で強くした効果だけのカードと、合成したカードも、まとめない（どちらも「＋」が付くが、中身が違う）", () =>
    {
        const made = card(0, 0, "k5", 1), up: Card = { ...made, up: true }; expect(groupCards([made, up, { ...up }]).map(e => [e.c.up ?? false, e.n])).toEqual([[false, 1], [true, 2]]);
    });
    it("山札の順番が変わっても、並びは同じ（引く順番が分からない）", () =>
    {
        const deck = CARD_DEFS.slice(0, 20).map(d => card(d.a, d.g, d.id));
        expect(groupCards([...deck].reverse())).toEqual(groupCards(deck));
    });
    it("攻撃、反撃、守り、効果だけの順に並ぶ", () =>
    {
        const fx = CARD_DEFS.find(d => d.a === 0 && d.g === 0);
        if (!fx) throw new Error("効果だけのカードがいる");
        const all = [card(0, 0, fx.id), card(0, 5), card(5, 5), card(6, 0)];
        expect(groupCards(all).map(e => e.c)).toEqual([...all].reverse());
    });
});
