// 2階（あばらの通路）の敵の強み（src/core/traits2.ts）。1体ずつ、説明（data/enemies.json の trait.text）どおりに働くかを確かめる。
// 数字は、強さの調整で変わるので、できるだけデータから読む
import { describe, expect, it } from "vitest";
import {
    type Battle, type Card, type Note, type Run, PROTOCOL_VERSION, actsOf, applyAction, barsOf, canPay, cardDef, cardRefusal, cardStop, cagedOf, coinNow, defeated, enemiesFor, endRound, foeCount, foeHp, foeHps, goalOf, intentOf, isCaged, junkCard, liveFoes, mateOf, mergeInHand, newRun, orbOf, parseAction, parseMsg, parseSave,
    previewHits, roadOf, serialize, setBossLeft, settleCoin, skillNow, startBossBattle, startSoloBattle, traitView,
} from "../../src/core";
import { D, T, boss, dmgOf, hit, meet, next, news, rng, st, upTo, use } from "./meet";

const name = (b: Battle, i = 0): string => actsOf(b, i)[0]!.name;
const card = (a: number, g = 0, more: Partial<Card> = {}): Card => ({ a, g, n: 0, ...more });
/** 敵 i の、前の体力との差を返す */
const lose = (b: Battle, i: number, f: () => void): number => { const h = foeHp(b, i).hp; f(); return h - foeHp(b, i).hp; };
/** 1人の、本物の戦い（操作は applyAction で行う） */
function fight(id: string, players = 1): { r: Run; b: Battle }
{
    const r = newRun(5, players); r.floorIndex = 1; r.picks = {};
    const b = startSoloBattle(r, 0, false, [], D(id)); r.floor.step[0] = "event";
    return { r, b };
}

describe("2階の敵の強み：手を読む・ためる", () =>
{
    it("骨じゃんけん：見えている手に勝つと、攻撃は失敗し、次の番だけ、受けるダメージが1.5倍になる。前の番の守りでは、勝てない", () =>
    {
        const b = meet("b1"), t = T("b1"), [rock, , paper] = t.need!; expect(dmgOf(b)).toEqual([D("b1").pat[0]![0]]); expect(traitView(b, 0)!.text).toContain(rock!.text);
        use(b, { g: rock!.n - 1 }); expect(name(b)).toBe("グー"); use(b, { g: 1 }); expect(actsOf(b, 0)[0]).toMatchObject({ name: t.restName, dmg: 0, big: false }); expect(traitView(b, 0)!.count).toBe("勝ち！");
        next(b); expect(b.hp[0]).toBe(40); expect(b.turn).toBe(2); expect(lose(b, 0, () => hit(b, 10))).toBe(15); expect(lose(b, 0, () => hit(b, 10))).toBe(15); expect(name(b)).toBe("チョキ"); hit(b, 2); expect(name(b)).toBe(t.restName);      // 3枚で勝ち
        next(b, 0); expect(name(b)).toBe("パー"); for (let k = 0; k < paper!.n; k++) { expect(name(b)).toBe("パー"); hit(b, 4); } expect(name(b)).toBe(t.restName);
        next(b, 99); expect(name(b)).toBe("グー"); next(b, 0); expect(b.hp[0]).toBe(40 - D("b1").pat[0]![0]); expect(lose(b, 0, () => hit(b, 10))).toBe(10);
    });
    it("せぼね蛇：攻撃するたびに、次の攻撃が増える。1つの番に決まったダメージを当てると、ほどけて、はじめにもどる", () =>
    {
        const b = meet("b3"), t = T("b3"), first = D("b3").pat[0]![0], up = t.up!; expect(dmgOf(b)).toEqual([first]);
        next(b, 99); next(b, 99); expect(dmgOf(b)).toEqual([first + up * 2]); expect(skillNow(b, 0)?.name).toBe(first + up * 2 >= D("b3").skill!.min! ? D("b3").skill!.name : undefined);
        hit(b, t.min! - 1); expect(dmgOf(b)).toEqual([first + up * 2]); hit(b, 1); expect(news(b)).toContain("loose"); expect(dmgOf(b)).toEqual([first]);
        next(b, 99); expect(dmgOf(b)).toEqual([first + up]);
    });
    it("骨笛ふき：音が3つそろうと、次の番はカードを1枚しか出せず、強い一節が来る。けずるたびに、音が1つ消える。守っても、眠くなる", () =>
    {
        const b = meet("b5"), t = T("b5"); next(b, 99); next(b, 99); expect(b.enemy.t?.lv).toBe(2); expect(actsOf(b, 0)[0]!.fx).toEqual(t.fx);
        hit(b, t.min!); expect(b.enemy.t?.lv).toBe(1); expect(news(b)).toContain("hush"); expect(actsOf(b, 0)[0]!.fx).toBeUndefined();
        next(b, 99); next(b, 99); expect(st(b).ail?.lull).toBe(1); expect(dmgOf(b)).toEqual([t.dmg]); expect(skillNow(b, 0)?.name).toBe(D("b5").skill!.name);
        expect(cardStop(b, 0, card(5))).toBeNull(); hit(b, 1); expect(cardStop(b, 0, card(5))).toBe("lull"); expect(hit(b, 1)).toBe(false);
        next(b, 99); expect(st(b).ail?.lull).toBeUndefined(); expect(hit(b, 1)).toBe(true); expect(b.enemy.t?.lv ?? 0).toBe(0); expect(dmgOf(b)).toEqual([D("b5").pat[0]![0]]);
    });
    it("息ぶくろ：吸う番に受けたダメージの半分だけ、次の「はく」攻撃が強くなる（上限まで）。はく番に攻めても、増えない", () =>
    {
        const b = meet("b6"), t = T("b6"), blow = D("b6").pat[1]![0]; expect(dmgOf(b)).toEqual([0]); hit(b, 21); expect(traitView(b, 0)!.count).toBe("攻撃＋10"); next(b, 99); expect(dmgOf(b)).toEqual([blow + 10]);
        hit(b, 30); expect(dmgOf(b)).toEqual([blow + 10]); next(b, 99); expect(dmgOf(b)).toEqual([0]); b.enemy.hp = 999; hit(b, 500); next(b, 99); expect(dmgOf(b)).toEqual([blow + t.n!]);
    });
    it("肺の花：使い残したエネルギー1つごとに、回復して、攻撃が増える。使いきれば、何も起きない", () =>
    {
        const b = meet("b10"), t = T("b10"), [big, whip] = D("b10").pat.map(x => x[0]); hit(b, 50); st(b).energy = 0; next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - 50); expect(dmgOf(b)).toEqual([whip]);
        st(b).energy = 2; next(b, 99); expect(b.enemy.hp).toBe(b.enemy.max - 50 + t.heal! * 2); expect(dmgOf(b)).toEqual([big! + t.up! * 2]);
    });
    it("骨玉ころがし：玉は転がすたびに大きくなり、3番めに、玉の体力の分だけぶつけてくる。けずれば小さく、壊せばぶつけられない。玉だけ残っても、勝ち", () =>
    {
        const b = meet("b14"), t = T("b14"), k = orbOf(b)!; expect(foeHp(b, k).hp).toBe(t.up); expect(actsOf(b, k)[0]!.rest).toBe(true);
        next(b, 99); expect(foeHp(b, k).hp).toBe(t.up! * 2); next(b, 99); expect(foeHp(b, k).hp).toBe(t.n); expect(dmgOf(b)).toEqual([t.n]); expect(skillNow(b, 0)?.name).toBe(D("b14").skill!.name);
        hit(b, t.n! - 5, k); expect(dmgOf(b)).toEqual([5]); next(b, 0); expect(b.hp[0]).toBe(35); expect(foeHp(b, k).hp).toBe(t.up);
        next(b, 99); next(b, 99); hit(b, 99, k); expect(defeated(b)).toBe(false); expect(actsOf(b, 0)[0]).toMatchObject({ dmg: 0, name: t.restName }); foeHp(b, k).poison = 9; next(b, 0); expect(b.hp[0]).toBe(35); expect(liveFoes(b)).toEqual([0]); next(b, 99); expect(foeHp(b, k)).toMatchObject({ hp: t.up }); expect(foeHp(b, k).poison).toBeUndefined();      // 次に転がすときは、新しい玉
        hit(b, 999, 0); expect(defeated(b)).toBe(true); expect(foeCount(b)).toBe(2);
    });
    it("牙いのしし：走るほど強い。1つの番に決まったダメージを当てると、ころんで動けず、はじめから。続けては、ころばない", () =>
    {
        const b = meet("b26"), t = T("b26"), run = D("b26").pat.map(x => x[0]); next(b, 99); expect(dmgOf(b)).toEqual([run[1]]);
        hit(b, t.min! - 1); expect(dmgOf(b)).toEqual([run[1]]); hit(b, 1); expect(news(b)).toContain("trip"); expect(actsOf(b, 0)[0]).toMatchObject({ dmg: 0, name: t.restName });
        next(b, 0); expect(b.hp[0]).toBe(40); expect(dmgOf(b)).toEqual([run[0]]); b.enemy.hp = 80; hit(b, t.min!); expect(dmgOf(b)).toEqual([run[0]]); next(b, 99); expect(dmgOf(b)).toEqual([run[1]]); hit(b, t.min!); expect(name(b)).toBe(t.restName);
    });
});

