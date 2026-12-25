import { describe, expect, it } from "vitest";
import { type Card, cardDef } from "../../src/core";
import recipes from "../../data/recipes.json";
import { fromText, madeLabel, madeOf, mateHint, mixSay, mixesOf, whyNot } from "../../src/client/mix";

const atk: Card = { a: 6, g: 0, n: 0 }, def: Card = { a: 0, g: 5, n: 0 };
const r = (recipes as { recipes: { a: string; b: string; result: string }[] }).recipes[0]!;
const mk = (id: string): Card => { const d = cardDef(id)!; return { a: d.a, g: d.g, n: 0, id }; };

describe("合成の見える化（#76）", () =>
{
    it("1枚目を選ぶ前は、相手のいるカードが光る。選ぶと、相手だけが光り、できあがりが付く", () =>
    {
        const hand = [atk, atk, mk(r.a)];
        expect(mixesOf(hand, null).map(x => x.k)).toEqual(["mate", "mate", "off"]);
        const m = mixesOf(hand, 0);
        expect(m.map(x => x.k)).toEqual(["main", "mate", "off"]);
        expect(m[1]).toEqual({ k: "mate", made: { a: 15, g: 0, n: 1 } });
    });
    it("レシピの相手も光り、できあがりは新しいカードになる", () =>
    {
        const m = mixesOf([mk(r.a), mk(r.b), atk], 0), x = m[1]!;
        expect(x.k === "mate" && x.made?.id).toBe(r.result); expect(m[2]!.k).toBe("off");
        expect(madeLabel(mk(r.a), mk(r.result), {})).toBe(cardDef(r.result)!.name);
    });
    it("できあがりの数字は、手札のカードと同じく、武器などの分も入る", () =>
    {
        expect(madeLabel(atk, { a: 15, g: 0, n: 1 }, {})).toBe("15"); expect(madeLabel(atk, { a: 15, g: 0, n: 1 }, { ba: 3 })).toBe("18");
        expect(madeLabel(atk, { a: 8, g: 6, n: 1 }, {})).toBe("8／6"); expect(madeLabel(def, { a: 0, g: 13, n: 1 }, { ba: 3, bg: 1 })).toBe("14");
    });
    it("合わない2枚には、相手が何かまで書いた理由が出る", () =>
    {
        expect(whyNot(atk, mk(r.a))).toContain("「斬撃」と「" + cardDef(r.a)!.name + "」は合成できない");
        expect(mateHint(mk(r.a))).toContain("「" + cardDef(r.b)!.name + "」");
    });
    it("案内の文：理由があれば先に言う。相手がいないとき、合成できる2枚が無いときは、そう言う", () =>
    {
        expect(mixSay([atk, atk], 0, "")).toContain("合わせる相手を選ぼう"); expect(mixSay([atk, atk], 0, "だめ\nなぜなら")).toBe("だめ\nなぜなら");
        expect(mixSay([atk, mk(r.a)], 1, "")).toContain("手札に無い"); expect(mixSay([atk, mk(r.a)], null, "")).toContain("合成できる2枚がない");
    });
    it("同じできあがりは、見本を1つにまとめる。残すカードの、もとの札は、枚数でまとめて言う", () =>
    {
        expect(madeOf(mixesOf([atk, atk, atk, def], 0)).length).toBe(2);
        expect(fromText([atk, def, atk])).toBe("「斬撃」×2と「防御」");
    });
});
