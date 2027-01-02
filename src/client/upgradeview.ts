// 強くするカードを選ぶ画面（休憩と、イベントでもらった強化）。並びと大きさは仮（モックは無い）。左でカードを押すと、右に、強くした後の姿と数字が出る。
import { canUpgrade, upgradeText, upgraded, type Card } from "../core";
import { groupCards, same } from "./cardlist";
import { cardHtml } from "./cardview";
import { SIZE, UNWATCH_TOP } from "./skin";

/** rest＝休憩から開いた（やめると、休憩に戻る）。who＝観戦している相手の名前（esc 済み。自分なら null）。party＝左に仲間の行がある。pick＝選んでいるカード（デッキの何番目か）。more＝このあとに続く強化の数 */
export interface UpgradeScene { deck: readonly Card[]; pick: number | null; rest: boolean; who: string | null; party: boolean; more: number }

/** 一覧の左のはしと幅（スクロールの棒が出ても、列が減らない幅にする）。仲間がいるときは、左の仲間の行をよける */
export const LIST = { solo: { left: 14, w: 580 }, party: { left: 154, w: 462 } } as const;
/** 右の欄：左のはしと幅、大きなカードの場所、数字（2行でも入る高さ numH）・ボタン・案内の高さの位置（変更前は cardTop 80・num 290。2行の数字が、ボタンにくっついていた） */
export const SIDE = { left: 622, w: 166, cardLeft: 631, cardTop: 74, num: 283, numH: 34, ok: 318, no: 370, hint: 150 } as const;

export function upgradeHtml(s: UpgradeScene): string
{
    const ro = s.who !== null, box = s.party ? LIST.party : LIST.solo;
    const cell = ({ c, n }: { c: Card; n: number }): string =>
    {
        const i = s.deck.findIndex(d => same(d, c));      // 同じカードは、どれを強くしても同じなので、1枚にまとめて、はじめの1枚を指す
        return '<div class="one">' + cardHtml(c, i, !ro && s.pick === i, { left: 0, top: 0, act: ro ? "noop" : "uppick" }) + (n > 1 ? "<b>×" + n + "</b>" : "") + "</div>";
    };
    const list = groupCards(s.deck.filter(c => canUpgrade(c))), was = s.pick === null ? undefined : s.deck[s.pick], now = was && canUpgrade(was) ? upgraded(was) : null;
    const at = (top: number, h: number): string => 'style="left:' + SIDE.left + "px;top:" + top + "px;width:" + SIDE.w + "px;height:" + h + 'px"';
    // 攻撃と守りの両方のように、2つの数字が増えるカードは、1行に入らないので、2行に分ける
    const num = (b: Card, a: Card): string => { const t = upgradeText(b, a); return '<div class="abs upnum' + (t.includes("、") ? " two" : "") + '" ' + at(SIDE.num, SIDE.numH) + ">" + t.replace("、", "<br>") + "</div>"; };
    const side = ro ? '<button class="btn go" data-act="unwatch" ' + at(UNWATCH_TOP, SIZE.minTap) + ">観戦をやめる</button>"
        : (was && now ? '<div class="bigs">' + cardHtml(now, -1, false, { left: SIDE.cardLeft, top: SIDE.cardTop, act: "noop" }) + "</div>" + num(was, now)
            : '<div class="abs uphint" ' + at(SIDE.hint, 100) + ">カードを押すと、<br>強くした後の姿が、<br>ここに出る</div>") +
        '<button class="btn' + (now ? " go" : " dim") + '" data-act="' + (now ? "upok" : "noop") + '" data-i="' + (s.pick ?? -1) + '" ' + at(SIDE.ok, 46) + ">これを強くする</button>" +
        '<button class="btn" data-act="' + (s.rest ? "upclose" : "skip") + '" ' + at(SIDE.no, SIZE.minTap) + ">" + (s.rest ? "休憩にもどる" : "強くしない") + "</button>";
    return '<div class="lootdim"></div><div class="abs hd upttl" style="left:' + box.left + "px;top:60px;width:" + box.w + 'px">' + (ro ? s.who + " が選んでいる" : "強くするカードを選ぼう" + (s.more ? "（あと " + (s.more + 1) + "枚）" : "")) + "</div>" +
        '<div class="upbag" data-scroll="up' + (s.who ?? "") + '" style="left:' + box.left + "px;width:" + box.w + 'px">' + list.map(cell).join("") + "</div>" + side +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? s.who + " が選んでいる所を観戦中（見るだけ）" : "選んだカードが、少し強くなる。1枚につき1回だけ。合成したカードと、もう強くしたカードは、ここに出ない。") + "</div>";
}
