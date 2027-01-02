// 錬金の釜で、合成する2枚をデッキから選ぶ画面。並びと大きさは仮（モックは無い）。左でカードを2枚押すと、右に、できあがりが出る。強くするカードを選ぶ画面（upgradeview.ts）と同じ並び。
import { canMerge, cardLabel, mergeCard, partnersOf, type Card } from "../core";
import { groupCards, same } from "./cardlist";
import { cardHtml } from "./cardview";
import { SIZE, UNWATCH_TOP } from "./skin";
import { LIST, SIDE } from "./upgradeview";

/** pick＝選んだカード（デッキの何番目か。はじめがメイン、次が合わせるほう）。msg＝下の帯の案内（空なら、いつもの文）。who＝観戦している相手の名前（esc 済み。自分なら null）。party＝左に仲間の行がある */
export interface PotScene { deck: readonly Card[]; pick: readonly number[]; msg: string; who: string | null; party: boolean }

const START = "メインにするカードを押そう。光っているのは、合わせられるカード。";

/** 右の欄の、できあがりの下の文の高さ（位置は SIDE.num。カードの名前2つで、2行） */
const MADE_H = 28;

export function potHtml(s: PotScene): string
{
    const ro = s.who !== null, box = s.party ? LIST.party : LIST.solo, [main, sub] = s.pick;
    const x = main === undefined ? undefined : s.deck[main], y = sub === undefined ? undefined : s.deck[sub], made = x && y && canMerge(x, y) ? mergeCard(x, y) : null;
    const cell = ({ c, n }: { c: Card; n: number }): string =>
    {
        const i = s.deck.findIndex(d => same(d, c)), on = (x !== undefined && same(x, c)) || (y !== undefined && same(y, c));
        const mate = main !== undefined && partnersOf(s.deck, main).some(k => same(s.deck[k] as Card, c));      // メインと同じカードがもう1枚あれば、選んだカードも、相手になる
        const mg = ro ? undefined : main === undefined ? (partnersOf(s.deck, i).length ? "can" : "off") : mate ? "mate" : on ? undefined : "off";
        return '<div class="one">' + cardHtml(c, i, !ro && on, { left: 0, top: 0, act: ro ? "noop" : "potpick", mg }) + (n > 1 ? "<b>×" + n + "</b>" : "") + "</div>";
    };
    const at = (top: number, h: number): string => 'style="left:' + SIDE.left + "px;top:" + top + "px;width:" + SIDE.w + "px;height:" + h + 'px"';
    const side = ro ? '<button class="btn go" data-act="unwatch" ' + at(UNWATCH_TOP, SIZE.minTap) + ">観戦をやめる</button>"
        : (made && x && y ? '<div class="bigs">' + cardHtml(made, -1, false, { left: SIDE.cardLeft, top: SIDE.cardTop, act: "noop" }) + '</div><div class="abs pottx" ' + at(SIDE.num + (SIDE.numH - MADE_H) / 2, MADE_H) + "><span>" + cardLabel(x) + "</span> と <span>" + cardLabel(y) + "</span></div>"
            : '<div class="abs uphint" ' + at(SIDE.hint, 100) + ">カードを2枚押すと、<br>できあがりが、<br>ここに出る</div>") +
        '<button class="btn' + (made ? " go" : " dim") + '" data-act="' + (made ? "potok" : "noop") + '" ' + at(SIDE.ok, 46) + ">合成する</button>" +
        '<button class="btn" data-act="skip" ' + at(SIDE.no, SIZE.minTap) + ">合成しない</button>";
    return '<div class="lootdim"></div><div class="abs hd upttl" style="left:' + box.left + "px;top:60px;width:" + box.w + 'px">' + (ro ? s.who + " が選んでいる" : "釜に入れる2枚を選ぼう（戦いのあとも残る）") + "</div>" +
        '<div class="upbag" data-scroll="pot' + (s.who ?? "") + '" style="left:' + box.left + "px;width:" + box.w + 'px">' + groupCards(s.deck).map(cell).join("") + "</div>" + side +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? s.who + " が選んでいる所を観戦中（見るだけ）" : s.msg || START) + "</div>";
}
