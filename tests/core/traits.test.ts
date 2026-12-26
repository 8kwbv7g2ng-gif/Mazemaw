// 敵の強み（src/core/traits.ts）。1体ずつ、説明（data/enemies.json の trait.text）どおりに働くかを確かめる。
// 数字は、強さの調整で変わるので、できるだけデータから読む
import { describe, expect, it } from "vitest";
import {
    type Battle, type Card, type Foe, type PlayerBattle, Rng, actsOf, addSummon, allFoeDefs, applyAction, beginRound, bossBody, bossHpPercent, cardDef, defeated, endRound, enemiesFor, foeCount, foeDef, foeHp, foeHps, hiddenNow, intentOf, joinBattle,
    junkCard, liveFoes, cardRefusal, parseMsg, PROTOCOL_VERSION, mergeInHand, newBossBattle, newRun, newSoloBattle, parseSave, pickFoe, playCard, previewHits, previewPets, serialize, setBossLeft, skillNow, starterDeck, startBossBattle, startSoloBattle, traitView,
} from "../../src/core";

const rng = new Rng(7);
const D = (id: string) => foeDef(id)!;
const T = (id: string) => D(id).trait!;
const st = (b: Battle, p = 0): PlayerBattle => b.st[p]!;
/** ids の敵との戦い（1番目の番が始まったところ）。players 人 */
function meet(ids: string | string[], players = 1): Battle
{
    const list = [ids].flat().map(D), b = newSoloBattle(0, 0, list[0]!);
    if (list.length > 1) b.mobs = list.slice(1).map((e): Foe => ({ id: e.id, name: e.name, max: e.max, hp: e.max, pat: e.pat.map(x => [x[0], x[1]]) }));
    b.ps = Array.from({ length: players }, (_, p) => p);
    for (const p of b.ps) joinBattle(b, p, starterDeck(), rng, 40);
    beginRound(b, rng, {});
    return b;
}
/** カードを1枚、手札の先に作って出す */
function use(b: Battle, c: Partial<Card>, e?: number, p = 0): boolean
{
    const s = st(b, p); s.hand = [{ a: 0, g: 0, n: 0, ...c }, ...s.hand]; s.energy = Math.max(s.energy, 5);
    return playCard(b, p, 0, rng, e);
}
const hit = (b: Battle, a: number, e?: number, p = 0): boolean => use(b, { a }, e, p);
/** 番を終えて、次の番を始める。守りは、どの人も block だけ積んでおく（無ければ、そのまま） */
function next(b: Battle, block?: number): ReturnType<typeof endRound>
{
    if (block !== undefined) for (const p of b.ps) st(b, p).block = block;
    const r = endRound(b, rng); beginRound(b, rng, {}); return r;
}
/** 守りながら、n 番目の番まで進める */
const upTo = (b: Battle, n: number): Battle => { while (b.turn < n) { next(b, 999); for (const p of b.ps) b.hp[p] = 40; } return b; };
const dmgOf = (b: Battle, i = 0): number[] => actsOf(b, i).map(a => a.dmg * a.n);

