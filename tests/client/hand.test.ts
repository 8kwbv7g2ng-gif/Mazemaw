import { describe, expect, it } from "vitest";
import { BACK, DRAWN, HELD, MADE, handMoves, heldOf, keptOf, snap } from "../../src/client/battlediff";
import { aimsOne, fan } from "../../src/client/handfan";
import { HAND, HUD, SIZE } from "../../src/client/skin";
import { Battle, PlayerBattle, beginRound, endRound, mergeInHand, newBattle, playCard } from "../../src/core/battle";
import { CARD_DEFS, Card, cardDef } from "../../src/core/cards";
import { Rng } from "../../src/core/rng";
import { useFixedNumbers } from "../core/fixed";
import floors from "../../data/floors.json";

useFixedNumbers();

const A = (a: number): Card => ({ a, g: 0, n: 0 }), G = (g: number): Card => ({ a: 0, g, n: 0 });
/** 効果つきのカード（data/cards.json の id） */
const C = (id: string): Card => { const d = cardDef(id); if (!d) throw new Error("そんなカードは無い：" + id); return { a: d.a, g: d.g, n: 0, id }; };

/** 手札と山札を決めて、ひとりの戦いを始める（山札は、最後の1枚から引く） */
function fight(hand: Card[], draw: Card[] = [A(1), A(2), A(3)]): { b: Battle; rng: Rng; me: PlayerBattle }
{
    const rng = new Rng(7), b = newBattle("solo", { name: "的", max: 500, pat: [[1, "one"]] }, [0]);
    beginRound(b, rng, { 0: Array.from({ length: 12 }, () => A(1)) });
    const me = b.st[0] as PlayerBattle;
    me.hand = hand.map(c => ({ ...c })); me.draw = draw.map(c => ({ ...c })); me.energy = 9;
    return { b, rng, me };
}
/** ほかの効果で手札が変わらない、「引く」カード */
const drawer = CARD_DEFS.find(d => (d.draw ?? 0) > 0 && !d.once && !d.gamble && !d.mergeOnly && !d.drawAttack && !d.guardToAttack) as { id: string; draw: number };

