// 手札の並べ方と、カードが敵1体をねらう物か。画面の部品には頼らない（テストで、はみ出しを確かめられるように）
import { effDef, isAttack, type Card } from "../core";
import { HAND, SIZE } from "./skin";

/** カード1枚の置き場所。left・top はもとの大きさ（HAND.w × h）の枠の左上で、小さくするのは style.css の .card.hand。rot は傾き、y は扇の形にするために下げる量、
 *  away は隣を持ち上げたときによける量、inward は自分が大きくなったときに内へずらす量（どちらも、はしのカードがボタンに重ならないように決める） */
export interface Place { left: number; top: number; rot: number; y: number; away: number; inward: number }

/** n 枚を、扇のように並べる。はしほど下がる量は、傾きに合わせた円の形にする（傾きと別に決めると、枚数が多いときに、はしだけが落ちて見える） */
export function fan(n: number, mid: number): Place[]
{
    const gaps = Math.max(1, n - 1), step = Math.min(HAND.step, Math.max(HAND.room / gaps, Math.min(SIZE.minTap, HAND.roomMax / gaps))), tilt = Math.min(HAND.tilt, HAND.tiltAll / gaps);
    // よける量は、全部のカードで同じにする（はしだけ減らすと、その内側のカードとの間がつまって、見えにくくなる）
    const last = (n - 1) / 2, a = last * tilt * Math.PI / 180, end = last * step + (HAND.w * Math.cos(a) + HAND.h * Math.sin(a)) * HAND.rest / 2, away = Math.round(Math.max(0, Math.min(HAND.push, HAND.reach - end)));
    const inside = HAND.reach - HAND.w * HAND.big / 2;      // 大きくなったカードの、まん中が出てよい所まで
    return Array.from({ length: n }, (_, i) =>
    {
        const m = i - (n - 1) / 2, x = m * step, rot = m * tilt;
        return { left: Math.round(mid + x - HAND.w / 2), top: HAND.y - HAND.h / 2, rot: Math.round(rot * 10) / 10, y: Math.round(x * Math.tan(rot * Math.PI / 360)), away, inward: Math.round(Math.max(-inside, Math.min(inside, x)) - x) };
    });
}

/** 敵1体をねらうカードか（矢印を出すか）。敵全体に効くカードと、自分や仲間だけに効くカードは、ねらわない */
export function aimsOne(c: Card): boolean
{
    const d = effDef(c);
    return !d?.aoe && (isAttack(c) || !!(d && (d.weak || d.stun || d.poison || d.poisonMult || d.poisonDmg || d.vulnNow || d.bleed || d.bleedBurst || d.extendBleed || d.revHeal || d.curse || d.actNow)));
}
