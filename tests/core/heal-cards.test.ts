// 回復のカードの見直し（2026-12-27）で足した効果の確かめ。4人のビルドは、builds.test.ts で見る。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Battle, Rng, applyAction, beginRound, canPay, cardCost, cardDef, endRound, endTurn, foeHp, foeSt, joinBattle, healText, mergeCard, newRun, parseSave, playCard, serialize, summonAtk, useBattleItem } from "../../src/core";
import { backCards, cardNow, handAttack, payLack, previewPets, usePassive } from "../../src/core/battle";
import { plainFight } from "./fights";
import { useFixedNumbers } from "./fixed";
import { Fight, HIT, Put, WALL, card, fight, lost } from "./one-fight";

const LONG = Array.from({ length: 12 }, () => HIT);
/** 1戦1回の回復カード（体力を4回復）・ふつうの回復カード（反転回復） */
const PRAY: Put = { id: "k185" }, REV: Put = { id: "k217" };
/** 2人の戦い（1人の戦いの部屋に、もう1人を足す）。攻撃をほとんどしない敵で、体力は300 */
function pair(mine: Put[], mateHp = 40): Battle
{
    const r = newRun(3, 2), b = plainFight(r, 0); b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]]; delete b.mobs;
    b.ps = [0, 1]; joinBattle(b, 1, [], new Rng(1), 40); b.hp[1] = mateHp; if (mateHp <= 0) b.down = [1];
    const s = b.st[0]!; s.hand = mine.map(card); s.draw = []; s.energy = 9; s.done = false; b.st[1]!.done = false;
    return b;
}
/** 番の終わりまで進める（敵の番も） */
const round = (t: Fight): void => { endTurn(t.b, 0); endRound(t.b, new Rng(1)); };

