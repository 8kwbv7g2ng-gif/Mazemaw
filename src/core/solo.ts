import { Card } from "./cards";
import { Battle, EnemySpec, beginRound, cardStop, defeated, endRound, endTurn, mergeInHand, newBattle, playCard, joinBattle } from "./battle";
import { foeHps } from "./field";
import { pickFoe } from "./traits";
import { Rng } from "./rng";
import floors from "../../data/floors.json";

export interface SoloResult { win: boolean; hp: number; turns: number }

/**
 * 1人で敵と戦う（照合データと、数値の確認に使う基準の遊び方）。
 * 方針：合成できる攻撃カードが2枚あれば1回合成し、攻撃カードを強い順に出す。
 * 他の言語へ移したあと、同じ種・同じデッキで同じ結果になるかを、この関数で確かめる。
 */
export const runSoloFight = (seed: number, deck: readonly Card[], spec: EnemySpec, startHp: number = floors.player.hp): SoloResult => runFight(seed, deck, newBattle("solo", spec, [0]), startHp);

/** まだ始まっていない戦い b（ボスや、群れでもよい）を、同じ方針で、1人で最後まで戦う。log を渡すと、番が終わるごとの体力 [自分, 敵1, 敵2 …] を書きこむ（強みの照合用。どの番からずれたかが分かる） */
export function runFight(seed: number, deck: readonly Card[], b: Battle, startHp: number = floors.player.hp, log?: number[][]): SoloResult
{
    const rng = new Rng(seed), note = (): void => { log?.push([b.hp[0] ?? 0, ...foeHps(b)]); };
    joinBattle(b, 0, deck, rng, startHp);
    for (let guard = 0; guard < 60; guard++)
    {
        beginRound(b, rng, { 0: deck });
        const s = b.st[0]!;
        const atk = s.hand.map((c, i) => ({ c, i })).filter(x => x.c.a > 0 && x.c.g === 0).sort((x, y) => y.c.a - x.c.a);
        if (atk.length >= 2 && s.energy >= 2) mergeInHand(b, 0, atk[0]!.i, atk[1]!.i);
        while (s.energy > 0 && s.hand.length > 0 && !defeated(b))
        {
            let k = -1, best = -1;
            s.hand.forEach((c, i) => { if (!cardStop(b, 0, c) && c.a > best) { best = c.a; k = i; } });
            if (best <= 0) k = s.hand.findIndex(c => !cardStop(b, 0, c));
            if (k < 0 || !playCard(b, 0, k, undefined, pickFoe(b))) break;                    // 出せない札（鍵・じゃまな札・眠い など）しか残っていない
        }
        if (defeated(b)) { note(); return { win: true, hp: b.hp[0] as number, turns: b.turn }; }
        endTurn(b, 0);
        const r = endRound(b, rng); note();
        if (r.lost) return { win: false, hp: 0, turns: b.turn };
    }
    return { win: false, hp: b.hp[0] as number, turns: b.turn };
}
