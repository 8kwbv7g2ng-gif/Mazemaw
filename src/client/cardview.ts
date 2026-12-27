// カード1枚の見た目（HTML の文字列）。戦闘の手札・宝箱・商人と、絵の一覧（tools/card-gallery.mjs）が、同じものを使う。
import { cardKind, isAttack, rarityOf, RARITY_NAMES, effDef, type Card, type HealUp } from "../core";
import { cardArtUrl } from "./cardart";
import { groupCards } from "./cardlist";
import { cardLines, costHtml } from "./cardtext";
import { esc } from "./text";

/** 置く場所と、武器・防具・パッシブで増える分（ba・bg）、この番に得る守りの割合（gp）、いまのコスト（cost。もとより下がっていれば色を変える）。a・g・rev・heal・pct＝手札の様子やパッシブで変わった攻撃・守り・反転回復・回復・成功率（cardtext.ts の CardNums。省くと、カードの数のまま）。weak＝弱体で、攻撃が弱まっている。ready＝1回押して、出す前（設定の「2回押して出す」）。hand＝戦闘の手札（ふだんは小さく、持ち上げると大きくなる）。mg＝合成できるか（can＝合わせられるカードが手札にある、mate＝選んだカードの相手、off＝合わない） */
export interface CardPos { hand?: boolean; mg?: "can" | "mate" | "off"; ready?: boolean; weak?: boolean; a?: number; g?: number; ba?: number; bg?: number; gp?: number; rev?: number; heal?: HealUp; pct?: number; cost?: number; left: number; top: number; rot?: number; y?: number; away?: number; inward?: number; z?: number; act?: string }

/** カードの見た目：上いっぱいの絵に、費用・名前・効果の説明を重ねる。説明が長いほど下から伸びて絵をおおう（どのカードにも絵が残るように）。種類で枠の色が変わる（攻撃＝赤、守り＝青、両方・効果だけ＝金） */
export function cardHtml(c: Card, i: number, sel: boolean, pos: CardPos): string
{
    const hit = isAttack(c), atk = hit && c.g === 0, mix = hit && c.g > 0, kind = cardKind(c);      // 守りの数で殴るカード（盾撃ちなど）も、攻撃カードとして色を決める（守りも得る物は「両方」の色）
    const def = effDef(c), fxOnly = !!def && !hit && c.g === 0;
    const name = (def ? def.name : mix ? "反撃" : atk ? (c.n ? "強斬" : "斬撃") : (c.n ? "鉄壁" : "防御"));
    // 合成した回数の印。名前の後ろに「＋」を並べると、長い名前が枠からはみ出すので、費用の下に分けて出す（手札で重なっても隠れない左端）
    const up = c.n ? '<span class="up">＋' + (c.n > 1 ? c.n : "") + "</span>" : "";
    // 数は文の中に入れ、効果ごとに行を分ける（変更前は、大きな数の行と、短い文を別々に出していた）
    const rows = cardLines(c, pos).map(s => '<div class="ln">' + s + "</div>").join("") + [def?.mark, def?.pair].map(x => x ? '<div class="p">◇' + esc(x) + "</div>" : "").join("");
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;" + (pos.hand ? "--away:" + (pos.away ?? 0) + "px;--in:" + (pos.inward ?? 0) + "px;" : "") + "z-index:" + (pos.z ?? 1);
    const kd = { attack: "攻撃", skill: "スキル", power: "強化" }[kind] + (def?.once ? "・1戦1回" : "") + (rarityOf(c) > 1 ? "・" + RARITY_NAMES[rarityOf(c) - 1] : "");
    return '<button class="card play ' + (mix || fxOnly ? "t-mix" : atk ? "t-atk" : "t-def") + (pos.hand ? " hand" : "") + (sel ? " sel" : "") + (pos.ready ? " rdy" : "") + (pos.mg ? " mg-" + pos.mg : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '"><span class="art"><img src="' + cardArtUrl(c) + '" alt="" draggable="false" decoding="sync"></span>' + costHtml(c, pos.cost) + up + '<span class="nm' + (name.length > 7 ? " xs tight" : name.length > 6 ? " xs" : name.length > 5 ? " s" : "") + '">' + name + '</span><span class="tx">' + rows + '</span><span class="kd ' + kind + (kd.length > 10 ? " s" : "") + '">' + kd + "</span></button>";
}

/** カードの一覧の画面で、動かさずに見える種類の数（7枚×2段） */
const FITS = 14;

/** カードの一覧（デッキ・山札・捨て札）。同じカードは1枚にまとめて「×枚数」を付ける。more＝下に続きがある */
export function cardGrid(cards: readonly Card[], bonus?: { a: number; g: number; heal?: HealUp }): { html: string; more: boolean }
{
    const list = groupCards(cards);
    const html = list.map(({ c, n }) => '<div class="one">' + cardHtml(c, -1, false, { left: 0, top: 0, act: "noop", ba: bonus?.a, bg: bonus?.g, heal: bonus?.heal }) + (n > 1 ? "<b>×" + n + "</b>" : "") + "</div>").join("");
    return { html: '<div class="cards">' + html + "</div>", more: list.length > FITS };
}
