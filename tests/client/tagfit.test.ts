import { describe, expect, it } from "vitest";
import { HUD, TAGS } from "../../src/client/skin";
import { tagBox, tagRows } from "../../src/client/tagfit";

// 札の言葉は、画面（app.ts の selfHtml）で出す物と同じ
const FEW = ["反撃 17", "受け流し"], REI = ["反撃 5", "受け流し", "かばい中", "次のスキル コスト－1", "手札を残す", "攻撃しなければ、次は＋2枚"];
const ALL = ["反撃 17（全体）", "受け流し", "かばい中", "得る守り 2倍", "次のスキル コスト－1", "手札を残す", "攻撃しなければ、次は＋2枚"];

describe("足もとの札の置き場所", () =>
{
    it("1段に入る数なら、いままでどおり、キャラのまん中に290の幅で置く", () =>
    {
        expect(tagRows(FEW, TAGS.w)).toBe(1);
        expect(tagBox(FEW, HUD.heroMid, TAGS.from, TAGS.to)).toEqual({ left: HUD.heroMid - 145, width: 290 });
    });
    it("3段になる数なら、2段に収まる幅まで広げる（3段めは、手札とエネルギーの玉に隠れるため）", () =>
    {
        for (const texts of [REI, ALL])
        {
            expect(tagRows(texts, TAGS.w)).toBeGreaterThan(2);
            const box = tagBox(texts, HUD.heroMid, TAGS.from, TAGS.to);
            expect(tagRows(texts, box.width)).toBe(2);
            expect(box.left).toBeGreaterThanOrEqual(TAGS.from);
            expect(box.left + box.width).toBeLessThanOrEqual(TAGS.to);
        }
    });
    it("左きき用の並びでは、左の合成のボタンに重ならない所から置く", () =>
    {
        const box = tagBox(REI, HUD.heroMid, TAGS.fromLeft, TAGS.to);
        expect(box.left).toBe(TAGS.fromLeft);
        expect(tagRows(REI, box.width)).toBe(2);
    });
    it("広げてよい範囲が290より狭いときは、その範囲いっぱいにする", () => expect(tagBox(ALL, HUD.heroMid, TAGS.fromLeft, TAGS.toSummons)).toEqual({ left: TAGS.fromLeft, width: TAGS.toSummons - TAGS.fromLeft }));
});
