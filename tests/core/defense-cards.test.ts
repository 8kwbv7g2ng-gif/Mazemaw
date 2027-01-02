// 守りのカードの見直し（2026-12-26）で足した効果の確かめ。4人のビルドは、builds.test.ts で見る。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。
import { beforeAll, describe, expect, it } from "vitest";
import { Rng, applyAction, battleOf, beginRound, cardCost, cardKind, endRound, foeSt, intentOf, isAttack, joinBattle, maxHpIn, newRun, previewHits } from "../../src/core";
import { handAttack } from "../../src/core/battle";
import { plainFight } from "./fights";
import { useFixedNumbers } from "./fixed";
import { Fight, HIT, WALL, card, fight, lost } from "./one-fight";

const draw = [HIT, HIT, HIT, HIT, HIT, HIT, HIT, HIT];
/** 敵が毎番 n の攻撃をしてくる */
const hits = (n: number): [number, "self"][] => [[n, "self"]];
const nums = (t: Fight): number[] => [t.s.energy, t.s.block, t.s.hand.length];

describe("守りの見直し：守りの数で殴る・守りを使う（ノア）", () =>
{
    beforeAll(useFixedNumbers);

    it("盾撃ち：このカードで得た守りも数えて、守りと同じダメージ。守りは減らない。攻撃カードなので、武器などの＋・ためた力も足される", () =>
    {
        const t = fight([{ id: "k101" }], { block: 12 }); expect(handAttack(t.b, 0, 0)).toBe(15); t.play(); expect([lost(t.b), t.s.block]).toEqual([15, 15]);
        const u = fight([{ id: "k101" }], { block: 12 }); u.b.bonus = { 0: { a: 2, g: 1 } }; u.s.charge = 6; expect(handAttack(u.b, 0, 0)).toBe(16 + 6); u.play(); expect([lost(u.b), u.s.block, u.s.charge]).toEqual([16 + 2 + 6, 16, 0]);
        expect([isAttack(card({ id: "k101" })), cardKind(card({ id: "k101" })), cardKind(card({ id: "k105" })), isAttack(card({ id: "k30" }))]).toEqual([true, "attack", "power", false]);
        expect(cardCost(fight([{ id: "k101" }], { block: 20, pas: ["noa-2B"] }).b, 0, card({ id: "k101" }))).toBe(0);      // 守りの力：守り20以上なら、最初の攻撃のコスト－1（変更前は、攻撃に数えず、下がらなかった）
    });
    it("破城の一撃・城壁の砲撃：守りを使い切り、2倍・全体に1.5倍（端数は切り捨て）", () =>
    {
        const t = fight([{ id: "k102" }], { block: 10 }); t.play(); expect([lost(t.b), t.s.block]).toEqual([30, 0]);
        const u = fight([{ id: "k108" }], { block: 10, mobs: 1 }); u.play(); expect([lost(u.b), lost(u.b, 1), u.s.block]).toEqual([22, 22, 0]);
    });
    it("守りを得られない番（暴走など）でも、盾撃ちの画面の数と、ダメージが同じ", () =>
    {
        const t = fight([{ id: "k101" }], { block: 8 }); t.s.noBlock = true; expect(handAttack(t.b, 0, 0)).toBe(8); t.play(); expect(lost(t.b)).toBe(8);
    });
    it("重い一撃：守りを得たあとの守りが10以上なら当たる。足りないと当たらず、ためた力も減らない", () =>
    {
        const t = fight([{ id: "k103" }], { block: 4 }); t.play(); expect([lost(t.b), t.s.block]).toEqual([12, 10]);
        const u = fight([{ id: "k103" }], { block: 3 }); u.s.charge = 5; u.play(); expect([lost(u.b), u.s.block, u.s.charge]).toEqual([0, 9, 5]);
    });
    it("城壁：残った守りが、次の番の始まりに消えない。その次の番には消える。防いだ分は減る", () =>
    {
        const t = fight([{ id: "k30" }], { pat: hits(6) }); t.play(); t.next(); expect(t.s.block).toBe(10); t.next(); expect(t.s.block).toBe(0);
        const u = fight([{ id: "k30" }], { pat: hits(20) }); u.play(); u.next(); expect([u.s.block, u.b.hp[0]]).toEqual([0, 36]);
        const w = fight([{ id: "k30" }], { pat: hits(6), pas: ["noa-2A"] }); w.play(); w.next(); expect(w.s.block).toBe(10);      // 受け継ぐ盾（2割が残る）と重なっても、残った分より増えない
    });
    it("備えの構え：守りを得たあと、15以上なら2枚引く", () =>
    {
        const t = fight([{ id: "k299" }], { block: 10, draw }); t.play(); expect(nums(t)).toEqual([2, 15, 2]);
        const u = fight([{ id: "k299" }], { block: 9, draw }); u.play(); expect(nums(u)).toEqual([2, 14, 0]);
    });
    it("踏みとどまる：守りを8使って、エネルギー1と2枚。守りが足りないと出せず、理由が出て、カードは残る", () =>
    {
        const t = fight([{ id: "k344" }], { block: 11, draw }); t.play(); expect(nums(t)).toEqual([4, 3, 2]);
        const u = fight([{ id: "k344" }, HIT], { block: 7, draw }); expect(u.fails()).toBe("守りが8ないと、出せない。"); expect(nums(u)).toEqual([3, 7, 2]);
        const none = fight([{ id: "k344" }], { block: 7, draw }); expect(none.fails()).toBe("守りが8ないと、出せない。ターン終了を押そう。");      // ほかに出せるカードが無いときだけ、ターン終了をすすめる
        const poor = fight([HIT], { energy: 0 }); expect(poor.fails()).toBe("エネルギーが足りない。ターン終了を押そう。");
    });
    it("体を張る：戦いの間だけ、体力の上限が増える。同じだけ回復する。戦いが終わると、もとの上限を超えた分は消える", () =>
    {
        const t = fight([{ id: "k345" }], { hp: 38 }); t.play(); expect([t.b.hp[0], maxHpIn(t.b, 0)]).toEqual([48, 50]);
        for (const [hp, left] of [[38, 40], [20, 30]] as const)
        {
            const r = newRun(3, 1), b = plainFight(r, 0), s = b.st[0]!; r.members[0]!.hp = b.hp[0] = hp; s.hand = [card({ id: "k345" }), card(HIT)]; b.enemy.hp = 1; delete b.mobs;
            expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true); expect(b.hp[0]).toBe(hp + 10);
            expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true); expect(battleOf(r, 0)).toBeFalsy(); expect(r.members[0]!.hp).toBe(left);
        }
    });
    it("根を張る：番の始まりに、前の番の守りが残っていれば、エネルギー1。防ぎきって0になったときと、最初の番は、増えない", () =>
    {
        const t = fight([{ id: "k354" }, { id: "k18" }], { pat: hits(6) }); t.play(); t.play(); t.next(); expect([t.s.energy, t.s.block]).toEqual([4, 0]); t.next(); expect(t.s.energy).toBe(3);
        const u = fight([{ id: "k354" }, { id: "k18" }], { pat: hits(10) }); u.play(); u.play(); u.next(); expect(u.s.energy).toBe(3);
    });
    it("すり足：次に出すスキルカードのコストが1下がる。攻撃と強化には効かず、もとからコスト0のスキルでは使わない。番が変わると消える", () =>
    {
        const t = fight([{ id: "k350" }, { id: "k302" }, HIT, { id: "k18" }, { id: "k18" }]); t.play(); expect([cardCost(t.b, 0, card({ id: "k18" })), cardCost(t.b, 0, card(HIT)), cardCost(t.b, 0, card({ id: "k105" }))]).toEqual([0, 1, 1]);
        t.play(); expect(t.s.energy).toBe(3); t.play(); expect(t.s.energy).toBe(2); t.play(); expect(t.s.energy).toBe(2); t.play(); expect(t.s.energy).toBe(1);
        const u = fight([{ id: "k350" }]); u.play(); u.next(); expect(cardCost(u.b, 0, card({ id: "k18" }))).toBe(1);
    });
    it("盾役：これから得る守りが1.5倍（四捨五入）。前に得た守りは変わらない。番が変わると、もどる", () =>
    {
        const t = fight([{ g: 5 }, { id: "k12" }, { g: 5 }, { g: 5 }], { energy: 9 }); t.play(); t.play(); t.play(); expect(t.s.block).toBe(5 + 8); t.play(); expect(t.s.block).toBe(5 + 8 + 8);
        t.next(); t.s.hand = [card(WALL)]; t.play(); expect(t.s.block).toBe(5);
        const u = fight([{ id: "k12" }, { id: "k101" }], { energy: 9 }); u.play(); expect(handAttack(u.b, 0, 0)).toBe(5); u.play(); expect(lost(u.b)).toBe(5);      // 守り3→4.5→5。画面の数とも合う
    });
});