describe("手札がどう動いたかを見つける", () =>
{
    it("戦いの始まりは、全部引いたカード。途中から観戦したときは、動いていないことにする", () =>
    {
        const { b, rng } = fight([A(6), G(5)]);
        expect(handMoves(null, snap(b, 0), 0)).toEqual({ from: [DRAWN, DRAWN], gone: [], played: -1 });
        playCard(b, 0, 0, rng);
        expect(handMoves(null, snap(b, 0), 0).from).not.toContain(DRAWN);
    });
    it("同じカードが並んでいても、残りの枚数と、出した1枚が合う", () =>
    {
        const { b, rng } = fight([A(6), A(6), G(5), A(6)]), before = snap(b, 0);
        playCard(b, 0, 1, rng);
        const m = handMoves(before, snap(b, 0), 0);
        expect(m.from).toHaveLength(3);
        expect(m.from).not.toContain(DRAWN);
        expect(m.gone).toEqual([m.played]);
    });
    it("出したカードで引いた分は、手札の最後の、その枚数だけ", () =>
    {
        const { b, rng, me } = fight([G(5), C(drawer.id), A(6)], Array.from({ length: 5 }, () => A(6))), before = snap(b, 0);
        playCard(b, 0, 1, rng);
        const m = handMoves(before, snap(b, 0), 0);
        expect(me.hand).toHaveLength(2 + drawer.draw);
        expect(m.from).toEqual([0, 2, ...Array.from({ length: drawer.draw }, () => DRAWN)]);
        expect(m.played).toBe(1);
    });
    it("弔いの静けさ：捨て札から戻したカードは、引いたカードと分ける（捨て札の束から飛んでくるように）。いっしょに引いたカードは、山札から", () =>
    {
        const { b, rng, me } = fight([G(5), C("k317")]); me.disc = [A(7), A(8), A(9)];
        const before = snap(b, 0); playCard(b, 0, 1, rng);
        expect(me.hand.map(c => c.a)).toEqual([0, 9, 8]); expect(handMoves(before, snap(b, 0), 0)).toMatchObject({ from: [0, BACK, BACK], gone: [1], played: 1 });
        const now = snap(b, 0); me.hand.push(A(1)); me.hand.push(A(8)); const more = snap(b, 0); expect(handMoves(now, more, 0).from).toEqual([0, 1, 2, DRAWN, DRAWN]);      // カードを出さずに増えた分は、捨て札にあった物と同じ数でも、引いたカード
        const one = fight([C("k317")]); one.me.disc = [A(7)]; const was = snap(one.b, 0); playCard(one.b, 0, 0, one.rng); expect(handMoves(was, snap(one.b, 0), 0).from).toEqual([BACK]);
    });
    it("合成は、できた1枚だけが新しい（引いたとは数えない）", () =>
    {
        const { b } = fight([A(6), G(5), A(6)]), before = snap(b, 0);
        mergeInHand(b, 0, 0, 2);
        expect(handMoves(before, snap(b, 0), 0)).toMatchObject({ from: [1, MADE], gone: [0, 2], played: -1 });
    });
    it("番が変わると、前の手札は全部無くなり、今の手札は全部引いたカード", () =>
    {
        const { b, rng } = fight([A(6), G(5)], Array.from({ length: 9 }, () => A(6))), before = snap(b, 0);
        endRound(b); beginRound(b, rng, {});
        const m = handMoves(before, snap(b, 0), 0);
        expect(m.gone).toEqual([0, 1]);
        expect(m.from.length).toBeGreaterThan(0);
        expect(m.from.every(k => k === DRAWN)).toBe(true);
    });
    it("残した手札を捨てない番（軽い足取り）のあとは、残ったカードは動かず、そのあとのカードだけを引いたことにする。次の番は、いつもどおり", () =>
    {
        const { b, rng } = fight([C("k305"), A(6), G(5)], Array.from({ length: 20 }, (_, i) => A(i + 1))); playCard(b, 0, 0, rng);
        const before = snap(b, 0), kept = before.people[0]!.hand.length; expect(before.people[0]?.stay).toBe(true);
        endRound(b); beginRound(b, rng, {});
        const now = snap(b, 0), m = handMoves(before, now, 0);
        expect(m.from.slice(0, kept)).toEqual(before.people[0]!.hand.map((_, i) => i)); expect(m.from.slice(kept).length).toBe(5); expect(m.from.slice(kept).every(k => k === DRAWN)).toBe(true); expect(m.gone).toEqual([]);
        expect(now.people[0]?.stay).toBe(false); endRound(b); beginRound(b, rng, {});
        expect(handMoves(now, snap(b, 0), 0).from.every(k => k === DRAWN)).toBe(true);
    });
    it("手札を全部引き直すパッシブを使ったら、前と同じカードを引いても、全部引いたことにする", () =>
    {
        const { b } = fight([A(6), G(5)]), before = snap(b, 0), now = snap(b, 0), me = now.people[0];
        if (me) me.redrew = true;
        expect(handMoves(before, now, 0)).toEqual({ from: [DRAWN, DRAWN], gone: [0, 1], played: -1 });
    });
    it("手札を引き直すカード（暴走の昂ぶり）を出したら、前と同じカードを引いても、残りは全部捨てて、全部引いたことにする", () =>
    {
        const { b, rng } = fight([G(5), C("k298"), A(6)], [A(6), G(5)]), before = snap(b, 0);
        playCard(b, 0, 1, rng);
        expect(handMoves(before, snap(b, 0), 0)).toEqual({ from: [DRAWN, DRAWN], gone: [0, 1, 2], played: 1 });
    });
    it("出したカードは捨て札へ飛び、「1戦1回」のカードはその場で消える。狂乱も、勝手に出たカードにつられて捨て札へ飛ばない", () =>
    {
        const kept = (c: Card, deck: Card[] = []): boolean => { const { b, rng } = fight([c, G(5)], deck), before = snap(b, 0); playCard(b, 0, 0, rng); return keptOf(before, snap(b, 0), 0); };
        expect([kept(A(6)), kept(C("k336")), kept(C("k16"), [A(6), A(6)]), kept(C("k16"))]).toEqual([true, false, false, false]);
    });
    it("当たった「大当たり」は、捨て札へも行かず、消えもしない（足もとへ行く）。次の番に、引いたカードと見分けて、足もとから戻る。残した手札があるときは、その右に戻る。はずれたら、ふつうに捨て札へ", () =>
    {
        class Always extends Rng { constructor(private readonly v: number) { super(1); } override next(): number { return this.v; } }
        const deck = Array.from({ length: 20 }, (_, i) => A(i + 1)), go = (hand: Card[], v: number): [boolean, boolean] => { const { b } = fight(hand, deck), x = snap(b, 0); playCard(b, 0, 0, new Always(v)); const y = snap(b, 0); return [keptOf(x, y, 0), heldOf(x, y, 0)]; };
        expect(go([C("k248"), G(5)], 0)).toEqual([false, true]); expect(go([C("k248"), G(5)], 0.99)).toEqual([true, false]); expect(go([C("k336"), G(5)], 0)).toEqual([false, false]);
        const { b, rng } = fight([C("k248"), G(5), A(6)], deck), first = snap(b, 0); playCard(b, 0, 0, new Always(0)); const before = snap(b, 0);
        expect(handMoves(first, before, 0)).toEqual({ from: [1, 2], gone: [0], played: 0 });
        endRound(b); beginRound(b, rng, {}); expect(handMoves(before, snap(b, 0), 0)).toEqual({ from: [HELD, DRAWN, DRAWN, DRAWN, DRAWN, DRAWN], gone: [0, 1], played: -1 });
        const t = fight([C("k305"), C("k248"), A(6)], deck); playCard(t.b, 0, 0, rng); playCard(t.b, 0, 0, new Always(0)); const y = snap(t.b, 0), n = y.people[0]!.hand.length; endRound(t.b); beginRound(t.b, rng, {});
        expect(handMoves(y, snap(t.b, 0), 0).from.slice(0, n + 2)).toEqual([...y.people[0]!.hand.map((_, i) => i), HELD, DRAWN]);
    });
    it("狂乱：山札から勝手に出たカードを、手札から出したカードと間違えない（同じカードが手札にあっても）", () =>
    {
        const { b, rng } = fight([A(6), C("k16"), G(5)], [A(6), A(6)]), before = snap(b, 0);
        playCard(b, 0, 1, rng);
        const now = snap(b, 0);
        expect(now.people[0]?.auto).toEqual([A(6), A(6)]);
        expect(handMoves(before, now, 0)).toEqual({ from: [0, 2], gone: [1], played: 1 });
        playCard(b, 0, 0, rng);
        expect(snap(b, 0).people[0]?.auto).toEqual([]);              // 次のカードを出したら、もう見せない
        const re = fight([C("k16"), G(5)], [A(1), C("k298")]), was = snap(re.b, 0);
        playCard(re.b, 0, 0, re.rng);
        expect(handMoves(was, snap(re.b, 0), 0)).toMatchObject({ from: [DRAWN], gone: [0, 1], played: 0 });      // 勝手に出たカードが、手札を引き直したとき
    });
    it("何も変わらなければ、そのまま", () =>
    {
        const { b } = fight([A(6), A(6)]);
        expect(handMoves(snap(b, 0), snap(b, 0), 0)).toEqual({ from: [0, 1], gone: [], played: -1 });
    });
});