describe("敵の強み：そだつ・なかま", () =>
{
    it("歯ころ：2体いると、3番めの番の始まりに、くっついて1体になる。体力・攻撃・毒を足す。もう1体は、いなくなる", () =>
    {
        const b = upTo(meet(["a1", "a1"]), 2); hit(b, 5, 1); b.poison = 1; b.mobs![0]!.poison = 2;
        next(b, 99); expect(b.turn).toBe(T("a1").at);
        expect(b.enemy.id).toBe("a1b"); expect(b.enemy.name).toBe(D("a1b").name); expect(b.enemy.max).toBe(D("a1").max * 2);
        expect(b.enemy.hp).toBe(D("a1").max * 2 - 5 - 3); expect(b.poison).toBe(1);                         // 毒は、番の終わりに 1 と 2 が入って、0 と 1 になった
        expect(b.mobs![0]!.gone).toBe(true); expect(liveFoes(b)).toEqual([0]); expect(b.news?.map(x => x.k)).toContain("join");
        expect(dmgOf(b)).toEqual([D("a1").pat[2]![0] * 2]); expect(skillNow(b, 0)?.name).toBe(D("a1b").skill!.name);
        const one = upTo(meet("a1"), 5); expect(one.enemy.id).toBe("a1");                                    // 1体だけなら、そのまま
        const late = meet(["a1", "a1"]); hit(late, 99, 0); upTo(late, 4); expect(late.mobs![0]!.id).toBe("a1");      // 先に1体倒せば、くっつかない
    });
    it("ろうの子：番が終わるたびに体力が減り、攻撃が増える。守って待てば、自分で倒れる", () =>
    {
        const b = meet("a6"), t = T("a6"), loss = Math.ceil(b.enemy.max / t.turns!), first = D("a6").pat[0]![0];
        expect(dmgOf(b)).toEqual([first]); expect(skillNow(b, 0)).toBeNull(); next(b, 99);
        expect(b.enemy.hp).toBe(b.enemy.max - loss); expect(dmgOf(b)).toEqual([first + t.up!]);
        upTo(b, 4); expect(dmgOf(b)).toEqual([first + t.up! * 3]); expect(skillNow(b, 0)?.name).toBe(D("a6").skill!.name);
        for (let i = 0; i < 9 && !defeated(b); i++) { for (const p of b.ps) st(b, p).block = 999; endRound(b, rng); if (!defeated(b)) beginRound(b, rng, {}); }
        expect(defeated(b)).toBe(true); expect(b.turn).toBe(t.turns);
        const lost = meet("a6"); lost.enemy.hp = 1; lost.hp[0] = 1; expect(endRound(lost, rng).lost).toBe(true); expect(lost.enemy.hp).toBe(1);      // 人が倒れたあとに、とけて勝ちにはならない
    });
    it("石割り根：番が変わるたびに、攻撃が増え続ける", () =>
    {
        const b = meet("a20"), first = D("a20").pat[0]![0], up = T("a20").up!;
        for (let k = 0; k < 6; k++) { expect(dmgOf(b)).toEqual([first + up * k]); next(b, 999); }
    });
    it("つりランタン：生きている間、ほかの敵の攻撃が増える。何回も当てる攻撃には、分けて足す。休みの敵と、自分には足さない", () =>
    {
        const up = T("a7").up!, b = meet(["a7", "a8", "a2", "a9"]);
        expect(intentOf(b, 0).dmg).toBe(0); expect(intentOf(b, 1).dmg).toBe(D("a8").pat[0]![0] + up); expect(intentOf(b, 2).dmg).toBe(0);
        const spider = actsOf(b, 3)[0]!; expect(spider.n).toBe(T("a9").n); expect(spider.dmg).toBe(D("a9").pat[0]![0] + Math.max(1, Math.round(up / spider.n)));
        hit(b, 99, 0); expect(intentOf(b, 1).dmg).toBe(D("a8").pat[0]![0]);
    });
    it("灯し番：ともされた敵は、次の番に2回行動する。1体だけなら、自分にともす。大技は、2回出さない", () =>
    {
        const stick = D("a28").pat[1]![0], moth = D("a8").pat.map(x => x[0]), b = meet(["a28", "a8"]); next(b, 99);
        expect(actsOf(b, 0)).toHaveLength(1); expect(actsOf(b, 1).map(a => a.dmg)).toEqual([moth[1], moth[0]]); const h = b.hp[0]!; next(b, 0); expect(h - b.hp[0]!).toBe(stick + moth[0]! + moth[1]!);
        expect(actsOf(b, 1).map(a => a.dmg)).toEqual([moth[2]]);                                             // ともされた番だけ
        const one = meet("a28"); next(one, 99); expect(actsOf(one, 0).map(a => a.dmg)).toEqual([stick, stick]); expect(actsOf(one, 0).filter(a => a.big)).toHaveLength(1);
        next(one, 99); expect(actsOf(one, 0)).toHaveLength(1);
    });
    it("かみしめ扉：立っている間、後ろの敵をねらえない。全体攻撃は、とどく", () =>
    {
        const b = meet(["a8", "a3"]); expect(pickFoe(b, 0)).toBe(1); expect(pickFoe(b)).toBe(1);
        hit(b, 3, 0); expect(foeHps(b)).toEqual([D("a8").max, D("a3").max - 3]);
        const all = meet(["a20", "a3"]); use(all, { id: "k25", a: 4 }, 0); const aoe = !!cardDef("k25")?.aoe; if (aoe) expect(foeHps(all)[0]).toBeLessThan(D("a20").max);
        hit(b, 99, 0); expect(pickFoe(b, 0)).toBe(0);
    });
    it("掃除番：はき清める番は、敵みんなの毒・出血・弱体が消え、人の守りが半分になる。予告の数字にも入っている", () =>
    {
        const b = meet(["a26", "a20"]); next(b, 99); b.poison = 3; b.mobs![0]!.weak = 2; b.mobs![0]!.poison = 1; b.enemy.hp = 30; st(b).block = 10;
        const want = previewHits(b, 0), sweep = D("a26").pat[1]![0]; expect(want[0]).toBe(sweep - 5);
        const r = endRound(b, rng); expect(r.damage[0]).toBe(want[0]! + want[1]!); expect(b.poison).toBeUndefined(); expect(b.mobs![0]!.weak).toBeUndefined(); expect(b.enemy.hp).toBe(27);      // 毒は、清める前に1回入る
    });
});