describe("守りの見直し：反撃（ダリオ）", () =>
{
    beforeAll(useFixedNumbers);

    it("反撃の嵐：この番の反撃が、敵みんなに当たる。動く前に倒れた敵は、攻撃してこない。次の番には残らない", () =>
    {
        const t = fight([{ id: "k113" }], { mobs: 2, pat: hits(4) }); t.play(); t.next(); expect([lost(t.b), lost(t.b, 1), lost(t.b, 2)]).toEqual([36, 36, 36]); t.next(); expect(lost(t.b)).toBe(36);
        const u = fight([{ id: "k113" }], { mobs: 2, pat: hits(20) }); u.b.mobs![0]!.hp = u.b.mobs![1]!.hp = 12; u.play(); expect(previewHits(u.b, 0)).toEqual([15, 0, 0]); u.next(); expect(u.b.hp[0]).toBe(40 - 15);
    });
    it("反撃の算段：前の番に攻撃を受けていれば2枚引く（守りで防ぎきっても、受けたことに数える）", () =>
    {
        const t = fight([], { pat: hits(3), draw: [...draw, ...draw] }); t.s.hand = [card({ id: "k301" })]; t.play(); expect(t.s.hand.length).toBe(0);
        t.s.hand = []; t.next(); t.s.hand = [card({ id: "k301" })]; t.play(); expect([t.s.block, t.s.hand.length]).toEqual([4, 2]);
        const calm = fight([], { pat: hits(0), draw: [...draw, ...draw] }); calm.next(); calm.s.hand = [card({ id: "k301" })]; calm.play(); expect(calm.s.hand.length).toBe(0);
    });
    it("怒りの呼吸：前の番に受けた攻撃の数だけ、エネルギー（最大2）。その前の番の分は数えない", () =>
    {
        for (const [mobs, got] of [[0, 1], [1, 2], [2, 2]] as const)
        {
            const t = fight([], { mobs, pat: hits(1) }); t.next(); t.s.hand = [card({ id: "k302" })]; t.play(); expect(t.s.energy).toBe(3 + got);
        }
        const u = fight([], { pat: [[1, "self"], [0, "self"]] }); u.next(); u.next(); u.s.hand = [card({ id: "k302" })]; u.play(); expect(u.s.energy).toBe(3);
    });
    it("とげの王：出した番から、毎番反撃する", () =>
    {
        const t = fight([{ id: "k120" }], { pat: hits(1) }); t.play(); t.next(); expect(lost(t.b)).toBe(8); t.next(); expect(lost(t.b)).toBe(16);
    });
    it("恨みの一撃：この戦いで敵に返したダメージの半分を足す（反撃・倍返し・とげなど）。画面のカードの数とも同じ", () =>
    {
        const t = fight([{ id: "k115" }, { id: "k114" }], { pat: hits(5) }); t.play(); t.play(); t.next(); expect(lost(t.b)).toBe(10 + 8);
        t.s.hand = [card({ id: "k346" })]; expect(handAttack(t.b, 0, 0)).toBe(8 + 9); t.play(); expect(lost(t.b)).toBe(18 + 17);
        const u = fight([{ id: "k346" }], { energy: 9 }); u.play(); expect(lost(u.b)).toBe(8);
    });
    it("先の先：反撃か受け流しを得ている番なら、もう1回当て、1枚引く。得ていない番は、1回だけ", () =>
    {
        const none = fight([{ id: "k351" }], { draw }); none.play(); expect([lost(none.b), none.s.hand.length]).toEqual([7, 0]);
        for (const id of ["k114", "k28"]) { const t = fight([{ id }, { id: "k351" }], { draw }); t.play(); t.play(); expect([lost(t.b), t.s.hand.length], id).toEqual([14, 1]); }
    });
});