describe("回復の見直し：回復を積み上げる（ユノ）", () =>
{
    beforeAll(useFixedNumbers);

    it("大いなる癒し：一番傷ついた人の、失った体力の半分を回復する。満タンなら回復しないが、回復カードには数える", () =>
    {
        const t = fight([{ id: "k187" }], { hp: 10 }); t.play(); expect([t.b.hp[0], t.s.block]).toEqual([25, 4]);
        const u = fight([{ id: "k187" }], { pas: ["nero-2C"] }); u.play(); expect([u.b.hp[0], u.s.block]).toEqual([40, 4 + 3]);
        const b = pair([{ id: "k187" }], 6); b.hp[0] = 30; playCard(b, 0, 0); expect([b.hp[0], b.hp[1]]).toEqual([30, 23]);
    });
    it("光の槍：この番、これより前に回復していれば強くなる（毎番の回復・道具でも）。あふれた回復でもよい。次の番には残らない", () =>
    {
        const t = fight([{ id: "k194" }, PRAY], { energy: 9 }); expect(handAttack(t.b, 0, 0)).toBe(6); t.play(1); expect(handAttack(t.b, 0, 0)).toBe(14); t.play(); expect(lost(t.b)).toBe(14);
        const u = fight([PRAY], { energy: 9 }); u.play(); u.next(); u.s.hand = [card({ id: "k194" })]; expect(handAttack(u.b, 0, 0)).toBe(6);
        const v = fight([{ id: "k205" }], { energy: 9 }); v.play(); v.next(); v.s.hand = [card({ id: "k194" })]; expect(handAttack(v.b, 0, 0)).toBe(14);      // 灯守りの誓い：毎番の回復でも
        const w = fight([{ id: "k194" }], { hp: 10 }); useBattleItem(w.b, 0, "healSelf", 5); expect(handAttack(w.b, 0, 0)).toBe(14);
    });
    it("あふれる光：この戦いで回復した量の合計を、ダメージに足す（50まで）。前の番の分・仲間への分・あふれた分も数える", () =>
    {
        const t = fight([PRAY, { id: "k366" }], { energy: 9 }); expect(handAttack(t.b, 0, 1)).toBe(5); t.play(); expect(handAttack(t.b, 0, 0)).toBe(5 + 4); t.next(); expect(t.s.pst?.healSum).toBe(4);
        t.s.hand = [card({ id: "k366" })]; t.play(); expect(lost(t.b)).toBe(9);
        const b = pair([{ id: "k39" }, { id: "k366" }], 20); playCard(b, 0, 0); expect(handAttack(b, 0, 0)).toBe(5 + 8 * 2);
        const u = fight([{ id: "k366" }]); u.s.pst = { ...u.s.pst!, healSum: 99 }; expect(handAttack(u.b, 0, 0)).toBe(55);
    });
    it("癒しの連鎖：この番、回復カードを出すたび1枚引く（3枚まで）。先に出した分・次の番の分は引かない", () =>
    {
        const t = fight([PRAY, { id: "k195" }, REV, HIT, REV, REV, REV], { energy: 9, draw: LONG }); t.play(); expect(t.s.hand.length).toBe(6); t.play(); expect(t.s.hand.length).toBe(5);
        t.play(); expect(t.s.hand.length).toBe(5); t.play(); expect(t.s.hand.length).toBe(4);                      // 反転回復は引く。攻撃は引かない
        t.play(); t.play(); expect(t.s.hand.length).toBe(4); t.play(); expect(t.s.hand.length).toBe(3);             // 4枚目の回復カードは、もう引かない
        const u = fight([{ id: "k195" }], { energy: 9, draw: LONG }); u.play(); u.next(); u.s.hand = [card(REV)]; u.play(); expect(u.s.hand.length).toBe(0);
    });
    it("心を落ち着けて：山札から、回復カードだけを2枚引く。山札に無ければ、捨て札を混ぜて探す", () =>
    {
        const t = fight([{ id: "k316" }], { draw: [PRAY, HIT, REV, HIT, WALL] }); t.play(); expect(t.s.hand.map(c => c.id).sort()).toEqual(["k185", "k217"]); expect(t.s.draw.length).toBe(3);
        const u = fight([{ id: "k316" }], { draw: [HIT], disc: [PRAY, HIT] }); u.play(); expect(u.s.hand.map(c => c.id)).toEqual(["k185"]);
    });
    it("呪いの囁き：この番、次に出す回復カードのコストが0になる。ほかのカードでは使わない。もとからコスト0になっているカードでは、使ったことにしない", () =>
    {
        const t = fight([{ id: "k322" }, HIT, { id: "k39" }, REV], { energy: 9 }); t.play(); expect([t.b.hp[0], t.s.energy]).toEqual([40, 9]);      // 体力は失わない（変更前は1失った。何度も出すうちに積み重なり、入れないほうが勝てるカードだった）
        t.play(); expect(t.s.energy).toBe(8); expect(cardCost(t.b, 0, t.s.hand[0]!)).toBe(0); t.play(); expect(t.s.energy).toBe(8); t.play(); expect(t.s.energy).toBe(7);
        const u = fight([{ id: "k322" }], { energy: 9 }); u.play(); u.next(); expect(cardCost(u.b, 0, card({ id: "k39" }))).toBe(2);
        const v = fight([{ id: "k375" }, { id: "k322" }, { id: "k187" }], { energy: 9 }); v.play(); v.play(); v.play(); expect([v.s.pst?.onceLess, v.s.pst?.healFree].filter(x => x)).toEqual([1]);      // 育つ祈りだけで0になるので、片方は残る
    });

    it("下の帯の文も、パッシブで増えた回復の数で出す（癒し手）", () =>
    {
        const t = fight([PRAY], { hp: 10 }), u = fight([PRAY], { hp: 10, pas: ["yuno-1A"] }), num = (m: string): number => Number(/(\d+)回復する/.exec(m)?.[1]);
        expect(num(t.play())).toBe(t.b.hp[0]! - 10); expect(num(u.play())).toBe(u.b.hp[0]! - 10); expect(u.b.hp[0]!).toBeGreaterThan(t.b.hp[0]!);
    });
});

