import { describe, expect, it } from "vitest";
import cardsData from "../../data/cards.json";
import {
    CARD_DEFS, CHARACTERS, Card, Rng, beginRound, cardDef, cardsForChar, chestCards, endRound, joinBattle, mergeCard, newRun, newSoloBattle, parseSave, playCard, rarityOf, roleCardIds, serialize, starterDeck,
} from "../../src/core";

/*
 * 役割ごとの最初のデッキ（2026-12-25 ユーザーが決めた）。数字は仮で、これからも動くので、ここでは「どちらが大きいか」だけを見る。
 */
const ROLES = ["attack", "defense", "support", "heal", "luck"];
const STARTERS = CARD_DEFS.filter(d => d.starter);
const plainAtk = (role: string): number => Math.max(...starterDeck(role).filter(c => c.id === undefined).map(c => c.a));
const plainDef = (role: string): number => Math.max(...starterDeck(role).filter(c => c.id === undefined).map(c => c.g));
const own = (role: string): Card => starterDeck(role).find(c => c.id !== undefined) as Card;

describe("役割ごとの最初のデッキ", () =>
{
    it("どの役割も9枚で、その役割だけの専用カードが2枚入っている。数字はカードの表と同じ", () =>
    {
        expect(Object.keys(cardsData.starterByRole).sort()).toEqual([...new Set(CHARACTERS.map(c => c.role))].sort());
        for (const r of ROLES)
        {
            const d = starterDeck(r), mine = d.filter(c => c.id !== undefined);
            expect(d.length, r).toBe(starterDeck().length); expect(mine.length, r).toBe(2); expect(mine[0], r).toEqual(mine[1]);
            const def = cardDef(own(r).id)!; expect([def.a, def.g, def.starter], r).toEqual([own(r).a, own(r).g, true]);
        }
        expect(STARTERS.length).toBe(ROLES.length); expect(new Set(ROLES.map(r => own(r).id)).size).toBe(ROLES.length);
    });
    it("攻めは攻撃がいちばん高くて守りが低い。守りは守りがいちばん高い。守り・補助・回復は、攻撃が共通の数字より低い", () =>
    {
        const base = starterDeck(), a = Math.max(...base.map(c => c.a)), g = Math.max(...base.map(c => c.g));
        for (const r of ROLES.filter(x => x !== "attack")) { expect(plainAtk("attack"), r).toBeGreaterThan(plainAtk(r)); expect(plainDef("attack"), r).toBeLessThan(plainDef(r)); }
        for (const r of ROLES.filter(x => x !== "defense")) expect(plainDef("defense"), r).toBeGreaterThan(plainDef(r));
        for (const r of ["defense", "support", "heal"]) expect(plainAtk(r), r).toBeLessThan(a);
        expect([plainAtk("luck"), plainDef("luck")]).toEqual([a, g]);
    });
    it("挑戦を始めると、選んだキャラの役割のデッキになる。役割が分からないときは、共通のデッキ", () =>
    {
        const r = newRun(3, 4, ["yuno", "kiri", "noa", "jack"]);
        expect([0, 1, 2, 3].map(p => r.members[p]!.deck)).toEqual(["heal", "attack", "defense", "luck"].map(x => starterDeck(x)));
        expect(starterDeck("なし")).toEqual(starterDeck());
        for (const c of CHARACTERS) expect(newRun(1, 1, [c.id]).members[0]!.deck, c.id).toEqual(starterDeck(c.role));
    });
    it("前からの続き（セーブ）は、そのときのデッキのまま", () =>
    {
        const r = newRun(3, 1, ["kiri"]); r.members[0]!.deck = starterDeck();      // 役割ごとになる前のデッキ
        const got = parseSave(serialize(r)); expect(got.ok && got.run.members[0]!.deck).toEqual(starterDeck());
    });
    it("最初のデッキの専用カードは、宝箱・ご褒美・商人には出ない", () =>
    {
        const ids = new Set(STARTERS.map(d => d.id));
        for (const r of ROLES) expect(roleCardIds(r).filter(i => ids.has(i)), r).toEqual([]);
        chestCards(1, pool => { expect(pool.filter(c => c.id !== undefined && ids.has(c.id))).toEqual([]); return []; });
        for (const c of CHARACTERS) for (const x of cardsForChar(c.id, 80, 1, new Rng(7))) expect(ids.has(x.id ?? ""), c.id).toBe(false);
        for (const d of STARTERS) expect(rarityOf(d), d.name).toBe(1);               // 「1戦1回」でも「レア」とは出さない
    });
    it("2枚を合成すると、効果を残したまま強くなる", () =>
    {
        for (const r of ROLES) { const c = own(r), m = mergeCard(c, c); expect(m.id, r).toBe(c.id); expect(m.n, r).toBe(1); expect(m.a + m.g, r).toBeGreaterThan(2 * (c.a + c.g)); }
    });
});

