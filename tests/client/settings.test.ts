import { describe, expect, it } from "vitest";
import { brightOf, CATEGORIES, packPrefs, parsePrefs, SHAKE, START } from "../../src/client/settings";

describe("設定の読み書き", () =>
{
    it("保存した値を、そのまま読める", () =>
    {
        const p = { ...START, bright: 8, shake: 0, left: true, end: 2 };
        expect(parsePrefs(packPrefs(p))).toEqual(p);
    });
    it("何も無い・壊れた文字なら、はじめの値になる", () =>
    {
        for (const t of [null, "", "{", "[]", "3", "null", '{"v":1}', '{"v":1,"set":null}']) expect(parsePrefs(t)).toEqual(START);
    });
    it("おかしい値だけを、はじめの値にする（ほかの設定は残す）", () =>
    {
        const got = parsePrefs(JSON.stringify({ v: 1, set: { bright: 99, shake: -1, end: 1.5, play: "1", left: 1, dust: false, turn: 0, もう無い設定: 3 } }));
        expect(got).toEqual({ ...START, dust: false, turn: 0 });
    });
    it("選べる物より大きい番号は、はじめの値にする", () =>
    {
        expect(parsePrefs(JSON.stringify({ set: { play: 2, end: 2 } }))).toEqual({ ...START, end: 2 });
    });
});

describe("設定の表", () =>
{
    const rows = CATEGORIES.flatMap(c => c.rows);
    it("どの値にも、項目が1つずつある", () =>
    {
        expect(rows.flatMap(r => "key" in r ? [r.key] : []).sort()).toEqual(Object.keys(START).sort());
    });
    it("5枚のカードに、多くても6項目（2列×3段に収まる数）", () =>
    {
        expect(CATEGORIES).toHaveLength(5);
        for (const c of CATEGORIES) expect(c.rows.length).toBeLessThanOrEqual(6);
    });
    it("はじめの値は、まだ選べない番号ではない", () =>
    {
        for (const r of rows) if (r.kind === "pick") expect(r.soon ?? []).not.toContain(START[r.key]);
    });
    it("説明は、ひとことの行に収まる長さ", () =>
    {
        for (const r of rows) for (const t of [r.help, r.wait ?? ""]) expect(t.length).toBeLessThanOrEqual(50);
        for (const c of CATEGORIES) expect(c.hint.length).toBeLessThanOrEqual(50);
    });
    it("はじめの明るさは、元のまま。揺れは「なし」で0", () =>
    {
        expect(brightOf(START.bright)).toBe(1);
        expect(SHAKE[0]).toBe(0);
        expect(SHAKE[START.shake]).toBe(1);
    });
});
