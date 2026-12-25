// 合成の見える化（#76）：相手のカードを光らせ、できあがりを先に見せ、合わない理由を言う。ボスに勝ったあと、残すカードを選ぶ画面も、ここで作る。
// 何を光らせるか・何と言うかは mix.ts。見た目は仮：モックがまだ無い。
import type { Card, Merged } from "../core";
import { cardHtml, type CardPos } from "./cardview";
import { fromText, madeOf, mixSay, mixesOf } from "./mix";
import { esc } from "./text";

/** 合成したカードが、いつまで続くか。keeps＝勝つと残せる戦い（core の keepsMerged） */
const lasts = (keeps: boolean): string => keeps ? "ボスに勝つと、1枚だけデッキに残せる" : "この戦いの間だけ";

/** できあがりの見本を並べる大きさ。種類が多いほど小さくする（手札が7枚前後なので、違うできあがりは多くて5種類ほど） */
const scaleOf = (n: number): number => n <= 2 ? 0.86 : n <= 4 ? 0.76 : 0.62;
const CARD_W = 104, CARD_H = 136;

/** 合成の間、画面のまん中の上に出す案内。下の帯に書くと、手札に隠れて読めないため（変更前は、下の帯に書いていた）。why＝合わない2枚を選んだ理由 */
export function mixPanel(hand: readonly Card[], main: number | null, why: string, keeps: boolean, pos: (c: Card) => Partial<CardPos>): string
{
    const mixes = mixesOf(hand, main), made = madeOf(mixes);
    const [head, sub] = mixSay(hand, main, why).split("\n"), k = scaleOf(made.length) * (why ? 0.84 : 1);      // 理由の分だけ背が高くなるので、足もとの体力の棒にかからないように縮める
    return '<div class="mix"><div class="mixt' + (why ? " no" : "") + '">' + esc(head ?? "") + "</div>" + (sub ? "<div>" + esc(sub) + "</div>" : "") +
        (made.length ? '<div class="mixr">' + made.map(c => '<div class="mixc" style="--k:' + k + ";width:" + Math.round(CARD_W * k) + "px;height:" + Math.round(CARD_H * k) + 'px">' + cardHtml(c, -1, false, { left: 0, top: 0, act: "noop", ...pos(c) }) + "</div>").join("") + '</div><div class="mixl">できあがり：' + lasts(keeps) + "</div>" : "") + "</div>";
}

/** はじめて「合成」を押したときに、1度だけ出す説明。合成してから元に戻って、がっかりしないように、合成する前に伝える */
export const tellMixHtml = (): string => '<div class="ask"><div class="askbox"><h4>合成したカードは、いつまで？</h4><p>戦いが終わると、元の2枚に戻る。\nボスに勝つと、その戦いで合成したカードを\n1枚だけ選んで、デッキに残せる。</p><button class="btn flow go" data-act="mixok">わかった</button></div></div>';

/** 残すカードを選ぶ画面で、大きいカードのまま横に並ぶ枚数（それより多いと、手札の大きさ）と、1段の枚数、並べる枚数の上限。2段のときは、下のボタンにかからないように縮める（ROW2） */
const BIG_MAX = 4, PER_ROW = 6, KEEP_MAX = 12, ROW2 = 0.86;

/** ボスに勝ったあと、その戦いで合成したカードから1枚を、デッキに残す画面。選ぶと、デッキから何が無くなるかを下に出す。dx＝仲間の行をよけて、右へ寄せる分 */
export function keepHtml(list: readonly Merged[], pick: number | null, dx: number): string
{
    const l = list.slice(0, KEEP_MAX), big = l.length <= BIG_MAX, n = l.length, cur = pick === null ? undefined : l[pick], mid = 400 + dx;
    const at = (i: number): { left: number; top: number } =>
    {
        if (big) return { left: Math.round(mid - (n * 160 - 12) / 2 + i * 160), top: 128 };
        const row = Math.floor(i / PER_ROW), len = row ? n - PER_ROW : Math.min(n, PER_ROW);
        return { left: Math.round(mid - (len * 112 - 8) / 2 + (i % PER_ROW) * 112), top: n > PER_ROW ? 93 + row * 127 : 160 };
    };
    const cards = l.map((m, i) => cardHtml(m.made, i, pick === i, { ...at(i), act: "keeppick" })).join("");
    return '<div class="lootdim"></div><div class="abs hd keept" style="left:' + (mid - 300) + "px;top:" + (n > PER_ROW ? 64 : 74) + 'px">' + "合成したカードを、1枚だけデッキに残せる" + '</div><div class="' + (big ? "bigs" : "keeps") + '" style="--k:' + (n > PER_ROW ? ROW2 : 1) + '">' + cards + "</div>" +
        '<button class="btn" data-act="keepno" style="left:' + (mid - 158) + 'px;top:' + KEEP_BTN + 'px;width:140px;height:44px">残さない</button>' +
        '<button class="btn go' + (cur ? "" : " dim") + '" data-act="keepok"' + (cur ? "" : " disabled") + ' style="left:' + (mid + 6) + 'px;top:' + KEEP_BTN + 'px;width:152px;height:44px">これを残す</button>' +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (cur ? "デッキの" + esc(fromText(cur.from)) + "が、この1枚になる。" : "残したいカードを選ぼう。選ぶと、もとになったカードは、デッキから無くなる。") + "</div>";
}
/** 決めるボタンの上のはし。下の帯（上のはし 414）の、すぐ上 */
const KEEP_BTN = 366;
