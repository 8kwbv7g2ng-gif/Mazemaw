import { describe, expect, it } from "vitest";
import { CARD_DEFS, effDef, type Card } from "../../src/core";
import { type CardNums, cardLines, costHtml, fromText, sayHtml } from "../../src/client/cardtext";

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
    it("反転回復のダメージは、攻撃と同じ大きさの字で出る。手札の外では、カードの数。手札では、いま出したときの数", () =>
    {
        const list = CARD_DEFS.filter(d => /反転回復で、(敵全体に)?\d/.test(d.text)); expect(list.length).toBeGreaterThan(5);
        for (const d of list) for (const n of [0, 1])
        {
            const c = { id: d.id, a: d.a, g: d.g, n }, base = effDef(c)!.revHeal!, up = base + 9;      // （変更前 99。合成した「呪詛の奔流」は120なので、増えた数にならない）
            expect(cardLines(c).join(""), d.name).toContain("<b>" + base + "</b>"); expect(cardLines(c, { rev: up }).join(""), d.name).toContain('<b class="more">' + up + "</b>"); expect(cardLines(c, { rev: base }).join(""), d.name).toContain("<b>" + base + "</b>"); expect(seen(cardLines(c, { rev: up })).join(""), d.name).not.toContain("、" + base + "ダメージ");
        }
    });
    it("回復の数は、手札では、増える分を足して、倍にした数で出る", () =>
    {
        const d = CARD_DEFS.find(x => x.heal && !x.once)! ?? CARD_DEFS.find(x => x.heal)!, c = { id: d.id, a: d.a, g: d.g, n: 0 }, num = (x?: CardNums): number => Number(/(\d+)回復する/.exec(seen(cardLines(c, x)).join(""))?.[1]);
        expect([num(), num({ heal: { plus: 4, times: 1 } }), num({ heal: { plus: 4, times: 2 } })]).toEqual([d.heal, d.heal! + 4, (d.heal! + 4) * 2]);
    });
    it("運まかせの成功率は、手札では、いまの数で出る（上がっていれば、色の印が付く）。手札の外では、カードの数（合成で育つカードは、育った数）。ほかのカードの％には、さわらない", () =>
    {
        const list = CARD_DEFS.filter(d => d.gamble); expect(list.length).toBeGreaterThan(20);
        for (const d of list)
        {
            const c = { id: d.id, a: d.a, g: d.g, n: 0 }, pct = d.gamble!.pct, at = (x?: CardNums): string => cardLines(c, x).join("");
            expect(at(), d.name).toContain('<b class="pct">' + pct + "</b>"); expect(at({ pct: 99 }), d.name).toContain('<b class="pct more">99</b>'); expect(at({ pct: 5 }), d.name).toContain('<b class="pct">5</b>');
            expect(seen(cardLines(c, { pct: 99 })).join("").replace("99％で", pct + "％で"), d.name).toBe(seen(cardLines(c)).join(""));      // 変わるのは、成功率の1か所だけ
        }
        const grow = CARD_DEFS.find(d => d.growPct)!; expect(seen(cardLines({ id: grow.id, a: grow.a, g: 0, n: 2 }))[0]).toMatch(new RegExp("^" + (grow.gamble!.pct + 2 * grow.growPct!) + "％で"));
        for (const d of CARD_DEFS.filter(x => !x.gamble && x.text.includes("％"))) expect(cardLines({ id: d.id, a: d.a, g: d.g, n: 0 }, { pct: 99 }).join(""), d.name).not.toContain("99");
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
    it("守りの数で殴るカードは、手札では、いま出したときのダメージ（武器の＋・弱体も入れた数）が文に出る。手札の外では、出ない", () =>
    {
        const list = CARD_DEFS.filter(d => d.blockAtk); expect(list.length).toBeGreaterThan(4);
        for (const d of list)
        {
            const c = { a: d.a, g: d.g, n: 0, id: d.id }, text = (x: { a?: number; ba?: number; weak?: boolean }): string => seen(cardLines(c, x)).join("");
            expect(text({ a: 15, ba: 2 }), d.name).toContain("ダメージ（17）を与える"); expect(text({}), d.name).not.toContain("（");
            expect(cardLines(c, { a: 15, weak: true }).join(""), d.name).toMatch(/（(<[^>]*>)*<b class="low">/);
        }
    });
    it("もとの数より増えていれば、金の字になる。武器・防具の＋だけなら、ならない。守りの数で殴るカードは、このカードで得る守りより多く殴れるときだけ", () =>
    {
        const gold = (c: Card, x: CardNums): string => [...cardLines(c, x).join("").matchAll(/<b class="more">(\d+)</g)].map(m => m[1]).join("・"), hit: Card = { a: 6, g: 0, n: 0 }, wall: Card = { a: 0, g: 5, n: 0 };
        expect([gold(hit, { a: 6, ba: 4 }), gold(hit, { a: 12, ba: 4 }), gold(hit, { a: 12, weak: true })]).toEqual(["", "16", ""]); expect([gold(wall, { g: 5, bg: 3 }), gold(wall, { g: 9, bg: 3 }), gold(wall, { g: 5, gp: 150 })]).toEqual(["", "12", "8"]);
        const keen = CARD_DEFS.find(d => d.growA && !d.retired)!, own = keen.a + keen.growA! * 2, c2 = { id: keen.id, a: keen.a, g: 0, n: 2 }; expect([gold(c2, { a: own }), gold(c2, { a: own + 1 })]).toEqual(["", String(own + 1)]);
        for (const d of CARD_DEFS.filter(x => x.blockAtk)) { const c = { id: d.id, a: d.a, g: d.g, n: 0 }, base = Math.floor((d.g + 3) * d.blockAtk!); expect([gold(c, { a: base, bg: 3 }), gold(c, { a: base + 1, bg: 3 })], d.name).toEqual(["", String(base + 1)]); }
    });
    it("盾役のあとは、得る守りの数が1.5倍で出る。育つカードは、合成で増えた分も数に入る", () =>
    {
        expect(seen(cardLines({ a: 0, g: 5, n: 0 }, { bg: 2, gp: 150 }))).toEqual(["守り11を得る。"]);
        const grow = CARD_DEFS.find(d => d.growG)!, keen = CARD_DEFS.find(d => d.growA)!;
        expect(seen(cardLines({ a: 0, g: 10, n: 2, id: grow.id }, { bg: 1 }))[0]).toBe("守り" + (10 + grow.growG! * 2 + 1) + "を得る。");
        expect(seen(cardLines({ a: 10, g: 0, n: 1, id: keen.id }, { ba: 3 }))[0]).toBe(10 + keen.growA! + 3 + "ダメージを与える。"); expect(seen(cardLines({ a: 10, g: 0, n: 1, id: keen.id }, { a: 21, ba: 3 }))[0]).toBe("24ダメージを与える。");      // 手札の数（a）は、育った分まで入れて渡される
    });
    it("エネルギーを全部使うカードのコストは「X」。コストが下がっても、X のままで、色も変えない。ほかのカードは、下がった数と色になる", () =>
    {
        const cost = (id: string, now?: number): string => costHtml({ id, a: 0, g: 0, n: 0 }, now).replace("</span>", ""), x = CARD_DEFS.find(d => d.xHits !== undefined)!.id, two = CARD_DEFS.find(d => d.cost === 2)!.id;
        for (const now of [undefined, 0, 1, 3]) expect(cost(x, now)).toBe('<span class="cost">X');
        expect([cost(two), cost(two, 2), cost(two, 1), cost(two, 3)]).toEqual(['<span class="cost">2', '<span class="cost">2', '<span class="cost less">1', '<span class="cost">3']);
        expect([costHtml({ a: 5, g: 0, n: 0 }), costHtml({ a: 5, g: 0, n: 0 }, 0)]).toEqual(['<span class="cost">1</span>', '<span class="cost less">0</span>']);
    });
});
