import { describe, expect, it } from "vitest";
import { Good, Run, applyAction, newRun } from "../../src/core";
import { bagIndex, takeShelf, tradesSince } from "../../src/client/trades";

const STOCK: Good[] = [
    { sid: "c0", kind: "card", card: { a: 5, g: 0, n: 0 }, price: 12 }, { sid: "w0", kind: "weapon", id: "w1", price: 40 }, { sid: "w1", kind: "weapon", id: "w3", price: 6 },
    { sid: "a0", kind: "armor", id: "a1", price: 20 }, { sid: "i0", kind: "item", id: "i1", price: 10 }, { sid: "r0", kind: "relic", id: "r1", price: 30 },
];

/** 2人が、同じ店にいるところから始める */
function shop(): { r: Run; look: () => ReturnType<typeof takeShelf> }
{
    const r = newRun(5, 2); r.picks = {};      // パッシブを選ぶ所は飛ばす
    const stock = STOCK.map(g => ({ ...g }));
    (r.floor.map.tiles[0]![0]!).stock = stock;
    for (const p of [0, 1]) { r.ev[p] = { type: "shop", at: [0, 0] } as NonNullable<Run["ev"][number]>; r.floor.step[p] = "event"; r.members[p]!.coin = 100; }
    return { r, look: () => takeShelf("0", stock, r.members) };
}
function act(r: Run, p: number, a: Parameters<typeof applyAction>[2]): void { const x = applyAction(r, p, a); if (!x.ok) throw new Error(x.reason); }

describe("店の売り買いを、前と後から見つける（動きのもと）", () =>
{
    it("どの種類の品も、買った人と品物が分かる", () =>
    {
        for (const g of STOCK) for (const p of [0, 1])
        {
            const { r, look } = shop(), a = look();
            act(r, p, { t: "buy", sid: g.sid });
            expect(tradesSince(a, look(), 0)).toMatchObject([{ t: "buy", who: p, good: { sid: g.sid }, old: null }]);
        }
    });
    it("買い替えると、引き取られた装備も分かる。同じ武器への買い替えや、お金が増える買い替えも見つける", () =>
    {
        const { r, look } = shop(); r.members[0]!.weapon = "w3"; const a = look();
        act(r, 0, { t: "buy", sid: "w1" });
        const b = look();
        expect(tradesSince(a, b, 0)).toMatchObject([{ t: "buy", who: 0, good: { sid: "w1" }, old: "w3" }]);
        r.members[0]!.weapon = "w2"; const c = look();
        act(r, 0, { t: "buy", sid: "w0" });
        expect(tradesSince(c, look(), 0)).toMatchObject([{ t: "buy", good: { sid: "w0" }, old: "w2" }]);
    });
    it("売った荷物と、その場所が分かる。同じアイテムが並んでいても、数が合う", () =>
    {
        const { r, look } = shop(), m = r.members[0]!; m.weapon = "w3"; m.armor = "a1"; m.items = ["i1", "b1", "b1"];
        let a = look();
        act(r, 0, { t: "sell", slot: "item", i: 0 }); expect(tradesSince(a, look(), 0)).toEqual([{ t: "sell", who: 0, slot: "item", i: 0, id: "i1" }]);
        a = look(); act(r, 0, { t: "sell", slot: "item", i: 1 }); expect(tradesSince(a, look(), 0)).toEqual([{ t: "sell", who: 0, slot: "item", i: 1, id: "b1" }]);
        a = look(); act(r, 0, { t: "sell", slot: "weapon" }); expect(tradesSince(a, look(), 0)).toMatchObject([{ slot: "weapon", id: "w3" }]);
        a = look(); act(r, 0, { t: "sell", slot: "armor" }); expect(tradesSince(a, look(), 0)).toMatchObject([{ slot: "armor", id: "a1" }]);
    });
    it("捨てたとき・何も変わらないとき・仲間が売ったときは、動きを出さない", () =>
    {
        const { r, look } = shop(); r.members[0]!.items = ["i1"]; r.members[1]!.items = ["i1"]; const a = look();
        expect(tradesSince(a, look(), 0)).toEqual([]);
        act(r, 0, { t: "drop", i: 0 }); expect(tradesSince(a, look(), 0)).toEqual([]);
        const b = look(); act(r, 1, { t: "sell", slot: "item", i: 0 }); expect(tradesSince(b, look(), 0)).toEqual([]);
    });
    it("荷物の列は、持っていない所を詰めて並ぶ", () =>
    {
        const h = shop().look().held[0]!;
        expect(bagIndex({ ...h, weapon: null, armor: "a1" }, "armor", 0)).toBe(0);
        expect(bagIndex({ ...h, weapon: "w1", armor: "a1" }, "armor", 0)).toBe(1);
        expect(bagIndex({ ...h, weapon: "w1", armor: "a1" }, "item", 2)).toBe(4);
        expect(bagIndex({ ...h, weapon: null, armor: null }, "item", 1)).toBe(1);
    });
});