describe("2階の敵の強み：しぶとい・すりぬける", () =>
{
    it("組みなおし骨：倒しても骨の山になり、決まった番のあとに半分の体力で起き上がる。骨の山まで壊すと、終わり", () =>
    {
        const b = meet("b2"), t = T("b2"), max = D("b2").max; hit(b, 999); expect(b.enemy).toMatchObject({ id: t.to, hp: D(t.to!).max }); expect(defeated(b)).toBe(false); expect(news(b)).toContain("heap"); expect(actsOf(b, 0)[0]!.rest).toBe(true);
        next(b, 0); expect(b.enemy.id).toBe(t.to); next(b, 0); expect(b.enemy).toMatchObject({ id: "b2", hp: max / 2, max: max / 2 }); expect(b.hp[0]).toBe(40); expect(dmgOf(b)).toEqual([D("b2").pat[0]![0] * 2]);      // でたらめに打つ：2回
        hit(b, 999); expect(b.enemy.id).toBe(t.to); hit(b, 999); expect(defeated(b)).toBe(true);
        const two = meet(["b2", "b3"]); hit(two, 999, 0); hit(two, 999, 0); expect(liveFoes(two)).toEqual([1]);                 // 群れのときも、骨の山まで壊せば、もう起きない
    });
    it("胞子かぶり：ほかの敵と、受けたダメージを半分ずつ分け合う。1体だけのときは、小さなきのこが生えてつながる（1回だけ）", () =>
    {
        const b = meet(["b7", "b3"]); expect(mateOf(b, 0)).toBe(1); expect(mateOf(b, 1)).toBe(0); hit(b, 11, 0); expect([b.enemy.max - b.enemy.hp, foeHp(b, 1).max - foeHp(b, 1).hp]).toEqual([6, 5]);
        hit(b, 10, 1); expect([b.enemy.max - b.enemy.hp, foeHp(b, 1).max - foeHp(b, 1).hp]).toEqual([11, 10]);
        const one = meet("b7"), kid = T("b7").to!; expect(foeCount(one)).toBe(2); expect(foeHp(one, 1)).toMatchObject({ id: kid, hp: D(kid).max }); hit(one, D(kid).max * 2, 0); expect(foeHps(one)).toEqual([one.enemy.max - D(kid).max, 0]);
        expect(mateOf(one, 0)).toBeUndefined(); next(one, 99); expect(foeCount(one)).toBe(2); expect(lose(one, 0, () => hit(one, 10))).toBe(10);
        const end = meet("b7"); foeHp(end, 0).hp = 3; hit(end, 10, 0); expect(defeated(end)).toBe(true);                         // 胞子かぶりが倒れると、きのこも枯れる
    });
    it("白い息：決まった数より小さいダメージは、すりぬけて1しか当たらない。毒は、そのまま", () =>
    {
        const b = meet("b8"), t = T("b8"); expect(lose(b, 0, () => hit(b, t.n! - 1))).toBe(t.dmg); expect(news(b)).toContain("pass"); expect(lose(b, 0, () => hit(b, t.n!))).toBe(t.n); b.poison = 4; expect(lose(b, 0, () => { next(b, 99); })).toBe(4);
    });
    it("胞子ひつじ：わたがある間、ダメージが半分。1回当たるたびに1つ取れる。植えると、もどる（上限まで）", () =>
    {
        const b = meet("b9"), t = T("b9"); expect(lose(b, 0, () => hit(b, 10))).toBe(5); expect(b.enemy.t?.lv).toBe(t.n! - 1); for (let k = 1; k < t.n!; k++) hit(b, 1); expect(b.enemy.t?.lv).toBe(0); expect(lose(b, 0, () => hit(b, 10))).toBe(10);
        next(b, 99); next(b, 99); expect(name(b)).toBe("わたを植える"); next(b, 99); expect(b.enemy.t?.lv).toBe(t.back); expect(lose(b, 0, () => hit(b, 10))).toBe(5);
    });
    it("骨髄すすり：守りをぬけて当たった分だけ、体力と上限が増える。守りきれば、増えない", () =>
    {
        const b = meet("b11"), max = b.enemy.max, bite = D("b11").pat[0]![0] * 2; hit(b, 10); next(b, 99); expect([b.enemy.hp, b.enemy.max]).toEqual([max - 10, max]); next(b, 0); expect([b.enemy.hp, b.enemy.max]).toEqual([max - 10 + bite, max + bite]);
    });
    it("ねむりまゆ：決まった番だけ眠っていて何もしない。そのあと、残った体力のまま、大蛾になる", () =>
    {
        const b = meet("b13"), t = T("b13"); hit(b, 30); for (let k = 0; k < t.turns!; k++) { expect(actsOf(b, 0)[0]).toMatchObject({ rest: true, name: t.restName }); expect(b.enemy.id).toBe("b13"); next(b, 0); }
        expect(b.hp[0]).toBe(40); expect(b.enemy).toMatchObject({ id: t.to, name: D(t.to!).name, hp: D("b13").max - 30, max: D("b13").max }); expect(news(b)).toContain("hatch"); expect(dmgOf(b)).toEqual([D(t.to!).pat[0]![0] * 2]); expect(skillNow(b, 0)?.name).toBe(D(t.to!).skill!.name);
    });
    it("帰らずの盾持ち：番の始まりに、敵みんなに守りを配る。2体いても、重ならない。毒と出血は、ぬける", () =>
    {
        const g = T("b16").g!, b = meet(["b16", "b3", "b16"]); expect([0, 1, 2].map(i => foeHp(b, i).block)).toEqual([g, g, g]); expect(lose(b, 1, () => hit(b, g + 3, 1))).toBe(3); foeHp(b, 1).poison = 2; expect(lose(b, 1, () => { next(b, 99); })).toBe(2); expect(foeHp(b, 1).block).toBe(g);
    });
    it("灯角の鹿：体力が0になっても、灯が残っていれば、灯を1つ消して、体力1で立ち上がる", () =>
    {
        const b = meet("b28"), n = T("b28").n!; for (let k = 0; k < n; k++) { hit(b, 999); expect([b.enemy.hp, b.enemy.t?.lv]).toEqual([1, n - 1 - k]); expect(news(b)).toContain("stand"); } hit(b, 1); expect(defeated(b)).toBe(true);
        const many = meet("b28"); many.enemy.hp = 1; many.poison = 3; next(many, 99); expect(many.enemy.hp).toBe(1); expect(many.enemy.t?.lv).toBe(n - 1);                                                                                       // 毒でも、灯が1つ消える
    });
    it("どくろ亀：受けるダメージが、はじめは大きく減る。1番ごとに弱まり、やがて無くなる。1は、必ず当たる", () =>
    {
        const b = meet("b29"), t = T("b29"); for (let k = 0; k * t.up! <= t.n! + 2; k++) { expect(lose(b, 0, () => hit(b, 12))).toBe(12 - Math.max(0, t.n! - t.up! * k)); expect(lose(b, 0, () => hit(b, 1))).toBe(1); b.enemy.hp = b.enemy.max; next(b, 99); }
        expect(traitView(b, 0)!.count).toBe("やわらかい");
    });
});

