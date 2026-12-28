import { describe, it, expect } from "vitest";
import {
    Battle, CHARACTERS, Carry, GearDef, atkBonus, maxHpOf, restAmount, summonAtk, GearEffectKind, Rng, Run, TIER_NAMES, battleOf, beginRound, effectText, endRound, endTurn, gearDef, gearList, joinRunBattle, makeStock,
    newRun, nextBattleRound, ownerPlus, buy, wornPlus, parseSave, passiveDef, perkSum, pickGear, playCard, priceFor, restHeal, serialize, startBossBattle, startSoloBattle, tierOf, trapHit, applyAction,
} from "../../src/core";
import floors from "../../data/floors.json";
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
/** その装備の、効果の数値。数値は調整で変わるので、テストには直接書かず、データから読む */
const amt = (id: string, effect: GearEffectKind): number => (gearDef("weapon", id) ?? gearDef("armor", id))!.effects!.find(e => e.effect === effect)!.amount;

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
    it("段と中身がそろっている：ノーマルは＋だけ、特殊効果は1つ、レアは2つ。レアは、ほかのどれより高い。ノーマルのいちばん高い物も、特殊効果のいちばん高い物を超えない", () =>
    {
        for (const g of WEAR) expect(g.effects?.length ?? 0, g.name).toBe(tierOf(g) - 1);
        const price = (t: number): number[] => STORY.filter(g => tierOf(g) === t).map(g => g.price);
        expect(Math.min(...price(3))).toBeGreaterThan(Math.max(...price(2)));
        expect(Math.max(...price(1))).toBeLessThanOrEqual(Math.max(...price(2)));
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
        const { r, b } = fight("w24"); expect(b.st[0]!.hand.length).toBe(5 + amt("w24", "firstDraw"));
        endTurn(b, 0); endRound(b); nextBattleRound(r, b); expect(b.st[0]!.hand.length).toBe(5);
        expect(fight("w26").b.st[0]!.energy).toBe(3 + amt("w26", "firstEnergy"));
        const c = fight("a25"); expect(c.b.st[0]!.block).toBe(amt("a25", "startBlock"));
        endTurn(c.b, 0); endRound(c.b); nextBattleRound(c.r, c.b); expect(c.b.st[0]!.block).toBe(0);
    });
    it("最初の攻撃だけ強い（ひび入りの水晶玉）", () =>
    {
        const { b } = fight("w18"); hand(b, { a: 5, g: 0 }, { a: 5, g: 0 });
        playCard(b, 0, 0); expect(b.enemy.hp).toBe(200 - 5 - bonus("w18") - amt("w18", "charge"));
        playCard(b, 0, 0); expect(b.enemy.hp).toBe(200 - 10 - 2 * bonus("w18") - amt("w18", "charge"));
    });
    it("体力が半分以下のときだけ、攻撃が強い（巻きなおした包帯）", () =>
    {
        const a = fight("a14", 21).b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.enemy.hp).toBe(195);
        const c = fight("a14", 20).b; hand(c, { a: 5, g: 0 }); playCard(c, 0, 0); expect(c.enemy.hp).toBe(195 - amt("a14", "lowHpAtk"));
    });
    it("体力を賭けて攻撃＋（長すぎるマフラー）。増える攻撃は、失う体力より大きい。体力は1より減らない", () =>
    {
        const { b } = fight("a23"), n = amt("a23", "wager"); expect(b.hp[0]).toBe(40 - n); expect(b.bonus![0]!.a).toBe(n * gear.battle.wagerRate);
        expect(gear.battle.wagerRate).toBeGreaterThan(1);
        for (const form of ["short", "text"] as const) expect(effectText({ effect: "wager", amount: n }, form)).toContain("攻撃＋" + n * gear.battle.wagerRate + "。");
        expect(fight("a23", 2).b.hp[0]).toBe(1);
    });
    it("出血・ほかの敵にも・毒", () =>
    {
        const a = fight("w15").b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.bleed).toEqual([{ dmg: amt("w15", "bleed"), turns: gear.battle.bleedTurns }]);
        const c = fight("w16").b; c.mobs = [{ name: "小鬼", max: 50, hp: 50, pat: [[1, "self"]] }]; hand(c, { a: 8, g: 0 });
        const hit = 8 + bonus("w16"); playCard(c, 0, 0, undefined, 0); expect(c.enemy.hp).toBe(200 - hit); expect(c.mobs[0]!.hp).toBe(50 - hit * amt("w16", "splash") / 100);
        expect(fight("w19").b.poison).toBe(amt("w19", "startPoison"));
    });
    it("攻められたとき：反撃・番の最初の攻撃を減らす・1度だけ倒れない", () =>
    {
        const a = fight("a15").b; endTurn(a, 0); endRound(a); expect(a.enemy.hp).toBe(200 - amt("a15", "counter"));
        const c = fight("a17").b; endTurn(c, 0); expect(endRound(c).damage[0]).toBe(10 - amt("a17", "cut"));
        const { r, b } = fight("w25", 5); endTurn(b, 0); expect(endRound(b).lost).toBe(false); expect(b.hp[0]).toBe(1);
        nextBattleRound(r, b); endTurn(b, 0); expect(endRound(b).lost).toBe(true);                                       // 2度目は倒れる
    });
    it("守りと回復：残った守りで殴る・毎番の全員の守りと回復・回復すると敵にダメージ", () =>
    {
        const a = fight("w17").b; a.st[0]!.block = 20; endTurn(a, 0); endRound(a); expect(a.enemy.hp).toBe(200 - 20 * amt("w17", "endAtk") / 100);
        const { r, b } = fight("a26", 30), g = amt("a26", "gAll"), h = amt("a26", "regen"); expect(b.st[0]!.block).toBe(g); expect(b.hp[0]).toBe(30 + h);
        nextBattleRound(r, b); expect(b.st[0]!.block).toBe(g); expect(b.hp[0]).toBe(30 + 2 * h);
        const c = fight("w22", 20).b; hand(c, { a: 0, g: 0, id: "k5" }); playCard(c, 0, 0); expect(c.enemy.hp).toBe(200 - amt("w22", "healDmg"));
    });
    it("仲間の攻撃に追撃（1人のときは自分の攻撃）・獣が来る・運まかせ", () =>
    {
        const a = fight("a19").b; hand(a, { a: 5, g: 0 }); playCard(a, 0, 0); expect(a.enemy.hp).toBe(195 - amt("a19", "assist"));
        const c = fight("w21").b; expect(c.summons!.length).toBe(1); endTurn(c, 0); endRound(c); expect(c.enemy.hp).toBe(200 - amt("w21", "startSummon"));
        expect(fight("a22").b.luck![0]).toBe(amt("a22", "luck"));
    });
    it("武器と防具の同じ効果は、足し合わさる。レリックとも足し合わさる", () =>
    {
        const m: Carry = { weapon: "w18", armor: "a25", items: [], relics: ["r1"] };
        expect(perkSum(m, "startBlock")).toBe(5 + amt("a25", "startBlock")); expect(perkSum(m, "charge")).toBe(amt("w18", "charge")); expect(perkSum(m, "luck")).toBe(0);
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
        expect(b.st[1]!.energy).toBe(3 + amt("w26", "firstEnergy")); expect(b.st[1]!.block).toBe(amt("a25", "startBlock")); expect(b.st[0]!.energy).toBe(3); expect(b.st[0]!.block).toBe(0);
        endTurn(b, 0); endTurn(b, 1); endRound(b); nextBattleRound(r, b);
        expect(b.st[1]!.energy).toBe(3); expect(b.st[1]!.block).toBe(0);
    });
});

