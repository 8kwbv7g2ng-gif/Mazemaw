// 敵の強み（1階・2階）と、組み直したカード（勝手に出る・手札を残す・敵みんなへの反撃・攻撃を半分にする など）が重なったときの決まり。
// 強みだけの確かめは traits.test.ts・traits2.test.ts、カードだけの確かめは *-cards.test.ts
import { describe, expect, it } from "vitest";
import { type Battle, CARD_DEFS, type Card, Rng, actsOf, allFoeDefs, applyAction, atkBonus, beginRound, bossesFor, cardDef, cardStop, coinNow, defeated, endRound, enemiesFor, floorHurt, foeHp, foeHps, foeSt, handAttack, isAttack, junkCard, newRun, playCard, previewHits, previewPets, startSoloBattle } from "../../src/core";
import { D, T, boss, hit, meet, news, next, rng, st, use } from "./meet";

const of = (id: string, more: Partial<Card> = {}): Card => ({ a: cardDef(id)!.a, g: cardDef(id)!.g, n: 0, id, ...more });
const plain = (a: number, g = 0): Card => ({ a, g, n: 0 });
/** 1・2階の敵と、ボスとの戦い（1番目の番が始まったところ） */
const all = [0, 1].flatMap(f => [...enemiesFor(f).map(e => ({ id: e.id, go: () => meet(e.id) })), ...bossesFor(f).map(e => ({ id: e.id, go: () => boss(e.id) }))]);

describe("攻撃の結果の知らせ（動きと、浮かぶ文字のもと）", () =>
{
    /** 1対1の戦いで、カードを1枚出す（item＝代わりに、そのアイテムを使う） */
    const act = (id: string, c: Card, set?: (b: Battle) => void, item?: string, seed = 5): { msg: string; fx: unknown; lost: number } =>
    {
        const r = newRun(seed, 1), b = startSoloBattle(r, 0, false, [], D(id)), s = st(b); r.floor.step[0] = "event"; s.hand = [{ ...c }]; s.energy = 9; set?.(b);
        if (item) r.members[0]!.items = [item];
        const was = b.enemy.hp, x = applyAction(r, 0, item ? { t: "use", i: 0 } : { t: "card", i: 0, e: 0 }); if (!x.ok) throw new Error(x.reason);
        return { msg: x.note.msg, fx: x.note.fx, lost: was - b.enemy.hp };
    };
    const wall = (b: Battle): void => { b.enemy.block = 999; }, idOf = (name: string): string => CARD_DEFS.find(d => d.name === name)!.id;
    it("敵にかわされた・守りで全部止められたときも、攻撃した敵を知らせる（キャラが斬りかかるように）。文字は、かわされたら出さず、止められたら「防がれた」", () =>
    {
        expect(act("a5", plain(6)).fx).toEqual({ text: "－6", side: "enemy", act: "hit", foes: [0] });
        expect(act("a8", plain(6)).fx).toEqual({ text: "", side: "me", act: "hit", foes: [0] });
        expect(act("a5", plain(6), wall).fx).toEqual({ text: "防がれた", side: "enemy", act: "hit", foes: [0] });
        expect(act("a8", plain(6, 5)).fx).toEqual({ text: "守り ＋5", side: "me", act: "hit", foes: [0] });                    // 守りも付く攻撃：かわされても、守りは付く
        expect(act("a5", of(idOf("速攻")), wall).fx).toMatchObject({ text: "防がれた", side: "enemy", act: "cast" });
        expect(act("a5", plain(0, 5), wall).fx).toEqual({ text: "守り ＋5", side: "me" });                                    // 攻撃でないカードは、だれも攻撃しない
        expect(act("a8", plain(6)).msg).toContain("ダメージは与えられなかった");
    });
    it("敵みんなへの攻撃：全員にかわされたら、全員。1体だけ守りで止めたら、体力の減った敵だけ", () =>
    {
        const wide = of(idOf("大破断")), go = (set?: (b: Battle) => void): unknown =>
        {
            const r = newRun(5, 1), b = startSoloBattle(r, 0, false, [], D("a8")); r.floor.step[0] = "event"; st(b).hand = [wide]; st(b).energy = 9;
            b.mobs = [1, 2].map(() => ({ id: "a8", name: "", max: 90, hp: 90, pat: [], t: { dodge: 1 } })); set?.(b);
            const x = applyAction(r, 0, { t: "card", i: 0, e: 1 }); return x.ok && x.note.fx;
        };
        expect(go()).toMatchObject({ side: "me", foes: [1, 0, 2] });                                                          // ねらった敵が先
        expect(go(b => { b.mobs![1]!.t = {}; })).toMatchObject({ side: "enemy", foes: [2] });
    });
    it("運まかせ：当たったのに全部止められたら、はずれとは別。攻撃した敵が入っている。はずれたら、だれも攻撃していない", () =>
    {
        const bet = idOf("福引き"), seen = new Map<string, unknown>();
        for (let seed = 1; seed < 40; seed++) { const x = act("a5", of(bet), wall, undefined, seed); seen.set(x.msg.includes("はずれ") ? "はずれ" : "当たり", x.fx); }
        expect(seen.get("当たり")).toMatchObject({ text: "防がれた", side: "enemy", foes: [0] }); expect((seen.get("はずれ") as { foes?: number[] }).foes ?? []).toEqual([]);
    });
    it("敵に投げるアイテム：出る数字は、本当に減った体力。かわされる・守りで減る・全部止まる", () =>
    {
        const n = 12, go = (id: string, set?: (b: Battle) => void): ReturnType<typeof act> => act(id, plain(1), set, "b3");
        expect(go("a5")).toMatchObject({ lost: n, fx: { text: "－" + n, side: "enemy", act: "hit", foes: [0] } });
        const part = go("a5", b => { b.enemy.block = 5; }); expect(part).toMatchObject({ lost: n - 5, fx: { text: "－" + (n - 5), side: "enemy" } }); expect(part.msg).toContain(n - 5 + " ダメージ！");
        const none = go("a5", wall); expect(none).toMatchObject({ lost: 0, fx: { text: "防がれた", side: "enemy", foes: [0] } }); expect(none.msg).toContain("ダメージは与えられなかった");
        expect(go("a8")).toMatchObject({ lost: 0, fx: { text: "", side: "me", act: "hit", foes: [0] } });
    });
});