describe("2階の敵の強み：手札にいたずら", () =>
{
    it("糸まき虫：糸をかけた次の番、手札の2枚がつながる。片方を使うと、もう片方は捨て札へ。2枚どうしを合成すると、ほどける。番が終わると、外れる", () =>
    {
        const b = meet("b12"); expect(st(b).hand.some(c => c.tie)).toBe(false); next(b, 99); const tied = (): number[] => st(b).hand.flatMap((c, i) => (c.tie ? [i] : [])); expect(tied()).toHaveLength(2); expect(news(b)).toContain("tie");
        const [x, y] = tied() as [number, number], other = { ...st(b).hand[y]! }, n = st(b).hand.length, d = st(b).disc.length; st(b).energy = 5; expect(applyPlay(b, x)).toBe(true); expect(st(b).hand).toHaveLength(n - 2); expect(st(b).disc.length).toBeGreaterThan(d);
        delete other.tie; expect(st(b).disc).toContainEqual(other); expect(news(b)).toContain("cut"); expect(tied()).toEqual([]);
        next(b, 99); expect(tied()).toEqual([]); next(b, 99); expect(tied()).toHaveLength(2); st(b).hand = [card(6, 0, { tie: 1 }), card(6, 0, { tie: 1 }), card(0, 5)]; st(b).energy = 5; expect(mergeInHand(b, 0, 0, 1)).toBe(true); expect(st(b).hand).toHaveLength(2); expect(tied()).toEqual([]);
        st(b).hand = [card(6, 0, { tie: 1 }), card(0, 5, { tie: 1 }), card(6)]; expect(mergeInHand(b, 0, 0, 2)).toBe(true); expect(st(b).hand).toHaveLength(1);                                                                             // 片方だけを合成すると、もう片方は捨て札へ
        st(b).hand = [card(6, 0, { tie: 1 }), card(0, 5, { tie: 1 })]; next(b, 99); expect([...st(b).disc, ...st(b).draw, ...st(b).hand].some(c => c.tie && c.tie !== 1)).toBe(false); expect([...st(b).disc, ...st(b).draw].some(c => c.tie)).toBe(false);
    });
    it("帰らずの地図師：番の始めに、いちばん強いカードを山札の底へもどし、1枚引く。手札のさいごの攻撃は、取らない", () =>
    {
        const b = meet("b19"), total = (): number => st(b).hand.length + st(b).draw.length + st(b).disc.length, n = total();
        st(b).draw = [card(1), card(1), card(1), card(20), card(2), card(3), card(4), card(5)]; st(b).disc = []; st(b).hand = []; next(b, 99); expect(news(b)).toContain("lost"); expect(st(b).hand.map(c => c.a).sort()).toEqual([1, 2, 3, 4, 5]); expect(st(b).draw[0]).toEqual(card(20)); expect(n).toBeGreaterThan(0);
        const few = meet("b19"); st(few).draw = [card(1), card(1), card(0, 5), card(0, 5), card(0, 9), card(0, 5), card(30)]; st(few).disc = []; st(few).hand = []; next(few, 99); expect(st(few).hand.some(c => c.a === 30)).toBe(true); expect(st(few).draw[0]).toEqual(card(0, 9));
    });
    it("墓石しょい：名を刻む番に、最後に出したカードと同じ名前のカードは、次の番に使えない。合成して名前が変われば、使える", () =>
    {
        const { r, b } = fight("b21"); st(b).hand = [card(6), card(0, 5)]; st(b).energy = 3; expect(applyAction(r, 0, { t: "card", i: 1 }).ok).toBe(true); st(b).block = 99; expect(applyAction(r, 0, { t: "end" }).ok).toBe(true);
        st(b).hand = [card(6), card(0, 5), card(0, 5), card(0, 9, { n: 1 })]; st(b).energy = 3; expect(st(b).hand.map(c => cardStop(b, 0, c))).toEqual([null, "name", "name", null]); const no = applyAction(r, 0, { t: "card", i: 1 }); expect(no.ok ? "" : no.reason).toContain("名前を刻まれた"); expect(cardRefusal(b, 0, 1)).toBe(no.ok ? "" : no.reason);
        expect(applyAction(r, 0, { t: "merge", a: 1, b: 2 }).ok).toBe(true); expect(applyAction(r, 0, { t: "card", i: st(b).hand.length - 1 }).ok).toBe(true); st(b).block = 99; applyAction(r, 0, { t: "end" }); expect(cardStop(b, 0, card(0, 5))).toBeNull();
    });
    it("骨あんこう：番の最初の1枚は、攻撃のカードだけ。出せる攻撃が無ければ、何でも出せる", () =>
    {
        const { r, b } = fight("b30"); st(b).hand = [card(0, 5), card(6)]; st(b).energy = 3; expect(cardStop(b, 0, card(0, 5))).toBe("lure"); const no = applyAction(r, 0, { t: "card", i: 0 }); expect(no.ok ? "" : no.reason).toContain("攻撃のカードだけ");
        expect(applyAction(r, 0, { t: "card", i: 1 }).ok).toBe(true); expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
        const none = meet("b30"); st(none).hand = [card(0, 5), junkCard(), card(6, 0, { lock: true })]; expect(cardStop(none, 0, st(none).hand[0]!)).toBeNull(); st(none).hand = [card(0, 5), card(6)]; st(none).energy = 0; expect(cardStop(none, 0, st(none).hand[0]!)).toBeNull();
    });
    it("あばら烏：守りをぬけるたびに、コインをぬすむ（持っている分まで。財布からは、その場で減る）。倒すと2倍で返り、逃げられると、なくなる。逃げた戦いは、ごほうびが無い", () =>
    {
        const { r, b } = fight("b27"), t = T("b27"), m = r.members[0]!; m.coin = 100; settleCoin(r, b); const pay = (): void => { st(b).block = 0; b.hp[0] = 40; applyAction(r, 0, { t: "end" }); };
        pay(); expect(m.coin).toBe(100 - t.n!); expect(b.enemy.t?.loot).toEqual({ 0: t.n }); st(b).block = 99; applyAction(r, 0, { t: "end" }); expect(m.coin).toBe(100 - t.n!); expect(b.enemy.t?.loot).toEqual({ 0: t.n });
        const back = JSON.parse(JSON.stringify(r)) as Run, bb = back.solo[0]!; st(bb).hand = [card(999)]; st(bb).energy = 3; expect(applyAction(back, 0, { t: "card", i: 0 }).ok).toBe(true); expect(back.members[0]!.coin).toBeGreaterThanOrEqual(100 + t.n!); expect(back.ev[0]?.type).toBe("reward");
        for (let k = 0; k < 9 && r.solo[0]; k++) pay(); expect(r.solo[0] ?? null).toBeNull(); expect(m.coin).toBe(100 - t.n! * (t.turns! - 2)); expect(r.ev[0]).toBeUndefined(); expect(b.turn).toBe(t.turns);
        const poor = fight("b27"); poor.r.members[0]!.coin = 3; settleCoin(poor.r, poor.b); st(poor.b).block = 0; applyAction(poor.r, 0, { t: "end" }); expect(poor.b.enemy.t?.loot).toEqual({ 0: 3 }); expect(poor.r.members[0]!.coin).toBe(0);
    });
    it("あばら烏：逃げて戦いが終わったら、どの敵が逃げたかを、結果に付ける（飛んで行く所を、本人の画面で見せるため）。倒したときは付けない", () =>
    {
        const { r, b } = fight("b27"); let note: Note | null = null;
        for (let k = 0; k < 9 && r.solo[0]; k++) { st(b).block = 99; const got = applyAction(r, 0, { t: "end" }); if (got.ok) note = got.note; }
        expect(note!.msg).toContain("逃げられた"); expect(note!.fled).toEqual([0]);
        const sent = (n: unknown): number[] | undefined => { const m = parseMsg({ v: PROTOCOL_VERSION, t: "state", run: {}, note: n }); return m?.t === "state" ? m.note?.fled : [-1]; };
        expect(sent(note)).toEqual([0]); expect(sent({ msg: "", fled: [2, -1, 1.5, "0", 99] })).toEqual([2]); expect(sent({ msg: "", fled: "0" })).toBeUndefined();
        const won = fight("b27"); st(won.b).hand = [card(999)]; st(won.b).energy = 3; const got = applyAction(won.r, 0, { t: "card", i: 0 }); expect(got.ok && got.note.fled).toBeUndefined();
    });
    it("あばら烏：ぬすまれたコインは、もう払えない。取り返したら、また払える（コインを払うカード）", () =>
    {
        const { r, b } = fight("b27"), m = r.members[0]!, pay = { a: 11, g: 0, n: 0, id: "k381" }, cost = cardDef("k381")!.payCoin!; m.coin = cost; settleCoin(r, b); expect(canPay(b, 0, pay)).toBe(true);
        st(b).block = 0; b.hp[0] = 40; applyAction(r, 0, { t: "end" }); expect(m.coin).toBe(0); expect(canPay(b, 0, pay)).toBe(false); st(b).hand = [pay]; expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(false);
        hit(b, 999); expect(b.coinGain).toEqual({ 0: cost * 2 }); expect(coinNow(b, 0)).toBe(cost * 2);
    });
});

