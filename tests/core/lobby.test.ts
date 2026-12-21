import { describe, expect, it } from "vitest";
import { Lobby, MAX_PLAYERS, parseMsg, PROTOCOL_VERSION } from "../../src/core";

describe("lobby（部屋の顔ぶれ）", () =>
{
    it("部屋を作った人は番号0で、入った順に1,2,3が付く", () =>
    {
        const l = new Lobby("ホスト");
        expect(l.join("a", "A")).toBe(1); expect(l.join("b", "B")).toBe(2); expect(l.join("c", "C")).toBe(3);
        expect(l.players().map(p => p.i)).toEqual([0, 1, 2, 3]);
    });
    it("5人目は入れない（null）", () =>
    {
        const l = new Lobby("H"); for (let i = 1; i < MAX_PLAYERS; i++) l.join("p" + i, "P" + i);
        expect(l.join("x", "X")).toBeNull();
    });
    it("抜けた番号は、次に入る人が使う", () =>
    {
        const l = new Lobby("H"); l.join("a", "A"); l.join("b", "B"); l.leave("a");
        expect(l.join("c", "C")).toBe(1);
    });
    it("同じ相手が何度 hello を送っても、番号は増えない", () =>
    {
        const l = new Lobby("H"); l.join("a", "A");
        expect(l.join("a", "A2")).toBe(1); expect(l.count()).toBe(2);
    });
    it("始めるメッセージに、種と人数が入る", () =>
    {
        const l = new Lobby("H"); l.join("a", "A");
        expect(l.start(123)).toEqual({ v: 1, t: "start", seed: 123, players: 2 });
    });
    it("自分の番号を、それぞれに教える", () =>
    {
        const l = new Lobby("H"); l.join("a", "A"); l.join("b", "B");
        expect(l.snapshot("b").you).toBe(2); expect(l.snapshot("a").you).toBe(1);
    });
});

describe("protocol（相手を信用しない）", () =>
{
    it("正しい形は読める", () => expect(parseMsg({ v: PROTOCOL_VERSION, t: "hello", name: "あ" })).toEqual({ v: 1, t: "hello", name: "あ" }));
    it("版が違うと読まない", () => expect(parseMsg({ v: 99, t: "hello", name: "a" })).toBeNull());
    it("形が違うと読まない", () =>
    {
        expect(parseMsg(null)).toBeNull(); expect(parseMsg("x")).toBeNull();
        expect(parseMsg({ v: 1, t: "hello" })).toBeNull(); expect(parseMsg({ v: 1, t: "なぞ" })).toBeNull();
        expect(parseMsg({ v: 1, t: "lobby", players: [{ i: "x", name: "a" }], you: 1 })).toBeNull();
    });
    it("名前は12文字までに切る", () => expect((parseMsg({ v: 1, t: "hello", name: "あ".repeat(50) }) as { name: string }).name.length).toBe(12));
    it("種は符号なし32bitにそろえる", () => expect((parseMsg({ v: 1, t: "start", seed: -1, players: 2 }) as { seed: number }).seed).toBe(4294967295));
});
