// 戦いの状態から、敵の絵の見せ方（構え・かくす部品・次の番の動き）を決める所（src/client/foelook.ts）
import { describe, expect, it } from "vitest";
import { type Battle, type Foe, Rng, beginRound, endRound, foeDef, joinBattle, newSoloBattle, starterDeck } from "../src/core";
import { lookOf } from "../src/client/foelook";

const rng = new Rng(7);
/** ids の敵との戦い（1番目の番が始まったところ） */
function meet(...ids: string[]): Battle
{
    const list = ids.map(id => foeDef(id)!), b = newSoloBattle(0, 0, list[0]!);
    if (list.length > 1) b.mobs = list.slice(1).map((e): Foe => ({ id: e.id, name: e.name, max: e.max, hp: e.max, pat: e.pat.map(x => [x[0], x[1]]) }));
    joinBattle(b, 0, starterDeck(), rng, 40);
    beginRound(b, rng, {});
    return b;
}
/** 守りながら、n 番目の番まで進める */
function upTo(b: Battle, n: number): Battle { while (b.turn < n) { b.st[0]!.block = 999; endRound(b, rng); beginRound(b, rng, {}); b.hp[0] = 40; } return b; }

describe("敵の絵の見せ方", () =>
{
    it("ふつうの攻撃は attack、大技の番は、構え（ready）と技の名前。攻撃でない行動は act", () =>
    {
        const b = meet("a8"); expect(lookOf(b, 0)).toEqual({ hide: [], stance: "idle", act: "attack", call: "" });
        expect(lookOf(upTo(b, 3), 0)).toEqual({ hide: [], stance: "ready", act: "skill", call: foeDef("a8")!.skill!.name });
        expect(lookOf(meet("a7"), 0)).toMatchObject({ stance: "idle", act: "act", call: "" });
    });
    it("口を開けて待つ番は wide。眠っている敵は sleep で、何もしない。目を覚ますと、目の部品に替わる", () =>
    {
        expect(lookOf(meet("a2"), 0)).toMatchObject({ stance: "wide", act: "act" });
        const b = meet("a4"), t = foeDef("a4")!.trait!; expect(lookOf(b, 0)).toMatchObject({ stance: "sleep", act: "", hide: ["eyes"] });
        expect(lookOf(upTo(b, t.turns! + 2), 0)).toMatchObject({ stance: "ready", act: "skill", hide: ["lids"] });
    });
    it("けむりで行動が見えない番は、構えで分かってしまわない", () =>
    {
        const b = upTo(meet("a10"), 2); expect(lookOf(b, 0)).toMatchObject({ stance: "idle", act: "skill", call: foeDef("a10")!.skill!.name });
    });
    it("数の減る部品：消えた火・いなくなったねずみ・食べたカード・外れた錠", () =>
    {
        const spider = meet("a9"); expect(lookOf(spider, 0).hide).toEqual([]);
        spider.enemy.t!.fire = 3; expect(lookOf(spider, 0).hide).toEqual(["fire1", "fire2"]);
        spider.enemy.hp = 0; expect(lookOf(spider, 0).hide).toHaveLength(foeDef("a9")!.trait!.n!);
        const rats = meet("a21"), n = foeDef("a21")!.trait!.n!, one = rats.enemy.max / n; expect(lookOf(rats, 0).hide).toEqual([]);
        rats.enemy.hp = one * 3; expect(lookOf(rats, 0).hide).toEqual(["rat4", "rat5", "rat6"]);
        rats.enemy.hp = 0; expect(lookOf(rats, 0).hide).toEqual(["rat2", "rat3", "rat4", "rat5", "rat6"]);      // 先頭は体なので、倒れる動きのために残す
        const box = meet("a11"); expect(lookOf(box, 0).hide).toEqual(["card1", "card2"]);
        box.enemy.ate = [{ p: 0, c: box.st[0]!.hand[0]! }]; expect(lookOf(box, 0).hide).toEqual(["card2"]);
        const bug = meet("a14"); expect(lookOf(bug, 0).hide).toEqual([]);
        bug.enemy.t!.lock = 3; expect(lookOf(bug, 0).hide).toEqual(["lock"]);
    });
    it("倒れた敵は、何もしない", () =>
    {
        const b = meet("a8"); b.enemy.hp = 0; expect(lookOf(b, 0)).toMatchObject({ act: "", call: "", stance: "idle" });
    });
});
