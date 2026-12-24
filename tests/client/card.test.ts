import { describe, expect, it } from "vitest";
import { cardGrid, cardHtml, cardName } from "../../src/client/card";
import { Card, CARD_DEFS } from "../../src/core";

const card = (a: number, g: number, id?: string, n = 0): Card => id === undefined ? { a, g, n } : { a, g, n, id };
const names = (html: string): string[] => [...html.matchAll(/class="nm[^>]*>([^<]*)</g)].map(m => m[1] as string);

describe("カードの一覧（デッキ・山札・捨て札）", () =>
{
    it("数字が同じでも、効果が違うカードは、まとめない", () =>
    {
        const [x, y] = CARD_DEFS.filter(d => d.a > 0 && d.g === 0);
        if (!x || !y) throw new Error("攻撃のカードが2種類いる");
        const { html } = cardGrid([card(6, 0), card(6, 0), card(6, 0, x.id), card(6, 0, y.id)]);
        expect(names(html).sort()).toEqual(["斬撃", x.name, y.name].sort());
        expect(html).toContain("<b>×2</b>");
    });
    it("山札の順番が変わっても、並びは同じ（引く順番が分からない）", () =>
    {
        const deck = CARD_DEFS.slice(0, 20).map(d => card(d.a, d.g, d.id));
        expect(cardGrid([...deck].reverse()).html).toBe(cardGrid(deck).html);
    });
    it("攻撃、反撃、守り、効果だけの順に並ぶ", () =>
    {
        const fx = CARD_DEFS.find(d => d.a === 0 && d.g === 0);
        if (!fx) throw new Error("効果だけのカードがいる");
        expect(names(cardGrid([card(0, 0, fx.id), card(0, 5), card(5, 5), card(6, 0)]).html)).toEqual(["斬撃", "反撃", "防御", fx.name]);
    });
    it("動かさないと見えない分があるときだけ、続きがあると伝える", () =>
    {
        const many = CARD_DEFS.slice(0, 15).map(d => card(d.a, d.g, d.id));
        expect(cardGrid(many).more).toBe(true);
        expect(cardGrid(many.slice(0, 14)).more).toBe(false);
    });
});

describe("カード1枚", () =>
{
    it("名前に、合成した回数の＋が付く", () =>
    {
        expect([cardName(card(6, 0)), cardName(card(9, 0, undefined, 1)), cardName(card(0, 12, undefined, 2))]).toEqual(["斬撃", "強斬＋", "鉄壁＋＋"]);
    });
    it("武器・防具の＋も入れた数を出す", () =>
    {
        expect(cardHtml(card(6, 0), 0, false, { left: 0, top: 0, ba: 3 })).toContain("<b>9</b> ダメージ");
    });
});
