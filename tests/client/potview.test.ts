import { describe, expect, it } from "vitest";
import { potPick } from "../../src/client/cardlist";
import type { Card } from "../../src/core";

describe("錬金の釜で、合成する2枚を選ぶ", () =>
{
    const atk: Card = { a: 6, g: 0, n: 0 }, def: Card = { a: 0, g: 5, n: 0 }, lone: Card = { a: 5, g: 0, n: 0, id: "k7" }, deck = [atk, { ...atk }, def, lone];
    const press = (...is: number[]): { pick: number[]; msg: string } => is.reduce((s, i) => potPick(deck, s.pick, i), { pick: [] as number[], msg: "" });
    it("同じカードは1つにまとめて見せているので、同じ所を2回押すと、その中の2枚になる。もう一度押すと、選び直し", () =>
    {
        expect(press(0).pick).toEqual([0]); expect(press(0, 0).pick).toEqual([0, 1]); expect(press(0, 0, 0).pick).toEqual([]);
    });
    it("別のカードを押すと、合わせるほうが入れかわる。メインを押すと、選び直し", () =>
    {
        expect(press(0, 2).pick).toEqual([0, 2]); expect(press(0, 0, 2).pick).toEqual([0, 2]); expect(press(0, 2, 2).pick).toEqual([0]); expect(press(0, 2, 0).pick).toEqual([]);
        expect(press(2, 2).pick).toEqual([]); expect(press(2, 0).pick).toEqual([2, 0]);
    });
    it("合わないカードは、理由を出して、メインは選んだまま。相手のいないカードは、メインにできない", () =>
    {
        const a = press(0, 3); expect(a.pick).toEqual([0]); expect(a.msg).toContain("合成できない");
        const b = press(3); expect(b.pick).toEqual([]); expect(b.msg).toContain("デッキにない");
    });
});
