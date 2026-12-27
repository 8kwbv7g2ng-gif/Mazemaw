// 群れ（敵が2体・3体の戦闘）の決まり：大技が同じ番に重ならない（battle.ts の spreadSkills）、1体ずつの攻撃が弱い（run.ts の startSoloBattle）
import { describe, expect, it } from "vitest";
import data from "../../data/enemies.json";
import { PASSIVES, allFoeDefs, type FoeDef, type Battle, type EnemySpec, type Foe, type PlayerBattle, Rng, beginRound, endRound, foeCount, foeHp, groupRule, intentOf, joinBattle, newRun, newSoloBattle, previewHits, skillNow, starterDeck, startSoloBattle } from "../../src/core";

type Spec = EnemySpec & { id: string; skill: { at: number }; alone?: boolean };
/** s1〜s10 は、前の版の1階の敵（old）。強みが無いので、群れの決まりだけを確かめられる */
const floors = data.floors as unknown as Spec[][], byId = (id: string): Spec => allFoeDefs().find((e: FoeDef) => e.id === id) as Spec;
/** 敵の攻撃の並び（強さの調整で数字が変わっても、テストが壊れないように、データから読む） */
const hits = (id: string): number[] => byId(id).pat.map(x => x[0] as number);
/** 番を始める前の、群れとの戦い */
function pack(specs: Spec[], pas: string[] = []): Battle
{
    const b = newSoloBattle(0, 0, specs[0] as Spec);
    b.mobs = specs.slice(1).map((e): Foe => ({ id: e.id, name: e.name, max: e.max, hp: e.max, pat: e.pat.map(x => [x[0] as number, "self"]) }));
    joinBattle(b, 0, starterDeck(), new Rng(1), 40, pas);
    return b;
}
/** n 番すすめて、番ごとに「敵ごとの [ダメージ, 大技か]」を返す */
function watch(b: Battle, n: number): [number, boolean][][]
{
    const rng = new Rng(1), size = 1 + (b.mobs?.length ?? 0);
    return Array.from({ length: n }, () => { beginRound(b, rng, { 0: [] }); return Array.from({ length: size }, (_, i): [number, boolean] => [intentOf(b, i).dmg, foeHp(b, i).hp > 0 && skillNow(b, i) !== null]); });
}

/** くっついて1体になる敵が、2体いるか */
const joins = (team: Spec[]): boolean => team.filter(e => e.id === "a1").length > 1;

describe("群れの大技をずらす", () =>
{
    // 階ごと・2体と3体で、テストを分ける。まとめると、GitHub の遅い機械で、1つのテストの制限（5秒）ぎりぎりになった（変更前は、1つで全部）
    for (const [n, all] of floors.entries()) for (const size of [2, 3]) it((n + 1) + "階のどの" + size + "体でも、大技は1番に1体まで。どの敵も、いつかは大技を出す", () =>
    {
        const rng = new Rng(7 + n), list = all.filter(e => !e.alone), pairs = list.flatMap(x => list.map(y => [x, y]));
        const trios = Array.from({ length: 1000 }, (_, i) => (list.length > 10 ? [rng.pick(list), rng.pick(list), rng.pick(list)] : [list[Math.floor(i / 100)]!, list[Math.floor(i / 10) % 10]!, list[i % 10]!]));      // 1・2階は20種より多く、3体の全部の組み合わせは多すぎるので、くじで1000組
        for (const team of size === 2 ? pairs : trios)
        {
            const b = pack(team), log = watch(b, 16), name = team.map(e => e.name).join("・");
            expect(Math.max(...log.map(t => t.filter(f => f[1]).length)), name).toBeLessThanOrEqual(1);
            team.forEach((e, i) => { if (e.pat.length > 1 && !joins(team) && e.id !== "b27") expect(log.filter(t => t[i]?.[1]).length, name + " " + i).toBeGreaterThanOrEqual(2); });      // あばら烏は、5番めに逃げるので、出せないこともある。並びが1つだけの敵の大技は、強みしだい（けずられたとき、火がそろったときなど）
        }
    });
    it("延ばした敵は、直前の行動をもう1回してから、次の番に大技を出す", () =>
    {
        const log = watch(pack([byId("s3"), byId("s1")]), 6);      // どちらも3番目が大技
        const [a, b, big] = hits("s1"); expect(log.map(t => t[0]?.[0])).toEqual([...hits("s3"), ...hits("s3")]); expect(log.map(t => t[1]?.[0])).toEqual([a, b, b, big, a, b]);
    });
    it("1番目が大技の敵（休みと交互）が3体でも、順番に出す。最初の番に延ばした敵は、休む", () =>
    {
        const log = watch(pack([byId("s4"), byId("s4"), byId("s4")]), 6);
        const big = hits("s4")[0]; expect(log.map(t => t.map(f => f[0]))).toEqual([[big, 0, 0], [0, big, 0], [0, 0, big], [big, 0, 0], [0, big, 0], [0, 0, big]]);
    });
    it("1体のときと、大技を持たない敵（ボスなど）は、並びのまま。延ばした回数も付かない", () =>
    {
        const big = hits("s4")[0], one = pack([byId("s4")]); expect(watch(one, 4).map(t => t[0]?.[0])).toEqual([big, 0, big, 0]); expect(one.enemy.late).toBeUndefined();
        const none = pack([byId("s4"), byId("s4")]); delete none.enemy.id; for (const m of none.mobs ?? []) delete m.id;
        expect(watch(none, 3).map(t => t.map(f => f[0]))).toEqual([[big, big], [0, 0], [big, big]]);
    });
    it("しびれて大技を出せない敵は、数えない（ほかの敵が代わりに出せる）。倒れた敵も数えない", () =>
    {
        const b = pack([byId("s3"), byId("s1")]); watch(b, 2); b.stun = 1;
        expect(watch(b, 1)[0]).toEqual([[0, false], [hits("s1")[2], true]]); expect(b.mobs?.[0]?.late).toBeUndefined();
        const c = pack([byId("s3"), byId("s1")]); watch(c, 2); c.enemy.hp = 0; watch(c, 1); expect(c.mobs?.[0]?.late).toBeUndefined();
    });
});

