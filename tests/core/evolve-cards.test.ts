// 数字の無いカードを、合成で強くした見直し（2026-12-28）で足した効果の確かめ。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。いまの data で「どのカードも、合成すると強くなる」ことは、numbers.test.ts で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Card, Rng, applyAction, beginRound, cardCost, cardDef, effDef, endRound, foeSt, intentOf, joinBattle, mergeCard, newRun } from "../../src/core";
import { handAttack } from "../../src/core/battle";
import { plainFight } from "./fights";
import { useFixedNumbers } from "./fixed";
import { Fight, HIT, Put, card, fight, lost } from "./one-fight";

const draw: Put[] = Array.from({ length: 20 }, () => HIT);
/** 敵が毎番 n の攻撃をしてくる */
const hits = (n: number): [number, "self"][] => [[n, "self"]];
/** 仲間が1人いる戦い（0番の番）。敵は、毎番8の攻撃を1人にする */
function pair(hand: Put[]): Fight & { mate: Fight["s"] }
{
    const r = newRun(3, 2), b = plainFight(r, 0); joinBattle(b, 1, [], new Rng(9), 40);
    b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[8, "one"]]; delete b.mobs; b.hp[0] = 40;
    const s = b.st[0]!, mate = b.st[1]!; s.hand = hand.map(card); s.draw = []; s.disc = []; s.energy = 9; s.block = 0; s.pas = []; mate.done = false; mate.hand = []; mate.draw = []; mate.pas = [];
    const play = (i = 0): string => { const res = applyAction(r, 0, { t: "card", i }); if (!res.ok) throw new Error(res.reason); return res.note.msg; };
    return { b, s, mate, play, fails: () => "", next: () => { endRound(b, new Rng(1)); beginRound(b, new Rng(1), {}); } };
}

describe("合成で強くなる：この番の攻撃が3倍・4倍（狂戦士の咆哮）", () =>
{
    beforeAll(useFixedNumbers);

    it("合成しないと2倍、1回で3倍、2回で4倍。手札の数にも出る。次の番には、もとに戻る", () =>
    {
        for (const [n, x] of [[0, 2], [1, 3], [2, 4]] as const)
        {
            const t = fight([{ id: "k64", n }, HIT]); t.play(); expect([t.s.dbl, handAttack(t.b, 0, 0)]).toEqual([x, 5 * x]); t.play(); expect(lost(t.b)).toBe(5 * x);
            t.next(); t.s.hand = [card(HIT)]; expect([t.s.dbl, handAttack(t.b, 0, 0)]).toEqual([0, 5]);
        }
    });
    it("重ねても、大きいほうだけ。3倍のあとに、2倍の「修羅の太刀」を出しても、下がらない", () =>
    {
        const t = fight([{ id: "k64", n: 1 }, { id: "k99" }, HIT], { energy: 9 }); t.play(); t.play(); t.play(); expect(lost(t.b)).toBe(25 * 3 + 5 * 3);
        const u = fight([{ id: "k99" }, HIT], { energy: 9 }); u.play(); u.play(); expect(lost(u.b)).toBe(25 + 5 * 2);
    });
});

describe("合成で強くなる：受け流し・かばうが、次の番も続く", () =>
{
    beforeAll(useFixedNumbers);

    it("見切り：合成しないとこの番だけ、1回なら次の番まで、2回なら3番の間。終わると、また当たる。番の始まりから、受け流しになっている", () =>
    {
        for (const [n, turns] of [[0, 1], [1, 2], [2, 3]] as const)
        {
            const t = fight([{ id: "k129", n }], { pat: hits(5) }); t.play();
            const seen: unknown[] = []; for (let k = 0; k < 5; k++) { seen.push([!!t.b.parry?.includes(0), t.b.hp[0]]); t.next(); }
            expect(seen).toEqual([0, 1, 2, 3, 4].map(k => [k < turns, 40 - 5 * Math.max(0, k - turns)])); expect(t.s.pst!.parryTurns).toBeUndefined();
        }
    });
    it("痺れ薬：敵が動けない番が、1 → 2 → 3番に増える。ボスには効かない", () =>
    {
        for (const [n, turns] of [[0, 1], [1, 2], [2, 3]] as const)
        {
            const t = fight([{ id: "k162", n }], { pat: hits(5) }); t.play(); const hp: number[] = []; for (let k = 0; k < 4; k++) { t.next(); hp.push(t.b.hp[0]!); }
            expect(hp).toEqual([1, 2, 3, 4].map(k => 40 - 5 * Math.max(0, k - turns)));
        }
        const u = fight([{ id: "k162", n: 1 }], { pat: hits(5) }); u.b.kind = "boss"; u.play(); u.next(); expect(u.b.hp[0]).toBe(35);
    });
    it("続いている間に、もう1枚出しても、足し算にはならず、長いほうだけ", () =>
    {
        const t = fight([{ id: "k129", n: 2 }, { id: "k129", n: 1 }], { energy: 9 }); t.play(); t.play(); expect(t.s.pst!.parryTurns).toBe(2);
        const u = fight([{ id: "k129", n: 1 }]); u.play(); u.next(); u.s.hand = [card({ id: "k129", n: 1 })]; expect(u.s.pst!.parryTurns).toBeUndefined(); u.play(); expect(u.s.pst!.parryTurns).toBe(1);
    });
    it("続いている番には、パッシブの「見切り」（1戦に1回）は使われない。終わったあとの番のために残る", () =>
    {
        const t = fight([{ id: "k129", n: 1 }], { pat: hits(5), pas: ["rei-1A"] }); t.play(); t.next(); expect([t.b.parry, t.s.pst!.used]).toEqual([[0], []]);
        t.next(); expect([t.b.parry, t.s.pst!.used, t.b.hp[0]]).toEqual([[0], ["readParry"], 40]); t.next(); expect([t.b.parry, t.b.hp[0]]).toEqual([undefined, 40]); t.next(); expect(t.b.hp[0]).toBe(35);
    });
    it("完全回避：全員の受け流しが続く。倒れている間も残りの番は減り、起こしてもらったあとに、文より長くは続かない", () =>
    {
        const t = pair([{ id: "k132", n: 2 }]); t.b.enemy.pat = [[8, "all"]]; t.play(); expect(t.b.parry).toEqual([0, 1]);
        t.next(); expect([t.b.parry, t.b.hp[0], t.b.hp[1]]).toEqual([[0, 1], 40, 40]); t.b.hp[1] = 0; t.next(); expect([t.b.parry, t.mate.pst!.parryTurns]).toEqual([[0], undefined]);
        t.b.hp[1] = 20; t.next(); expect([t.b.parry, t.b.hp[0], t.b.hp[1]]).toEqual([undefined, 40, 12]); t.next(); expect([t.b.hp[0], t.b.hp[1]]).toEqual([32, 4]);      // 番の途中で起こしてもらった人は、その番は受け流せない
    });
    it("庇い流し：次の番も、仲間への攻撃を引き受けて、受け流す。「守りの槍」などが数える、かばうカードの数は、出した1枚だけ", () =>
    {
        const t = pair([{ id: "k352", n: 1 }]); t.play(); expect([t.b.taunt, intentOf(t.b, 0).victims]).toEqual([0, [0]]);
        t.next(); expect([t.b.taunt, t.b.parry, intentOf(t.b, 0).victims, t.s.pst!.tauntN]).toEqual([0, [0], [0], 1]);
        t.next(); expect([t.b.taunt, t.b.parry, t.s.pst!.tauntTurns, t.b.hp[0], t.b.hp[1]]).toEqual([undefined, undefined, undefined, 40, 40]);
        t.b.hp[1] = 0; const u = pair([{ id: "k352", n: 2 }]); u.play(); u.next(); u.b.hp[0] = 0; u.next(); expect(u.b.taunt).toBeUndefined();      // かばう人が倒れたら、かばいは続かない
    });
});

