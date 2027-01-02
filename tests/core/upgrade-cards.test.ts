// 攻撃や守りの数字が増えないカードを、休憩・イベントの「強くする」で強くする（2027-01-02）の確かめ。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。いまの data で「全部のカードが強くできる」「伸びが1.25倍か＋1」なのは、numbers.test.ts で見る。
import { beforeAll, describe, expect, it } from "vitest";
import {
    Card, Run, applyAction, canUpgrade, cardCost, cardDef, effDef, mergeCard, mergeInHand, newRun, parseSave, sameCard, serialize, startBossBattle, upgradeCard, upgraded, without,
} from "../../src/core";
import { outcomeText, runSteps } from "../../src/core/events";
import { useFixedNumbers } from "./fixed";
import { HIT, card, fight, lost } from "./one-fight";

/** 手当て（回復12 → 強くすると15）と、強くしたもの */
const HEAL = card({ id: "k5" }), HEAL_UP: Card = { ...HEAL, n: 1, up: true };
/** 柳の舞（コスト2・反撃10 → 強くすると、コスト1。合成1回なら、コスト1で、反撃も13） */
const WILLOW = card({ id: "k131" }), WILLOW_UP: Card = { ...WILLOW, n: 1, up: true };
/** 1人の挑戦で、休憩にいる */
function rest(deck: Card[]): Run { const r = newRun(5, 1); r.members[0]!.deck = deck; r.ev[0] = { type: "rest", choices: [], back: [0, 0] }; r.floor.step[0] = "event"; return r; }

describe("効果だけのカードを、休憩で強くする", () =>
{
    beforeAll(useFixedNumbers);

    it("選ぶと、効果の数字が増える。何がいくつになったかを、知らせの文で言う。同じカードは2回強くできない", () =>
    {
        const r = rest([{ ...HEAL }, { a: 6, g: 0, n: 0 }]), res = applyAction(r, 0, { t: "event", c: "up", i: 0 });
        expect(res.ok && res.note.msg).toContain("カードが「手当て＋」になった（回復 12→15）。"); expect(r.members[0]!.deck).toEqual([HEAL_UP, { a: 6, g: 0, n: 0 }]);
        expect([canUpgrade(HEAL), canUpgrade(HEAL_UP)]).toEqual([true, false]); expect([effDef(HEAL)!.heal, effDef(HEAL_UP)!.heal]).toEqual([12, 15]);
        const again = rest([{ ...HEAL_UP }]), no = applyAction(again, 0, { t: "event", c: "up", i: 0 }); expect(no.ok ? "" : no.reason).toBe("そのカードは強くできない"); expect(again.members[0]!.deck).toEqual([HEAL_UP]);
    });
    it("戦いで出すと、強くした分だけ効く。コストが下がるカードは、手札でもそのコストになる", () =>
    {
        const heal = (c: Card): number => { const t = fight([], { hp: 10 }); t.s.hand = [{ ...c }]; t.play(); return t.b.hp[0]! - 10; }; expect([HEAL, HEAL_UP].map(heal)).toEqual([12, 15]);
        const far = card({ id: "k132" }), near = upgraded(far), b = fight([]).b; expect([far, near].map(c => cardCost(b, 0, c))).toEqual([3, 2]);
        const t = fight([], { energy: 2 }); t.s.hand = [{ ...far }, { ...near }]; expect(t.fails(0)).not.toBe(""); t.play(1); expect([t.s.energy, t.b.parry]).toEqual([0, [0]]);
    });
    it("攻撃の数字が増えないカード（攻撃1）は、当てる回数が増える。階が上がって、数字が増えるようになっていれば、いままでどおり数字だけが増える", () =>
    {
        const one = card({ id: "k55" }), up = upgraded(one); expect(up).toEqual({ id: "k55", a: 1, g: 0, n: 1, up: true });
        const t = fight([], { energy: 9 }); t.s.hand = [{ ...one }, { ...up }]; t.play(); expect(lost(t.b)).toBe(21); t.play(); expect(lost(t.b)).toBe(21 + 28);      // 1＋2＋…＋6 と、1＋2＋…＋7
        expect(upgraded({ ...one, a: 2 })).toEqual({ id: "k55", a: 3, g: 0, n: 1 });
    });
    it("もう出ないカードで、効果だけの物は、いままでどおり強くできない", () =>
    {
        const old = card({ id: "k40" }); expect([cardDef("k40")!.retired, old.a, old.g]).toEqual([true, 0, 0]); expect(canUpgrade(old)).toBe(false);
    });
    it("イベントでもらった「強くする」も、効果だけのカードを数に入れる", () =>
    {
        const r = newRun(5, 1); r.members[0]!.deck = [{ ...HEAL }, { ...WILLOW }, { ...WILLOW_UP }];
        expect(outcomeText(runSteps(r, 0, [{ upgrade: 3 }]))).toContain("2枚"); expect(r.after[0]!.length).toBe(2);
    });
    it("本人が選べないときの自動の強化は、いままでどおり、攻撃の数字が増えるカードだけ（攻撃1の千本突きは、いちばん弱い攻撃カードには数えない）", () =>
    {
        const d = [card({ id: "k55" }), { ...HEAL }, { a: 6, g: 0, n: 0 }]; expect(upgradeCard(d)).toEqual({ a: 8, g: 0, n: 1 }); expect(upgradeCard(d)).toBeNull(); expect(d.slice(0, 2)).toEqual([card({ id: "k55" }), HEAL]);
    });
});