describe("もとの持ち主が装備したとき", () =>
{
    const as = (char: string, weapon: string | null, armor: string | null): Carry => ({ weapon, armor, items: [], char });
    it("持ち主なら、武器・防具の＋がさらに増える。ほかの人が着けても、増えない。だれでも装備はできる", () =>
    {
        expect(gear.owner.weapon).toBeGreaterThan(0); expect(gear.owner.armor).toBeGreaterThan(0);
        for (const kind of ["weapon", "armor"] as const) for (const g of gearList(kind)) for (const c of CHARACTERS)
        {
            const m = kind === "weapon" ? as(c.id, g.id, null) : as(c.id, null, g.id), own = g.from?.includes(c.id) ? gear.owner[kind] : 0;
            expect(ownerPlus(m, kind), g.name + "・" + c.name).toBe(own);
            expect(wornPlus(m, kind), g.name + "・" + c.name).toBe(g.bonus! + own);
        }
        expect(ownerPlus(as("kiri", null, null), "weapon")).toBe(0);
        expect(ownerPlus({ weapon: "w4", armor: null, items: [] }, "weapon")).toBe(0);          // キャラが分からないときは、足さない
    });
    it("レアは、名前の出てくる人ならだれでも持ち主になる", () =>
    {
        for (const c of ["marin", "nero", "yuno"]) expect(ownerPlus(as(c, "w27", null), "weapon"), c).toBe(gear.owner.weapon);
        expect(ownerPlus(as("kiri", "w27", null), "weapon")).toBe(0);
    });
    it("戦いのダメージと守りに、本当に入る", () =>
    {
        const hit = (char: string): number => { const r = newRun(3, 1, [char]); r.members[0]!.weapon = "w4"; const b = startSoloBattle(r, 0); b.enemy.hp = b.enemy.max = 200; hand(b, { a: 5, g: 0 }); playCard(b, 0, 0); return 200 - b.enemy.hp; };
        expect(hit("kiri")).toBe(5 + bonus("w4") + gear.owner.weapon); expect(hit("noa")).toBe(5 + bonus("w4"));
        const wall = (char: string): number => { const r = newRun(3, 1, [char]); r.members[0]!.armor = "a6"; const b = startSoloBattle(r, 0); hand(b, { a: 0, g: 5 }); playCard(b, 0, 0); return b.st[0]!.block; };
        expect(wall("noa")).toBe(5 + bonus("a6") + gear.owner.armor); expect(wall("kiri")).toBe(5 + bonus("a6"));
    });
    it("買ったときの知らせで、持ち主だと分かる。ほかの人には、何も言わない", () =>
    {
        const say = (char: string): string =>
        {
            const r = newRun(3, 1, [char]); r.members[0]!.coin = 99;
            const got = buy(r, 0, [{ sid: "w0", kind: "weapon", id: "w4", price: 20 }], "w0"); return got.ok ? got.msg : got.reason;
        };
        expect(say("kiri")).toContain("なじむ"); expect(say("noa")).toContain("装備した"); expect(say("noa")).not.toContain("なじむ");
    });
});

