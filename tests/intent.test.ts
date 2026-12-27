// 敵の次の行動の印と説明（src/client/intent.ts）。画面（document）を使わない所だけを確かめる
import { describe, expect, it } from "vitest";
import data from "../data/enemies.json";
import { type ActDo, foeDef, type SkillFx, type SkillKind } from "../src/core";
import { type ActView, attackMark, intentHtml, intentLabel, type IntentView, markSvg, tipsOf } from "../src/client/intent";
import { INTENT } from "../src/client/skin";

const act = (a: Partial<ActView> = {}): ActView => ({ name: "", dmg: 12, n: 1, g: 0, big: false, rest: false, hits: true, who: "", ...a });
const view = (a: Partial<ActView> | Partial<ActView>[] = {}, v: Partial<IntentView> = {}): IntentView => ({ acts: [a].flat().map(act), stun: false, hidden: false, block: 0, take: 12, trait: null, hint: "", ...v });
const show = (v: IntentView, many = false): string => intentHtml(v, 600, 200, many);
const BLEED: SkillFx = { k: "bleed", n: 2, turns: 2 }, big = { big: true, name: "大きな技" };

describe("敵の次の行動の印", () =>
{
    it("攻撃は、強いほど大きな武器の絵になる", () =>
    {
        const [a, b, c] = INTENT.tiers;
        expect([1, a - 1, a, b - 1, b, c - 1, c, 99].map(attackMark)).toEqual(["a1", "a1", "a2", "a2", "a3", "a3", "a4", "a4"]);
    });
    it("9種類の効果すべてに、別々の絵がある", () =>
    {
        const all = (Object.keys(data.effects) as SkillKind[]).map(k => markSvg(k, 20));
        expect(all).toHaveLength(9); expect(new Set(all).size).toBe(9);      // 2階の「眠気」を足した（変更前 8）
        for (const s of all) expect(s).not.toMatch(/undefined|NaN/);
    });
    it("数字の横に、効果の印が並ぶ。休みは数字を出さない", () =>
    {
        const html = show(view({ ...big, fx: BLEED }));
        expect(html).toContain(">12</b>"); expect(html).toContain(markSvg("bleed", INTENT.one.fx));
        const rest = show(view({ dmg: 0, rest: true }));
        expect(rest).toContain(markSvg("rest", INTENT.one.icon)); expect(rest).not.toContain("</b>");
    });
    it("何回も当てる攻撃は「×回数」。武器の絵は、合わせたダメージで決まる", () =>
    {
        const html = show(view({ dmg: 3, n: 5 }));
        expect(html).toContain(">3<i>×5</i></b>"); expect(html).toContain(markSvg("a4", INTENT.one.icon));
    });
    it("2つの行動は、小さくして並べる。同じ攻撃を2回するなら、回数にまとめる", () =>
    {
        const two = show(view([{ dmg: 16 }, { dmg: 11, who: "全員" }]));
        expect(two).toContain(">16</b>"); expect(two).toContain(">11</b>"); expect(two).toContain(markSvg("a4", INTENT.one.icon * INTENT.one.two));
        expect(show(view([{ dmg: 5 }, { dmg: 5 }]))).toContain(">5<i>×2</i></b>");
        // 効果や守りが付いていても、同じ行動なら1つにまとめる（並べると、となりの敵の印と重なった）。守りは合計、効果の印は1つ
        const bleed = show(view([{ dmg: 5, fx: BLEED }, { dmg: 5, fx: BLEED }])), guard = show(view([{ dmg: 7, g: 7 }, { dmg: 7, g: 7 }]));
        expect(bleed).toContain(">5<i>×2</i></b>"); expect(bleed.split(markSvg("bleed", INTENT.one.fx)).length).toBe(2);
        expect(guard).toContain(">7<i>×2</i></b>"); expect(guard).toContain(">14</b>");
        expect(show(view([{ dmg: 5, fx: BLEED }, { dmg: 5 }]))).not.toContain("×");
    });
    it("守りは盾の中の数字。強みに合わせてすることは、その印。けむりで見えない番は「？」だけ", () =>
    {
        const guard = show(view({ dmg: 0, g: 8, does: "open" })); expect(guard).toContain(">8</b>"); expect(guard).toContain(markSvg("guard", INTENT.one.fx)); expect(guard).toContain(markSvg("open", INTENT.one.icon));
        expect(show(view({ dmg: 5, does: "grab" }))).toContain(markSvg("tongue", INTENT.one.fx));
        const dark = show(view({ dmg: 9 }, { hidden: true })); expect(dark).toContain(markSvg("hidden", INTENT.one.icon)); expect(dark).not.toContain("9</b>");
        expect(intentLabel(view({ dmg: 9, ...big }, { hidden: true }))).not.toMatch(/9|大きな技/);
    });
    it("攻撃でない行動には、どれも、印と説明がある。同じ絵は使い回さない（火・かじったカード・骨玉は、意味が同じなので同じ絵）", () =>
    {
        const all = [...new Set([...data.floors.flat(), ...data.extra, ...data.bosses.flat()].flatMap(e => e.pat.flatMap(p => (p[2] as { do?: ActDo } | undefined)?.do ?? [])))];
        const marks = all.map(does => show(view({ dmg: 0, does })));
        for (const [k, does] of all.entries()) { expect(marks[k], does).not.toMatch(/undefined|NaN/); expect(tipsOf(view({ dmg: 0, does }))[0]![2].length, does).toBeGreaterThan(5); }
        const same: [ActDo, ActDo][] = [["shine", "light"], ["eat", "suck"], ["roll", "throw"]];
        expect(new Set(marks).size).toBe(all.length - same.filter(k => k.every(x => all.includes(x))).length);
    });
    it("背の高い敵でも、印は上の仲間の枠にかからない", () =>
    {
        expect(intentHtml(view(), 600, 70, false)).toContain("top:" + INTENT.top.toFixed(1) + "px");
    });
    it("説明：守りで減ったあとのダメージと、効果が付くかどうかを言う", () =>
    {
        const text = (v: Partial<IntentView>, fx: SkillFx = BLEED): string => intentLabel(view({ ...big, fx }, v));
        expect(text({ block: 5, take: 7 })).toContain("守り 5 で 7 に減る"); expect(text({ block: 5, take: 7 })).toContain("守りきれば、付かない"); expect(text({})).toContain("大技：大きな技");
        expect(text({ block: 12, take: 0 })).toContain("全部防げる"); expect(text({ block: 12, take: 0 })).toContain("守りきれるので、付かない");
        expect(text({ take: 5 }, { k: "drain", n: 50 })).toContain("守りきれば、回復しない");
        expect(text({ block: 10, take: 9 }, { k: "pierce", n: 50 })).not.toContain("付かない");
    });
    it("説明：2つの攻撃は、受けるダメージを合わせて言う。何回も当てる攻撃は、回数も言う", () =>
    {
        const text = intentLabel(view([{ dmg: 16 }, { dmg: 11 }], { block: 7, take: 20 })); expect(text).toContain("合わせて、守り 7 で 20 に減る"); expect(text.match(/に減る/g)).toHaveLength(1);
        expect(intentLabel(view({ dmg: 3, n: 5 }, { take: 15 }))).toContain("3 ダメージを 5 回"); expect(intentLabel(view({ dmg: 3, n: 5 }, { take: 15 }))).not.toContain("減る");
    });
    it("説明：休み・しびれ・ほかの人をねらう攻撃", () =>
    {
        expect(tipsOf(view({ dmg: 0, rest: true }))).toEqual([["rest", "休み", "攻撃してこない"]]);
        expect(tipsOf(view({ dmg: 0, rest: true, name: "いびき" }))[0]![1]).toBe("いびき");
        expect(tipsOf(view({}, { stun: true }))[0]![1]).toBe("しびれ");
        const other = intentLabel(view({ hits: false, who: "リン" }, { block: 5, take: 7 }));
        expect(other).toContain("リンに 12 ダメージ"); expect(other).not.toContain("守り");
    });
    it("強みは、いつも最後に、名前・説明・倒し方のヒントを出す", () =>
    {
        const d = foeDef("a8")!, trait = { k: d.trait!.k, name: d.trait!.name, text: d.trait!.text }, last = tipsOf(view({}, { trait, hint: d.text! })).at(-1)!;
        expect(last[0]).toBe("trait"); expect(last[1]).toBe("強み：" + d.trait!.name); expect(last[2]).toContain(d.trait!.text); expect(last[2]).toContain("ヒント：" + d.text);
        expect(tipsOf(view({}, { trait }))[1]![2]).not.toContain("ヒント");
    });
});
