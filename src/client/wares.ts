// 品物（カード・武器・防具・アイテム・レリック）の、名前・種類・説明・絵をそろえて返す。店・宝箱・ご褒美の画面で使う。
// どの品物も同じ形（Face）にしておくと、並べる側は、種類の違いを気にしなくてよい。
import { Card, GearKind, Good, ITEM_MAX, Member, RARITY_NAMES, cardKind, currencyName, effDef, gearDef, isBattleUse, rarityOf, relicDef, sellPrice } from "../core";
import { gearArt } from "./gearart";
import { Shape, artUrl, coinImg } from "./inkart";
import { itemArt } from "./itemart";
import { markSvg } from "./marks";
import { SKIN, WARES as W } from "./skin";

/** art＝絵（大きさを渡す）、tag＝種類、text＝効果、note＝補足（持てる数・買い替え）、tone＝枠の色。card があるものはカード */
export interface Face { art: (size: number) => string; name: string; tag: string; text: string; note: string; tone: string; card?: Card }

/** 武器・防具・アイテム・レリックの絵。持ち物の画面と同じ絵を使う。まだ絵が無い物は、袋の印を出す（空だと、値段だけが浮いて見える） */
export const wareArt = (kind: GearKind | "relic", id: string, size: number): string => kind === "weapon" || kind === "armor" ? gearArt(kind, id, size) : itemArt(id, size) || markSvg("shop", size);

/** カードの名前。効果つきのカードは data/cards.json の名前、ふつうのカードは、攻撃・守りと、合成したかどうかで決まる */
export function cardName(c: Card): string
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
        text: (c.a ? "敵に " + c.a + " ダメージ。" : "") + (c.g ? "守り " + c.g + "。" : "") + (def?.text ? def.text + "。" : ""),
        note: def?.pair ? "◇" + def.pair : "デッキに1枚入る（いま " + m.deck.length + " 枚）",      // 両方書くと、説明の長いカードで「買う」が品書きの外へ出る。どのカードにも同じ「デッキに入る」より、組み合わせの相手を知らせる
        tone: mix || (!c.a && !c.g) ? SKIN.mix : c.a > 0 ? SKIN.atk : SKIN.def,
    };
}

/** 武器・防具・アイテム。own＝自分の荷物（買い替えの補足の代わりに、身につけていることを書く） */
export function gearFace(kind: GearKind, id: string, m: Member, own: boolean): Face
{
    const d = gearDef(kind, id), name = d?.name ?? "？", art = (size: number): string => wareArt(kind, id, size);
    if (kind === "item")
        return { art, name, tag: "アイテム・" + (isBattleUse(d?.use) ? "戦闘で使う" : "地図で使う"), text: (d?.text ?? "") + "。", note: own ? "" : "アイテムは " + m.items.length + "／" + ITEM_MAX + " 個", tone: SKIN.mix };
    const weapon = kind === "weapon", now = gearDef(kind, weapon ? m.weapon : m.armor);
    return {
        art, name, tag: weapon ? "武器" : "防具", text: (weapon ? "攻撃のダメージ" : "守り") + whole("＋" + (d?.bonus ?? 0)) + "。",
        note: own ? "いま身につけている" : now ? "いまの" + now.name + whole("（＋" + (now.bonus ?? 0) + "）") + "は、" + whole(sellPrice(now) + currencyName) + "で引き取る" : "買うと、すぐ身につける",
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

// カードの中の絵。戦闘のカードと同じ剣と盾を、商人や宝箱と同じ筆で描く
const SWORD: readonly Shape[] = [{ d: "M50 6 L56 12 L28 42 L21 36 Z", c: SKIN.steel }, { d: "M50 12 L26 38", w: 1.1 }, { d: "M14 32 L20 31 L33 44 L32 50 Z", c: SKIN.gold }, { d: "M19 41 L23 45 L12 56 L8 52 Z", c: W.leather }];
const SWING: readonly Shape[] = [{ d: "M6 22 Q22 4 44 10 M10 32 Q18 20 30 18", w: 2, ink: SKIN.atk }];
const SHIELD: readonly Shape[] = [{ d: "M32 6 Q42 12 55 11 Q56 42 32 59 Q8 42 9 11 Q22 12 32 6 Z", c: SKIN.def }, { d: "M32 12 L32 52 M13 27 L51 27", w: 1.8, ink: SKIN.steel }];
const STAR: readonly Shape[] = [{ d: "M32 4 L39 24 L60 25 L43 38 L50 59 L32 46 L14 59 L21 38 L4 25 L25 24 Z", c: SKIN.mix }, { d: "O 32 33 7 7", c: SKIN.cyan, flat: true }];

function cardImg(c: Card, size: number): string
{
    const [key, art] = c.a > 0 && c.g > 0 ? ["mix", [...SHIELD, ...SWORD]] as const : c.a > 0 ? ((effDef(c)?.hits ?? 1) > 1 ? ["multi", [...SWING, ...SWORD]] as const : ["atk", SWORD] as const) : c.g > 0 ? ["def", SHIELD] as const : ["fx", STAR] as const;
    return '<img alt="" draggable="false" src="' + artUrl("c:" + key, art) + '" style="width:' + size + "px;height:" + size + 'px">';
}

/** 攻撃と守りの数字。どちらも無い（効果だけの）カードは「特殊」 */
const numbers = (c: Card): string => (c.a ? '<u style="color:' + SKIN.atkText + '">攻' + c.a + "</u>" : "") + (c.g ? '<u style="color:' + SKIN.defText + '">守' + c.g + "</u>" : "") || "特殊";

/** 宝箱・ご褒美で選ぶ大きいカード。見くらべられるように、説明も全部カードに書く。act＝押したときの操作（noop は、見るだけ） */
export function bigCard(f: Face, act: "pick" | "noop", i: number, place: string): string
{
    const c = f.card;
    if (!c) return "";
    const def = effDef(c), pair = def?.pair, size = f.text.length <= 26 && !pair && !def?.once ? "short" : f.text.length + (pair?.length ?? 0) > 44 ? "wordy" : "";      // 説明が短いカードは絵を大きく、長いカードは小さくして、文字の場所をつくる
    return '<button class="bc' + (act === "noop" ? " still" : "") + (rarityOf(c) > 1 ? " rare" : "") + (size && " " + size) + '" data-act="' + act + '" data-i="' + i + '" style="border-color:' + f.tone + ";" + place + '"><i class="cost">' + (def?.cost ?? 1) + '</i><b class="nm' + (f.name.length > 6 ? " long" : "") + '">' + f.name + '</b><span class="mid">' + cardImg(c, size === "short" ? 78 : size === "wordy" ? 38 : 52) + "<em>" + numbers(c) + '</em></span><span class="tx">' + f.text + (pair ? '<small class="pr">◇' + pair + "</small>" : "") + "</span><small>" + f.tag + "</small></button>";
}

/** 店に並べる小さいカード（幅 66）。説明は読める大きさで入らないので、数字だけを出し、説明は品書きに出す */
export function miniCard(f: Face): string
{
    const c = f.card;
    if (!c) return "";
    return '<span class="mc" style="border-color:' + f.tone + '"><i class="cost">' + (effDef(c)?.cost ?? 1) + "</i><b" + (f.name.length > 4 ? ' class="long"' : "") + ">" + f.name + "</b>" + cardImg(c, 33) + "<em>" + numbers(c) + "</em></span>";
}

/** 金貨の絵と、額 */
export const coinHtml = (n: number | string, size: number): string => '<span class="coin">' + coinImg(size + 2) + '<b style="font-size:' + size + 'px">' + n + "</b></span>";
