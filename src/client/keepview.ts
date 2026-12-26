// ボスに勝ったあと、その戦いで合成したカードから1枚を、デッキに残す画面（#76。2026-12-25 ユーザー決定）。候補を選ぶのは core の offerKeep。見た目は仮：モックがまだ無い。
import type { Merged } from "../core";
import { cardHtml } from "./cardview";
import { fromText } from "./cardtext";
import { esc } from "./text";

/** 大きいカードのまま横に並ぶ枚数（それより多いと、手札の大きさ）と、1段の枚数、並べる枚数の上限。2段のときは、下のボタンにかからないように縮める（SMALL） */
const BIG_MAX = 4, PER_ROW = 6, KEEP_MAX = 12, SMALL = 0.86;
/** 仲間がいるときは、左の仲間の行をよけて、まん中を右へずらす量 */
const ASIDE = 72;
/** 決めるボタンの上のはし。下の帯（上のはし 414）の、すぐ上 */
const KEEP_BTN = 366;

/** ボスに勝ったあと、その戦いで合成したカードから1枚を、デッキに残す画面。選ぶと、デッキから何が無くなるかを下に出す。mates＝左に仲間の行がある */
export function keepHtml(list: readonly Merged[], pick: number | null, mates: boolean): string
{
    const l = list.slice(0, KEEP_MAX), n = l.length, big = n <= BIG_MAX, two = n > PER_ROW, cur = pick === null ? undefined : l[pick], mid = 400 + (mates ? ASIDE : 0);
    const small = two || (mates && n === PER_ROW), step = small ? 104 : 112;      // 仲間がいると横が狭いので、6枚の1段も縮める
    const at = (i: number): { left: number; top: number } =>
    {
        if (big) return { left: Math.round(mid - (n * 160 - 12) / 2 + i * 160), top: 128 };
        const row = Math.floor(i / PER_ROW), len = row ? n - PER_ROW : Math.min(n, PER_ROW);
        return { left: Math.round(mid - ((len - 1) * step + 104) / 2 + (i % PER_ROW) * step), top: two ? 93 + row * 127 : 160 };
    };
    const cards = l.map((m, i) => cardHtml(m.made, i, pick === i, { ...at(i), act: "keeppick" })).join("");
    return '<div class="lootdim"></div><div class="abs hd keept" style="left:' + (mid - 300) + "px;top:" + (two ? 64 : 74) + 'px">' + "合成したカードを、1枚だけデッキに残せる" + '</div><div class="' + (big ? "bigs" : "keeps") + '" style="--k:' + (small ? SMALL : 1) + '">' + cards + "</div>" +
        '<button class="btn" data-act="keepno" style="left:' + (mid - 158) + 'px;top:' + KEEP_BTN + 'px;width:140px;height:44px">残さない</button>' +
        '<button class="btn go' + (cur ? "" : " dim") + '" data-act="keepok"' + (cur ? "" : " disabled") + ' style="left:' + (mid + 6) + 'px;top:' + KEEP_BTN + 'px;width:152px;height:44px">これを残す</button>' +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (cur ? "デッキの" + esc(fromText(cur.from)) + "が、この1枚になる。" : "残したいカードを選ぼう。選ぶと、もとになったカードは、デッキから無くなる。") + "</div>";
}
