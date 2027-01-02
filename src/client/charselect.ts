// キャラ選択の画面。仮：モックがまだ無いので、いまの色と部品だけで作った。
// 置き方は、オーバーウォッチのキャラ選択にならった（2026-12-24 ユーザーの指示）：中央に大きなキャラ、下に役割ごとの顔。左にチーム、右に名前と説明（左右は、ユーザーの指示で入れ替えた）。絵・印・枠・文字は自前の物を使う。
// ひとり用（はじめる前）と、部屋（仲間がそろうのを待つ間）の、両方で使う。
// まだ使えないキャラは、黒い影だけを見せ、名前は「？？？」にして、物語とカードも出さない（2027-01-02 ユーザーの指示）。設定の「テストプレイ」を入れている間は、全員を使える。
// 右には、解放の条件と今の数を出す（2027-01-02 ユーザーの指示）。条件の中の、まだ使えないキャラの名前も「？？？」にする。
import { activesOf, canPick, CHARACTERS, charDef, goalView, isPlayable, LobbyPlayer, MAX_FLOOR, ownCards, passiveOptions, PLAYABLE, roleName, UnlockLog } from "../core";
import { sayHtml } from "./cardtext";
import { cardHtml } from "./cardview";
import { faceHtml, heroSpan, heroStyle, standHtml } from "./hero";
import { face } from "./hud";
import { SIZE } from "./skin";
import { esc } from "./text";
import { uiIcon } from "./uiart";

/** 顔の札。lockZoom＝まだ使えないキャラの絵を引く割合（寄ったままだと、影が札いっぱいの黒になって、形が分からない）、w・h＝大きさ、gap＝札の横の間、gapY＝段の間（選ぶと4上がるので、上がっても6以上あくように広い。変更前は6）、group＝役割の間、label＝役割の名前の高さの位置、top＝1段めの高さの位置。役割ごとに 2列×2段 */
const TILE = { w: 64, h: 52, gap: 6, gapY: 10, group: 18, label: 302, top: 324, bleed: 5, lockZoom: 0.6 } as const;
/** 左のチームの行（部屋のときだけ）。1人1行 */
const TEAM = { top: 58, step: 45, face: 34 } as const;
/** 決定ボタンの場所。押せないときに後ろへ敷く板（.chrplate）も、同じ場所に置く */
const OK_AT = "left:566px;top:244px;width:220px;height:48px";
/** パッシブの一覧。3階×3つ。x＝札の左端（その左に階の名前）、w・h＝札の大きさ、gap＝札の間 */
const PASSIVE = { x: 62, top: 72, w: 236, h: 96, gap: 8 } as const;
/** 中央のキャラ。x・y＝足もとの場所、scale＝戦闘の絵を何倍にするか、foot＝その足もとの、戦闘での場所（style.css の .hero のまん中）、left・right＝大鎌などの広い絵を収める範囲（両わきの文字にかからない所） */
const STAGE = { x: 400, y: 290, scale: 1.65, foot: [221, 212], left: 250, right: 560, lock: 34 } as const;
/** まだ使えないキャラの名前と中身のかわりに出す文字 */
const HIDDEN = "？？？";
/** 役割の印。ほかの画面で使っている絵から、意味の近い物を選んだ（仮） */
const ROLE_ICON: Record<string, string> = { attack: "fight", defense: "shield", support: "horn", heal: "heart", luck: "coin" };

const GROUP_W = TILE.w * 2 + TILE.gap;
const LEFT = (SIZE.stageW - PLAYABLE.length * GROUP_W - (PLAYABLE.length - 1) * TILE.group) / 2;

/** 顔の札1枚。まだ使えないキャラは、黒い影の顔に錠前を重ねる。who＝そのキャラを先に選んだ、ほかの人の名前、all＝テストプレイで全員を使える、done＝解放したキャラ */
function tile(id: string, name: string, sel: string, who: string, x: number, y: number, all: boolean, done: readonly string[]): string
{
    const open = canPick(id, all, done);
    return '<button class="chrt ' + (open ? "chr" : "chrlock") + (id === sel ? " on" : "") + (who ? " taken" : "") + '"' + (who ? " disabled" : "") + ' data-act="char" data-id="' + id + '" aria-pressed="' + (id === sel) + '"' + (open ? "" : ' title="まだ使えない"') +
        ' style="left:' + x + "px;top:" + y + "px;width:" + TILE.w + "px;height:" + TILE.h + 'px">' +
        faceHtml(id, TILE.w + TILE.bleed * 2, open ? 1 : TILE.lockZoom) + (open ? "" : uiIcon("lock", 18)) + "<b>" + (open ? esc(name) : HIDDEN) + "</b>" + (who ? "<em>" + who + "</em>" : "") + "</button>";      // 札が斜めなので、顔は左右へ bleed だけ広く描く
}