describe("手札の並べ方", () =>
{
    /** 並んだカードの、見えている左右のはし（傾きは入れない） */
    const ends = (n: number): [number, number] =>
    {
        const mids = fan(n, HAND.mid).map(p => p.left + HAND.w / 2), half = HAND.w * HAND.rest / 2;
        return [Math.min(...mids) - half, Math.max(...mids) + half];
    };
    it("手札の上限（10枚）まで、左の山札とも、右のボタンとも重ならず、1枚ずつ 40 以上ずれて押せる", () =>
    {
        for (let n = 1; n <= floors.player.handMax; n++)
        {
            const [left, right] = ends(n), p = fan(n, HAND.mid);
            expect(left).toBeGreaterThan(58 + HUD.pileW / 2);
            expect(right).toBeLessThan(652);
            for (let i = 1; i < n; i++) expect((p[i]?.left ?? 0) - (p[i - 1]?.left ?? 0)).toBeGreaterThanOrEqual(SIZE.minTap);
        }
    });
    it("上限が無かったころの続きから始めて、11枚でも 40 以上ずれる。12枚でも、ボタンには重ならない", () =>
    {
        const gap = (n: number): number => { const p = fan(n, HAND.mid); return (p[1]?.left ?? 0) - (p[0]?.left ?? 0); };
        expect(gap(11)).toBeGreaterThanOrEqual(SIZE.minTap);
        expect(gap(12)).toBeGreaterThanOrEqual(38);
        expect(ends(12)[1]).toBeLessThan(652);
    });
    it("どれを持ち上げても、大きくなったカードも、よけた隣も、右のボタンから 6 以上離れる", () =>
    {
        for (let n = 1; n <= 12; n++)
            for (const p of fan(n, HAND.mid))
            {
                const mid = p.left + HAND.w / 2, a = Math.abs(p.rot) * Math.PI / 180, half = (HAND.w * Math.cos(a) + HAND.h * Math.sin(a)) * HAND.rest / 2;
                expect(mid + p.inward + HAND.w * HAND.big / 2).toBeLessThanOrEqual(647);      // 1 は、丸めの分
                expect(mid + p.away + half).toBeLessThanOrEqual(647);
            }
        expect(fan(5, HAND.mid)[0]).toMatchObject({ away: HAND.push, inward: 0 });             // ふだんの5枚では、いつもどおりよける
    });
    it("左右で同じ形になり、まん中がいちばん高い", () =>
    {
        const p = fan(5, HAND.mid);
        expect(p[2]).toMatchObject({ rot: 0, y: 0 });
        expect(p[0]?.y).toBe(p[4]?.y);
        expect(p[0]?.rot).toBe(-(p[4]?.rot ?? 0));
        expect(p[0]?.y).toBeGreaterThan(p[1]?.y ?? 0);
    });
    it("持ち上げたカードが、下の帯にも、足もとの体力の棒にもかからない", () =>
    {
        expect(HAND.foot).toBeLessThanOrEqual(420);
        expect(HAND.foot - HAND.h * HAND.big).toBeGreaterThanOrEqual(240);
    });
});