/** 手札の i 枚目を、そのまま出す */
function applyPlay(b: Battle, i: number): boolean { const c = st(b).hand[i]!; st(b).hand = [c, ...st(b).hand.filter((_, k) => k !== i)]; return use2(b); }
function use2(b: Battle): boolean { const s = st(b), [c] = s.hand; s.hand = s.hand.slice(1); return use(b, c!); }

describe("2階の敵の強み：なかま・選ぶ・しかえし", () =>
{
    it("骨ひろい：ほかの敵が倒れると、体力と攻撃が増える。1体だけのときは、決まった番ごとに、攻撃が増える", () =>
    {
        const t = T("b4"), b = meet(["b4", "b3"]), first = D("b4").pat[0]![0]; hit(b, 999, 1); expect([b.enemy.hp, b.enemy.max]).toEqual([D("b4").max + t.heal!, D("b4").max + t.heal!]); expect(dmgOf(b)).toEqual([first + t.up!]); expect(news(b)).toContain("scrap");
        const one = meet("b4"); upTo(one, t.turns!); expect(dmgOf(one)).toEqual([D("b4").pat[2]![0]]); next(one, 99); expect(dmgOf(one)).toEqual([first + t.n!]);
    });
    it("帰らずの薬師：番の終わりに、いちばん傷ついた敵を回復する。薬は、決まった数まで", () =>
    {
        const t = T("b17"), b = meet(["b17", "b3", "b16"]); foeHp(b, 1).hp = 20; foeHp(b, 2).hp = 90; for (let k = 1; k <= t.n!; k++) { foeHp(b, 1).hp = 20; next(b, 99); expect(foeHp(b, 1).hp).toBe(20 + t.heal!); expect(news(b)).not.toContain("half"); }
        foeHp(b, 1).hp = 20; next(b, 99); expect(foeHp(b, 1).hp).toBe(20); const one = meet("b17"); hit(one, 5); next(one, 99); expect(one.enemy.hp).toBe(one.enemy.max);
    });
    it("死化粧師：倒れたほかの敵を、1体につき1回だけ起こす。はじめから1体だけのときは、自分を1回起こす", () =>
    {
        const t = T("b23"), b = meet(["b23", "b3"]), half = Math.round(D("b3").max * t.pct! / 100); hit(b, 999, 1); next(b, 99); expect(foeHps(b)).toEqual([D("b23").max, half]); hit(b, 999, 1); next(b, 99); expect(foeHps(b)[1]).toBeLessThanOrEqual(0); hit(b, 999, 0); expect(defeated(b)).toBe(true);
        const one = meet("b23"); hit(one, 999); expect(one.enemy.hp).toBe(Math.round(D("b23").max * t.pct! / 100)); hit(one, 999); expect(defeated(one)).toBe(true);
        const pile = meet(["b23", "b2"]); hit(pile, 999, 1); hit(pile, 999, 1); next(pile, 99); expect(foeHps(pile)[1]).toBeLessThanOrEqual(0);                                                                                              // くだけた骨は、起こせない
    });
    it("帰らずの運び屋：2つの道具のうち、使われるほうを、人が選ぶ。選びなおせて、次の番には、元にもどる", () =>
    {
        const { r, b } = fight("b18"), t = T("b18"), [bomb] = D("b18").pat, [net, pot] = t.alt!; expect(dmgOf(b)).toEqual([bomb![0]]); expect(applyAction(r, 0, { t: "pick", i: 0, k: 1 }).ok).toBe(true); expect(actsOf(b, 0)[0]).toMatchObject({ name: net!.name, dmg: 0, fx: net!.fx }); expect(actsOf(b, 0)[0]!.rest).toBeFalsy();
        expect(applyAction(r, 0, { t: "pick", i: 0, k: 0 }).ok).toBe(true); expect(name(b)).toBe(D("b18").skill!.name); applyAction(r, 0, { t: "pick", i: 0, k: 1 }); applyAction(r, 0, { t: "end" }); expect(b.hp[0]).toBe(r.members[0]!.hp); expect(st(b).hand).toHaveLength(5 - net!.fx!.n!); expect(b.enemy.t?.pick).toBeUndefined();
        applyAction(r, 0, { t: "pick", i: 0, k: 1 }); applyAction(r, 0, { t: "end" }); expect(b.enemy.block).toBe(pot!.g); expect(st(b).ail?.poison).toBeUndefined(); applyAction(r, 0, { t: "end" }); st(b).block = 99; applyAction(r, 0, { t: "end" }); expect(st(b).ail?.poison).toBeGreaterThan(0);      // こわれた薬は、守っても付く
        expect(applyAction(r, 0, { t: "pick", i: 9, k: 0 }).ok).toBe(false); expect(applyAction(r, 0, { t: "pick", i: 0, k: 2 }).ok).toBe(false); expect(parseAction({ t: "pick", i: 0, k: 1 })).toEqual({ t: "pick", i: 0, k: 1 }); for (const x of [{ t: "pick", i: -1, k: 0 }, { t: "pick", i: 0, k: 2 }, { t: "pick", i: 0 }]) expect(parseAction(x)).toBeNull();
        const other = fight("b3"); expect(applyAction(other.r, 0, { t: "pick", i: 0, k: 1 }).ok).toBe(false);
    });
    it("歩く棺：3番ごとに小骨が出る（決まった数まで。出た番は、まだ動かない）。もう出せないときは、ふたで打つ。棺が倒れると、小骨もくずれる", () =>
    {
        const b = meet("b22"), t = T("b22"), kid = D(t.to!), lid = D("b22").pat[0]![0]; upTo(b, 3); expect(name(b)).toBe("ふたを開く"); next(b, 0); expect(foeCount(b)).toBe(2); expect(b.hp[0]).toBe(40); expect(foeHp(b, 1)).toMatchObject({ id: kid.id, hp: kid.max }); expect(dmgOf(b, 1)).toEqual([kid.pat[0]![0]]);
        upTo(b, 6); next(b, 99); expect(foeCount(b)).toBe(3); expect([1, 2].map(i => foeHp(b, i).name)).toEqual([kid.name + "Ａ", kid.name + "Ｂ"]); upTo(b, 9); expect(dmgOf(b)).toEqual([lid]); hit(b, 999, 1); expect(name(b)).toBe("ふたを開く"); next(b, 99); expect(foeCount(b)).toBe(3); expect(liveFoes(b)).toEqual([0, 1, 2]);      // 倒れた小骨の場所を使う
        hit(b, 999, 0); expect(defeated(b)).toBe(true);
    });
    it("穴あけ虫：攻撃が守りに当たるたびに、次の1回が強くなる。守りが無ければ、強くならない", () =>
    {
        const [d, , x] = D("b15").pat[0]!, n = x!.n!, up = T("b15").up!; for (const g of [0, 1, 8, 99]) { const b = meet("b15"); let left = g, sum = 0, more = 0; for (let k = 0; k < n; k++) { const s = Math.min(left, d + more); left -= s; sum += d + more - s; if (s > 0) more += up; } st(b).block = g; expect(previewHits(b, 0)).toEqual([sum]); next(b); expect(b.hp[0]).toBe(40 - sum); }
    });
    it("帰らずの決闘者：攻撃のカードを1枚出すたびに、切り返す。守りで防げて、これだけでは倒れない。守りのカードには、返さない", () =>
    {
        const b = meet("b20"), n = T("b20").dmg!; hit(b, 5); expect(b.hp[0]).toBe(40 - n); expect(news(b)).toContain("slash"); use(b, { g: 0 }); expect(b.hp[0]).toBe(40 - n); st(b).block = n + 1; hit(b, 5); expect([b.hp[0], st(b).block]).toEqual([40 - n, 1]); st(b).block = 0; b.hp[0] = 2; hit(b, 5); expect(b.hp[0]).toBe(1);
        b.enemy.hp = 3; b.hp[0] = 20; hit(b, 5); expect(b.hp[0]).toBe(20);                                                                                                                                                                  // 倒した敵は、切り返さない
    });
    it("鎖びき：カードで与えたダメージの4分の1が返る。守りで防げる。毒では、返らない", () =>
    {
        const b = meet("b24"), pct = T("b24").pct!; hit(b, 20); expect(b.hp[0]).toBe(40 - Math.floor(20 * pct / 100)); expect(news(b)).toContain("chain"); st(b).block = 5; const h = b.hp[0]!; hit(b, 20); expect(b.hp[0]).toBe(h); b.poison = 8; next(b, 99); expect(b.hp[0]).toBe(h);
    });
    it("墓穴ほり：体力が半分以下の人がいると、攻撃が1.5倍になる", () =>
    {
        const b = meet("b25"), d = D("b25").pat[0]![0]; b.hp[0] = 40; expect(dmgOf(b)).toEqual([d]); b.hp[0] = 10; expect(dmgOf(b)).toEqual([Math.round(d * T("b25").pct! / 100)]); expect(traitView(b, 0)!.hot).toBe(true);
    });
});

