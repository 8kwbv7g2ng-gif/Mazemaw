// キャラの解放（条件は 2026-12-22 ユーザー決定。data/characters.json の unlock と goal）。
// ルールの側が「した事の数」を数える所と、端末の記録に足し合わせる所を確かめる。
import { describe, expect, it } from "vitest";
import { CHARACTERS, CountKey, Rng, Run, SAVE_VERSION, Tally, applyAction, canPick, charDef, emptyLog, endRound, endTurn, goalView, newRun, nextFloor, observe, parseLog, parseSave, playCard, serialize, startBossBattle, useBattleItem, viewFor, addPoison, joinBattle, foeHp, foeHps, defeated, type Battle } from "../../src/core";
import { HIT, Put, card, fight } from "./one-fight";
import { plainFight, seedWith } from "./fights";
import { T, boss, hit, meet, next, upTo, use } from "./meet";

/** 出る目を、順番に決めた乱数（成功率より小さい目なら、当たり） */
class Rolls extends Rng
{
    private k = 0;
    constructor(private readonly v: readonly number[]) { super(1); }
    override next(): number { return ((this.v[Math.min(this.k++, this.v.length - 1)] as number) + 0.5) / 100; }
}
const WIN = 0, LOSE = 99;
const tallyOf = (r: Run): Tally => r.members[0]!.tally ?? {};

describe("解放の条件（data）", () =>
{
    const KEYS: CountKey[] = ["kill", "hurtCard", "parryCard", "ailment", "healCard", "luckHit", "betWin", "rest", "restHeal", "chest", "boss", "boss1", "clean1", "reach2", "reach3"];
    it("はじめから使える5人には条件が無く、ほかの15人には、条件の文と数え方がある。数は、文に書いてある数と同じ", () =>
    {
        for (const c of CHARACTERS)
        {
            if (c.start) { expect([c.id, c.unlock, c.goal]).toEqual([c.id, undefined, undefined]); continue; }
            expect(c.unlock, c.id).toBeTruthy();
            expect(KEYS, c.id).toContain(c.goal!.count);
            if (c.goal!.with !== undefined) expect(charDef(c.goal!.with), c.id).toBeDefined();
            if (c.goal!.n > 1) expect(c.unlock, c.id).toContain(c.goal!.n + "");
        }
        expect(CHARACTERS.filter(c => c.goal).length).toBe(15);
    });
});

