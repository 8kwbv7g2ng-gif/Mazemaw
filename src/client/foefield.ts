// 戦闘の画面で、敵をどこに・どの大きさで置くか。画面（document）にさわらない計算だけ。絵は foe.ts、文字と印は app.ts が置く。
// 数値は skin.ts の FIELD・INTENT。どれも仮（2026-12-26。ボスの絵が大きくなり、とちゅうで敵が増えたり減ったりするようになったので、app.ts から分けた）
import { type Battle, foeDef, foeHp, roadOf, type Trait, traitOf } from "../core";
import { type FoeSpot, foeId, foeSpan, foeTop, groupLimit, hasFoeArt } from "./foe";
import { isMarch, kindOf, lookOf, shownFoes } from "./foelook";
import { FIELD, HUD, INTENT } from "./skin";

/** 敵1体の置き場所。mid＝まん中、left・w＝使ってよい幅、touch＝押す場所の左の端と幅、spot＝絵の場所、bar＝体力の棒の幅と高さの位置、mark＝次の行動の印の [まん中, 下の端]、kind＝文字と印の出し方（one＝大きく、many＝小さく、mini＝ボスから落ちた敵と、行列のかつぎ手。名前と強みは出さない、march＝行列の棺。印は小さく、名前と強みは1行に並べる） */
export interface FoeCell { mid: number; left: number; w: number; touch: { x: number; w: number }; spot: FoeSpot; bar: { w: number; top: number }; mark: [number, number]; kind: "one" | "many" | "mini" | "march" }

/** 部品に分けた絵のあるボスか（3階のボスには、まだ無い） */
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
    const kind = kindOf(b, i), over = FIELD.many.over; let touch = touchOf(left, left + w);
    if (kind === "ball" && k > 0) { nudge(spot, -FIELD.many.push); touch = touchOf(left + over, left + w); }
    else if (kind === "orb" && shown[k + 1] !== undefined)      // 骨玉は、ころがす敵に押されて見えるように、右の端を、その敵の左の端に付ける（玉が大きくなると、左へふくらむ）
    {
        const next = cellOf(b, shown[k + 1] as number).spot, size = lookOf(b, i).size ?? 1, half = foeSpan(id, spot)[1] - spot.x;
        nudge(spot, foeSpan(foeId(foeHp(b, shown[k + 1] as number)), next)[0] + FIELD.many.lap - half * size - spot.x); touch = touchOf(left, left + w + over);
    }
    return { mid: left + w / 2, left, w, touch, kind: "many", bar: { w: w - 12, top: FIELD.many.bar }, spot, mark: [spot.x, foeTop(id, spot).y] };
}

/** 絵の場所だけを、横へずらす */
const nudge = (s: FoeSpot, dx: number): void => { s.x += dx; s.left += dx; s.right += dx; };

/** とむらいの行列：棺（0番）と、前（1番）・後ろ（2番）のかつぎ手を、1つの絵に見えるように、決まったずれで重ねる。1歩ごとに、少しずつ左へ進む */
function marchCell(b: Battle, i: number): FoeCell
{
    const M = FIELD.big.march, f = foeHp(b, 0), tr = traitOf(f) as Trait, x0 = M.from + (M.to - M.from) * Math.min(1, (f.t?.lv ?? 0) / roadOf(b, tr));
    const [sx, sy] = i > 0 ? M.sub[i - 1] ?? [0, 0] : [0, 0], spot = { x: x0 + sx * M.k, foot: M.foot + sy * M.k, left: -FIELD.w, right: FIELD.left + FIELD.w * 2, maxH: FIELD.w, limit: M.k };      // 大きさをそろえるために、枠では縮めない
    const at = i === 0 ? 1 : i === 1 ? 0 : 2, [front, box, rear] = M.cols, mid = x0 + (M.cols[at] ?? 0), cut = [FIELD.big.body.left - M.reach, x0 + (front + box) / 2, x0 + (box + rear) / 2, FIELD.big.body.right] as const, left = cut[at] ?? 0, right = cut[at + 1] ?? 0, [mx, my] = M.marks[at] ?? [0, 0];
    return { mid: i === 0 ? M.mid : mid, left, w: right - left, touch: touchOf(left, right), kind: i === 0 ? "march" : "mini", bar: i === 0 ? { w: FIELD.big.body.bar, top: M.bars[1] } : { w: M.barW, top: M.bars[0] }, spot, mark: [x0 + mx, my] };
}

/** ボスの置き場所：体は大きく右に、もう片方の体（首など）は左に、落ちた敵は足もとの手前に小さく */
function bossCell(b: Battle, i: number, shown: number[]): FoeCell
{
    if (isMarch(b)) return marchCell(b, i);
    const B = FIELD.big, f = foeHp(b, i), id = foeId(f), small = shown.filter(j => foeHp(b, j).t?.minion), at = small.indexOf(i), aides = shown.filter(j => kindOf(b, j) === "bearer"), side = aides.indexOf(i);
    if (side >= 0)      // 棺の主が起きたあとも、残っているかつぎ手は、その前（左）に立つ
    {
        const left = B.aide.left + side * B.aide.w, mid = left + B.aide.w / 2, spot = { x: mid, foot: B.foot, left, right: left + B.aide.w, maxH: B.aide.maxH };
        return { mid, left, w: B.aide.w, touch: touchOf(left, left + B.aide.w), kind: "mini", bar: { w: B.aide.bar, top: B.bar }, spot, mark: [mid, foeTop(id, spot).y] };
    }
    if (at >= 0)
    {
        const left = B.mini.left + at * B.mini.w, mid = left + B.mini.w / 2, spot = { x: mid, foot: B.mini.foot, left, right: left + B.mini.w, maxH: B.mini.maxH };
        return { mid, left, w: B.mini.w, touch: touchOf(left, left + B.mini.w), kind: "mini", bar: { w: B.mini.w - B.mini.gap, top: B.mini.bar }, spot, mark: [mid, foeTop(id, spot).y] };
    }
    // 落ちた敵や、棺の主が起きたあとに残ったかつぎ手が立っている間は、その右から先だけを、体の押す場所にする（変更前は、落ちた敵と36、かつぎ手と8重なっていて、カードを離した所と、ちがう敵に当たった）
    const end = (list: number[], at: { left: number; w: number }): number => list.reduce((x, j, k) => (foeHp(b, j).hp > 0 ? at.left + (k + 1) * at.w : x), 0), free = Math.max(end(small, B.mini), end(aides, B.aide));
    const box = !foeDef(b.enemy.id)?.parts?.length && !aides.length ? B.one : f === b.enemy ? B.body : B.head, spot = { x: box.mid, foot: B.foot, left: box.left, right: box.right, maxH: box.maxH }, head = foeTop(id, spot);
    return { mid: box.mid, left: box.left, w: box.right - box.left, touch: touchOf(Math.max(box.left, free), box.right), kind: "one", bar: { w: box.bar, top: B.bar }, spot, mark: box.mark ? [box.mark[0], box.mark[1]] : [head.x, head.y] };
}
