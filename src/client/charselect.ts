// キャラ選択の画面。仮：モックがまだ無いので、いまの色と部品だけで並べた。
// ひとり用（はじめる前）と、部屋（仲間がそろうのを待つ間）の、両方で使う。
import { charDef, LobbyPlayer, PLAYABLE, roleName } from "../core";
import { standHtml } from "./hero";
import { SIZE } from "./skin";
import { esc } from "./text";

/** 札の幅・すき間・上の位置・高さ */
const CARD = { w: 142, gap: 10, top: 66, h: 262 } as const;

/** sel＝いま選びかけているキャラ、others＝部屋にいるほかの人（選んでいるキャラの札に名前を出し、押せなくする。同じキャラは、早い者勝ち）、room＝部屋から開いたか */
export function charSelectHtml(sel: string, others: readonly LobbyPlayer[], room: boolean): string
{
    const cur = charDef(sel), lost = others.some(p => p.char === sel), x0 = (SIZE.stageW - PLAYABLE.length * CARD.w - (PLAYABLE.length - 1) * CARD.gap) / 2;
    const cards = PLAYABLE.map((c, i) =>
    {
        const who = others.filter(p => p.char === c.id).map(p => esc(p.name)).join("・");
        return '<button class="btn chr' + (c.id === sel ? " on" : "") + (who ? " taken" : "") + '"' + (who ? " disabled" : "") + ' data-act="char" data-id="' + c.id + '" aria-pressed="' + (c.id === sel) + '" style="left:' + (x0 + i * (CARD.w + CARD.gap)) + "px;top:" + CARD.top + "px;width:" + CARD.w + "px;height:" + CARD.h + 'px">' +
            standHtml(c.id) + "<b>" + esc(c.name) + "</b><small>" + esc(roleName(c.role)) + "</small>" + (who ? "<em>" + who + "</em>" : "") + "</button>";
    }).join("");
    return '<div class="abs hd chrtitle">キャラを選ぼう</div>' + cards +
        '<div class="abs chrtext">' + esc(cur?.trait ?? "") + "</div>" +
        '<button class="btn" data-act="charback" style="left:205px;top:390px;width:120px;height:48px">もどる</button>' +
        '<button class="btn go' + (lost ? " dim" : "") + '"' + (lost ? " disabled" : "") + ' data-act="charok" style="left:335px;top:390px;width:260px;height:48px">' + (lost ? "先に選ばれた。ほかを選ぼう" : esc(cur?.name ?? "") + (room ? "にする" : "で始める")) + "</button>";
}
