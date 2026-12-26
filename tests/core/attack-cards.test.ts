// 攻めのカードの見直し（2026-12-25）で足した効果と、4人のビルドの確かめ。
// 効果の数字は、強さの調整に左右されないように、決まった数字（fixed/numbers.json）で見る。
import { beforeAll, describe, expect, it } from "vitest";
import cards from "../../data/cards.json";
import characters from "../../data/characters.json";
import { Action, Battle, CARD_DEFS, Card, Rng, applyAction, beginRound, cardCost, cardDef, cardsForChar, chestCards, costText, endRound, endTurn, foeHp, foeSt, newRun, rarityOf, recipeFor, startSoloBattle } from "../../src/core";
import { handAttack } from "../../src/core/battle";
import { useFixedNumbers } from "./fixed";

type Put = { id?: string; a?: number; g?: number; n?: number };
const card = (x: Put): Card => ({ a: x.a ?? cardDef(x.id)?.a ?? 0, g: x.g ?? cardDef(x.id)?.g ?? 0, n: x.n ?? 0, ...(x.id ? { id: x.id } : {}) });

/** 1人の戦い。敵は体力300で、ほとんど痛くない。hand＝手札、draw＝山札（最後のカードから引く） */
function fight(hand: Put[], o: { draw?: Put[]; disc?: Put[]; energy?: number; hp?: number; mobs?: number; pas?: string[] } = {}): { b: Battle; s: NonNullable<Battle["st"][number]>; play: (i?: number) => string; fails: (i?: number) => string }
{
    const r = newRun(3, 1), b = startSoloBattle(r, 0);
    b.enemy.hp = b.enemy.max = 300; b.enemy.pat = [[1, "self"]];
    if (o.mobs) b.mobs = Array.from({ length: o.mobs }, () => ({ name: "的", max: 300, hp: 300, pat: [[1, "self"]] })); else delete b.mobs;
    b.hp[0] = r.members[0]!.hp = o.hp ?? 40;
    const s = b.st[0]!; s.hand = hand.map(card); s.draw = (o.draw ?? []).map(card); s.disc = (o.disc ?? []).map(card); s.energy = o.energy ?? 3; s.block = 0; s.pas = o.pas ?? [];
    const act = (a: Action): ReturnType<typeof applyAction> => applyAction(r, 0, a);
    return { b, s, play: (i = 0) => { const res = act({ t: "card", i }); if (!res.ok) throw new Error(res.reason); return res.note.msg; }, fails: (i = 0) => { const res = act({ t: "card", i }); return res.ok ? "" : res.reason; } };
}
const lost = (b: Battle, i = 0): number => 300 - foeHp(b, i).hp;
const bleeds = (b: Battle, i = 0): string => (foeSt(b, i).bleed ?? []).map(x => x.dmg + "x" + x.turns).join(" ");
const HIT: Put = { a: 5 }, WALL: Put = { g: 5 };

