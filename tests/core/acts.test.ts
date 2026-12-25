import { describe, expect, it } from "vitest";
import { Battle, Card, Note, Rng, Run, applyAction, beginRound, joinBattle, newBattle, newRun, parseMsg, PROTOCOL_VERSION } from "../../src/core";

/** ひとりで、体力 500 の敵 n 体と戦っている場面。dmg は敵ごとの攻撃（0 は攻撃しない） */
function fight(dmg: number[], hand: Card[], block = 0): { run: Run; b: Battle }
{
    const run = newRun(5, 1), fs = run.floor; run.picks = {};
    const b = newBattle("solo", { name: "敵", max: 500, pat: [[dmg[0] ?? 0, "self"]] }, [0]);
    if (dmg.length > 1) b.mobs = dmg.slice(1).map((d, i) => ({ name: "手下" + i, max: 500, hp: 500, pat: [[d, "self"]] as [number, "self"][] }));
    joinBattle(b, 0, [], new Rng(1), 60); beginRound(b, new Rng(1), {});
    const s = b.st[0]!; s.hand = hand; s.energy = 20; s.block = block;
    run.solo[0] = b; fs.step[0] = "event";
    return { run, b };
}
const note = (run: Run, a: Parameters<typeof applyAction>[2]): Note => { const r = applyAction(run, 0, a); if (!r.ok) throw new Error(r.reason); return r.note; };

describe("動きの知らせ（画面が、キャラの動きを選ぶ）", () =>
{
    it("基本の攻撃カードは hit、名前の付いた攻撃カードは cast。foes は当たった敵", () =>
    {
        const { run } = fight([5, 5], [{ a: 6, g: 0, n: 1 }, { a: 8, g: 0, n: 1, id: "k194" }, { a: 0, g: 5, n: 1 }]);
        expect(note(run, { t: "card", i: 0, e: 1 }).fx).toMatchObject({ side: "enemy", act: "hit", foes: [1] });
        expect(note(run, { t: "card", i: 0, e: 0 }).fx).toMatchObject({ side: "enemy", act: "cast", foes: [0] });      // 光の槍
        const guard = note(run, { t: "card", i: 0 }).fx;
        expect(guard).toMatchObject({ side: "me" }); expect(guard?.act).toBeUndefined();      // 守りのカードを出しただけでは、動かない
    });
    it("敵に当てるアイテムは、基本の攻撃と同じ hit。foes は、当たった敵（倒れた敵の次）", () =>
    {
        const { run, b } = fight([5, 5], []);
        b.enemy.hp = 0; run.members[0]!.items = ["b3"];      // 火炎びん
        expect(note(run, { t: "use", i: 0 }).fx).toMatchObject({ side: "enemy", act: "hit", foes: [1] });
    });
    it("敵の攻撃を防ぎきれば guard、体力が減れば hurt", () =>
    {
        expect(note(fight([5, 0, 3], [], 50).run, { t: "end" }).fx).toMatchObject({ side: "me", act: "guard" });
        expect(note(fight([5, 4], []).run, { t: "end" }).fx).toMatchObject({ side: "me", act: "hurt" });
        expect(note(fight([4, 5], [], 4).run, { t: "end" }).fx).toMatchObject({ side: "me", act: "hurt" });      // 1体だけに破られた
    });
    it("攻撃を防いで、毒で体力が減ったときは guard（数字は毒の分）", () =>
    {
        const { run, b } = fight([5], [], 50);
        b.st[0]!.ail = { poison: 3 };
        expect(note(run, { t: "end" }).fx).toMatchObject({ text: "－3", act: "guard" });
    });
    it("攻撃してこなければ、動きは無い", () => expect(note(fight([0], []).run, { t: "end" }).fx?.act).toBeUndefined());
    it("仲間へ送っても残る。形が違うものは捨て、無くても読める", () =>
    {
        const send = (fx: unknown): unknown => { const m = parseMsg({ v: PROTOCOL_VERSION, t: "state", run: {}, note: { msg: "", fx } }); return m?.t === "state" ? m.note?.fx : null; };
        expect(send({ text: "a", side: "me", act: "cast", foes: [0, 2, "x", -1, 99] })).toEqual({ text: "a", side: "me", act: "cast", foes: [0, 2] });
        expect(send({ text: "a", side: "me", act: "x", foes: [0] })).toEqual({ text: "a", side: "me" });
        expect(send({ text: "a", side: "me", act: "hurt" })).toEqual({ text: "a", side: "me", act: "hurt" });
    });
});
