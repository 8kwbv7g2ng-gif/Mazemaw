// 運まかせのカードの見直し（2026-12-27）で足した効果の確かめ。4人のビルドは、builds.test.ts で見る。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Battle, Card, Rng, addBonus, applyAction, atkBonus, beginRound, canPay, endRound, endTurn, foeHp, joinBattle, mergeCard, newRun, parseSave, playCard, serialize, startSoloBattle } from "../../src/core";
import { LUCK_CAP, LUCK_MAX, addLuck, cardNow, chanceNow, handAttack, luckOf, nextLuckOf, payLack } from "../../src/core/battle";
import { useFixedNumbers } from "./fixed";
import { Fight, HIT, Put, WALL, card, fight, lost } from "./one-fight";

/** 出る目を、順番に決めた乱数（成功率より小さい目なら、当たり）。使い切ったら、最後の目が続く */
class Rolls extends Rng
{
    private k = 0;
    constructor(private readonly v: readonly number[]) { super(1); }
    override next(): number { return ((this.v[Math.min(this.k++, this.v.length - 1)] as number) + 0.5) / 100; }
}
const WIN = 0, LOSE = 99;
/** 手札の i 枚めを、出る目を決めて出す */
const cast = (t: { b: Battle }, i: number, ...v: number[]): void => { if (!playCard(t.b, 0, i, new Rolls(v))) throw new Error("出せない：" + payLack(t.b, 0, t.b.st[0]!.hand[i] as Card)); };
/** 手札を入れかえる */
const hold = (t: Fight, ...l: Put[]): void => { t.s.hand = l.map(card); t.s.energy = 9; };
const LONG: Put[] = Array.from({ length: 12 }, () => HIT);
/** ふつうの運まかせ（50％で14）と、当たり・はずれの両方がある運まかせ */
const BET: Put = { id: "k13" };
const ids = (l: readonly Card[] | undefined): (string | undefined)[] => (l ?? []).map(c => c.id);
/** 画面に出る数（手札の i 枚め） */
const shown = (t: Fight, i = 0): ReturnType<typeof cardNow> => { const c = t.s.hand[i] as Card; return cardNow(t.b, 0, c, t.s.hand.filter(x => x !== c)); };
/** 持っているコインを決めた戦い */
const purse = (hand: Put[], coin: number, o: Parameters<typeof fight>[1] = {}): Fight => { const t = fight(hand, { energy: 9, ...o }); t.s.pst!.coin = coin; return t; };

