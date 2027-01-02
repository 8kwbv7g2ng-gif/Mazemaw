// 敵の置き場所（src/client/foefield.ts）：押す場所が、となりの敵や、運び屋の道具のボタンと重なっていないか。
// 重なっていると、カードを離した所と、ちがう敵に当たる。決まりは ui-rules の「縦横40以上、隣と6以上」
import { describe, expect, it } from "vitest";
import { type Battle, Rng, allFoeDefs, defeated, enemiesFor, foeCount, foeHp, liveFoes } from "../../src/core";
import { shownFoes } from "../../src/client/foelook";
import { FIELD } from "../../src/client/skin";
import { boss, hit, meet, next, st } from "../core/meet";

// foefield.ts は、絵（foe.ts）を通して、画面の型（DOM）と画像を使う。テストの型の検査は「画面なし」なので、道すじを文字で渡して、型をたどらせずに読む
const { cellOf } = await import(/* @vite-ignore */ new URL("../../src/client/foefield.ts", import.meta.url).href) as { cellOf: (b: Battle, i: number) => { touch: { x: number; w: number }; spot: { x: number } } };

/** いま押せる敵の [左の端, 右の端, 番号]。左から順 */
const spots = (b: Battle): [number, number, number][] => shownFoes(b).filter(i => foeHp(b, i).hp > 0).map((i): [number, number, number] => { const t = cellOf(b, i).touch; return [t.x, t.x + t.w, i]; }).sort((x, y) => x[0] - y[0]);
function check(b: Battle, at: string): void
{
    const l = spots(b);
    l.forEach(([x, end], k) =>
    {
        const next = l[k + 1]; expect(end - x, at + " の幅").toBeGreaterThanOrEqual(40); expect(end, at + " の右の端").toBeLessThanOrEqual(800);
        if (next) expect(next[0] - end, at + "：" + foeHp(b, l[k]![2]).name + "と、" + foeHp(b, next[2]).name + "の間").toBeGreaterThanOrEqual(6);
    });
}

describe("敵を押す場所", () =>
{
    it("ボス戦では、落ちた敵・かつぎ手・棺の主がいる間も、となりと6以上離れている", () =>
    {
        const lord = { both: 0, one: 0 };      // 棺の主が起きたとき、かつぎ手が2体・1体残っている形を、本当に通ったか
        for (const e of allFoeDefs().filter(d => /^z\d+$/.test(d.id))) for (let seed = 1; seed <= 12; seed++)
        {
            const b = boss(e.id, 1 + seed % 3), rng = new Rng(seed);
            for (let k = 0; k < 26 && !defeated(b); k++)
            {
                check(b, e.name + "・" + b.turn + "番"); const aides = liveFoes(b).filter(i => i > 0).length; if (e.id === "z22" && b.enemy.id !== "z22") { if (aides === 2) lord.both++; if (aides === 1) lord.one++; }
                const live = liveFoes(b); hit(b, 8 + rng.int(26), seed % 4 === 0 ? 0 : live[rng.int(live.length)]); for (const p of b.ps) b.hp[p] = 40;
                if (!defeated(b)) { check(b, e.name + "・" + b.turn + "番の途中"); next(b, 99); }
            }
        }
        expect(lord.both).toBeGreaterThan(0); expect(lord.one).toBeGreaterThan(0);
    });
    it("2体・3体で並んでも、骨玉がふくらんでも、となりと6以上離れている。骨玉は、絵の右の端まで押せる", () =>
    {
        const list = [0, 1, 2].flatMap(f => enemiesFor(f)).filter(e => !e.alone);
        list.forEach((e, k) => { for (const n of [2, 3]) check(meet(Array.from({ length: n }, (_, j) => list[(k + j * 7) % list.length]!.id)), e.name + n + "体"); });
        const b = meet("b14"), ball = 1; expect(foeCount(b)).toBe(2);
        for (let k = 0; k < 6; k++) { check(b, "骨玉・" + b.turn + "番"); if (foeHp(b, ball).hp > 0) { const c = cellOf(b, ball); expect(c.touch.x + c.touch.w, "骨玉の右の端").toBeGreaterThanOrEqual(c.spot.x + 10); } st(b).block = 99; b.hp[0] = 40; next(b, 99); }
    });
    it("運び屋の道具のボタンは、選んで右へ寄せたときも、敵が何体でも、敵を押す場所と6以上離れている", () =>
    {
        const T = FIELD.tools, right = T.left + T.shift + T.w; expect(T.h).toBeGreaterThanOrEqual(40); expect(T.gap).toBeGreaterThanOrEqual(6);
        for (const team of [["b18"], ["b18", "b1"], ["b18", "b1", "b9"], ["b18", "b18", "b18"]]) expect(spots(meet(team))[0]![0] - right, team.join("+")).toBeGreaterThanOrEqual(6);
    });
});
