import { describe, expect, it } from "vitest";
import { bandFor, drawnOf, foeTurnUnseen, hpsMeanwhile } from "../../src/client/battlediff";
import { Battle, PlayerBattle, addSummon, beginRound, endRound, endTurn, foeSt, newBattle } from "../../src/core/battle";
import { Rng } from "../../src/core/rng";
import { useFixedNumbers } from "../core/fixed";

useFixedNumbers();

const deck = Array.from({ length: 12 }, () => ({ a: 1, g: 0, n: 0 }));
function fight(people: number): { b: Battle; next: () => void }
{
    const rng = new Rng(7), ps = Array.from({ length: people }, (_, p) => p), b = newBattle("boss", { name: "的", max: 500, pat: [[1, "one"]] }, ps);
    beginRound(b, rng, Object.fromEntries(ps.map(p => [p, deck])));
    return { b, next: () => { endRound(b, rng); beginRound(b, rng, {}); } };
}

describe("敵のターンを見せるか", () =>
{
    it("ラウンドが変わったら、1回だけ見せる", () =>
    {
        const { b, next } = fight(1), prev = drawnOf(b, 0);
        expect(foeTurnUnseen(prev, b, false)).toBe(false);      // カードを出しただけ
        next();
        expect(foeTurnUnseen(prev, b, false)).toBe(true);
        prev.foe = b.turn;                                      // 見せ終わった
        expect(foeTurnUnseen(prev, b, false)).toBe(false);
    });
    it("倒れて戦いが終わったときも見せる。勝って終わったときと、前から倒れていたときは見せない", () =>
    {
        const { b } = fight(1), prev = drawnOf(b, 0);
        expect(foeTurnUnseen(prev, null, false)).toBe(false);
        expect(foeTurnUnseen(prev, null, true)).toBe(true);
        expect(foeTurnUnseen({ ...prev, hp: 0 }, null, true)).toBe(false);
        expect(foeTurnUnseen({ ...prev, foe: prev.round + 1 }, null, true)).toBe(false);      // もう見せた
    });
    it("出血・毒・召喚獣があると、敵の体力は、敵の行動より先に減る", () =>
    {
        const a = fight(1).b, c = fight(1).b;
        expect(drawnOf(a, 0).early).toBe(false);
        foeSt(a, 0).poison = 2; expect(drawnOf(a, 0).early).toBe(true);
        addSummon(c, 0, { name: "獣", a: 3, turns: 2 }); expect(drawnOf(c, 0).early).toBe(true);
    });
    it("敵の番の間は、減ったあとの体力を、前の画面の棒に入れる。別の敵に変わった所・いなくなった所・もどってきた所・増えた所は、次の画面まで待つ", () =>
    {
        const { b, next } = fight(1), foe = (id: string, hp: number, more = {}) => ({ id, name: id, max: 40, hp, pat: [[0, "self"]] as [number, "self"][], ...more });
        b.mobs = [foe("a1", 30), foe("a1", 30), foe("a16", 20), foe("z12h", 0)]; b.enemy.id = "a20"; foeSt(b, 0).poison = 3;
        const prev = drawnOf(b, 0), was = b.enemy.hp; next();
        b.mobs = [foe("a1b", 60), foe("a1", 0, { gone: true }), foe("a16", 26), foe("z12h", 20), foe("a16b", 10)];
        expect(hpsMeanwhile(prev, b)).toEqual([was - 3, undefined, undefined, 26, undefined, undefined]);
    });
});

describe("だれの番かの帯", () =>
{
    it("戦いの始まりと、ラウンドが変わったときに、自分の番を知らせる", () =>
    {
        const { b, next } = fight(1);
        expect(bandFor(null, b, 0, 0)).toBe("me");
        const prev = drawnOf(b, 0);
        expect(bandFor(prev, b, 0, 0)).toBeNull();              // 同じラウンドの間は、くり返さない
        next(); expect(bandFor(prev, b, 0, 0)).toBe("me");
    });
    it("先にターンを終えて待っている間は出さず、次のラウンドで出す", () =>
    {
        const { b, next } = fight(2), prev = drawnOf(b, 0);
        endTurn(b, 0); expect(bandFor(prev, b, 0, 0)).toBeNull();
        next(); expect(bandFor(prev, b, 0, 0)).toBe("me");
    });
    it("倒れている・観戦している間は、仲間の番と出す。見始めたときは出さない", () =>
    {
        const { b, next } = fight(2);
        expect(bandFor(null, b, 1, 0)).toBeNull();
        const seen = drawnOf(b, 1), own = drawnOf(b, 0);
        b.hp[0] = 0; b.down.push(0); next();
        expect((b.st[0] as PlayerBattle).done).toBe(true);
        expect(bandFor(own, b, 0, 0)).toBe("mates");
        expect(bandFor(seen, b, 1, 0)).toBe("mates");
    });
});
