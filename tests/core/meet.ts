// 敵の強みのテストで使う道具。1階（traits.test.ts）と2階（traits2.test.ts）の両方が使う
import { type Battle, type Card, type FoeDef, type Foe, type PlayerBattle, Rng, actsOf, beginRound, endRound, foeDef, joinBattle, newBossBattle, newSoloBattle, playCard, starterDeck, type Trait } from "../../src/core";

export const rng = new Rng(7);
export const D = (id: string): FoeDef => foeDef(id)!;
export const T = (id: string): Trait => D(id).trait!;
export const st = (b: Battle, p = 0): PlayerBattle => b.st[p]!;
/** ids の敵との戦い（1番目の番が始まったところ）。players 人 */
export function meet(ids: string | string[], players = 1): Battle
{
    const list = [ids].flat().map(D), b = newSoloBattle(0, 0, list[0]!);
    if (list.length > 1) b.mobs = list.slice(1).map((e): Foe => ({ id: e.id, name: e.name, max: e.max, hp: e.max, pat: e.pat.map(x => [x[0], x[1]]) }));
    b.ps = Array.from({ length: players }, (_, p) => p);
    for (const p of b.ps) joinBattle(b, p, starterDeck(), rng, 40);
    beginRound(b, rng, {});
    return b;
}
/** カードを1枚、手札の先に作って出す */
export function use(b: Battle, c: Partial<Card>, e?: number, p = 0): boolean
{
    const s = st(b, p); s.hand = [{ a: 0, g: 0, n: 0, ...c }, ...s.hand]; s.energy = Math.max(s.energy, 5);
    return playCard(b, p, 0, rng, e);
}
export const hit = (b: Battle, a: number, e?: number, p = 0): boolean => use(b, { a }, e, p);
/** 番を終えて、次の番を始める。守りは、どの人も block だけ積んでおく（無ければ、そのまま） */
export function next(b: Battle, block?: number): ReturnType<typeof endRound>
{
    if (block !== undefined) for (const p of b.ps) st(b, p).block = block;
    const r = endRound(b, rng); beginRound(b, rng, {}); return r;
}
/** 守りながら、n 番目の番まで進める */
export const upTo = (b: Battle, n: number): Battle => { while (b.turn < n) { next(b, 999); for (const p of b.ps) b.hp[p] = 40; } return b; };
export const dmgOf = (b: Battle, i = 0): number[] => actsOf(b, i).map(a => a.dmg * a.n);
/** ボスとの戦い（1番目の番が始まったところ） */
export function boss(id: string, players = 1): Battle
{
    const ps = Array.from({ length: players }, (_, p) => p), b = newBossBattle(0, players, ps, D(id));
    for (const p of ps) joinBattle(b, p, starterDeck(), rng, 40);
    beginRound(b, rng, {}); return b;
}
/** 直前の操作で起きたこと（種類だけ） */
export const news = (b: Battle): string[] => (b.news ?? []).map(x => x.k);
