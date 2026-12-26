import { describe, expect, it } from "vitest";
import { HUD, TAGS } from "../../src/client/skin";
import { tagFit, tagRows, type Tag } from "../../src/client/tagfit";

// 札の言葉は、画面（app.ts の selfHtml）で出す物と同じ
const tag = (text: string, short = text): Tag => ({ text, short, color: "" });
const HIT = tag("反撃 17（全体）"), PARRY = tag("受け流し"), TAUNT = tag("かばい中"), DOUBLE = tag("得る守り 2倍"), HALF = tag("敵の攻撃 半分（あと2番）", "敵の攻撃 半分");
const SKILL = tag("次のスキル コスト－1", "スキル コスト－1"), KEEP = tag("手札を残す"), CALM = tag("攻撃しなければ、次の番＋2枚", "攻撃なしで次の番＋2枚");
const ALL = [HIT, PARRY, TAUNT, DOUBLE, HALF, SKILL, KEEP, CALM];
const right = (tags: Tag[]) => tagFit(tags, HUD.heroMid, TAGS.from, TAGS.to), left = (tags: Tag[]) => tagFit(tags, HUD.heroMid, TAGS.fromLeft, TAGS.to);
/** 札の組み合わせ全部（255通り。並ぶ順は、画面と同じ） */
const SETS = Array.from({ length: 255 }, (_, k) => ALL.filter((_, i) => (k + 1) >> i & 1));

describe("足もとの札の置き場所", () =>
{
    it("1段に入る数なら、いままでどおり、キャラのまん中に290の幅で置く。左きき用の並びでも同じ", () =>
    {
        for (const f of [right, left]) expect(f([HIT, PARRY])).toEqual({ texts: ["反撃 17（全体）", "受け流し"], left: HUD.heroMid - 145, width: 290 });
    });
    it("2段になるときは、エネルギーの玉の右から置く。3段になる数なら、2段に収まる幅まで広げる（3段めは、手札に隠れるため）", () =>
    {
        const six = [HIT, PARRY, TAUNT, SKILL, KEEP, CALM], at = right(six);
        expect(tagRows(six.map(t => t.text), TAGS.w)).toBe(3);
        expect([at.texts, tagRows(at.texts, at.width)]).toEqual([six.map(t => t.text), 2]);      // 言葉は、そのまま
        expect(TAGS.from).toBeGreaterThanOrEqual(HUD.orbLeft + HUD.orb + 6);
    });
    it("幅を広げても2段に入らないときだけ、短い言葉にする", () =>
    {
        const at = right(ALL);
        expect(tagRows(ALL.map(t => t.text), TAGS.to - TAGS.from)).toBe(3);
        expect(at.texts).toEqual(ALL.map(t => t.short));
    });
    it("どの組み合わせでも、2段までに収まり、となりの物に重ならない。左きき用の並びでは、8枚全部がそろったときだけ3段になる", () =>
    {
        for (const [f, from] of [[right, TAGS.from], [left, TAGS.fromLeft]] as const) for (const set of SETS)
        {
            const at = f(set), rows = tagRows(at.texts, at.width), name = at.texts.join("・");
            expect(rows, name).toBeLessThanOrEqual(f === left && set.length === ALL.length ? 3 : 2);
            if (rows > 1) { expect(at.left, name).toBeGreaterThanOrEqual(from); expect(at.left + at.width, name).toBeLessThanOrEqual(TAGS.to); }
        }
    });
});