describe("回復の見直し：亡霊と捨て札（カルロ）", () =>
{
    beforeAll(useFixedNumbers);
    const disc = (n: number): Put[] => Array.from({ length: n }, () => WALL);

    it("墓掘りの一撃：捨て札3枚につき強くなる。この番に出したカードも数え、手札に出る数と、当たる数が同じ", () =>
    {
        for (const [n, a] of [[0, 8], [2, 8], [3, 12], [7, 16]] as const) { const t = fight([{ id: "k201" }], { disc: disc(n) }); expect(handAttack(t.b, 0, 0), n + "枚").toBe(a); t.play(); expect(lost(t.b), n + "枚").toBe(a); }
        const u = fight([WALL, WALL, { id: "k201" }], { disc: disc(1), energy: 9 }); u.play(); expect(handAttack(u.b, 0, 1)).toBe(8); u.play(); expect(handAttack(u.b, 0, 0)).toBe(12); u.play(); expect(lost(u.b)).toBe(12);
    });
    it("弔い火：捨て札が8枚以上なら引く。弔いの刃：倒れた仲間か、亡霊がいれば強くなる", () =>
    {
        for (const [n, got] of [[7, 0], [8, 2]] as const) { const t = fight([{ id: "k204" }], { disc: disc(n), draw: LONG }); t.play(); expect(t.s.hand.length, n + "枚").toBe(got); }
        const hit = (b: Battle): number => { b.st[0]!.hand = [card({ id: "k202" })]; const was = b.enemy.hp, shown = handAttack(b, 0, 0); playCard(b, 0, 0); expect(was - b.enemy.hp).toBe(shown); return shown; };      // 手札に出す数も、同じになる
        expect(hit(fight([], { energy: 9 }).b)).toBe(10); const t = fight([{ id: "k197" }], { energy: 9 }); t.play(); expect(hit(t.b)).toBe(20);
        const u = fight([{ id: "k206" }], { energy: 9 }); u.play(); expect(hit(u.b)).toBe(10);                    // 召喚獣では、強くならない
        expect(hit(pair([], 0))).toBe(20);
    });
    it("弔いの静けさ：前の番までの捨て札を、上から2枚、手札に戻す。この番に出したカードは戻らない。無ければ、守りだけ", () =>
    {
        const t = fight([HIT, { id: "k317" }], { energy: 9, disc: [WALL, { id: "k31" }, { id: "k32" }] }); t.play(); t.play(); expect(t.s.hand.map(c => c.id)).toEqual(["k32", "k31"]); expect([t.s.disc.length, t.s.block]).toEqual([1, 4]);
        const u = fight([{ id: "k374" }, HIT, { id: "k317" }], { energy: 9 }); u.play(); u.play(); u.play(); expect([u.s.hand.length, u.s.block]).toEqual([0, 4]);
        const full = fight([{ id: "k317" }, ...Array.from({ length: 9 }, () => HIT)], { disc: disc(3) }); full.play(); expect(full.s.hand.length).toBe(10); expect(full.s.disc.length).toBe(2);      // 手札の上限（10枚）まで
    });
    it("還る魂：亡霊が去るとき、敵みんなにダメージ。4体目に押し出されて去るときも", () =>
    {
        const t = fight([{ id: "k198" }], { energy: 9, mobs: 1 }); t.play(); round(t); round(t); expect([lost(t.b), lost(t.b, 1)]).toEqual([20, 0]); round(t); expect([lost(t.b), lost(t.b, 1), t.b.summons!.length]).toEqual([30 + 12, 12, 0]);
        const u = fight([{ id: "k198" }, { id: "k206" }, { id: "k206" }, { id: "k206" }], { energy: 9, mobs: 1 }); for (let i = 0; i < 3; i++) u.play(); expect(lost(u.b, 1)).toBe(0); u.play(); expect([lost(u.b), lost(u.b, 1), u.b.summons!.length]).toEqual([12, 12, 3]);
    });
    it("命の献上：倒れた仲間がいれば、全員を蘇生して、自分が倒れる。いなければ、体力を失い、守りを得る（1人でも、出せる）", () =>
    {
        const t = fight([{ id: "k42" }]); t.play(); expect([t.b.hp[0], t.s.block, t.b.down.length]).toEqual([32, 20, 0]);
        const b = pair([{ id: "k42" }]); expect(playCard(b, 0, 0)).toBe(true); expect([b.hp[0], b.st[0]!.block, b.down.length]).toEqual([32, 20, 0]);
        const c = pair([{ id: "k42" }], 0); playCard(c, 0, 0); expect([c.hp[1], c.down, c.noRevive]).toEqual([20, [0], [0]]);
    });
    it("墓標：「1戦1回」のカードを出すたび、敵みんなにダメージ。墓標そのものを出したとき・ほかのカードでは出ない", () =>
    {
        const t = fight([{ id: "k367" }, HIT, PRAY, { id: "k374" }], { energy: 9, mobs: 1 }); t.play(); expect(lost(t.b, 1)).toBe(0); t.play(); expect([lost(t.b), lost(t.b, 1)]).toEqual([5, 0]);
        t.play(); expect([lost(t.b), lost(t.b, 1)]).toEqual([10, 5]); t.play(); expect(lost(t.b, 1)).toBe(10);
        const u = fight([{ id: "k367" }, { id: "k367" }, PRAY], { energy: 9 }); u.play(); u.play(); expect(lost(u.b)).toBe(5); u.play(); expect(lost(u.b)).toBe(15);      // 2枚出すと、重なる
    });
    it("手向けの花：この戦いで使った「1戦1回」のカード1枚につき、守りが増える（10まで）。前の番の分も数え、手札の数字にも出る", () =>
    {
        const t = fight([PRAY, { id: "k374" }, HIT, { id: "k371" }], { energy: 9 }); expect(cardNow(t.b, 0, t.s.hand[3]!, t.s.hand).g).toBe(5); t.play(); t.play(); t.play(); expect(cardNow(t.b, 0, t.s.hand[0]!, t.s.hand).g).toBe(9); t.play(); expect(t.s.block).toBe(9);
        const u = fight([PRAY], { energy: 9 }); u.play(); u.next(); u.s.hand = [card({ id: "k371" })]; u.play(); expect(u.s.block).toBe(7);
        const v = fight([{ id: "k371" }]); v.s.pst = { ...v.s.pst!, onceN: 8 }; v.play(); expect(v.s.block).toBe(15);
    });
});

