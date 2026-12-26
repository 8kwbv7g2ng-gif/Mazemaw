// 足もとの札（反撃・受け流しなど、この番だけの効果）の置き方。3段になると、手札に隠れて読めないので、①2段に収まる幅まで広げる ②それでも入らなければ、短い言葉にする。
// 画面には触らない計算だけにして、テストで確かめる（tests/client/tagfit.test.ts）
import { TAGS } from "./skin";

/** 札1枚。short＝幅を広げても2段に入らないときの、短い言葉（短くできない札は、text と同じ） */
export interface Tag { text: string; short: string; color: string }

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

/** 札の言葉と場所。1段なら、mid（キャラのまん中）にそろえて TAGS.w の幅。2段になるときは、2段めのとなりの物（エネルギーの玉・左きき用の並びの合成ボタン）に重ならない from から、to までの間に置く */
export function tagFit(tags: readonly Tag[], mid: number, from: number, to: number): { texts: string[]; left: number; width: number }
{
    const long = tags.map(t => t.text), max = to - from;
    if (tagRows(long, TAGS.w) < 2) return { texts: long, left: mid - TAGS.w / 2, width: TAGS.w };
    const texts = tagRows(long, max) > 2 ? tags.map(t => t.short) : long;
    let width = Math.min(TAGS.w, max);
    while (width < max && tagRows(texts, width) > 2) width = Math.min(width + 10, max);
    return { texts, left: Math.min(Math.max(mid - width / 2, from), to - width), width };
}