describe("敵の強み：かたい・しぶとい", () =>
{
    it("火食い蛾：どの番も、最初の攻撃を1回だけかわす。2回当たるカードは、2回めが当たる", () =>
    {
        const b = meet("a8"); hit(b, 10); expect(b.enemy.hp).toBe(D("a8").max); expect(b.news).toEqual([{ k: "dodge", i: 0 }]); hit(b, 4); expect(b.enemy.hp).toBe(D("a8").max - 4);
        next(b, 99); use(b, { id: "k1", a: 5 }); expect(b.enemy.hp).toBe(D("a8").max - 9);
        next(b, 99); next(b, 99); hit(b, 9); expect(b.enemy.hp).toBe(D("a8").max - 9);                      // 攻撃されなかった番のあとも、かわせる
        const poison = meet("a8"); poison.poison = 3; next(poison, 99); expect(poison.enemy.hp).toBe(D("a8").max - 3);      // 毒は、かわせない
    });
    it("火食い蛾：1つの番に1回しか攻撃できない人でも、倒せる。かわしただけの番の次は、つかれて、かわせない。当たると、またかわす", () =>
    {
        const max = D("a8").max, b = meet("a8"); hit(b, 5); expect(b.enemy.hp).toBe(max); expect(traitView(b, 0)?.count).toBe("当たる");
        next(b, 99); expect(traitView(b, 0)?.count).toBe("当たる"); next(b, 99); hit(b, 5); expect(b.enemy.hp).toBe(max - 5);      // 攻撃しなかった番をはさんでも、つかれたまま
        next(b, 99); expect(traitView(b, 0)?.count).toBe("かわす"); hit(b, 5); expect(b.enemy.hp).toBe(max - 5);
    });
    it("鍵虫：受けるダメージが半分。1つの番に「攻撃→守り→攻撃」で錠が外れ、3枚めから、まるごと当たる。番が変わると、順番は始めから", () =>
    {
        const max = D("a14").max, b = meet("a14"); hit(b, 6); expect(b.enemy.hp).toBe(max - 3); use(b, { g: 5 }); hit(b, 6); expect(b.enemy.hp).toBe(max - 9); expect(b.news?.[0]?.k).toBe("open");
        next(b, 99); hit(b, 6); expect(b.enemy.hp).toBe(max - 15);                                            // 外れた錠は、もどらない
        const c = meet("a14"); hit(c, 6); hit(c, 6); expect(c.enemy.t?.lock).toBe(1); use(c, { g: 5 }); next(c, 99); expect(c.enemy.t?.lock).toBe(0); hit(c, 6); expect(c.enemy.hp).toBe(max - 9);
    });
    it("留守番よろい：構えるたびに増える守りが、消えずにたまる。守りは、受けた分だけ減る。毒は、守りをぬける", () =>
    {
        const g = D("a12").pat[0]![2]!.g!, b = upTo(meet("a12"), 3); expect(b.enemy.block).toBe(g * 2);
        hit(b, 5); expect(b.enemy.block).toBe(g * 2 - 5); expect(b.enemy.hp).toBe(b.enemy.max); hit(b, g * 2); expect(b.enemy.hp).toBe(b.enemy.max - 5);
        b.poison = 2; b.enemy.block = 9; next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - 7);
    });
    it("石殻やどかり：1回で大きいダメージを受けると、守りを得る。その守りは、次の番の終わりまで残る", () =>
    {
        const { min, g } = T("a23") as { min: number; g: number }, b = meet("a23"); hit(b, min - 1); expect(b.enemy.block).toBeUndefined();
        hit(b, min); expect(b.enemy.block).toBe(g); expect(b.enemy.hp).toBe(b.enemy.max - min * 2 + 1); next(b, 99); expect(b.enemy.block).toBe(g); next(b, 99); expect(b.enemy.block).toBeUndefined();
    });
    it("よろい百足：1つの番に減る体力は、決まった量まで。次の番には、また減る。毒も数える", () =>
    {
        const n = T("a24").n!, b = meet("a24"); hit(b, n + 10); expect(b.enemy.hp).toBe(b.enemy.max - n); hit(b, 5); expect(b.enemy.hp).toBe(b.enemy.max - n); expect(b.news?.[0]?.k).toBe("cap");
        b.poison = 3; next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - n); hit(b, 4); expect(b.enemy.hp).toBe(b.enemy.max - n - 4);
    });
    it("さかさ蝙蝠：天井にいる番は半分、降りてくる番は1.5倍", () =>
    {
        const b = meet("a22"); hit(b, 6); expect(b.enemy.hp).toBe(b.enemy.max - 3); next(b, 99); hit(b, 6); expect(b.enemy.hp).toBe(b.enemy.max - 12);
    });
    it("こけ玉：半分になると、残った体力のまま、2体に分かれる。毒は1体めに残る。大きな一撃で飛びこえれば、小さいうちに分かれる", () =>
    {
        const b = meet("a16"), half = D("a16").max / 2; b.poison = 2; hit(b, half - 1); expect(foeCount(b)).toBe(1); hit(b, 1);
        expect(foeHps(b)).toEqual([half, half]); expect(b.enemy.id).toBe("a16b"); expect([b.enemy.name, b.mobs![0]!.name]).toEqual(["小こけ玉Ａ", "小こけ玉Ｂ"]); expect(b.poison).toBe(2); expect(b.news?.map(x => x.k)).toEqual(["split"]);
        expect(dmgOf(b, 1)).toEqual([D("a16b").pat[0]![0]]);
        const big = meet("a16"); hit(big, D("a16").max - 4); expect(foeHps(big)).toEqual([4, 4]);
        const kill = meet("a16"); hit(kill, 99); expect(defeated(kill)).toBe(true); expect(foeCount(kill)).toBe(1);
    });
    it("こけむし像：番の終わりに、その番に受けた傷の半分がもどる", () =>
    {
        const b = meet("a19"); hit(b, 11); next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - 6); next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - 6);      // 前の番の傷は、もう治らない
    });
});

describe("敵の強み：手数・しかえし", () =>
{
    it("はさみ床：口を開けている番に当てると、1回ごとにかまれる（守りで減り、これだけでは倒れない）。閉じた番は、守りがある", () =>
    {
        const n = T("a2").dmg!, b = meet("a2"); use(b, { id: "k1", a: 5 }); expect(b.hp[0]).toBe(40 - n * 2); st(b).block = 1; hit(b, 3); expect(b.hp[0]).toBe(40 - n * 3 + 1);
        b.hp[0] = 2; st(b).block = 0; hit(b, 3); expect(b.hp[0]).toBe(1); expect(b.down).toEqual([]);
        next(b, 99); expect(b.enemy.block).toBe(D("a2").pat[0]![2]!.g); const h = b.hp[0]!; hit(b, 3); expect(b.hp[0]).toBe(h); next(b, 99); expect(b.enemy.block).toBeUndefined();
    });
    it("がれき組み：体力が減るほど、攻撃の回数が増える。いちばん細かい段が、大技", () =>
    {
        const b = meet("a5"), [two, four] = T("a5").more!; expect(actsOf(b, 0)[0]).toMatchObject({ dmg: D("a5").pat[0]![0], n: 1, big: false });
        b.enemy.hp = Math.floor(b.enemy.max * 2 / 3); expect(actsOf(b, 0)[0]).toMatchObject({ dmg: two!.dmg, n: two!.n, name: two!.name, big: false });
        b.enemy.hp = Math.floor(b.enemy.max / 3); expect(actsOf(b, 0)[0]).toMatchObject({ dmg: four!.dmg, n: four!.n, name: D("a5").skill!.name, big: true });
    });
    it("燭台ぐも：火の数だけ当てる。攻撃1回で1つ消え、次の番にもどる（上限まで）", () =>
    {
        const { n, back } = T("a9") as { n: number; back: number }, b = meet("a9"), one = D("a9").pat[0]![0]; expect(actsOf(b, 0)[0]).toMatchObject({ dmg: one, n, big: true });
        use(b, { id: "k1", a: 1 }); expect(actsOf(b, 0)[0]!.n).toBe(n - 2); for (let k = 0; k < 9; k++) hit(b, 1); expect(actsOf(b, 0)[0]).toMatchObject({ rest: true, dmg: 0 });
        next(b, 0); expect(b.hp[0]).toBe(40); expect(actsOf(b, 0)[0]!.n).toBe(back); upTo(b, 6); expect(actsOf(b, 0)[0]!.n).toBe(n);
    });
    it("何回も当てる攻撃：守りは、1つの行動の中では、使った分だけ減る（1回ごとに、まるごとは効かない）", () =>
    {
        const b = meet("a9"), one = D("a9").pat[0]![0], n = T("a9").n!; st(b).block = one * 2; expect(previewHits(b, 0)).toEqual([one * (n - 2)]);
        expect(endRound(b, rng).damage[0]).toBe(one * (n - 2)); expect(b.hp[0]).toBe(40 - one * (n - 2));
    });
    it("何回も当てる攻撃の途中で、反撃で倒れたら、そこで止まる", () =>
    {
        const b = meet("a9"), one = D("a9").pat[0]![0]; b.enemy.hp = 10; b.counter = { 0: 5 }; endRound(b, rng); expect(defeated(b)).toBe(true); expect(b.hp[0]).toBe(40 - one * 2);
    });
    it("ねずみ行列：1回で減るのは1匹まで。残った数だけかじる", () =>
    {
        const n = T("a21").n!, b = meet("a21"), each = b.enemy.max / n, one = D("a21").pat[0]![0]; expect(actsOf(b, 0)[0]).toMatchObject({ dmg: one, n });
        hit(b, 30); expect(b.enemy.hp).toBe(b.enemy.max - each); expect(actsOf(b, 0)[0]!.n).toBe(n - 1); use(b, { id: "k1", a: 9 }); expect(actsOf(b, 0)[0]!.n).toBe(n - 3);
    });
    it("ひび鏡：前の番に受けた、いちばん大きい一撃を返す（下限から上限まで）。はじめの番は、何もしない", () =>
    {
        const max = D("a15").pat[0]![0], min = T("a15").dmg!, b = meet("a15"); expect(actsOf(b, 0)[0]!.rest).toBe(true); hit(b, 4); hit(b, 9); next(b, 0); expect(b.hp[0]).toBe(40); expect(dmgOf(b)).toEqual([9]); expect(traitView(b, 0)?.count).toBe(String(min));
        hit(b, min + 1); expect(dmgOf(b)).toEqual([9]); expect(traitView(b, 0)?.count).toBe(String(min + 1)); next(b, 0); expect(b.hp[0]).toBe(31); expect(dmgOf(b)).toEqual([min + 1]); b.enemy.hp = 40; hit(b, 30); next(b, 99); expect(dmgOf(b)).toEqual([max]);
        next(b, 99); expect(dmgOf(b)).toEqual([min]);                                                              // 1回も攻撃しなくても、下限は返ってくる（安全に居座れない）
    });
    it("ふくれ胞子：倒れるとはじけて、みんなにダメージ（守りで減る。これだけでは倒れない）。ほかの胞子も、続けてはじける", () =>
    {
        const n = T("a17").dmg!, b = meet(["a17", "a20", "a17"]); b.mobs![1]!.hp = 5; st(b).block = 3; hit(b, 99, 0);
        expect(b.hp[0]).toBe(40 - (n - 3) * 2); expect(foeHps(b)).toEqual([0, D("a20").max - n * 2, 0]);
        const low = meet("a17"); low.hp[0] = 4; hit(low, 99); expect(low.hp[0]).toBe(1); expect(defeated(low)).toBe(true);
    });
});

