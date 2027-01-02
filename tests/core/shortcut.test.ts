// 確認用の近道（ページのアドレスに ?floor=2 を付けると、2階から始まる）。遊んで直す間だけの物なので、近道を消すときに、このファイルも消す
import { describe, expect, it } from "vitest";
import gift from "../../data/shortcut.json";
import { cardDef, CHARACTERS, charDef, gearDef, maxHpOf, newRun, parseSave, passiveOptions, pendingFloor, pickPassive, type Run, sceneOf, serialize, starterDeck } from "../../src/core";
import { skipFirstFloor } from "../../src/core/shortcut";

const start = (seed: number, players: number): Run =>
{
    const run = newRun(seed, players, Array.from({ length: players }, (_, i) => CHARACTERS[(seed + i * 3) % CHARACTERS.length]?.id));
    skipFirstFloor(run);
    return run;
};

describe("2階から始める近道", () =>
{
    it("何人でも、2階の地図から始まり、全員が1階の分の持ち物を持っている", () =>
    {
        for (let seed = 1; seed <= 40; seed++) for (const players of [1, 2, 3, 4])
        {
            const run = start(seed, players);
            expect([run.floorIndex, run.status, run.floor.players.length]).toEqual([1, "playing", players]);
            for (const p of run.floor.players)
            {
                const m = run.members[p]!, first = starterDeck(charDef(m.char)?.role);
                expect(m.deck.length).toBe(first.length + (gift.cards[players - 1] ?? 0));
                for (const c of m.deck.slice(first.length)) expect(c.id === undefined ? c.a + c.g > 0 : cardDef(c.id) !== undefined, c.id).toBe(true);      // ご褒美には、名前の無い、数字だけのカードも出る
                expect([m.coin, m.relics.length, m.items.length]).toEqual([gift.coin, gift.relics[players - 1], 0]);
                expect(m.hp).toBe(Math.min(maxHpOf(m), gift.hp));
                expect([gearDef("weapon", m.weapon), gearDef("armor", m.armor)].every(g => g !== undefined)).toBe(true);
            }
        }
    });

    it("パッシブは、1階の分、2階の分の順に、いつもの画面で選べて、選ぶと歩ける", () =>
    {
        const run = start(7, 2);
        for (const p of [0, 1])
        {
            for (const floor of [1, 2])
            {
                expect([sceneOf(run, p), pendingFloor(run, p)]).toEqual(["passive", floor]);
                expect(pickPassive(run, p, passiveOptions(run.members[p]!.char, floor)[0]!.id)).toBe(true);
            }
            expect([sceneOf(run, p), run.members[p]!.passives.length]).toEqual(["map", 2]);
        }
    });

    it("同じ種なら同じ始まりになり、保存して読んでも変わらない", () =>
    {
        const run = start(11, 3), again = parseSave(serialize(run));
        expect(start(11, 3)).toEqual(run);
        expect(again.ok && again.run).toEqual(run);
    });
});