describe("守りの見直し：かばう・仲間（ベルタ）", () =>
{
    beforeAll(useFixedNumbers);
    /** 仲間が1人いる戦い（0番の番） */
    function pair(hand: { id: string }[]): Fight & { mate: Fight["s"] }
    {
        const r = newRun(3, 2), b = plainFight(r, 0); joinBattle(b, 1, [], new Rng(9), 40);
        b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[8, "one"]]; delete b.mobs; b.hp[0] = 40;
        const s = b.st[0]!, mate = b.st[1]!; s.hand = hand.map(card); s.draw = draw.map(card); s.disc = []; s.energy = 9; s.block = 0; s.pas = []; mate.done = false; mate.hand = []; mate.draw = draw.map(card); mate.pas = [];
        const fine = (i: number): string => { const res = applyAction(r, 0, { t: "card", i }); if (!res.ok) throw new Error(res.reason); return res.note.msg; };
        return { b, s, mate, play: (i = 0) => fine(i), fails: () => "", next: () => { endRound(b, new Rng(1)); beginRound(b, new Rng(1), {}); } };
    }

    it("母なる壁：この番と次の番、敵の攻撃が半分（端数は切り捨て）。敵の頭の上の数も半分になる。弱体とも重なる", () =>
    {
        const t = fight([{ id: "k126" }], { pat: hits(9) }); t.play(); expect(intentOf(t.b, 0).dmg).toBe(4); t.next(); expect([t.b.hp[0], intentOf(t.b, 0).dmg]).toEqual([36, 4]); t.next(); expect([t.b.hp[0], intentOf(t.b, 0).dmg]).toEqual([32, 9]);
        const u = fight([{ id: "k126" }], { pat: hits(20) }); foeSt(u.b, 0).weak = 1; const weak = intentOf(u.b, 0).dmg; u.play(); expect(intentOf(u.b, 0).dmg).toBe(Math.floor(weak / 2));
    });
    it("皆の備え：この番、自分がかばっていれば3枚引く。かばっていないと、守りだけ", () =>
    {
        const t = fight([{ id: "k11" }, { id: "k303" }], { draw }); t.play(); t.play(); expect(t.s.hand.length).toBe(3);
        const u = fight([{ id: "k303" }], { draw }); u.play(); expect(nums(u)).toEqual([2, 4, 0]);
        const w = pair([{ id: "k303" }]); w.b.taunt = 1; w.play(); expect(w.s.hand.length).toBe(0);
    });
    it("世話焼き：全員が1枚引く。1人なら2枚。もう番を終えた仲間は、次の番に1枚多く引く", () =>
    {
        const t = fight([{ id: "k304" }], { draw }); t.play(); expect(t.s.hand.length).toBe(2);
        const u = pair([{ id: "k304" }]); u.play(); expect([u.s.hand.length, u.mate.hand.length]).toEqual([1, 1]);
        const w = pair([{ id: "k304" }]); w.mate.done = true; w.play(); expect([w.s.hand.length, w.mate.hand.length]).toEqual([1, 0]); w.next(); expect(w.mate.hand.length).toBe(6);
    });
    it("炊き出し：全員が回復し、全員が守りを得る", () =>
    {
        const t = pair([{ id: "k347" }]); t.b.hp[0] = 20; t.b.hp[1] = 39; t.play(); expect([t.b.hp[0], t.b.hp[1], t.s.block, t.mate.block]).toEqual([23, 40, 3, 3]);
    });
    it("守りの槍：この戦いで出した「かばう」カードの数だけ強い。番をまたいで数える。画面のカードの数とも同じ", () =>
    {
        const t = fight([{ id: "k348" }, { id: "k11" }, { id: "k123" }], { energy: 9 }); t.play(); expect(lost(t.b)).toBe(6); t.play(); t.play(); t.next();
        t.s.hand = [card({ id: "k348" })]; expect(handAttack(t.b, 0, 0)).toBe(6 + 10); const was = lost(t.b); t.play(); expect(lost(t.b) - was).toBe(16);
    });
    it("庇い流し：仲間への攻撃を引き受けて、受け流す", () =>
    {
        const t = pair([{ id: "k352" }]); for (let k = 0; k < 2; k++) { t.s.hand = [card({ id: "k352" })]; t.play(); expect(intentOf(t.b, 0).victims).toEqual([0]); t.next(); } expect([t.b.hp[0], t.b.hp[1]]).toEqual([40, 40]);
    });
    it("引き際：攻撃カードを出さずに番を終えると、次の番に2枚多く引く。あとから攻撃を出すと、働かない", () =>
    {
        const more = [...draw, ...draw];
        const t = fight([{ id: "k353" }], { draw: more }); t.play(); t.next(); expect(t.s.hand.length).toBe(7); t.next(); expect(t.s.hand.length).toBe(5);
        const u = fight([{ id: "k353" }, HIT], { draw: more }); u.play(); u.play(); u.next(); expect(u.s.hand.length).toBe(5);
    });
    it("重ね着：守りカードだけを2枚引く。山札に無ければ、捨て札を混ぜて探す", () =>
    {
        const t = fight([{ id: "k300" }], { draw: [WALL, HIT, HIT], disc: [WALL, HIT] }); t.play(); expect([t.s.block, t.s.hand.map(c => c.g)]).toEqual([4, [5, 5]]); expect(t.s.draw.length).toBe(3);
    });
});