describe("攻めの見直し：新しい効果", () =>
{
    beforeAll(useFixedNumbers);

    it("千本突き：当たるたびに1ずつ強くなる（1＋2＋…＋6）。攻撃が上がっていれば、どの回にも足される", () =>
    {
        const t = fight([{ id: "k55" }]); t.play(); expect(lost(t.b)).toBe(21);
        const u = fight([{ id: "k75" }, { id: "k55" }]); u.play(); const up = u.b.bonus?.[0]?.a ?? 0; u.play(); expect(up).toBeGreaterThan(0); expect(lost(u.b)).toBe(21 + up * 6);
    });
    it("百裂拳：残りのエネルギーを全部使い、1つにつき3回。0では出せない。コストが下がる番は、回数はそのままで、下がった分が残る", () =>
    {
        for (const [en, hits] of [[3, 9], [1, 3], [5, 15]] as const) { const t = fight([{ id: "k78" }], { energy: en }); t.play(); expect(lost(t.b)).toBe(4 * hits); expect(t.s.energy).toBe(0); }
        const none = fight([{ id: "k78" }], { energy: 0 }); expect(none.fails()).toContain("エネルギー"); expect(none.s.hand.length).toBe(1);
        const cheap = fight([{ id: "k78" }], { energy: 3, pas: ["kiri-1C"] }); cheap.play(); expect(lost(cheap.b)).toBe(4 * 9); expect(cheap.s.energy).toBe(1);
        expect([costText(card({ id: "k78" })), costText(card({ id: "k78" }), 2), costText(card({ id: "k55" })), costText(card({ id: "k55" }), 0), costText(card({ a: 5 }))]).toEqual(["X", "X", "1", "0", "1"]);
        expect(rarityOf(card({ id: "k78" }))).toBe(2);
    });
    it("深い傷：敵に残っている出血を、全部強くする。出血が無ければ、ダメージだけ", () =>
    {
        const t = fight([{ id: "k22" }]); t.b.bleed = [{ dmg: 3, turns: 2 }, { dmg: 1, turns: 1 }]; t.play(); expect(lost(t.b)).toBe(8); expect(bleeds(t.b)).toBe("6x2 4x1");
        const u = fight([{ id: "k22" }]); u.play(); expect(lost(u.b)).toBe(8); expect(bleeds(u.b)).toBe("");
    });
    it("血の啜り込み・紅の導き・傷口を分け合う：敵が出血しているときだけ、引く・エネルギー・引く（3枚まで）", () =>
    {
        const draw = [HIT, HIT, HIT, HIT, HIT];
        const a = fight([{ id: "k293" }], { draw }); a.play(); expect(a.s.hand.length).toBe(0);
        const b = fight([{ id: "k293" }], { draw }); b.b.bleed = [{ dmg: 1, turns: 2 }]; b.play(); expect(b.s.hand.length).toBe(2);
        const c = fight([{ id: "k294" }]); c.play(); expect([c.s.energy, c.s.block]).toEqual([2, 4]);
        const d = fight([{ id: "k294" }], { mobs: 1 }); d.b.mobs![0]!.bleed = [{ dmg: 1, turns: 2 }]; d.play(); expect([d.s.energy, d.s.block]).toEqual([3, 4]);      // どの敵が出血していてもよい
        for (const [n, got] of [[0, 0], [2, 2], [5, 3]] as const) { const e = fight([{ id: "k342" }], { draw }); e.b.bleed = Array.from({ length: n }, () => ({ dmg: 1, turns: 2 })); e.play(); expect([e.s.hand.length, e.s.energy, e.b.hp[0]]).toEqual([got, 3, 39]); }
    });
    it("鈍い目覚め：これより前に出した「体力を減らすカード」の数だけ強い。自分の分は、次から数える。次の戦いには持ちこさない", () =>
    {
        const t = fight([{ id: "k296" }, { id: "k296" }, { id: "k296" }, HIT], { energy: 9 });
        t.play(); expect(lost(t.b)).toBe(5); t.play(); expect(lost(t.b)).toBe(5 + 9); t.play(1); t.play(); expect(lost(t.b)).toBe(5 + 9 + 5 + 13); expect(t.b.hp[0]).toBe(37);
        expect(startSoloBattle(newRun(3, 1), 0).st[0]!.pst?.hurtN).toBeUndefined();
    });
    it("鈍い目覚め：画面のカードに出す攻撃（handAttack）は、いま出したときのダメージと同じ", () =>
    {
        const t = fight([{ id: "k296" }, { id: "k296" }, { id: "k296" }, HIT], { energy: 9 });
        for (const want of [5, 9, 13]) { const shown = handAttack(t.b, 0, 0), before = lost(t.b); expect(shown).toBe(want); t.play(); expect(lost(t.b) - before).toBe(shown); }
        expect(handAttack(t.b, 0, 0)).toBe(5);                                                                     // ほかの攻撃は、そのまま
    });
    it("狂乱：山札の上から、攻撃カードだけを2枚、ただで出す。守りは山札に残る。何が出たかを知らせる", () =>
    {
        const t = fight([{ id: "k16" }], { draw: [{ a: 9 }, WALL, { a: 7 }, WALL, { a: 6 }], energy: 2 }), msg = t.play();
        expect(lost(t.b)).toBe(6 + 7); expect(t.s.energy).toBe(0); expect(t.s.draw).toEqual([card({ a: 9 }), card(WALL), card(WALL)]);
        expect(t.s.pst!.auto!.map(c => c.a)).toEqual([6, 7]); expect(msg).toContain("斬撃"); expect(msg).toContain("13"); expect(t.s.spent!.length).toBe(2);
        expect(t.s.played).toBe(1);                                                                                // 手で出したのは、狂乱の1枚だけ
    });
    it("狂乱：山札に攻撃が無ければ、捨て札を混ぜて探す。どこにも無ければ、何も出ずに終わる。体力が1になる千本桜は、勝手に出ない", () =>
    {
        const t = fight([{ id: "k16" }], { draw: [WALL], disc: [{ a: 6 }, { a: 7 }, WALL] }); t.play(); expect(lost(t.b)).toBe(13); expect(t.s.draw.length + t.s.disc.length).toBe(2);
        const u = fight([{ id: "k16" }], { draw: [WALL, { id: "k83" }] }); expect(u.play()).toContain("残っていなかった"); expect([lost(u.b), u.b.hp[0], u.s.draw.length]).toEqual([0, 40, 2]);
    });
    it("狂乱：出た攻撃も、手で出した攻撃と同じに数える（残影の型・疾風）。X のカードは、残りのエネルギーの分だけ当たり、払わない。どの敵に当たるかは、同じ種なら同じ", () =>
    {
        const t = fight([{ id: "k336" }, { id: "k16" }], { draw: [WALL, WALL, WALL, HIT, HIT] }); t.play(); t.play(); expect(t.s.hand.length).toBe(1);
        const e = fight([HIT, { id: "k16" }], { draw: [HIT, HIT], pas: ["kiri-2A"] }); e.play(); e.play(); expect([e.s.pst!.atk, e.s.energy]).toEqual([3, 1]);      // 3枚めの攻撃で、エネルギー＋1
        const x = fight([{ id: "k16" }], { draw: [WALL, { id: "k78" }], energy: 4 }); x.play(); expect(lost(x.b)).toBe(4 * 3 * 2); expect(x.s.energy).toBe(2);
        const go = (): number[] => { const w = fight([{ id: "k16" }], { draw: [HIT, HIT], mobs: 2 }); w.play(); return [0, 1, 2].map(i => lost(w.b, i)); };
        expect(go()).toEqual(go()); expect(go().reduce((n, v) => n + v, 0)).toBe(10);
    });
    it("暴走の昂ぶり：当ててから、残りの手札を全部捨てて、同じ枚数を引く。手札が無ければ、引かない", () =>
    {
        const t = fight([{ id: "k298" }, WALL, WALL], { draw: [HIT, HIT, HIT] }); t.play(); expect(lost(t.b)).toBe(6); expect(t.s.hand.map(c => c.a)).toEqual([5, 5]); expect(t.s.disc.length).toBe(2);
        const u = fight([{ id: "k298" }], { draw: [HIT, HIT] }); u.play(); expect(u.s.hand.length).toBe(0);
    });
    it("残影の型：出したあとの攻撃2枚ごとに1枚引く。数えは次の番へ続く。2枚出すと、引く枚数がふえる", () =>
    {
        const draw = Array.from({ length: 12 }, () => WALL);
        const t = fight([{ id: "k336" }, HIT, HIT, HIT], { draw, energy: 9 }); t.play(); expect(t.s.block).toBe(4); t.play(); expect(t.s.hand.length).toBe(2); t.play(); expect(t.s.hand.length).toBe(1 + 1); t.play(); expect(t.s.pwx!.atkDrawK).toBe(1);
        endTurn(t.b, 0); endRound(t.b, new Rng(1)); beginRound(t.b, new Rng(1), {}); t.s.hand = [card(HIT)]; const left = t.s.draw.length; t.play(); expect(t.s.draw.length).toBe(left - 1);
        const u = fight([{ id: "k336" }, { id: "k336" }, HIT, HIT], { draw, energy: 9 }); u.play(); u.play(); u.play(); u.play(); expect(u.s.hand.length).toBe(2);
    });
    it("痛みの輪：体力を減らすカードを出すたび、敵みんなに当たる。体力の減らないカードでは働かない。重ねると強くなる", () =>
    {
        const t = fight([{ id: "k337" }, { id: "k342" }, HIT], { mobs: 1, energy: 9 }); t.play(); expect([lost(t.b), lost(t.b, 1)]).toEqual([0, 0]); t.play(); expect([lost(t.b), lost(t.b, 1)]).toEqual([5, 5]); t.play(); expect(lost(t.b, 1)).toBe(5);
        const u = fight([{ id: "k337" }, { id: "k337" }, { id: "k342" }], { energy: 9 }); u.play(); u.play(); u.play(); expect(lost(u.b)).toBe(10);
        const w = fight([{ id: "k337" }, { id: "k342" }]); w.play(); w.b.enemy.hp = 5; w.play(); expect(foeHp(w.b, 0).hp).toBe(0);                                      // 輪の分で倒せる
    });
    it("ほどけない包帯：この戦いで失った体力の3割を回復する。失っていなければ、守りだけ", () =>
    {
        const t = fight([{ id: "k15", a: 1 }, { id: "k15", a: 1 }, { id: "k338" }], { energy: 9 }); t.play(); t.play(); const hp = t.b.hp[0]!; expect(hp).toBe(30); t.play(); expect(t.b.hp[0]).toBe(hp + 3); expect(t.s.block).toBe(4);
        const u = fight([{ id: "k338" }], { hp: 20 }); u.play(); expect([u.b.hp[0], u.s.block]).toEqual([20, 4]);
    });
    it("修羅道：その場で攻撃が上がり、毎番の始まりに、体力が1減って攻撃がさらに上がる。体力は1より減らない", () =>
    {
        const t = fight([{ id: "k339" }, HIT]); t.b.enemy.pat = [[0, "self"]]; t.play(); expect([t.b.bonus?.[0]?.a, t.b.hp[0], t.s.energy]).toEqual([3, 40, 3]);
        for (const [a, hp] of [[6, 39], [9, 38]] as const) { endTurn(t.b, 0); endRound(t.b, new Rng(1)); beginRound(t.b, new Rng(1), {}); expect([t.b.bonus?.[0]?.a, t.b.hp[0]]).toEqual([a, hp]); }
        t.b.hp[0] = 1; endTurn(t.b, 0); endRound(t.b, new Rng(1)); beginRound(t.b, new Rng(1), {}); expect(t.b.hp[0]).toBe(1);
    });
    it("ひるませ斬り・かすり傷：弱体を付ける／当たった回数だけ、別々の出血を付ける", () =>
    {
        const t = fight([{ id: "k340" }]); t.play(); expect(lost(t.b)).toBe(8); expect(foeSt(t.b, 0).weak).toBe(1);
        const u = fight([{ id: "k341" }]); u.play(); expect(lost(u.b)).toBe(9); expect(bleeds(u.b)).toBe("1x2 1x2 1x2");
        const w = fight([{ id: "k341" }], { pas: ["kiri-3A"] }); w.play(); expect(bleeds(w.b)).toBe("1x2 1x2 1x2 1x2");                                                  // 回数が増えれば、出血も増える
    });
    it("崖っぷち：体力が半分以下なら得をする。そうでなければ体力が減り、「体力を減らすカード」に数える", () =>
    {
        const low = fight([{ id: "k343" }], { hp: 20, draw: [HIT, HIT] }); low.play(); expect([low.s.energy, low.s.hand.length, low.b.hp[0], low.s.pst?.hurtN]).toEqual([5, 1, 20, undefined]);
        const high = fight([{ id: "k343" }], { hp: 21, draw: [HIT, HIT] }); high.play(); expect([high.s.energy, high.s.hand.length, high.b.hp[0], high.s.pst?.hurtN]).toEqual([3, 0, 19, 1]);
    });
});

