import { describe, expect, it } from "vitest";
import { ailsOf, ailsText } from "../../src/client/ails";
import { ailsGained, energyGain, mergeOf, playedOf, seenPlay, snap } from "../../src/client/battlediff";
import { Battle, PlayerBattle, beginRound, endRound, mergeInHand, newBattle, playCard, useBattleItem } from "../../src/core/battle";
import { foeCount } from "../../src/core/field";
import { lostHp } from "../../src/core/traits";
import { Card, cardDef } from "../../src/core/cards";
import { Rng } from "../../src/core/rng";
import { useFixedNumbers } from "../core/fixed";
import { meet } from "../core/meet";
import floors from "../../data/floors.json";

useFixedNumbers();

const A = (a: number): Card => ({ a, g: 0, n: 0 }), G = (g: number): Card => ({ a: 0, g, n: 0 });
/** 効果つきのカード（data/cards.json の id） */
const C = (id: string): Card => { const d = cardDef(id); if (!d) throw new Error("そんなカードは無い：" + id); return { a: d.a, g: d.g, n: 0, id }; };

/** 手札を決めて、戦いを始める（人数は hands の数） */
function fight(...hands: Card[][]): { b: Battle; rng: Rng; me: PlayerBattle }
{
    const rng = new Rng(7), b = newBattle("solo", { name: "的", max: 500, pat: [[1, "one"]] }, hands.map((_, p) => p));
    const deck = Array.from({ length: 12 }, () => A(1));
    beginRound(b, rng, Object.fromEntries(hands.map((_, p) => [p, deck])));
    hands.forEach((h, p) => { (b.st[p] as PlayerBattle).hand = h.map(c => ({ ...c })); });
    return { b, rng, me: b.st[0] as PlayerBattle };
}

describe("合成を見つける", () =>
{
    it("選んだ順のメインとサブ、残ったカードの並びが分かる", () =>
    {
        const { b } = fight([A(6), G(5), C("k58"), G(4), C("k61")]), before = snap(b, 0);
        expect(mergeInHand(b, 0, 4, 2)).toBe(true);
        expect(mergeOf(before, snap(b, 0), 0)).toMatchObject({ rest: [0, 1, 3], made: { id: "k85" }, recipe: true });
    });
    it("効果のあるカードは、先に選んだほうがメインになる", () =>
    {
        const { b, me } = fight([C("k10"), A(6), C("k10")]);
        (me.hand[2] as Card).n = 2;                       // 2枚目だけ、もう2回合成してある
        const before = snap(b, 0);
        mergeInHand(b, 0, 2, 0);
        expect(mergeOf(before, snap(b, 0), 0)).toMatchObject({ main: 2, sub: 0, rest: [1], made: { n: 3 }, recipe: false });
    });
    it("同じカードが3枚あっても、残りの並びがずれない", () =>
    {
        const { b } = fight([A(6), A(6), A(6)]), before = snap(b, 0);
        mergeInHand(b, 0, 0, 2);
        expect(mergeOf(before, snap(b, 0), 0)?.rest).toHaveLength(1);
    });
    it("カードを出したとき・番が変わったとき・何も起きていないときは、合成と間違えない", () =>
    {
        const { b, rng } = fight([A(6), G(5), A(6)]), before = snap(b, 0);
        expect(mergeOf(before, snap(b, 0), 0)).toBeNull();
        playCard(b, 0, 0, rng);
        expect(mergeOf(before, snap(b, 0), 0)).toBeNull();
        endRound(b); beginRound(b, rng, {});
        expect(mergeOf(before, snap(b, 0), 0)).toBeNull();
    });
});

