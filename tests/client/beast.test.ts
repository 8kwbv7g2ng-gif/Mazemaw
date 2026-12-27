// 召喚獣の霊と、運まかせのくじの計算（fightshow.ts）
import { describe, expect, it } from "vitest";
import { BEASTS, beastSpot, hasReel, missText, reelOf, stopsAt, strikes } from "../../src/client/fightshow";
import { BEAST } from "../../src/client/skin";
import cards from "../../data/cards.json";
import events from "../../data/events.json";
import gear from "../../data/gear.json";
import passives from "../../data/passives.json";

describe("召喚獣の霊", () =>
{
    it("データに出てくる召喚獣は、どれも絵がある", () =>
    {
        const names = new Set<string>(), walk = (x: unknown): void =>
        {
            if (Array.isArray(x)) x.forEach(walk);
            else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (["summon", "ghost", "pup"].includes(k) && v && typeof v === "object" && "name" in v) names.add(String(v.name)); walk(v); }
        };
        [cards, events, gear, passives].forEach(walk);
        expect(names.size).toBeGreaterThanOrEqual(9);
        expect([...names].filter(n => !(BEASTS as readonly string[]).includes(n))).toEqual([]);
    });
    it("倒れている敵はねらわず、倒しきったら、次の敵へ向かう", () =>
    {
        expect(strikes([{ atk: 10 }, { atk: 10 }, { atk: 10 }], [0, 12, 30])).toEqual({ to: [[1], [1], [2]], won: false });
        expect(strikes([{ atk: 10 }], [5])).toEqual({ to: [[0]], won: true });
    });
    it("敵全体に当たる霊は、生きている敵の全部に当たる。倒した敵には、次の霊は当たらない", () =>
    {
        expect(strikes([{ atk: 6, all: true }, { atk: 6 }, { atk: 6, all: true }], [5, 0, 15])).toEqual({ to: [[0, 2], [2], [2]], won: true });
        expect(strikes([{ atk: 6, all: true }], [5, 7])).toEqual({ to: [[0, 1]], won: false });
    });
    it("全部倒したあとの霊も、場所が無くならない（最初の敵の所へ向かう）", () => expect(strikes([{ atk: 10 }, { atk: 10, all: true }], [5]).to).toEqual([[0], [0]]));
    it("1〜3体のどれでも、霊の全身が、描く範囲に入る", () =>
    {
        for (let n = 1; n <= 3; n++) for (let i = 0; i < n; i++)
        {
            const [x, y, w] = beastSpot(i, n);
            expect(x - w / 2).toBeGreaterThanOrEqual(0); expect(x + w / 2).toBeLessThanOrEqual(BEAST.w);
            expect(y).toBeGreaterThanOrEqual(0); expect(y + w * 353 / 412 * 0.87).toBeLessThanOrEqual(BEAST.h);
        }
    });
});

describe("運まかせの、くじ", () =>
{
    it("手品の数字の文から、当たりはずれが分かる。強運の2倍も当たり", () =>
    {
        expect(reelOf("k259", "－17")).toBe(true);
        expect(reelOf("k259", "大当たり！ －34")).toBe(true);
        expect(reelOf("k259", "守り ＋8")).toBe(false);
        expect(reelOf("k259", "手品")).toBe(false);
    });
    it("手品のほかは、攻撃50以上の運まかせのカードだけに、くじを付ける", () =>
    {
        const named = cards.cards.filter(c => hasReel(c.id)).map(c => c.name);
        expect(named).toEqual(expect.arrayContaining(["手品", "大当たり", "大博打", "命懸けの一撃", "起死回生"]));
        expect(cards.cards.filter(c => hasReel(c.id) && c.name !== "手品").every(c => "gamble" in c && c.a >= 50)).toBe(true);
        for (const n of ["賭けの一撃", "一点張り", "幸運の五連"]) expect(named).not.toContain(n);
        expect(hasReel(undefined)).toBe(false); expect(reelOf("k13", "－29")).toBeNull();
    });
    it("はずれたら、カードの名前ではなく「はずれ…」と出す。守りが付いたときは、その数字を出す", () =>
    {
        expect(missText("大当たり")).toBe("はずれ…"); expect(missText("守り ＋8")).toBe("守り ＋8");
    });
    it("くじを出すカードは、運まかせのカード", () => expect(cards.cards.find(c => c.id === "k259")).toMatchObject({ name: "手品", gamble: {} }));
    it("当たりは3つそろい、はずれは最後だけちがう", () =>
    {
        expect([0, 1, 2].map(i => stopsAt(i, true))).toEqual([0, 0, 0]);
        expect([0, 1, 2].map(i => stopsAt(i, false))).toEqual([0, 0, 1]);
    });
});
