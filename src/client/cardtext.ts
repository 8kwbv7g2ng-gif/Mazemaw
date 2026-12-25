// カードの文を作る。data/cards.json の文にある {a}（攻撃）・{g}（守り）へ、いまの数を入れて、効果を1つずつの文に分ける。
// 数を文の中に入れるのは、合成・武器・弱体で変わった数が、そのまま文に出るようにするため（数の行と文の2か所に書くと、文の数だけ古いまま残る）。
import { effDef, weaken, type Card } from "../core";
import { esc } from "./text";

/** 武器・防具・パッシブで増える分（ba・bg）。weak＝弱体で、攻撃が弱まっている */
export interface CardNums { ba?: number; bg?: number; weak?: boolean }

/** 色を付ける、大事な言葉。「守りカード」「攻撃カード」は、カードの種類の名前なので付けない */
const KEYWORDS = /守り(?!カード)|反撃|受け流し|受け流す|かばう|追撃|出血|毒|弱体|吸血|エネルギー|召喚獣|召喚|蘇生|亡霊|成功率|コイン/g;
/** 途中で折り返すと読みにくい、言葉と数の組（出血4×3・コイン＋6・＋10％・{a}ダメージ） */
const PAIRS = /(?:出血|毒|弱体|守り|反撃|追撃|エネルギー|コイン)?[＋－]?(?:\d+|\{[ag]\})(?:×\d+)?(?:％|ダメージ)?/g;

/** 効果つきでない、ふつうのカードの文 */
const plain = (c: Card): string => (c.g > 0 ? "守り{g}を得る。" : "") + (c.a > 0 ? "{a}ダメージを与える。" : "");

/** カードの文（HTML）。1つの効果が1つの要素。攻撃・守りの数は <b>、大事な言葉は <i> で囲む */
export function cardLines(c: Card, x: CardNums = {}): string[]
{
    const a = c.a + (x.ba ?? 0), num = { a: x.weak ? weaken(a) : a, g: c.g + (x.bg ?? 0) };
    return (effDef(c)?.text ?? plain(c)).split("。").filter(s => s !== "").map(s =>
        esc(s + "。")
            .replace(PAIRS, m => /^\d+$/.test(m) ? m : '<span class="nb">' + m + "</span>")
            .replace(/\{([ag])\}/g, (_, k: "a" | "g") => "<b" + (k === "a" && x.weak ? ' class="low"' : "") + ">" + num[k] + "</b>")
            .replace(KEYWORDS, m => '<i class="kw">' + m + "</i>")
            .replace(/、(?=.)/g, '<span class="cm">、</span><wbr>').replace(/(）?)。$/, (_, p: string) => (p ? '<span class="cm">）</span>' : "") + '<span class="cm">。</span>'));   // 「、」「。」の右の空きをつめる（行に入る字が増え、絵が広く残る）
}
