// 敵の強みが起こしたことの知らせ（newsplan.ts・traitview.ts の newsOf）
import { describe, expect, it } from "vitest";
import { type Battle, type News, type NewsKind, Rng, allFoeDefs, beginRound, endRound, endTurn, foeDef, foeHps, joinBattle, liveFoes, newBossBattle, newSoloBattle, starterDeck, traitView } from "../../src/core";
import { boomFloats, fledFloats, floatsOf, isFresh, ME_SIDE, newsLine, type Told } from "../../src/client/newsplan";
import { NEWS } from "../../src/client/skin";
import { newsOf, traitHtml } from "../../src/client/traitview";

const KINDS: readonly NewsKind[] = ["dodge", "bite", "wake", "split", "join", "open", "shell", "burst", "free", "grab", "out", "eat", "back", "junk", "key", "light", "ring", "mend", "melt", "sweep", "heal", "return", "drop", "half", "floor", "smoke", "cap"];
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
