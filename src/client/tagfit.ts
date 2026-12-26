// 足もとの札（反撃・受け流しなど、この番だけの効果）を置く幅。3段になると、エネルギーの玉と手札に隠れて読めないので、2段に収まる幅まで広げる。
// 画面には触らない計算だけにして、テストで確かめる（tests/client/tagfit.test.ts）
import { TAGS } from "./skin";

/** 札1枚の幅のめやす：全角の文字は12、数字とすき間は7、枠と内側のあきで11（style.css の .tags） */
const wide = (t: string): number => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 7 : 12), 11);

/** その幅に並べたときの段数。入りきらない札は、次の段へ送る */
export function tagRows(texts: readonly string[], width: number): number
{
    let rows = 1, x = 0;
    for (const t of texts)
    {
        const w = wide(t) + TAGS.gap;
        if (x > 0 && x + w - TAGS.gap > width) { rows++; x = 0; }
        x += w;
    }
    return rows;
}

/** 札の場所。ふだんは mid（キャラのまん中）にそろえて TAGS.w の幅。3段になるときだけ、from〜to の間で広げる */
export function tagBox(texts: readonly string[], mid: number, from: number, to: number): { left: number; width: number }
{
    let width: number = TAGS.w;
    while (width < to - from && tagRows(texts, width) > 2) width += 10;
    width = Math.min(width, to - from);
    return { left: Math.min(Math.max(mid - width / 2, from), to - width), width };
}