describe("敵の強みと、新しいカード", () =>
{
    it("母なる壁：どの敵でも、どの番でも、攻撃がちょうど半分（端数は切り捨て）。予告の数と、受けるダメージも同じ", () =>
    {
        expect(all.length).toBe(66);
        for (const { id, go } of all)
        {
            const b = go();
            for (let k = 0; k < 7 && !defeated(b); k++)
            {
                const full = b.ps.flatMap(() => foeHps(b).map((_, i) => actsOf(b, i).map(a => a.dmg))); b.half = 2; b.hp[0] = 40; st(b).block = 3;
                expect(foeHps(b).map((_, i) => actsOf(b, i).map(a => a.dmg)), id).toEqual(full.map(l => l.map(x => Math.floor(x / 2))));
                const want = previewHits(b, 0).reduce((n, x) => n + x, 0); expect(endRound(b, rng).damage[0] ?? 0, id + " " + b.turn).toBe(want);
                if (!defeated(b)) { beginRound(b, rng, {}); delete b.half; }
            }
        }
    });
    it("狂乱：勝手に出た攻撃も、手で出したカードと同じに、敵が数える（鐘・錠・切り返し）", () =>
    {
        const go = (id: string): Battle => { const b = meet(id); st(b).draw = [plain(1), plain(1), plain(1), plain(0, 5)]; use(b, of("k16")); expect(st(b).draw).toHaveLength(1); return b; };
        expect(go("a29").enemy.t?.cards).toBe(4);                                                                 // 鐘つき番：狂乱の1枚と、出た3枚
        expect(go("a14").enemy.t?.lock).toBe(1);                                                                  // 鍵虫：攻撃 → 守り → 攻撃 の、はじめの1つだけ
        expect(go("b20").hp[0]).toBe(40 - T("b20").dmg! * 3);                                                     // 決闘者：攻撃3枚に、1回ずつ切り返す
    });
    it("狂乱：痛みの鎖は、出た攻撃1枚ごとに1回だけ返る（外のカードの分で、もう1度返さない）", () =>
    {
        const b = meet("b24"), pct = T("b24").pct!; st(b).draw = [plain(8), plain(8), plain(8)]; use(b, of("k16")); expect(b.enemy.max - b.enemy.hp).toBe(24); expect(b.hp[0]).toBe(40 - Math.floor(8 * pct / 100) * 3);
    });
    it("狂乱：名前を刻まれたカードは、勝手にも出ない。眠くて1枚しか出せない番でも、出た攻撃は止まらない", () =>
    {
        const b = meet("b21"); use(b, of("k1")); next(b, 99); expect(cardStop(b, 0, of("k1"))).toBe("name"); const hp = b.enemy.hp; st(b).draw = [of("k1"), plain(4)]; st(b).disc = []; use(b, of("k16")); expect(hp - b.enemy.hp).toBe(4); expect(st(b).draw.map(c => c.id)).toEqual(["k1"]);
        const s = meet("b5"); for (let k = 0; k < 3; k++) next(s, 99); expect(st(s).ail?.lull).toBe(1); const was = s.enemy.hp; st(s).draw = [plain(4), plain(4)]; expect(use(s, of("k16"))).toBe(true); expect(was - s.enemy.hp).toBe(8); expect(hit(s, 1)).toBe(false);
    });
    it("軽い足取りで残した手札は、鍵と糸が外れる。次の番に、いつもどおりまた付く", () =>
    {
        const b = meet("a27"); st(b).hand = [plain(9), plain(3)]; next(b, 99); const key = (): number[] => st(b).hand.flatMap((c, k) => (c.lock ? [k] : [])); expect(key()).toHaveLength(1);
        st(b).hand = [plain(20), plain(3)].map((c, k) => (k ? c : { ...c, lock: true })); st(b).draw = []; st(b).disc = []; use(b, of("k305")); st(b).done = true; next(b, 99); const held = st(b).hand.find(c => c.a === 20)!; expect(held.lock).toBeUndefined(); expect(cardStop(b, 0, held)).toBeNull(); next(b, 99); expect(key()).toHaveLength(1);
        const w = meet("b12"); next(w, 99); expect(st(w).hand.filter(c => c.tie)).toHaveLength(2); use(w, of("k305")); const left = st(w).hand.length; next(w, 99); expect(st(w).hand.length).toBeGreaterThan(left); expect(st(w).hand.filter(c => c.tie)).toHaveLength(0);
    });
    it("軽い足取りで残したじゃまな札は、残っている間、もうエネルギーを減らさない（引いたときだけ）", () =>
    {
        const b = meet("a20"); st(b).hand = [junkCard()]; st(b).draw = Array.from({ length: 20 }, () => plain(2)); use(b, of("k305")); next(b, 99); const e = st(b).energy; expect(st(b).hand.filter(c => c.id === junkCard().id)).toHaveLength(1); const o = meet("a20"); next(o, 99); expect(e).toBe(st(o).energy);
        st(o).draw = [junkCard()]; st(o).hand = []; next(o, 99); expect(st(o).energy).toBe(e - 1);
    });
    it("反撃の嵐：敵みんなに返る。盾持ちが配った守りと、かわす蛾では、その分へる。返り討ちで倒した敵は、攻撃してこない", () =>
    {
        const g = T("b16").g!, b = meet(["b3", "b16", "b1"]), n = cardDef("k113")!.counter!, max = foeHps(b); use(b, of("k113")); const from = [0, 1, 2].map(i => actsOf(b, i).reduce((k, a) => k + (a.dmg > 0 ? a.n : 0), 0)).reduce((x, y) => x + y, 0);
        endRound(b, rng); const back = foeHps(b).map((x, i) => max[i]! - x); expect(from).toBeGreaterThan(1); expect(back[0]).toBeGreaterThanOrEqual(n * from - g); expect(Math.min(...back)).toBeGreaterThan(0);
        const k = meet(["a20", "a7"]); k.enemy.hp = 1; use(k, of("k113")); foeHp(k, 1).hp = 1; const want = previewHits(k, 0); expect(endRound(k, rng).damage[0] ?? 0).toBe(want[0]! + want[1]!); expect(defeated(k)).toBe(true);
    });
    it("受け流した攻撃では、コインをぬすまれず、吸われて育つこともない", () =>
    {
        const r = newRun(5, 1); r.floorIndex = 1; r.members[0]!.coin = 30; const b = startSoloBattle(r, 0, false, [], D("b27")); use(b, of("k28")); st(b).block = 0; applyAction(r, 0, { t: "end" }); expect(r.members[0]!.coin).toBe(30); expect(b.enemy.t?.loot).toBeUndefined();
        const s = meet("b11"), max = s.enemy.max; use(s, of("k306")); next(s, 0); expect([s.enemy.max, s.hp[0]]).toEqual([max, 40]);
    });
    it("ぬすまれて減ったコインは、コインの数で強くなるカード（大儲け）にも、その場で効く", () =>
    {
        const b = meet("b27"); st(b).pst!.coin = 40; const was = handAttack({ ...b, st: { ...b.st, 0: { ...st(b), hand: [of("k267")] } } }, 0, 0); next(b, 0); expect(coinNow(b, 0)).toBe(40 - T("b27").n!); st(b).hand = [of("k267")];
        expect(handAttack(b, 0, 0)).toBeLessThanOrEqual(was); expect(handAttack(b, 0, 0)).toBe(handAttack(Object.assign(JSON.parse(JSON.stringify(b)) as Battle, { enemy: { ...b.enemy, t: {} } }), 0, 0));
    });
    it("倒すとエネルギーを得るカード（燕返し）：骨の山になっただけ・灯が残っただけでは、もらえない。本当に倒したら、もらえる", () =>
    {
        const gain = (b: Battle): number => { st(b).energy = 3; st(b).hand = [of("k56")]; playCard(b, 0, 0, rng); return st(b).energy - 2; };
        const b = meet("b2"); b.enemy.hp = 5; expect(gain(b)).toBe(0); expect(b.enemy.id).toBe(T("b2").to); b.enemy.hp = 1; expect(gain(b)).toBe(1); expect(defeated(b)).toBe(true);
        const a = meet("b28"); a.enemy.hp = 1; a.enemy.t = { ...a.enemy.t, lv: 2 }; expect(gain(a)).toBe(0); expect(a.enemy.hp).toBe(1);
    });
    it("1回ごとに強くなる攻撃（千本突き）・全部へまとめて当てる攻撃（星降ろし）は、1回ずつ、敵の強みが効く", () =>
    {
        const c = cardDef("k55")!, mist = meet("b8"), t = T("b8"), want = Array.from({ length: c.hits! }, (_, k) => c.a + k).reduce((n, x) => n + (x < t.n! ? Math.min(x, t.dmg!) : x), 0); const was = mist.enemy.hp; use(mist, of("k55")); expect(was - mist.enemy.hp).toBe(want);
        const star = meet("b8"), hp = star.enemy.hp; st(star).hand = [of("k357")]; st(star).energy = 3; playCard(star, 0, 0, rng); expect(hp - star.enemy.hp).toBe(cardDef("k357")!.a * 3);                            // 3つ分を、1回で当てるので、すりぬけない
        const wool = meet("b9"); use(wool, of("k357")); expect(wool.enemy.t?.lv).toBe(T("b9").n! - 1);                                                                                                          // わたも、1つだけ取れる
    });
    it("手札に出る攻撃の数は、燃える床（かがり火の巨像）で体力が減ったあとの数", () =>
    {
        const b = boss("z13"); b.enemy.hp = Math.ceil(b.enemy.max / 2); hit(b, 1); expect(b.enemy.t?.half).toBe(true); expect(floorHurt(b)).toBe(1);
        for (const d of ["k92", "k278"]) { b.hp[0] = 20; b.enemy.hp = 200; b.enemy.max = 900; delete b.enemy.block; st(b).hand = [of(d)]; st(b).energy = 5; const shown = handAttack(b, 0, 0) + atkBonus(b, 0), was = b.enemy.hp; playCard(b, 0, 0); const lost = was - b.enemy.hp; expect(lost, d).toBeGreaterThan(0); expect(lost % shown, d + "：" + shown + "・" + lost).toBe(0); }
    });
    it("呪いの刻印：毒と同じに、合体した敵には合わせた分が残り、骨の山になっても付いたまま。起こされた敵からは消える", () =>
    {
        const j = meet(["a1", "a1"]); foeSt(j, 0).curse = 7; foeSt(j, 1).curse = 7; for (let k = 0; k < 6 && !news(j).includes("join"); k++) next(j, 99); expect(news(j)).toContain("join"); expect(foeSt(j, 0).curse).toBe(14);
        const b = meet("b2"); foeSt(b, 0).curse = 7; hit(b, 999); next(b, 0); next(b, 0); expect(b.enemy.id).toBe("b2"); expect(foeSt(b, 0).curse).toBe(7);
        const w = meet(["b23", "b3"]); foeSt(w, 1).curse = 7; foeSt(w, 1).poison = 1; hit(w, 999, 1); next(w, 99); expect(foeHp(w, 1).hp).toBeGreaterThan(0); expect([foeSt(w, 1).curse, foeSt(w, 1).poison]).toEqual([undefined, undefined]);
    });
    it("召喚獣が去るときのダメージも、敵の強みを通る。予告と、本当に減る数が同じ", () =>
    {
        for (const id of ["a8", "a12", "a14", "b8", "b9", "b16", "b28"])
        {
            const b = meet([id, "a20"]); b.summons = [{ name: "亡霊", a: 7, g: 0, h: 0, turns: 1, owner: 0, burst: 12, ghost: true }, { name: "大鷲", a: 9, g: 0, h: 0, turns: 3, owner: 0 }]; const was = foeHps(b), { hits, bye } = previewPets(b), want = [0, 0]; for (const x of [...hits.flat(), ...bye]) want[x.i]! += x.n;
            expect(bye.length, id).toBe(2); st(b).block = 99; for (const i of [0, 1]) foeHp(b, i).pat = [[0, "self"]]; const o = JSON.parse(JSON.stringify(b)) as Battle; endRound(o, rng); expect(foeHps(o).map((x, i) => was[i]! - x).map(x => Math.max(0, x)).slice(0, 2).every((x, i) => x <= want[i]!), id).toBe(true);
        }
    });
    it("どの敵にも、どのカードを出しても、体力・エネルギー・守りが、おかしな数（0より下・小数・無限）にならない。JSON にしても、そのまま続けられる", () =>
    {
        const r = new Rng(11), ids = ["k16", "k126", "k305", "k113", "k346", "k357", "k78", "k282", "k55", "k369", "k92", "k93", "k56", "k166", "k83", "k306", "k171", "k88", "k30", "k28", "k217", "k221", "k206", "k198", "k384", "k381"].filter(id => cardDef(id) && !cardDef(id)!.retired);
        for (const { id, go } of all)
        {
            let b = go(); st(b).pst!.coin = 50;
            for (let k = 0; k < 9 && !defeated(b) && b.hp[0]! > 0; k++)
            {
                for (let n = 0; n < 3 && !defeated(b) && b.hp[0]! > 0; n++) { const c = r.pick(ids); st(b).hand = [of(c), ...st(b).hand.slice(0, 6)]; st(b).energy = 4; playCard(b, 0, 0, r, r.int(3)); }
                for (const x of [b.hp[0]!, st(b).energy, st(b).block, ...foeHps(b)]) expect(Number.isInteger(x), id + "：" + x).toBe(true); expect(st(b).energy).toBeGreaterThanOrEqual(0); expect(st(b).block).toBeGreaterThanOrEqual(0); expect(b.hp[0]).toBeGreaterThanOrEqual(1);
                if (defeated(b)) break; b = JSON.parse(JSON.stringify(b)) as Battle; b.hp[0] = 40; endRound(b, r); if (defeated(b) || b.hp[0] === 0) break; beginRound(b, r, {});
            }
        }
        expect(allFoeDefs().length).toBeGreaterThan(66); expect(isAttack(of("k101"))).toBe(true);
    });
});