describe("回復の見直し：獣をそろえて、いっせいに動かす（マリン）", () =>
{
    beforeAll(useFixedNumbers);

    it("大鷲：敵みんなを攻撃する。子蛇：攻撃と毒。毒は、次の番の終わりから効く", () =>
    {
        const t = fight([{ id: "k207" }], { energy: 9, mobs: 2 }); t.play(); round(t); expect([0, 1, 2].map(i => lost(t.b, i))).toEqual([5, 5, 5]);
        const u = fight([{ id: "k373" }], { energy: 9 }); u.play(); round(u); expect([lost(u.b), foeSt(u.b, 0).poison]).toEqual([4, 2]); round(u); expect([lost(u.b), foeSt(u.b, 0).poison]).toEqual([4 + 2 + 4, 1 + 2]);
    });
    it("獣の咆哮：召喚獣1体につき、ダメージが増える。手札に出す数も、当たる数と同じ", () =>
    {
        const t = fight([{ id: "k206" }, { id: "k208" }, { id: "k212" }], { energy: 9 }), base = handAttack(t.b, 0, 2); t.play(); const one = handAttack(t.b, 0, 1); t.play(); const two = handAttack(t.b, 0, 0);
        expect(one).toBeGreaterThan(base); expect(two - one).toBe(one - base); t.play(); expect(lost(t.b)).toBe(two);
    });
    it("森の主：ほかの召喚獣1体につき、攻撃が増える。獣が去れば、もどる", () =>
    {
        const t = fight([{ id: "k210" }, { id: "k206" }, { id: "k208" }], { energy: 9 }); t.play(); expect(summonAtk(t.b, t.b.summons![0]!)).toBe(8); t.play(); t.play(); expect(summonAtk(t.b, t.b.summons![0]!)).toBe(16);
        for (let i = 0; i < 3; i++) round(t); expect(t.b.summons!.length).toBe(1); expect(summonAtk(t.b, t.b.summons![0]!)).toBe(8);
    });
    it("獣笛：いまいる召喚獣のうち、攻撃する獣だけが強くなる（亀や鳥は、攻撃を始めない）", () =>
    {
        const t = fight([{ id: "k206" }, { id: "k208" }, { id: "k211" }], { energy: 9 }); t.play(); t.play(); t.play(); expect(t.b.summons!.map(m => m.a)).toEqual([5, 0]); round(t); expect(lost(t.b)).toBe(5);
    });
    it("いっせいの合図：召喚獣みんなが、いますぐ行動する（攻撃は、選んだ敵に）。残り番数は減らない。合成すると2回", () =>
    {
        const t = fight([{ id: "k206" }, { id: "k208" }, { id: "k209" }, { id: "k368" }], { energy: 9, mobs: 1, hp: 10 }); for (let i = 0; i < 3; i++) t.play();
        playCard(t.b, 0, 0, new Rng(1), 1); expect([lost(t.b), lost(t.b, 1), t.s.block, t.b.hp[0]]).toEqual([0, 3, 2, 13]); expect(t.b.summons!.map(m => m.turns)).toEqual([3, 3, 3]);
        const n = cardDef("k368")!; expect(mergeCard(card({ id: "k368" }), card({ id: "k368" })).n).toBe(1); expect(n.evolve?.map(s => s.set.actNow) ?? []).toEqual([]);      // 決まった数字には evolve を入れていない（合成の数は、下の data の確かめで見る）
    });
    it("獣の勘・笛の調べ：召喚獣（亡霊も）の数だけ、引く・エネルギーを得る。いなければ、守りだけ", () =>
    {
        const t = fight([{ id: "k206" }, { id: "k197" }, { id: "k320" }], { energy: 9, draw: LONG }); t.play(); t.play(); t.play(); expect([t.s.hand.length, t.s.block]).toEqual([2, 4]);
        const none = fight([{ id: "k320" }, { id: "k213" }], { energy: 9, draw: LONG }); none.play(); none.play(); expect([none.s.hand.length, none.s.energy]).toEqual([0, 7]);
        const u = fight([{ id: "k206" }, { id: "k206" }, { id: "k206" }, { id: "k213" }], { energy: 9 }); for (let i = 0; i < 3; i++) u.play(); expect(u.s.energy).toBe(6); u.play(); expect(u.s.energy).toBe(6 - 1 + 2);
    });
    it("獣に薬を：残り番数が一番少ない自分の召喚獣を帰し、その攻撃の2倍を、反転回復のダメージに足す。いなければ、そのままのダメージ", () =>
    {
        const none = fight([{ id: "k372" }]); none.play(); expect(lost(none.b)).toBe(8);
        const t = fight([{ id: "k207" }, { id: "k206" }, { id: "k372" }], { energy: 9 }); t.play(); round(t); t.s.done = false; t.s.energy = 9; const was = lost(t.b);
        t.s.hand = [card({ id: "k206" }), card({ id: "k372" })]; t.play(); t.play(); expect(lost(t.b) - was).toBe(8 + 5 * 2); expect(t.b.summons!.map(m => m.name)).toEqual(["子狼"]);
        const u = fight([{ id: "k198" }, { id: "k372" }], { energy: 9, mobs: 1 }); u.play(); u.play(); expect([lost(u.b), lost(u.b, 1)]).toEqual([8 + 20 + 12, 12]);      // 亡霊を帰すと、去るときのダメージも出る
    });
});

