// カードの見た目（src/client/cardview.ts）のうち、敵の強みで重ねるもの
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Card } from "../../src/core";
import { SKIN } from "../../src/client/skin";

// cardview.ts は、絵（cardart.ts）を通して、画面の型（DOM）を使う。テストの型の検査は「画面なし」なので、道すじを文字で渡して、型をたどらせずに読む（foefield.test.ts と同じ）
const { cardHtml } = await import(/* @vite-ignore */ new URL("../../src/client/cardview.ts", import.meta.url).href) as { cardHtml: (c: Card, i: number, sel: boolean, pos: { left: number; top: number }) => string };

describe("糸でつながれたカード", () =>
{
    const css = readFileSync(new URL("../../src/client/style.css", import.meta.url), "utf-8");
    /** n 番めの敵がつないだカードの、糸の色（skin.ts の名前） */
    const colorOf = (n: number): string =>
    {
        const cls = /class="tieart (t\d)"/.exec(cardHtml({ a: 6, g: 0, n: 0, tie: n }, 0, false, { left: 0, top: 0 }))?.[1];
        return new RegExp("\\.tieart\\." + cls + " \\.t\\{stroke:var\\(--(\\w+)\\)\\}").exec(css)?.[1] ?? "thread";      // 1番めの敵の糸は、.tieart の色のまま
    };
    it("糸まき虫が3体いても、糸の色は敵ごとに違う。金（押せる・自分の色）は使わない", () =>
    {
        const names = [1, 2, 3].map(colorOf), colors = names.map(k => (SKIN as Record<string, unknown>)[k]);
        expect(names).toEqual(["thread", "thread2", "thread3"]); expect(new Set(colors).size).toBe(3);
        for (const c of colors) { expect(c).toMatch(/^#[0-9a-f]{6}$/); expect(c).not.toBe(SKIN.gold); }
        expect(cardHtml({ a: 6, g: 0, n: 0 }, 0, false, { left: 0, top: 0 })).not.toContain("tieart");
    });
});