describe("運まかせの見直し：続けて当てる・はずれを力に変える（ジャック）", () =>
{
    beforeAll(useFixedNumbers);

    it("大当たり：当たれば、捨て札に行かず、次の番の始まりに手札に戻る（いつもの枚数も引く）。はずれたら、ふつうに捨て札へ", () =>
    {
        const t = fight([{ id: "k248" }], { draw: LONG, energy: 9 }); cast(t, 0, WIN);
        expect(lost(t.b)).toBe(40); expect([t.s.hand.length, ids(t.s.held), t.s.spent]).toEqual([0, ["k248"], []]);
        t.next(); expect(t.s.hand.length).toBe(6); expect(ids(t.s.hand)[0]).toBe("k248"); expect(t.s.held).toBeUndefined(); expect(ids(t.s.disc)).toEqual([]);
        const u = fight([{ id: "k248" }], { draw: LONG, energy: 9 }); cast(u, 0, LOSE); expect(u.s.held).toBeUndefined(); u.next(); expect(ids(u.s.disc)).toEqual(["k248"]); expect(u.s.hand.length).toBe(5);
    });
    it("大当たり：2回分働いても、戻るのは1枚。手札がいっぱいなら、捨て札へ", () =>
    {
        const t = fight([{ id: "k248" }], { draw: LONG, energy: 9, pas: ["zanku-3A"] }); t.s.pst!.arm = ["actDouble"]; cast(t, 0, WIN); expect(ids(t.s.held)).toEqual(["k248"]);
        const u = fight([{ id: "k248" }], { draw: LONG, energy: 9 }); cast(u, 0, WIN); u.s.hand = Array.from({ length: 10 }, () => card(HIT)); u.s.pst!.keepHand = true;      // 手札を残したまま、次の番へ
        u.next(); expect(u.s.hand.length).toBe(10); expect(ids(u.s.disc)).toEqual(["k248"]);
    });
    it("乾坤一擲：この戦いではずれた運まかせ1枚につき、成功率＋10％。当たった分は数えない。何回か当てるカードは、全部はずれたときだけ1枚と数える", () =>
    {
        const t = fight([{ id: "k251" }, BET, BET, { id: "k244" }, { id: "k244" }], { energy: 9 }), pct = (): number => chanceNow(t.b, 0, t.s.hand[0] as Card);
        expect(pct()).toBe(30); cast(t, 1, LOSE); expect(pct()).toBe(40); cast(t, 1, WIN); expect(pct()).toBe(40);
        cast(t, 1, WIN, LOSE); expect(pct()).toBe(40); cast(t, 1, LOSE, LOSE); expect(pct()).toBe(50);
        t.next(); hold(t, { id: "k251" }); expect(pct()).toBe(50); cast(t, 0, 49); expect(lost(t.b)).toBe(14 + 7 + 60);
    });
    it("はずれるまで：当たる間は6回までくり返し、はずれたらそこで終わる。1回めではずれたら、はずれ", () =>
    {
        const go = (...v: number[]): [number, boolean | undefined] => { const t = fight([{ id: "k245" }], { energy: 9 }); cast(t, 0, ...v); return [lost(t.b), t.s.pst!.missed]; };
        expect(go(WIN, WIN, LOSE, WIN)).toEqual([20, false]); expect(go(WIN)).toEqual([60, false]); expect(go(LOSE, WIN)).toEqual([0, true]);
        const t = fight([{ id: "k245" }], { energy: 9, pas: ["tobi-3C"] }); cast(t, 0, LOSE, WIN, LOSE); expect(lost(t.b)).toBe(20);      // 悪運の逆転：1回めのはずれが当たりになり、そこから続く
    });
    it("勝ち癖：運まかせが当たるたび、戦いの間、攻撃＋2（1枚につき1回。はずれ・ふつうの攻撃では増えない）。2枚出すと重なる", () =>
    {
        const t = fight([{ id: "k377" }, BET, { id: "k244" }, BET, HIT, { id: "k377" }, BET], { energy: 20 }), up = (): number => atkBonus(t.b, 0);
        cast(t, 0, WIN); expect([t.s.block, up()]).toEqual([5, 0]); cast(t, 0, WIN); expect(up()).toBe(2); cast(t, 0, WIN, WIN); expect(up()).toBe(4); cast(t, 0, LOSE); expect(up()).toBe(4); cast(t, 0, WIN); expect(up()).toBe(4);
        cast(t, 0, WIN); cast(t, 0, WIN); expect(up()).toBe(8); t.next(); expect(up()).toBe(8);
    });
    it("イカサマ札：この番、はずれた運まかせを1回だけ振り直す。振り直して当たれば、はずれた数に入らない。次の番には残らない", () =>
    {
        const t = fight([{ id: "k378" }, BET, BET, BET], { draw: LONG, energy: 9 }); cast(t, 0, WIN); expect([t.s.hand.length, t.s.pst!.reroll]).toEqual([4, 1]);
        cast(t, 0, WIN); expect([t.s.pst!.reroll, t.s.pst!.redo]).toEqual([1, undefined]);                       // 当たったときは、使わない
        cast(t, 0, LOSE, WIN); expect([lost(t.b), t.s.pst!.reroll, t.s.pst!.redo, t.s.pst!.missN]).toEqual([28, undefined, true, undefined]);
        cast(t, 0, LOSE, WIN); expect([lost(t.b), t.s.pst!.redo, t.s.pst!.missN]).toEqual([28, undefined, 1]);
        const u = fight([{ id: "k378" }], { draw: LONG }); cast(u, 0, WIN); u.next(); hold(u, BET); cast(u, 0, LOSE, WIN); expect(lost(u.b)).toBe(0);
    });
    it("イカサマ札が2回ぶんあるとき（合成すると増える）：残りの回数だけ、同じカードでも続けて振り直す。当たったところで止まり、残りは次のカードに使える", () =>
    {
        const two = (l: Put[]): Fight => { const f = fight(l, { energy: 9 }); f.s.pst!.reroll = 2; return f; }, t = two([BET, BET]);
        cast(t, 0, LOSE, WIN); expect([lost(t.b), t.s.pst!.reroll]).toEqual([14, 1]); cast(t, 0, LOSE, LOSE, WIN); expect([lost(t.b), t.s.pst!.reroll, t.s.pst!.missN]).toEqual([14, undefined, 1]);
        const u = two([BET]); cast(u, 0, LOSE, LOSE, WIN); expect([lost(u.b), u.s.pst!.reroll, u.s.pst!.missN]).toEqual([14, undefined, undefined]);
    });
    it("二度目の正直：はずれたあとの、次の1回だけの上乗せは、幸運の鈴と合わせて、札に出す数（nextLuckOf）になる", () =>
    {
        const t = fight([BET, BET, BET], { energy: 9, pas: ["jack-2A"] }), once = (): number => nextLuckOf(t.b, 0); expect(once()).toBe(0); cast(t, 0, LOSE); const more = once(); expect(more).toBeGreaterThan(0); expect(chanceNow(t.b, 0, card(BET))).toBe(Math.min(LUCK_CAP, 50 + more));
        t.s.pst!.luckNext = 5; expect(once()).toBe(more + 5); cast(t, 0, WIN); expect(once()).toBe(0);
    });
    it("イカサマ札：振り直したことを、下の帯で知らせる", () =>
    {
        const t = fight([{ id: "k378" }, BET], { draw: LONG, energy: 9, pas: ["jack-3A"] }); t.play(); t.b.luck = { 0: -100 }; expect(t.play()).toBe("賭けの一撃：振り直した！ はずれ…");
    });
    it("七転び八起き：運まかせがはずれるたび、次の番、エネルギー1。2枚出すと2。悪運の逆転で当たりになったら、もらえない", () =>
    {
        const t = fight([{ id: "k387" }, BET, BET, BET], { energy: 9 }); cast(t, 0, WIN); cast(t, 0, LOSE); cast(t, 0, LOSE); cast(t, 0, WIN); const e = 3;
        t.next(); expect(t.s.energy).toBe(e + 2); t.next(); expect(t.s.energy).toBe(e);
        const u = fight([{ id: "k387" }, { id: "k387" }, BET, BET], { energy: 9, pas: ["tobi-3C"] }); cast(u, 0, WIN); cast(u, 0, WIN); cast(u, 0, LOSE); cast(u, 0, LOSE); u.next(); expect(u.s.energy).toBe(e + 2);
    });
    it("倍プッシュ：直前の運まかせが当たっていれば、カードのダメージが2倍（強化の＋は1回分）。画面の数も同じ。はずれのあと・まだ1枚も出していないときは、ふつう", () =>
    {
        const t = purse([BET, { id: "k383" }, BET, { id: "k383" }], 20); addBonus(t.b, 0, 3); expect(handAttack(t.b, 0, 1)).toBe(20);
        cast(t, 0, WIN); expect(handAttack(t.b, 0, 0)).toBe(40); cast(t, 0, WIN); expect(lost(t.b)).toBe(17 + 43);
        cast(t, 0, LOSE); expect(handAttack(t.b, 0, 0)).toBe(20); cast(t, 0, WIN); expect(lost(t.b)).toBe(60 + 23); expect(t.b.coinGain![0]).toBe(-8);
    });
    it("堅い一手：直前の運まかせがはずれていれば、カードの守りが2倍。画面の数も同じ", () =>
    {
        const t = fight([BET, { id: "k389" }, BET, { id: "k389" }], { energy: 9 }), g = (i: number): number => shown(t, i).g;
        expect(g(1)).toBe(7); cast(t, 0, WIN); expect(g(0)).toBe(7); cast(t, 0, WIN); expect(t.s.block).toBe(7); cast(t, 0, LOSE); expect(g(0)).toBe(14); cast(t, 0, WIN); expect(t.s.block).toBe(21);
    });
    it("育つさいころ：合成するたび、成功率＋15％（ダメージも増える）", () =>
    {
        const t = fight([]), a = card({ id: "k388" }), b = mergeCard(a, a), c = mergeCard(b, a); expect([a, b, c].map(x => chanceNow(t.b, 0, x))).toEqual([55, 70, 85]); expect(b.a).toBeGreaterThan(a.a);
    });
    it("天運の一閃：はずれたら、次の番の始まりに手札に戻る。当たったら戻らない", () =>
    {
        const t = fight([{ id: "k283" }], { draw: LONG, energy: 9 }); cast(t, 0, LOSE); expect(ids(t.s.held)).toEqual(["k283"]); t.next(); expect(ids(t.s.hand)).toContain("k283"); t.s.energy = 9; cast(t, 0, WIN); expect([lost(t.b), t.s.held]).toEqual([80, undefined]);
    });
    it("ツキの引き：引いた中に運まかせがあれば、もう1枚引く。手札にもとからある運まかせは、数えない", () =>
    {
        const n = (draw: Put[], hand: Put[] = []): number => { const t = fight([{ id: "k323" }, ...hand], { draw }); cast(t, 0, WIN); return t.s.hand.length - hand.length; };
        expect(n([HIT, HIT, HIT, HIT])).toBe(2); expect(n([HIT, HIT, BET, HIT])).toBe(3); expect(n([HIT, HIT, HIT, HIT], [BET])).toBe(2); expect(n([HIT, BET, HIT, HIT])).toBe(2);
    });
});

