// 品物（カード・武器・防具・アイテム・レリック）の、名前・種類・説明・絵をそろえて返す。店・宝箱・ご褒美の画面で使う。
// どの品物も同じ形（Face）にしておくと、並べる側は、種類の違いを気にしなくてよい。
import { Card, GearKind, Good, ITEM_MAX, Member, RARITY_NAMES, TIER_NAMES, cardKind, currencyName, effDef, effectText, gearDef, isBattleUse, ownerPlus, rarityOf, relicDef, sellPrice, tierOf, wornPlus } from "../core";
import { cardArtUrl } from "./cardart";
import { gearArt } from "./gearart";
import { coinImg } from "./inkart";
import { itemArt } from "./itemart";
import { markSvg } from "./marks";
import { SKIN } from "./skin";

/** art＝絵（大きさを渡す）、tag＝種類、text＝効果、note＝補足（持てる数・買い替え）、tone＝枠の色。card があるものはカード */
export interface Face { art: (size: number) => string; name: string; tag: string; text: string; note: string; tone: string; card?: Card }

/** 武器・防具・アイテム・レリックの絵。持ち物の画面と同じ絵を使う。まだ絵が無い物は、袋の印を出す（空だと、値段だけが浮いて見える） */
export const wareArt = (kind: GearKind | "relic", id: string, size: number): string => kind === "weapon" || kind === "armor" ? gearArt(kind, id, size) : itemArt(id, size) || markSvg("shop", size);

/** カードの名前。効果つきのカードは data/cards.json の名前、ふつうのカードは、攻撃・守りと、合成したかどうかで決まる */
function cardName(c: Card): string
{
    const def = effDef(c);
    return (def ? def.name : c.a > 0 && c.g > 0 ? "反撃" : c.a > 0 ? (c.n ? "強斬" : "斬撃") : (c.n ? "鉄壁" : "防御")) + "＋".repeat(c.n);
}

/** 「＋4」などが、行の終わりで割れないようにする */
const whole = (s: string): string => '<span class="whole">' + s + "</span>";

export function cardFace(c: Card, m: Member): Face
{
    const def = effDef(c), mix = c.a > 0 && c.g > 0;
    return {
        art: size => cardImg(c, size), card: c, name: cardName(c),
        tag: { attack: "攻撃", skill: "スキル", power: "強化" }[cardKind(c)] + "カード・" + RARITY_NAMES[rarityOf(c) - 1] + (def?.once ? "・" + whole("1戦1回") : ""),
        text: (c.a ? "敵に " + c.a + " ダメージ。" : "") + (c.g ? "守り " + c.g + "。" : "") + (def?.text ? def.text.replace(/[＋－×]\d+/g, whole) + "。" : ""),
        note: def?.pair ? "◇" + def.pair : "デッキに1枚入る（いま " + m.deck.length + " 枚）",      // 両方書くと、説明の長いカードで「買う」が品書きの外へ出る。どのカードにも同じ「デッキに入る」より、組み合わせの相手を知らせる
        tone: mix || (!c.a && !c.g) ? SKIN.mix : c.a > 0 ? SKIN.atk : SKIN.def,
    };
}