describe("回復の見直し：毒と刻印、反転回復（ネロ）", () =>
{
    beforeAll(useFixedNumbers);

    it("呪いの刻印：戦いの間、その敵が反転回復で受けるダメージが増える。ふつうの攻撃は増えない。ほかの敵には付かない。重なる", () =>
    {
        const t = fight([{ id: "k369" }, REV, HIT], { energy: 9, mobs: 1 }); playCard(t.b, 0, 0, new Rng(1), 1); t.play(); expect(lost(t.b)).toBe(6); t.play(); expect(lost(t.b)).toBe(11);
        t.next(); t.s.hand = [REV, { id: "k369" }, REV, { id: "k219" }].map(card); t.s.energy = 9; const at = (): void => { playCard(t.b, 0, 0, new Rng(1), 1); };
        at(); expect(lost(t.b, 1)).toBe(11); at(); at(); expect(lost(t.b, 1)).toBe(11 + 16); const was = lost(t.b); at(); expect([lost(t.b) - was, lost(t.b, 1) - 27]).toEqual([10, 20]);
    });
    it("苦い知恵：当てる敵に毒があれば引く。それで倒しても引ける。毒が無ければ、引かない", () =>
    {
        const t = fight([{ id: "k321" }], { draw: LONG }); t.play(); expect([lost(t.b), t.s.hand.length]).toEqual([4, 0]);
        const u = fight([{ id: "k321" }], { draw: LONG, mobs: 1 }); foeSt(u.b, 0).poison = 3; foeHp(u.b, 0).hp = 2; u.play(); expect(u.s.hand.length).toBe(2);
    });
    it("禁書の最後の頁：この戦いで使った「1戦1回」のカード1枚につき、反転回復のダメージが増える。このカード自身は数えない", () =>
    {
        const t = fight([PRAY, { id: "k374" }, HIT, { id: "k370" }], { energy: 9 }); t.play(); t.play(); t.play(); const was = lost(t.b); t.play(); expect(lost(t.b) - was).toBe(10 + 8 * 2);
        const u = fight([{ id: "k370" }], { pas: ["nero-1A"] }); u.play(); expect(lost(u.b)).toBe(10 + 3);
    });
    it("反転の盾：この番、回復カードを出すたび守り。回復するだけのカード（反転回復も）で出て、ほかのカードや、次の番には出ない", () =>
    {
        const t = fight([{ id: "k225" }, REV, PRAY, HIT], { energy: 9 }); t.play(); expect(t.s.block).toBe(6); t.play(); expect(t.s.block).toBe(9); t.play(); expect(t.s.block).toBe(12); t.play(); expect(t.s.block).toBe(12);
        t.next(); t.s.hand = [card(REV)]; t.play(); expect(t.s.block).toBe(0);
    });
    it("呪いの本：大いなる癒し・獣に薬を など、新しい回復カードの量も、そのままダメージになる", () =>
    {
        const t = fight([{ id: "k226" }, { id: "k187" }], { energy: 9, hp: 10 }); t.play(); t.play(); expect(lost(t.b)).toBe(15);
        const u = fight([{ id: "k226" }, { id: "k206" }, { id: "k372" }], { energy: 9 }); u.play(); u.play(); u.play(); expect(lost(u.b)).toBe((8 + 6) * 2);
    });
});

