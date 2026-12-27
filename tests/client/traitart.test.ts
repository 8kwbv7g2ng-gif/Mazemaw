// 敵の強みのうち、戦いの画面に描くもの（src/client/traitart.ts）：運び屋が出した2つの道具と、骨のおり
import { describe, expect, it } from "vitest";
import { foeDef, hurtFoe, toolsOf } from "../../src/core";
import { toolsHtml } from "../../src/client/traitart";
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
