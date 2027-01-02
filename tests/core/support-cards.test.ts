// 補助のカードの見直し（2026-12-26）で足した効果の確かめ。4人のビルドは、builds.test.ts で見る。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Battle, PASSIVES, Rng, beginRound, canPay, cardCost, cardKind, endRound, endTurn, foeHp, foeSt, joinBattle, newRun, playCard, previewHits } from "../../src/core";
import { grdBonus, handAttack, nextAtkOf } from "../../src/core/battle";
import { plainFight } from "./fights";
import { useFixedNumbers } from "./fixed";
import { Fight, HIT, Put, WALL, card, fight, lost } from "./one-fight";

const draw = [HIT, HIT, HIT, HIT, HIT, HIT, HIT, HIT], SKILL: Put = { id: "k161" };
const nums = (t: Fight): number[] => [t.s.energy, t.s.block, t.s.hand.length];
/** パッシブの、いまの効果の数（強さの調整で変わるので、数字を直接書かない） */
const fxOf = (id: string, k: string): number => (PASSIVES.find(p => p.id === id)!.fx as Record<string, number>)[k]!;
/** 2人の戦い（1人の戦いの部屋に、もう1人を足す）。攻撃をほとんどしない敵で、体力は300 */
function pair(mine: Put[], mate: Put[], pas: string[] = [], matePas: string[] = []): Battle
{
    const r = newRun(3, 2), b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; delete b.mobs;
    b.ps = [0, 1]; b.hp[1] = 40; joinBattle(b, 1, [], new Rng(1), 40, matePas);
    for (const [p, l, ps] of [[0, mine, pas], [1, mate, matePas]] as const) { const s = b.st[p]!; s.hand = l.map(card); s.draw = []; s.energy = 9; s.pas = [...ps]; s.done = false; }
    return b;
}

