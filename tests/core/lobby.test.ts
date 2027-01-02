import { describe, expect, it } from "vitest";
import { canPick, CHARACTERS, defaultChar, isPlayable, Lobby, MAX_PLAYERS, newRun, parseMsg, PLAYABLE, PROTOCOL_VERSION, roleName } from "../../src/core";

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
        expect(l.start(123)).toEqual({ v: PROTOCOL_VERSION, t: "start", seed: 123, players: 2 });
    });
    it("途中の番号の人が抜けたら、始める直前に番号をつめる（部屋を作った人は0のまま）", () =>
    {
        const l = new Lobby("H"); for (const p of ["a", "b", "c"]) l.join(p, p.toUpperCase());
        l.leave("a"); expect(l.players().map(p => p.i)).toEqual([0, 2, 3]);
        l.closeGaps();
        expect(l.players().map(p => [p.i, p.name])).toEqual([[0, "H"], [1, "B"], [2, "C"]]);
        expect(l.snapshot("c").you).toBe(2); expect(l.start(1).players).toBe(3);
        const again = new Lobby("H", ["H", "A", "B"]); again.join("b", "B"); again.closeGaps(); expect(again.snapshot("b").you).toBe(2);      // 続きの席は、動かさない
    });
    it("自分の番号を、それぞれに教える", () =>
    {
        const l = new Lobby("H"); l.join("a", "A"); l.join("b", "B");
        expect(l.snapshot("b").you).toBe(2); expect(l.snapshot("a").you).toBe(1);
    });
});

describe("protocol（相手を信用しない）", () =>
{
    it("正しい形は読める", () => expect(parseMsg({ v: PROTOCOL_VERSION, t: "hello", name: "あ" })).toEqual({ v: PROTOCOL_VERSION, t: "hello", name: "あ" }));
    it("版が違うと読まない", () => expect(parseMsg({ v: 99, t: "hello", name: "a" })).toBeNull());
    it("形が違うと読まない", () =>
    {
        expect(parseMsg(null)).toBeNull(); expect(parseMsg("x")).toBeNull();
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "hello" })).toBeNull(); expect(parseMsg({ v: PROTOCOL_VERSION, t: "なぞ" })).toBeNull();
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "lobby", players: [{ i: "x", name: "a" }], you: 1 })).toBeNull();
    });
    it("名前は12文字までに切る", () => expect((parseMsg({ v: PROTOCOL_VERSION, t: "hello", name: "あ".repeat(50) }) as { name: string }).name.length).toBe(12));
    it("種は符号なし32bitにそろえる", () => expect((parseMsg({ v: PROTOCOL_VERSION, t: "start", seed: -1, players: 2 }) as { seed: number }).seed).toBe(4294967295));
});

describe("lobby（続きから）", () =>
{
    it("前の名前の席に、同じ名前の人が戻る。席が埋まるまで始められない", () =>
    {
        const l = new Lobby("ホスト", ["ホスト", "A", "B"]);
        expect(l.canStart()).toBe(false);
        expect(l.join("x2", "B")).toBe(2);           // 後から来ても、前と同じ席（番号2）
        expect(l.canStart()).toBe(false);
        expect(l.join("x1", "A")).toBe(1);
        expect(l.canStart()).toBe(true);
        expect(l.join("x3", "C")).toBeNull();        // 席が無い
    });
    it("名前が違う人は、空いている席に入る", () =>
    {
        const l = new Lobby("ホスト", ["ホスト", "A", "B"]);
        expect(l.join("x1", "べつの人")).toBe(1);
    });
    it("通常の部屋は、2人から始められる", () =>
    {
        const l = new Lobby("ホスト"); expect(l.canStart()).toBe(false); l.join("a", "A"); expect(l.canStart()).toBe(true);
    });
});