describe("運まかせの見直し：成功率の上乗せをためて使う（トビ）", () =>
{
    beforeAll(useFixedNumbers);

    it("成功率は、もとの％＋上乗せ。上限は95（勝負師の目なら100）。上乗せは100まで。画面に出す％と、実際に振る％が同じ", () =>
    {
        const t = fight([BET, BET, BET, BET], { energy: 9 }); expect([LUCK_CAP, LUCK_MAX]).toEqual([95, 100]); expect(shown(t).pct).toBe(50); expect(cardNow(t.b, 0, card(HIT), []).pct).toBeUndefined();
        addLuck(t.b, 0, 20); expect(shown(t).pct).toBe(70); cast(t, 0, 69); expect(lost(t.b)).toBe(14); cast(t, 0, 70); expect(lost(t.b)).toBe(14);
        addLuck(t.b, 0, 500); expect(luckOf(t.b, 0)).toBe(100); expect(shown(t).pct).toBe(95);
        const u = fight([BET], { pas: ["jack-3A"] }); addLuck(u.b, 0, 100); expect(chanceNow(u.b, 0, u.s.hand[0] as Card)).toBe(100);
        const v = fight([BET], { pas: ["jack-3C"] }); v.s.pst!.arm = ["actHit"]; expect(shown(v).pct).toBe(100);
    });
    it("四つ葉の祈り：上乗せを足してから、2倍にする。100で止まる。成功率を上げるカードに数える（幸運の鈴のパッシブの分も、2倍になる前に足す）", () =>
    {
        const t = fight([{ id: "k256" }, { id: "k256" }], { energy: 9 }); addLuck(t.b, 0, 15); cast(t, 0, WIN); expect(luckOf(t.b, 0)).toBe(50); cast(t, 0, WIN); expect(luckOf(t.b, 0)).toBe(100);
        const u = fight([{ id: "k256" }], { pas: ["tobi-2A"] }); cast(u, 0, WIN); expect(luckOf(u.b, 0)).toBe(30);      // (10 + 5) × 2
        const v = fight([{ id: "k256" }], { pas: ["tobi-2C"] }); cast(v, 0, WIN); expect(v.s.block).toBe(4);
    });
    it("幸運の鈴：次に出す運まかせだけ、成功率＋35％。運まかせでないカードでは減らず、番をまたいで残り、当たってもはずれても1回で使い切る", () =>
    {
        const t = fight([{ id: "k258" }, HIT, BET, BET], { draw: LONG, energy: 9 }); cast(t, 0, WIN); expect([t.s.block, luckOf(t.b, 0)]).toEqual([5, 0]); cast(t, 0, WIN);
        expect(chanceNow(t.b, 0, t.s.hand[0] as Card)).toBe(85); t.next(); hold(t, BET, BET); expect(chanceNow(t.b, 0, t.s.hand[0] as Card)).toBe(85); cast(t, 0, 84); expect(lost(t.b)).toBe(5 + 14); expect(chanceNow(t.b, 0, t.s.hand[0] as Card)).toBe(50);
        const u = fight([{ id: "k258" }, BET, BET], { energy: 9, pas: ["tobi-2A"] }); cast(u, 0, WIN); expect([luckOf(u.b, 0), chanceNow(u.b, 0, u.s.hand[0] as Card)]).toEqual([0, 90]); cast(u, 0, LOSE); expect(chanceNow(u.b, 0, u.s.hand[0] as Card)).toBe(50);      // 50＋35＋5
        const w = fight([{ id: "k258" }, BET, BET], { energy: 9, pas: ["jack-3C"] }); cast(w, 0, WIN); w.s.pst!.arm = ["actHit"]; cast(w, 0, LOSE); expect([lost(w.b), chanceNow(w.b, 0, w.s.hand[0] as Card)]).toEqual([14, 85]);      // 必ず成功したときは、使わずに残る
    });
    it("福引き：はずれたら、成功率＋20％。当たったら増えない。はずれたときだけ、成功率を上げるカードに数える", () =>
    {
        const t = fight([{ id: "k255" }, { id: "k255" }], { energy: 9, pas: ["tobi-2C"] }); cast(t, 0, WIN); expect([lost(t.b), luckOf(t.b, 0), t.s.block]).toEqual([20, 0, 0]); cast(t, 0, LOSE); expect([lost(t.b), luckOf(t.b, 0), t.s.block]).toEqual([20, 20, 4]);
    });
    it("笑いの大トリ・玉乗り：上乗せの数だけ、ダメージと守りが増える。必ず当たる。画面の数と、実際が同じ", () =>
    {
        const t = fight([{ id: "k379" }, { id: "k380" }], { energy: 9 }); addLuck(t.b, 0, 47); expect(handAttack(t.b, 0, 0)).toBe(57); expect(shown(t, 1).g).toBe(4 + 8);
        cast(t, 0, LOSE); cast(t, 0, LOSE); expect([lost(t.b), t.s.block]).toEqual([57, 12]); expect(luckOf(t.b, 0)).toBe(47);
    });
    it("道化の種明かし：上乗せが30％以上なら、さらに2枚引く", () =>
    {
        const n = (luck: number): number => { const t = fight([{ id: "k325" }], { draw: LONG }); addLuck(t.b, 0, luck); cast(t, 0, WIN); return t.s.hand.length; }; expect([n(0), n(29), n(30)]).toEqual([1, 1, 3]);
    });
    it("笑いの渦：上乗せを20％使って、エネルギー2。足りなければ、出せない（理由を言う）", () =>
    {
        const t = fight([{ id: "k326" }, { id: "k326" }], { energy: 0 }); expect(t.fails()).toContain("成功率の上乗せが20％ないと、出せない"); addLuck(t.b, 0, 35);
        cast(t, 0, WIN); expect([t.s.energy, luckOf(t.b, 0)]).toEqual([2, 15]); expect(canPay(t.b, 0, t.s.hand[0] as Card)).toBe(false);
    });
    it("投げ銭：上乗せ10％につき、コイン＋2（10まで）", () =>
    {
        const n = (luck: number): number => { const t = fight([{ id: "k384" }]); addLuck(t.b, 0, luck); cast(t, 0, WIN); expect(t.s.block).toBe(6); return t.b.coinGain?.[0] ?? 0; }; expect([n(0), n(9), n(35), n(100)]).toEqual([0, 0, 6, 10]);
    });
});

