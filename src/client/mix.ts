// 合成の見える化（#76）の、画面に頼らない部分：どのカードが光るか、できあがりは何か、合わない理由は何か（テストで確かめられるように、mergeview.ts から分けてある）。
import { cardLabel, canMerge, mergeCard, recipeMates, sameCard, type Card } from "../core";
import { cardNums, type CardNums } from "./cardtext";

/** 手札の1枚を、合成の間どう見せるか。main＝1枚目に選んだ、mate＝合わせられる（made＝できあがり。1枚目を選ぶ前は無い）、off＝合わせられない */
export type Mix = { k: "main" } | { k: "mate"; made?: Card } | { k: "off" };

/** 手札の全部の見せ方。main は1枚目に選んだ番号（まだなら null）。できあがりは、先に選んだほうがメインになるので、main から合わせる */
export function mixesOf(hand: readonly Card[], main: number | null): Mix[]
{
    const m = main === null ? undefined : hand[main];
    return hand.map((c, i): Mix =>
    {
        if (!m) return hand.some((d, j) => j !== i && canMerge(c, d)) ? { k: "mate" } : { k: "off" };
        return i === main ? { k: "main" } : canMerge(m, c) ? { k: "mate", made: mergeCard(m, c) } : { k: "off" };
    });
}

/** できあがりのひとこと。数字のあるカードは数字（手札のカードに出ている数と同じく、武器などの分も足す）、別のカードになるときと、数字の無いカードは名前 */
export function madeLabel(main: Card, made: Card, nums: CardNums): string
{
    if (made.id !== main.id || (made.a === 0 && made.g === 0)) return cardLabel(made);
    const n = cardNums(made, nums);
    return made.a > 0 && made.g > 0 ? n.a + "／" + n.g : String(made.a > 0 ? n.a : n.g);
}

/** そのカードの相手は何か */
export function mateHint(c: Card): string
{
    if (c.id === undefined) return "斬撃・防御・反撃は、斬撃・防御・反撃とだけ合わせられる。";
    const special = recipeMates(c);
    return "「" + cardLabel({ ...c, n: 0 }) + "」の相手は、同じカード" + (special.length ? "か、" + special.map(n => "「" + n + "」").join("") : "だけ") + "。";
}

/** 合わない2枚を選んだときの理由 */
export const whyNot = (x: Card, y: Card): string => "「" + cardLabel(x) + "」と「" + cardLabel(y) + "」は合成できない。\n" + mateHint(x);

/** 違うできあがりを、1つずつ */
export function madeOf(mixes: readonly Mix[]): Card[]
{
    const made: Card[] = [];
    for (const x of mixes) if (x.k === "mate" && x.made && !made.some(c => sameCard(c, x.made as Card))) made.push(x.made);
    return made;
}

/** 案内の文（1行目が見出し、2行目が補足）。why＝合わない2枚を選んだ理由。あれば、それを先に言う */
export function mixSay(hand: readonly Card[], main: number | null, why: string): string
{
    const m = main === null ? undefined : hand[main], mates = mixesOf(hand, main).some(x => x.k === "mate");
    return why || (!m ? (mates ? "光っているカードから、1枚目を選ぼう\n先に選んだほうが、強くなる。◇の相手となら、新しいカードになる" : "いまの手札には、合成できる2枚がない\n「合成」をもう一度押すと、もとに戻る")
        : mates ? "光っているカードから、合わせる相手を選ぼう" : "相手のカードが、いまの手札に無い\n" + mateHint(m));
}

/** もとのカードの並び（「斬撃×2・防御」） */
export function fromText(from: readonly Card[]): string
{
    const names = from.map(c => cardLabel(c));
    return [...new Set(names)].map(n => { const k = names.filter(x => x === n).length; return "「" + n + "」" + (k > 1 ? "×" + k : ""); }).join("と");
}
