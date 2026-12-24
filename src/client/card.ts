// 手札・宝箱・店・デッキ・山札で使う、カード1枚の見た目（104×136）。
// 上から「名前・絵・数字と説明・種類」を縦に積む。絵は余った高さに合わせて縮むので、説明が長くても、下の「攻撃・レア」の段と重ならない
// （変更前：種類の段だけを下に固定していて、説明が2行になると重なった。全カードの点検は tools/card-check.mjs）。
import { Card, cardKind, effDef, RARITY_NAMES, rarityOf } from "../core";
import { SKIN } from "./skin";
import { esc } from "./text";

export interface CardPos { ready?: boolean; ba?: number; bg?: number; cost?: number; left: number; top: number; rot?: number; y?: number; z?: number; act?: string }

/** 文字の並びの長さ（全角を1とする）。半角の数字などは、およそ 0.58 */
const widthOf = (t: string): number => [...t].reduce((n, ch) => n + (ch < "\u0100" ? 0.58 : 1), 0);

/** カードの中の大きさ（舞台での値）。room＝数字を除いた、説明に使える高さ。name〜＝名前の大きさ（1行で nameMin より小さくなる長い名前は、nameTwo の大きさで2行にする。そのとき増える高さが twoMore） */
const FIT = { textW: 86, nameW: 78, room: 85, row: 20, rowMix: 17, line: 1.2, sizes: [12, 11, 10, 9], name: 15, nameMin: 11, nameTwo: 12, twoMore: 7, pairMin: 10 } as const;

/** 「◇対：…」の文字の大きさ。1行に収まる大きさにする（収まらない長さなら、小さい字で折り返す） */
const pairSize = (t: string): number => Math.max(FIT.pairMin, Math.min(FIT.sizes[0], Math.floor(FIT.textW / widthOf(t) * 2) / 2));
/** 説明の文字の大きさ。読みやすい12から始めて、カードに入りきるまで小さくする */
function textSize(text: string, pair: string, numbers: number, used: number): number
{
    const linesAt = (t: string, px: number): number => Math.ceil(widthOf(t) / Math.floor(FIT.textW / px));
    const room = FIT.room - used - (numbers > 1 ? numbers * FIT.rowMix : numbers * FIT.row) - (pair ? Math.ceil(widthOf(pair) * pairSize(pair) / FIT.textW) * pairSize(pair) * FIT.line : 0);
    return FIT.sizes.find(px => linesAt(text, px) * px * FIT.line <= room) ?? 9;
}

/** カードの名前。効果つきカードは、その名前。基本のカードは、数値の形で決まる。＋は合成した回数 */
export function cardName(c: Card): string
{
    const base = c.a > 0 && c.g > 0 ? "反撃" : c.a > 0 ? (c.n ? "強斬" : "斬撃") : (c.n ? "鉄壁" : "防御");
    return (effDef(c)?.name ?? base) + "＋".repeat(c.n);
}