describe("補助の見直し：バフを重ねる（ヴィオ）", () =>
{
    beforeAll(useFixedNumbers);

    it("勝負どころ：この戦いで、これより前に出したバフカードの数だけ強くなる。前の番の分も数え、手札の数字にも出る", () =>
    {
        const t = fight([{ id: "k148" }, { id: "k31" }, { id: "k32" }], { energy: 9 }); expect(handAttack(t.b, 0, 0)).toBe(10);
        t.play(1); t.play(1); expect(handAttack(t.b, 0, 0)).toBe(18); t.play(); expect(lost(t.b)).toBe(18 + 2);                        // 鼓舞の攻撃＋2も乗る
        const u = fight([{ id: "k31" }], { energy: 9 }); u.play(); u.next(); u.s.hand = [card({ id: "k148" })]; expect(handAttack(u.b, 0, 0)).toBe(14);
        const v = fight([{ id: "k140" }, { id: "k33" }, { id: "k148" }], { energy: 9 }); v.play(); v.play(); expect(handAttack(v.b, 0, 0) - nextAtkOf(v.b, 0)).toBe(14);      // 全員の「次の攻撃＋」はバフカード。自分だけの「力をためる」は違う（手札の数には、次の攻撃の＋も入る）
    });
    it("采配の一突き：戦いの間に増えた攻撃が、3倍でのる。武器などで、はじめから付いている分は、1倍のまま", () =>
    {
        const t = fight([{ id: "k356" }, { id: "k31" }, { id: "k31" }], { energy: 9 }); t.play(1); t.play(1); expect(handAttack(t.b, 0, 0)).toBe(6 + 8); t.play(); expect(lost(t.b)).toBe(6 + 12);
        const r = newRun(3, 1), b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; delete b.mobs; b.bonus = { 0: { a: 3, g: 0 } };
        joinBattle(b, 0, [], new Rng(1), 40, ["vio-1C"]); const s = b.st[0]!; s.done = false; s.energy = 9; s.hand = [card({ id: "k31" }), card({ id: "k356" })];
        playCard(b, 0, 0); expect(handAttack(b, 0, 0)).toBe(6 + 4); playCard(b, 0, 0); expect(300 - b.enemy.hp).toBe(6 + 3 + 6);
    });
    it("総力戦：戦いの間に増えた、全員の攻撃と守りを2倍にする。武器・防具の分は増えない。作戦会議の分も数える", () =>
    {
        const b = pair([{ id: "k31" }, { id: "k32" }, { id: "k144" }], []); playCard(b, 0, 0); playCard(b, 0, 0); expect([b.bonus![0], b.bonus![1]]).toEqual([{ a: 2, g: 2 }, { a: 2, g: 2 }]);
        playCard(b, 0, 0); expect([b.bonus![0], b.bonus![1]]).toEqual([{ a: 4, g: 4 }, { a: 4, g: 4 }]);
        const r = newRun(3, 1), c = plainFight(r, 0); c.bonus = { 0: { a: 3, g: 5 } }; joinBattle(c, 0, [], new Rng(1), 40, ["vio-1B"]);
        const s = c.st[0]!; s.done = false; s.energy = 9; s.hand = [card({ id: "k32" }), card({ id: "k144" })]; playCard(c, 0, 0); playCard(c, 0, 0); expect(c.bonus![0]).toEqual({ a: 3 + fxOf("vio-1B", "auraAtk"), g: 5 + 2 + 2 });
        expect(cardKind(card({ id: "k144" }))).toBe("skill");
    });
    it("戦況分析：1枚＋この番に出したバフカードの数。合わせて3枚まで。前の番のバフは数えない", () =>
    {
        for (const [buffs, n] of [[0, 1], [1, 2], [2, 3], [3, 3]] as const)
        {
            const t = fight([{ id: "k308" }, ...Array.from({ length: buffs }, () => ({ id: "k31" }))], { energy: 9, draw });
            for (let i = 0; i < buffs; i++) t.play(1);
            t.play(); expect(t.s.hand.length, buffs + "枚").toBe(n);
        }
        const u = fight([{ id: "k31" }], { energy: 9, draw }); u.play(); u.next(); u.s.hand = [card({ id: "k308" })]; u.s.draw = draw.map(card); u.play(); expect(u.s.hand.length).toBe(1);
    });
    it("軍旗：出した番にすぐ、全員の攻撃＋1。次の番の始まりからも、毎番＋1。「バフカードの効果＋」も乗る", () =>
    {
        const b = pair([{ id: "k355" }], []); playCard(b, 0, 0); expect([b.bonus![0]!.a, b.bonus![1]!.a]).toEqual([1, 1]);
        for (const p of [0, 1]) endTurn(b, p);
        endRound(b, new Rng(1)); beginRound(b, new Rng(1), {}); expect([b.bonus![0]!.a, b.bonus![1]!.a]).toEqual([2, 2]);
        const t = fight([{ id: "k355" }], { pas: ["vio-1A"] }); t.play(); expect(t.b.bonus![0]!.a).toBe(1 + fxOf("vio-1A", "buffPlus")); t.next(); expect(t.b.bonus![0]!.a).toBe(2 * (1 + fxOf("vio-1A", "buffPlus")));
    });
    it("指揮棒：この番、次に出すバフカード1枚のコスト－1。バフでないカード・もとからコスト0のカードでは、使ったことにしない。次の番には残らない", () =>
    {
        const t = fight([{ id: "k145" }, HIT, { id: "k144" }, { id: "k32" }], { energy: 9 }); t.play(); expect([cardCost(t.b, 0, card({ id: "k144" })), cardCost(t.b, 0, card({ id: "k161" }))]).toEqual([1, 1]);
        t.play(); expect(t.s.pst?.buffLess).toBe(1); t.play(); expect([t.s.energy, t.s.pst?.buffLess]).toEqual([9 - 1 - 1 - 1, undefined]); expect(cardCost(t.b, 0, card({ id: "k32" }))).toBe(2);
        const u = fight([{ id: "k145" }], { energy: 9 }); u.play(); u.next(); expect(cardCost(u.b, 0, card({ id: "k144" }))).toBe(2);
    });
    it("指揮棒とすり足が両方効いているとき：効いた物だけを使う。片方だけで0になるなら、もう片方は残る", () =>
    {
        const t = fight([{ id: "k350" }, { id: "k145" }, { id: "k144" }, { id: "k32" }], { energy: 9 }); t.play(); t.play(); expect(cardCost(t.b, 0, t.s.hand[0]!)).toBe(0); t.play(); expect([t.s.pst?.skillLess, t.s.pst?.buffLess]).toEqual([undefined, undefined]);
        const one = card({ id: "k31" }), u = fight([{ id: "k350" }, { id: "k145" }, { id: "k31" }], { energy: 9, pas: ["vio-1C"] }); u.play(); u.play();                    // 鼓舞はコスト2。軍配・すり足・指揮棒で3下がるので、1つは使わずに残る
        expect(cardCost(u.b, 0, one)).toBe(0); u.play(); expect([u.s.pst?.skillLess, u.s.pst?.buffLess].filter(x => x)).toEqual([1]);
        const free = fight([{ id: "k145" }, { id: "k144" }], { energy: 9, pas: ["vio-3C"] }); free.play(); free.s.pst!.arm = ["actFree"]; free.play(); expect([free.s.energy, free.s.pst?.buffLess]).toEqual([8, undefined]);      // 構えたパッシブ（コスト0）と重なったら、指揮棒も使う（パッシブが無ければ、コスト1が要るカードなので）
    });
    it("段取り上手：この番に、これより前に出したスキルカードの数だけ、エネルギー（最大2）。このカード自身・攻撃・前の番のカードは数えない", () =>
    {
        for (const [skills, e] of [[0, 0], [1, 1], [2, 2], [3, 2]] as const)
        {
            const t = fight([{ id: "k362" }, HIT, ...Array.from({ length: skills }, () => WALL)], { energy: 9 }); t.play(1);
            for (let i = 0; i < skills; i++) t.play(1);
            t.play(); expect(t.s.energy, skills + "枚").toBe(9 - 1 - skills + e);
        }
        const u = fight([WALL], { energy: 9 }); u.play(); u.next(); u.s.hand = [card({ id: "k362" })]; const before = u.s.energy; u.play(); expect(u.s.energy).toBe(before);
    });
});

