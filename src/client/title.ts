// タイトルと、そこから開く画面（あそびかた・クレジット・消える前の確認）。
// 載せる物は 2026-12-24 にユーザーが決めた（docs/shared-decisions.md）。見た目はタイトルだけが決まっていて、ほかの3つは仮。
// 画面の部品（HTML の文字）を返すだけにして、保存や部屋の操作は app.ts に置く。見た目が決まったら、このファイルだけを直せばよい。
import { Card, cardsStarter, mergeCard, Run } from "../core";
import enemies from "../../data/enemies.json";
import floors from "../../data/floors.json";
import { foeHtml, foeTop } from "./foe";
import { attackMark, markSvg } from "./intent";
import { logoSvg } from "./logo";
import { INTENT, SIZE, SKIN } from "./skin";
import { stoneBtn } from "./stone";

/** 消える前に聞く内容。new＝ひとりの続きが消える、create＝みんなの続きが消える */
export type Ask = "new" | "create";
export interface MpSaved { names: string[]; run: Run }

const btn = (act: string, label: string, go = false): string => '<button class="btn flow' + (go ? " go" : "") + '" data-act="' + act + '">' + label + "</button>";
/** タイトルから開く画面。後ろにタイトルの門が、うっすら見える */
const page = (body: string): string => '<div class="over page">' + body + "</div>";

/** つづきの中身。どの続きかを、押す前に思い出せるようにする */
const soloNote = (run: Run): string => run.floorIndex + 1 + "階・体力" + (run.members[0]?.hp ?? 0) + "・カード" + (run.members[0]?.deck.length ?? 0) + "枚";
const mpNote = (m: MpSaved): string => m.names.length + "人・" + (m.run.floorIndex + 1) + "階";

/**
 * タイトル。「迷宮の口」（2026-12-24 ユーザーが5案から選んだ。見本は Tools/style-samples/title-look/ の1番）。
 * 背景の門は backdrop.ts の "title"。続きが両方あるときの並びは見本に無いので、いちばん上の段を2つに分けた（仮）。
 */
export function titleHtml(solo: Run | null, mp: MpSaved | null): string
{
    const saved = (solo ? stoneBtn(0, "resume", "つづきから", true, "ひとり・" + soloNote(solo)) : "") + (mp ? stoneBtn(1, "mpresume", "みんなでつづきから", true, mpNote(mp)) : ""), first = !saved;      // 続きが無ければ、遊ぶボタンのほうを金色にする
    return '<div class="title">' + logoSvg(SIZE.logoW) + '<div class="col">' + (saved ? '<div class="row">' + saved + "</div>" : "") + stoneBtn(2, "new", "ひとりで遊ぶ", first) + stoneBtn(3, "menu", "みんなで遊ぶ", first) + "</div>" +
        '<div class="links"><button data-act="guide">あそびかた</button><button data-act="credits">クレジット</button></div>' +
        '<div class="ver">版 ' + APP_VERSION + "</div></div>";
}

/** 前の続きが消えるときだけ出す確認。消えるほうを金色にしない（勢いで押さないように） */
export function askHtml(ask: Ask, solo: Run | null, mp: MpSaved | null): string
{
    const what = ask === "new" ? "ひとりの続き（" + (solo ? soloNote(solo) : "") + "）" : "みんなの続き（" + (mp ? mpNote(mp) : "") + "）";
    return page('<div class="t">前の続きが消えます</div><div>' + what + "は、新しく始めると、もう遊べなくなります。</div>" +
        '<div class="menu">' + btn("askno", "やめる", true) + btn(ask === "new" ? "newyes" : "createyes", ask === "new" ? "消して、はじめから" : "消して、部屋を作る") + "</div>");
}

