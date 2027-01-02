// 敵の強みが起こしたことの知らせ（newsplan.ts・traitview.ts の newsOf）
import { describe, expect, it } from "vitest";
import { type Battle, type News, type NewsKind, Rng, actsOf, allFoeDefs, beginRound, endRound, endTurn, foeDef, foeHp, foeHps, hiddenNow, joinBattle, liveFoes, newBossBattle, newSoloBattle, starterDeck, toolsOf, traitView } from "../../src/core";
import { tipsOf } from "../../src/client/intent";
import { boomFloats, fledFloats, floatsOf, isFresh, ME_SIDE, newsLine, type Told } from "../../src/client/newsplan";
import { NEWS } from "../../src/client/skin";
import { newsOf, traitHtml } from "../../src/client/traitview";

/** 敵の強みが起こすことの全部。足りないと、型の検査で止まる（変更前は、1階の敵の分だけを並べていた） */
const ALL: Record<NewsKind, 1> = {
    dodge: 1, bite: 1, wake: 1, split: 1, join: 1, open: 1, shell: 1, burst: 1, free: 1, grab: 1, out: 1, eat: 1, back: 1, junk: 1, key: 1, light: 1,
    ring: 1, mend: 1, melt: 1, sweep: 1, heal: 1, return: 1, drop: 1, half: 1, floor: 1, smoke: 1, cap: 1, win: 1, heap: 1, loose: 1, scrap: 1, note: 1,
    hush: 1, lull: 1, sprout: 1, pass: 1, puff: 1, plant: 1, sip: 1, suckup: 1, tie: 1, cut: 1, hatch: 1, grow: 1, care: 1, lost: 1, slash: 1, name: 1,
    spawn: 1, raise: 1, chain: 1, trip: 1, steal: 1, flee: 1, loot: 1, stand: 1, cage: 1, uncage: 1, shut: 1, step: 1, grave: 1, rise: 1, tune: 1,
};
const KINDS = Object.keys(ALL) as NewsKind[];
const who = (p: number): string => p === 0 ? "あなた" : "ミナ";
function meet(id: string, players = 1): Battle
{
    const rng = new Rng(3), e = foeDef(id)!, b = allFoeDefs().some(d => d.id === id && /^z/.test(id)) ? newBossBattle(0, players, [], e) : newSoloBattle(0, 0, e);
    b.ps = Array.from({ length: players }, (_, p) => p); for (const p of b.ps) joinBattle(b, p, starterDeck(), rng, 40);
    beginRound(b, rng, {}); b.news = []; return b;
}

describe("知らせの言葉", () =>
{
    it("起きることの全部に、言葉がある。数や名前がぬけない", () =>
    {
        for (const e of allFoeDefs().filter(d => d.trait)) for (const k of KINDS)
        {
            const t = newsOf(meet(e.id), { k, i: 0, n: 3, p: 0 }, who);
            expect(t.float + t.line, e.id + " " + k).not.toBe(""); expect(t.float + t.line, e.id + " " + k).not.toMatch(/undefined|NaN|null/); expect(t.float.length, k).toBeLessThanOrEqual(8);
        }
    });
    it("下の帯には、入る長さまで。することが変わる知らせ（つかまれた）を先に入れる", () =>
    {
        const b = meet("z11"), news: News[] = [{ k: "half", i: 0 }, { k: "drop", i: 0 }, { k: "grab", i: 0, p: 0, n: 15 }]; b.news = news;
        const s = newsLine(b, "9 ダメージ！", who);
        expect(s.length).toBeLessThan(NEWS.bar); expect(s).toContain("あなたをつかんだ"); expect(s.startsWith("9 ダメージ！")).toBe(true);
        b.news = []; expect(newsLine(b, "9 ダメージ！", who)).toBe("9 ダメージ！");
    });
});

describe("足もとの札", () =>
{
    it("敵が並んでせまいときも、数だけの札（「1／2」「＋6」など）にならない。名前か、読めば分かる言葉が残る", () =>
    {
        const words = (h: string): string => h.replace(/<[^>]*>/g, "");
        for (const e of allFoeDefs().filter(d => d.trait))
        {
            const b = meet(e.id), rng = new Rng(9);
            for (let t = 0; t < 7 && liveFoes(b).length > 0; t++)
            {
                foeHps(b).forEach((_, i) => { const v = traitView(b, i); if (v?.name) expect(words(traitHtml(v, true)), e.id + " " + v.name + "・" + b.turn + "番").toMatch(/[^\d＋－／]/); });
                b.hp[0] = 40; b.st[0]!.block = 99; endTurn(b, 0); endRound(b, rng); beginRound(b, rng, {});
            }
        }
    });
});