/** 役割1つ分（名前と、4人の札）。使えるキャラを先頭に置く */
function group(role: string, k: number, sel: string, others: readonly LobbyPlayer[], all: boolean, done: readonly string[]): string
{
    const x0 = LEFT + k * (GROUP_W + TILE.group), four = CHARACTERS.filter(c => c.role === role).sort((a, b) => Number(isPlayable(b.id)) - Number(isPlayable(a.id)));
    return '<div class="abs hd chrrole" style="left:' + x0 + "px;top:" + TILE.label + "px;width:" + GROUP_W + 'px">' + uiIcon(ROLE_ICON[role] ?? "", 18) + esc(roleName(role)) + "</div>" +
        four.map((c, i) => tile(c.id, c.name, sel, others.filter(p => p.char === c.id).map(p => esc(p.name)).join("・"), x0 + i % 2 * (TILE.w + TILE.gap), TILE.top + Math.floor(i / 2) * (TILE.h + TILE.gapY), all, done)).join("");
}

/** 中央：戦闘と同じ部品（hero.ts）で動くキャラ。#hero の中の絵は、動く絵が読めるまでの代わり。まだ使えないキャラは、止まった立ち絵を黒い影にして、足もとに錠前を出す（id を付けないので、動く絵は読まない） */
function center(sel: string, locked: boolean): string
{
    const { x, y, scale, foot, left, right, lock } = STAGE, span = heroSpan(sel);
    const [l, r] = (span ?? [foot[0], foot[0]]).map(v => x + (v - foot[0]) * scale) as [number, number];
    const by = r - l > right - left ? (left + right - l - r) / 2 : Math.max(0, left - l) - Math.max(0, r - right);      // はみ出す分だけ、横へ寄せる
    return '<div class="chrstage' + (locked ? " locked" : "") + '" style="transform-origin:' + foot[0] + "px " + foot[1] + "px;transform:translate(" + (x - foot[0] + by).toFixed(1) + "px," + (y - foot[1]) + "px) scale(" + scale + ')"><div class="abs hero"' + (locked ? "" : ' id="hero"') + ' data-char="' + sel + '"' + heroStyle(sel) + ">" + standHtml(sel) + "</div></div>" +
        (locked ? '<div class="abs chrkey" style="left:' + (x + by - lock / 2).toFixed(1) + "px;top:" + (y - lock + 4) + 'px">' + uiIcon("lock", lock) + "</div>" : "");
}

/** まだ使えないキャラの、解放の条件と今の数。何回・何体と数える条件は「12／50」、1回で済む条件（階に着く・ボスを倒すなど）は「まだ」 */
function goal(sel: string, log: UnlockLog): string
{
    const g = goalView(sel, log, HIDDEN);
    return g ? '<div class="chrgoal"><b class="hd">解放の条件</b><div>' + esc(g.text) + '</div><div class="now">今：<b class="hd">' + (g.n > 1 ? g.now + "／" + g.n : "まだ") + "</b></div></div>" : "";
}

