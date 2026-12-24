import { describe, it, expect } from "vitest";
import {
    Battle, CHARACTERS, Carry, GearDef, GearEffectKind, Rng, Run, TIER_NAMES, battleOf, beginRound, effectText, endRound, endTurn, gearDef, gearList, joinRunBattle, makeStock,
    newRun, nextBattleRound, parseSave, perkSum, pickGear, playCard, priceFor, restHeal, serialize, startBossBattle, startSoloBattle, tierOf, trapHit, applyAction,
} from "../../src/core";
import gear from "../../data/gear.json";

const WEAR: readonly GearDef[] = [...gearList("weapon"), ...gearList("armor")];
const STORY = WEAR.filter(g => g.from);                       // キャラが持っていたと考えられる装備
const names = CHARACTERS.map(c => c.name);

/** その装備を着けて、小鬼との戦いを始める */
function fight(id: string, hp = 40): { r: Run; b: Battle }
{
    const r = newRun(3, 1), m = r.members[0]!; m.hp = hp;
    if (gearDef("weapon", id)) m.weapon = id; else m.armor = id;
    const b = startSoloBattle(r, 0); b.enemy.hp = b.enemy.max = 200; b.enemy.pat = [[10, "self"]];
    return { r, b };
}
const hand = (b: Battle, ...c: { a: number; g: number; id?: string }[]): void => { const s = b.st[0]!; s.hand = c.map(x => ({ n: 0, ...x })); s.energy = 9; };
const bonus = (id: string): number => (gearDef("weapon", id) ?? gearDef("armor", id))!.bonus!;

describe("武器・防具50種（data/gear.json）", () =>
{
    it("50種：ノーマル20・特殊効果20・レア10。武器25・防具25。id は重ならない", () =>
    {
        expect(STORY.length).toBe(50);
        expect([1, 2, 3].map(t => STORY.filter(g => tierOf(g) === t).length)).toEqual([20, 20, 10]);
        expect(gearList("weapon").filter(g => g.from).length).toBe(25);
        expect(new Set(WEAR.map(g => g.id)).size).toBe(WEAR.length);
        expect(new Set(WEAR.map(g => g.name)).size).toBe(WEAR.length);
        expect(TIER_NAMES.length).toBe(3);
    });
    it("20人全員に、ノーマルと特殊効果が1つずつあり、レアにも必ず出てくる。レアは2人以上の関係を表す", () =>
    {
        for (const c of CHARACTERS)
        {
            const mine = STORY.filter(g => g.from!.includes(c.id));
            expect(mine.filter(g => tierOf(g) === 1).length, c.name).toBe(1);
            expect(mine.filter(g => tierOf(g) === 2).length, c.name).toBe(1);
            expect(mine.some(g => tierOf(g) === 3), c.name).toBe(true);
        }
        for (const g of STORY) { for (const id of g.from!) expect(CHARACTERS.some(c => c.id === id), g.name).toBe(true); expect(g.from!.length > 1, g.name).toBe(tierOf(g) === 3); }
    });
    it("手がかりの文があり、持ち主の名前はどこにも書いていない（考える楽しみを残す）", () =>
    {
        for (const g of STORY)
        {
            expect(g.hint!.length, g.name).toBeGreaterThan(15);
            for (const n of names) expect(g.name + g.hint, g.name).not.toContain(n);
        }
    });
    it("段と中身がそろっている：ノーマルは＋だけ、特殊効果は1つ、レアは2つ。値段は、段が上なら高い", () =>
    {
        for (const g of WEAR) expect(g.effects?.length ?? 0, g.name).toBe(tierOf(g) - 1);
        const price = (t: number): number[] => STORY.filter(g => tierOf(g) === t).map(g => g.price);
        expect(Math.min(...price(3))).toBeGreaterThan(Math.max(...price(2)));
        expect(Math.max(...price(1))).toBeLessThan(Math.max(...price(2)));
    });
    it("どの効果にも、短い文とくわしい文がある。数値の入れ忘れ（{ }）が残っていない", () =>
    {
        for (const g of WEAR) for (const e of g.effects ?? []) for (const form of ["short", "text"] as const)
        {
            expect(effectText(e, form), g.name + "・" + e.effect).not.toBe("");
            expect(effectText(e, form)).not.toMatch(/[{}]/);
        }
        const used = new Set(WEAR.flatMap(g => (g.effects ?? []).map(e => e.effect)));
        expect(Object.keys(gear.effects).filter(k => !used.has(k as GearEffectKind))).toEqual([]);      // 使っていない説明が残っていない
    });
});