describe("補助の見直し：力をためて放つ（クロエ）", () =>
{
    beforeAll(useFixedNumbers);

    it("星降ろし：残りのエネルギーの分だけ、敵全体へのダメージが増える。攻撃の＋も同じだけ重なり、ためた力・次の攻撃の＋は1回だけ", () =>
    {
        const t = fight([{ id: "k357" }], { mobs: 1 }); t.play(); expect([lost(t.b), lost(t.b, 1), t.s.energy]).toEqual([27, 27, 0]);
        const u = fight([{ id: "k357" }], { energy: 2 }); u.b.bonus = { 0: { a: 3, g: 0 } }; u.s.charge = 20; expect(handAttack(u.b, 0, 0)).toBe(9); u.play(); expect([lost(u.b), u.s.charge]).toEqual([(9 + 3) * 2 + 20, 0]);
        const w = fight([{ id: "k357" }], { energy: 2, pas: ["kuroe-3B"] }); w.s.charge = 20; expect(handAttack(w.b, 0, 0)).toBe(14); w.play(); expect(lost(w.b)).toBe((9 * 2 + 20) * 1.5);      // 力の解放（1.5倍）：手札の数（1つ分）にも、倍率がかかる
        const v = fight([{ id: "k313" }, { id: "k357" }], { energy: 3 }); v.play(); v.play(); expect(lost(v.b)).toBe(27 + 2);
        expect(canPay(fight([HIT], { energy: 0 }).b, 0, card({ id: "k357" }))).toBe(false);
    });
    it("星降ろしは、1回の攻撃：毒塗りの剣の毒も、追撃も、1回分", () =>
    {
        const t = fight([{ id: "k170" }, { id: "k364" }, { id: "k357" }], { energy: 9 }); t.play(); t.play(); t.s.energy = 3; t.play(); expect(lost(t.b)).toBe(5 + 3 + 27 + 3); expect(foeSt(t.b, 0).poison).toBe(4);
    });
    it("時の砂：番の終わりに残ったエネルギー1つにつき、次の攻撃＋8。残っていなければ何も起きない。持ち越しとも合わせられる", () =>
    {
        const t = fight([{ id: "k358" }]); t.play(); t.next(); expect(t.s.charge).toBe(16); t.s.energy = 0; t.next(); expect(t.s.charge).toBe(16);
        const u = fight([{ id: "k358" }], { pas: ["kuroe-1A", "kuroe-1C"] }); u.play(); u.next(); expect([u.s.charge, u.s.energy]).toEqual([16 + fxOf("kuroe-1C", "chargePlus"), 3 + 1]);
    });
    it("月の帳：守り4と、ためた力の半分の守り。ためた力は減らない。守りの＋は、4のほうにだけ付く", () =>
    {
        const t = fight([{ id: "k359" }]); t.s.charge = 21; t.b.bonus = { 0: { a: 0, g: 2 } }; t.play(); expect([t.s.block, t.s.charge]).toEqual([4 + 2 + 10, 21]);
        const u = fight([{ id: "k359" }]); u.play(); expect(u.s.block).toBe(4);
    });
    it("星の巡り：1枚＋残りのエネルギーの数。このカードのコストを払ったあとで数え、合わせて3枚まで", () =>
    {
        for (const [e, n] of [[1, 1], [2, 2], [3, 3], [5, 3]] as const) { const t = fight([{ id: "k309" }], { energy: e, draw }); t.play(); expect([t.s.hand.length, t.s.energy], "エネルギー" + e).toEqual([n, e - 1]); }
    });
    it("凶星：毒を付けてから、敵の毒の数を「次の攻撃＋」に足す。前からある毒も数える", () =>
    {
        const t = fight([{ id: "k363" }, { id: "k363" }, HIT]); t.play(); expect(t.s.charge).toBe(5); t.play(); expect([t.s.charge, foeSt(t.b, 0).poison]).toEqual([15, 10]); t.play(); expect(lost(t.b)).toBe(5 + 15);
        const u = fight([{ id: "k363" }], { pas: ["yohan-1A"] }); u.play(); expect(u.s.charge).toBe(5 + fxOf("yohan-1A", "poisonPlus"));      // 毒の達人で増えた毒も数える
    });
});