describe("大技と、パッシブの組み合わせ", () =>
{
    const withFx = (k: string): string => { const d = PASSIVES.find(x => k in x.fx); if (!d) throw new Error("パッシブがない " + k); return d.id; };
    /** n 番目の番まで進める（敵は攻撃せず、番だけ進む） */
    const upTo = (b: Battle, n: number): Battle => { const rng = new Rng(1); while (b.turn < n) beginRound(b, rng, {}); return b; };
    it("いちばん強い攻撃の番に守りが付くパッシブは、大技を延ばした番ではなく、実際に出す番に働く", () =>
    {
        const team = [byId("s3"), byId("s1")], id = withFx("bigHitBlock");       // 3番目に s3、延ばされた s1 は4番目
        const got = [2, 3, 4, 5].map(n => upTo(pack(team, [id]), n).st[0]?.block ?? 0);
        expect(got[0]).toBe(0); expect(got[1]).toBeGreaterThan(0); expect(got[2]).toBe(got[1]); expect(got[3]).toBe(0);
    });
    it("前の番と同じ攻撃を受け流すパッシブは、大技を延ばして同じ攻撃をくり返す番にも働く", () =>
    {
        // s4（大技・休み）が2体：2体目は、1番目の番を休んで、2番目の番に大技。同じ攻撃は続かないので、働かない
        const id = withFx("readParry"), none = upTo(pack([byId("s4"), byId("s4")], [id]), 6); expect(none.st[0]?.pst?.used).not.toContain("readParry");
        // u8 は、3つの番が全部違う強さ。2体目の u8 は、大技を延ばす3番目の番に、2番目と同じ攻撃をする
        const twin = pack([byId("u8"), byId("u8")], [id]); expect(new Set(hits("u8")).size).toBe(3);
        expect(upTo(twin, 2).parry ?? []).toEqual([]); expect(upTo(twin, 3).parry).toEqual([0]);
    });
    it("パッシブで攻撃を無かったことにした番は、大技の効果も付かない", () =>
    {
        const plain = upTo(pack([byId("s6")]), 4), saved = upTo(pack([byId("s6")], [withFx("nullHit")]), 4);
        for (const b of [plain, saved]) { expect(skillNow(b, 0)?.fx?.k).toBe("bleed"); endRound(b); }
        expect(plain.st[0]?.ail?.bleed).toHaveLength(1); expect(saved.hp[0]).toBe(40); expect(saved.st[0]?.ail).toBeUndefined();
    });
    it("受けるダメージの予告は、守りくずしの大技も入れて、敵ごとに実際と同じになる", () =>
    {
        const b = upTo(pack([byId("s4"), byId("s1")]), 1); (b.st[0] as PlayerBattle).block = 10;
        const [big = 0] = hits("s4"), [first = 0] = hits("s1"), want = [big - 5, Math.max(0, first - 10)];      // 守りくずし：10 のうち、効くのは半分
        expect(previewHits(b, 0)).toEqual(want); expect(endRound(b).damage[0]).toBe(want[0]! + want[1]!);
    });
});

describe("群れの攻撃の割合", () =>
{
    it("2体・3体のときは、決めた割合に下がる。1体のときは、そのまま。休み（0）は休みのまま", () =>
    {
        const g = groupRule(), seen: Record<number, number> = {};
        expect([g.twoAttackPercent, g.threeAttackPercent]).toEqual([75, 60]);      // ユーザーが選んだ割合（2026-12-24）
        for (let floor = 0; floor < 3; floor++) for (let seed = 1; seed <= 80; seed++)
        {
            const run = newRun(seed, 1); run.floorIndex = floor;
            const b = startSoloBattle(run, 0, true), n = Array.from({ length: foeCount(b) }, (_, i) => foeHp(b, i)).filter(f => !f.t?.minion).length, percent = n === 1 ? 100 : n === 2 ? g.twoAttackPercent : g.threeAttackPercent;
            seen[n] = (seen[n] ?? 0) + 1;
            for (let i = 0; i < n; i++) { const f = foeHp(b, i); expect(f.pat.map(x => x[0]), f.name).toEqual(byId(f.id as string).pat.map(x => Math.floor(((x[0] as number) * percent + 50) / 100))); }
        }
        expect(Object.keys(seen)).toEqual(["1", "2", "3"]);
    });
    it("弱くしても、大技はその敵のいちばん強い攻撃のまま", () =>
    {
        const g = groupRule();
        for (const e of floors.flat().filter(x => x.skill)) for (const percent of [g.twoAttackPercent, g.threeAttackPercent])
        {
            const cut = e.pat.map(x => Math.floor(((x[0] as number) * percent + 50) / 100)), top = cut[e.skill.at - 1] as number;
            expect(cut.filter((_, i) => i !== e.skill.at - 1).every(x => x < top), e.name).toBe(true);
        }
    });
});
