import { describe, expect, it } from "vitest";
import { mapShape, ringKind } from "../../src/client/mapshape";
import { move, moves, newFloorState, publicView, shown } from "../../src/core/floor";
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

    it("まだ見えないマスを描かない。通路が、見えない部屋まで届かない", () =>
    {
        for (let seed = 1; seed <= 30; seed++)
        {
            const fs = walked(seed, seed % 12), ts = 50, s = mapShape(fs, 0, 0, 0, ts);
            for (const p of s.spots) expect(shown(fs, p.x, p.y)).toBe(true);
            for (const h of s.halls) if (h.open) expect(Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1])).toBeLessThan(ts * 0.8);
            // 途中で消える道は、入ったことのある部屋からだけ出る（休憩所は、入る前から見えるが、まわりの道は教えない）
            const from = s.halls.filter(h => h.open).map(h => s.spots.find(p => p.cx === h.a[0] && p.cy === h.a[1]));
            for (const p of from) expect(p && fs.map.tiles[p.y]?.[p.x]?.seen).toBe(true);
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
        expect(ringKind(true, true, false, true)).toBe("bossnear");
        expect(ringKind(false, false, true)).toBe("cur");
        expect(ringKind(false, false, false)).toBe("");
    });
});