describe("運まかせの見直し：コインを増やし、その場で使う（ロッタ）", () =>
{
    beforeAll(useFixedNumbers);

    it("増えたコインは、その場で財布に入る（勝つ前でも。負けても残る）。はずれたら、当たったときのコインは入らない", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), m = r.members[0]!, s = b.st[0]!; b.enemy.hp = b.enemy.max = 300; m.coin = 4; m.passives = s.pas = ["jack-3A"];
        const play = (id: string, luck: number): string => { b.luck = { 0: luck }; s.hand = [card({ id })]; s.energy = 9; const x = applyAction(r, 0, { t: "card", i: 0 }); if (!x.ok) throw new Error(x.reason); return x.note.msg; };
        expect(play("k264", 0)).toContain("コイン ＋2"); expect([m.coin, s.pst!.coin, b.coinGain]).toEqual([6, 6, undefined]);
        play("k271", 100); expect(m.coin).toBe(18); play("k271", -100); expect(m.coin).toBe(18);
        expect(play("k327", 0)).toContain("コイン －5"); expect(m.coin).toBe(13);
    });
    it("毎番のコイン（貯めて増やす）も、番の始まりに財布に入る", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), m = r.members[0]!, s = b.st[0]!; b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; s.hand = [card({ id: "k272" })]; s.energy = 9;
        applyAction(r, 0, { t: "card", i: 0 }); expect(m.coin).toBe(0); applyAction(r, 0, { t: "end" }); expect([m.coin, s.pst!.coin]).toEqual([2, 2]);
    });
    it("戦いの途中で仲間からもらったコインも、持っているコインに数える", () =>
    {
        const r = newRun(3, 2), b = startSoloBattle(r, 0), m = r.members[0]!; m.coin += 30; b.st[0]!.hand = [card(WALL)]; applyAction(r, 0, { t: "card", i: 0 }); expect(b.st[0]!.pst!.coin).toBe(m.coin);
    });
    it("大儲け：コイン＋8のあと、この戦いで増やしたコインと同じだけ、もう一度（30まで）。払った分は、引かない", () =>
    {
        const gain = (before: number): number => { const t = fight([{ id: "k267" }]); t.s.pst!.coinUp = before; cast(t, 0, WIN); return t.b.coinGain![0]!; }; expect([gain(0), gain(10), gain(50)]).toEqual([16, 26, 38]);
        const t = purse([{ id: "k264" }, { id: "k327" }, { id: "k267" }], 10); cast(t, 0, WIN); cast(t, 0, WIN); expect(t.b.coinGain![0]).toBe(2 - 5); cast(t, 0, WIN); expect(t.b.coinGain![0]).toBe(-3 + 8 + 10);
    });
    it("コインを払うカード：足りなければ出せない（理由を言う）。ちょうどなら出せる", () =>
    {
        for (const [id, n] of [["k381", 5], ["k328", 3], ["k327", 5], ["k386", 6], ["k383", 4]] as const)
        {
            const t = purse([{ id }], n - 1); expect(t.fails(), id).toContain("コインが" + n + "ないと、出せない"); t.s.pst!.coin = n; expect(canPay(t.b, 0, t.s.hand[0] as Card), id).toBe(true); cast(t, 0, WIN); expect(t.b.coinGain![0], id).toBe(-n);
        }
    });
    it("金のつぶて：ダメージ20。金の匂い：2枚引く。小銭の勘定：エネルギー2。用心棒：守り18。血の証文：体力－3・コイン＋10・1枚", () =>
    {
        const t = purse([{ id: "k381" }, { id: "k328" }, { id: "k327" }, { id: "k386" }, { id: "k385" }], 30, { draw: LONG }); const e = t.s.energy;
        cast(t, 0, WIN); expect(lost(t.b)).toBe(20); cast(t, 0, WIN); expect(t.s.hand.length).toBe(3 + 2); cast(t, 0, WIN); expect(t.s.energy).toBe(e - 1 + 2); cast(t, 0, WIN); expect(t.s.block).toBe(18);
        cast(t, 0, WIN); expect([t.b.hp[0], t.s.hand.length, t.b.coinGain![0]]).toEqual([37, 2 + 1, -5 - 3 - 5 - 6 + 10]);
    });
    it("コインを払うのは、効果のあと。持っているコインで強くなる攻撃（大儲け）が、手札に出ていた数より弱くならない。戦いの中で増えたコインも、すぐ効く", () =>
    {
        const t = purse([{ id: "k381" }, HIT, { id: "k385" }, HIT], 30, { pas: ["lotta-3A"] }); expect(atkBonus(t.b, 0)).toBe(3); cast(t, 0, WIN); expect(lost(t.b)).toBe(23); expect(atkBonus(t.b, 0)).toBe(2);
        cast(t, 0, WIN); expect(lost(t.b)).toBe(23 + 7); cast(t, 0, WIN); expect(atkBonus(t.b, 0)).toBe(3);
    });
    it("金貨の嵐：この戦いで増やしたコインの数を、ダメージに足す（40まで）。敵みんなに当たる。使ったコインは引かない。画面の数も同じ", () =>
    {
        const t = purse([{ id: "k385" }, { id: "k327" }, { id: "k265" }], 5, { mobs: 1 }); cast(t, 0, WIN); cast(t, 0, WIN); expect(handAttack(t.b, 0, 0)).toBe(20); cast(t, 0, WIN); expect([lost(t.b), lost(t.b, 1)]).toEqual([20, 20]);
        const u = fight([{ id: "k265" }]); u.s.pst!.coinUp = 99; expect(handAttack(u.b, 0, 0)).toBe(50);
    });
    it("賭場の女王：この挑戦中の勝率＋20％と、次のギャンブルマスの報酬2倍を、勝ったときにもらう", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), m = r.members[0]!, s = b.st[0]!; b.enemy.hp = b.enemy.max = 5; delete b.mobs; s.hand = [card({ id: "k288" }), card(HIT)]; s.energy = 9;
        applyAction(r, 0, { t: "card", i: 0 }); applyAction(r, 0, { t: "card", i: 0 }); expect([m.gl, m.gx]).toEqual([20, true]);
    });
});