describe("敵1体をねらうカードか", () =>
{
    it("攻撃・毒・弱体はねらい、全体攻撃と、守り・回復はねらわない", () =>
    {
        expect(aimsOne(A(6))).toBe(true);
        expect(aimsOne(G(5))).toBe(false);
        expect(aimsOne(C("k37"))).toBe(true);        // 足止め（弱体だけ）
        expect(aimsOne(C("k162"))).toBe(true);       // 痺れ薬（毒と、しびれ）
        expect(aimsOne(C("k169"))).toBe(true);       // 並び立つ（守りと、敵1体が受けるダメージ＋）
        expect(aimsOne(C("k163"))).toBe(false);      // 毒の霧（敵全体）
        expect(aimsOne(C("k174"))).toBe(false);      // 背中を預ける（自分の守りだけ）
        expect(aimsOne(C("k115"))).toBe(false);      // 倍返し（受けた攻撃を返す）
        expect(aimsOne(C("k217"))).toBe(true);       // 反転の癒し（敵1体に、反転回復）
        expect(aimsOne(C("k219"))).toBe(false);      // 逆流（敵全体に、反転回復）
        expect(aimsOne(C("k369"))).toBe(true);       // 呪いの刻印（守りと、敵1体の印）
        expect(aimsOne(C("k368"))).toBe(true);       // いっせいの合図（召喚獣に、敵1体を狙わせる）
        expect(aimsOne(C("k101"))).toBe(true);       // 盾撃ち（守りの数で殴る。攻撃の数字は 0）
        expect(aimsOne(C("k108"))).toBe(false);      // 城壁の砲撃（守りの数で、敵全体を殴る）
    });
});