describe("装備の特殊効果（戦い）", () =>
{
    it("最初の番だけ：1枚多く引く・エネルギー・守り。2番目の番には残らない", () =>
    {
        const { r, b } = fight("w24"); expect(b.st[0]!.hand.length).toBe(6);
        endTurn(b, 0); endRound(b); nextBattleRound(r, b); expect(b.st[0]!.hand.length).toBe(5);
        expect(fight("w26").b.st[0]!.energy).toBe(4);
        const c = fight("a25"); expect(c.b.st[0]!.block).toBe(6);
        endTurn(c.b, 0); endRound(c.b); nextBattleRound(c.r, c.b); expect(c.b.st[0]!.block).toBe(0);
    });
    it("最初の攻撃だけ強い（ひび入りの水晶玉）", () =>
    {
        const { b } = fight("w18"); hand(b, { a: 5, g: 0 }, { a: 5, g: 0 });
        playCard(b, 0, 0); expect(b.enemy.hp).toBe(200 - 5 - bonus("w18") - 6);
        playCard(b, 0, 0); expect(b.enemy.hp).toBe(200 - 10 - 2 * bonus("w18") - 6);
    });
    it("体力が半分以下のときだけ、攻撃が強い（巻きなおした包帯）", () =>
    {
        const a = fight("a14", 21).b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.enemy.hp).toBe(195);
        const c = fight("a14", 20).b; hand(c, { a: 5, g: 0 }); playCard(c, 0, 0); expect(c.enemy.hp).toBe(192);
    });
    it("体力を賭けて攻撃＋（長すぎるマフラー）。体力は1より減らない", () =>
    {
        const { b } = fight("a23"); expect(b.hp[0]).toBe(37); expect(b.bonus![0]!.a).toBe(3);
        expect(fight("a23", 2).b.hp[0]).toBe(1);
    });
    it("出血・ほかの敵にも・毒", () =>
    {
        const a = fight("w15").b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.bleed).toEqual([{ dmg: 1, turns: 2 }]);
        const c = fight("w16").b; c.mobs = [{ name: "小鬼", max: 50, hp: 50, pat: [[1, "self"]] }]; hand(c, { a: 8, g: 0 });
        playCard(c, 0, 0, undefined, 0); expect(c.enemy.hp).toBe(190); expect(c.mobs[0]!.hp).toBe(47);                // 10 ダメージの 30％
        expect(fight("w19").b.poison).toBe(3);
    });
    it("攻められたとき：反撃・番の最初の攻撃を減らす・1度だけ倒れない", () =>
    {
        const a = fight("a15").b; endTurn(a, 0); endRound(a); expect(a.enemy.hp).toBe(198);
        const c = fight("a17").b; endTurn(c, 0); expect(endRound(c).damage[0]).toBe(7);
        const { r, b } = fight("w25", 5); endTurn(b, 0); expect(endRound(b).lost).toBe(false); expect(b.hp[0]).toBe(1);
        nextBattleRound(r, b); endTurn(b, 0); expect(endRound(b).lost).toBe(true);                                       // 2度目は倒れる
    });
    it("守りと回復：残った守りで殴る・毎番の全員の守りと回復・回復すると敵にダメージ", () =>
    {
        const a = fight("w17").b; a.st[0]!.block = 20; endTurn(a, 0); endRound(a); expect(a.enemy.hp).toBe(194);
        const { r, b } = fight("a26", 30); expect(b.st[0]!.block).toBe(2); expect(b.hp[0]).toBe(31);
        nextBattleRound(r, b); expect(b.st[0]!.block).toBe(2); expect(b.hp[0]).toBe(32);
        const c = fight("w22", 20).b; hand(c, { a: 0, g: 0, id: "k5" }); playCard(c, 0, 0); expect(c.enemy.hp).toBe(196);
    });
    it("仲間の攻撃に追撃（1人のときは自分の攻撃）・獣が来る・運まかせ", () =>
    {
        const a = fight("a19").b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.enemy.hp).toBe(193);
        const c = fight("w21").b; expect(c.summons!.length).toBe(1); endTurn(c, 0); endRound(c); expect(c.enemy.hp).toBe(197);
        expect(fight("a22").b.luck![0]).toBe(8);
    });
    it("武器と防具の同じ効果は、足し合わさる。レリックとも足し合わさる", () =>
    {
        const m: Carry = { weapon: "w18", armor: "a25", items: [], relics: ["r1"] };
        expect(perkSum(m, "startBlock")).toBe(5 + 6); expect(perkSum(m, "charge")).toBe(6); expect(perkSum(m, "luck")).toBe(0);
    });
    it("何も着けていなければ、戦いの形は前と同じ（余計な項目が増えない）", () =>
    {
        const r = newRun(3, 1), b = startSoloBattle(r, 0), s = b.st[0]!;
        expect(s.first).toBeUndefined(); expect(s.pwx?.lowAtk).toBeUndefined(); expect(b.gAll).toBeUndefined(); expect(b.luck).toBeUndefined(); expect(b.summons).toBeUndefined();
    });
    it("ボス戦に途中から入った人にも、最初の番の効果が付く。2番目からは付かない", () =>
    {
        const r = newRun(3, 2); r.members[1]!.weapon = "w26"; r.members[1]!.armor = "a25";
        const b = startBossBattle(r, 0); b.enemy.pat = [[0, "one"]]; joinRunBattle(r, 1);
        endTurn(b, 0); endRound(b); nextBattleRound(r, b);
        expect(b.st[1]!.energy).toBe(4); expect(b.st[1]!.block).toBe(6); expect(b.st[0]!.energy).toBe(3); expect(b.st[0]!.block).toBe(0);
        endTurn(b, 0); endTurn(b, 1); endRound(b); nextBattleRound(r, b);
        expect(b.st[1]!.energy).toBe(3); expect(b.st[1]!.block).toBe(0);
    });
});