describe("敵の強み：じゃま・きまりを変える", () =>
{
    it("壁の寝顔：はじめは眠っていて何もしない。1つの番に3回当てると起きる（起きた番は、まだ動かない）", () =>
    {
        const { turns, hits } = T("a4") as { turns: number; hits: number }, dmg = D("a4").pat[0]![0], b = meet("a4");
        for (let k = 0; k < turns; k++) { expect(actsOf(b, 0)[0]!.rest, "番" + b.turn).toBe(true); for (let h = 1; h < hits; h++) hit(b, 1); next(b, 0); } expect(b.hp[0]).toBe(40); expect(dmgOf(b)).toEqual([dmg]);
        const c = meet("a4"); for (let h = 0; h < hits; h++) hit(c, 1); expect(c.enemy.t?.sleep).toBe(0); expect(actsOf(c, 0)[0]!.name).toBe(T("a4").stirName); next(c, 0); expect(c.hp[0]).toBe(40); expect(dmgOf(c)).toEqual([dmg]);
    });
    it("すすけ坊主：けむりをはいた次の番は、敵みんなの次の行動が見えない", () =>
    {
        const b = meet(["a10", "a20"]); expect(hiddenNow(b)).toBe(false); next(b, 99); expect(hiddenNow(b)).toBe(true); next(b, 99); expect(hiddenNow(b)).toBe(false); next(b, 99); expect(hiddenNow(b)).toBe(true); hit(b, 99, 0); expect(hiddenNow(b)).toBe(false);
    });
    it("腹ぺこ箱：番の終わりに、残った手札を1枚食べて回復する。残っていなければ、食べない。倒すと、カードがもどる", () =>
    {
        const heal = T("a11").heal!, b = meet("a11"), all = (): number => { const s = st(b); return s.hand.length + s.draw.length + s.disc.length + (s.spent?.length ?? 0); };
        hit(b, 20); const n = all(); st(b).hand = [{ a: 6, g: 0, n: 0 }, ...st(b).hand.slice(1)]; next(b, 99); expect(b.enemy.ate).toEqual([{ p: 0, c: { a: 6, g: 0, n: 0 } }]); expect(all()).toBe(n - 1); expect(b.enemy.hp).toBe(b.enemy.max - 20 + heal);
        next(b, 99); st(b).hand = []; const m = all(); next(b, 99); expect(b.enemy.ate).toHaveLength(1); expect(all()).toBe(m);
        hit(b, 99); expect(b.enemy.ate).toBeUndefined(); expect(st(b).disc).toContainEqual({ a: 6, g: 0, n: 0 });
    });
    it("腹ぺこ箱：さいごの攻撃カードは、食べない（食べられると、倒してカードを取りもどせなくなる）。ほかのカードを食べる", () =>
    {
        const only = { a: 45, g: 0, n: 3 }, b = meet("a11"), s = st(b); s.draw = []; s.disc = []; delete s.spent; s.hand = [only, { a: 0, g: 5, n: 0 }]; next(b, 99);
        expect(b.enemy.ate).toEqual([{ p: 0, c: { a: 0, g: 5, n: 0 } }]);
        const alone = meet("a11"), q = st(alone); q.draw = []; q.disc = []; delete q.spent; q.hand = [only]; hit(alone, 20); const hp = alone.enemy.hp; q.hand = [only]; delete q.spent; q.disc = []; next(alone, 99);
        expect(alone.enemy.ate).toBeUndefined(); expect(alone.enemy.hp).toBe(hp);                                     // 食べなければ、回復もしない
    });
    it("ほどけ縄：守りをぬけるたびに、次の番の手札が1枚減る（上限まで）。守りきれば、しばられない", () =>
    {
        const b = meet("a13"); next(b, 0); expect(st(b).hand).toHaveLength(3); next(b, 0); expect(st(b).hand).toHaveLength(4); next(b, D("a13").pat[0]![0]); expect(st(b).hand).toHaveLength(4); next(b, 99); expect(st(b).hand).toHaveLength(5);      // 1回分だけ守ると、1枚だけ減る
        const two = meet(["a13", "a13"]); next(two, 0); expect(st(two).hand).toHaveLength(5 - D("a13").pat[0]![2]!.fx!.max!);
    });
    it("笑いだけ：じゃまな札が山札に入る。引くとエネルギーが減り、出せず、合成もできない", () =>
    {
        const b = meet("a18"), junk = junkCard(); endRound(b, rng); expect(st(b).draw.concat(st(b).hand).filter(c => c.id === junk.id)).toHaveLength(1);
        st(b).draw = [{ ...junk }, ...Array.from({ length: 4 }, () => ({ a: 6, g: 0, n: 0 }))]; st(b).hand = []; beginRound(b, rng, {}); expect(st(b).energy).toBe(2); const at = st(b).hand.findIndex(c => c.id === junk.id);
        expect(playCard(b, 0, at, rng)).toBe(false); st(b).hand.push({ ...junk }); expect(mergeInHand(b, 0, at, st(b).hand.length - 1)).toBe(false); expect(st(b).energy).toBe(2);
        expect(allFoeDefs().length).toBeGreaterThan(30);
    });
    it("のど蛙：つかまれている間、エネルギーが1減る。決まったダメージで放す", () =>
    {
        const n = T("a25").n!, b = meet("a25"); next(b, 99); expect(st(b).energy).toBe(2); expect(b.enemy.t).toMatchObject({ hold: n, who: 0 }); hit(b, n - 1); expect(b.enemy.t?.hold).toBe(1); hit(b, 1); expect(b.enemy.t?.hold).toBe(0); expect(b.enemy.t?.who).toBeUndefined();
        next(b, 99); expect(st(b).energy).toBe(3); next(b, 99); expect(st(b).energy).toBe(2); hit(b, 99); expect(defeated(b)).toBe(true); expect(b.enemy.t?.hold).toBeUndefined();
    });
    it("鍵番：次の番、手札でいちばん数字の大きいカードに鍵がかかる。その番は、使えず、合成もできない。番が終わると外れる", () =>
    {
        const b = meet("a27"); endRound(b, rng); st(b).hand = []; st(b).draw = [{ a: 6, g: 0, n: 0 }, { a: 0, g: 9, n: 0 }, { a: 6, g: 0, n: 0 }, { a: 3, g: 0, n: 0 }, { a: 5, g: 0, n: 0 }]; beginRound(b, rng, {});
        const at = st(b).hand.findIndex(c => c.lock); expect(st(b).hand[at]).toEqual({ a: 0, g: 9, n: 0, lock: true }); expect(st(b).hand.filter(c => c.lock)).toHaveLength(1); expect(playCard(b, 0, at, rng)).toBe(false);
        st(b).hand.push({ a: 0, g: 9, n: 0 }); expect(mergeInHand(b, 0, at, st(b).hand.length - 1)).toBe(false); endRound(b, rng); expect(st(b).disc.some(c => c.lock)).toBe(false); expect(st(b).disc.filter(c => c.g === 9)).toHaveLength(2);
    });
    it("鐘つき番：カードを決まった枚数出すたびに、その番の攻撃が鐘になる。数は、番をまたいで続く", () =>
    {
        const { n, dmg } = T("a29") as { n: number; dmg: number }, low = D("a29").pat[0]![0], b = meet("a29"); for (let k = 0; k < n - 1; k++) use(b, { g: 1 }); expect(dmgOf(b)).toEqual([low]); expect(traitView(b, 0)).toMatchObject({ count: "あと1枚", hot: true });
        next(b, 99); use(b, { g: 1 }); expect(dmgOf(b)).toEqual([dmg]); expect(skillNow(b, 0)?.name).toBe(D("a29").skill!.name); expect(b.news?.[0]?.k).toBe("ring"); next(b, 0); expect(b.hp[0]).toBe(40 - dmg); expect(dmgOf(b)).toEqual([low]);
        const st1 = meet("a29"); for (let k = 0; k < n; k++) use(st1, { g: 1 }); st1.stun = 1; next(st1, 0); expect(st1.hp[0]).toBe(40); expect(dmgOf(st1)).toEqual([dmg]);      // しびれている間は鳴らない。鐘は、次の番へ残る
    });
    it("門番がしら：お触れを守ると弱く、やぶると強い。3つの札が、順に出る", () =>
    {
        const { ok, ng } = T("a30") as { ok: number; ng: number }, b = meet("a30"), now = (): number => dmgOf(b)[0]!;
        expect(traitView(b, 0)?.text).toContain("攻撃のカードは2枚まで"); expect(now()).toBe(ok); hit(b, 1); hit(b, 1); expect(now()).toBe(ok); hit(b, 1); expect(now()).toBe(ng); expect(skillNow(b, 0)?.name).toBe(D("a30").skill!.name);
        next(b, 99); expect(traitView(b, 0)?.text).toContain("守りを10以上"); expect(now()).toBe(ng); st(b).block = 10; expect(now()).toBe(ok);
        next(b, 99); expect(traitView(b, 0)?.text).toContain("エネルギーを1残す"); st(b).energy = 1; expect(now()).toBe(ok); st(b).energy = 0; expect(now()).toBe(ng); next(b, 99); expect(traitView(b, 0)?.text).toContain("攻撃のカードは2枚まで");
    });
});