/** カードの見た目：枠・費用・名前・絵・効果の説明。種類で枠の色が変わる（攻撃＝赤、守り＝青、両方＝金） */
export function cardHtml(c: Card, i: number, sel: boolean, pos: CardPos): string
{
    const atk = c.a > 0 && c.g === 0, mix = c.a > 0 && c.g > 0;
    const def = effDef(c), fxOnly = !!def && c.a === 0 && c.g === 0, kind = cardKind(c), name = cardName(c), base = def?.cost ?? 1, cost = pos.cost ?? base;      // cost＝パッシブなどで安くなった、いまの費用
    const sword = '<g><path d="M30 4 L35 9 L16 38 L11 38 L11 33 Z" fill="' + SKIN.steel + '" stroke="' + SKIN.ink + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 30 L19 41 M4 40 L10 34" stroke="' + SKIN.gold + '" stroke-width="3" stroke-linecap="round"/></g>';
    const shield = '<path d="M30 6 C38 10 46 10 50 9 C50 28 44 38 30 46 C16 38 10 28 10 9 C14 10 22 10 30 6Z" fill="' + SKIN.def + '" stroke="' + SKIN.steel + '" stroke-width="2.4" stroke-linejoin="round"/><path d="M30 14 L30 38" stroke="' + SKIN.steel + '" stroke-width="2"/>';
    const art = mix ? '<svg viewBox="0 0 60 48"><g transform="translate(-6 2) scale(0.9)">' + shield + '</g><g transform="translate(14 -2) scale(0.9)">' + sword + "</g></svg>"
        : atk ? '<svg viewBox="0 0 48 48"><g transform="translate(2 2)">' + sword + "</g></svg>" : '<svg viewBox="0 0 60 52">' + shield + "</svg>";
    const numbers = (c.a ? "<div><b>" + (c.a + (pos.ba ?? 0)) + "</b> ダメージ</div>" : "") + (c.g ? "<div><b>" + (c.g + (pos.bg ?? 0)) + "</b> 守り</div>" : "");      // 武器・防具の＋も入れた数を出す
    const text = def?.text ?? "", pair = def?.pair ? "◇" + def.pair : "";
    const oneLine = Math.min(FIT.name, Math.floor(FIT.nameW / widthOf(name) * 2) / 2), two = oneLine < FIT.nameMin;
    const px = textSize(text, pair, (c.a ? 1 : 0) + (c.g ? 1 : 0), two ? FIT.twoMore : 0);
    const rows = numbers + (text ? '<div class="tx">' + esc(text) + "</div>" : "") + (pair ? '<div class="tx pair" style="font-size:' + pairSize(pair) + 'px">' + esc(pair) + "</div>" : "");
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;z-index:" + (pos.z ?? 1) + ";--tx:" + px + "px";
    const kinds = [({ attack: "攻撃", skill: "スキル", power: "強化" })[kind], def?.once ? "1戦1回" : "", rarityOf(c) > 1 ? RARITY_NAMES[rarityOf(c) - 1] ?? "" : ""].filter(Boolean);
    const color = kind === "power" ? SKIN.cyan : kind === "attack" ? SKIN.atk : SKIN.def;
    return '<button class="card play ' + (mix ? "t-mix two" : atk ? "t-atk" : fxOnly ? "t-mix" : "t-def") + (sel ? " sel" : "") + (pos.ready ? " rdy" : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '">' +
        '<span class="cost' + (cost < base ? " less" : "") + '">' + cost + '</span><span class="nm' + (two ? " two" : "") + '" style="font-size:' + (two ? FIT.nameTwo : oneLine) + 'px">' + name + '</span><span class="art">' + art + "</span>" +
        '<span class="ds">' + rows + '</span><span class="kd" style="color:' + color + '">' + kinds.map(t => "<i>" + t + "</i>").join("") + "</span></button>";
}

/** 並べる順：攻撃・反撃・守り・効果だけ */
const kindOf = (c: Card): number => c.a > 0 ? (c.g > 0 ? 1 : 0) : c.g > 0 ? 2 : 3;
/** カードの一覧の画面で、動かさずに見える種類の数（7枚×2段） */
const FITS = 14;

/** カードの一覧（デッキ・山札・捨て札）。必ず種類の順に並べる（山札の引く順番が分からないように）。同じカードは1枚にまとめて「×枚数」を付ける。more＝下に続きがある */
export function cardGrid(cards: readonly Card[], bonus?: { a: number; g: number }): { html: string; more: boolean }
{
    const same = new Map<string, { c: Card; n: number }>();
    for (const c of cards) { const id = [kindOf(c), c.id ?? "", c.n, c.a, c.g].join("/"), e = same.get(id); if (e) e.n++; else same.set(id, { c, n: 1 }); }
    const order = [...same.entries()].sort(([x, p], [y, q]) => kindOf(p.c) - kindOf(q.c) || q.c.a + q.c.g - p.c.a - p.c.g || (x < y ? -1 : 1));
    const html = order.map(([, { c, n }]) => '<div class="one">' + cardHtml(c, -1, false, { left: 0, top: 0, act: "noop", ba: bonus?.a, bg: bonus?.g }) + (n > 1 ? "<b>×" + n + "</b>" : "") + "</div>").join("");
    return { html: '<div class="cards">' + html + "</div>", more: order.length > FITS };
}