describe("装備の特殊効果（地図・店）", () =>
{
    it("休憩・罠・買い物・勝ったとき", () =>
    {
        const r = newRun(3, 1), m = r.members[0]!;
        m.armor = "a20"; m.hp = 10; expect(restHeal(r, 0)).toBe(12 + 6);
        m.armor = "a18"; m.hp = 30; expect(trapHit(r, 0)).toBe(3);
        m.relics = ["r10"]; expect(trapHit(r, 0)).toBe(0); m.relics = [];                          // 幸運の硬貨と合わせて100％。マイナスにはならない
        m.armor = "a28"; expect(priceFor(m, 40)).toBe(34);
        m.armor = "a27"; m.weapon = "w28"; m.hp = 20; m.coin = 0;
        const b = startSoloBattle(r, 0); b.enemy.hp = 1; hand(b, { a: 5, g: 0 });
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
        expect(m.hp).toBe(24); expect(m.coin).toBe(10 + 6);
    });
    it("商人に並ぶ段の割合：決めた割合に近く、深い階ほどレアが多い。同じ店に同じ物は並ばない", () =>
    {
        const rng = new Rng(1), N = 4000;
        const share = [0, 1, 2].map(f =>
        {
            const n = [0, 0, 0];
            for (let i = 0; i < N; i++) { const l = pickGear("weapon", 2, f, rng); expect(l[0]!.id).not.toBe(l[1]!.id); for (const d of l) n[tierOf(d) - 1]!++; }
            return n.map(x => x / N / 2 * 100);
        });
        share.forEach((s, f) => s.forEach((x, t) => expect(Math.abs(x - gear.tierPercent[f]![t]!)).toBeLessThan(2.5)));
        expect(gear.tierPercent.every(p => p.reduce((a, b) => a + b, 0) === 100)).toBe(true);
        expect(share[2]![2]!).toBeGreaterThan(share[0]![2]! + 5);
    });
    it("50種とも、どこかの店に並ぶ", () =>
    {
        const seen = new Set<string>();
        for (let s = 0; s < 1500; s++) { const r = newRun(s, 1); r.floorIndex = s % 3; for (const g of makeStock(r)) if (g.kind === "weapon" || g.kind === "armor") seen.add(g.id); if (seen.size === WEAR.length) break; }
        expect(WEAR.filter(g => !seen.has(g.id)).map(g => g.name)).toEqual([]);
    });
    it("前からあった6種はそのまま。戦いの途中のセーブも、読んで続けられる", () =>
    {
        expect(["w1", "w2", "w3", "a1", "a2", "a3"].map(id => (gearDef("weapon", id) ?? gearDef("armor", id))!.bonus)).toEqual([2, 4, 1, 2, 4, 1]);
        const r = newRun(3, 1); r.members[0]!.armor = "a15"; startSoloBattle(r, 0);
        const l = parseSave(serialize(r)); expect(l.ok).toBe(true); if (!l.ok) return;
        const b = battleOf(l.run, 0)!, hp = b.enemy.hp; b.enemy.pat = [[5, "self"]]; endTurn(b, 0); endRound(b); expect(b.enemy.hp).toBe(hp - 2);
        beginRound(b, new Rng(1), {}); expect(b.counter![0]).toBe(2);
    });
});
