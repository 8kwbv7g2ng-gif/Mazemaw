import { Card } from "./cards";
import { Battle, EnemySpec, beginRound, defeated, endTurn, enemyAct, mergeInHand, newBattle, playCard } from "./battle";
import { Rng } from "./rng";
import floors from "../../data/floors.json";

export interface SoloResult { win: boolean; hp: number; turns: number }

/**
 * 1人で敵と戦う（照合データと、数値の確認に使う基準の遊び方）。
 * 方針：合成できる攻撃カードが2枚あれば1回合成し、攻撃カードを強い順に出す。
 * 他の言語へ移したあと、同じ種・同じデッキで同じ結果になるかを、この関数で確かめる。
 */
export function runSoloFight(seed: number, deck: readonly Card[], spec: EnemySpec, startHp: number = floors.player.hp): SoloResult
{
    const rng = new Rng(seed);
    const b: Battle = newBattle("solo", spec, [0]);
    let hp = startHp;
    for (let guard = 0; guard < 60; guard++)
    {
        beginRound(b, rng, { 0: deck });
        const s = b.st[0]!;
        const atk = s.hand.map((c, i) => ({ c, i })).filter(x => x.c.a > 0 && x.c.g === 0).sort((x, y) => y.c.a - x.c.a);
        if (atk.length >= 2 && s.energy >= 2) mergeInHand(b, 0, atk[0]!.i, atk[1]!.i);
        while (s.energy > 0 && s.hand.length > 0 && !defeated(b))
        {
            let k = -1, best = -1;
            s.hand.forEach((c, i) => { if (c.a > best) { best = c.a; k = i; } });
            if (best <= 0) k = 0;
            playCard(b, 0, k);
        }
        if (defeated(b)) return { win: true, hp, turns: b.turn };
        endTurn(b, 0);
        hp -= enemyAct(b)[0] ?? 0;
        if (hp <= 0) return { win: false, hp, turns: b.turn };
    }
    return { win: false, hp, turns: b.turn };
}
