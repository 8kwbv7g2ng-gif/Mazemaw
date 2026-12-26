import { describe, expect, it } from "vitest";
import { ailsOf, ailsText } from "../../src/client/ails";
import { ailsGained, energyGain, mergeOf, playedOf, snap } from "../../src/client/battlediff";
import { Battle, PlayerBattle, beginRound, endRound, mergeInHand, newBattle, playCard, useBattleItem } from "../../src/core/battle";
import { Card, cardDef } from "../../src/core/cards";
import { Rng } from "../../src/core/rng";
import { useFixedNumbers } from "../core/fixed";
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
