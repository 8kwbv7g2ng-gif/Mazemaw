// 敵の状態異常のマーク（仮の見た目）。絵は marks.ts の筆の線、色は skin.ts。
// 色だけに頼らず、形（しずく・びん・折れた剣・稲妻・割れた盾・目）でも見分けられるようにする。
import { AILS, Ailing, ailsOf } from "./ails";
import { markSvg } from "./marks";
import { SIZE, SKIN } from "./skin";

/** マークの並び。foe＝敵の番号、small＝幅が狭いとき（敵が複数）。狭いときは、名前を省いて、数字をマークの右下に重ねる（あと1回のときは、数字も省く） */
export function ailsHtml(st: Ailing, foe: number, small: boolean): string
{
    const ails = ailsOf(st), tight = small || ails.length > 3;      // 4つ以上付いたら、敵が1体でも名前は入りきらない
    return ails.map((a, i) =>
    {
        const left = a.left === undefined ? "" : !tight ? "<small>あと" + a.left + "</small>" : a.dmg === undefined && a.left > 1 ? "<b>" + a.left + "</b>" : "";
        return '<span class="ail' + (tight ? " s" : "") + (small && ails.length > 4 && i > 0 ? (ails.length > 5 ? " nearer" : " near") : "") + '" data-ail="' + foe + ":" + a.k + '" style="border-color:' + SKIN.ail[a.k] + '">' + markSvg(a.k, SIZE.ail) + (tight ? "" : AILS[a.k].name) + (a.dmg !== undefined ? "<b>" + a.dmg + "</b>" : a.plus !== undefined ? "<b>" + (tight ? "" : "＋") + a.plus + "</b>" : "") + left + "</span>";
    }).join("");
}