describe("最初のデッキの専用カードの効き目", () =>
{
    /** 2人の戦い。0番が、役割 role の専用カードだけを手札に持つ */
    function duel(role: string, seed = 1): { b: ReturnType<typeof newSoloBattle>; c: Card; def: NonNullable<ReturnType<typeof cardDef>>; rng: Rng }
    {
        const rng = new Rng(seed), b = newSoloBattle(0, 0, { name: "的", max: 500, pat: [[1, "self"]] }), c = own(role);
        for (const p of [0, 1]) joinBattle(b, p, starterDeck(role), rng, 20);
        beginRound(b, rng, {}); b.st[0]!.hand = [{ ...c }]; b.st[0]!.block = 0;
        return { b, c, def: cardDef(c.id)!, rng };
    }
    it("踏み込み斬り：2回当たる", () =>
    {
        const { b, c, def, rng } = duel("attack"); expect(playCard(b, 0, 0, rng)).toBe(true);
        expect(def.hits).toBe(2); expect(500 - b.enemy.hp).toBe(c.a * 2);
    });
    it("盾の構え：守りを得て、攻撃されると反撃する", () =>
    {
        const { b, c, def, rng } = duel("defense"); playCard(b, 0, 0, rng); expect(b.st[0]!.block).toBe(c.g);
        const hp = b.enemy.hp; endRound(b, rng); expect(hp - b.enemy.hp).toBe(def.counter); expect(b.hp[0]).toBe(20);
    });
    it("合図：守りと、カード1枚。次の攻撃は、自分も仲間も強くなる（1人でも役に立つ）", () =>
    {
        const { b, c, def, rng } = duel("support"); playCard(b, 0, 0, rng);
        expect(b.st[0]!.block).toBe(c.g); expect(b.st[0]!.hand.length).toBe(1);
        for (const p of [0, 1]) { b.st[p]!.hand = [{ a: 5, g: 0, n: 0 }]; const hp = b.enemy.hp; playCard(b, p, 0, rng); expect(hp - b.enemy.hp, p + "番").toBe(5 + def.nextAtkAll!); }
    });
    it("小さな祈り：守りを得て、いちばん傷ついた人を回復する。1戦に1回（弱い敵を残して回復し続けられない）", () =>
    {
        const { b, c, def, rng } = duel("heal"); b.hp[1] = 5; playCard(b, 0, 0, rng);
        expect(b.st[0]!.block).toBe(c.g); expect(b.hp[1]).toBe(5 + def.heal!);
        expect(def.once).toBe(true); expect([...b.st[0]!.disc, ...(b.st[0]!.spent ?? [])]).toEqual([]);      // 1戦1回のカードは、捨て札にも、脇にも行かない
    });
    it("コイン投げ：当たればダメージだけ、はずれれば守りだけ。どちらも起きる", () =>
    {
        const seen = new Set<string>();
        for (let s = 1; s <= 40; s++)
        {
            const { b, c, def, rng } = duel("luck", s); playCard(b, 0, 0, rng); const dmg = 500 - b.enemy.hp, block = b.st[0]!.block;
            expect([[c.a, 0], [0, def.onMiss!.g]]).toContainEqual([dmg, block]); seen.add(dmg ? "当" : "外");
        }
        expect(seen.size).toBe(2);
    });
});
