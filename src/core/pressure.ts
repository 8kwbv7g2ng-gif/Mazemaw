import pressure from "../../data/pressure.json";

/**
 * 階が長引かないようにする仕組み。数えるのは、その階で通ったイベント（戦闘を含む）の数 = floor.round（階が変わると 1 に戻る）。
 * 1. round が startRound を超えると、小鬼（ボス以外）の体力と攻撃が、超えた分だけ増える。enemyPercentMax で止まる（止めないと、満タンの体力でも一撃で倒れるようになる）
 * 2. さらに dotStartRound を超えると、毎回、全員に継続ダメージ
 * ボスは強くならない。数値は仮（data/pressure.json）。
 */

/** 小鬼の強さの倍率（整数のパーセント。100 = 変わらない） */
export function enemyPercent(round: number): number
{
    return Math.min(pressure.enemyPercentMax, 100 + Math.max(0, round - pressure.startRound) * pressure.enemyPercentPerRound);
}

/** 毎回の継続ダメージ（0 なら無し） */
export function dotDamage(round: number): number
{
    return round > pressure.dotStartRound ? pressure.dotDamage : 0;
}

/** 画面に出す注意の文（無ければ空） */
export function pressureNote(round: number): string
{
    const d = dotDamage(round), e = enemyPercent(round);
    if (d > 0) return "迷宮が荒れている。小鬼が強くなり（" + e + "％）、毎回 " + d + " ダメージを受ける。急ごう";
    if (e > 100) return "迷宮が荒れ始めた。小鬼が強くなっている（" + e + "％）";
    return "";
}
