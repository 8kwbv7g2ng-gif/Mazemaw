// カードなどの説明の文を作る。data/cards.json の文にある {a}（攻撃）・{g}（守り）へ、いまの数を入れて、効果を1つずつの文に分ける。
// 数を文の中に入れるのは、合成・武器・弱体で変わった数が、そのまま文に出るようにするため（数の行と文の2か所に書くと、文の数だけ古いまま残る）。
import { LUCK_CAP, allAttackOf, cardLabel, costText, effDef, healText, roundHalfUp, weaken, type Card, type HealUp } from "../core";
import { esc } from "./text";

/**
 * a＝いま出したときの攻撃（次の攻撃の＋や、数えて増えた分まで入る。省くと、カードの攻撃のまま）、g＝数えて増えた守り（手向けの花。省くと、カードの守りのまま）。武器・防具・パッシブで増える分（ba・bg）。gp＝この番に得る守りが何％になるか（盾役）。
 * rev＝反転回復の、いまのダメージ、heal＝回復カードの回復の増え方（癒し手・奇跡の手）、pct＝運まかせの、いまの成功率（省くと、カードの成功率のまま）。手札の数は、core の cardNow がまとめて返す。weak＝弱体で、攻撃が弱まっている
 */
export interface CardNums { a?: number; g?: number; ba?: number; bg?: number; gp?: number; rev?: number; heal?: HealUp; pct?: number; weak?: boolean }

