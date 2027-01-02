// カード1枚の見た目（HTML の文字列）。戦闘の手札・宝箱・商人と、絵の一覧（tools/card-gallery.mjs）が、同じものを使う。
import { baseName, cardKind, isAttack, rarityOf, RARITY_NAMES, effDef, type Card, type HealUp } from "../core";
import { cardArtUrl } from "./cardart";
import { groupCards } from "./cardlist";
import { cardLines, costHtml } from "./cardtext";
import { type Mark, markSvg } from "./intent";
import { HAND } from "./skin";
import { esc } from "./text";

/** 置く場所と、武器・防具・パッシブで増える分（ba・bg）、この番に得る守りの割合（gp）、いまのコスト（cost。もとより下がっていれば色を変える）。a・g・rev・heal・pct＝手札の様子やパッシブで変わった攻撃・守り・反転回復・回復・成功率（cardtext.ts の CardNums。省くと、カードの数のまま）。weak＝弱体で、攻撃が弱まっている。ready＝1回押して、出す前（設定の「2回押して出す」）。hand＝戦闘の手札（ふだんは小さく、持ち上げると大きくなる）。mg＝合成できるか（can＝合わせられるカードが手札にある、mate＝選んだカードの相手、off＝合わない）。stop＝敵の強みで、この番は出せないわけ（lull＝眠い、name＝名を刻まれた、lure＝番の最初は攻撃だけ） */
export interface CardPos { hand?: boolean; stop?: keyof typeof STOPS; mg?: "can" | "mate" | "off"; ready?: boolean; weak?: boolean; a?: number; g?: number; ba?: number; bg?: number; gp?: number; rev?: number; heal?: HealUp; pct?: number; cost?: number; left: number; top: number; rot?: number; y?: number; away?: number; inward?: number; z?: number; act?: string }

/** 鍵（鍵番の強み）がかかったカードに重ねる絵：カードをしばる鎖と、まん中の南京錠。色は style.css の .lockart */
const LOCK = '<svg class="lockart" viewBox="0 0 98 130" aria-hidden="true"><g class="ch">' + [[6, 22, 92, 92], [92, 22, 6, 92]].map(([x0 = 0, y0 = 0, x1 = 0, y1 = 0]) => Array.from({ length: 9 }, (_, i) => { const t = (i + 0.5) / 9; return '<ellipse cx="' + (x0 + (x1 - x0) * t).toFixed(1) + '" cy="' + (y0 + (y1 - y0) * t).toFixed(1) + '" rx="' + (i % 2 ? 6.6 : 5.6) + '" ry="' + (i % 2 ? 2 : 3.8) + '" transform="rotate(' + (Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI).toFixed(0) + " " + (x0 + (x1 - x0) * t).toFixed(1) + " " + (y0 + (y1 - y0) * t).toFixed(1) + ')"/>'; }).join("")).join("") +
    '</g><path class="bow" d="M39 54 V46 C39 32 59 32 59 46 V54"/><path class="box" d="M32 53 Q49 50 66 53 L67 77 Q49 81 31 77Z"/><path class="hole" d="M49 60 a3.6 3.6 0 0 1 2.2 6.4 L52.6 73 H45.4 L46.8 66.4 A3.6 3.6 0 0 1 49 60Z"/></svg>';

/** この番は出せないカードに重ねる印（鍵のほか）。敵の頭の上の印と、同じ絵を使う */
const STOPS = { lull: "lull", name: "tomb", lure: "lure" } as const satisfies Record<string, Mark>;
/** 糸（糸まき虫の強み）でつながれたカードに重ねる絵：ななめに巻いた糸と、結び目。名前と説明の文字にかからない、絵の所に描く。n＝つないだ敵の番号。敵ごとに糸の色を変えて、どの2枚がつながっているかを見分ける（色は skin.ts の thread・thread2・thread3） */
const TIE = ["d", "t"].map(k => '<path class="' + k + '" d="M3 72 L95 50 M3 80 L95 58 M49 63 C38 44 22 48 28 58 C32 65 43 64 49 63 C55 64 66 68 72 58 C78 46 60 42 49 63 M49 63 L38 82 M49 63 L62 84"/>').join("");
const tieHtml = (n: number): string => '<svg class="tieart t' + (n - 1) % 3 + '" viewBox="0 0 98 130" aria-hidden="true">' + TIE + "</svg>";

/** カードの見た目：上いっぱいの絵に、費用・名前・効果の説明を重ねる。説明が長いほど下から伸びて絵をおおう（どのカードにも絵が残るように）。種類で枠の色が変わる（攻撃＝赤、守り＝青、両方・効果だけ＝金、敵がまぜたじゃまな札＝灰。じゃまな札は出せないので、費用も出さない）。鍵がかかっていれば（c.lock）、鎖と南京錠を重ねる。ほかのわけで出せないときは（pos.stop）、その印を、糸でつながれていれば（c.tie）、糸を重ねる */
export function cardHtml(c: Card, i: number, sel: boolean, pos: CardPos): string
{
    const hit = isAttack(c), atk = hit && c.g === 0, mix = hit && c.g > 0, kind = cardKind(c);      // 守りの数で殴るカード（盾撃ちなど）も、攻撃カードとして色を決める（守りも得る物は「両方」の色）
    const def = effDef(c), fxOnly = !!def && !hit && c.g === 0;
    const junk = !!def?.junk, name = def ? def.name : baseName(c);
    // 合成した回数の印。名前の後ろに「＋」を並べると、長い名前が枠からはみ出すので、費用の下に分けて出す（手札で重なっても隠れない左端）
    const up = c.n ? '<span class="up">＋' + (c.n > 1 ? c.n : "") + "</span>" : "";
    // 数は文の中に入れ、効果ごとに行を分ける（変更前は、大きな数の行と、短い文を別々に出していた）
    const rows = cardLines(c, pos).map(s => '<div class="ln">' + s + "</div>").join("") + [def?.mark, def?.pair].map(x => x ? '<div class="p">◇' + esc(x) + "</div>" : "").join("");
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;" + (pos.hand ? "--away:" + (pos.away ?? 0) + "px;--in:" + (pos.inward ?? 0) + "px;" : "") + "z-index:" + (pos.z ?? 1);
    const kd = junk ? "じゃまな札" : { attack: "攻撃", skill: "スキル", power: "強化" }[kind] + (def?.once ? "・1戦1回" : "") + (rarityOf(c) > 1 ? "・" + RARITY_NAMES[rarityOf(c) - 1] : "");
    return '<button class="card play ' + (junk ? "t-junk" : mix || fxOnly ? "t-mix" : atk ? "t-atk" : "t-def") + (c.lock ? " locked" : pos.stop ? " stopped" : "") + (pos.hand ? " hand" : "") + (sel ? " sel" : "") + (pos.ready ? " rdy" : "") + (pos.mg ? " mg-" + pos.mg : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '"><span class="art"><img src="' + cardArtUrl(c) + '" alt="" draggable="false" decoding="sync"></span>' + (junk ? "" : costHtml(c, pos.cost)) + up + '<span class="nm' + (name.length > 7 ? " xs tight" : name.length > 6 ? " xs" : name.length > 5 ? " s" : "") + '">' + name + '</span><span class="tx">' + rows + '</span><span class="kd ' + (junk ? "junk" : kind) + (kd.length > 10 ? " s" : "") + '">' + kd + "</span>" + (c.tie ? tieHtml(c.tie) : "") + (c.lock ? LOCK : pos.stop ? '<span class="stopart">' + markSvg(STOPS[pos.stop], HAND.stop) + "</span>" : "") + "</button>";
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
