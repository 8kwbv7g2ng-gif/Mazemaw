// 強みのある敵との戦いの照合データを作る（gen-fixtures.ts と tests/core/core.test.ts が使う）
import { type Battle, type Foe, type FoeDef, allFoeDefs, bossesFor, enemiesFor, foeDef, newBattle, newBossBattle, runFight, starterDeck } from "../src/core";

export interface TraitFight { id: string; seed: number; win: boolean; hp: number; turns: number; log: number[][] }

const FLOORS = [0, 1, 2], bossFloor = (id: string): number => FLOORS.findIndex(f => bossesFor(f).some(x => x.id === id));
/** 照合する敵：その階に出る、強みのある敵とボス。戦いの途中で出てくる敵（小骨・骨玉など）と、ボスの体の一部は、もとの敵の戦いの中でいっしょに確かめる */
export const traitFoes = (): FoeDef[] => allFoeDefs().filter(e => e.trait && FLOORS.some(f => [...enemiesFor(f), ...bossesFor(f)].some(x => x.id === e.id)));

/** 強みが全部出るまで続くように、体力は多めにする（1階／2階から）。2階の強みは3〜5番めに出るものが多いので、ふつうの敵の体力も2倍にする */
const HP = [60, 200], FOE_PCT = [100, 200];
/** 1体でも出るが、なかまがいると強みの働き方が変わる敵の相手（盾持ちは、みんなに守り／死化粧師は、倒れたなかまを起こす） */
const MATE: Record<string, string> = { b16: "b11", b23: "b11" };
/** id の敵との、決まった種の戦い。なかまが要る敵（歯ころ・かみしめ扉・つりランタン）には、強みの働く相手を付ける */
export function traitFight(id: string, seed: number): TraitFight
{
    const e = foeDef(id)!, log: number[][] = [], boss = bossFloor(id), floor = boss >= 0 ? boss : FLOORS.findIndex(f => enemiesFor(f).some(x => x.id === id));
    const b: Battle = boss >= 0 ? newBossBattle(boss, 1, [0], e) : newBattle("solo", e, [0], FOE_PCT[Math.min(floor, 1)]);
    if (e.pair || MATE[id]) { const mate = foeDef(MATE[id] ?? e.pack ?? "a20")!; b.mobs = [{ id: mate.id, name: mate.name, max: mate.max, hp: mate.max, pat: mate.pat.map(x => [x[0], x[1]]) } satisfies Foe]; }
    if (e.trait?.k === "thief") b.coinGain = { 0: 50 };                                      // ぬすまれるコイン
    const r = runFight(seed, starterDeck(), b, HP[Math.min(floor, 1)], log);
    return { id, seed, ...r, log };
}