describe("回復の見直し：4人とも使うカード", () =>
{
    beforeAll(useFixedNumbers);

    it("育つ祈り：この番、次に出す「1戦1回」のカードのコスト－1。ほかのカードでは使わない。コスト0の「1戦1回」では、使ったことにしない", () =>
    {
        const t = fight([{ id: "k375" }, REV, { id: "k374" }, { id: "k39" }, { id: "k205" }], { energy: 9 }); t.play(); t.play(); expect(t.s.energy).toBe(7); t.play(); expect([t.s.energy, t.s.pst?.onceLess]).toEqual([9, 1]);
        t.play(); expect([t.s.energy, t.s.pst?.onceLess]).toEqual([9 - 2, 1]); expect(cardCost(t.b, 0, t.s.hand[0]!)).toBe(1); t.play(); expect([t.s.energy, t.s.pst?.onceLess]).toEqual([6, undefined]);      // 決まった数字の癒しの雨は、1戦1回ではない
        const u = fight([{ id: "k375" }], { energy: 9 }); u.play(); u.next(); expect(cardCost(u.b, 0, card({ id: "k205" }))).toBe(2);
    });
    it("灯の一打：手札に「1戦1回」のカードがあれば、強くなる。使い切ると、もとにもどる", () =>
    {
        const t = fight([{ id: "k376" }, PRAY, { id: "k376" }], { energy: 9 }); expect(handAttack(t.b, 0, 0)).toBe(17); t.play(); expect(lost(t.b)).toBe(17); t.play(); expect(handAttack(t.b, 0, 0)).toBe(9); t.play(); expect(lost(t.b)).toBe(26);
    });
    it("朝の祈り：コスト0で、エネルギー2。1戦に1回だけ", () => { const t = fight([{ id: "k374" }], { energy: 0 }); expect(canPay(t.b, 0, t.s.hand[0]!)).toBe(true); t.play(); expect([t.s.energy, t.s.spent ?? [], t.s.disc.length]).toEqual([2, [], 0]); });
    it("途中で保存しても、回復した量・「1戦1回」の数・獣の力・刻印は消えない", () =>
    {
        const r = newRun(3, 1), b = plainFight(r, 0), s = b.st[0]!; b.enemy.hp = b.enemy.max = 300; delete b.mobs; s.energy = 9; s.hand = [PRAY, { id: "k207" }, { id: "k369" }].map(card);
        for (let i = 0; i < 3; i++) expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
        const back = parseSave(serialize(r)); if (!back.ok) throw new Error(back.reason);
        const c = back.run.solo[0]!; expect([c.st[0]!.pst!.healSum, c.st[0]!.pst!.onceN, c.summons![0]!.aoe, c.curse]).toEqual([4, 1, true, 5]);
        beginRound(c, new Rng(1), {}); expect(c.st[0]!.pst!.healSum).toBe(4);
    });
});

