// 敵のデータ（data/enemies.json）と、部品に分けた絵（src/client/art/foe。tools/make-enemies.mjs が作る）が、そろっているか
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../data/enemies.json";
import { motionsOf, styleOf } from "../src/client/foes";

interface Art { name: string; k: number; box: number[]; ground: number[]; parts: { n: string; up: number; at: number[]; end?: number[]; w: number; h: number }[] }
const dir = new URL("../src/client/art/foe/", import.meta.url);

describe("敵の絵", () =>
{
    const all = data.floors.flat();
    it("30体すべてに、名前の合う絵と、部品の表がある", () =>
    {
        for (const e of all)
        {
            expect(existsSync(new URL(e.id + ".webp", dir)), e.name).toBe(true);
            expect((JSON.parse(readFileSync(new URL(e.id + ".json", dir), "utf-8")) as Art).name).toBe(e.name);
        }
    });
    it("動きを付けるための形：部品は6つ以上で名前が重ならず、親をたどると1つの根元（torso）に着く", () =>
    {
        for (const e of all)
        {
            const a = JSON.parse(readFileSync(new URL(e.id + ".json", dir), "utf-8")) as Art, names = a.parts.map(p => p.n);
            expect(names.length, e.name).toBeGreaterThanOrEqual(6); expect(new Set(names).size).toBe(names.length);
            expect(names).toContain("head"); expect(names).toContain("torso");
            for (const p of a.parts) { let i = a.parts.indexOf(p), n = 0; while ((a.parts[i]?.up ?? -1) >= 0 && n++ < 20) i = a.parts[i]!.up; expect(a.parts[i]!.n, e.name + " の " + p.n).toBe("torso"); }
        }
    });
    it("30体すべてに4つの動きがある。攻撃は0.35秒以内に当たり、立ち姿へ戻る。倒れたら、戻らない", () =>
    {
        for (const e of all)
        {
            const m = motionsOf(e.id);
            for (const n of ["idle", "attack", "hurt", "down"])
            {
                const k = m[n]!.keys, times = k.map(x => x.t);
                expect(times, e.name + " の " + n).toEqual([...times].sort((a, b) => a - b)); expect(times.at(-1)).toBe(m[n]!.len);
                expect(Object.keys(k.at(-1)!.p).length > 0, e.name + " の " + n).toBe(n === "down");
            }
            expect(m.idle!.loop).toBe(true); expect(m.down!.stay).toBe(true);
            expect(m.attack!.hit).toBeGreaterThan(0); expect(m.attack!.hit).toBeLessThanOrEqual(0.35);
        }
    });
    it("大技・ためる構え・倒れ方は、30体とも専用。大技は0.4〜0.9秒で当たり、光を出して、立ち姿へ戻る", () =>
    {
        const own = all.map(e => motionsOf(e.id));
        for (const n of ["ready", "skill", "down"]) expect(new Set(own.map(m => JSON.stringify(m[n]))).size, n).toBe(30);
        all.forEach((e, i) =>
        {
            const { ready, skill } = own[i]!, last = skill!.keys.at(-1)!;
            expect(ready!.loop, e.name).toBe(true); expect(ready!.keys.at(-1)!.p, e.name).toEqual(ready!.base);      // くり返しの、終わりと始めが同じ
            expect(skill!.base, e.name).toEqual(ready!.base);                                                      // 構えから、そのまま技へつながる
            expect(skill!.hit, e.name).toBeGreaterThanOrEqual(0.4); expect(skill!.hit, e.name).toBeLessThanOrEqual(0.9);
            expect(last.p, e.name).toEqual({}); expect(last.t).toBe(skill!.len); expect(skill!.fx!.length, e.name).toBeGreaterThan(0);
            const times = skill!.keys.map(k => k.t); expect(times, e.name).toEqual([...times].sort((a, b) => a - b));
        });
    });
    it("専用の動きに書いた部品の名前は、その敵の絵にある（書きまちがえると、動かないまま気づけない）", () =>
    {
        for (const e of all)
        {
            const a = JSON.parse(readFileSync(new URL(e.id + ".json", dir), "utf-8")) as Art, m = motionsOf(e.id), known = new Set(["root", ...a.parts.map(p => p.n), ...styleOf(e.id).feet.map(f => f[2])]);
            for (const n of ["ready", "skill", "down"]) for (const k of m[n]!.keys) for (const part of Object.keys(k.p)) expect(known.has(part), e.name + " の " + n + "：" + part).toBe(true);
            for (const part of Object.keys(m.down!.loose ?? {})) expect(known.has(part), e.name + " の down で外れる：" + part).toBe(true);
        }
    });
    it("床に着けておく足は、どの敵も、ももとすねの部品がつながっている", () =>
    {
        for (const e of all)
        {
            const a = JSON.parse(readFileSync(new URL(e.id + ".json", dir), "utf-8")) as Art, at = (n: string): number => a.parts.findIndex(p => p.n === n);
            for (const [up, low] of styleOf(e.id).feet) if (at(up) >= 0 && at(low) >= 0) { expect(a.parts[at(low)]!.up, e.name + " の " + low).toBe(at(up)); expect(a.parts[at(low)]!.end, e.name + " の " + low).toHaveLength(2); }
        }
    });
});