/** 色を付ける、大事な言葉。「守りカード」「攻撃カード」は、カードの種類の名前なので付けない */
const KEYWORDS = /守り(?!カード)|反撃|受け流し|受け流す|かばう|かばって|追い打ち|追撃|出血|毒|弱体|吸血|エネルギー|反転回復|召喚獣|召喚|蘇生|亡霊|成功率|コイン(?!を投げ)/g;
/** 途中で折り返すと読みにくい、言葉と数の組（出血4×3・コイン＋6・＋10％・{a}ダメージ・攻撃＋）。色を付ける言葉のほうは、style.css の .kw で、途中を切らないようにしている */
const PAIRS = /(?:出血|毒|弱体|守り|反撃|追撃|エネルギー|コイン)?[＋－]?(?:\d+|\{[agrp]\})(?:×\d+)?(?:％|ダメージ)?|(?:攻撃|守り)＋(?![\d{])/g;

/** 左上に出すコスト（HTML）。now＝いまのコスト。もとより下がっていれば色を変える。エネルギーを全部使うカードは、いくつでも「X」のままなので、色も変えない */
export const costHtml = (c: Card, now?: number): string =>
{
    const d = effDef(c), less = now !== undefined && now < (d?.cost ?? 1) && !d?.xHits;
    return '<span class="cost' + (less ? " less" : "") + '">' + costText(c, now) + "</span>";
};

/** 効果つきでない、ふつうのカードの文 */
const plain = (c: Card): string => (c.g > 0 ? "守り{g}を得る。" : "") + (c.a > 0 ? "{a}ダメージを与える。" : "");

/** 数を入れる所：{a}＝攻撃、{g}＝守り、{r}＝反転回復、{p}＝成功率 */
type Slot = "a" | "g" | "r" | "p";
/** 説明の文を、「。」ごとに分けて、色と折り返しの印を付ける（HTML）。1つの効果が1つの要素。put＝数を入れる所に入れる物を返す */
function decorate(text: string, put?: (k: Slot) => string): string[]
{
    return text.split("。").filter(s => s !== "").map(s =>
        esc(s + "。")
            .replace(PAIRS, m => /^\d+$/.test(m) ? m : '<span class="nb">' + m + "</span>")
            .replace(/\{([agrp])\}/g, (m, k: Slot) => put ? put(k) : m)
            .replace(KEYWORDS, m => '<i class="kw">' + m + "</i>")
            .replace(/、(?=.)/g, '<span class="cm">、</span><wbr>').replace(/(）?)。$/, (_, p: string) => (p ? '<span class="cm">）</span>' : "") + '<span class="cm">。</span>'));   // 「、」「。」の右の空きをつめる（行に入る字が増え、絵が広く残る）
}

/**
 * カードの文（HTML）。攻撃・守りの数は <b>、大事な言葉は <i> で囲む。
 * 手札で、カードのもとの数より増えていれば、金の字にする。「直前の運まかせが当たりなら、2倍」のように、増える訳も文に残るので、色が無いと、出ている数が、増える前か後か分からない。
 * 武器・防具などの＋（ba・bg）は、いつも足してあるので、色は変えない
 */
export function cardLines(c: Card, x: CardNums = {}): string[]
{
    const def = effDef(c), all = allAttackOf(c), pct = Math.min(LUCK_CAP, (def?.gamble?.pct ?? 0) + (def?.growPct ?? 0) * c.n), hit = (n: number): number => (x.weak ? weaken(n + (x.ba ?? 0)) : n + (x.ba ?? 0));
    const own = c.a + (def?.growA ?? 0) * c.n, plainA = def?.blockAtk ? Math.floor((c.g + (def.growG ?? 0) * c.n + (x.bg ?? 0)) * def.blockAtk) : own;      // plainA＝何も重なっていないときの攻撃。守りの数で殴るカード（もとの攻撃は0）は、このカードで得る守りの分
    const up = { a: (x.a ?? 0) > plainA, g: (x.g ?? 0) > c.g || (x.gp ?? 100) > 100, r: false, p: (x.pct ?? 0) > pct };      // up＝もとの数より増えているか
    const num = { a: hit(x.a ?? own), g: roundHalfUp(((x.g ?? c.g) + (def?.growG ?? 0) * c.n + (x.bg ?? 0)) * (x.gp ?? 100) / 100), r: x.rev, p: x.pct ?? pct };      // 育つカードは、合成で増えた分も数に入れる（変更前は入れず、出る数より強かった）
    const text = healText(def?.text ?? plain(c), def, x.heal).replace(/ダメージを与える/, m => (def?.blockAtk && x.a !== undefined ? "ダメージ（{a}）を与える" : m))      // 守りの数で殴るカードは、手札では、いま出したときの数も書く
        .replace(/(反転回復で、(?:敵全体に)?)(\d+)/, (_, s: string, n: string) => { up.r = (x.rev ?? 0) > Number(n); num.r ??= Number(n); return s + "{r}"; });      // 反転回復と回復も、攻撃と同じに、手札ではパッシブなどを入れた数にする（変更前は、カードの数のまま。ネロは、出る数の半分も書いていないことがあった）。数が渡されなければ、カードの数を、同じ大きさの字で出す
    // 成功率は、手札では、上乗せなどを入れた、実際に振る数にする（変更前は、カードの数のまま。四つ葉などで上げても、どこにも出なかった）。
    const line = def?.gamble ? text.replace(/\d+(?=％で)/, "{p}") : text;
    return decorate(all === undefined ? line : line.replace(String(def?.allAttackA), String(hit(all))),      // 「手札が全部攻撃なら20」の数字も、武器や強化の分を入れてそろえる
        k => { const cls = [...(k === "p" ? ["pct"] : []), ...(k === "a" && x.weak ? ["low"] : up[k] ? ["more"] : [])].join(" "); return "<b" + (cls ? ' class="' + cls + '"' : "") + ">" + num[k] + "</b>"; });
}

/** カード以外（パッシブ・道具・レリック・装備）の説明（HTML）。カードと同じ書き方なので、行の分け方と色もそろえる */
export const sayHtml = (text: string | undefined): string => decorate(text ?? "").map(s => '<span class="ln">' + s + "</span>").join("");

/** 何のカードが何枚か（「斬撃」×2と「防御」）。残すカードを選ぶ画面で、デッキから無くなる物を伝えるため */
export function fromText(from: readonly Card[]): string
{
    const names = from.map(c => cardLabel(c));
    return [...new Set(names)].map(n => { const k = names.filter(x => x === n).length; return "「" + n + "」" + (k > 1 ? "×" + k : ""); }).join("と");
}
