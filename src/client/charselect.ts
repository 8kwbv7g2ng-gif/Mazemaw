// キャラ選択の画面。仮：モックがまだ無いので、いまの色と部品だけで作った。
// 置き方は、オーバーウォッチのキャラ選択にならった（2026-12-24 ユーザーの指示）：中央に大きなキャラ、下に役割ごとの顔。左にチーム、右に名前と説明（左右は、ユーザーの指示で入れ替えた）。絵・印・枠・文字は自前の物を使う。
// ひとり用（はじめる前）と、部屋（仲間がそろうのを待つ間）の、両方で使う。
import { activesOf, CHARACTERS, charDef, isPlayable, LobbyPlayer, MAX_FLOOR, ownCards, passiveOptions, PLAYABLE, roleName } from "../core";
import { sayHtml } from "./cardtext";
import { cardHtml } from "./cardview";
import { crestUrl, hasCrest } from "./crest";
import { faceHtml, standHtml } from "./hero";
import { face } from "./hud";
import { SIZE } from "./skin";
import { esc } from "./text";
import { uiIcon } from "./uiart";

/** 顔の札。w・h＝大きさ、gap＝札の横の間、gapY＝段の間（選ぶと4上がるので、上がっても6以上あくように広い。変更前は6）、group＝役割の間、label＝役割の名前の高さの位置、top＝1段めの高さの位置。役割ごとに 2列×2段 */
const TILE = { w: 64, h: 52, gap: 6, gapY: 10, group: 18, label: 302, top: 324, bleed: 5 } as const;
/** 左のチームの行（部屋のときだけ）。1人1行 */
const TEAM = { top: 58, step: 45, face: 34 } as const;
/** 決定ボタンの場所。押せないときに後ろへ敷く板（.chrplate）も、同じ場所に置く */
const OK_AT = "left:566px;top:244px;width:220px;height:48px";
/**
 * パッシブの一覧。3階×3つ。x＝札の左端（その左に階の名前）、w・h＝札の大きさ、gap＝札の間、crest＝左に置く紋章の大きさ。
 * 紋章の分だけ文の幅がせまくなって行が増えるので、札を広く・高くした（変更前 x 62・top 72・w 236・h 96・gap 8）
 */
const PASSIVE = { x: 52, top: 58, w: 241, h: 104, gap: 6, crest: 62 } as const;
/** 役割の印。ほかの画面で使っている絵から、意味の近い物を選んだ（仮） */
const ROLE_ICON: Record<string, string> = { attack: "fight", defense: "shield", support: "horn", heal: "heart", luck: "coin" };

const GROUP_W = TILE.w * 2 + TILE.gap;
const LEFT = (SIZE.stageW - PLAYABLE.length * GROUP_W - (PLAYABLE.length - 1) * TILE.group) / 2;

/** 顔の札1枚。まだ使えないキャラは、絵が無いので錠前を出す。who＝そのキャラを先に選んだ、ほかの人の名前 */
function tile(id: string, name: string, sel: string, who: string, x: number, y: number): string
{
    const open = isPlayable(id);
    return '<button class="chrt ' + (open ? "chr" : "chrlock") + (id === sel ? " on" : "") + (who ? " taken" : "") + '"' + (who ? " disabled" : "") + ' data-act="char" data-id="' + id + '" aria-pressed="' + (id === sel) + '"' + (open ? "" : ' title="まだ使えない"') +
        ' style="left:' + x + "px;top:" + y + "px;width:" + TILE.w + "px;height:" + TILE.h + 'px">' +
        (open ? faceHtml(id, TILE.w + TILE.bleed * 2) : uiIcon("lock", 20)) + "<b>" + esc(name) + "</b>" + (who ? "<em>" + who + "</em>" : "") + "</button>";      // 札が斜めなので、顔は左右へ bleed だけ広く描く
}

/** 役割1つ分（名前と、4人の札）。使えるキャラを先頭に置く */
function group(role: string, k: number, sel: string, others: readonly LobbyPlayer[]): string
{
    const x0 = LEFT + k * (GROUP_W + TILE.group), four = CHARACTERS.filter(c => c.role === role).sort((a, b) => Number(isPlayable(b.id)) - Number(isPlayable(a.id)));
    return '<div class="abs hd chrrole" style="left:' + x0 + "px;top:" + TILE.label + "px;width:" + GROUP_W + 'px">' + uiIcon(ROLE_ICON[role] ?? "", 18) + esc(roleName(role)) + "</div>" +
        four.map((c, i) => tile(c.id, c.name, sel, others.filter(p => p.char === c.id).map(p => esc(p.name)).join("・"), x0 + i % 2 * (TILE.w + TILE.gap), TILE.top + Math.floor(i / 2) * (TILE.h + TILE.gapY))).join("");
}

/** 右：名前・役割・得意なこと・人がら。data の trait は「得意なこと：人がら」の形 */
function about(sel: string): string
{
    const c = charDef(sel);
    if (!c) return "";
    const [skill, mind] = c.trait.split("：");
    // 使えるようになる条件は、数える仕組みがまだ無いので書かない（書くと、満たしても使えず、だますことになる）
    return '<div class="abs chrabout"><div class="hd role">' + uiIcon(ROLE_ICON[c.role] ?? "", 22) + esc(roleName(c.role)) + '</div><div class="hd name">' + esc(c.name) + '</div><div class="skill">' + esc(skill ?? "") + "</div><div>" + esc(mind ?? "") + "</div></div>";
}

