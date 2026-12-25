// 手札の並べ方と、カードが敵1体をねらう物か。画面の部品には頼らない（テストで、はみ出しを確かめられるように）
import { effDef, type Card } from "../core";
import { HAND } from "./skin";

/** カード1枚の置き場所。left・top はもとの大きさ（HAND.w × h）の枠の左上で、小さくするのは style.css の .card.hand。rot は傾き、y は扇の形にするために下げる量 */
export interface Place { left: number; top: number; rot: number; y: number }

/** n 枚を、扇のように並べる。はしほど下がる量は、傾きに合わせた円の形にする（傾きと別に決めると、枚数が多いときに、はしだけが落ちて見える） */
export function fan(n: number, mid: number): Place[]
{
    const gaps = Math.max(1, n - 1), step = Math.min(HAND.step, HAND.room / gaps), tilt = Math.min(HAND.tilt, HAND.tiltAll / gaps);
    return Array.from({ length: n }, (_, i) =>
    {
        const m = i - (n - 1) / 2, x = m * step, rot = m * tilt;
        return { left: Math.round(mid + x - HAND.w / 2), top: HAND.y - HAND.h / 2, rot: Math.round(rot * 10) / 10, y: Math.round(x * Math.tan(rot * Math.PI / 360)) };
    });
}

/** 敵1体をねらうカードか（矢印を出すか）。敵全体に効くカードと、自分や仲間だけに効くカードは、ねらわない */
export function aimsOne(c: Card): boolean
{
    const d = effDef(c);
    return !d?.aoe && (c.a > 0 || !!(d && (d.weak || d.stun || d.poison || d.poisonDmg || d.bleed || d.bleedBurst || d.extendBleed)));
}
