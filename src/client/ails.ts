// 敵に付いている状態異常（出血・毒・弱体・しびれ・隙・呪いの刻印）を、画面に出す形にまとめる。画面の部品には頼らない（テストから読めるように）。マークの見た目は ailmarks.ts。
// 種類を足すときは、ここと、marks.ts の絵、skin.ts の色に1つずつ足す。
import { foeSt } from "../core";

export type AilKind = "bleed" | "poison" | "weak" | "stun" | "vuln" | "curse";
/** dmg＝番の終わりのダメージ、left＝残りの回数（毒は、ダメージが1ずつ減るので無い）、plus＝攻撃（刻印は、反転回復）を受けたときに増えるダメージ、power＝付いたか・強くなったかを比べる値 */
export interface Ail { k: AilKind; dmg?: number; left?: number; plus?: number; power: number }
export type Ailing = ReturnType<typeof foeSt>;

export const AILS: Record<AilKind, { name: string; text: (a: Ail) => string }> = {
    bleed: { name: "出血", text: a => "毎番 －" + a.dmg + "（あと" + a.left + "回）" },
    poison: { name: "毒", text: a => "毎番 －" + a.dmg + "（1ずつ減る）" },
    weak: { name: "弱体", text: a => "攻撃が弱い（あと" + a.left + "回）" },
    stun: { name: "しびれ", text: a => "動けない（あと" + a.left + "回）" },
    vuln: { name: "隙", text: a => "受けるダメージ＋" + a.plus },
    curse: { name: "刻印", text: a => "反転回復＋" + a.plus },
};

export function ailsOf(st: Ailing): Ail[]
{
    const out: Ail[] = [], bleed = st.bleed ?? [];
    if (bleed.length) out.push({ k: "bleed", dmg: bleed.reduce((n, x) => n + x.dmg, 0), left: Math.max(...bleed.map(x => x.turns)), power: bleed.reduce((n, x) => n + x.dmg * x.turns, 0) });
    if (st.poison) out.push({ k: "poison", dmg: st.poison, power: st.poison });
    if (st.weak) out.push({ k: "weak", left: st.weak, power: st.weak });
    if (st.stun) out.push({ k: "stun", left: st.stun, power: st.stun });
    if (st.vuln) out.push({ k: "vuln", plus: st.vuln, power: st.vuln });
    if (st.curse) out.push({ k: "curse", plus: st.curse, power: st.curse });
    return out;
}

/** 下の帯に出す説明（敵を押したとき）。5つ以上付いたときは、1行に入るように、かっこの中を省く。何も付いていなければ空 */
export function ailsText(st: Ailing): string
{
    const ails = ailsOf(st), text = ails.map(a => AILS[a.k].name + "：" + AILS[a.k].text(a)).join("　");
    return ails.length > 4 ? text.replace(/（[^）]*）/g, "") : text;
}