describe("1階のボス", () =>
{
    function boss(id: string, players = 1): Battle
    {
        const ps = Array.from({ length: players }, (_, p) => p), b = newBossBattle(0, players, ps, D(id));
        for (const p of ps) joinBattle(b, p, starterDeck(), rng, 40);
        beginRound(b, rng, {}); return b;
    }
    it("体力は、人数で変わる。2つの体のボスは、体と首の両方", () =>
    {
        for (const n of [1, 4]) { const b = boss("z12", n); expect(foeHps(b)).toEqual([D("z12").max, D("z12h").max].map(m => Math.floor((m * bossHpPercent(n) + 50) / 100))); expect(bossBody(b).hp).toBe(foeHps(b)[0]! + foeHps(b)[1]!); }
    });
    it("前の戦いで残った体力から始められる。2つの体のボスは、割合で分ける", () =>
    {
        const b = boss("z12"), { max } = bossBody(b); setBossLeft(b, Math.floor(max / 2)); expect(Math.abs(foeHp(b, 0).hp / foeHp(b, 0).max - 0.5)).toBeLessThan(0.02); expect(Math.abs(foeHp(b, 1).hp / foeHp(b, 1).max - 0.5)).toBeLessThan(0.02);
        const one = boss("z13"); setBossLeft(one, 37); expect(one.enemy.hp).toBe(37); setBossLeft(one, 9999); expect(one.enemy.hp).toBe(one.enemy.max);
    });
    it("大あご：口を開けている番は1.5倍。吸いこむと残った手札を飲みこみ、かみ砕くと1枚ごとに強くなって、カードがもどる", () =>
    {
        const b = boss("z11", 2), t = T("z11"), all = (p: number): number => { const s = st(b, p); return s.hand.length + s.draw.length + s.disc.length + (s.spent?.length ?? 0); };
        hit(b, 6); expect(b.enemy.hp).toBe(b.enemy.max - 9); next(b, 99); hit(b, 6); expect(b.enemy.hp).toBe(b.enemy.max - 15); const n = [all(0), all(1)]; expect(skillNow(b, 0)).toBeNull();
        next(b, 99); expect(b.enemy.ate).toHaveLength(2); expect([all(0), all(1)]).toEqual([n[0]! - 1, n[1]! - 1]); expect(dmgOf(b)).toEqual([D("z11").pat[2]![0] + t.n! * 2]); expect(skillNow(b, 0)?.name).toBe("かみ砕く"); expect(intentOf(b, 0).victims).toEqual([0, 1]);
        next(b, 99); expect(b.enemy.ate).toBeUndefined(); expect([all(0), all(1)]).toEqual(n); expect(dmgOf(b)).toEqual([0]);
    });
    it("大あご：半分で、歯ころが2体落ち、舌が体力のいちばん多い人をつかむ。仲間の攻撃で放す（1人のときは、自分で）。倒すと、歯も崩れる", () =>
    {
        const b = boss("z11", 2), hits = T("z11").hits!; b.hp[0] = 20; b.enemy.hp = Math.ceil(b.enemy.max / 2) + 1; hit(b, 4);
        expect(foeCount(b)).toBe(3); expect(foeHp(b, 1)).toMatchObject({ id: "a1", name: "歯ころＡ" }); expect(actsOf(b, 1)[0]!.rest).toBe(true); expect(b.enemy.t).toMatchObject({ who: 1, hold: hits, half: true });
        hit(b, 4, 0, 1); expect(b.enemy.t?.hold).toBe(hits); next(b, 99); expect(st(b, 1).energy).toBe(2); expect(st(b, 0).energy).toBe(3); expect(actsOf(b, 1)[0]!.dmg).toBeGreaterThan(0); b.enemy.hp = 60; hit(b, hits, 0, 0); expect(b.enemy.t?.who).toBeUndefined();
        expect(foeCount(b)).toBe(3); next(b, 99); expect(foeHp(b, 1).id).toBe("a1b"); expect(foeHp(b, 1).t?.minion).toBe(true); expect(bossBody(b).max).toBe(b.enemy.max);
        hit(b, 999, 0); expect(defeated(b)).toBe(true);
        const solo = boss("z11"); solo.enemy.hp = Math.ceil(solo.enemy.max / 2) + 1; hit(solo, 4); expect(solo.enemy.t?.who).toBe(0); hit(solo, hits); expect(solo.enemy.t?.who).toBeUndefined();
    });
    it("首なし騎士：片方だけ倒すと、決まった番のあとに半分の体力でもどる。首がないと、弱い攻撃しかしない。両方倒せば勝ち", () =>
    {
        const b = boss("z12", 2), t = T("z12"); hit(b, 999, 1); expect(foeHp(b, 1).t?.back).toBe(t.back); expect(actsOf(b, 0)).toEqual([expect.objectContaining({ dmg: t.alone!.dmg, name: t.alone!.name, big: false })]); expect(defeated(b)).toBe(false);
        next(b, 99); expect(foeHps(b)[1]).toBe(0); next(b, 99); expect(foeHps(b)[1]).toBe(Math.round(foeHp(b, 1).max / 2)); expect(b.news?.map(x => x.k)).toContain("return");
        hit(b, 999, 0); expect(liveFoes(b)).toEqual([1]); hit(b, 999, 1); expect(defeated(b)).toBe(true);
        const solo = boss("z12"); hit(solo, 999, 1); expect(foeHp(solo, 1).t?.back).toBe(t.backSolo);
    });
    it("首なし騎士：合わせた体力が半分になると、体が2つの技を続けて出す", () =>
    {
        const b = boss("z12", 2); expect(actsOf(b, 0)).toHaveLength(1); foeHp(b, 1).hp = 1; hit(b, foeHp(b, 0).hp - Math.floor(bossBody(b).max / 2) + 1, 0); expect(actsOf(b, 0).map(a => a.dmg)).toEqual(D("z12").pat.map(x => x[0])); expect(actsOf(b, 0).filter(a => a.big)).toHaveLength(1);
    });
    it("かがり火の巨像：どの番も火が1つともり、火の数だけ強くなる。4つそろうと大かがり火（全員・やけど）で、火が消える", () =>
    {
        const b = boss("z13", 2), t = T("z13"), [fist, spark] = D("z13").pat.map(x => x[0]) as [number, number]; expect(b.enemy.t?.fire).toBe(1); expect(dmgOf(b)).toEqual([fist + t.up!]);
        next(b, 10); expect(dmgOf(b)).toEqual([spark + t.upAll! * 2]); upTo(b, 4); expect(b.enemy.t?.fire).toBe(4); expect(actsOf(b, 0)[0]).toMatchObject({ name: t.big!.name, dmg: t.big!.dmg, target: "all", big: true });
        next(b, 0); expect(b.hp[0]).toBe(40 - t.big!.dmg); expect(st(b).ail?.burn).toBe(t.big!.fx!.n); expect(b.enemy.t?.fire).toBe(1);
    });
    it("かがり火の巨像：決まった回数当てるか、決まった量の守りを積むと、火が1つ消える。半分からは、カードを出すたびに体力が1減る", () =>
    {
        const b = boss("z13"), t = T("z13"); upTo(b, 3); expect(b.enemy.t?.fire).toBe(3); for (let k = 0; k < t.hitsBy![0]!; k++) hit(b, 1); expect(b.enemy.t?.fire).toBe(2); use(b, { g: t.guardBy![0]! - 1 }); expect(b.enemy.t?.fire).toBe(2); use(b, { g: 1 }); expect(b.enemy.t?.fire).toBe(1);
        const h = b.hp[0]!; hit(b, b.enemy.hp - Math.floor(b.enemy.max / 2)); expect(b.hp[0]).toBe(h); hit(b, 1); expect(b.hp[0]).toBe(h - 1); b.hp[0] = 1; hit(b, 1); expect(b.hp[0]).toBe(1);
    });
});

