// 数字の無いカードを、合成で強くした見直し（2026-12-28 に34枚、2027-01-02 に残りの10枚）の確かめ。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。いまの data で「どのカードも、合成すると強くなる」ことは、numbers.test.ts で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Card, Rng, applyAction, beginRound, cardCost, cardDef, effDef, endRound, foeSt, intentOf, joinBattle, maxHpIn, mergeCard, newRun } from "../../src/core";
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

describe("合成で強くなる：特別な合成でできるカード9枚と、呪いの囁き", () =>
{
    beforeAll(useFixedNumbers);
    /** 合成0回・1回・2回の3つの形で、同じことをする */
    const each = <T>(f: (n: number) => T): T[] => [0, 1, 2].map(f);

    it("特別な合成でできたカードどうしも、手札でもう一度合成できる。別のカードにはならず、同じカードのまま強くなる（満天の星）", () =>
    {
        const t = fight([{ id: "k33" }, { id: "k151" }, { id: "k33" }, { id: "k151" }], { energy: 9 });
        t.merge(0, 1); t.merge(0, 1); expect(t.s.hand).toEqual([card({ id: "k179" }), card({ id: "k179" })]);
        t.merge(0, 1); expect(t.s.hand).toEqual([card({ id: "k179", n: 1 })]); t.play(); expect(t.s.charge).toBe(75);
        expect(each(n => { const u = fight([{ id: "k179", n }, HIT], { energy: 9 }); u.play(); u.play(); return lost(u.b); })).toEqual([35, 80, 136]);
    });
    it("血月の契り：戦いの間の攻撃の＋と、引く枚数が増える。失う体力は変わらず、この番のコストは0のまま", () =>
    {
        const got = (n: number): unknown[] =>
        {
            const t = fight([{ id: "k84", n }, HIT], { draw }); t.play(); const now = [t.b.hp[0], t.s.hand.length, cardCost(t.b, 0, card(HIT))]; t.play(); now.push(lost(t.b));
            t.next(); t.s.hand = [card(HIT)]; now.push(cardCost(t.b, 0, card(HIT))); t.play(); return [...now, lost(t.b)];
        };
        expect(each(got)).toEqual([[30, 1 + 2, 0, 11, 1, 11 * 2], [30, 1 + 3, 0, 20, 1, 20 * 2], [30, 1 + 4, 0, 31, 1, 31 * 2]]);
    });
    it("万病の薬：毒の数・毒を何倍にするか・動けない番の、3つとも増える。ボスは、毒は受けるが、動ける", () =>
    {
        for (const [n, poison, turns] of [[0, 18, 1], [1, 30, 2], [2, 44, 3]] as const)
        {
            const t = fight([{ id: "k182", n }], { energy: 9, pat: hits(5) }); t.play(); expect(foeSt(t.b, 0).poison).toBe(poison); const hp: number[] = []; for (let k = 0; k < 4; k++) { t.next(); hp.push(t.b.hp[0]!); }
            expect(hp).toEqual([1, 2, 3, 4].map(k => 40 - 5 * Math.max(0, k - turns)));
        }
        const u = fight([{ id: "k182", n: 2 }], { energy: 9, pat: hits(5) }); u.b.kind = "boss"; u.play(); expect(foeSt(u.b, 0).poison).toBe(44); u.next(); expect(u.b.hp[0]).toBe(35);
    });
    it("聖女の奇跡・魂の帰還：回復する量と、蘇生したときの体力が増える。1人なら、亡霊の攻撃と、去るときのダメージが増える", () =>
    {
        const got = (id: string, n: number): number[] => { const t = pair([{ id, n }]); t.b.hp[0] = 5; t.b.hp[1] = 0; t.b.down = [1]; t.play(); return [t.b.hp[0]!, t.b.hp[1]!]; };
        expect([each(n => got("k227", n)), each(n => got("k229", n))]).toEqual([[[25, 10], [29, 20], [33, 30]], [[5, 15], [5, 25], [5, 35]]]);
        const solo = (n: number): number[] => { const t = fight([{ id: "k229", n }], { energy: 9, mobs: 1 }); t.play(); for (let k = 0; k < 3; k++) t.next(); return [lost(t.b), lost(t.b, 1), t.b.summons!.length]; };
        expect(each(solo)).toEqual([[(8 * 3 + 8) * 2, 8 * 2, 0], [(20 * 3 + 10) * 2, 10 * 2, 0], [(30 * 3 + 20) * 2, 20 * 2, 0]]);
    });
    it("聖女の奇跡：合成すると、戦いの間だけ、全員の体力の上限も増える。先に上限を増やしてから回復するので、満タンで出しても、増えた分だけ体力が増える", () =>
    {
        const got = (n: number, hp = 40, pas: string[] = []): unknown[] => { const t = fight([{ id: "k227", n }], { hp, pas }); t.play(); return [t.b.hp[0], maxHpIn(t.b, 0), t.s.block]; };
        expect(each(n => got(n))).toEqual([[40, 40, 0], [50, 50, 0], [56, 56, 0]]); expect(each(n => got(n, 30))).toEqual([[40, 40, 0], [50, 50, 0], [56, 56, 0]]); expect(each(n => got(n, 10))).toEqual([[30, 40, 0], [34, 50, 0], [38, 56, 0]]);
        expect(each(n => got(n, 40, ["yuno-3B"]))).toEqual([[40, 40, 20], [50, 50, 14], [56, 56, 12]]);      // 満ちる癒し：増えた上限も超えた分だけ、守りになる
        const t = pair([{ id: "k227", n: 1 }]); t.b.hp[1] = 12; t.play(); expect([0, 1].map(p => [t.b.hp[p], maxHpIn(t.b, p)])).toEqual([[50, 50], [36, 50]]);      // 仲間も、1人ずつ
        const d = pair([{ id: "k227", n: 1 }]); d.b.hp[1] = 0; d.b.down = [1]; d.play(); expect([d.b.hp[1], maxHpIn(d.b, 1)]).toEqual([20, 40]);                  // このカードで起きた人は、回復も上限も受けない
    });
    it("聖女の奇跡：増えた上限は、その戦いの間ずっと残り、戦いが終わると、もとに戻る", () =>
    {
        const t = fight([{ id: "k227", n: 1 }], { energy: 9, pat: hits(5) }); t.play(); for (let k = 0; k < 3; k++) t.next(); expect([t.b.hp[0], maxHpIn(t.b, 0)]).toEqual([35, 50]);
        const r = newRun(3, 1), b = plainFight(r, 0), s = b.st[0]!; s.hand = [card({ id: "k227", n: 1 }), card(HIT)]; s.energy = 9; b.enemy.hp = 1; delete b.mobs;
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true); expect(b.hp[0]).toBe(50); expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true); expect(r.members[0]!.hp).toBe(40);
    });
    it("天翔ける王・守護獣の群れ：毎番の攻撃・守り・回復が増える。戦いの間、ずっといる", () =>
    {
        const king = (n: number): number[] => { const t = fight([{ id: "k231", n }], { energy: 9, mobs: 1 }); t.play(); for (let k = 0; k < 4; k++) t.next(); return [lost(t.b), lost(t.b, 1), t.b.summons!.length]; };
        expect(each(king)).toEqual([[12 * 4, 12 * 4, 1], [30 * 4, 30 * 4, 1], [50 * 4, 50 * 4, 1]]);
        const herd = (n: number): number[] => { const t = fight([{ id: "k232", n }], { energy: 9, hp: 10 }); t.play(); t.next(); return [t.b.hp[0]!, t.s.block, t.b.summons!.length]; };
        expect(each(herd)).toEqual([[10 + 4 - 1, 4, 1], [10 + 8 - 1, 10, 1], [10 + 12 - 1, 20, 1]]);      // −1 は、敵の攻撃。守りは、次の番の始まりから付いている
    });
    it("呪詛の奔流：敵みんなに当たるダメージが増える", () =>
    {
        expect(each(n => { const t = fight([{ id: "k233", n }], { energy: 9, mobs: 1 }); t.play(); return [lost(t.b), lost(t.b, 1)]; })).toEqual([[30, 30], [75, 75], [131, 131]]);
    });
    it("無明の一閃：防いだダメージの2倍 → 3倍 → 4倍を返す。コストは3 → 2 → 1に下がる", () =>
    {
        expect(each(n => { const t = fight([{ id: "k242", n }], { pat: hits(6) }); t.play(); const left = t.s.energy; t.next(); return [left, t.b.hp[0], lost(t.b)]; })).toEqual([[0, 40, 12], [1, 40, 18], [2, 40, 24]]);
    });
    it("呪いの囁き：引く枚数と、コストが0になる回復カードの枚数が増える。続けて2枚出すと、枚数は足される", () =>
    {
        const HEAL: Partial<Card> = { id: "k39" };                                  // コスト2の回復カード
        const got = (n: number): unknown[] => { const t = fight([{ id: "k322", n }, HEAL, HEAL, HEAL, HEAL], { energy: 9, draw }); t.play(); const seen = [t.b.hp[0], t.s.hand.length]; for (let k = 0; k < 4; k++) { t.play(); seen.push(t.s.energy); } return seen; };
        expect(each(got)).toEqual([[40, 4 + 1, 9, 7, 5, 3], [40, 4 + 2, 9, 9, 7, 5], [40, 4 + 3, 9, 9, 9, 7]]);
        const t = fight([{ id: "k322" }, { id: "k322", n: 1 }, HIT, HEAL], { energy: 9 }); t.play(); t.play(); expect(t.s.pst?.healFree).toBe(3); t.play(); expect([t.s.energy, t.s.pst?.healFree]).toEqual([8, 3]);      // ほかのカードでは減らない
        t.play(); expect([t.s.energy, t.s.pst?.healFree]).toEqual([8, 2]); t.next(); expect(t.s.pst?.healFree).toBeUndefined();                       // 使わずに残った分は、番が変わると消える
    });
});