describe("運まかせの見直し：体力を賭ける（ノエル）", () =>
{
    beforeAll(useFixedNumbers);

    it("死中に活：いつでも出せて45％。体力が半分以下なら、＋45％", () =>
    {
        const pct = (hp: number): number => { const t = fight([{ id: "k281" }], { hp }); return chanceNow(t.b, 0, t.s.hand[0] as Card); }; expect([pct(40), pct(21), pct(20)]).toEqual([45, 45, 90]);
    });
    it("やけどの間は、カードを出すと先に体力が減る。手札の数と成功率も、減ったあとの体力で出る（数えるだけで、体力は減らない）", () =>
    {
        const t = fight([{ id: "k281" }, { id: "k278" }], { hp: 22 }), now = (i: number): ReturnType<typeof cardNow> => cardNow(t.b, 0, t.s.hand[i] as Card, t.s.hand); expect([now(0).pct, now(1).a]).toEqual([45, 8 + 36]);
        t.s.ail = { burn: 3 }; expect([now(0).pct, now(1).a, handAttack(t.b, 0, 1), t.b.hp[0]]).toEqual([90, 8 + 42, 8 + 42, 22]); cast(t, 1, WIN); expect([lost(t.b), t.b.hp[0]]).toEqual([8 + 42, 19]);
    });
    it("背水の陣：失った体力1につき、ダメージ＋2。手札の数にも出る", () => { const t = fight([{ id: "k278" }], { hp: 25 }); expect(handAttack(t.b, 0, 0)).toBe(8 + 30); cast(t, 0, WIN); expect(lost(t.b)).toBe(8 + 30); });
    it("仲間の命を賭ける：当たっても、はずれても、いちばん元気な仲間の体力が4減る。1人なら自分", () =>
    {
        const duo = (v: number): (number | undefined)[] =>
        {
            const r = newRun(3, 2), b = startSoloBattle(r, 0); b.enemy.hp = b.enemy.max = 300; delete b.mobs; b.ps = [0, 1]; joinBattle(b, 1, [], new Rng(1), 30); b.hp[0] = 20; b.hp[1] = 30; b.st[0]!.hand = [card({ id: "k275" })]; b.st[0]!.energy = 9;
            cast({ b }, 0, v); return [b.hp[0], b.hp[1], 300 - foeHp(b, 0).hp];
        };
        expect(duo(WIN)).toEqual([20, 26, 20]); expect(duo(LOSE)).toEqual([20, 26, 0]);
        const t = fight([{ id: "k275" }, { id: "k275" }], { hp: 20, energy: 9 }); cast(t, 0, WIN); expect(t.b.hp[0]).toBe(16); cast(t, 0, LOSE); expect(t.b.hp[0]).toBe(12);
    });
    it("運命の逆転：体力が1になる。当たれば、そこから8回復する。はずれたら回復しない", () =>
    {
        for (const [v, hp, dmg] of [[WIN, 9, 90], [LOSE, 1, 0]] as const) { const t = fight([{ id: "k280" }], { hp: 20, energy: 9 }); cast(t, 0, v); expect([t.b.hp[0], lost(t.b)]).toEqual([hp, dmg]); }
    });
    it("静かな思案・運命の読み：当たりとはずれで、引く枚数・エネルギーが変わる。どちらだったかと、何が起きたかを、下の帯で言う", () =>
    {
        const t = fight([{ id: "k329" }, { id: "k329" }, { id: "k330" }, { id: "k330" }], { draw: LONG, energy: 9, pas: ["jack-3A"] }), n = (): number => t.s.hand.length;
        t.b.luck = { 0: 100 }; expect(t.play()).toBe("静かな思案：当たり！ カードを4枚引いた。"); expect(n()).toBe(3 + 4); t.b.luck = { 0: -100 }; expect(t.play()).toBe("静かな思案：はずれ… カードを1枚引いた。"); expect(n()).toBe(6 + 1); expect(t.b.hp[0]).toBe(36);
        t.s.energy = 0; t.b.luck = { 0: 100 }; expect(t.play()).toContain("エネルギー3を得た。"); expect(t.s.energy).toBe(3); t.b.luck = { 0: -100 }; t.play(); expect(t.s.energy).toBe(4); expect(t.b.hp[0]).toBe(30);
    });
    it("父の形見の札：体力を減らすカードを出すたび、守り6（出した札そのものでは、まだ）。賭けでないカードでも。敵の攻撃では増えない", () =>
    {
        const t = fight([{ id: "k382" }, { id: "k274" }, { id: "k385" }, HIT], { draw: LONG, energy: 9 }), g = (): number => t.s.block; cast(t, 0, WIN); expect(g()).toBe(5); cast(t, 0, LOSE); expect(g()).toBe(11); cast(t, 0, WIN); expect(g()).toBe(17); cast(t, 0, WIN); expect(g()).toBe(17);
    });
    it("破れかぶれ：手札を全部捨てて、1枚につき1回ずつ振る。捨てる手札が無ければ、出せない", () =>
    {
        const t = fight([{ id: "k282" }, HIT, WALL, HIT]); cast(t, 0, WIN, LOSE, WIN); expect([lost(t.b), t.s.hand.length, t.s.disc.length, t.b.hp[0]]).toEqual([20, 0, 3, 38]);
        expect(fight([{ id: "k282" }]).fails()).toContain("捨てる手札がないと、出せない");
    });
});

