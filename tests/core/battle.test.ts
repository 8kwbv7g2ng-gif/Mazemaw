import { describe, expect, it } from "vitest";
import floors from "../../data/floors.json";
import { Battle, CARD_DEFS, Card, PlayerBattle, Rng, alive, allDone, beginRound, bossHpPercent, defeated, endRound, endTurn, floorEnemy, intent, joinBattle, mergeInHand, newBattle, newBossBattle, newSoloBattle, partyDown, playCard, roundHalfUp, starterDeck } from "../../src/core";

const deck = starterDeck();
const decks = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, deck]));

/** n 人で、1階のボスと戦う用意をして、最初の番を始める */
function boss(n: number, seed = 1): { b: Battle; rng: Rng }
{
    const rng = new Rng(seed);
    const b = newBossBattle(0, n, Array.from({ length: n }, (_, i) => i));
    beginRound(b, rng, decks(n));
    return { b, rng };
}

describe("battle（1人）", () =>
{
    it("攻撃カードで敵の体力が減り、エネルギーが1減る", () =>
    {
        const rng = new Rng(1), b = newSoloBattle(0, 0);
        beginRound(b, rng, decks(1));
        const before = b.enemy.hp, s = b.st[0]!;
        const i = s.hand.findIndex(c => c.a > 0);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(playCard(b, 0, i)).toBe(true);
        expect(b.enemy.hp).toBe(before - 6);
        expect(s.energy).toBe(2);
    });
    it("エネルギーが無いとカードは出せない", () =>
    {
        const rng = new Rng(1), b = newSoloBattle(0, 0);
        beginRound(b, rng, decks(1));
        for (let k = 0; k < 3; k++) playCard(b, 0, 0);
        expect(playCard(b, 0, 0)).toBe(false);
    });
    it("守りが敵の攻撃を減らし、体力から引かれる", () =>
    {
        const rng = new Rng(1), b = newSoloBattle(0, 0);
        beginRound(b, rng, decks(1));
        b.st[0]!.block = 5; endTurn(b, 0);
        const d = intent(b).dmg; expect(d).toBe(floorEnemy(0, "solo").pat[0]![0]);
        const r = endRound(b);
        expect(r.damage).toEqual({ 0: d - 5 });
        expect(b.hp[0]).toBe(floors.player.hp - (d - 5));
    });
    it("手札の合成はエネルギー1を使い、2枚が1枚になる", () =>
    {
        const rng = new Rng(1), b = newSoloBattle(0, 0);
        beginRound(b, rng, decks(1));
        const s = b.st[0]!, n = s.hand.length;
        expect(mergeInHand(b, 0, 0, 1)).toBe(true);
        expect(s.hand.length).toBe(n - 1); expect(s.energy).toBe(2);
    });
    it("敵の体力が0になったら defeated。それ以降はカードを出せない", () =>
    {
        const rng = new Rng(1), b = newSoloBattle(0, 0);
        beginRound(b, rng, decks(1));
        b.enemy.hp = 1;
        expect(playCard(b, 0, b.st[0]!.hand.findIndex(c => c.a > 0))).toBe(true);
        expect(defeated(b)).toBe(true);
        expect(playCard(b, 0, 0)).toBe(false);
    });
    it("山札が尽きたら、捨て札を混ぜ直して引く", () =>
    {
        const rng = new Rng(2), b = newSoloBattle(0, 0);
        for (let t = 0; t < 4; t++) { beginRound(b, rng, decks(1)); endTurn(b, 0); endRound(b); }
        expect(b.st[0]!.hand.length + b.st[0]!.draw.length + b.st[0]!.disc.length).toBe(deck.length);
    });
    it("この番に出したカードは、その番のうちは引き直せない（引くカードを出し続けて、番が終わらなくなることが無い）", () =>
    {
        const rng = new Rng(3), b = newBattle("solo", { name: "的", max: 99999, pat: [[1, "one"]] }, [0]);
        joinBattle(b, 0, [{ a: 4, g: 0, n: 0, id: "k291" }, { a: 4, g: 0, n: 0, id: "k291" }], rng);       // 疾風の抜き：コスト0・1枚引く。前は、2枚だけの山で何度でも出せた
        beginRound(b, rng, {});
        let n = 0;
        while (n < 50 && playCard(b, 0, 0, rng)) n++;
        expect(n).toBe(2); expect(b.st[0]!.spent!.length).toBe(2);
        endTurn(b, 0); endRound(b); beginRound(b, rng, {});
        expect(b.st[0]!.hand.length).toBe(2); expect(b.st[0]!.spent).toBeUndefined();                      // 次の番には、また引ける
    });
});

