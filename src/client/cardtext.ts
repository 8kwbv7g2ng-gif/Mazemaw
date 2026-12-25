// カードなどの説明の文を作る。data/cards.json の文にある {a}（攻撃）・{g}（守り）へ、いまの数を入れて、効果を1つずつの文に分ける。
// 数を文の中に入れるのは、合成・武器・弱体で変わった数が、そのまま文に出るようにするため（数の行と文の2か所に書くと、文の数だけ古いまま残る）。
import { effDef, weaken, type Card } from "../core";
import { esc } from "./text";

/** 武器・防具・パッシブで増える分（ba・bg）。weak＝弱体で、攻撃が弱まっている */
export interface CardNums { ba?: number; bg?: number; weak?: boolean }

/** 色を付ける、大事な言葉。「守りカード」「攻撃カード」は、カードの種類の名前なので付けない */
const KEYWORDS = /守り(?!カード)|反撃|受け流し|受け流す|かばう|かばって|追い打ち|追撃|出血|毒|弱体|吸血|エネルギー|召喚獣|召喚|蘇生|亡霊|成功率|コイン(?!を投げ)/g;
/** 途中で折り返すと読みにくい、言葉と数の組（出血4×3・コイン＋6・＋10％・{a}ダメージ） */
const PAIRS = /(?:出血|毒|弱体|守り|反撃|追撃|エネルギー|コイン)?[＋－]?(?:\d+|\{[ag]\})(?:×\d+)?(?:％|ダメージ)?/g;

/** 効果つきでない、ふつうのカードの文 */
const plain = (c: Card): string => (c.g > 0 ? "守り{g}を得る。" : "") + (c.a > 0 ? "{a}ダメージを与える。" : "");

/** 説明の文を、「。」ごとに分けて、色と折り返しの印を付ける（HTML）。1つの効果が1つの要素。put＝{a}・{g} に入れる物を返す */
function decorate(text: string, put?: (k: "a" | "g") => string): string[]
{
    return text.split("。").filter(s => s !== "").map(s =>
        esc(s + "。")
            .replace(PAIRS, m => /^\d+$/.test(m) ? m : '<span class="nb">' + m + "</span>")
            .replace(/\{([ag])\}/g, (m, k: "a" | "g") => put ? put(k) : m)
            .replace(KEYWORDS, m => '<i class="kw">' + m + "</i>")
            .replace(/、(?=.)/g, '<span class="cm">、</span><wbr>').replace(/(）?)。$/, (_, p: string) => (p ? '<span class="cm">）</span>' : "") + '<span class="cm">。</span>'));   // 「、」「。」の右の空きをつめる（行に入る字が増え、絵が広く残る）
}

/** 武器などの分と弱体を入れた、いまの数 */
export function cardNums(c: Card, x: CardNums = {}): { a: number; g: number }
{
    const a = c.a + (x.ba ?? 0);
    return { a: x.weak ? weaken(a) : a, g: c.g + (x.bg ?? 0) };
}

/** カードの文（HTML）。攻撃・守りの数は <b>、大事な言葉は <i> で囲む */
export function cardLines(c: Card, x: CardNums = {}): string[]
{
    const num = cardNums(c, x);
    return decorate(effDef(c)?.text ?? plain(c), k => "<b" + (k === "a" && x.weak ? ' class="low"' : "") + ">" + num[k] + "</b>");
}

/** カード以外（パッシブ・道具・レリック・装備）の説明（HTML）。カードと同じ書き方なので、行の分け方と色もそろえる */
export const sayHtml = (text: string | undefined): string => decorate(text ?? "").map(s => '<span class="ln">' + s + "</span>").join("");
