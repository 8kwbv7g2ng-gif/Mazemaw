// ヴィオの待機：絵を曲げる計算（bend.ts）と、書き出した部品・時刻（Tools/character-src/vio/idle_export.py が作る）が、そろっているか
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bendTo, between, carry, swing, type P } from "../../src/client/bend";
import { vioPose, type VioPose, type VioSheet } from "../../src/client/viopose";

const d = JSON.parse(readFileSync(new URL("../../src/client/art/vio_idle.json", import.meta.url), "utf-8")) as VioSheet;
const pts = (a: number[][] | undefined): P[] => a as [number, number][];
const far = (a: readonly P[], b: readonly P[]): number => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i]![0], p[1] - b[i]![1])));
const PAIRS: [string, P[], P[]][] = [
    ["腕 1→2", pts(d.up["1"]), pts(d.up["2"])], ["腕 2→3", pts(d.up["2"]), pts(d.up["3"])], ["腕 a→b", pts(d.low.a), pts(d.low.b)], ["腕 b→c", pts(d.low.b), pts(d.low.c)],
    ["右腕", pts(d.right.b), pts(d.right.c)], ["巻物", pts(d.rolls.b), pts(d.rolls.c)], ["地図 r→a", pts(d.map.r), pts(d.map.a)], ["地図 a→b", pts(d.map.a), pts(d.map.b)], ["地図 b→c", pts(d.map.b), pts(d.map.c)],
];

describe("絵を曲げる計算", () =>
{
    it("動かさなければ、もとの絵のまま", () =>
    {
        const m = pts(d.low.a), [x, y] = bendTo(m, m)(431, 470);
        expect(x).toBeCloseTo(431, 3); expect(y).toBeCloseTo(470, 3);
    });
    it("目印は、行き先のすぐ近くへ来る（ずれは8画素＝画面では1画素ほどまで）", () =>
    {
        for (const [name, a, b] of PAIRS.slice(0, 6)) for (const k of [0.25, 0.5, 0.75, 1]) { const to = between(a, b, k), f = bendTo(a, to); expect(far(to.map(p => f(p[0], p[1])), a), name + " " + k).toBeLessThan(8); }
    });
    it("間の形は、始まりが前の形、終わりが次の形になる", () =>
    {
        const o = (m: P[]): P[] => m.map(p => [p[0] - m[0]![0], p[1] - m[0]![1]]);
        for (const [name, a, b] of PAIRS)
        {
            expect(a.length, name).toBe(b.length);
            expect(far(between(a, b, 0), a), name).toBeLessThan(0.01); expect(far(between(a, b, 1), b), name).toBeLessThan(0.01);
            expect(far(swing(a, b, 0), o(a)), name).toBeLessThan(0.01); expect(far(swing(a, b, 1), o(b)), name).toBeLessThan(0.01);
        }
    });
    it("回す向きは、＋が時計回り", () => { const [x, y] = carry([10, 0], [0, 0], [5, 5], 90); expect(x).toBeCloseTo(5); expect(y).toBeCloseTo(15); });
});

describe("ヴィオの待機", () =>
{
    const STEP = 1 / 60, all = Array.from({ length: Math.round(d.loop / STEP) + 1 }, (_, i) => vioPose(d, i * STEP));
    it("使う部品がすべてあり、まとめた絵の中に収まっている", () =>
    {
        const need = ["body", "eyes", "rolls", "under", "right_b", "right_c", "swing", "turned", "bare", "upper", ..."rabc".split("").map(k => "map_" + k), ..."123abc".split("").flatMap(k => ["arm_" + k, "front_" + k])];
        for (const n of need) { const [x, y, w, h] = d.parts[n] as [number, number, number, number]; expect(x >= 0 && y >= 0 && x + w <= d.sheet[0]! && y + h <= d.sheet[1]!, n).toBe(true); }
    });
    it("1周は20秒で、始めと終わりは眼鏡に手をやった形。息と風も、ちょうど何回分かで終わる", () =>
    {
        expect(d.loop).toBe(20); expect(d.loop / d.breath % 1).toBe(0); expect(d.loop / d.wind % 1).toBe(0);
        for (const p of [all[0]!, all.at(-1)!]) for (const [k, v] of Object.entries(p)) if (k !== "wave") expect(v, k).toBe(0);
    });
    it("地図を見るまでと、しまうのは約1.5秒、読むのは約4秒（ユーザーが決めた）", () =>
    {
        expect(d.t.both[1]! - d.t.down[0]!).toBeCloseTo(1.5, 1); expect(d.t.raise[1]! - d.t.apart[0]!).toBeCloseTo(1.5, 1); expect(d.t.apart[0]! - d.t.both[1]!).toBeCloseTo(4.1, 1);
        expect(vioPose(d, 11).both).toBe(1); expect(vioPose(d, 11).lift).toBe(1);
    });
    it("どの動きも、1こまで急に飛ばない", () =>
    {
        for (let i = 1; i < all.length; i++) for (const k of Object.keys(all[i]!) as (keyof VioPose)[]) if (k !== "wave") expect(Math.abs(all[i]![k] - all[i - 1]![k]), k + " " + (i * STEP).toFixed(2) + "秒").toBeLessThan(k === "low" ? 0.36 : 0.18);
    });
});
