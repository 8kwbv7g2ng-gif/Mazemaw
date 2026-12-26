// 強みのある敵との戦いの照合データを作る（gen-fixtures.ts と tests/core/core.test.ts が使う）
import { type Battle, type Foe, bossesFor, foeDef, newBattle, newBossBattle, runFight, starterDeck } from "../src/core";

export interface TraitFight { id: string; seed: number; win: boolean; hp: number; turns: number; log: number[][] }

/** id の敵との、決まった種の戦い。なかまが要る敵（歯ころ・かみしめ扉・つりランタン）には、強みの働く相手を付ける */
export function traitFight(id: string, seed: number): TraitFight
{
    const e = foeDef(id)!, log: number[][] = [];
    const b: Battle = bossesFor(0).some(x => x.id === id) ? newBossBattle(0, 1, [0], e) : newBattle("solo", e, [0]);
    if (e.pair) { const mate = foeDef(e.pack ?? "a20")!; b.mobs = [{ id: mate.id, name: mate.name, max: mate.max, hp: mate.max, pat: mate.pat.map(x => [x[0], x[1]]) } satisfies Foe]; }
    const r = runFight(seed, starterDeck(), b, 60, log);      // 体力は、強みが全部出るまで続くように、多めにする
    return { id, seed, ...r, log };
}
