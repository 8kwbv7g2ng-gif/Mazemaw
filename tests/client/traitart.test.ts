// 敵の強みのうち、戦いの画面に描くもの（src/client/traitart.ts）：運び屋が出した2つの道具と、骨のおり
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { foeDef, hurtFoe, toolsOf } from "../../src/core";
import { cageHtml, toolsHtml } from "../../src/client/traitart";
import { FIELD } from "../../src/client/skin";
import { meet, upTo } from "../core/meet";

/** ボタンごとの、属性と中身 */
const buttons = (html: string): string[] => html.match(/<button[^]*?<\/button>/g) ?? [];

describe("運び屋の、2つの道具", () =>
{
    const D = foeDef("b18")!, names = [D.skill!.name, D.trait!.alt![0]!.name];
    it("名前と、使われると起きることを書く。いま使われるほうに、金の灯り（go）が付く", () =>
    {
        const b = meet("b18"), first = buttons(toolsHtml(b, 0, true)); expect(first).toHaveLength(2);
        first.forEach((x, k) => { expect(x).toContain(names[k]); expect(x).toContain('data-k="' + k + '"'); expect(x).toContain('data-act="tool"'); expect(/class="btn tool go"/.test(x)).toBe(k === 0); });
        expect(first[0]).toContain(D.pat[0]![0] + "ダメージ");
        b.enemy.t!.pick = 1; expect(buttons(toolsHtml(b, 0, true)).map(x => / go"/.test(x))).toEqual([false, true]);
    });
    it("番を終えたあとや、観戦しているときは、押しても何も起きない。どの番の道具にも、言葉がある", () =>
    {
        const b = meet("b18"); expect(toolsHtml(b, 0, false)).not.toContain('data-act="tool"');
        for (let turn = 1; turn <= D.pat.length; turn++) { upTo(b, turn); const list = buttons(toolsHtml(b, 0, true)); expect(list).toHaveLength(2); for (const x of list) expect(x).toMatch(/<small>[^<]*[0-9][^<]*<\/small>/); }
    });
    it("運び屋がいない・倒れた・しびれているときは、出さない。2体いるときは、狙っているほうの道具を出す", () =>
    {
        expect(toolsHtml(meet("b1"), 0, true)).toBe(""); const b = meet(["b1", "b18", "b18"]);
        expect(toolsHtml(b, 0, true)).toContain('data-i="1"'); expect(toolsHtml(b, 2, true)).toContain('data-i="2"');
        hurtFoe(b, 1, 9999, "card", 0); expect(toolsHtml(b, 0, true)).toContain('data-i="2"'); b.mobs![1]!.stun = 1; expect(toolsOf(b, 2)).toEqual([]); expect(toolsHtml(b, 0, true)).toBe("");
    });
});

describe("骨のおり（迷宮の大あばら）", () =>
{
    /** 描いてある棒の、通り道（1本を、縁・骨・光の3回重ねて描いているので、重なりを除く） */
    const rods = (html: string): string[] => [...new Set([...html.matchAll(/<path d="([^"]+)"/g)].map(m => m[1] as string))];
    const back = rods(cageHtml(200, "back")), front = rods(cageHtml(200, "front")), mid = String(FIELD.cage.w / 2);
    it("人の後ろに描くのは、まん中の1本だけ。左右の4本と、上下の骨は手前に描く（2026-12-27 ユーザー決定）", () =>
    {
        expect(back).toHaveLength(1); expect(back[0]).toMatch(new RegExp("^M" + mid + "\\.0 14 C")); expect(front).toHaveLength(6);
        expect(front.filter(d => d.startsWith("M" + mid + ".0 "))).toEqual([]);      // 顔の前に、棒が残っていない
    });
    it("前と後ろは、同じ場所・同じ大きさに重なる", () =>
    {
        const box = (side: "back" | "front"): string => cageHtml(200, side).match(/style="[^"]*" width="\d+" height="\d+"/)![0];
        expect(box("back")).toBe(box("front")); expect(box("back")).toContain("left:" + (200 - FIELD.cage.w / 2) + "px"); expect(cageHtml(200, "back")).toContain("cage back"); expect(cageHtml(200, "front")).toContain("cage front");
    });
    it("手前の棒は、キャラが攻撃して前へ出ている間も、キャラより手前（低いと、攻撃のたびに、おりの外へ抜け出て見える）", () =>
    {
        const read = (file: string): string => readFileSync(new URL("../../src/client/" + file, import.meta.url), "utf-8"), num = (text: string, at: RegExp): number => Number(at.exec(text)?.[1] ?? NaN);
        const front = num(read("style.css"), /\.cage\.front\{z-index:(\d+)/), acting = num(read("puppet.ts"), /zIndex = this\.wide \? "(\d+)"/);
        expect(acting).toBeGreaterThan(0); expect(front).toBeGreaterThanOrEqual(acting);
    });
});
