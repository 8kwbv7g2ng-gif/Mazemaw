// 戦闘の画面で、敵をどこに・どの大きさで置くか。画面（document）にさわらない計算だけ。絵は foe.ts、文字と印は app.ts が置く。
// 数値は skin.ts の FIELD・INTENT。どれも仮（2026-12-26。ボスの絵が大きくなり、とちゅうで敵が増えたり減ったりするようになったので、app.ts から分けた）
import { type Battle, foeDef, foeCount, foeHp, traitOf } from "../core";
import { type FoeSpot, foeId, foeTop, groupLimit, hasFoeArt } from "./foe";
import { FIELD, HUD, INTENT } from "./skin";

/** 敵1体の置き場所。mid＝まん中、left・w＝使ってよい幅、touch＝押す場所の左の端と幅、spot＝絵の場所、bar＝体力の棒の幅と高さの位置、mark＝次の行動の印の [まん中, 下の端]、kind＝文字と印の出し方（one＝大きく、many＝小さく、mini＝ボスから落ちた敵。名前と強みは出さない） */
export interface FoeCell { mid: number; left: number; w: number; touch: { x: number; w: number }; spot: FoeSpot; bar: { w: number; top: number }; mark: [number, number]; kind: "one" | "many" | "mini" }

/** 画面に出す敵の番号。くっついていなくなった敵は除く。通せんぼする敵は、いちばん手前（左）に立たせる */
export function shownFoes(b: Battle): number[]
{
    const all = Array.from({ length: foeCount(b) }, (_, i) => i).filter(i => !foeHp(b, i).gone), wall = (i: number): boolean => traitOf(foeHp(b, i))?.k === "wall";
    return [...all.filter(wall), ...all.filter(i => !wall(i))];
}

/** 部品に分けた絵のあるボスか（2階・3階のボスには、まだ無い） */
export const bossDrawn = (b: Battle): boolean => b.kind === "boss" && hasFoeArt(b.enemy.id);

/** 押す場所。左右を少しずつ空けて、隣の敵と6以上離す（ui-rules の決まり） */
const touchOf = (left: number, right: number): FoeCell["touch"] => ({ x: left + FIELD.touch.gap, w: right - left - FIELD.touch.gap * 2 });

/** 敵 i の置き場所 */
export function cellOf(b: Battle, i: number): FoeCell
{
    const shown = shownFoes(b), k = Math.max(0, shown.indexOf(i)), id = foeId(foeHp(b, i));
    if (bossDrawn(b)) return bossCell(b, i, shown);
    if (shown.length < 2)
    {
        const { x, left, right, maxH } = FIELD.one, spot = { x, left, right, maxH: maxH * INTENT.foe, foot: INTENT.foot, limit: INTENT.foe }, head = b.kind === "boss" ? FIELD.horn : foeTop(id, spot);      // ここに来るボスは、仮の絵（app.ts の bossSvg）
        return { mid: HUD.foeMid, left: FIELD.touch.x, w: FIELD.touch.w, touch: { x: FIELD.touch.x, w: FIELD.touch.w }, kind: "one", bar: { w: HUD.bar, top: FIELD.oneBar }, spot, mark: [head.x, head.y] };
    }
    const n = shown.length, w = Math.floor(FIELD.w / n), left = FIELD.left + k * w, pull = k === n - 1 ? FIELD.many.pull : 0;      // 右端の敵は少し左へ。大技を構えたとき、武器が画面の外へ出ないように
    const limit = groupLimit(shown.map(j => foeId(foeHp(b, j))), w, FIELD.many.maxH), spot = { x: left + w / 2, foot: FIELD.many.foot, left: left - pull, right: left + w - pull, maxH: FIELD.many.maxH, limit };
    return { mid: left + w / 2, left, w, touch: touchOf(left, left + w), kind: "many", bar: { w: w - 12, top: FIELD.many.bar }, spot, mark: [left + w / 2, foeTop(id, spot).y] };
}

/** ボスの置き場所：体は大きく右に、もう片方の体（首など）は左に、落ちた敵は足もとの手前に小さく */
function bossCell(b: Battle, i: number, shown: number[]): FoeCell
{
    const B = FIELD.big, f = foeHp(b, i), id = foeId(f), small = shown.filter(j => foeHp(b, j).t?.minion), at = small.indexOf(i);
    if (at >= 0)
    {
        const left = B.mini.left + at * B.mini.w, mid = left + B.mini.w / 2, spot = { x: mid, foot: B.mini.foot, left, right: left + B.mini.w, maxH: B.mini.maxH };
        return { mid, left, w: B.mini.w, touch: touchOf(left, left + B.mini.w), kind: "mini", bar: { w: B.mini.w - B.mini.gap, top: B.mini.bar }, spot, mark: [mid, foeTop(id, spot).y] };
    }
    // 落ちた敵が立っている間は、その右から先だけを、体の押す場所にする（変更前は36重なっていて、カードを離した所と、ちがう敵に当たった）
    const free = small.reduce((x, j, k) => (foeHp(b, j).hp > 0 ? B.mini.left + (k + 1) * B.mini.w : x), 0);
    const box = !foeDef(b.enemy.id)?.parts?.length ? B.one : f === b.enemy ? B.body : B.head, spot = { x: box.mid, foot: B.foot, left: box.left, right: box.right, maxH: box.maxH }, head = foeTop(id, spot);
    return { mid: box.mid, left: box.left, w: box.right - box.left, touch: touchOf(Math.max(box.left, free), box.right), kind: "one", bar: { w: box.bar, top: B.bar }, spot, mark: box.mark ? [box.mark[0], box.mark[1]] : [head.x, head.y] };
}