describe("攻めの見直し：4人のビルドと、やめたカード", () =>
{
    type Def = (typeof CARD_DEFS)[number];
    const raw = cards.cards as unknown as Def[], def = (id: string): Def => raw.find(c => c.id === id)!;      // 強さの数字は見ないので、data/ をそのまま読む
    const role = characters.roles.attack.cards, builds = (characters.characters as { id: string; name: string; role: string; build?: string[] }[]).filter(c => c.role === "attack");
    /** 効果の組み合わせ（数の大きさは見ない）。これが同じなら、数字だけが違う似たカード */
    const kinds = (o: object, at = ""): string[] => Object.entries(o).flatMap(([k, v]) => at === "" && ["id", "name", "a", "g", "text", "pair", "by", "cost", "mergeOnly", "retired"].includes(k) ? [] : v && typeof v === "object" ? kinds(v, at + k + ".") : [at + k]);

    it("4人とも、ビルドのカードは20種。どれも、いま手に入る攻めのカードで、うち2種は合成専用。4人で攻めの60種を全部使う", () =>
    {
        expect(builds.map(c => c.name)).toEqual(["キリ", "ザクロ", "カンナ", "ザンク"]);
        for (const c of builds)
        {
            const list = c.build!; expect(new Set(list).size, c.name).toBe(20);
            for (const id of list) { expect(def(id), id).toBeDefined(); expect(def(id).retired, id).toBeUndefined(); expect(role.includes(id) || def(id).mergeOnly === true, id).toBe(true); }
            const made = list.filter(id => def(id).mergeOnly); expect(made.length, c.name).toBe(2);
            for (const m of made) expect(list.flatMap(x => list.map(y => recipeFor({ a: 0, g: 0, n: 0, id: x }, { a: 0, g: 0, n: 0, id: y }))).includes(m), c.name + "のビルドだけで「" + def(m).name + "」が作れる").toBe(true);
        }
        const all = new Set(builds.flatMap(c => c.build!)); expect(all.size).toBe(60); for (const id of role) expect(all.has(id), id).toBe(true);
    });
    it("4人とも、ビルドだけで、引くカードが2種以上、エネルギーが増えるカードが1種以上ある（手札が回る）", () =>
    {
        const draws = (d: Def): boolean => !!(d.draw || d.drawAttack || d.drawIfBleed || d.drawPerBleed || d.redraw || d.cliff?.draw || d.power?.atkDraw), fuel = (d: Def): boolean => !!(d.energy || d.energyIfBleed || d.cliff?.energy || d.power?.energy || d.free);
        for (const c of builds) { const l = c.build!.map(def); expect(l.filter(draws).length, c.name + "の引くカード").toBeGreaterThanOrEqual(2); expect(l.filter(fuel).length, c.name + "のエネルギー").toBeGreaterThanOrEqual(1); }
    });
    it("攻めの52種に、効果が同じで数字だけ違うカードは無い", () =>
    {
        const seen = new Map<string, string>();
        for (const id of role) { const d = def(id), key = (d.a > 0 ? "攻" : "") + (d.g > 0 ? "守" : "") + kinds(d).sort().join(); expect(seen.get(key), d.name + " と同じ効果").toBeUndefined(); seen.set(key, d.name); }
        expect(role.length).toBe(52);
    });
    it("やめた14枚は、どこからも出ない。持っていれば、いままでどおり使える", () =>
    {
        const gone = raw.filter(c => c.retired).map(c => c.id); expect(gone.length).toBe(14);
        const lists = Object.values(characters.roles).flatMap(r => r.cards); expect(lists.filter(id => gone.includes(id))).toEqual([]);
        const seen = new Set<string>();
        for (let i = 0; i < 60; i++) { for (const c of characters.characters) for (const x of cardsForChar(c.id, 4, 1, new Rng(i * 97 + 5))) if (x.id) seen.add(x.id); }
        for (const x of chestCards(1, l => l)) if (x.id) seen.add(x.id);
        expect(gone.filter(id => seen.has(id))).toEqual([]); expect(seen.size).toBeGreaterThan(200);
        for (const id of gone) { const t = fight([{ id }], { energy: 9 }); expect(() => t.play(), def(id).name).not.toThrow(); }
    });
    it("条件が合えば引けるカードは3枚まで。コスト0で2枚以上引けるものは、体力が減る", () =>
    {
        for (const d of raw)
        {
            const n = Math.max(d.drawIfBleed ?? 0, d.drawPerBleed ?? 0, d.cliff?.draw ?? 0); expect(n, d.name).toBeLessThanOrEqual(3);
            if (n > 1 && (d.cost ?? 1) === 0) expect(d.hurt ?? 0, d.name).toBeGreaterThan(0);
        }
        expect(cardCost(fight([{ id: "k342" }]).b, 0, card({ id: "k342" }))).toBe(0);
    });
});