/** あそびかたの敵の攻撃は、守りよりこれだけ大きくする（全部は防げず、残りを受けることを見せるため） */
const GUIDE_LEFT = 4;
/** あそびかたの1つめの絵：1階の敵と、頭の上の印。戦闘と同じ部品で描くので、戦闘の見た目が変わると、ここも変わる */
function guideFoe(hit: number): string
{
    const first = enemies.floors[0] ?? [], name = (first.find(e => e.name === "小鬼") ?? first[0])?.name ?? "",      // 小鬼は縦長で、印と一緒に枠に収まる（ネズミは、しっぽが枠に触れる）
        spot = { x: 101, foot: 138, left: 8, right: 194, maxH: 84 }, head = foeTop(name, spot), s = INTENT.one;
    return "<div>" + foeHtml({ slot: 0, name, hp: 1, acts: false, skill: null }, spot) +
        '<div class="intent" style="left:' + head.x.toFixed(1) + "px;top:" + Math.max(0, head.y - s.icon - INTENT.gap).toFixed(1) + 'px"><div>' + markSvg(attackMark(hit), s.icon) + '<b style="font-size:' + s.num + 'px">' + hit + "</b></div></div></div>";
}
/** あそびかた（1枚）。守りと合成を知らないと勝てないので、その2つにしぼる（docs/tutorial.md）。数字は、ゲームの最初のカードと同じ計算で出す */
export function guideHtml(card: (c: Card, left: number, top: number) => string): string
{
    const { atk, def } = cardsStarter(), mixed = mergeCard(atk, atk), hit = def.g + GUIDE_LEFT;
    const step = (n: number, title: string, art: string, text: string): string => '<div class="step"><h3>' + n + "　" + title + '</h3><div class="fig">' + art + "</div><p>" + text + "</p></div>";
    const sign = (t: string, left: number, top: number): string => '<div class="abs hd" style="left:' + left + "px;top:" + top + 'px;width:30px;text-align:center;font-size:20px;color:' + SKIN.gold + '">' + t + "</div>";
    return page('<div class="t">あそびかた</div><div class="steps">' +
        step(1, "敵の行動を見る", guideFoe(hit), "敵の頭の上に、次の攻撃のダメージが出ている。まず、ここを見よう。") +
        step(2, "守って減らす", card(def, 12, 4) + sign("→", 118, 56) + '<div class="take" style="left:150px;width:96px;top:42px">受けるのは<br><b>' + (hit - def.g) + "</b></div>", "守りの分だけ、ダメージが減る<span style='white-space:nowrap'>（" + hit + "－" + def.g + "）</span>。守りは、次の自分の番で消える。") +
        step(3, "合成して強くする", card(atk, 8, 4) + card(atk, 36, 4) + sign("→", 141, 56) + card(mixed, 172, 4), "同じカード2枚を1枚にできる（" + atk.a + "＋" + atk.a + "→" + mixed.a + "）。エネルギーを" + floors.player.mergeCost + "使う。戦いが終わると、元に戻る。") +
        "</div><div>カードは、押すか、上へ持ち上げて離すと出る。1回の番で使えるエネルギーは" + floors.player.energy + "。<br>地図では分かれて進み、ボスが見つかったら合流しよう。</div>" + btn("back", "もどる", true));
}

/** クレジット。表記が要る物だけ（docs/assets-licenses.md の一覧と同じにする）。音楽と効果音は、要る決まりは無いが、どうやって作ったかが分かるように載せる */
const CREDITS: readonly [string, string, string][] = [
    ["文字", "Yusei Magic（The Yusei Magic Project Authors）", "SIL Open Font License 1.1"],
    ["文字", "Zen Maru Gothic（The Zen Maru Gothic Project Authors）", "SIL Open Font License 1.1"],
    ["音楽", "AI の Magenta RealTime 2（Google DeepMind）で作成", "モデルは CC BY 4.0"],
    ["効果音", "OpenGameArt の素材（rubberduck・qubodup・StarNinjas・Kenney・artisticdude ほか）から作成", "CC0 1.0"],
    ["通信", "PeerJS・peerjs-js-binarypack", "MIT License"],
    ["通信", "webrtc-adapter", "BSD 3-Clause License"],
    ["通信", "eventemitter3・sdp", "MIT License"],
    ["通信", "@msgpack/msgpack", "ISC License"],
];
export function creditsHtml(): string
{
    return page('<div class="t">クレジット</div><div>Mazemaw は、次の文字・音楽・部品を使っています。</div><table class="credits">' + CREDITS.map(r => "<tr>" + r.map(c => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>" + btn("back", "もどる", true));
}
