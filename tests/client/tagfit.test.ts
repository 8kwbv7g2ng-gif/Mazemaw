import { describe, expect, it } from "vitest";
import { HUD, TAGS } from "../../src/client/skin";
import { tagFit, tagRows, type Tag } from "../../src/client/tagfit";

// 札の言葉は、画面（app.ts の selfHtml）で出す物と同じ
const tag = (text: string, short = text): Tag => ({ text, short, color: "" });
const HIT = tag("反撃 17（全体）", "全体反撃 17"), PARRY = tag("受け流し（あと3番）", "受け流し"), TAUNT = tag("かばい中（あと3番）", "かばい中"), DOUBLE = tag("得る守り 2倍"), HALF = tag("敵の攻撃 半分（あと2番）", "敵の攻撃 半分");
const SKILL = tag("次のスキル コスト－1", "スキル コスト－1"), KEEP = tag("手札を残す"), CALM = tag("攻撃しなければ、次の番＋2枚", "攻撃なしで次の番＋2枚");
const ALL = [HIT, PARRY, TAUNT, DOUBLE, HALF, SKILL, KEEP, CALM];
// 補助のカードの札。守りの札とは、役割がちがうので、いっしょには付かない（反撃は、防具でも付く）
const HELD = tag("次の攻撃＋62（ためた力）", "ためた力＋62"), NEXT = tag("次の攻撃＋14"), CHASE = tag("追撃 14"), ECHO = tag("最初の攻撃＋50％", "初撃＋50％"), VENOM = tag("攻撃すると毒3", "攻撃で毒3"), BACK = tag("攻撃すると守り＋2", "攻撃で守り＋2");
const BUFF = tag("次のバフ コスト－1", "バフ コスト－1"), DRAWS = tag("追い打ち・追撃で引く（あと2枚）", "追撃で引く");
// 回復のカードの札。反撃は、防具でも付く。次の攻撃＋は、パッシブ（反転の力など）で付く。ためた力は、武器（ひび入りの水晶玉など）でも付く
const TOLL = tag("「1戦1回」を出すと全体に14", "「1戦1回」で全体に14"), LINK = tag("回復カードで引く（あと3枚）", "回復で引く"), SHELL = tag("回復カードで守り＋10", "回復で守り＋10"), FREE = tag("次の回復カード3枚 コスト0", "回復×3 コスト0"), PRAYER = tag("次の「1戦1回」 コスト－1", "1戦1回 コスト－1");
const HEAL = [HELD, NEXT, HIT, TOLL, LINK, SHELL, FREE, PRAYER];
const AID = [HELD, NEXT, HIT, CHASE, ECHO, VENOM, BACK, BUFF, DRAWS];
// 運まかせのカードの札。はじめの1枚（コイン投げ・さいころ・道化の技）は、キャラと選んだパッシブで決まるので、どれか1つだけ。ためた力は「ツキの流れ」で付く。戻るカードは、1種類なら名前、2種類からは枚数（強くしたカードと、もとのカードも、別に数える）
const START = [tag("コインは表：攻撃アップ", "コイン表：攻撃"), tag("さいころはずれ：1枚追加", "さいころ：1枚追加"), tag("最初の1枚はコスト0", "1枚め コスト0")];
const AGAIN = [tag("次の番に戻る「天運の一閃」", "戻る「天運の一閃」"), tag("次の番に戻る「大当たり＋」と「大当たり」", "戻るカード 2枚")];
const luckTags = (first: Tag, back: Tag): Tag[] => [first, HELD, NEXT, tag("次の攻撃 2倍"), HIT, tag("成功率の上乗せ＋100％", "成功率＋100％"), tag("次だけ成功率＋95％", "次の成功＋95％"), tag("はずれたら、2回だけ振り直す", "振り直し×2"), back, tag("この戦いで得たコイン 40", "得たコイン 40")];
const right = (tags: Tag[]) => tagFit(tags, HUD.heroMid, TAGS.from, TAGS.to), left = (tags: Tag[]) => tagFit(tags, HUD.heroMid, TAGS.fromLeft, TAGS.to);
/** 札の組み合わせ全部（8枚なら255通り。並ぶ順は、画面と同じ） */
const setsOf = (all: Tag[]): Tag[][] => Array.from({ length: 2 ** all.length - 1 }, (_, k) => all.filter((_, i) => (k + 1) >> i & 1)), SETS = setsOf(ALL);

describe("足もとの札の置き場所", () =>
{
    it("1段に入る数なら、いままでどおり、キャラのまん中に290の幅で置く。左きき用の並びでも同じ", () =>
    {
        for (const f of [right, left]) expect(f([HIT, PARRY])).toEqual({ texts: ["反撃 17（全体）", "受け流し（あと3番）"], left: HUD.heroMid - 145, width: 290 });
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
    it("補助のカードの札も、どの組み合わせでも2段までに収まる。左きき用の並びでは、9枚全部がそろったときだけ3段になる", () =>
    {
        for (const [f, from] of [[right, TAGS.from], [left, TAGS.fromLeft]] as const) for (const set of setsOf(AID))
        {
            const at = f(set), rows = tagRows(at.texts, at.width), name = at.texts.join("・");
            expect(rows, name).toBeLessThanOrEqual(f === left && set.length === AID.length ? 3 : 2);
            if (rows > 1) { expect(at.left, name).toBeGreaterThanOrEqual(from); expect(at.left + at.width, name).toBeLessThanOrEqual(TAGS.to); }
        }
    });
    it("運まかせのカードの札も、2段までに収まる。3段になるのは、10枚のうち9枚から（左きき用の並びでは、7枚から）そろったときだけ。10枚いっぺんに付くことは、まず無い（左きき用だと4段になる）", () =>
    {
        for (const [f, from, many] of [[right, TAGS.from, 9], [left, TAGS.fromLeft, 7]] as const) for (const first of START) for (const back of AGAIN) for (const set of setsOf(luckTags(first, back)))
        {
            const at = f(set), rows = tagRows(at.texts, at.width), name = at.texts.join("・");
            expect(rows, name).toBeLessThanOrEqual(set.length < many ? 2 : f === left && set.length === 10 ? 4 : 3);
            if (rows > 1) { expect(at.left, name).toBeGreaterThanOrEqual(from); expect(at.left + at.width, name).toBeLessThanOrEqual(TAGS.to); }
        }
    });
    it("回復のカードの札も、どの組み合わせでも2段までに収まる。左きき用の並びでは、8枚のうち7枚からそろったときだけ3段になる", () =>
    {
        for (const [f, from] of [[right, TAGS.from], [left, TAGS.fromLeft]] as const) for (const set of setsOf(HEAL))
        {
            const at = f(set), rows = tagRows(at.texts, at.width), name = at.texts.join("・");
            expect(rows, name).toBeLessThanOrEqual(f === left && set.length >= 7 ? 3 : 2);
            if (rows > 1) { expect(at.left, name).toBeGreaterThanOrEqual(from); expect(at.left + at.width, name).toBeLessThanOrEqual(TAGS.to); }
        }
    });
});
