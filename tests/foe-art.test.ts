// 敵のデータ（data/enemies.json）と、部品に分けた絵（src/client/art/foe。tools/make-enemies.mjs が作る）が、そろっているか
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../data/enemies.json";

interface Art { name: string; k: number; box: number[]; ground: number[]; parts: { n: string; up: number; at: number[]; w: number; h: number }[] }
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
});