describe("合成で強くなる：「1つにつき」の数・毒の数の何倍・コスト", () =>
{
    beforeAll(useFixedNumbers);

    it("傷口を分け合う：出血1つにつき1枚 → 2枚 → 3枚。上限も増える", () =>
    {
        const got = (n: number, bleeds: number): number => { const t = fight([{ id: "k342", n }], { draw }); foeSt(t.b, 0).bleed = Array.from({ length: bleeds }, () => ({ dmg: 1, turns: 3 })); t.play(); return t.s.hand.length; };
        expect([0, 1, 2].map(n => [0, 1, 2, 3, 4].map(k => got(n, k)))).toEqual([[0, 1, 2, 3, 3], [0, 2, 4, 5, 5], [0, 3, 6, 7, 7]]);
    });
    it("薬の調合：状態異常1種類につき1枚 → 2枚 → 3枚。このカードの毒も数える。上限も増える", () =>
    {
        const got = (n: number, more: boolean): number[] => { const t = fight([{ id: "k311", n }], { draw }); if (more) { foeSt(t.b, 0).weak = 1; foeSt(t.b, 0).bleed = [{ dmg: 1, turns: 3 }]; } t.play(); return [foeSt(t.b, 0).poison!, t.s.hand.length]; };
        expect([0, 1, 2].map(n => [got(n, false), got(n, true)])).toEqual([[[2, 1], [2, 3]], [[5, 2], [5, 5]], [[9, 3], [9, 7]]]);
    });
    it("段取り上手：先に出したスキルカード1枚につき、エネルギー1 → 2 → 3。上限も増える", () =>
    {
        const got = (n: number, skills: number): number => { const t = fight([...Array.from({ length: skills }, () => ({ id: "k159" })), { id: "k362", n }], { energy: 9 }); for (let k = 0; k < skills; k++) t.play(); const was = t.s.energy; t.play(); return t.s.energy - was; };
        expect([0, 1, 2].map(n => [0, 1, 2, 3].map(k => got(n, k)))).toEqual([[0, 1, 2, 2], [0, 2, 4, 5], [0, 3, 6, 9]]);
    });
    it("凶星：次の攻撃に、敵の毒の数の1倍 → 2倍 → 3倍を足す。このカードの毒と、もう付いている毒の両方を数える", () =>
    {
        const got = (n: number, was: number): number => { const t = fight([{ id: "k363", n }]); foeSt(t.b, 0).poison = was; t.play(); return t.s.charge!; };
        expect([0, 1, 2].map(n => [got(n, 0), got(n, 4)])).toEqual([[5, 9], [13 * 2, 17 * 2], [22 * 3, 26 * 3]]);
    });
    it("柳の舞：合成すると、コストが2 → 1 → 0。手札で合成したカードも、エネルギーが足りなくても出せるようになる", () =>
    {
        const one = card({ id: "k131" }), two = mergeCard(one, one), three = mergeCard(two, one), b = fight([]).b;
        expect([one, two, three].map((c: Card) => [c.n, effDef(c)!.cost, effDef(c)!.counter, cardCost(b, 0, c)])).toEqual([[0, 2, 10, 2], [1, 1, 13, 1], [2, 0, 22, 0]]); expect(cardDef("k131")!.cost).toBe(2);
        const t = fight([one, one], { energy: 1 }); expect(t.fails()).not.toBe(""); t.s.energy = 2; t.merge(0, 1); expect(t.s.energy).toBe(1); t.play(); expect([t.s.energy, t.b.counter![0], t.b.parry]).toEqual([0, 13, [0]]);
    });
});