/** 武器・防具・アイテム。own＝自分の荷物（買い替えの補足の代わりに、身につけていることを書く。もとの持ち主なら、足された＋で出し、「よくなじむ」と書く） */
export function gearFace(kind: GearKind, id: string, m: Member, own: boolean): Face
{
    const d = gearDef(kind, id), name = d?.name ?? "？", art = (size: number): string => wareArt(kind, id, size);
    if (kind === "item")
        return { art, name, tag: "アイテム・" + (isBattleUse(d?.use) ? "戦闘で使う" : "地図で使う"), text: (d?.text ?? "") + "。", note: own ? "" : "アイテムは " + m.items.length + "／" + ITEM_MAX + " 個", tone: SKIN.mix };
    const weapon = kind === "weapon", now = gearDef(kind, weapon ? m.weapon : m.armor);
    return {
        art, name, tag: (weapon ? "武器" : "防具") + "・" + whole(TIER_NAMES[tierOf(d) - 1] ?? ""),
        text: (weapon ? "攻撃のダメージ" : "守り") + whole("＋" + (own ? wornPlus(m, kind) : d?.bonus ?? 0)) + "。" + (d?.effects ?? []).map(e => "<br>・" + effectText(e, "short").replace(/[＋－]\d+％?/g, whole)).join(""),      // 品書きは狭いので短い文。全文と手がかりは「くわしく見る」画面で読む
        note: own ? "いま身につけている" + (ownerPlus(m, kind) ? "。" + whole("よくなじむ") : "") : now ? "いまの" + (weapon ? "武器" : "防具") + whole("（＋" + wornPlus(m, kind) + "）") + "は、" + whole(sellPrice(now) + currencyName) + "で引き取る" : "買うと、すぐ身につける",
        tone: weapon ? SKIN.atk : SKIN.def,
    };
}

export function faceOf(g: Good, m: Member): Face
{
    if (g.kind === "card") return cardFace(g.card, m);
    if (g.kind !== "relic") return gearFace(g.kind, g.id, m, false);
    const d = relicDef(g.id);
    return { art: size => wareArt("relic", g.id, size), name: d?.name ?? "？", tag: "レリック", text: (d?.text ?? "") + "。", note: "持っているだけで、" + whole("ずっと効く"), tone: SKIN.gold };
}

/** カードの絵（戦闘のカードと同じ。cardart.ts）。大きさは、並べる所の CSS か size で決める */
const cardImg = (c: Card, size?: number): string => '<img src="' + cardArtUrl(c) + '" alt="" draggable="false" decoding="sync"' + (size ? ' style="width:' + size + "px;height:" + size + 'px;object-fit:cover;border-radius:4px"' : "") + ">";

/** 攻撃と守りの数字。どちらも無い（効果だけの）カードは「特殊」 */
const numbers = (c: Card): string => (c.a ? '<u style="color:' + SKIN.atkText + '">攻' + c.a + "</u>" : "") + (c.g ? '<u style="color:' + SKIN.defText + '">守' + c.g + "</u>" : "") || "特殊";

/** 宝箱・ご褒美で選ぶ大きいカード。見くらべられるように、説明も全部カードに書く。act＝押したときの操作（noop は、見るだけ） */
export function bigCard(f: Face, act: "pick" | "noop", i: number, place: string): string
{
    const c = f.card;
    if (!c) return "";
    const def = effDef(c);
    return '<button class="bc' + (act === "noop" ? " still" : "") + (rarityOf(c) > 1 ? " rare" : "") + '" data-act="' + act + '" data-i="' + i + '" style="border-color:' + f.tone + ";" + place + '"><span class="art">' + cardImg(c) + '</span><i class="cost">' + (def?.cost ?? 1) + '</i><b class="nm' + (f.name.length > 6 ? " long" : "") + '">' + f.name + '</b><span class="in"><em>' + numbers(c) + '</em><span class="tx">' + f.text + (def?.pair ? '<small class="pr">◇' + def.pair + "</small>" : "") + '</span><small class="tag">' + f.tag + "</small></span></button>";
}

/** 店に並べる小さいカード（幅 66）。説明は読める大きさで入らないので、数字だけを出し、説明は品書きに出す */
export function miniCard(f: Face): string
{
    const c = f.card;
    if (!c) return "";
    return '<span class="mc" style="border-color:' + f.tone + '"><i class="cost">' + (effDef(c)?.cost ?? 1) + "</i>" + cardImg(c) + '<span class="in"><b' + (f.name.length > 5 ? ' class="long"' : "") + ">" + f.name + "</b><em>" + numbers(c) + "</em></span></span>";
}

/** 金貨の絵と、額 */
export const coinHtml = (n: number | string, size: number): string => '<span class="coin">' + coinImg(size + 2) + '<b style="font-size:' + size + 'px">' + n + "</b></span>";
