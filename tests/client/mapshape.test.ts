import { describe, expect, it } from "vitest";
import { arc, mapShape, ringKind } from "../../src/client/mapshape";
import { move, moves, newFloorState, publicView, visible } from "../../src/core/floor";
import { Rng } from "../../src/core/rng";

/** 何歩か歩いた階 */
function walked(seed: number, steps: number)
{
    const rng = new Rng(seed), fs = newFloorState(rng, 2);
    for (let i = 0; i < steps; i++)
    {
        const m = moves(fs, 0);
        if (m.length) { const [x, y] = rng.pick(m); move(fs, 0, x, y); fs.step[0] = "move"; }
    }
    return fs;
}

describe("地図の形", () =>
{
    it("描き直しても、同じ形になる", () => { const fs = walked(3, 8); expect(mapShape(fs, 0, 0, 0, 50)).toEqual(mapShape(fs, 0, 0, 0, 50)); });

    it("部屋の輪郭は、完全な円にならない", () =>
    {
        for (const floor of [0, 1, 2]) for (const s of mapShape(walked(5, 30), floor, 0, 0, 50).spots)
        {
            const d = s.pts.map(([x, y]) => Math.hypot(x - s.cx, y - s.cy));
            expect(Math.max(...d) / Math.min(...d)).toBeGreaterThan(1.05);
        }
    });

    it("はじめから、壁のほかの全部の部屋と、その間の通路を描く。中身の分からない部屋は known にしない", () =>
    {
        for (let seed = 1; seed <= 30; seed++)
        {
            const fs = walked(seed, seed % 12), s = mapShape(fs, 0, 0, 0, 50);
            const cells = fs.map.tiles.flatMap((row, y) => row.flatMap((t, x) => t.type === "wall" ? [] : [[x, y] as const]));
            expect(s.spots.map(p => [p.x, p.y])).toEqual(cells);
            const open = (x: number, y: number): boolean => cells.some(([a, b]) => a === x && b === y);
            expect(s.halls.length).toBe(cells.reduce((n, [x, y]) => n + (open(x + 1, y) ? 1 : 0) + (open(x, y + 1) ? 1 : 0), 0));
            for (const p of s.spots) expect(p.known).toBe(visible(fs, p.x, p.y) !== "fog");
        }
    });

    it("仲間に配る地図（隠れたマスの中身を消したもの）でも、ホストと同じ形になる", () =>
    {
        for (let seed = 1; seed <= 10; seed++) { const fs = walked(seed, 9); expect(mapShape(publicView(fs), 1, 0, 0, 50)).toEqual(mapShape(fs, 1, 0, 0, 50)); }
    });
});

describe("マスの囲み線", () =>
{
    // 2026-12-22 の決定：見つかったボスのマスは、全員の地図に赤い印で出す
    it("隣にいて押せるボスも、ふつうの押せるマスと同じ印にしない", () =>
    {
        expect(ringKind(true, true, false)).toBe("bossnear");
        expect(ringKind(false, true, false)).toBe("boss");
        expect(ringKind(true, false, false)).toBe("near");
        expect(ringKind(true, false, false, true)).toBe("far");
        expect(ringKind(false, false, true)).toBe("cur");
        expect(ringKind(false, false, false)).toBe("");
    });
});

describe("地図の下絵", () =>
{
    // 1階の門の上の牙は、弧の上の1点から下げる。0 で割って場所が数でなくなり、牙が全部消えていたことがある
    it("弧の上の1点だけを求めても、場所が数で返る", () =>
    {
        const p = arc(100, 50, 20, 10, 270, 270, 0);
        expect(p.length).toBe(1);
        expect(p[0]?.[0]).toBeCloseTo(100); expect(p[0]?.[1]).toBeCloseTo(40);
    });

    it("弧に並べる点は、始まりから終わりまで、決めた数＋1個", () =>
    {
        const p = arc(0, 0, 10, 10, 0, 180, 4);
        expect(p.length).toBe(5);
        expect(p[0]?.[0]).toBeCloseTo(10); expect(p[4]?.[0]).toBeCloseTo(-10);
    });
});
