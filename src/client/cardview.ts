// カード1枚の見た目（HTML の文字列）。戦闘の手札・宝箱・商人と、絵の一覧（tools/card-gallery.mjs）が、同じものを使う。
import { cardKind, rarityOf, RARITY_NAMES, effDef, weaken, type Card } from "../core";
import { cardArtUrl } from "./cardart";

export const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

/** 置く場所と、武器・防具・パッシブで増える分（ba・bg）、いまのコスト（cost。もとより下がっていれば色を変える）。weak＝弱体で、攻撃が弱まっている */
export interface CardPos { ba?: number; bg?: number; cost?: number; weak?: boolean; left: number; top: number; rot?: number; y?: number; z?: number; act?: string }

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
    const rows = (c.a ? "<div><b" + (pos.weak ? ' class="low"' : "") + ">" + (pos.weak ? weaken(c.a + (pos.ba ?? 0)) : c.a + (pos.ba ?? 0)) + "</b> ダメージ</div>" : "") + (c.g ? "<div><b>" + (c.g + (pos.bg ?? 0)) + "</b> 守り</div>" : "") + (def?.text ? '<div class="t' + (def.text.length > 22 ? " l" : "") + '">' + breakText(def.text) + "</div>" : "") + (def?.pair ? '<div class="p">◇' + esc(def.pair) + "</div>" : "");
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;z-index:" + (pos.z ?? 1);
    const kd = { attack: "攻撃", skill: "スキル", power: "強化" }[kind] + (def?.once ? "・1戦1回" : "") + (rarityOf(c) > 1 ? "・" + RARITY_NAMES[rarityOf(c) - 1] : "");
    return '<button class="card play ' + (mix || fxOnly ? "t-mix" : atk ? "t-atk" : "t-def") + (sel ? " sel" : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '"><span class="art"><img src="' + cardArtUrl(c) + '" alt="" draggable="false" decoding="sync"></span><span class="cost' + (cost < base ? " less" : "") + '">' + cost + "</span>" + up + '<span class="nm' + (name.length > 7 ? " xs tight" : name.length > 6 ? " xs" : name.length > 5 ? " s" : "") + '">' + name + '</span><span class="tx">' + rows + '</span><span class="kd ' + kind + (kd.length > 10 ? " s" : "") + '">' + kd + "</span></button>";
}

/** 説明の文を、切れのよい所（。や・のうしろ）で折り返しやすくし、「＋6」のような数字は途中で切らない */
function breakText(t: string): string
{
    return esc(t).replace(/[＋－×]\d+/g, m => '<span class="nb">' + m + "</span>").replace(/([。・])(?=.)/g, "$1<wbr>");
}
