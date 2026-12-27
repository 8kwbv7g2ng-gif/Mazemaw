// 戦いの状態から、敵の絵の見せ方（構え・かくす部品・次の番の動き）を決める所（src/client/foelook.ts）
import { describe, expect, it } from "vitest";
import { type Battle, type Foe, Rng, beginRound, endRound, foeCount, foeDef, foeHp, joinBattle, newBossBattle, newSoloBattle, starterDeck } from "../src/core";
import { lookOf, shownFoes } from "../src/client/foelook";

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
/** ボスとの戦い（1人） */
function boss(id: string): Battle { const b = newBossBattle(1, 1, [0], foeDef(id)!); joinBattle(b, 0, starterDeck(), rng, 40); beginRound(b, rng, {}); return b; }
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
    it("2階の、数の減る部品：わた・薬・角の灯・ぬすんだコイン。じゃんけんは、出す手の指だけを見せる", () =>
    {
        const all = (id: string, base: string): string[] => Array.from({ length: foeDef(id)!.trait!.n! }, (_, k) => base + (k + 1));
        for (const [id, base] of [["b9", "wool"], ["b17", "vial"], ["b28", "fire"]] as const)
        {
            const b = meet(id); expect(lookOf(b, 0).hide, id).toEqual([]);
            b.enemy.t!.lv = 1; expect(lookOf(b, 0).hide, id).toEqual(all(id, base).slice(1));
            b.enemy.t!.lv = 0; expect(lookOf(b, 0).hide, id).toEqual(all(id, base));
        }
        const crow = meet("b27"); expect(lookOf(crow, 0).hide).toEqual(["coins"]); crow.enemy.t = { ...crow.enemy.t, loot: { 0: 3 } }; expect(lookOf(crow, 0).hide).toEqual([]);
        const hand = meet("b1"), rock = lookOf(hand, 0).hide, scissors = lookOf(upTo(hand, 2), 0).hide, paper = lookOf(upTo(hand, 3), 0).hide;
        expect(rock).toContain("up1"); expect(scissors).toContain("fold12"); expect(scissors).not.toContain("fold34"); expect(paper).toEqual(expect.arrayContaining(["fold12", "fold34"]));
    });
    it("骨玉は、体力（ぶつかる強さ）が大きいほど大きい。いっぱいなら、もとの大きさ", () =>
    {
        const b = meet("b14"), orb = 1, f = foeHp(b, orb), size = (): number => lookOf(b, orb).size ?? 1; expect(f.id).toBe("b14b");
        const small = size(); f.hp = f.max / 2; const half = size(); f.hp = f.max; expect(size()).toBe(1); expect(small).toBeLessThan(half); expect(half).toBeLessThan(1); expect(lookOf(b, 0).size).toBeUndefined();
    });
    it("攻めどきの番は、力が抜けた構え（slump）。逃げる番は away", () =>
    {
        const boar = meet("b26"); expect(lookOf(boar, 0).stance).toBe("idle"); boar.enemy.t!.trip = boar.turn; expect(lookOf(boar, 0)).toMatchObject({ stance: "slump", act: "" });
        const bier = boss("z22"); expect(lookOf(bier, 0)).toMatchObject({ stance: "idle", act: "act" }); for (const m of bier.mobs!) m.hp = 0; expect(lookOf(bier, 0)).toMatchObject({ stance: "slump", act: "" });      // かつぎ手がいないと、棺は床に落ちる
        const crow = meet("b27"); expect(lookOf(upTo(crow, foeDef("b27")!.trait!.turns!), 0).act).toBe("away");
    });
    it("並ぶ順番：通せんぼはいちばん左、道具を選ばせる敵がその次、出てきた敵は、出した敵のすぐ左", () =>
    {
        const ids = (b: Battle): (string | undefined)[] => shownFoes(b).map(i => foeHp(b, i).id), wall = "a3";
        expect(foeDef(wall)!.trait!.k).toBe("wall"); expect(ids(meet("b1", "b18", wall))).toEqual([wall, "b18", "b1"]);
        expect(ids(meet("b9", "b14", "b3"))).toEqual(["b9", "b14b", "b14", "b3"]);
        const two = meet("b14", "b14"); expect(shownFoes(two)).toHaveLength(foeCount(two)); expect(ids(two)).toEqual(["b14b", "b14", "b14"]); two.enemy.hp = 0; expect(shownFoes(two)).toEqual([0, 2, 1]);      // 玉は1つだけ。生きているほうの前に立つ
    });
    it("とむらいの行列は、棺をかつぎ手より手前に描く。棺の主が起きたら、倒れたかつぎ手は出さない", () =>
    {
        const b = boss("z22"); expect(shownFoes(b)).toEqual([1, 2, 0]);
        b.mobs![0]!.hp = 0; expect(shownFoes(b)).toEqual([1, 2, 0]); b.enemy.hp = Math.floor(b.enemy.max / 2); b.st[0]!.block = 999; endRound(b, rng); beginRound(b, rng, {});
        expect(foeHp(b, 0).id).toBe("z22m"); expect(shownFoes(b)).toEqual([0, 2]);
    });
});