describe("端末の記録に足し合わせる（observe）", () =>
{
    it("知らない挑戦は基準にするだけで、そのあと増えた分を数える。読み直して数が戻っても、同じ分は2回足さない", () =>
    {
        let log = observe(emptyLog(), 7, "kiri", {}, true).log;
        const see = (tally: Tally): void => { log = observe(log, 7, "kiri", tally, true).log; };
        see({ kill: 3 }); expect(log.progress.zakuro).toBe(3);
        see({ kill: 5 }); expect(log.progress.zakuro).toBe(5);
        see({ kill: 2 }); expect(log.progress.zakuro).toBe(5);                    // 戦いの途中で読み直した
        see({ kill: 6 }); expect(log.progress.zakuro).toBe(6);
        expect(observe(emptyLog(), 9, "kiri", { kill: 40 }, true).log.progress).toEqual({});      // 途中から見た挑戦は、さかのぼらない
        expect(observe(log, 7, "kiri", { kill: 6 }, true).log).toBe(log);          // 変わらなければ、同じ物を返す（何度も保存しない）
    });
    it("数を満たすと解放して、1回だけ知らせる。別のキャラの挑戦や、テストプレイ中の分は数えない", () =>
    {
        const first = observe(emptyLog(), 1, "kiri", {}, true).log;
        const a = observe(first, 1, "kiri", { kill: 49 }, true);
        expect([a.newly, a.log.done]).toEqual([[], []]);
        const b = observe(a.log, 1, "kiri", { kill: 60 }, true);
        expect([b.newly, b.log.done, b.log.progress.zakuro]).toEqual([["zakuro"], ["zakuro"], 50]);
        expect(observe(b.log, 1, "kiri", { kill: 70 }, true).newly).toEqual([]);
        expect(observe(observe(emptyLog(), 2, "noa", {}, true).log, 2, "noa", { kill: 60 }, true).log.progress.zakuro).toBeUndefined();
        const t = observe(observe(emptyLog(), 3, "kiri", {}, false).log, 3, "kiri", { kill: 60 }, false).log;      // テストプレイ中
        expect(t.progress).toEqual({});
        expect(observe(t, 3, "kiri", { kill: 60 }, true).log.progress).toEqual({});                                   // 切ったあとも、前の分は足さない
        expect(observe(t, 3, "kiri", { kill: 61 }, true).log.progress.zakuro).toBe(1);
    });
    it("自分がまだ使えないキャラ（テストプレイで選んだもの）の分は、数えない。解放したキャラの分は、数える", () =>
    {
        const run = (done: string[]) => { const log = { ...emptyLog(), done }; return observe(observe(log, 4, "kanna", {}, true).log, 4, "kanna", { hurtCard: 2, reach3: 1 }, true).log; };
        expect(run([]).progress).toEqual({});
        expect(run(["kanna"]).progress).toEqual({ zanku: 1 });            // ザンクは「カンナを使って、3階に着く」。カンナはもう解放しているので、体力を減らすカードの分は足さない
        expect(run(["kanna"]).done).toContain("zanku");
    });
    it("仲間に配る状態には、乱数の種は無いが、挑戦の番号は残る（仲間の画面でも、挑戦を見分けられる）", () =>
    {
        const r = newRun(9, 2); r.id = 1234;
        const v = viewFor(r, 1);
        expect([v.seed, v.rngState, v.id]).toEqual([0, 0, 1234]);
    });
    it("覚える挑戦は12個まで（古いものから忘れる）", () =>
    {
        let log = emptyLog();
        for (let seed = 1; seed <= 20; seed++) log = observe(log, seed, "kiri", {}, true).log;
        expect(log.seen.map(e => e[0])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    });
    it("記録の読み方：読めないもの・形が違うものは、まっさら。知らないキャラや、変な数は捨てる", () =>
    {
        expect(parseLog(null)).toEqual(emptyLog()); expect(parseLog("こわれた")).toEqual(emptyLog()); expect(parseLog('{"v":9}')).toEqual(emptyLog());
        const log = parseLog(JSON.stringify({ v: 1, progress: { zakuro: 12, nobody: 3, kanna: -1, rei: "5" }, done: ["kanna", "nobody", 3], seen: [[1, { kill: 2 }], ["x", {}]] }));
        expect(log).toEqual({ v: 1, progress: { zakuro: 12 }, done: ["kanna"], seen: [[1, { kill: 2 }]] });
        expect(parseLog(JSON.stringify(log))).toEqual(log);
    });
});

describe("画面に出す条件（goalView）と、選べるキャラ", () =>
{
    it("条件の文の中の、まだ使えないキャラの名前は「？？？」にする。解放すれば、名前が出る。今の数は、上限で止まる", () =>
    {
        expect(goalView("zanku", emptyLog(), "？？？")).toEqual({ text: "？？？を使って、3階に着く", now: 0, n: 1 });
        expect(goalView("zanku", { ...emptyLog(), done: ["kanna"] }, "？？？")!.text).toBe("カンナを使って、3階に着く");
        expect(goalView("zakuro", { ...emptyLog(), progress: { zakuro: 99 } }, "？？？")).toEqual({ text: "キリを使って、敵を合計50体倒す", now: 50, n: 50 });
        expect(goalView("kiri", emptyLog(), "？？？")).toBeNull();
    });
    it("選べるのは、はじめの5人と、解放したキャラ（テストプレイなら全員）", () =>
    {
        expect([canPick("kiri", false), canPick("zakuro", false), canPick("zakuro", false, ["zakuro"]), canPick("zakuro", true)]).toEqual([true, false, true, true]);
    });
});

describe("戦いの中で数える", () =>
{
    const played = (x: Put, o: Parameters<typeof fight>[1] = {}): Tally => { const t = fight([x], { energy: 9, ...o }); t.play(); return tallyOf(t.r); };
    it("体力を減らすカード・受け流しのカード・回復カード・毒と弱体は、出すたび（敵1体につき）数える", () =>
    {
        expect(played({ id: "k15" })).toEqual({ hurtCard: 1 });
        expect(played({ id: "k28" })).toEqual({ parryCard: 1 });
        expect(played({ id: "k132" })).toEqual({ parryCard: 1 });
        expect(played({ id: "k5" })).toEqual({ healCard: 1 });
        expect(played({ id: "k221" })).toEqual({ ailment: 1 });
        expect(played({ id: "k161" })).toEqual({ ailment: 1 });
        expect(played({ id: "k163" }, { mobs: 2 })).toEqual({ ailment: 3 });      // 敵全体の毒は、敵の数だけ
        expect(played(HIT)).toEqual({});
    });
    it("運まかせ：当たったときだけ数える。体力を賭けるカードが当たれば、賭けの勝ちも数える", () =>
    {
        const roll = (id: string, v: number) => { const t = fight([{ id }], { energy: 9 }); expect(playCard(t.b, 0, 0, new Rolls([v]))).toBe(true); return t.b.tally?.[0] ?? {}; };
        expect(roll("k13", WIN)).toEqual({ luckHit: 1 }); expect(roll("k13", LOSE)).toEqual({});
        expect(roll("k274", WIN)).toEqual({ luckHit: 1, betWin: 1, hurtCard: 1 });
        expect(roll("k274", LOSE)).toEqual({ hurtCard: 1 });
    });
    it("倒した敵：カード・持ち物・番の終わりの出血や毒で倒した分を、倒した人の数にする。操作のあと、挑戦の記録に移す", () =>
    {
        const t = fight([HIT], { energy: 9 }); t.b.enemy.hp = 4; t.play(); expect(tallyOf(t.r).kill).toBe(1);
        const u = fight([HIT], { energy: 9 }); u.b.enemy.hp = 300; u.play(); expect(tallyOf(u.r).kill).toBeUndefined();
        const item = fight([]); item.b.enemy.hp = 10; expect(useBattleItem(item.b, 0, "hitEnemy", 20)).toBe(true); expect(item.b.tally?.[0]?.kill).toBe(1);
        const dot = (id: string, hp: number) => { const f = fight([{ id }], { energy: 9 }); f.b.enemy.hp = hp; f.play(); expect(f.b.enemy.hp).toBeGreaterThan(0); endTurn(f.b, 0); endRound(f.b, new Rng(1)); return f.b.tally?.[0]?.kill; };
        expect(dot("k21", 12)).toBe(1);          // 出血：9ダメージのあと、4の出血で倒れる
        expect(dot("k159", 10)).toBe(1);         // 毒15で倒れる
        const both = (keep: boolean) =>
        {
            const r = newRun(5, 2), b = startBossBattle(r, 0);
            joinBattle(b, 1, r.members[1]!.deck, new Rng(2), r.members[1]!.hp);
            b.enemy.pat = [[1, "self"]]; addPoison(b, 1, 0, 9); b.enemy.hp = 5; if (!keep) delete b.dotBy;
            endTurn(b, 0); endTurn(b, 1); endRound(b, new Rng(1));
            return [b.tally?.[0]?.kill, b.tally?.[1]?.kill];
        };
        expect(both(true)).toEqual([undefined, 1]);      // 仲間と遊ぶとき：毒で倒れた敵は、毒を付けた人の分
        expect(both(false)).toEqual([1, 1]);             // 付けた人が分からない（前の版の戦い）ときは、立っている全員の分
        const many = fight([HIT], { energy: 9, mobs: 2 }); many.b.enemy.hp = 3; many.b.mobs![0]!.hp = 300; many.play(); expect(tallyOf(many.r).kill).toBe(1);
    });
});

describe("地図と階で数える", () =>
{
    const atRest = (r: Run): void => { r.ev[0] = { type: "rest", choices: [], back: [...(r.floor.pos[0] as [number, number])] as [number, number] }; };
    it("休憩所に立ち寄る・休憩所で回復・宝箱を開ける", () =>
    {
        const r = newRun(5, 1, ["yuno"]);
        atRest(r); expect(applyAction(r, 0, { t: "event", c: "heal" }).ok).toBe(true);
        expect(tallyOf(r)).toEqual({ restHeal: 1, rest: 1 });
        atRest(r); expect(applyAction(r, 0, { t: "event", c: "up", i: 0 }).ok).toBe(true);
        expect(tallyOf(r)).toEqual({ restHeal: 1, rest: 2 });
        const at = r.floor.pos[0] as [number, number];
        r.ev[0] = { type: "chest", choices: [card(HIT)], back: [...at] as [number, number], at: [...at] as [number, number] };
        (r.floor.map.tiles[at[1]]![at[0]] as { loot?: unknown }).loot = [card(HIT)];
        expect(applyAction(r, 0, { t: "event", c: "pick", i: 0 }).ok).toBe(true);
        expect(tallyOf(r).chest).toBe(1);
    });
    it("次の階に着くたび、着いた階を数える", () =>
    {
        const r = newRun(5, 1, ["kiri"]);
        nextFloor(r); expect(tallyOf(r)).toEqual({ reach2: 1 });
        nextFloor(r); expect(tallyOf(r)).toEqual({ reach2: 1, reach3: 1 });
        nextFloor(r); expect([r.status, tallyOf(r)]).toEqual(["won", { reach2: 1, reach3: 1 }]);
    });
    const beatBoss = (r: Run): void =>
    {
        const b = startBossBattle(r, 0); b.enemy.hp = 3;
        const s = b.st[0]!; s.hand = [card(HIT)]; s.energy = 3;
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
    };
    it("ボスを倒す：ボス・1階のボス・一度も倒れずに1階をクリア、を数える", () =>
    {
        const r = newRun(seedWith("z13"), 1, ["yuno"]); beatBoss(r);                // 体が1つのボス（2体で1組のボスは、両方を倒すまで終わらない）
        expect(tallyOf(r)).toEqual({ kill: 1, boss: 1, boss1: 1, clean1: 1 });
        const s = newRun(seedWith("z23", 1, 1), 1, ["yuno"]); s.floorIndex = 1; beatBoss(s);
        expect(tallyOf(s)).toEqual({ kill: 1, boss: 1 });
    });
    it("1階で一度でも倒れたら、倒れずにクリアにならない", () =>
    {
        const r = newRun(seedWith("z13"), 2, ["yuno", "yuno"]);
        const b = plainFight(r, 1); b.hp[1] = 1; b.enemy.pat = [[99, "one"]];
        expect(applyAction(r, 1, { t: "end" }).ok).toBe(true);
        expect([r.members[1]!.fell1, r.members[0]!.fell1]).toEqual([true, undefined]);
        beatBoss(r);
        expect([r.members[0]!.tally?.clean1, r.members[1]!.tally?.clean1]).toEqual([1, undefined]);
        expect(r.members[1]!.tally?.boss).toBeUndefined();                       // ボス戦に入っていない人は、ボスを倒した数にしない
    });
    it("版21の1階の途中のセーブは、倒れたことがあるかが分からないので、倒れたことにする。2階より上は、そのまま", () =>
    {
        const old = (floorIndex: number) => { const r = newRun(5, 1, ["yuno"]) as unknown as Record<string, unknown>; r.v = 21; r.floorIndex = floorIndex; return parseSave(JSON.stringify(r)); };
        const a = old(0), b = old(1);
        expect(a.ok && a.run.v).toBe(SAVE_VERSION);
        expect(a.ok && a.run.members[0]!.fell1).toBe(true);
        expect(b.ok && b.run.members[0]!.fell1).toBeUndefined();
        const again = parseSave(serialize((a as { run: Run }).run));
        expect(again.ok && again.run.members[0]!.fell1).toBe(true);
    });
    it("版22のセーブ（解放の数えはあるが、1・2階の敵は前のまま）を読むと、数えも、戦いの途中の敵も、そのまま残る", () =>
    {
        const r = newRun(5, 1, ["kiri"]); plainFight(r, 0); r.id = 77; r.members[0]!.tally = { kill: 3, rest: 1 }; r.floor.step[0] = "event";
        const foe = r.solo[0]!.enemy, was = JSON.parse(serialize(r)) as Record<string, unknown>; was.v = 22;
        const now = parseSave(JSON.stringify(was)); if (!now.ok) throw new Error(now.reason);
        expect([now.run.v, now.run.id, now.run.members[0]!.tally, now.run.members[0]!.fell1]).toEqual([SAVE_VERSION, 77, { kill: 3, rest: 1 }, undefined]);
        expect(now.run.solo[0]!.enemy).toEqual(foe);
        endTurn(now.run.solo[0]!, 0); now.run.solo[0]!.enemy.hp = 1; now.run.solo[0]!.st[0]!.done = false; now.run.solo[0]!.st[0]!.hand = [card(HIT)];
        expect(applyAction(now.run, 0, { t: "card", i: 0 }).ok).toBe(true); expect(tallyOf(now.run).kill).toBe(4);      // 続きから、ふつうに数えられる
    });
});

describe("強みのある敵でも、倒した数を正しく数える", () =>
{
    const kills = (b: Battle, p = 0): number => b.tally?.[p]?.kill ?? 0;
    it("反撃で倒した敵は、反撃した人の分。攻撃を受けただけなら、数えない", () =>
    {
        const b = meet("a20", 2); b.enemy.pat = [[5, "all"]]; b.enemy.hp = 4; b.counter = { 1: 9 }; next(b, 99);
        expect([kills(b, 0), kills(b, 1)]).toEqual([0, 1]);
        const c = meet("a20"); c.enemy.pat = [[5, "one"]]; next(c, 99); expect(kills(c)).toBe(0);
    });
    it("分かれる敵（こけ玉）：分かれただけでは数えず、分かれた2体を、それぞれ数える", () =>
    {
        const b = meet("a16"); hit(b, Math.ceil(b.enemy.max / 2)); expect(b.mobs!.length).toBe(1); expect(kills(b)).toBe(0);
        hit(b, 99, 0); expect(kills(b)).toBe(1); hit(b, 99, 1); expect(kills(b)).toBe(2); expect(defeated(b)).toBe(true);
    });
    it("くっついて1体になる敵（歯ころ）：いなくなったほうは、倒していないので数えない", () =>
    {
        const b = meet(["a1", "a1"]); upTo(b, T("a1").at!); expect(foeHp(b, 1).gone).toBe(true); expect(kills(b)).toBe(0);
        hit(b, 999); expect(kills(b)).toBe(1);
    });
    it("とけて、ひとりでに倒れた敵（ろうの子）は、立っている全員の分。倒れている人には付けない", () =>
    {
        const b = meet("a6", 3); b.enemy.hp = 1; b.hp[2] = 0; b.down.push(2); next(b, 99);
        expect(defeated(b)).toBe(true); expect([0, 1, 2].map(p => kills(b, p))).toEqual([1, 1, 0]);
    });
    it("はじける敵（ふくれ胞子）：はじけて巻きこんだ敵も、倒した人の分", () =>
    {
        const b = meet(["a17", "a17"]); foeHp(b, 1).hp = 1; hit(b, 999, 0); expect(foeHps(b)).toEqual([0, 0]); expect(kills(b)).toBe(2);
    });
    it("立ち上がる敵（灯角の鹿・組みなおし骨）：本当に倒れたときに、1回だけ数える", () =>
    {
        const deer = meet("b28"); let n = 0;
        while (!defeated(deer) && n++ < 9) { expect(kills(deer)).toBe(0); hit(deer, 999); }
        expect(n).toBeGreaterThan(1); expect(kills(deer)).toBe(1);
        const bone = meet("b2"); hit(bone, 999); expect(bone.enemy.id).toBe("b2h"); expect(kills(bone)).toBe(0); hit(bone, 999); expect([defeated(bone), kills(bone)]).toEqual([true, 1]);
    });
    it("いっしょにくずれた敵（大あごの歯）も、とどめを刺した人の分", () =>
    {
        const b = boss("z11", 2); hit(b, Math.ceil(b.enemy.max / 2)); expect([foeHps(b).filter(n => n > 0).length, kills(b)]).toEqual([3, 0]);
        b.enemy.hp = 1; hit(b, 99, 0, 1); expect([defeated(b), kills(b, 0), kills(b, 1)]).toEqual([true, 0, 3]);
    });
    it("逃げた敵（あばら烏）は、数えない", () =>
    {
        const b = meet("b27"); while (!defeated(b) && b.turn < 12) { next(b, 0); b.hp[0] = 40; }
        expect(foeHp(b, 0).t?.fled).toBe(true); expect(kills(b)).toBe(0);
    });
    it("かわされた攻撃（火食い蛾）では、数えない。次に当たって倒れたら、数える", () =>
    {
        const b = meet("a8"); b.enemy.hp = 1; hit(b, 9); expect([b.enemy.hp, kills(b)]).toEqual([1, 0]); hit(b, 9); expect(kills(b)).toBe(1);
    });
    it("2体で1組のボス（首なし騎士）：倒した体を1つずつ数え、ボスを倒した数は、両方が倒れてから", () =>
    {
        const b = boss("z12"); hit(b, 999, 0); expect([kills(b), defeated(b)]).toEqual([1, false]); hit(b, 999, 1); expect([kills(b), defeated(b)]).toEqual([2, true]);
    });
    it("つながった敵に分かれたダメージ（胞子かぶり）で倒れた敵も、当てた人の分", () =>
    {
        const b = meet(["b7", "b10"]); foeHp(b, 1).hp = 2; use(b, { a: 20 }, 0); expect(foeHp(b, 1).hp).toBeLessThanOrEqual(0); expect(kills(b)).toBe(1);
    });
});
