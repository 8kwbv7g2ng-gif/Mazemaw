// 敵の次の行動の印と説明（src/client/intent.ts）。画面（document）を使わない所だけを確かめる
import { describe, expect, it } from "vitest";
import data from "../data/enemies.json";
import { skillById, type SkillKind } from "../src/core";
import { attackMark, intentHtml, intentLabel, markSvg, tipsOf, type IntentView } from "../src/client/intent";
import { INTENT } from "../src/client/skin";

const view = (v: Partial<IntentView>): IntentView => ({ dmg: 12, stun: false, hits: true, who: "", skill: null, block: 0, take: 12, ...v });

describe("敵の次の行動の印", () =>
{
    it("攻撃は、強いほど大きな武器の絵になる", () =>
    {
        const [a, b, c] = INTENT.tiers;
        expect([1, a - 1, a, b - 1, b, c - 1, c, 99].map(attackMark)).toEqual(["a1", "a1", "a2", "a2", "a3", "a3", "a4", "a4"]);
    });
    it("8種類の効果すべてに、別々の絵がある", () =>
    {
        const all = (Object.keys(data.effects) as SkillKind[]).map(k => markSvg(k, 20));
        expect(all).toHaveLength(8); expect(new Set(all).size).toBe(8);
        for (const s of all) expect(s).not.toMatch(/undefined|NaN/);
    });
    it("大技は、数字の横に効果の印が並ぶ。休みは数字を出さない", () =>
    {
        const skill = skillById("s5"), html = intentHtml(view({ skill }), 600, 200, false);
        expect(html).toContain(">12</b>"); expect(html).toContain(markSvg("bleed", INTENT.one.fx));
        const rest = intentHtml(view({ dmg: 0, take: 0 }), 600, 200, false);
        expect(rest).toContain(markSvg("rest", INTENT.one.icon)); expect(rest).not.toContain("</b>");
    });
    it("背の高い敵でも、印は上の仲間の枠にかからない", () =>
    {
        expect(intentHtml(view({}), 600, 70, false)).toContain("top:" + INTENT.top.toFixed(1) + "px");
    });
    it("説明：守りで減ったあとのダメージと、効果が付くかどうかを言う", () =>
    {
        const skill = skillById("s5"), text = (v: Partial<IntentView>): string => intentLabel(view({ skill, ...v }));
        expect(text({ block: 5, take: 7 })).toContain("守り 5 で 7 に減る"); expect(text({ block: 5, take: 7 })).toContain("守りきれば、付かない");
        expect(text({ block: 12, take: 0 })).toContain("全部防げる"); expect(text({ block: 12, take: 0 })).toContain("守りきれるので、付かない");
        expect(text({ skill: skillById("u1"), take: 5 })).toContain("守りきれば、回復しない");
        expect(text({ skill: skillById("s4"), block: 10, take: 9 })).not.toContain("付かない");
    });
    it("説明：休み・しびれ・ほかの人をねらう攻撃", () =>
    {
        expect(tipsOf(view({ dmg: 0 }))).toEqual([["rest", "休み", "攻撃してこない"]]);
        expect(tipsOf(view({ dmg: 0, stun: true }))[0]?.[1]).toBe("しびれ");
        const other = intentLabel(view({ hits: false, who: "リン", block: 5, take: 7 }));
        expect(other).toContain("リンに 12 ダメージ"); expect(other).not.toContain("守り");
    });
});