describe("画面に出す数は、実際に起きることと同じ", () =>
{
    beforeAll(useFixedNumbers);
    /** 手札の i 枚目を出して、減った敵の体力と、得た守りを見る */
    const result = (t: Fight, i = 0): number[] => { const was = [lost(t.b), t.s.block]; t.play(i); return [lost(t.b) - was[0]!, t.s.block - was[1]!]; };
    const num = (t: Fight, i = 0) => cardNow(t.b, 0, t.s.hand[i]!, t.s.hand);

    it("合成のできあがり：合成する前に出す数も、合成したあとの手札の数も、出したときの結果と同じ（数えて増える分・パッシブも）", () =>
    {
        for (const [id, pas] of [["k366", []], ["k371", []], ["k370", []], ["k194", []], ["k376", []], ["k201", []], ["k217", ["yuno-1A"]]] as [string, string[]][])
        {
            const t = fight([{ id }, { id }, PRAY], { energy: 9, disc: Array.from({ length: 7 }, () => WALL), pas }); t.s.pst = { ...t.s.pst!, healSum: 15, healT: true, onceN: 3 };
            const made = mergeCard(t.s.hand[0]!, t.s.hand[1]!), before = cardNow(t.b, 0, made, [t.s.hand[2]!, made]);      // 合成したカードは、手札のいちばん後ろに入る
            expect(applyAction({ ...newRun(3, 1), solo: { 0: t.b } }, 0, { t: "merge", a: 0, b: 1 }).ok, id).toBe(true);
            expect(num(t, 1), id).toEqual(before);
            const [dmg, block] = result(t, 1);
            expect(dmg, id).toBe(before.rev || before.a); expect(block, id).toBe(before.g);
            expect(before.a + before.g + before.rev, id).toBeGreaterThan(made.a + made.g);                    // カードの数のままではない
        }
    });
    it("奇跡の手（2倍）を構えている間は、回復カードと反転回復の数も2倍。回復しないカードは、そのまま", () =>
    {
        for (const [id, pas] of [["k185", ["yuno-3C"]], ["k185", ["yuno-3C", "yuno-1A"]], ["k217", ["yuno-3C"]], ["k372", ["yuno-3C"]]] as [string, string[]][])
        {
            const t = fight([{ id }, HIT], { energy: 9, hp: 5, pas }), was = num(t); expect(was.heal.times, id).toBe(1);
            expect(usePassive(t.b, 0, "actHeal2", new Rng(1)), id).toBe(true);
            const now = num(t); expect([now.heal.times, now.rev], id).toEqual([2, was.rev * 2]); expect(cardNow(t.b, 0, t.s.hand[1]!, t.s.hand).heal.times).toBe(1);
            const text = healText(cardDef(id)!.text, cardDef(id), now.heal), hp = t.b.hp[0]!, foe = lost(t.b), said = t.play();
            expect(lost(t.b) - foe, id).toBe(now.rev);
            if (cardDef(id)!.heal) { const n = Number(/(\d+)回復する/.exec(text)?.[1]); expect(t.b.hp[0]! - hp, id).toBe((cardDef(id)!.heal! + was.heal.plus) * 2); expect(said, id).toContain(n + "回復する"); }      // 下の帯の文にも、2倍の数が出る（出すと、構えは終わるので、出す前に数を取っておく）
        }
    });
    it("弔いの静けさで戻るカード：手札がいっぱいになる分は、数えない。手札に無ければ、何も言わない", () =>
    {
        for (const [more, dead] of [[0, 0], [0, 1], [0, 5], [7, 5], [8, 5], [9, 5]] as const)
        {
            const old = Array.from({ length: dead }, (_, k) => ({ a: 10 + k })), t = fight([{ id: "k317" }, ...Array.from({ length: more }, () => HIT)], { energy: 9, disc: old }), want = backCards(t.b, 0)!;
            expect(want.name).toBe("弔いの静けさ"); t.play(); expect(t.s.hand.slice(more).map(c => c.a), more + "・" + dead).toEqual(want.cards.map(c => c.a));
        }
        expect(backCards(fight([HIT], { disc: [WALL] }).b, 0)).toBeNull();
    });
    it("出せない理由：蘇生する相手がいない・体力が1しかない。1人のときや、代わりの効果があるカードは出せる", () =>
    {
        const b = pair([{ id: "k197" }, { id: "k42" }]); expect(b.st[0]!.hand.map(c => payLack(b, 0, c))).toEqual(["いま起こせる仲間がいない", ""]); expect(playCard(b, 0, 0)).toBe(false);
        const d = pair([{ id: "k197" }], 0); expect(payLack(d, 0, d.st[0]!.hand[0]!)).toBe("");
        const t = fight([{ id: "k197" }, { id: "k83" }], { energy: 9, hp: 1 }); expect(t.s.hand.map(c => payLack(t.b, 0, c))).toEqual(["", "体力が1しかないと、出せない"]); expect(t.fails(1)).toContain("体力が1しかないと、出せない");
    });
});