describe("補助の見直し：毒を育てる（ヨハン）", () =>
{
    beforeAll(useFixedNumbers);

    it("毒塗りの剣：この番、攻撃が当たるたびに毒2。このカードの攻撃も、何回も当たる攻撃も数える。次の番には残らない", () =>
    {
        const t = fight([{ id: "k364" }, { id: "k1" }, HIT], { energy: 9 }); t.play(); expect(foeSt(t.b, 0).poison).toBe(2); t.play(); expect(foeSt(t.b, 0).poison).toBe(6); t.next(); expect(foeSt(t.b, 0).poison).toBe(5);
        t.s.hand = [card(HIT)]; t.play(); expect(foeSt(t.b, 0).poison).toBe(5);
        const u = fight([{ id: "k364" }, { id: "k357" }], { energy: 9, mobs: 1 }); u.play(); u.play(); expect([foeSt(u.b, 0).poison, foeSt(u.b, 1).poison]).toEqual([4, 2]);      // 全体攻撃なら、当たった敵みんなに
    });
    it("混合薬：毒4を足してから、敵の毒を2倍にする。毒爆発：敵みんなの毒を使い切り、それぞれに、その2倍のダメージ", () =>
    {
        const t = fight([{ id: "k163" }, { id: "k164" }, { id: "k166" }], { energy: 9, mobs: 1 }); t.play(); t.play(); expect([foeSt(t.b, 0).poison, foeSt(t.b, 1).poison]).toEqual([16, 4]);
        t.play(); expect([lost(t.b), lost(t.b, 1), foeSt(t.b, 0).poison, foeSt(t.b, 1).poison]).toEqual([32, 8, 0, 0]);
        const u = fight([{ id: "k182" }], { energy: 9 }); u.play(); expect([foeSt(u.b, 0).poison, foeSt(u.b, 0).stun]).toEqual([18, 1]);
    });
    it("薬の調合：毒を付けてから、敵に付いている状態異常の種類の数だけ引く。敵が分かれていても数え、同じ種類は1つ。3枚まで", () =>
    {
        const kinds = (set: (t: Fight) => void): number => { const t = fight([{ id: "k311" }], { draw, mobs: 1 }); set(t); t.play(); expect(foeSt(t.b, 0).poison).toBeGreaterThanOrEqual(2); return t.s.hand.length; };
        expect(kinds(() => undefined)).toBe(1); expect(kinds(t => { foeSt(t.b, 1).poison = 3; })).toBe(1); expect(kinds(t => { foeSt(t.b, 1).weak = 1; })).toBe(2);
        expect(kinds(t => { foeSt(t.b, 0).weak = 1; foeSt(t.b, 1).stun = 1; })).toBe(3); expect(kinds(t => { foeSt(t.b, 0).weak = 1; foeSt(t.b, 1).stun = 1; foeSt(t.b, 1).bleed = [{ dmg: 1, turns: 1 }]; })).toBe(3);
        expect(kinds(t => { foeSt(t.b, 1).weak = 3; foeHp(t.b, 1).hp = 0; })).toBe(1);                                              // 倒れた敵の分は、数えない
    });
    it("毒見役：番の終わりに、毒の敵1体につき守り3。敵が動く前なので、その番の攻撃から守れる。画面の「受けるダメージ」にも入る", () =>
    {
        const pat: [number, "self"][] = [[8, "self"]], t = fight([{ id: "k360" }, { id: "k163" }], { mobs: 1, pat, energy: 9 }); t.play(); t.play(); t.s.block = 0;
        expect(previewHits(t.b, 0)).toEqual([2, 2]); t.next(); expect(t.b.hp[0]).toBe(40 - 4);                    // 守りは減らず、攻撃1回ごとに効くので、敵が2体でも、どちらからも6ずつ引く
        const u = fight([{ id: "k360" }], { pat, energy: 9 }); u.play(); u.s.block = 0; u.next(); expect(u.b.hp[0]).toBe(40 - 8);
        const v = fight([{ id: "k360" }], { pat, energy: 9 }); v.play(); v.s.block = 0; foeSt(v.b, 0).poison = 1; v.next(); expect(v.b.hp[0]).toBe(40 - 5);      // 最後の1の毒でも、受けた番は働く
    });
});

