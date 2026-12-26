import { describe, expect, it } from "vitest";
import { CARD_DEFS } from "../../src/core";
import { cardLines, costHtml, fromText, sayHtml } from "../../src/client/cardtext";

/** 印（<b> など）を外した、画面に見える文 */
const seen = (lines: string[]): string[] => lines.map(s => s.replace(/<[^>]*>/g, ""));

describe("カードの文", () =>
{
    it("残すカードのもとは、同じ名前をまとめて、枚数を付ける", () =>
    {
        const atk = { a: 6, g: 0, n: 0 }, def = { a: 0, g: 5, n: 0 };
        expect(fromText([atk, atk])).toBe("「斬撃」×2"); expect(fromText([atk, def])).toBe("「斬撃」と「防御」"); expect(fromText([atk, def, atk])).toBe("「斬撃」×2と「防御」");
    });
    it("ふつうのカードは、守り・攻撃の順の文になる", () =>
    {
        expect(seen(cardLines({ a: 6, g: 0, n: 0 }))).toEqual(["6ダメージを与える。"]);
        expect(seen(cardLines({ a: 0, g: 5, n: 0 }))).toEqual(["守り5を得る。"]);
        expect(seen(cardLines({ a: 6, g: 5, n: 0 }))).toEqual(["守り5を得る。", "6ダメージを与える。"]);
    });
    it("合成した数と、武器・防具で増える分が、文の数に入る。弱体のときは、弱まった数になり、色の印が付く", () =>
    {
        expect(seen(cardLines({ a: 9, g: 0, n: 1 }, { ba: 3 }))).toEqual(["12ダメージを与える。"]);
        expect(seen(cardLines({ a: 0, g: 5, n: 0 }, { bg: 2 }))).toEqual(["守り7を得る。"]);
        const weak = cardLines({ a: 20, g: 0, n: 0 }, { weak: true });
        expect(Number(/\d+/.exec(seen(weak)[0] as string)?.[0])).toBeLessThan(20); expect(weak[0]).toContain('<b class="low">');
    });
    it("どのカードも、{a}・{g} が残らず、1つの効果が1つの文になる", () =>
    {
        for (const d of CARD_DEFS) for (const n of [0, 1, 2])
        {
            const lines = seen(cardLines({ id: d.id, a: d.a, g: d.g, n }));
            expect(lines.length, d.name).toBeGreaterThan(0);
            for (const s of lines) { expect(s, d.name).not.toMatch(/[{}]/); expect(s.indexOf("。"), d.name).toBe(s.length - 1); }
        }
    });
    it("大事な言葉に色の印が付く。カードの種類の名前（守りカード）には付かない", () =>
    {
        expect(cardLines({ a: 0, g: 5, n: 0 })[0]).toContain('<i class="kw">守り</i>');
        const d = CARD_DEFS.find(x => x.text.includes("守りカード"));
        expect(d).toBeDefined(); expect(cardLines({ id: d!.id, a: d!.a, g: d!.g, n: 0 }).join("")).toMatch(/守りカード/);
    });
    it("カード以外の説明も、1つの文が1行になり、同じ言葉に色が付く。文が無ければ空", () =>
    {
        expect(sayHtml("戦いのはじめに、体力を2失う。守り5を得る。").match(/<span class="ln">/g)).toHaveLength(2);
        expect(sayHtml("守り5を得る。")).toContain('<i class="kw">守り</i>'); expect(sayHtml(undefined)).toBe("");
        expect(sayHtml("<b>。")).toContain("&lt;b&gt;");
    });

    it("剣の山：手札が全部攻撃のときの数にも、武器の＋が入る。手札の様子で変わった攻撃（a）も、文に出る", () =>
    {
        const d = CARD_DEFS.find(x => x.allAttackA !== undefined)!, c = { a: d.a, g: d.g, n: 0, id: d.id }, text = (x: { a?: number; ba?: number }): string => cardLines(c, x).join("").replace(/<[^>]*>/g, "");
        expect(text({ ba: 2 })).toContain(String(d.a + 2)); expect(text({ ba: 2 })).toContain(String(d.allAttackA! + 2)); expect(text({ a: d.allAttackA! })).not.toContain(d.a + "ダメージ");
    });
    it("エネルギーを全部使うカードのコストは「X」。コストが下がっても、X のままで、色も変えない。ほかのカードは、下がった数と色になる", () =>
    {
        const cost = (id: string, now?: number): string => costHtml({ id, a: 0, g: 0, n: 0 }, now).replace("</span>", ""), x = CARD_DEFS.find(d => d.xHits !== undefined)!.id, two = CARD_DEFS.find(d => d.cost === 2)!.id;
        for (const now of [undefined, 0, 1, 3]) expect(cost(x, now)).toBe('<span class="cost">X');
        expect([cost(two), cost(two, 2), cost(two, 1), cost(two, 3)]).toEqual(['<span class="cost">2', '<span class="cost">2', '<span class="cost less">1', '<span class="cost">3']);
        expect([costHtml({ a: 5, g: 0, n: 0 }), costHtml({ a: 5, g: 0, n: 0 }, 0)]).toEqual(['<span class="cost">1</span>', '<span class="cost less">0</span>']);
    });
});