describe("召喚獣の番の先読み（霊の向かう先と、数字を出すため）", () =>
{
    beforeAll(useFixedNumbers);
    const pet = (a: number, x: object = {}) => ({ name: "子狼", a, g: 0, h: 0, turns: 3, owner: 0, ...x });
    /** 敵の体力と、召喚獣を決めた戦い */
    const field = (hp: number[], pets: ReturnType<typeof pet>[]): Fight => { const t = fight([], { mobs: hp.length - 1 }); hp.forEach((h, i) => { foeHp(t.b, i).hp = h; }); t.b.summons = pets; return t; };
    /** 先読みした分だけ、番の終わりに、敵の体力が減るか。先読みは、戦いを変えない */
    const check = (t: Fight, sick = 0) =>
    {
        const n = 1 + (t.b.mobs?.length ?? 0), was = Array.from({ length: n }, (_, i) => foeHp(t.b, i).hp), copy = JSON.stringify(t.b), plan = previewPets(t.b);
        expect(JSON.stringify(t.b)).toBe(copy);
        const want = was.map((h, i) => h - [...plan.hits.flat(), ...plan.bye].reduce((s, x) => s + (x.i === i ? x.n : 0), i === 0 ? sick : 0));
        round(t); expect(was.map((_, i) => foeHp(t.b, i).hp)).toEqual(want); expect(plan.won).toBe(want.every(h => h <= 0));
        return plan;
    };

    it("倒れている敵はねらわず、倒しきったら、次の敵へ向かう", () =>
    {
        expect(check(field([0, 12, 30], [pet(10), pet(10), pet(10)])).hits).toEqual([[{ i: 1, n: 10 }], [{ i: 1, n: 10 }], [{ i: 2, n: 10 }]]);
        expect(check(field([5], [pet(10)]))).toEqual({ hits: [[{ i: 0, n: 10 }]], bye: [], won: true });
    });
    it("敵全体に当たる獣は、生きている敵の全部に。倒した敵には、次の獣は当たらない。守りの獣は、攻撃に数えない", () =>
    {
        expect(check(field([5, 0, 15], [pet(6, { aoe: true }), pet(0, { g: 5 }), pet(6), pet(6, { aoe: true })])).hits).toEqual([[{ i: 0, n: 6 }, { i: 2, n: 6 }], [{ i: 2, n: 6 }], [{ i: 2, n: 6 }]]);
    });
    it("全部倒したあとの獣は、だれにも当てない", () => expect(check(field([5], [pet(10), pet(10, { aoe: true })]))).toEqual({ hits: [[{ i: 0, n: 10 }], []], bye: [], won: true }));
    it("去るときの全体ダメージも、先読みに入る。それで倒しきることもある", () =>
    {
        expect(check(field([40, 12], [pet(10, { turns: 1, burst: 12 })]))).toEqual({ hits: [[{ i: 0, n: 10 }]], bye: [{ i: 0, n: 12 }, { i: 1, n: 12 }], won: false });
        expect(check(field([20, 12], [pet(10, { turns: 1, burst: 12 }), pet(1, { turns: 2, burst: 12 })])).won).toBe(true);
    });
    it("毒が先に効く。毒だけで倒れるなら、獣の出番は無い。子蛇の毒は、次の番から", () =>
    {
        const a = field([8, 30], [pet(10)]); foeSt(a.b, 0).poison = 8; expect(check(a, 8).hits).toEqual([[{ i: 1, n: 10 }]]);
        const c = field([8], [pet(10)]); foeSt(c.b, 0).poison = 8; expect(previewPets(c.b)).toEqual({ hits: [[]], bye: [], won: false });
        expect(check(field([30], [pet(4, { poison: 3 }), pet(4)])).hits).toEqual([[{ i: 0, n: 4 }], [{ i: 0, n: 4 }]]);
    });
});