describe("だれが出るか", () =>
{
    it("1階のボスは、挑戦ごとに3体のうち1体（どれも同じくらい出る）。同じ挑戦なら、負けて挑み直しても、保存して読み直しても、同じボス", () =>
    {
        const seen: Record<string, number> = {};
        for (let s = 1; s <= 600; s++) { const id = startBossBattle(newRun(s, 1), 0).enemy.id!; seen[id] = (seen[id] ?? 0) + 1; }
        expect(Object.keys(seen).sort()).toEqual(["z11", "z12", "z13"]); for (const n of Object.values(seen)) expect(Math.abs(n - 200)).toBeLessThan(45);
        for (const s of [1, 2, 3, 4, 5])
        {
            const r = newRun(s, 2), id = startBossBattle(r, 0).enemy.id; r.boss = null; r.floor.bossHp = 60; expect(startBossBattle(r, 1).enemy.id).toBe(id);
            const back = parseSave(serialize({ ...r, boss: null })); expect(back.ok && startBossBattle(back.run, 0).enemy.id).toBe(id);
        }
    });
    it("群れ：いつも1体の敵は、1体だけで出て、ほかの敵の群れにも入らない。なかまが要る敵は、必ず2体以上。歯ころは、歯ころどうし", () =>
    {
        const list = enemiesFor(0), many = new Set<string>();
        for (const e of list) for (let s = 1; s <= 40; s++)
        {
            const b = startSoloBattle(newRun(s, 1), 0, true, [], e), ids = Array.from({ length: foeCount(b) }, (_, i) => foeHp(b, i).id!);
            if (e.alone) expect(ids).toEqual([e.id]); else expect(ids.filter(id => D(id).alone)).toEqual([]);
            if (e.pair) expect(ids.length, e.name).toBeGreaterThan(1);
            if (e.pack) expect(ids).toEqual([e.id, e.pack]);
            if (ids.length > 1) many.add(e.id);
        }
        expect(many.size).toBe(list.filter(e => !e.alone).length);
        expect(list.filter(e => e.alone).map(e => e.id)).toEqual(["a16", "a21", "a29", "a30"]); expect(list.filter(e => e.pair).map(e => e.id)).toEqual(["a1", "a3", "a7"]);
    });
    it("使えない札を出そうとすると、理由を言う。手札もエネルギーも変わらない", () =>
    {
        const r = newRun(5, 1); r.picks = {}; const b = startSoloBattle(r, 0, false, [], D("a18")), s = st(b); r.floor.step[0] = "event";
        s.hand = [{ a: 6, g: 0, n: 0, lock: true }, junkCard(), { a: 6, g: 0, n: 0 }]; s.energy = 3;
        const why = (i: number): string => { const x = applyAction(r, 0, { t: "card", i }); return x.ok ? "出せた" : x.reason; };
        expect([0, 1, 2].map(i => cardRefusal(b, 0, i))).toEqual([why(0), why(1), ""]);                       // 画面が先に出すわけと、同じ文
        expect(why(0)).toContain("鍵がかかっている"); expect(why(1)).toContain("くすくす"); expect(s.hand).toHaveLength(3); expect(s.energy).toBe(3); expect(why(2)).toBe("出せた");
        s.hand = [{ a: 6, g: 0, n: 0 }]; s.energy = 0; expect(cardRefusal(b, 0, 0)).toContain("エネルギー"); expect(why(0)).toContain("エネルギー");
        s.energy = 3; s.done = true; expect(cardRefusal(b, 0, 0)).toContain("もう終えている"); expect(cardRefusal(b, 1, 0)).not.toBe("");
    });
    it("最後の敵がはじけたら、減った体力（守りきったら 0）と、わけの文を、結果に入れる。仲間の画面へも届く", () =>
    {
        const dmg = T("a17").dmg!, fight = (block: number, foe = "a17") => { const r = newRun(5, 1), b = startSoloBattle(r, 0, false, [], D(foe)), s = st(b); r.floor.step[0] = "event"; s.hand = [{ a: 6, g: 0, n: 0 }]; s.energy = 3; s.block = block; b.enemy.hp = 1; const hp = b.hp[0]!, x = applyAction(r, 0, { t: "card", i: 0 }); if (!x.ok) throw new Error(x.reason); return { note: x.note, lost: hp - r.members[0]!.hp }; };
        const bare = fight(0), safe = fight(99), other = fight(0, "a5");
        expect(bare.lost).toBe(dmg); expect(bare.note.boom).toBe(dmg); expect(bare.note.msg).toContain("はじけて " + dmg + " ダメージ"); expect(bare.note.log).toContain("はじけて " + dmg + " ダメージ");
        expect(safe.lost).toBe(0); expect(safe.note.boom).toBe(0); expect(safe.note.msg).toContain("守りで防いだ"); expect(other.note.boom).toBeUndefined();
        for (const { note } of [bare, safe, other]) { const m = parseMsg({ v: PROTOCOL_VERSION, t: "state", run: {}, note }); expect(m?.t === "state" ? m.note?.boom : -1).toBe(note.boom); }
    });
});

