// カードの見直し（2026-12-25〜27。5つの役割とも済み）の、ビルドの確かめ。どのカードを入れたか・外したかを見る（強さの数字は見ない）
import { describe, expect, it } from "vitest";
import cards from "../../data/cards.json";
import characters from "../../data/characters.json";
import { CARD_DEFS, Rng, cardCost, cardsForChar, chestCards, recipeFor } from "../../src/core";
import { card, fight } from "./one-fight";

type Def = (typeof CARD_DEFS)[number];
const raw = cards.cards as unknown as Def[], def = (id: string): Def => raw.find(c => c.id === id)!;
const chars = characters.characters as { id: string; name: string; role: string; build?: string[] }[];
/** 見直した役割と、その4人 */
const DONE = [
    { role: "attack", label: "攻め", names: ["キリ", "ザクロ", "カンナ", "ザンク"] },
    { role: "defense", label: "守り", names: ["ノア", "ダリオ", "ベルタ", "レイ"] },
    { role: "support", label: "補助", names: ["ヴィオ", "クロエ", "ヨハン", "トモエ"] },
    { role: "heal", label: "回復", names: ["ユノ", "カルロ", "マリン", "ネロ"] },
    { role: "luck", label: "運まかせ", names: ["ジャック", "トビ", "ロッタ", "ノエル"] },
] as const;
/** 効果の組み合わせ（数の大きさは見ない）。これが同じなら、数字だけが違う似たカード */
const kinds = (o: object, at = ""): string[] => Object.entries(o).flatMap(([k, v]) => at === "" && ["id", "name", "a", "g", "text", "pair", "by", "cost", "mergeOnly", "retired"].includes(k) ? [] : v && typeof v === "object" ? kinds(v, at + k + ".") : [at + k]);
/** 1回で引ける枚数（条件がそろったとき） */
const drawsOf = (d: Def): number => Math.max(d.draw ?? 0, d.drawAttack ?? 0, d.drawIfBleed ?? 0, d.drawPerBleed ?? 0, d.cliff?.draw ?? 0, d.drawIfBlock?.n ?? 0, d.drawIfHit ?? 0, d.drawIfTaunt ?? 0, (d.drawAll ?? 0) + (d.drawSolo ?? 0), d.drawGuard ?? 0, d.calmDraw ?? 0, d.ifStance?.draw ?? 0, d.drawPerBuff ?? 0, d.drawPerEnergy ?? 0, d.drawPerStatus ?? 0, d.drawPerFollow ?? 0,
    d.drawPerHeal ?? 0, d.drawHeal ?? 0, d.drawIfDisc?.n ?? 0, d.fromDisc ?? 0, d.drawPerSummon ?? 0, d.drawIfPoison ?? 0, (d.draw ?? 0) + (d.drawIfLuck?.n ?? 0) + (d.drawIfGamble ?? 0), d.onHit?.draw ?? 0);
const draws = (d: Def): boolean => drawsOf(d) > 0 || !!(d.redraw || d.power?.atkDraw);
const fuel = (d: Def): boolean => !!(d.energy || d.energyIfBleed || d.cliff?.energy || d.power?.energy || d.free || d.energyPerHit || d.skillLess || d.power?.blockEnergy || (d.nextEnergy ?? 0) > 0 || d.energyPerSkill || d.buffLess || d.energyPerSummon || d.healFree || d.onceLess || d.onHit?.energy || d.onMiss?.energy || d.power?.missEnergy);