describe("効果だけのカードを強くしてから、合成する", () =>
{
    beforeAll(useFixedNumbers);

    it("強くしたカードは、まだ合成0回。どちらを先に選んでも、合成1回の強さになり、印は外れる。もう一度合成すれば、合成2回", () =>
    {
        const once = mergeCard(WILLOW, WILLOW), twice = mergeCard(once, WILLOW); expect([once, twice]).toEqual([{ ...WILLOW, n: 1 }, { ...WILLOW, n: 2 }]);
        for (const [x, y] of [[WILLOW_UP, WILLOW], [WILLOW, WILLOW_UP], [WILLOW_UP, WILLOW_UP]] as const) expect(mergeCard(x, y)).toEqual(once);
        expect([mergeCard(once, WILLOW_UP), mergeCard(mergeCard(WILLOW_UP, WILLOW), WILLOW)]).toEqual([twice, twice]);
        expect([WILLOW, WILLOW_UP, once, twice].map(c => [effDef(c)!.cost, effDef(c)!.counter])).toEqual([[2, 10], [1, 10], [1, 13], [0, 22]]);      // 強くした形は、合成1回より弱い
    });
    it("特別な合成の材料にもなる。できるカードは、いつもと同じ", () =>
    {
        const t = fight([], { energy: 9 }); t.s.hand = [upgraded(card({ id: "k33" })), card({ id: "k151" })]; t.merge(0, 1); expect(t.s.hand).toEqual([card({ id: "k179" })]);
    });
    it("強くしたカードと、合成したカードは、別のカード。ボスのあとに残すときも、使ったほうのカードだけがデッキから無くなる", () =>
    {
        const once: Card = { ...WILLOW, n: 1 }; expect([sameCard(WILLOW_UP, once), sameCard(WILLOW_UP, { ...WILLOW_UP })]).toEqual([false, true]);
        expect(without([once, WILLOW, WILLOW_UP], [WILLOW_UP, WILLOW])).toEqual([once]); expect(without([once, WILLOW], [WILLOW_UP])).toBeNull();
        const r = newRun(3, 1); r.members[0]!.deck = [{ ...once }, { ...WILLOW_UP }, { ...WILLOW }]; const b = startBossBattle(r, 0), s = b.st[0]!;
        s.hand = [{ ...once }, { ...WILLOW_UP }, { ...WILLOW }]; s.energy = 9; expect(mergeInHand(b, 0, 1, 2)).toBe(true); expect(b.merged![0]).toEqual([{ from: [WILLOW_UP, WILLOW], made: once }]);
        b.enemy.hp = 1; delete b.mobs; s.hand = [card(HIT)]; s.energy = 9; expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
        expect(applyAction(r, 0, { t: "keep", i: 0 }).ok).toBe(true); expect(r.members[0]!.deck).toEqual([once, once]);
    });
    it("保存して読んでも、強くした印は残る。前の版（版23）で合成してあったカードは、合成した強さのまま", () =>
    {
        const r = newRun(3, 2); r.members[0]!.deck = [{ ...HEAL_UP }, { ...WILLOW_UP }]; r.members[1]!.deck = [{ ...WILLOW, n: 1 }];
        const now = parseSave(serialize(r)); expect(now.ok && now.run).toEqual(r);
        const old = JSON.parse(serialize(r)); old.v = 23; old.members[0].deck = [{ ...WILLOW, n: 1 }]; const res = parseSave(JSON.stringify(old)); if (!res.ok) throw new Error(res.reason);
        expect(res.run.v).toBe(r.v); expect(effDef(res.run.members[0]!.deck[0])!.counter).toBe(13);
    });
});