describe("敵の強み：全体の決まり", () =>
{
    const all = allFoeDefs().filter(e => e.trait);
    it("1階のために作った33体に、強みが1つずつある。名前と説明があり、説明の {数} は、全部いまの数に置きかわる", () =>
    {
        expect(all).toHaveLength(34);                                                                          // ふつうの敵30体と、ボス3体（首なし騎士は、体と首の2つ）
        for (const e of all) { const v = traitView(meet(e.id), 0)!; expect(v.name.length, e.id).toBeGreaterThan(0); expect(v.name.length, e.id).toBeLessThanOrEqual(8); expect(v.text, e.id).not.toMatch(/[{}]|undefined|NaN/); expect(v.text, e.id).toMatch(/。$/); expect(v.count ?? "", e.id).not.toMatch(/undefined|NaN/); }
    });
    it("強みの状態は、ただのデータ：JSON にして読み直しても、続きが同じになる", () =>
    {
        for (const e of all)
        {
            const run = (cut: boolean): string => { let b = meet(e.id, 2); const r = new Rng(5); for (let k = 0; k < 8 && !defeated(b); k++) { hit(b, 5); hit(b, 7, 0, 1); if (defeated(b)) break; for (const p of b.ps) { b.hp[p] = 40; st(b, p).block = 6; } endRound(b, r); if (cut) b = JSON.parse(JSON.stringify(b)) as Battle; beginRound(b, r, {}); } return JSON.stringify([foeHps(b), b.hp, b.enemy.t, dmgOf(b)]); };
            const shuffle = rng.state, a = run(false); rng.state = shuffle; expect(run(true), e.id).toBe(a);
        }
    });
    it("予告（previewHits）は、どの敵の、どの番でも、実際に受けるダメージと同じ", () =>
    {
        for (const e of all) { const b = meet(e.id); for (let k = 0; k < 9 && !defeated(b); k++) { hit(b, 4); if (defeated(b)) break; b.hp[0] = 40; st(b).block = 7; const want = previewHits(b, 0).reduce((n, x) => n + x, 0); expect(endRound(b, rng).damage[0] ?? 0, e.id + " " + b.turn).toBe(want); if (!defeated(b)) beginRound(b, rng, {}); } }
    });
    describe("召喚獣の番の予告（previewPets。画面が、霊の向かう先と数字に使う）", () =>
    {
        const pets = (b: Battle, ...atk: number[]): Battle => { for (const a of atk) addSummon(b, 0, { name: "大鷲", a, turns: 9 }); return b; };
        it("かわす・守り・半分・通せんぼを入れた、本当に減る数。もとの戦いは変えない", () =>
        {
            const moth = pets(meet("a8"), 10, 10), was = JSON.stringify(moth); expect(previewPets(moth)).toEqual({ hits: [{ i: 0, n: 0, miss: true }, { i: 0, n: 10 }], won: false }); expect(JSON.stringify(moth)).toBe(was);
            const knight = pets(upTo(meet("a12"), 2), 3, 9), g = knight.enemy.block!; expect(previewPets(knight).hits).toEqual([{ i: 0, n: 0 }, { i: 0, n: 12 - g }]);
            expect(previewPets(pets(meet("a14"), 10)).hits).toEqual([{ i: 0, n: 5 }]);
            expect(previewPets(pets(meet(["a8", "a3"]), 4)).hits).toEqual([{ i: 1, n: 4 }]);                                  // かみしめ扉が、前の敵をかばう
        });
        it("毒が先に入る。倒したら次の敵へ向かい、みんな倒れたあとの獣は、攻撃しない", () =>
        {
            const b = pets(meet(["a20", "a7"]), 10, 99, 99); b.enemy.hp = 12; b.poison = 5;
            expect(previewPets(b)).toEqual({ hits: [{ i: 0, n: 10 }, { i: 1, n: 99 }], won: true });
            b.enemy.hp = 5; expect(previewPets(b).hits.map(x => x.i)).toEqual([1, 1]);                                 // 毒で倒れた敵は、とばす
            b.mobs![0]!.hp = 0; expect(previewPets(b)).toEqual({ hits: [], won: false });                                    // 毒だけで勝つときは、獣の攻撃は無い
        });
        it("どの敵でも、「勝つ」という予告と、かわされた数が、番の終わりに本当に起きることと同じ", () =>
        {
            for (const e of all)
            {
                const b = pets(meet(e.id), 7, 5); let wins = 0;
                for (let k = 0; k < 40 && !defeated(b); k++)
                {
                    b.hp[0] = 40; st(b).block = 60; const want = previewPets(b), r = endRound(b, rng); wins += Number(want.won);
                    if (want.won) { expect(defeated(b), e.id).toBe(true); expect(r.damage, e.id).toEqual({}); }              // 敵が行動する前に、戦いが終わる
                    if (!want.won && defeated(b)) expect(["melt"], e.id).toContain(e.trait!.k);                              // 獣のほかで倒れるのは、自分でとける敵だけ
                    expect((b.news ?? []).filter(x => x.k === "dodge").length, e.id).toBe(want.hits.filter(x => x.miss).length);
                    if (!defeated(b)) beginRound(b, rng, {});
                }
                expect(wins, e.id).toBeLessThanOrEqual(1);
            }
        });
    });
    it("大技は、ほかの敵の大技と、同じ番に重ならない（どの2体・3体でも。何回か当てながら戦う）", () =>
    {
        const list = all.filter(e => !e.alone && !["jaw", "duo", "head", "fires"].includes(e.trait!.k)); let seed = 1;
        for (const x of list) for (const y of list) for (const team of [[x, y], [x, y, list[(seed = seed * 7 % 31) % list.length]!]])
        {
            const b = meet(team.map(e => e.id));
            for (let k = 0; k < 8 && !defeated(b); k++) { const n = liveFoes(b).filter(i => skillNow(b, i) !== null).length; expect(n, team.map(e => e.name).join("・") + " " + b.turn).toBeLessThanOrEqual(1); hit(b, 2, k % team.length); b.hp[0] = 40; if (!defeated(b)) next(b, 50); }
        }
    });
});