/** 右：名前・役割・得意なこと・人がら。data の trait は「得意なこと：人がら」の形。まだ使えないキャラは、役割と、解放の条件を出す */
function about(sel: string, locked: boolean, log: UnlockLog): string
{
    const c = charDef(sel);
    if (!c) return "";
    const [skill, mind] = c.trait.split("：");
    return '<div class="abs chrabout"><div class="hd role">' + uiIcon(ROLE_ICON[c.role] ?? "", 22) + esc(roleName(c.role)) + '</div><div class="hd name">' + (locked ? HIDDEN : esc(c.name)) + "</div>" +
        (locked ? goal(sel, log) : '<div class="skill">' + esc(skill ?? "") + "</div><div>" + esc(mind ?? "") + "</div>") + "</div>";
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

/** 左（ひとり用）：物語と、そのキャラのカード。まだ使えないキャラは、物語は「？？？」、カードは伏せた札にする。部屋では、ここにチームを出す */
function profile(sel: string, locked: boolean): string
{
    const cards = ownCards(sel).map(c => locked ? '<div class="chrhidden">？</div>' : cardHtml(c, -1, false, { left: 0, top: 0, act: "noop" }));
    return '<div class="abs chrstory"><b class="hd">物語</b>' + (locked ? HIDDEN : esc(charDef(sel)?.story ?? "")) + '</div><div class="abs hd chrcardname">冒険で手に入るカード</div>' +
        '<div class="abs cards chrcards">' + cards.map(c => '<div class="one">' + c + "</div>").join("") + "</div>";
}

/** パッシブの一覧（見るだけ）。選ぶのは、階のはじめ（app.ts の passiveHtml） */
export function charPassivesHtml(sel: string): string
{
    const rows = Array.from({ length: MAX_FLOOR }, (_, f) =>
    {
        const y = PASSIVE.top + f * (PASSIVE.h + PASSIVE.gap);
        return '<div class="abs hd chrfloor" style="top:' + y + "px;height:" + PASSIVE.h + 'px">' + (f + 1) + "階</div>" + passiveOptions(sel, f + 1).map((d, i) =>
            '<div class="abs chrpas" style="left:' + (PASSIVE.x + i * (PASSIVE.w + PASSIVE.gap)) + "px;top:" + y + "px;width:" + PASSIVE.w + "px;height:" + PASSIVE.h + 'px"><b class="hd">' + esc(d.name) + "</b>" + (activesOf([d.id]).length ? "<small>ボタンで使う</small>" : "") + "<div>" + sayHtml(d.text) + "</div></div>").join("");
    }).join("");
    return '<div class="over chrpasview"><div class="abs hd chrpastitle">' + esc(charDef(sel)?.name ?? "") + 'のパッシブ<small>階のはじめに、3つから1つ選ぶ。選んだものは、最後まで残る</small></div>' + rows +
        '<button class="btn go" data-act="chrpasclose" style="left:300px;top:394px;width:200px;height:44px">閉じる</button></div>';
}

/** sel＝いま選びかけているキャラ、players＝部屋にいる全員（ひとり用は空。ほかの人が選んだキャラは押せない。同じキャラは、早い者勝ち）、me＝自分の番号、status＝部屋の知らせ（選んでいる間に通信が切れたことなどが、分かるように）、all＝テストプレイ（全員を使える）、log＝この端末の解放の記録 */
export function charSelectHtml(sel: string, players: readonly LobbyPlayer[], me: number, status: string, all: boolean, log: UnlockLog): string
{
    const others = players.filter(p => p.i !== me), room = players.length > 0, lost = others.some(p => p.char === sel), locked = !canPick(sel, all, log.done), no = lost || locked, name = esc(charDef(sel)?.name ?? "");
    return center(sel, locked) +
        '<div class="abs hd chrtitle">キャラを選ぼう</div>' + (all ? '<div class="abs chrtest">テストプレイ中：全員を使える</div>' : "") + about(sel, locked, log) + (room ? team(players, me) + '<div class="abs chrstatus">' + esc(status) + "</div>" : profile(sel, locked)) +
        PLAYABLE.map((c, k) => group(c.role, k, sel, others, all, log.done)).join("") +
        '<button class="btn' + (locked ? " dim" : "") + '"' + (locked ? " disabled" : "") + ' data-act="chrpas" style="left:524px;top:10px;width:116px;height:40px">パッシブ</button>' +      // パッシブの画面には名前が出るので、まだ使えないキャラでは押せない。右のすみに設定を足したので、左へ寄せた（変更前 left 566 と 690）
        '<button class="btn" data-act="charback" style="left:646px;top:10px;width:96px;height:40px">もどる</button>' +
        '<button class="btn gear" data-act="set" aria-label="設定" title="設定（Esc）" style="left:750px;top:10px;width:40px;height:40px">' + uiIcon("gear", 28) + "</button>" +
        '<div class="abs chrplate" style="' + OK_AT + '"></div><button class="btn go chrok' + (no ? " dim" : "") + '"' + (no ? " disabled" : "") + ' data-act="charok" style="' + OK_AT + '">' + (lost ? "先に選ばれた" : locked ? "まだ使えない" : name + (room ? "にする" : "で始める")) + "</button>";
}
