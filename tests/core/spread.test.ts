// 群れ（敵が2体・3体の戦闘）の決まり：大技が同じ番に重ならない（battle.ts の spreadSkills）、1体ずつの攻撃が弱い（run.ts の startSoloBattle）
import { describe, expect, it } from "vitest";
import data from "../../data/enemies.json";
import { type Battle, type EnemySpec, type Foe, Rng, beginRound, foeCount, foeHp, groupRule, intentOf, joinBattle, newRun, newSoloBattle, skillNow, starterDeck, startSoloBattle } from "../../src/core";

type Spec = EnemySpec & { id: string; skill: { at: number } };
const floors = data.floors as unknown as Spec[][], byId = (id: string): Spec => floors.flat().find(e => e.id === id) as Spec;
/** 番を始める前の、群れとの戦い */
function pack(specs: Spec[]): Battle
{
    const b = newSoloBattle(0, 0, specs[0] as Spec);
    b.mobs = specs.slice(1).map((e): Foe => ({ id: e.id, name: e.name, max: e.max, hp: e.max, pat: e.pat.map(x => [x[0] as number, "self"]) }));
    joinBattle(b, 0, starterDeck(), new Rng(1), 40);
    return b;
}
/** n 番すすめて、番ごとに「敵ごとの [ダメージ, 大技か]」を返す */
function watch(b: Battle, n: number): [number, boolean][][]
{
    const rng = new Rng(1), size = 1 + (b.mobs?.length ?? 0);
    return Array.from({ length: n }, () => { beginRound(b, rng, { 0: [] }); return Array.from({ length: size }, (_, i): [number, boolean] => [intentOf(b, i).dmg, skillNow(b, i) !== null]); });
}

describe("群れの大技をずらす", () =>
{
    it("どの組み合わせ（2体・3体）でも、大技は1番に1体まで。どの敵も、いつかは大技を出す", () =>
    {
        for (const list of floors) for (const x of list) for (const y of list)
        {
            for (const team of [[x, y], ...list.map(z => [x, y, z])])
            {
                const log = watch(pack(team), 16), name = team.map(e => e.name).join("・");
                expect(Math.max(...log.map(t => t.filter(f => f[1]).length)), name).toBe(1);
                team.forEach((_, i) => expect(log.filter(t => t[i]?.[1]).length, name + " " + i).toBeGreaterThanOrEqual(2));
            }
        }
    });
    it("延ばした敵は、直前の行動をもう1回してから、次の番に大技を出す", () =>
    {
        const log = watch(pack([byId("s3"), byId("s1")]), 6);      // どちらも3番目が大技
        expect(log.map(t => t[0]?.[0])).toEqual([3, 3, 9, 3, 3, 9]); expect(log.map(t => t[1]?.[0])).toEqual([7, 7, 7, 11, 7, 7]);
    });
    it("1番目が大技の敵（休みと交互）が3体でも、順番に出す。最初の番に延ばした敵は、休む", () =>
    {
        const log = watch(pack([byId("s4"), byId("s4"), byId("s4")]), 6);
        expect(log.map(t => t.map(f => f[0]))).toEqual([[14, 0, 0], [0, 14, 0], [0, 0, 14], [14, 0, 0], [0, 14, 0], [0, 0, 14]]);
    });
    it("1体のときと、大技を持たない敵（ボスなど）は、並びのまま。延ばした回数も付かない", () =>
    {
        const one = pack([byId("s4")]); expect(watch(one, 4).map(t => t[0]?.[0])).toEqual([14, 0, 14, 0]); expect(one.enemy.late).toBeUndefined();
        const none = pack([byId("s4"), byId("s4")]); delete none.enemy.id; for (const m of none.mobs ?? []) delete m.id;
        expect(watch(none, 3).map(t => t.map(f => f[0]))).toEqual([[14, 14], [0, 0], [14, 14]]);
    });
    it("しびれて大技を出せない敵は、数えない（ほかの敵が代わりに出せる）。倒れた敵も数えない", () =>
    {
        const b = pack([byId("s3"), byId("s1")]); watch(b, 2); b.stun = 1;
        expect(watch(b, 1)[0]).toEqual([[0, false], [11, true]]); expect(b.mobs?.[0]?.late).toBeUndefined();
        const c = pack([byId("s3"), byId("s1")]); watch(c, 2); c.enemy.hp = 0; watch(c, 1); expect(c.mobs?.[0]?.late).toBeUndefined();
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
            const b = startSoloBattle(run, 0, true), n = foeCount(b), percent = n === 1 ? 100 : n === 2 ? g.twoAttackPercent : g.threeAttackPercent;
            seen[n] = (seen[n] ?? 0) + 1;
            for (let i = 0; i < n; i++) { const f = foeHp(b, i); expect(f.pat.map(x => x[0]), f.name).toEqual(byId(f.id as string).pat.map(x => Math.floor(((x[0] as number) * percent + 50) / 100))); }
        }
        expect(Object.keys(seen)).toEqual(["1", "2", "3"]);
    });
    it("弱くしても、大技はその敵のいちばん強い攻撃のまま", () =>
    {
        const g = groupRule();
        for (const e of floors.flat()) for (const percent of [g.twoAttackPercent, g.threeAttackPercent])
        {
            const cut = e.pat.map(x => Math.floor(((x[0] as number) * percent + 50) / 100)), top = cut[e.skill.at - 1] as number;
            expect(cut.filter((_, i) => i !== e.skill.at - 1).every(x => x < top), e.name).toBe(true);
        }
    });
});
