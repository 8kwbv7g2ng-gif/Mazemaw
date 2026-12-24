import { describe, expect, it } from "vitest";
import enemies from "../../data/enemies.json";
import floors from "../../data/floors.json";
import { CARD_DEFS, PASSIVES, enemyPercent, rarityOf } from "../../src/core/index";

/*
 * いまの data/ の数字の確かめ。強さを調整したときに、説明文の直し忘れや、極端な数字に気づくためのもの。
 */
/** 中にある数字を全部集める（入れ子も） */
const numbers = (o: unknown): number[] => (typeof o === "number" ? [Math.abs(o)] : o && typeof o === "object" ? Object.values(o).flatMap(numbers) : []);
/** 文に出てくる数字。「2倍」「2番目」「2回出せる」のような言い回しの数は、効果の数値としては持っていないので見ない */
const inText = (t: string): number[] => (t.replace(/\d+(倍|番目|回出せる)/g, "").match(/\d+/g) ?? []).map(Number);
/** 数字がコードの決まりの側にあるもの（id：文に出てもよい数） */
const KNOWN: Record<string, number[]> = { k269: [30] };                              // 賭場の常連の「最大＋30％」

describe("説明文の数字と、効果の数字が合っている", () =>
{
    it("カード：文に出てくる数字は、必ずそのカードの数値にある", () =>
    {
        const bad = CARD_DEFS.flatMap(d =>
        {
            const have = new Set([...numbers(d), d.g + (d.selfG ?? 0), 1, ...(d.evolve ? [2] : []), ...(KNOWN[d.id] ?? [])]);   // 1＝「1枚」「1回」など／守りの連鎖の「自分は」は、全員の分との合計／「2回で」は合成の回数
            return inText(d.text).filter(n => !have.has(n)).map(n => d.id + " " + d.name + "：" + n + "「" + d.text + "」");
        });
        expect(bad.join("\n")).toBe("");
    });
    it("パッシブ：文に出てくる数字と、効果の数値が合っている", () =>
    {
        const words: [RegExp, number][] = [[/半分/, 50], [/1\.5倍/, 150], [/2倍/, 200], [/4割/, 40], [/3割/, 30], [/同じだけ|全部戻る|1\.5倍/, 100]];
        const bad = PASSIVES.flatMap(d =>
        {
            const fx = numbers(d.fx), text = d.text.replace(/1\.5倍|4分の1|[34]割/g, ""), have = new Set([...fx, 0, 1, ...(/2回以上|2倍|2体|3番/.test(text) ? [2, 3] : []), 95, 100]);
            const miss = inText(text).filter(n => !have.has(n)).map(n => d.id + " " + d.name + "：文の " + n + " が効果に無い「" + d.text + "」");
            for (const n of fx) if (n >= 2 && !((d.text.match(/\d+/g) ?? []) as string[]).includes(String(n)) && !words.some(([r, v]) => v === n && r.test(d.text)) && !["tomoe-3C", "jack-2C", "lotta-3B", "jack-3A"].includes(d.id)) miss.push(d.id + " " + d.name + "：効果の " + n + " が文に無い「" + d.text + "」");
            return miss;
        });
        expect(bad.join("\n")).toBe("");
    });
});

describe("強さが、極端にならない", () =>
{
    it("ふつうの敵の攻撃は、階が長引いて強くなっても、体力が満タンの人を一撃では倒せない。階が進むほど、敵は強くなる", () =>
    {
        const most = enemyPercent(999), top = (s: { pat: (string | number)[][] }): number => Math.max(...s.pat.map(x => Number(x[0])));
        for (const s of [...floors.floors.map(f => f.solo), ...enemies.floors.flat()]) expect(top(s) * most / 100).toBeLessThan(floors.player.hp);
        for (const f of floors.floors) expect(top(f.boss)).toBeLessThan(floors.player.hp);
        for (let i = 1; i < floors.floors.length; i++) for (const k of ["solo", "boss"] as const) { const a = floors.floors[i - 1]![k], b = floors.floors[i]![k]; expect(b.max).toBeGreaterThan(a.max); expect(top(b)).toBeGreaterThan(top(a)); }
    });
    it("何度でも出せるカードで、エネルギーが増え続けることは無い（増えるカードは、出した番のうちは引き直せないので、山札の枚数で止まる）／コスト0で引けるのは1枚まで", () =>
    {
        for (const d of CARD_DEFS) if ((d.cost ?? 1) === 0 && !d.once) expect((d.draw ?? 0) + (d.drawAttack ?? 0), d.name).toBeLessThanOrEqual(1);
    });
    it("レアリティは3段階。コストは0〜3", () =>
    {
        for (const d of CARD_DEFS) { expect([1, 2, 3]).toContain(rarityOf(d)); expect([0, 1, 2, 3]).toContain(d.cost ?? 1); }
    });
});