describe("運まかせの見直し：知らせとセーブ", () =>
{
    beforeAll(useFixedNumbers);

    it("はずれたら「はずれ…」と言う。守りが付くカード（手品）なら、守りも言い、敵をなぐる動きはしない", () =>
    {
        const said = (id: string): [string, string, string | undefined] =>
        {
            const r = newRun(3, 1), b = startSoloBattle(r, 0); b.enemy.hp = b.enemy.max = 300; b.luck = { 0: -100 }; b.st[0]!.hand = [card({ id })]; b.st[0]!.energy = 9;
            const x = applyAction(r, 0, { t: "card", i: 0 }); if (!x.ok) throw new Error(x.reason); return [x.note.msg, x.note.fx!.text, x.note.fx!.side];
        };
        expect(said("k259")).toEqual(["手品：はずれ… 守り ＋6", "守り ＋6", "me"]); expect(said("k13")).toEqual(["賭けの一撃：はずれ…", "はずれ…", "enemy"]); expect(said("k255")[0]).toBe("福引き：はずれ… 成功率＋20％。");
    });
    it("戻るカード・振り直し・増やしたコインなどは、セーブしても残る", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), s = b.st[0]!; s.hand = [card({ id: "k248" })]; s.energy = 9; b.enemy.hp = b.enemy.max = 300; cast({ b }, 0, WIN); Object.assign(s.pst!, { coinUp: 7, missN: 2, luckNext: 35, reroll: 1 });
        const back = parseSave(serialize(r)); if (!back.ok) throw new Error(back.reason); const q = back.run.solo[0]!.st[0]!; expect(ids(q.held)).toEqual(["k248"]); expect(q.pst).toMatchObject({ coinUp: 7, missN: 2, luckNext: 35, reroll: 1 });
        endTurn(back.run.solo[0]!, 0); endRound(back.run.solo[0]!, new Rng(1)); beginRound(back.run.solo[0]!, new Rng(1), {}); expect(ids(q.hand)).toContain("k248");
    });
});