describe("増えたエネルギーを数える", () =>
{
    it("コスト1で＋2のカードは2。増えないカードと合成は0", () =>
    {
        const { b, rng } = fight([A(6), C("k10"), A(6), A(6)]);
        let before = snap(b, 0);
        playCard(b, 0, 1, rng);
        expect(playedOf(before, snap(b, 0), 0)).toBe(1);
        expect(energyGain(before, snap(b, 0), 0)).toBe(2);
        before = snap(b, 0); playCard(b, 0, 0, rng);
        expect(energyGain(before, snap(b, 0), 0)).toBe(0);
        before = snap(b, 0); mergeInHand(b, 0, 0, 1);
        expect(energyGain(before, snap(b, 0), 0)).toBe(0);
    });
    it("捨て札に行かない「1戦1回」のカード（コスト3で全員に＋2）でも、自分と仲間の分が分かる", () =>
    {
        const { b, rng } = fight([A(6), C("k157")], [A(6)]), before = snap(b, 0);
        playCard(b, 0, 1, rng);
        const now = snap(b, 0);
        expect([energyGain(before, now, 0), energyGain(before, now, 1)]).toEqual([2, 2]);
    });
    it("仲間がくれた分と、アイテムの分も数える", () =>
    {
        const { b, rng } = fight([A(6)], [C("k152")]);
        let before = snap(b, 0);
        playCard(b, 1, 0, rng);
        expect(energyGain(before, snap(b, 0), 0)).toBe(2);
        before = snap(b, 0); useBattleItem(b, 0, "energy", 2);
        expect(energyGain(before, snap(b, 0), 0)).toBe(2);
    });
    it("番の始まりは、いつもの数を超えた分だけ。いつもの回復は数えない", () =>
    {
        const { b, rng } = fight([C("k34"), A(6)]);
        playCard(b, 0, 0, rng);                           // 次の番、＋2
        let before = snap(b, 0); endRound(b); beginRound(b, rng, {});
        expect(energyGain(before, snap(b, 0), 0)).toBe(2);
        before = snap(b, 0); endRound(b); beginRound(b, rng, {});
        expect(energyGain(before, snap(b, 0), 0)).toBe(0);
    });
    it("パッシブで安くなったカードは、払った数で数える（増えたと間違えない）", () =>
    {
        const { b, rng, me } = fight([C("k10"), A(6)]);
        me.pas = ["test"]; me.pst = { ...(me.pst as NonNullable<PlayerBattle["pst"]>), free1: true };      // この番の最初の1枚は、コスト0
        let before = snap(b, 0); playCard(b, 0, 0, rng);
        expect(energyGain(before, snap(b, 0), 0)).toBe(2);
        me.pst.free1 = true; before = snap(b, 0); playCard(b, 0, 0, rng);
        expect(energyGain(before, snap(b, 0), 0)).toBe(0);
    });
    it("残りを全部使うカード（百裂拳）と、勝手に出たカード（狂乱）でも、増えた分だけを数える", () =>
    {
        const { b, rng, me } = fight([C("k78"), C("k16"), A(6)]);
        let before = snap(b, 0); playCard(b, 0, 0, rng);
        expect([playedOf(before, snap(b, 0), 0), energyGain(before, snap(b, 0), 0)]).toEqual([0, 0]);
        me.energy = 3; before = snap(b, 0); playCard(b, 0, 0, rng);
        expect([playedOf(before, snap(b, 0), 0), energyGain(before, snap(b, 0), 0)]).toEqual([0, 0]);
    });
    it("途中から観戦したときは、数えない", () =>
    {
        const { b, rng, me } = fight([A(6)]);
        endRound(b); beginRound(b, rng, {}); me.energy = 6;
        expect(energyGain(null, snap(b, 0), 0)).toBe(0);
    });
    it("1ターン目：戦いの始まりの多い分は数え、カードを出したあとから観戦したら数えない", () =>
    {
        const { b, rng, me } = fight([A(6), A(6)]);
        me.energy = 5;
        expect(energyGain(null, snap(b, 0), 0)).toBe(5 - floors.player.energy);
        playCard(b, 0, 0, rng); me.energy = 6;
        expect(energyGain(null, snap(b, 0), 0)).toBe(0);
    });
});

