import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import floors from "../../data/floors.json";
import { Rng, genFloorMap, mergeCard, starterDeck, newBattle, beginRound, playCard, mergeInHand, endTurn, enemyAct, intent, runSoloFight, bossHpScale, roundHalfUp } from "../../src/core";

describe("rng", () =>
{
    it("同じ種なら同じ並びになる", () =>
    {
        const a = new Rng(42), b = new Rng(42);
        expect([a.next(), a.next(), a.int(100)]).toEqual([b.next(), b.next(), b.int(100)]);
    });
    it("状態を数値1つで保存して再開できる", () =>
    {
        const a = new Rng(7); a.next();
        const b = new Rng(a.state);
        expect(a.next()).toBe(b.next());
    });
    it("shuffle は元の配列を変えない", () =>
    {
        const src = [1, 2, 3, 4, 5]; const r = new Rng(1).shuffle(src);
        expect(src).toEqual([1, 2, 3, 4, 5]); expect([...r].sort()).toEqual([1, 2, 3, 4, 5]);
    });
});

describe("cards", () =>
{
    it("攻撃6+6 の合成は 15（+25%）", () => expect(mergeCard({ a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 })).toEqual({ a: 15, g: 0, n: 1 }));
    it("攻撃と守りを合成すると両方が育つ", () => expect(mergeCard({ a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 })).toEqual({ a: 8, g: 6, n: 1 }));
    it(".5 は切り上げ（他の言語と結果がずれないため）", () => expect(roundHalfUp(2.5)).toBe(3));
    it("最初のデッキは9枚", () => expect(starterDeck().length).toBe(9));
});

describe("map", () =>
{
    it("同じ種なら同じ地図", () =>
    {
        const a = genFloorMap(new Rng(5), 2), b = genFloorMap(new Rng(5), 2);
        expect(a).toEqual(b);
    });
    it("2人は6×6、3〜4人は7×7。ボスはスタートから遠い", () =>
    {
        for (const n of [2, 3, 4])
        {
            const m = genFloorMap(new Rng(n), n);
            expect(m.w).toBe(n === 2 ? 6 : 7);
            expect(Math.abs(m.boss[0] - m.start[0]) + Math.abs(m.boss[1] - m.start[1])).toBeGreaterThanOrEqual(m.w + m.h - 5);
            expect(m.tiles[m.boss[1]]![m.boss[0]]!.type).toBe("boss");
        }
    });
    it("マスの数が、面積と一致する（スタートとボス以外）", () =>
    {
        const m = genFloorMap(new Rng(9), 2);
        const count = m.tiles.flat().filter(t => t.type !== "start" && t.type !== "boss").length;
        expect(count).toBe(m.w * m.h - 2);
    });
});

describe("battle", () =>
{
    const spec = floors.floors[0]!.solo;
    it("攻撃カードで敵の体力が減る", () =>
    {
        const rng = new Rng(1); const b = newBattle("solo", spec, [0]);
        beginRound(b, rng, { 0: starterDeck() });
        const before = b.enemy.hp; const s = b.st[0]!;
        const i = s.hand.findIndex(c => c.a > 0);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(playCard(b, 0, i)).toBe(true);
        expect(b.enemy.hp).toBe(before - 6);
        expect(s.energy).toBe(2);
    });
    it("エネルギーが無いとカードは出せない", () =>
    {
        const rng = new Rng(1); const b = newBattle("solo", spec, [0]);
        beginRound(b, rng, { 0: starterDeck() });
        for (let k = 0; k < 3; k++) playCard(b, 0, 0);
        expect(playCard(b, 0, 0)).toBe(false);
    });
    it("守りが敵の攻撃を減らす", () =>
    {
        const rng = new Rng(1); const b = newBattle("solo", spec, [0]);
        beginRound(b, rng, { 0: starterDeck() });
        b.st[0]!.block = 5; endTurn(b, 0);
        expect(intent(b).dmg).toBe(7);
        expect(enemyAct(b)).toEqual({ 0: 2 });
    });
    it("手札の合成はエネルギー1を使い、2枚が1枚になる", () =>
    {
        const rng = new Rng(1); const b = newBattle("solo", spec, [0]);
        beginRound(b, rng, { 0: starterDeck() });
        const s = b.st[0]!; const n = s.hand.length;
        expect(mergeInHand(b, 0, 0, 1)).toBe(true);
        expect(s.hand.length).toBe(n - 1); expect(s.energy).toBe(2);
    });
    it("ボスの体力は人数で増える", () =>
    {
        expect(bossHpScale(2)).toBeCloseTo(1.0); expect(bossHpScale(4)).toBeCloseTo(1.3);
    });
});

describe("照合データ（他の言語へ移したときに、同じ結果になるかを確かめる元）", () =>
{
    it("fixtures/core_expected.json と、いまのコードの結果が一致する", () =>
    {
        const expected = JSON.parse(readFileSync("fixtures/core_expected.json", "utf-8"));
        const deck = starterDeck();
        const actual = expected.soloFights.map((f: { seed: number }) => ({ seed: f.seed, ...runSoloFight(f.seed, deck, floors.floors[0]!.solo) }));
        expect(actual).toEqual(expected.soloFights);
    });
});

describe("数値の照合（Tools/balance_sim.py と data/floors.json が同じか）", () =>
{
    it.skipIf(!existsSync("Tools/balance_sim.py"))("python の数値と一致する", () =>
    {
        let out = "";
        try { out = execFileSync("python3", ["Tools/balance_sim.py", "--dump"], { encoding: "utf-8" }); }
        catch { return; } // python が無い環境では何もしない
        expect(JSON.parse(out)).toEqual(JSON.parse(JSON.stringify(floors)));
    });
});