describe("敵をさわったときの説明", () =>
{
    it("どの敵の、どの番でも、見出しと文がある。休みの印（月）が付くのは、本当に何もしない番だけ", () =>
    {
        // 前の版の敵（3階で使っている）も、運び屋の2つめの道具も、全部見る。効果だけの行動に、休みの印と、文の無い枠が出ていたことがある
        for (const e of allFoeDefs()) for (const pick of [0, 1])
        {
            const b = meet(e.id), rng = new Rng(9);
            if (pick === 1 && toolsOf(b, 0).length < 2) continue;
            for (let t = 0; t < 7 && liveFoes(b).length > 0; t++)
            {
                if (pick === 1 && b.enemy.t) b.enemy.t.pick = 1;
                for (const i of liveFoes(b))
                {
                    const acts = actsOf(b, i), at = foeHp(b, i).name + "・" + b.turn + "番", idle = acts.every(a => a.dmg <= 0 && a.g <= 0 && !a.fx && !a.do);
                    const tips = tipsOf({ acts: acts.map(a => ({ name: a.name, dmg: a.dmg, n: a.n, g: a.g, big: a.big, ...(a.fx ? { fx: a.fx } : {}), ...(a.do ? { does: a.do } : {}), rest: a.rest ?? false, hits: a.dmg > 0, who: "" })), stun: false, hidden: hiddenNow(b), block: 0, take: 9, trait: traitView(b, i), hint: "" });
                    expect(tips.length, at).toBeGreaterThan(0);
                    for (const [mark, head, text] of tips) { expect(head, at).toMatch(/[^：]$/); expect(text, at + " " + head).toMatch(/./); if (mark === "rest") expect(idle, at + " " + head).toBe(true); }
                }
                b.hp[0] = 40; b.st[0]!.block = 99; endTurn(b, 0); endRound(b, rng); if (liveFoes(b).length > 0) beginRound(b, rng, {});
            }
        }
    });
});

describe("浮かぶ言葉", () =>
{
    const show = (told: Told, b: Battle, me = 0, place = "x"): string[] => isFresh(told, b, place) ? floatsOf(b, me, who).map(f => f.text) : [];
    const start = (b: Battle, me = 0): Told => { const t: Told = { where: "", stamp: "" }; expect(show(t, b, me)).toEqual([]); return t; };

    it("戦いが始まったときは出さない。起きたら1回だけ出し、作り直しても、くり返さない", () =>
    {
        const b = meet("a8"); b.news = [{ k: "dodge", i: 0 }]; const t = start(b);
        b.news = [{ k: "dodge", i: 0 }, { k: "dodge", i: 0 }]; expect(show(t, b)).toEqual(["ひらり", "ひらり"]); expect(show(t, b)).toEqual([]);
        b.turn += 1; b.news = [{ k: "dodge", i: 0 }]; expect(show(t, b)).toEqual(["ひらり"]);
        b.news = [{ k: "bite", i: 0, p: 0, n: 2 }]; expect(show(t, b, 0, "別の戦い")).toEqual([]);
    });
    it("減った体力の数は、その人の画面にだけ出す", () =>
    {
        const b = meet("a2", 2), mine = start(b, 0), mate = start(b, 1); b.news = [{ k: "bite", i: 0, p: 0, n: 4 }];
        expect(show(mine, b, 0)).toEqual(["がぶっ", "－4"]); expect(show(mate, b, 1)).toEqual(["がぶっ"]);
    });
    it("同じ敵に続けて出すときは、下へずらして、順番に出す。1体に出す数には、上限がある", () =>
    {
        const b = meet("z11"); b.news = [{ k: "half", i: 0 }, { k: "drop", i: 0 }, { k: "bite", i: 0, p: 0, n: 1 }, { k: "grab", i: 0, p: 0, n: 15 }];
        const list = floatsOf(b, 0, who), foe = list.filter(f => f.i === 0);
        expect(foe.map(f => f.row)).toEqual([0, 1, 2]); expect(foe).toHaveLength(NEWS.max); expect(foe.map(f => f.order)).toEqual([0, 1, 2]); expect(list.filter(f => f.i === ME_SIDE).map(f => [f.row, f.order])).toEqual([[0, 2]]);
    });
    it("最後の敵がはじけたとき：守りきったら、体力の数は出さない", () =>
    {
        expect(boomFloats(2, 12).map(f => [f.i, f.text])).toEqual([[2, "はじけた"], [ME_SIDE, "－12"]]); expect(boomFloats(0, 0).map(f => f.text)).toEqual(["はじけた"]);
    });
    it("最後の敵が逃げたとき：逃げた敵の上に、1つずつ出す", () => expect(fledFloats([0, 2]).map(f => [f.i, f.text, f.row])).toEqual([[0, "逃げた", 0], [2, "逃げた", 0]]));
});