describe("観戦している人がしたこと", () =>
{
    /** 手札の i 枚目を出して、前後の戦いを見くらべる（本人には core の知らせが届くが、見ている人には、状態しか届かない） */
    const see = (f: ReturnType<typeof fight>, i: number, p = 0, foe = 0): ReturnType<typeof seenPlay> => { const before = structuredClone(f.b); playCard(f.b, p, i, f.rng, foe); return seenPlay(before, f.b, 0); };
    it("攻撃・守り・名前のついた攻撃・毒が、何枚目を、だれに出したかが分かる", () =>
    {
        const f = fight([G(5), A(6), C("k36"), C("k7")]); f.me.energy = 9;
        expect(see(f, 1)).toEqual({ act: { t: "card", i: 1, e: 0 }, foe: 0, fx: { text: "－6", side: "enemy", act: "hit", foes: [0] } });
        expect(see(f, 0)?.fx).toEqual({ text: "守り ＋5", side: "me" });
        expect(see(f, 0)).toMatchObject({ act: { i: 0 }, fx: { side: "me" } });      // 毒
        const named = see(f, 0);
        expect(named?.fx).toMatchObject({ side: "enemy", act: "cast", foes: [0] });
    });
    it("2体目を狙った攻撃と毒は、2体目に向ける", () =>
    {
        const f = fight([A(6), C("k36")]); f.b.mobs = [{ name: "的", max: 500, hp: 500, pat: [[1, "one"]] }];
        expect(see(f, 0, 0, 1)).toMatchObject({ foe: 1, fx: { foes: [1] } });
        expect(see(f, 0, 0, 1)).toMatchObject({ foe: 1, fx: { side: "me" } });
    });
    it("分かれる敵を攻撃しても、減った数が合う。かわされた・守りで全部止められたときも、本人の画面と同じ知らせになる", () =>
    {
        const foe = (id: string, c: Card, set?: (b: Battle) => void): { seen: ReturnType<typeof seenPlay>; lost: number; n: number } =>
        {
            const b = meet(id), rng = new Rng(7); b.st[0]!.hand = [c]; b.st[0]!.energy = 9; set?.(b);
            const before = structuredClone(b), hp = b.enemy.hp; playCard(b, 0, 0, rng, 0);
            return { seen: seenPlay(before, b, 0), lost: lostHp(b, 0, hp), n: foeCount(b) };
        };
        const moss = foe("a16", A(30));
        expect(moss.n).toBe(2); expect(moss.lost).toBe(30); expect(moss.seen?.fx).toEqual({ text: "－30", side: "enemy", act: "hit", foes: [0] });
        expect(foe("a8", A(6)).seen).toMatchObject({ foe: 0, fx: { side: "me", act: "hit", foes: [0] } });
        expect(foe("a5", A(6), b => { b.enemy.block = 99; }).seen?.fx).toEqual({ text: "防がれた", side: "enemy", act: "hit", foes: [0] });
        expect(foe("a5", G(5), b => { b.enemy.block = 99; }).seen?.fx).toEqual({ text: "守り ＋5", side: "me" });
    });
    it("ほかの人が出したとき・合成したとき・番が変わったとき・何もしていないときは、動かない", () =>
    {
        const f = fight([A(6), A(6)], [A(6)]);
        expect(see(f, 0, 1)).toBeNull();
        let before = structuredClone(f.b); mergeInHand(f.b, 0, 0, 1);
        expect(seenPlay(before, f.b, 0)).toBeNull();
        before = structuredClone(f.b); playCard(f.b, 0, 0, f.rng); endRound(f.b); beginRound(f.b, f.rng, {});
        expect(seenPlay(before, f.b, 0)).toBeNull();
        expect(seenPlay(structuredClone(f.b), f.b, 0)).toBeNull();
    });
    it("押すとすぐ効くボタンも分かる", () =>
    {
        const f = fight([A(6), A(6)]), before = structuredClone(f.b);
        (f.me.pst as NonNullable<PlayerBattle["pst"]>).used.push("actRedraw");
        expect(seenPlay(before, f.b, 0)?.act).toEqual({ t: "skill", k: "actRedraw" });
    });
});

describe("状態異常のマーク", () =>
{
    it("付いたときと、強くなったときだけ知らせる。番の終わりに減ったときは知らせない", () =>
    {
        const { b, rng } = fight([C("k36"), C("k160"), C("k37")]);
        let before = snap(b, 0); playCard(b, 0, 0, rng);
        expect(ailsGained(before, snap(b, 0))).toEqual([{ key: "0:poison", fresh: true }]);
        before = snap(b, 0); playCard(b, 0, 0, rng);
        expect(ailsGained(before, snap(b, 0))).toEqual([{ key: "0:poison", fresh: false }]);
        before = snap(b, 0); endRound(b); beginRound(b, rng, {});
        expect(ailsGained(before, snap(b, 0))).toEqual([]);
    });
    it("出血は、重なったダメージの合計と、いちばん長い残りの回数", () => { expect(ailsOf({ bleed: [{ dmg: 3, turns: 3 }, { dmg: 4, turns: 1 }] })).toEqual([{ k: "bleed", dmg: 7, left: 3, power: 13 }]); });
    it("何も付いていなければ、何も出さない", () => { expect([ailsText({}), ailsText({ poison: 0, weak: 0, stun: 0, vuln: 0, bleed: [] })]).toEqual(["", ""]); });
    it("4つまでは残りの回数も出し、5つとも付いたら、1行に入るように短くする", () =>
    {
        const four = { bleed: [{ dmg: 3, turns: 2 }], poison: 4, weak: 2, stun: 1 };
        expect(ailsText(four)).toBe("出血：毎番 －3（あと2回）　毒：毎番 －4（1ずつ減る）　弱体：攻撃が弱い（あと2回）　しびれ：動けない（あと1回）");
        expect(ailsText({ ...four, vuln: 3 })).toBe("出血：毎番 －3　毒：毎番 －4　弱体：攻撃が弱い　しびれ：動けない　隙：受けるダメージ＋3");
    });
});