describe("装備の特殊効果（地図・店）", () =>
{
    it("休憩・罠・買い物・勝ったとき", () =>
    {
        const r = newRun(3, 1), m = r.members[0]!;
        m.armor = "a20"; m.hp = 10; expect(restHeal(r, 0)).toBe(12 + amt("a20", "restPlus"));
        m.armor = "a18"; m.hp = 30; expect(trapHit(r, 0)).toBe(3);
        m.relics = ["r10"]; expect(trapHit(r, 0)).toBe(0); m.relics = [];                          // 幸運の硬貨と合わせて100％。マイナスにはならない
        m.armor = "a28"; expect(priceFor(m, 40)).toBe(34);
        m.armor = "a27"; m.weapon = "w28"; m.hp = 20; m.coin = 0;
        const b = startSoloBattle(r, 0); b.enemy.hp = 1; hand(b, { a: 5, g: 0 });
        expect(applyAction(r, 0, { t: "card", i: 0 }).ok).toBe(true);
        expect(m.hp).toBe(20 + amt("a27", "winHeal")); expect(m.coin).toBe(10 + amt("w28", "winCoin"));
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
    it("前からあった6種の id は、そのまま残っている（古いセーブが指している）。戦いの途中のセーブも、読んで続けられる", () =>
    {
        expect(["w1", "w2", "w3", "a1", "a2", "a3"].map(id => (gearDef("weapon", id) ?? gearDef("armor", id))!.name)).toEqual(["鉄の剣", "鋼の剣", "古びた短剣", "革の鎧", "鋼の鎧", "木の盾"]);
        const r = newRun(3, 1); r.members[0]!.armor = "a15"; startSoloBattle(r, 0);
        const l = parseSave(serialize(r)); expect(l.ok).toBe(true); if (!l.ok) return;
        const b = battleOf(l.run, 0)!, hp = b.enemy.hp; b.enemy.pat = [[5, "self"]]; endTurn(b, 0); endRound(b); expect(b.enemy.hp).toBe(hp - amt("a15", "counter"));
        beginRound(b, new Rng(1), {}); expect(b.counter![0]).toBe(amt("a15", "counter"));
    });
});

describe("装備とパッシブを、いっしょに使う", () =>
{
    /** その効果を持つ装備を着け、パッシブを付けて、戦いを始める */
    function both(effect: GearEffectKind, passives: string[], hp = 40): { r: Run; b: Battle; n: number }
    {
        const g = STORY.find(x => x.effects?.some(e => e.effect === effect))!, r = newRun(3, 1), m = r.members[0]!;
        if (gearDef("weapon", g.id)) m.weapon = g.id; else m.armor = g.id;
        m.passives = passives; m.hp = hp;
        const b = startSoloBattle(r, 0);
        return { r, b, n: g.effects!.find(e => e.effect === effect)!.amount };
    }
    it("装備の「最初の番のエネルギー」は、「前の番から持ち越したエネルギー」には数えない", () =>
    {
        const { b, n } = both("firstEnergy", ["kuroe-2B"]);                      // 番の始まりの持ち越しが1以上なら、攻撃が上がる
        expect(n).toBeGreaterThan(0);
        expect(b.st[0]!.energy).toBe(3 + n);
        expect(atkBonus(b, 0)).toBe(b.bonus![0]!.a);                             // 持ち越しに数えると、ここが、その分だけ多くなる
    });
    it("最初の番の守りと、引く枚数は、足し合わさる", () =>
    {
        const { b, n } = both("firstDraw", ["kiri-1B"]);
        const r2 = newRun(3, 1); r2.members[0]!.passives = ["kiri-1B"];
        expect(b.st[0]!.hand.length).toBe(startSoloBattle(r2, 0).st[0]!.hand.length + n);
        const g = both("startBlock", ["carlo-2A"]);
        expect(g.b.st[0]!.block).toBe(14 + g.n);
    });
    it("「付ける毒＋」は、装備の最初の毒にも効く", () =>
    {
        const { b, n } = both("startPoison", ["yohan-1A"]);
        expect(b.poison).toBe(n + (passiveDef("yohan-1A")!.fx.poisonPlus ?? 0));
    });
    it("「召喚獣が戦う番＋」は、装備の獣にも効く", () =>
    {
        const { b, n } = both("startSummon", ["marin-2B"]);
        expect(b.summons).toHaveLength(1);
        expect(b.summons![0]!.turns).toBe(gear.battle.summon.turns + 3);
        expect(summonAtk(b, b.summons![0]!)).toBe(n);
    });
    it("装備ではじめに失う体力は、「失った体力の分、攻撃が増える」に数える", () =>
    {
        const { r, b, n } = both("wager", ["kanna-3C"]);
        expect(b.hp[0]).toBe(40 - n);
        expect(atkBonus(b, 0)).toBe(b.bonus![0]!.a + n);
        expect(r.members[0]!.passives).toEqual(["kanna-3C"]);
    });
    it("体力が半分以下の攻撃＋は足し合わさり、カードの絵に出す数（atkBonus）にも入る。半分は、パッシブで増えた上限で数える", () =>
    {
        const lo = both("lowHpAtk", ["zanku-1A"], 20);
        expect(atkBonus(lo.b, 0)).toBe(lo.b.bonus![0]!.a + lo.n + passiveDef("zanku-1A")!.fx.lowAtk!);
        const top = floors.player.hp + passiveDef("carlo-1B")!.fx.hpMax!, up = both("lowHpAtk", ["carlo-1B"], Math.floor(top / 2));      // 墓守の体で増えた上限の、ちょうど半分
        expect(atkBonus(up.b, 0)).toBe(up.b.bonus![0]!.a + up.n);
        up.b.hp[0] = Math.floor(top / 2) + 1;
        expect(atkBonus(up.b, 0)).toBe(up.b.bonus![0]!.a);
    });
    it("戦いの外の効果も足し合わさる：休憩・商人の値引き。勝ったあとの回復は、パッシブで増えた上限まで", () =>
    {
        const m = newRun(3, 1).members[0]!, base = restAmount(m);
        const rest = STORY.find(x => x.effects?.some(e => e.effect === "restPlus"))!, off = STORY.find(x => x.effects?.some(e => e.effect === "shopDiscount"))!;
        if (gearDef("weapon", rest.id)) m.weapon = rest.id; else m.armor = rest.id;
        m.passives = ["kanna-1B"];
        expect(restAmount(m)).toBe(base + 18 + rest.effects!.find(e => e.effect === "restPlus")!.amount);
        const o = newRun(3, 1).members[0]!; if (gearDef("weapon", off.id)) o.weapon = off.id; else o.armor = off.id; o.passives = ["lotta-2C"];
        expect(priceFor(o, 100)).toBe(100 - 30 - off.effects!.find(e => e.effect === "shopDiscount")!.amount);
        const top = floors.player.hp + passiveDef("carlo-1B")!.fx.hpMax!, w = both("winHeal", ["carlo-1B"], top - 2), me = w.r.members[0]!;
        w.b.enemy.hp = 1; w.b.mobs = [];
        hand(w.b, { a: 5, g: 0 });
        expect(applyAction(w.r, 0, { t: "card", i: 0 }).ok).toBe(true);
        expect(maxHpOf(me)).toBe(top);
        expect(me.hp).toBe(top);
    });
});