describe("protocol（操作と状態のメッセージ）", () =>
{
    it("正しい操作は読め、おかしな操作は断る", () =>
    {
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "act", a: { t: "move", x: 2, y: 3 } })).toEqual({ v: PROTOCOL_VERSION, t: "act", a: { t: "move", x: 2, y: 3 } });
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "act", a: { t: "shop", x: 1 } })).toEqual({ v: PROTOCOL_VERSION, t: "act", a: { t: "shop" } });
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "act", a: { t: "event", c: "heal" } })).toEqual({ v: PROTOCOL_VERSION, t: "act", a: { t: "event", c: "heal", i: 0 } });
        const ev = { id: "c01", story: ["あ"], gains: ["体力 ＋8"], fight: false };
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "state", run: {}, note: { msg: "x", ev } })).toMatchObject({ note: { msg: "x", ev } });                       // イベントの結果も届く
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "state", run: {}, note: { msg: "x", ev: { id: 1 } } })).toMatchObject({ note: { msg: "x" } });              // 形が違えば、結果だけ捨てる
        for (const bad of [{ t: "move", x: "1", y: 2 }, { t: "move", x: 1.5, y: 2 }, { t: "event", c: "なぞ" }, { t: "card" }, { t: "ぜんぶ消す" }, null, 5])
            expect(parseMsg({ v: PROTOCOL_VERSION, t: "act", a: bad })).toBeNull();
        expect(parseMsg({ v: PROTOCOL_VERSION + 1, t: "act", a: { t: "end" } })).toBeNull();
    });
    it("状態・止まった・合図を読める。状態の中身は、受け取った側が検証する", () =>
    {
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "ping" })).toEqual({ v: PROTOCOL_VERSION, t: "ping" });
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "pause", text: "x" })).toEqual({ v: PROTOCOL_VERSION, t: "pause", text: "x" });
        expect(parseMsg({ v: PROTOCOL_VERSION, t: "state", run: 5 })).toBeNull();
        const m = parseMsg({ v: PROTOCOL_VERSION, t: "state", run: { a: 1 }, note: { msg: "あ", fx: { text: "t", side: "me" } } });
        expect(m && m.t === "state" && m.note).toEqual({ msg: "あ", fx: { text: "t", side: "me" } });
    });
});