/** 左：部屋にいる全員と、選んでいるキャラ。空いている席も出して、4人まで入れることが分かるようにする */
function team(players: readonly LobbyPlayer[], me: number): string
{
    return Array.from({ length: 4 }, (_, i) =>
    {
        const p = players.find(x => x.i === i), at = '" style="top:' + (TEAM.top + i * TEAM.step) + 'px">';
        return p ? '<div class="abs chrteam' + at + face(p.char ?? "", i, TEAM.face) + "<b>" + (i === me ? "★" : "") + esc(p.name) + "</b><small>" + esc(charDef(p.char)?.name ?? "") + "</small></div>" : '<div class="abs chrteam empty' + at + "<small>空き</small></div>";
    }).join("");
}

/** 左（ひとり用）：物語と、そのキャラのカード。部屋では、ここにチームを出す */
function profile(sel: string): string
{
    return '<div class="abs chrstory"><b class="hd">物語</b>' + esc(charDef(sel)?.story ?? "") + '</div><div class="abs hd chrcardname">冒険で手に入るカード</div>' +
        '<div class="abs cards chrcards">' + ownCards(sel).map(c => '<div class="one">' + cardHtml(c, -1, false, { left: 0, top: 0, act: "noop" }) + "</div>").join("") + "</div>";
}

/** パッシブの一覧（見るだけ）。選ぶのは、階のはじめ（app.ts の passiveHtml） */
export function charPassivesHtml(sel: string): string
{
    const rows = Array.from({ length: MAX_FLOOR }, (_, f) =>
    {
        const y = PASSIVE.top + f * (PASSIVE.h + PASSIVE.gap);
        return '<div class="abs hd chrfloor" style="top:' + y + "px;height:" + PASSIVE.h + 'px">' + (f + 1) + "階</div>" + passiveOptions(sel, f + 1).map((d, i) =>
        {
            const pic = hasCrest(d.id), use = activesOf([d.id]).length ? "<small>ボタンで使う</small>" : "";      // 紋章の無いキャラ（まだ使えない）は、同じ絵が9つ並ぶだけなので、文字だけにする
            return '<div class="abs chrpas' + (pic ? " pic" : "") + '" style="left:' + (PASSIVE.x + i * (PASSIVE.w + PASSIVE.gap)) + "px;top:" + y + "px;width:" + PASSIVE.w + "px;height:" + PASSIVE.h + 'px">' + (pic ? '<img alt="" draggable="false" src="' + crestUrl(d.id, "hot") + '" width="' + PASSIVE.crest + '" height="' + PASSIVE.crest + '">' : "") + '<div class="tx"><b class="hd">' + esc(d.name) + "</b>" + (pic ? "" : use) + "<div>" + sayHtml(d.text) + "</div>" + (pic ? use : "") + "</div></div>";
        }).join("");
    }).join("");
    return '<div class="over chrpasview"><div class="abs hd chrpastitle">' + esc(charDef(sel)?.name ?? "") + 'のパッシブ<small>階のはじめに、3つから1つ選ぶ。選んだものは、最後まで残る</small></div>' + rows +
        '<button class="btn go" data-act="chrpasclose" style="left:300px;top:394px;width:200px;height:44px">閉じる</button></div>';
}

/** sel＝いま選びかけているキャラ、players＝部屋にいる全員（ひとり用は空。ほかの人が選んだキャラは押せない。同じキャラは、早い者勝ち）、me＝自分の番号、status＝部屋の知らせ（選んでいる間に通信が切れたことなどが、分かるように） */
export function charSelectHtml(sel: string, players: readonly LobbyPlayer[], me: number, status: string): string
{
    const others = players.filter(p => p.i !== me), room = players.length > 0, lost = others.some(p => p.char === sel), locked = !isPlayable(sel), no = lost || locked, name = esc(charDef(sel)?.name ?? "");
    // 中央のキャラは、戦闘と同じ部品（hero.ts）で動かす。#hero の中の絵は、動く絵が読めるまでの代わり
    return (locked ? '<div class="abs chrnone">' + uiIcon("lock", 120, 0.5) + "</div>" : '<div class="chrstage"><div class="abs hero" id="hero" data-char="' + sel + '">' + standHtml(sel) + "</div></div>") +
        '<div class="abs hd chrtitle">キャラを選ぼう</div>' + about(sel) + (room ? team(players, me) + '<div class="abs chrstatus">' + esc(status) + "</div>" : profile(sel)) +
        PLAYABLE.map((c, k) => group(c.role, k, sel, others)).join("") +
        '<button class="btn" data-act="chrpas" style="left:566px;top:10px;width:116px;height:40px">パッシブ</button>' +
        '<button class="btn" data-act="charback" style="left:690px;top:10px;width:96px;height:40px">もどる</button>' +
        '<div class="abs chrplate" style="' + OK_AT + '"></div><button class="btn go chrok' + (no ? " dim" : "") + '"' + (no ? " disabled" : "") + ' data-act="charok" style="' + OK_AT + '">' + (lost ? "先に選ばれた" : locked ? "まだ使えない" : name + (room ? "にする" : "で始める")) + "</button>";
}