describe("守りの見直し：受け流し（レイ）", () =>
{
    beforeAll(useFixedNumbers);

    it("見切り：受け流す。敵が一番強い攻撃をする番なら、使ったエネルギーが戻る。1戦に1回", () =>
    {
        const pat: [number, "self"][] = [[4, "self"], [12, "self"]], at = (turn: number, stun = 0): ReturnType<typeof fight> => { const t = fight([{ id: "k129" }], { pat }); t.b.turn = turn; if (stun) foeSt(t.b, 0).stun = stun; t.play(); return t; };
        const big = at(2); expect([big.s.energy, big.b.parry]).toEqual([3, [0]]); big.next(); expect(big.b.hp[0]).toBe(40); expect([big.s.disc.length, big.s.draw.some(c => c.id === "k129")]).toEqual([0, false]);
        const small = at(1); expect([small.s.energy, small.b.parry]).toEqual([2, [0]]); expect(at(2, 1).s.energy).toBe(2);      // しびれて動けない番は、強い攻撃に数えない
    });
    it("空振り誘い：この番に受け流すたび、その敵が、次の番に受けるダメージが増える", () =>
    {
        const t = fight([{ id: "k133" }, { id: "k28" }], { pat: hits(9) }); t.play(); t.play(); t.next(); t.s.hand = [card(HIT)]; t.play(); expect(lost(t.b)).toBe(5 + 5); t.next(); t.s.hand = [card(HIT)]; t.play(); expect(lost(t.b)).toBe(10 + 5);
        const u = fight([{ id: "k133" }], { pat: hits(9) }); u.play(); u.next(); u.s.hand = [card(HIT)]; u.play(); expect(lost(u.b)).toBe(5);      // 受け流していなければ、増えない
    });
    it("軽い足取り：2枚引く。残した手札は、この番だけ捨てない。次の番も、いつもの枚数を引く", () =>
    {
        const t = fight([{ id: "k305" }, HIT], { draw: [...draw, ...draw] }); t.play(); expect(t.s.hand.length).toBe(3); t.next(); expect([t.s.hand.length, t.s.disc.length]).toEqual([8, 1]); t.next(); expect(t.s.hand.length).toBe(5);
        const full = fight([{ id: "k305" }, ...Array.from({ length: 7 }, () => HIT)], { draw: [...draw, ...draw] }); full.play(); full.next(); expect(full.s.hand.length).toBe(10);      // 手札の上限は、そのまま
    });
    it("残心の太刀：前の番に受け流していれば、3倍。受け流しを得ても、攻撃が来なかった番は数えない", () =>
    {
        const t = fight([{ id: "k28" }], { pat: hits(9) }); t.play(); t.next(); t.s.hand = [card({ id: "k349" })]; t.play(); expect(lost(t.b)).toBe(27); t.next(); t.s.hand = [card({ id: "k349" })]; t.play(); expect(lost(t.b)).toBe(27 + 9);
        const u = fight([{ id: "k28" }], { pat: hits(0) }); u.play(); u.next(); u.s.hand = [card({ id: "k349" })]; u.play(); expect(lost(u.b)).toBe(9);
    });
    it("前の番の数え（受けた攻撃・受け流し）と、番だけの効果は、セーブして読みなおしても同じ", () =>
    {
        const t = fight([{ id: "k350" }, { id: "k353" }, { id: "k12" }, { id: "k30" }, { id: "k126" }, { id: "k113" }, { id: "k133" }], { energy: 20, pat: hits(9) }); for (let k = 0; k < 7; k++) t.play();
        const copy = JSON.parse(JSON.stringify(t.b)) as typeof t.b; expect(copy).toEqual(t.b);
        t.next(); expect([t.s.pst?.guardPct, t.s.pst?.skillLess, t.s.pst?.calm, t.s.pst?.keepG, t.b.parryVuln, t.b.counterAll, t.b.half]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, 1]);
    });
});