describe("キャラを選ぶ", () =>
{
    const charsOf = (l: Lobby) => l.players().map(p => p.char);
    it("選べるのは、はじめから使える5人（役割ごとに1人）", () =>
    {
        expect(PLAYABLE.map(c => c.id)).toEqual(["kiri", "noa", "vio", "yuno", "jack"]);
        expect(new Set(PLAYABLE.map(c => c.role)).size).toBe(5);
        expect(CHARACTERS.filter(c => isPlayable(c.id)).length).toBe(5); expect(isPlayable(undefined)).toBe(false);
    });
    it("テストプレイを入れると、解放していないキャラも選べる。無い id は選べない", () =>
    {
        expect(CHARACTERS.filter(c => canPick(c.id, false)).map(c => c.id)).toEqual(PLAYABLE.map(c => c.id));
        expect(CHARACTERS.filter(c => canPick(c.id, true)).length).toBe(20);
        expect(canPick("なぞ", true)).toBe(false); expect(canPick(undefined, true)).toBe(false);
        for (const c of CHARACTERS) expect(newRun(5, 1, [c.id]).members[0]!.char, c.id).toBe(c.id);
    });
    it("役割の名前は、決めた英語で出る（2026-12-22 ユーザーの決定）", () =>
        expect(PLAYABLE.map(c => roleName(c.role))).toEqual(["Slayer", "Guardian", "Tactician", "Cleric", "Wildcard"]));
    it("選んだキャラで始まる。選んでいない人は、番号から決まるキャラ", () =>
    {
        expect(newRun(5, 1, ["jack"]).members[0]!.char).toBe("jack");
        expect(Object.values(newRun(5, 3, [undefined, "yuno"]).members).map(m => m.char)).toEqual([defaultChar(0), "yuno", defaultChar(2)]);
        expect(newRun(5, 1, ["kiri"])).toEqual(newRun(5, 1));      // キャラは、地図などの運に影響しない
    });
    it("部屋では、はじめは別々のキャラ。選び直せて、全員に見える", () =>
    {
        const l = new Lobby("H"); l.join("a", "A"); l.join("b", "B"); expect(charsOf(l)).toEqual(["kiri", "noa", "vio"]);
        l.pick("host", "yuno"); l.pick("a", "jack"); expect(charsOf(l)).toEqual(["yuno", "jack", "vio"]);
        l.join("a", "A"); expect(charsOf(l)).toEqual(["yuno", "jack", "vio"]);      // もう一度 hello が来ても、選んだキャラは変わらない
        expect(l.snapshot("a").players[1]).toEqual({ i: 1, name: "A", char: "jack" });
    });
    it("同じキャラは2人で選べない（早い者勝ち）。手放せば、ほかの人が選べる", () =>
    {
        const l = new Lobby("H"); l.join("a", "A");
        l.pick("a", "kiri"); expect(charsOf(l)).toEqual(["kiri", "noa"]);
        l.pick("a", "noa"); expect(charsOf(l)).toEqual(["kiri", "noa"]);      // 自分のキャラを選び直しても、そのまま
        l.pick("host", "jack"); l.pick("a", "kiri"); expect(charsOf(l)).toEqual(["jack", "kiri"]);
        l.leave("a"); l.pick("host", "kiri"); expect(charsOf(l)).toEqual(["kiri"]);
    });
    it("後から入った人にも、空いているキャラが割り当たる。4人とも必ず別々", () =>
    {
        for (const c of PLAYABLE)
        {
            const l = new Lobby("H"); l.pick("host", c.id); for (const p of ["a", "b", "c"]) l.join(p, p);
            expect(l.players()[0]!.char).toBe(c.id); expect(new Set(charsOf(l)).size).toBe(4);
        }
    });
    it("知らない id・知らない人は、無視する", () =>
    {
        const l = new Lobby("H"); l.join("a", "A");
        for (const c of ["なぞ", "", undefined]) l.pick("a", c);
        l.pick("x", "jack"); expect(charsOf(l)).toEqual(["kiri", "noa"]);
    });
    it("解放していないキャラも、部屋では受け取る（止めるのは、各自の選ぶ画面）。あとから入る人は、別のキャラになる", () =>
    {
        const l = new Lobby("H"); l.join("a", "A"); l.pick("a", "zakuro"); expect(charsOf(l)).toEqual(["kiri", "zakuro"]);
        l.pick("host", "zakuro"); expect(charsOf(l)).toEqual(["kiri", "zakuro"]);      // 早い者勝ちは、同じ
        l.pick("host", "kanna"); l.join("b", "B"); l.join("c", "C"); expect(new Set(charsOf(l)).size).toBe(4);
    });
    it("前の挑戦の続きでは、キャラを付けない（セーブのキャラを使う）", () =>
    {
        const l = new Lobby("H", ["H", "A"]); l.join("a", "A"); l.pick("a", "jack"); expect(charsOf(l)).toEqual([undefined, undefined]);
    });
    it("メッセージのキャラは、無くてもよい。文字でない・長すぎるものは捨てる", () =>
    {
        const hello = (char: unknown) => parseMsg({ v: PROTOCOL_VERSION, t: "hello", name: "A", char });
        expect(hello("jack")).toEqual({ v: PROTOCOL_VERSION, t: "hello", name: "A", char: "jack" });
        for (const bad of [undefined, 5, {}, "x".repeat(21)]) expect(hello(bad)).toEqual({ v: PROTOCOL_VERSION, t: "hello", name: "A" });
        const m = { v: PROTOCOL_VERSION, t: "lobby", players: [{ i: 0, name: "H", char: "kiri" }, { i: 1, name: "A" }], you: 1 }; expect(parseMsg(m)).toEqual(m);
    });
    it("版1の相手のメッセージは読まない。「版が合わない」の知らせだけは、どの版からでも読める", () =>
    {
        expect(parseMsg({ v: 1, t: "hello", name: "A" })).toBeNull();
        for (const v of [1, PROTOCOL_VERSION, 99]) expect(parseMsg({ v, t: "version", host: 1 })).toEqual({ v: 1, t: "version", host: 1 });
    });
});