describe("補助の見直し：攻撃をつなぐ（トモエ）", () =>
{
    beforeAll(useFixedNumbers);

    it("並び立つ：このカードの攻撃が済んだあとから、この番に敵が受けるダメージ＋3。当たるたびではなく、1枚ごと。次の番には残らない", () =>
    {
        const t = fight([{ id: "k169" }, HIT, HIT], { energy: 9 }); t.play(); expect(lost(t.b)).toBe(6); t.play(); expect(lost(t.b)).toBe(6 + 8); t.next(); t.s.hand = [card(HIT)]; t.play(); expect(lost(t.b)).toBe(6 + 8 + 5);
        const b = pair([{ id: "k169" }], [HIT]); playCard(b, 0, 0); playCard(b, 1, 0); expect(300 - b.enemy.hp).toBe(6 + 8);        // 仲間の攻撃にも効く
    });
    it("援護射撃・追い風：1人なら自分の攻撃に、2人以上なら仲間の攻撃に、追撃が付く", () =>
    {
        const t = fight([{ id: "k170" }, HIT], { energy: 9 }); t.play(); t.play(); expect(lost(t.b)).toBe(5 + 3);
        const b = pair([{ id: "k170" }, HIT], [HIT]); playCard(b, 0, 0); playCard(b, 0, 0); expect(300 - b.enemy.hp).toBe(5); playCard(b, 1, 0); expect(300 - b.enemy.hp).toBe(5 + 5 + 3);
    });
    it("剣の舞：当たるたびに、追い打ちと追撃が出る。2人以上でも、自分の追撃が出る。何も無ければ、ふつうの3回攻撃", () =>
    {
        const t = fight([{ id: "k170" }, { id: "k171" }], { energy: 9, pas: ["tomoe-1A"] }), up = fxOf("tomoe-1A", "followUp"); t.play(); t.play(); expect(lost(t.b)).toBe(3 * (4 + 3 + up));
        const u = fight([{ id: "k171" }]); u.play(); expect(lost(u.b)).toBe(12);
        const b = pair([{ id: "k170" }, { id: "k171" }], []); playCard(b, 0, 0); playCard(b, 0, 0); expect(300 - b.enemy.hp).toBe(3 * (4 + 3));
    });
    it("隙を突く：この番、先にだれかが（自分でも仲間でも）攻撃していれば＋7", () =>
    {
        const t = fight([{ id: "k172" }, { id: "k172" }]); t.play(); expect(lost(t.b)).toBe(7); t.play(); expect(lost(t.b)).toBe(7 + 14); t.next(); t.s.hand = [card({ id: "k172" })]; t.play(); expect(lost(t.b)).toBe(7 + 14 + 7);
        const mate = pair([{ id: "k172" }], [HIT]); playCard(mate, 1, 0); playCard(mate, 0, 0); expect(300 - mate.enemy.hp).toBe(5 + 14);
        const self = pair([HIT, { id: "k172" }], []); playCard(self, 0, 0); playCard(self, 0, 0); expect(300 - self.enemy.hp).toBe(5 + 14);      // 変更前は、2人以上だと、自分が先に攻撃しても＋7が付かなかった
    });
    it("合わせ技：この番に出た、自分の追い打ちと追撃の合計が、ダメージに足される。手札の数字にも出る。次の番には残らない", () =>
    {
        const t = fight([{ id: "k170" }, HIT, HIT, { id: "k173" }], { energy: 9 }); t.play(); t.play(); t.play(); expect(handAttack(t.b, 0, 0)).toBe(8 + 6); t.play(); expect(lost(t.b)).toBe(2 * 8 + 14 + 3);
        const u = fight([{ id: "k170" }, HIT], { energy: 9 }); u.play(); u.play(); u.next(); u.s.hand = [card({ id: "k173" })]; expect(handAttack(u.b, 0, 0)).toBe(8);
        const b = pair([{ id: "k170" }, { id: "k173" }], [HIT, HIT]); playCard(b, 0, 0); playCard(b, 1, 0); playCard(b, 1, 0); expect([handAttack(b, 0, 0), b.st[1]!.pst?.fol ?? 0]).toEqual([8 + 6, 0]);      // 仲間の攻撃で出た、自分の追撃を数える
    });
    it("千の連携：当たるたびに追い打ちと追撃が出て、最後に、この番の合計をもう1回", () =>
    {
        const t = fight([{ id: "k170" }, { id: "k184" }], { energy: 9 }); t.play(); expect(handAttack(t.b, 0, 0)).toBe(5); t.play(); expect(lost(t.b)).toBe(4 * (5 + 3) + 12);
        const u = fight([{ id: "k184" }], { energy: 9 }); u.play(); expect(lost(u.b)).toBe(20);
    });
    it("背中を預ける：この番、攻撃カードを出すたびに守り2。次の番には残らない", () =>
    {
        const t = fight([{ id: "k174" }, HIT, { id: "k1" }], { energy: 9 }); t.play(); expect(t.s.block).toBe(5); t.play(); t.play(); expect(t.s.block).toBe(9); t.next(); t.s.block = 0; t.s.hand = [card(HIT)]; t.play(); expect(t.s.block).toBe(0);
    });
    it("足並みそろえ：この番、自分の追い打ち・追撃が出るたび1枚引く。2枚まで。このカードの攻撃の分も数える。次の番には残らない", () =>
    {
        const t = fight([{ id: "k170" }, { id: "k314" }, HIT, HIT], { energy: 9, draw }); t.play(); t.play(); expect(t.s.hand.length).toBe(3); t.play(); expect(t.s.hand.length).toBe(3); t.play(); expect(t.s.hand.length).toBe(2);
        const u = fight([{ id: "k314" }, HIT], { energy: 9, draw }); u.play(); u.play(); expect(u.s.hand.length).toBe(0); u.next(); expect(u.s.pst?.folDraw).toBeUndefined();
        const b = pair([{ id: "k170" }, { id: "k314" }], [HIT, HIT, HIT]); b.st[0]!.draw = draw.map(card); playCard(b, 0, 0, new Rng(1)); playCard(b, 0, 0, new Rng(1)); expect(b.st[0]!.hand.length).toBe(0);
        playCard(b, 1, 0, new Rng(1)); expect(b.st[0]!.hand.length).toBe(1); endTurn(b, 0); const n = b.st[0]!.pst!.nextDraw; playCard(b, 1, 0, new Rng(1)); expect([b.st[0]!.pst!.nextDraw, b.st[0]!.pst!.folDraw]).toEqual([n + 1, undefined]);      // 番を終えたあとに出た分は、次の番に多く引く
    });
    it("二人三脚：毎番、最初の攻撃カードのダメージの半分を、もう1回。2枚目には出ない。全体攻撃なら、敵それぞれに", () =>
    {
        const t = fight([{ id: "k361" }, { a: 7 }, HIT], { energy: 9 }); t.play(); t.play(); expect(lost(t.b)).toBe(7 + 4); t.play(); expect(lost(t.b)).toBe(7 + 4 + 5); t.next(); t.s.hand = [card({ a: 10 })]; t.play(); expect(lost(t.b)).toBe(16 + 15);
        const u = fight([{ id: "k361" }, { id: "k357" }], { energy: 5, mobs: 1 }); u.play(); u.play(); expect([lost(u.b), lost(u.b, 1)]).toEqual([27 + 14, 27 + 14]);
        const v = fight([{ id: "k361" }, HIT], { energy: 9, mobs: 1 }); foeHp(v.b, 0).hp = 5; v.play(); v.play(); expect([foeHp(v.b, 0).hp <= 0, lost(v.b, 1)]).toEqual([true, 3]);      // 倒した敵の代わりに、次の敵へ
    });
    it("目配せ：1人でも、自分の次の攻撃＋2になる。1枚引く", () =>
    {
        const t = fight([{ id: "k313" }, HIT], { draw }); t.play(); expect(nums(t)).toEqual([3, 0, 2]); t.play(); expect(lost(t.b)).toBe(7);
        const b = pair([{ id: "k313" }], []); playCard(b, 0, 0); expect([b.st[0]!.pwx?.nextAtk, b.st[1]!.pwx?.nextAtk]).toEqual([2, 2]);
    });
});

