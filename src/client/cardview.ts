// カード1枚の見た目（HTML の文字列）。戦闘の手札・宝箱・商人と、絵の一覧（tools/card-gallery.mjs）が、同じものを使う。
import { allAttackOf, cardKind, rarityOf, RARITY_NAMES, effDef, weaken, type Card } from "../core";
import { cardArtUrl } from "./cardart";
import { groupCards } from "./cardlist";
import { esc } from "./text";

/** 置く場所と、武器・防具・パッシブで増える分（ba・bg）、いまのコスト（cost。もとより下がっていれば色を変える）。a＝手札の様子で変わった攻撃（剣の山。省くと、カードの攻撃のまま）。weak＝弱体で、攻撃が弱まっている。ready＝1回押して、出す前（設定の「2回押して出す」） */
/** mg＝合成できるか（can＝合わせられるカードが手札にある、mate＝選んだカードの相手、off＝合わない） */
export interface CardPos { mg?: "can" | "mate" | "off"; ready?: boolean; weak?: boolean; a?: number; ba?: number; bg?: number; cost?: number; left: number; top: number; rot?: number; y?: number; z?: number; act?: string }

/** カードの見た目：上いっぱいの絵に、費用・名前・効果の説明を重ねる。説明が長いほど下から伸びて絵をおおう（どのカードにも絵が残るように）。種類で枠の色が変わる（攻撃＝赤、守り＝青、両方・効果だけ＝金） */
export function cardHtml(c: Card, i: number, sel: boolean, pos: CardPos): string
{
    const atk = c.a > 0 && c.g === 0, mix = c.a > 0 && c.g > 0, kind = cardKind(c);
    const def = effDef(c), fxOnly = !!def && c.a === 0 && c.g === 0;
    const name = (def ? def.name : mix ? "反撃" : atk ? (c.n ? "強斬" : "斬撃") : (c.n ? "鉄壁" : "防御"));
    // 合成した回数の印。名前の後ろに「＋」を並べると、長い名前が枠からはみ出すので、費用の下に分けて出す（手札で重なっても隠れない左端）
    const up = c.n ? '<span class="up">＋' + (c.n > 1 ? c.n : "") + "</span>" : "";
    const base = def?.cost ?? 1, cost = pos.cost ?? base;
    // 武器・防具の＋も入れた数を出す
    const hitOf = (n: number): number => (pos.weak ? weaken(n + (pos.ba ?? 0)) : n + (pos.ba ?? 0));
    const all = allAttackOf(c), text = all === undefined ? def?.text : def?.text.replace(String(def.allAttackA), String(hitOf(all)));      // 「手札が全部攻撃なら20」の数字も、武器や強化の分を入れてそろえる
    const rows = (c.a ? "<div><b" + (pos.weak ? ' class="low"' : "") + ">" + hitOf(pos.a ?? c.a) + "</b> ダメージ</div>" : "") + (c.g ? "<div><b>" + (c.g + (pos.bg ?? 0)) + "</b> 守り</div>" : "") + (text ? '<div class="t' + (text.length > 22 ? " l" : "") + '">' + breakText(text) + "</div>" : "") + (def?.pair ? '<div class="p">◇' + esc(def.pair) + "</div>" : "");
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;z-index:" + (pos.z ?? 1);
    const kd = { attack: "攻撃", skill: "スキル", power: "強化" }[kind] + (def?.once ? "・1戦1回" : "") + (rarityOf(c) > 1 ? "・" + RARITY_NAMES[rarityOf(c) - 1] : "");
    return '<button class="card play ' + (mix || fxOnly ? "t-mix" : atk ? "t-atk" : "t-def") + (sel ? " sel" : "") + (pos.ready ? " rdy" : "") + (pos.mg ? " mg-" + pos.mg : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '"><span class="art"><img src="' + cardArtUrl(c) + '" alt="" draggable="false" decoding="sync"></span><span class="cost' + (cost < base ? " less" : "") + '">' + cost + "</span>" + up + '<span class="nm' + (name.length > 7 ? " xs tight" : name.length > 6 ? " xs" : name.length > 5 ? " s" : "") + '">' + name + '</span><span class="tx">' + rows + '</span><span class="kd ' + kind + (kd.length > 10 ? " s" : "") + '">' + kd + "</span></button>";
}

/** 説明の文を、切れのよい所（。や・のうしろ）で折り返しやすくし、「＋6」のような数字は途中で切らない */
function breakText(t: string): string
{
    return esc(t).replace(/[＋－×]\d+/g, m => '<span class="nb">' + m + "</span>").replace(/([。・])(?=.)/g, "$1<wbr>");
}

/** カードの一覧の画面で、動かさずに見える種類の数（7枚×2段） */
const FITS = 14;

/** カードの一覧（デッキ・山札・捨て札）。同じカードは1枚にまとめて「×枚数」を付ける。more＝下に続きがある */
export function cardGrid(cards: readonly Card[], bonus?: { a: number; g: number }): { html: string; more: boolean }
{
    const list = groupCards(cards);
    const html = list.map(({ c, n }) => '<div class="one">' + cardHtml(c, -1, false, { left: 0, top: 0, act: "noop", ba: bonus?.a, bg: bonus?.g }) + (n > 1 ? "<b>×" + n + "</b>" : "") + "</div>").join("");
    return { html: '<div class="cards">' + html + "</div>", more: list.length > FITS };
}
