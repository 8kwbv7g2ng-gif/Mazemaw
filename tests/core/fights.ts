// ルールのテストで使う、決まった相手。1階の敵とボスは1体ずつ強みを持つので（2026-12-26）、カード・装備・パッシブの数字を確かめるときは、
// 強みの無い敵を相手にする。強みそのものの確かめは traits.test.ts
import { type Battle, type EnemySpec, type Run, bossOf, foeDef, startSoloBattle } from "../../src/core";

/** 強みの無い敵（前の版の1階の敵。data/enemies.json の old） */
export const plainFoe = (id = "s1"): EnemySpec => { const d = foeDef(id); if (!d || d.trait) throw new Error("強みの無い敵ではない：" + id); return d; };
/** 強みの無い敵1体との、ふつうの戦い */
export const plainFight = (r: Run, p: number): Battle => startSoloBattle(r, p, false, [], plainFoe());
/** ボスが id になる、挑戦の種（from から順に探す）。floorIndex は 0 から（書かなければ、1階） */
export function seedWith(id: string, from = 1, floorIndex = 0): number
{
    for (let s = from; s < from + 200; s++) if (bossOf(s, floorIndex)?.id === id) return s;
    throw new Error("その種が見つからない：" + id);
}