describe("補助の見直し：4人とも使うカード・ひとりのとき", () =>
{
    beforeAll(useFixedNumbers);

    it("書きこんだ地図：合成1回で1枚引き、2回でエネルギー1も得る", () =>
    {
        for (const [n, want] of [[0, [2, 6, 0]], [1, [2, 6, 1]], [2, [3, 6, 1]]] as const) { const t = fight([{ id: "k365", n }], { draw }); t.play(); expect(nums(t), "合成" + n + "回").toEqual(want); }
    });
    it("全員がエネルギーを得るカードは、1人なら、仲間の分も自分がもらう（文の「1人なら2」のとおり）", () =>
    {
        const t = fight([{ id: "k310" }], { draw }); t.play(); expect(nums(t)).toEqual([3 - 1 + 2, 0, 1]);
        const b = pair([{ id: "k310" }], []); playCard(b, 0, 0); expect([b.st[0]!.energy, b.st[1]!.energy]).toEqual([9 - 1 + 1, 9 + 1]);
    });
    it("戦いの始まりの守りの＋（防具）は、増えた分として数えない。いままでの戦いの記録（項目が無い）でも、そのまま読める", () =>
    {
        const r = newRun(3, 1), b = plainFight(r, 0); b.bonus = { 0: { a: 0, g: 4 } }; joinBattle(b, 0, [], new Rng(1), 40, ["vio-1C"]); expect(b.st[0]!.pst!.g0).toBe(4);
        const s = b.st[0]!; s.done = false; s.energy = 9; s.hand = [card({ id: "k144" })]; playCard(b, 0, 0); expect([b.bonus![0]!.g, grdBonus(b, 0)]).toEqual([4, 4]);
        const old = JSON.parse(JSON.stringify(b)) as Battle; delete old.st[0]!.pst!.g0; delete old.st[0]!.pst!.bufN; old.st[0]!.hand = [card({ id: "k148" })]; old.st[0]!.energy = 9; expect(handAttack(old, 0, 0)).toBe(10); expect(playCard(old, 0, 0)).toBe(true);
    });
    it("弱体の薬などのスキルも、段取り上手の数に入る", () =>
    {
        const t = fight([SKILL, { id: "k159" }, { id: "k362" }], { energy: 3 }); t.play(); t.play(); t.play(); expect(t.s.energy).toBe(3 - 2 + 1);      // 弱化の薬は、ダメージがあるので攻撃カード。毒の瓶だけを数える
    });
});