describe("battle（複数人・ボス）", () =>
{
    it("ボスの体力は、人数ごとの表のとおりに増える（人数が多いほど多い。小数は四捨五入）", () =>
    {
        expect(bossHpPercent(1)).toBeLessThan(100); expect(bossHpPercent(2)).toBeGreaterThan(100);
        expect(bossHpPercent(3)).toBeGreaterThan(bossHpPercent(2)); expect(bossHpPercent(4)).toBeGreaterThan(bossHpPercent(3));
        for (const n of [1, 2, 3, 4]) expect(newBossBattle(0, n, [0]).enemy.max).toBe(roundHalfUp(floorEnemy(0, "boss").max * bossHpPercent(n) / 100));
    });
    it("それぞれが自分の手札・エネルギー・守りを持つ", () =>
    {
        const { b } = boss(3);
        expect(alive(b)).toEqual([0, 1, 2]);
        for (const p of [0, 1, 2]) expect(b.st[p]!.hand.length).toBe(floors.player.hand);
        playCard(b, 0, b.st[0]!.hand.findIndex(c => c.g > 0));
        expect(b.st[0]!.block).toBeGreaterThan(0); expect(b.st[1]!.block).toBe(0);
    });
    it("全員が番を終えると allDone", () =>
    {
        const { b } = boss(3);
        endTurn(b, 0); endTurn(b, 1);
        expect(allDone(b)).toBe(false);
        endTurn(b, 2);
        expect(allDone(b)).toBe(true);
    });
    it("「全員」の攻撃は全員に当たり、人ごとの守りで減る", () =>
    {
        const { b, rng } = boss(2);
        const d = floorEnemy(0, "boss").pat[2]![0] as number; expect(floorEnemy(0, "boss").pat[2]![1]).toBe("all");   // 1階ボスの3番目の行動は「全員に」
        b.turn = 3; b.st[0]!.block = 4; b.st[1]!.block = 0;
        const r = endRound(b);
        expect(r.damage).toEqual({ 0: d - 4, 1: d });
        void rng;
    });
    it("「1人」の攻撃は、番ごとに生きている人を順に狙う", () =>
    {
        const { b } = boss(3);
        expect(intent(b).victims).toEqual([0]);
        b.turn = 2; expect(intent(b).victims).toEqual([1]);
    });
    it("体力が0になった人は倒れ、狙われず、カードも出せない。全員が倒れたら負け", () =>
    {
        const { b } = boss(2);
        b.hp[0] = 5; b.turn = 1; // 1番目＝1人に14 → P1 が狙われる
        const r = endRound(b);
        expect(r.fallen).toEqual([0]); expect(alive(b)).toEqual([1]); expect(partyDown(b)).toBe(false);
        expect(playCard(b, 0, 0)).toBe(false);
        b.turn = 2; expect(intent(b).victims).toEqual([1]);
        b.hp[1] = 1; const r2 = endRound(b);
        expect(r2.lost).toBe(true); expect(partyDown(b)).toBe(true);
    });
    it("倒れた人がいても、残りが番を終えれば allDone", () =>
    {
        const { b } = boss(2);
        b.hp[0] = 1; endRound(b); // P1 が倒れる
        expect(alive(b)).toEqual([1]);
        endTurn(b, 1);
        expect(allDone(b)).toBe(true);
    });
});

describe("battle（途中参加）", () =>
{
    it("途中から入った人は、その番は何もせず、次の番の始まりに手札が配られる", () =>
    {
        const { b, rng } = boss(2);
        joinBattle(b, 2, deck, rng);
        expect(b.ps).toEqual([0, 1, 2]);
        expect(b.st[2]!.hand.length).toBe(0);
        expect(b.st[2]!.done).toBe(true);
        expect(playCard(b, 2, 0)).toBe(false);
        endTurn(b, 0); endTurn(b, 1);
        expect(allDone(b)).toBe(true);          // 途中参加の人が、番の終わりを止めない
        endRound(b);
        beginRound(b, rng, decks(3));
        expect(b.st[2]!.hand.length).toBe(floors.player.hand);
        expect(b.st[2]!.done).toBe(false);
    });
    it("途中参加の人の体力は、渡した値で始まる", () =>
    {
        const { b, rng } = boss(1);
        joinBattle(b, 1, deck, rng, 23);
        expect(b.hp[1]).toBe(23);
    });
    it("見つけた人が1人で戦い始めても、同じ敵の体力が続く", () =>
    {
        const { b, rng } = boss(1);
        const hp0 = b.enemy.hp;
        playCard(b, 0, b.st[0]!.hand.findIndex(c => c.a > 0));
        joinBattle(b, 1, deck, rng);
        expect(b.enemy.hp).toBe(hp0 - 6);
    });
});

describe("battle（保存・再現）", () =>
{
    it("JSON にして戻しても、続きの結果が同じになる", () =>
    {
        const { b, rng } = boss(2, 7);
        playCard(b, 0, 0);
        const copy: Battle = JSON.parse(JSON.stringify(b));
        const rng2 = new Rng(rng.state);
        for (const x of [b, copy]) { endTurn(x, 0); endTurn(x, 1); endRound(x); }
        beginRound(b, rng, decks(2)); beginRound(copy, rng2, decks(2));
        expect(copy).toEqual(b);
    });
    it("同じ種なら、同じ戦いになる", () =>
    {
        const a = boss(3, 11).b, c = boss(3, 11).b;
        expect(a).toEqual(c);
    });
});