describe.each(DONE)("カードの見直し：$label", ({ role, label, names }) =>
{
    const ids = characters.roles[role].cards, builds = chars.filter(c => c.role === role);

    it("4人とも、ビルドのカードは20種。どれも、いま手に入るその役割のカードで、うち2種は合成専用。4人で60種を全部使う", () =>
    {
        expect(builds.map(c => c.name)).toEqual(names);
        for (const c of builds)
        {
            const list = c.build!; expect(new Set(list).size, c.name).toBe(20);
            for (const id of list) { expect(def(id), id).toBeDefined(); expect(def(id).retired, id).toBeUndefined(); expect(ids.includes(id) || def(id).mergeOnly === true, id).toBe(true); }
            const made = list.filter(id => def(id).mergeOnly); expect(made.length, c.name).toBe(2);
            for (const m of made) expect(list.flatMap(x => list.map(y => recipeFor({ a: 0, g: 0, n: 0, id: x }, { a: 0, g: 0, n: 0, id: y }))).includes(m), c.name + "のビルドだけで「" + def(m).name + "」が作れる").toBe(true);
        }
        const all = new Set(builds.flatMap(c => c.build!)); expect(all.size).toBe(60); for (const id of ids) expect(all.has(id), id).toBe(true);
    });
    it("4人とも、ビルドだけで、引くカードが2種以上、エネルギーの助けになるカードが1種以上ある（手札が回る）", () =>
    {
        for (const c of builds) { const l = c.build!.map(def); expect(l.filter(draws).length, c.name + "の引くカード").toBeGreaterThanOrEqual(2); expect(l.filter(fuel).length, c.name + "のエネルギー").toBeGreaterThanOrEqual(1); }
    });
    it(label + "の52種に、効果が同じで数字だけ違うカードは無い", () =>
    {
        const seen = new Map<string, string>();
        for (const id of ids) { const d = def(id), key = (d.a > 0 ? "攻" : "") + (d.g > 0 ? "守" : "") + kinds(d).sort().join(); expect(seen.get(key), d.name + " と同じ効果").toBeUndefined(); seen.set(key, d.name); }
        expect(ids.length).toBe(52);
    });
    it("カードの「対：」は、合成の相手の、いまの名前と合っている", () =>
    {
        for (const id of ids)
        {
            const mates = ids.filter(x => recipeFor({ a: 0, g: 0, n: 0, id }, { a: 0, g: 0, n: 0, id: x })).map(x => "対：" + def(x).name), pair = (def(id) as Def & { pair?: string }).pair;
            if (mates.length) expect(mates, def(id).name).toContain(pair); else expect(pair, def(id).name).toBeUndefined();
        }
    });
});

describe("カードの見直し：やめたカード", () =>
{
    it("やめた84枚（攻め14・守り17・補助17・回復17・運まかせ19）は、どこからも出ない。持っていれば、いままでどおり使える", () =>
    {
        const gone = raw.filter(c => c.retired).map(c => c.id); expect(gone.length).toBe(84);
        const lists = Object.values(characters.roles).flatMap(r => r.cards); expect(lists.filter(id => gone.includes(id))).toEqual([]);
        const seen = new Set<string>();
        for (let i = 0; i < 60; i++) { for (const c of characters.characters) for (const x of cardsForChar(c.id, 4, 1, new Rng(i * 97 + 5))) if (x.id) seen.add(x.id); }
        for (const x of chestCards(1, l => l)) if (x.id) seen.add(x.id);
        expect(gone.filter(id => seen.has(id))).toEqual([]); expect(seen.size).toBeGreaterThan(200);
        for (const id of gone) { const t = fight([{ id }], { energy: 9 }); expect(() => t.play(), def(id).name).not.toThrow(); }
    });
    it("条件が合えば引けるカードは3枚まで（はずれると1枚になる賭け「静かな思案」だけは、当たれば4枚）。コスト0で2枚以上引けるものは、体力か守りかコインが減る", () =>
    {
        for (const d of raw)
        {
            const n = drawsOf(d); expect(n, d.name).toBeLessThanOrEqual(d.gamble && (d.onMiss?.draw ?? 0) <= 1 ? 4 : 3);
            if (n > 1 && (d.cost ?? 1) === 0) expect((d.hurt ?? 0) + (d.payBlock ?? 0) + (d.payCoin ?? 0), d.name).toBeGreaterThan(0);
        }
        expect(cardCost(fight([{ id: "k342" }]).b, 0, card({ id: "k342" }))).toBe(0);
    });
});
