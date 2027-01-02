import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import floors from "../../data/floors.json";
import { Rng, genFloorMap, mapBox, mapSize, mergeCard, mergeText, starterDeck, cardsStarter, runSoloFight, roundHalfUp } from "../../src/core";
import type { Card } from "../../src/core";
import { type TraitFight, traitFight, traitFoes } from "../../tools/trait-fights";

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
    it("あそびかたに見せるカードは、最初のデッキに入っている攻撃と守り", () =>
    {
        const { atk, def } = cardsStarter();
        expect(atk.a).toBeGreaterThan(0); expect(atk.g).toBe(0); expect(def.g).toBeGreaterThan(0);
        expect(starterDeck()).toEqual(expect.arrayContaining([atk, def]));
    });
    it("攻撃6+6 の合成は 15（+25%）", () => expect(mergeCard({ a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 })).toEqual({ a: 15, g: 0, n: 1 }));
    it("攻撃と守りを合成すると両方が育つ", () => expect(mergeCard({ a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 })).toEqual({ a: 8, g: 6, n: 1 }));
    it("合成のひとことは、数字で言う。両方あるカードは「8／6」、別のカードになったときと数字の無いカードは名前で言う", () =>
    {
        const say = (x: Card, y: Card): string => mergeText(x, y, mergeCard(x, y)), k = (id: string): Card => ({ a: 0, g: 0, n: 0, id });
        expect(say({ a: 6, g: 0, n: 0 }, { a: 6, g: 0, n: 0 })).toBe("6 ＋ 6 → 15");
        expect(say({ a: 6, g: 0, n: 0 }, { a: 0, g: 5, n: 0 })).toBe("6 ＋ 5 → 8／6");
        expect(say(k("k10"), k("k10"))).toBe("「集中＋」になった！");
        expect(say(k("k58"), k("k61"))).toBe("「紅蓮の血潮」になった！");
    });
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
    it("通れるマスの数は人数で決まり、箱からはみ出さない。壁は通れない", () =>
    {
        for (const n of [2, 3, 4]) for (let seed = 1; seed <= 20; seed++)
        {
            const m = genFloorMap(new Rng(seed), n);
            const [w, h] = mapBox(n);
            expect([m.w, m.h]).toEqual([w, h]);
            const open = m.tiles.flat().filter(t => t.type !== "wall").length;
            expect(open).toBeLessThanOrEqual(mapSize(n)); expect(open).toBeGreaterThanOrEqual(mapSize(n) - 4);
            expect(m.tiles[m.start[1]]![m.start[0]]!.type).toBe("start");
            expect(m.tiles[m.boss[1]]![m.boss[0]]!.type).toBe("boss");
        }
    });
    it("すべての通路が、スタートから歩いてたどり着ける。ボスは道のりが遠い", () =>
    {
        for (const n of [2, 3, 4]) for (let seed = 1; seed <= 30; seed++)
        {
            const m = genFloorMap(new Rng(seed), n);
            const dist = new Map<string, number>([[m.start.join(), 0]]); const q = [m.start];
            for (let i = 0; i < q.length; i++)
            {
                const [x, y] = q[i]!;
                for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
                {
                    const t = m.tiles[y + b]?.[x + a];
                    if (t && t.type !== "wall" && !dist.has([x + a, y + b].join())) { dist.set([x + a, y + b].join(), dist.get([x, y].join())! + 1); q.push([x + a, y + b]); }
                }
            }
            expect(dist.size).toBe(m.tiles.flat().filter(t => t.type !== "wall").length);
            expect(dist.get(m.boss.join())!).toBeGreaterThanOrEqual(Math.floor(Math.max(...dist.values()) * 3 / 4));
        }
    });
    it("四角くない：箱の中に、壁がたくさんある。種が違えば、形も違う", () =>
    {
        const shape = (seed: number) => genFloorMap(new Rng(seed), 3).tiles.map(r => r.map(t => (t.type === "wall" ? "#" : ".")).join("")).join("/");
        const shapes = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(shape));
        expect(shapes.size).toBeGreaterThanOrEqual(7);
        for (const s of shapes) expect(s.split("#").length - 1).toBeGreaterThanOrEqual(20);
    });
    it("マスの種類の数が、割合どおり（スタートとボス以外）", () =>
    {
        const m = genFloorMap(new Rng(9), 2);
        const rest = m.tiles.flat().filter(t => t.type !== "wall" && t.type !== "start" && t.type !== "boss");
        const ratio = floors.map.tileRatio as Record<string, number>; const total = Object.values(ratio).reduce((a, b) => a + b, 0);
        for (const k of ["fight", "chest", "rest", "trap"]) expect(Math.abs(rest.filter(t => t.type === k).length - ratio[k]! * rest.length / total)).toBeLessThanOrEqual(1);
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
        const fights = expected.traitFights as TraitFight[]; expect([...new Set(fights.map(f => f.id))]).toEqual(traitFoes().map(e => e.id)); expect(traitFoes()).toHaveLength(66);      // 1・2階の、30体ずつとボス3体ずつ
        for (const f of fights) expect(traitFight(f.id, f.seed), f.id).toEqual(f);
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