describe("2階のボス", () =>
{
    it("挑戦ごとに3体のうち1体（どれも同じくらい出る）。同じ挑戦なら、同じボス", () =>
    {
        const seen: Record<string, number> = {}; for (let s = 1; s <= 600; s++) { const r = newRun(s, 1); r.floorIndex = 1; const id = startBossBattle(r, 0).enemy.id!; seen[id] = (seen[id] ?? 0) + 1; }
        expect(Object.keys(seen).sort()).toEqual(["z21", "z22", "z23"]); for (const n of Object.values(seen)) expect(Math.abs(n - 200)).toBeLessThan(45);
    });
    it("大あばら：1人を閉じこめる。中の人は、与えるダメージが2倍、守りは半分で、仲間の守りは届かない。ねらわれるのも、中の人", () =>
    {
        const b = boss("z21", 3), t = T("z21"); next(b, 99); expect(name(b)).toBe("骨のおり"); next(b, 99); const [p] = cagedOf(b) as [number]; expect(cagedOf(b)).toHaveLength(1); expect(b.enemy.t?.bars).toBe(barsOf(b, t, false)); expect(news(b)).toContain("cage");
        const out = [0, 1, 2].find(q => q !== p)!; expect(lose(b, 0, () => hit(b, 10, 0, p))).toBe(20); expect(b.enemy.t?.bars).toBe(barsOf(b, t, false)); expect(lose(b, 0, () => hit(b, 10, 0, out))).toBe(10); expect(b.enemy.t?.bars).toBe(barsOf(b, t, false) - 10);
        for (const q of b.ps) st(b, q).block = 0; use(b, { a: 0, g: 4, id: "k3" }, undefined, out); expect(st(b, out).block).toBeGreaterThan(0); expect(st(b, p).block).toBe(0);                                                          // 皆の盾は、おりの中に届かない
        st(b, p).block = 10; const h = b.hp[p]!, blow = actsOf(b, 0)[0]!; expect(blow.target).toBe("all"); endRound(b, rng); expect(h - b.hp[p]!).toBe(blow.dmg - 5);
    });
    it("大あばら：外の人が決まったダメージを当てると、おりが開く。1人で遊ぶときは、自分でこじあける。中の人が倒れても、開く", () =>
    {
        const b = boss("z21", 2), t = T("z21"); next(b, 99); next(b, 99); const [p] = cagedOf(b) as [number], out = 1 - p; hit(b, barsOf(b, t, false), 0, out); expect(news(b)).toContain("uncage"); expect(isCaged(b, p)).toBe(false); expect(lose(b, 0, () => hit(b, 10, 0, p))).toBe(10);
        next(b, 99); expect(name(b)).toBe("骨をふり下ろす"); next(b, 99); next(b, 99); const [q] = cagedOf(b) as [number]; expect(q).not.toBe(p); expect(intentOf(b, 0).victims.length).toBeGreaterThan(0); b.hp[q] = 1; next(b, 0); expect(b.down).toContain(q); expect(cagedOf(b)).toEqual([]);
        const one = boss("z21"); next(one, 99); next(one, 99); expect(cagedOf(one)).toEqual([0]); hit(one, Math.ceil(barsOf(one, t, false) / 2)); expect(cagedOf(one)).toEqual([]);
    });
    it("大あばら：おりの中の人が、1人をねらう攻撃を受ける。かばう人がいれば、その人が受ける。半分になると、2人を閉じこめる", () =>
    {
        const b = boss("z21", 4); for (let k = 0; k < 3; k++) next(b, 99); const [p] = cagedOf(b) as [number]; expect(actsOf(b, 0)[0]!.target).toBe("one"); expect(intentOf(b, 0).victims).toEqual([p]); b.taunt = (p + 1) % 4; expect(intentOf(b, 0).victims).toEqual([b.taunt]);
        const c = boss("z21", 4); hit(c, Math.ceil(c.enemy.max / 2)); expect(c.enemy.t?.half).toBe(true); next(c, 99); next(c, 99); expect(cagedOf(c)).toHaveLength(2); expect(c.enemy.t?.bars).toBe(barsOf(c, T("z21"), true));
    });
    it("とむらいの行列：1つの番に1歩進み、墓に着く番に、全員へ大きなダメージ。そのあとは、また初めから歩く", () =>
    {
        const b = boss("z22", 2), t = T("z22"), road = roadOf(b, t); expect(road).toBe(t.n); expect(foeCount(b)).toBe(3); expect(roadOf(boss("z22"), t)).toBe(t.turns); for (let k = 1; k < road; k++) { expect(dmgOf(b)).toEqual([0]); expect(traitView(b, 0)!.count).toBe("あと" + (road - k + 1) + "歩"); next(b, 999); for (const p of b.ps) b.hp[p] = 40; }
        expect(actsOf(b, 0)[0]).toMatchObject({ name: t.big!.name, dmg: t.big!.dmg, target: "all", big: true }); next(b, 0); expect(b.hp[0]).toBeLessThanOrEqual(40 - t.big!.dmg); expect(dmgOf(b)).toEqual([0]); expect(news(b)).not.toContain("rise");
    });
    it("とむらいの行列：かつぎ手が2体とも倒れるか、棺が半分になると、次の番に、棺の主が起きる。全部倒せば、勝ち", () =>
    {
        const t = T("z22"), b = boss("z22", 2); hit(b, 999, 1); next(b, 99); expect(b.enemy.id).toBe("z22"); hit(b, 999, 2); expect(actsOf(b, 0)[0]).toMatchObject({ dmg: 0, name: t.restName }); next(b, 0); expect(b.enemy).toMatchObject({ id: t.to, name: D(t.to!).name }); expect(news(b)).toContain("rise"); expect(dmgOf(b)).toEqual([D(t.to!).pat[0]![0]]);
        hit(b, 9999, 0); expect(defeated(b)).toBe(true); const c = boss("z22", 2); hit(c, Math.ceil(c.enemy.max / 2), 0); const hp = c.enemy.hp; next(c, 99); expect(c.enemy).toMatchObject({ id: t.to, hp }); expect(liveFoes(c)).toEqual([0, 1, 2]); expect(defeated(c)).toBe(false);
    });
    it("とむらいの行列：旗をふると、守っていても、全員の攻撃が弱まる", () =>
    {
        const b = boss("z22", 2); next(b, 99); expect(name(b, 1)).toBe(D("z22a").skill!.name); next(b, 99); expect([st(b, 0).ail?.weak, st(b, 1).ail?.weak]).toEqual([true, true]);
    });
    it("指揮者：出したカードの合計が、ちょうどその数なら、攻撃が半分になり、次の番に与えるダメージが1.5倍。多くても少なくても、だめ", () =>
    {
        const b = boss("z23", 2), t = T("z23"), goal = goalOf(b, t); expect(goal).toBe(t.beats![0]! * 2); for (let k = 0; k < goal; k++) { expect(dmgOf(b)).toEqual([D("z23").pat[0]![0]]); use(b, { g: 0 }, undefined, k % 2); } expect(dmgOf(b)).toEqual([Math.round(D("z23").pat[0]![0] * t.ok! / 100)]); expect(traitView(b, 0)).toMatchObject({ hot: true, goal: ["ぴったり！", "もう出さない"] });
        next(b, 99); expect(news(b)).toContain("tune"); expect(lose(b, 0, () => hit(b, 10))).toBe(15); next(b, 99); expect(lose(b, 0, () => hit(b, 10))).toBe(10);
        const over = boss("z23", 1); for (let k = 0; k <= t.beats![0]!; k++) use(over, { g: 0 }); expect(dmgOf(over)).toEqual([D("z23").pat[0]![0]]); over.ps = [0]; expect(goalOf(over, t)).toBe(t.beats![0]);
    });
    it("指揮者：休みの番は、受けるダメージが1.5倍。半分になると、休みの番が無くなる", () =>
    {
        const b = boss("z23"); upTo(b, 4); expect(actsOf(b, 0)[0]!.rest).toBe(true); expect(lose(b, 0, () => hit(b, 10))).toBe(15); const c = boss("z23"); hit(c, Math.ceil(c.enemy.max / 2)); const seen: number[] = []; for (let k = 0; k < 7; k++) { next(c, 99); seen.push(actsOf(c, 0)[0]!.dmg); } expect(seen.every(d => d > 0)).toBe(true); expect(seen.filter(d => d === D("z23").pat[2]![0]).length).toBe(2);
    });
    it("前の戦いで減らした体力から、始められる。3つに分かれた行列は、同じ割合で減る", () =>
    {
        const b = boss("z22", 2), max = foeHps(b).reduce((n, x) => n + x, 0); setBossLeft(b, Math.round(max * 0.75)); for (const i of [0, 1, 2]) expect(Math.abs(foeHp(b, i).hp / foeHp(b, i).max - 0.75)).toBeLessThan(0.03);
    });
});

describe("2階の敵の強み：全体の決まり", () =>
{
    it("どの敵にも、手詰まりが無い：攻撃カードを番に2枚出し、守りを積むだけで、いつかは倒せるか、逃げられる", () =>
    {
        for (const e of enemiesFor(1)) for (const team of [[e.id], ...(e.alone ? [] : [[e.id, "b3"], ["b23", e.id, "b17"]])])
        {
            const b = meet(team); let k = 0;
            for (; k < 80 && !defeated(b); k++) { for (let n = 0; n < 2 && !defeated(b); n++) hit(b, 12, liveFoes(b)[0]); if (defeated(b)) break; b.hp[0] = 40; st(b).energy = 0; next(b, 40); }
            expect(k, team.join("・")).toBeLessThan(80);
        }
    });
    it("戦いの途中で保存しても、続きから遊べる（2階の33体とも）", () =>
    {
        for (const e of enemiesFor(1)) { const { r, b } = fight(e.id); st(b).block = 99; applyAction(r, 0, { t: "end" }); const back = parseSave(serialize(r)); expect(back.ok, e.id).toBe(true); if (back.ok && r.solo[0]) expect(JSON.stringify(back.run.solo[0]), e.id).toBe(JSON.stringify(r.solo[0])); }
    });
});
