// キャラ選択の画面。仮：モックがまだ無いので、いまの色と部品だけで並べた。
// ひとり用（はじめる前）と、部屋（仲間がそろうのを待つ間）の、両方で使う。
import { CHARACTERS, charDef, isPlayable, LobbyPlayer, PLAYABLE, roleName } from "../core";
import { standHtml } from "./hero";
import { SIZE } from "./skin";
import { esc } from "./text";
import { uiIcon } from "./uiart";

/** 札の幅・すき間・上の位置・高さ（変更前 top 66・h 262。下に、まだ使えないキャラの札を入れた） */
const CARD = { w: 142, gap: 10, top: 54, h: 178 } as const;
/** まだ使えないキャラの札。使えるキャラの下に、同じ役割の3人をたてに並べる。高さは、押せる大きさの下限（ui-rules） */
const LOCKED = { top: 238, h: SIZE.minTap, step: SIZE.minTap + 6 } as const;

/** sel＝いま選びかけているキャラ、others＝部屋にいるほかの人（選んでいるキャラの札に名前を出し、押せなくする。同じキャラは、早い者勝ち）、room＝部屋から開いたか */
export function charSelectHtml(sel: string, others: readonly LobbyPlayer[], room: boolean): string
{
    const cur = charDef(sel), lost = others.some(p => p.char === sel), locked = !isPlayable(sel), no = lost || locked, x0 = (SIZE.stageW - PLAYABLE.length * CARD.w - (PLAYABLE.length - 1) * CARD.gap) / 2;
    const cards = PLAYABLE.map((c, i) =>
    {
        const who = others.filter(p => p.char === c.id).map(p => esc(p.name)).join("・");
        return '<button class="btn chr' + (c.id === sel ? " on" : "") + (who ? " taken" : "") + '"' + (who ? " disabled" : "") + ' data-act="char" data-id="' + c.id + '" aria-pressed="' + (c.id === sel) + '" style="left:' + (x0 + i * (CARD.w + CARD.gap)) + "px;top:" + CARD.top + "px;width:" + CARD.w + "px;height:" + CARD.h + 'px">' +
            standHtml(c.id) + "<b>" + esc(c.name) + "</b><small>" + esc(roleName(c.role)) + "</small>" + (who ? "<em>" + who + "</em>" : "") + "</button>" +
            // 押すと、どんなキャラかが下に出る。使えるようになる条件は、数える仕組みがまだ無いので書かない（書くと、満たしても使えず、だますことになる）
            CHARACTERS.filter(d => d.role === c.role && !isPlayable(d.id)).map((d, k) =>
                '<button class="btn chrlock' + (d.id === sel ? " on" : "") + '" data-act="char" data-id="' + d.id + '" aria-pressed="' + (d.id === sel) + '" title="まだ使えない" style="left:' + (x0 + i * (CARD.w + CARD.gap)) + "px;top:" + (LOCKED.top + k * LOCKED.step) + "px;width:" + CARD.w + "px;height:" + LOCKED.h + 'px">' +
                uiIcon("lock", 18) + esc(d.name) + "</button>").join("");
    }).join("");
    return '<div class="abs hd chrtitle">キャラを選ぼう</div>' + cards +
        '<div class="abs chrtext">' + esc(cur?.trait ?? "") + "</div>" +
        '<button class="btn" data-act="charback" style="left:205px;top:402px;width:120px;height:42px">もどる</button>' +
        '<button class="btn go' + (no ? " dim" : "") + '"' + (no ? " disabled" : "") + ' data-act="charok" style="left:335px;top:402px;width:260px;height:42px">' + (lost ? "先に選ばれた。ほかを選ぼう" : locked ? esc(cur?.name ?? "") + "は、まだ使えない" : esc(cur?.name ?? "") + (room ? "にする" : "で始める")) + "</button>";
}