describe("battle（手札の上限）", () =>
{
    const MAX = floors.player.handMax, A = (a: number): Card => ({ a, g: 0, n: 0 }), G = (g: number): Card => ({ a: 0, g, n: 0 });
    /** ほかの効果で手札が変わらない、引くカード（k = "draw" はどれでも、"drawAttack" は攻撃カードだけ） */
    const drawer = (k: "draw" | "drawAttack"): { card: Card; n: number } =>
    {
        const d = CARD_DEFS.find(x => (x[k] ?? 0) >= 2 && !x.once && !x.gamble && !x.mergeOnly && !x.guardToAttack && !(k === "draw" && x.drawAttack) && !x.hurt && !x.hpHits);
        if (!d) throw new Error("引くカードが無い");
        return { card: { a: d.a, g: d.g, n: 0, id: d.id }, n: d[k] as number };
    };
    /** 手札・山札・捨て札を決めて、ひとりの戦いを始める */
    function fight(hand: Card[], draw: Card[], disc: Card[] = []): { b: Battle; rng: Rng; s: PlayerBattle }
    {
        const rng = new Rng(7), b = newBattle("solo", { name: "的", max: 5000, pat: [[1, "one"]] }, [0]);
        beginRound(b, rng, decks(1));
        const s = b.st[0] as PlayerBattle;
        s.hand = hand; s.draw = draw; s.disc = disc; s.energy = 9;
        return { b, rng, s };
    }
    const fill = (n: number): Card[] => Array.from({ length: n }, (_, i) => A(i + 1));

    it("上限は10枚。いっぱいになったら、それ以上は引かず、残りは山札に残る", () =>
    {
        expect(MAX).toBe(10);                                                       // 2026-12-25 ユーザー決定
        const d = drawer("draw"), { b, rng, s } = fight([d.card, ...fill(MAX - 1)], fill(6));
        expect(playCard(b, 0, 0, rng)).toBe(true);
        expect(s.hand).toHaveLength(MAX);                                           // 出した1枚のすき間の分だけ引く
        expect(s.draw).toEqual(fill(5)); expect(s.disc).toEqual([]);
    });
    it("いっぱいになったら、捨て札を混ぜない（乱数も進まない）", () =>
    {
        const d = drawer("draw"), { b, rng, s } = fight([d.card, ...fill(MAX - 1)], [G(5)], fill(4)), was = rng.state;
        playCard(b, 0, 0, rng);
        expect(s.hand).toHaveLength(MAX); expect(s.draw).toEqual([]); expect(s.disc).toEqual(fill(4));
        expect(rng.state).toBe(was);
    });
    it("攻撃カードだけを引く効果も、同じ上限で止まる", () =>
    {
        const d = drawer("drawAttack"), { b, rng, s } = fight([d.card, ...fill(MAX - 1)], [A(7), G(5), A(8), A(9)]);
        playCard(b, 0, 0, rng);
        expect(s.hand).toHaveLength(MAX); expect(s.draw).toHaveLength(3);
    });
    it("番の始まりにたくさん引くときも、10枚まで", () =>
    {
        const { b, rng, s } = fight([], fill(30));
        endTurn(b, 0); endRound(b, rng);
        (s.pst as NonNullable<PlayerBattle["pst"]>).nextDraw = 20;
        beginRound(b, rng, decks(1));
        expect(b.st[0]!.hand).toHaveLength(MAX);
    });
    it("上限が無かったころの続きで、手札が12枚あっても壊れない（減らさず、10枚より少なくなるまで引かない）", () =>
    {
        const d = drawer("draw"), { b, rng, s } = fight([d.card, ...fill(MAX + 1)], fill(6));
        expect(playCard(b, 0, 0, rng)).toBe(true);
        expect(s.hand).toEqual(fill(MAX + 1)); expect(s.draw).toEqual(fill(6));
    });
});

describe("battle（階の敵データ）", () =>
{
    it("3つの階にそれぞれ、通常の敵とボスがいる", () =>
    {
        for (let f = 0; f < 3; f++) { expect(floorEnemy(f, "solo").max).toBeGreaterThan(0); expect(floorEnemy(f, "boss").max).toBeGreaterThan(floorEnemy(f, "solo").max); }
        expect(() => floorEnemy(9, "solo")).toThrow();
    });
    it("敵の行動の並びが、一周して戻る", () =>
    {
        const rng = new Rng(1), b = newBattle("solo", floorEnemy(0, "solo"), [0]);
        beginRound(b, rng, decks(1));
        const first = intent(b).dmg;
        b.turn = 1 + floorEnemy(0, "solo").pat.length;
        expect(intent(b).dmg).toBe(first);
    });
});
