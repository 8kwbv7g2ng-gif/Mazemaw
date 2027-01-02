// 画面（ブラウザ）側：地図・戦闘・イベントの画面と、操作。ルールは src/core にあり、ここは表示と入力だけにする。
// ひとり用と、仲間との通信（部屋を作った人＝ホストがルールを動かし、状態を全員に配る）の、両方をここで扱う。
import {
    bossSpec, isCaged, merchantDef, MERCHANTS, MerchantDef, Tile, fxName, Battle, actsOf, foeCount, foeDef, foeHp, foeSt, hiddenNow, pickFoe, traitView, victimsOf, wallOf, MEMO_MARKS, eventDef, choiceBlock, choicesFor, boostFor, luckFor, stepsText, nextFxText, EventChoice, EventDef, EventResult, relicDef, isBattleUse, itemTargets, farMoves, gearDef, effectText, ownerPlus, wornPlus, tierOf, TIER_NAMES, sellPrice, ITEM_MAX, GearDef, pressureNote, currencyName, Action, Note, Card, chestLoot, watchable, MAX_FLOOR, PendingEvent, Run, Scene, applyAction, battleOf, moves, newRun, parseSave, sceneOf, serialize, visible, alive, isDoneFor, GearKind, Good, Member, FAV_DISCOUNT, buyBlock, costOf,
    ActiveFx, CHARACTERS, LobbyPlayer, activesOf, assistOf, atkBonus, cardCost, charDef, defaultChar, canPick, observe, parseLog, ownCards, PLAYABLE, grdBonus, maxHpIn, maxHpOf, nextAtkOf, nextLuckOf, passiveDef, passiveOptions, pendingFloor, picking, previewHits, restAmount, restPay, summonAtk,
    backCards, cardLabel, cardNow, effDef, healUp, luckOf, canEnterShop, cardRefusal, cardStop, isStuck, junkCard, MERGE_NO, POT_ID, canMerge, canUpgrade, keepsMerged, mergeCard, partnersOf,
    type Act, type Ail, type SkillKind,
} from "../core";
import { skipFirstFloor } from "../core/shortcut";
import floors from "../../data/floors.json";
import { BEAST, FIELD, HAND, HUD, INTENT, NEWS, REEL, SIDE, SKIN, SIZE, TAGS, UNWATCH_TOP } from "./skin";
import type { Mark } from "./foe";
import { preloadBackdrop, setStage, wakeBackdrop } from "./backdrop";
import { fallHero, hasHero, heroLong, heroStyle, heroTake, mountHero, playHero, preloadHero, preloadHeroes, preloadStand, tryShake } from "./hero";
import { doingOf, energyOrb, hpBar, hpOf, hudHtml, matesBottom, maxOf, pilesHtml, rowsOf } from "./hud";
import { ailsHtml } from "./ailmarks";
import { ailsOf, ailsText } from "./ails";
import { type Drawn, bandFor, cameAt, drawnOf, foeTurnUnseen, hpsMeanwhile, seenPlay, wonBack } from "./battlediff";
import { type Own, type Reply, type Was, callsBeast, ownBeasts, ownMove, replyOf, wasOf } from "./special";
import { mountBattleFx } from "./battlefx";
import { beastsCouldWin, beastsStrike, mountBeasts, preloadBeasts } from "./beast";
import { mountEventArt, preloadEventArt } from "./eventart";
import { preloadCardArt } from "./cardart";
import { fromText, sayHtml } from "./cardtext";
import { CardPos, cardGrid, cardHtml } from "./cardview";
import { keepHtml } from "./keepview";
import { charPassivesHtml, charSelectHtml } from "./charselect";
import { canLeave, foeHit, foeHtml, foeId, foesAttack, foeMark, foesFall, type FoeSpot, foesHurt, foesLeave, mountFoes, preloadFoes } from "./foe";
import { bossDrawn, cellOf, type FoeCell } from "./foefield";
import { traitHtml, WALL_NOTE } from "./traitview";
import { mountNews, tellBoom, tellFled } from "./newsfx";
import { newsLine } from "./newsplan";
import { lookOf, shownFoes } from "./foelook";
import { cageHtml, toolsHtml } from "./traitart";
import { cancelHand, initHand, mountHand, type HandHost } from "./handdrag";
import { fan } from "./handfan";
import { mountHandFx, sweepHand } from "./handfx";
import { type ActView, intentHtml, intentLabel, tipsHtml, type IntentView } from "./intent";
import { gearArt, preloadGear } from "./gearart";
import { itemArt, preloadItems } from "./itemart";
import { LootArt, RELIC_Y, lootArt, mountLoot } from "./loot";
import { mapShape, ringKind } from "./mapshape";
import { MapScene, mountMap, pawn, roomRing } from "./mapview";
import { mountNotes, notesHtml } from "./sidenotes";
import { arrowMark, markSvg, pawnMark, scrap } from "./marks";
import { Room, createRoom, joinRoom } from "./net";
import { chestHtml } from "./chestview";
import { passivePickHtml, preloadCrests } from "./passiveview";
import { upgradeHtml } from "./upgradeview";
import { potHtml } from "./potview";
import { potPick } from "./cardlist";
import { preloadShops } from "./shopart";
import { mountShopFx } from "./shopfx";
import { preloadReel, startReel, stopReel } from "./reel";
import { hasReel, missText, reelOf } from "./fightshow";
import { ShopPick, ShopScene, prepareArt, shopHtml } from "./shopview";
import { takeShelf } from "./trades";
import { tagFit, type Tag } from "./tagfit";
import { AFTER_BOSS, FOE_TURN, hideBand, showBand } from "./turnband";
import { showUnlockBand } from "./unlockband";
import { mountStones } from "./stone";
import { Ask, askHtml, creditsHtml, guideHtml, titleHtml } from "./title";
import { musicChanged, playMusic, startMusic } from "./bgm";
import { trackOf } from "./music";
import { END, PLAY, prefs, TURN } from "./settings";
import { closeSettings, escSettings, loadPrefs, openSettings, settingsOpen, settingsPlaying } from "./settingsview";
import { sfxChanged, startSfx } from "./sfx";
import { esc } from "./text";
import restArt from "./art/rest.webp";      // たき火（tools/make-event-art.mjs で描いた）

/** ご褒美の画面で、どこまで拾ったか。自分の画面だけのもの（ルールへ送るのは、最後の「カードを選ぶ・もらわない」だけ） */
interface Loot
{
    coin: boolean;
    relic: boolean;
    open: boolean;                // カード3枚を大きく開いているか
    pick: number | null;          // 選んだカード（null＝まだ、-1＝もらわない）
    fx: "coin" | "relic" | null;  // 次の描画で、拾った動きを出す物
}
const freshLoot = (): Loot => ({ coin: false, relic: false, open: false, pick: null, fx: null });

type View = "title" | "guide" | "credits" | "menu" | "lobby" | "chars" | "play";
interface App
{
    keep: number | null;          // ボスに勝ったあと、デッキに残すカードの選びかけ
    run: Run | null;
    view: View;
    ask: Ask | null;              // 前の続きが消えるときの確認（出ていなければ null）
    me: number;                   // 自分の番号（ひとり用・ホストは0）
    names: string[];              // 全員の名前（ひとり用は空）
    room: Room | null;            // 仲間と遊ぶときの部屋
    lobbyNames: LobbyPlayer[];
    char: string;                 // キャラ選択の画面で、いま選びかけているキャラ（ひとり用は、次に選ぶときも覚えている）
    chrPas: boolean;              // キャラ選択の画面で、パッシブの一覧を開いているか
    status: string;               // 部屋の画面のひとこと
    paused: string | null;        // 通信が切れて止まったときの理由
    flashBoss: boolean;           // ボスが見つかった瞬間の演出を、次の描画で出す
    bossAnnounced: number;        // 演出を出した階（-1 = まだ）
    watch: number | null;         // 観戦している相手（待っている間だけ）
    noAuto: boolean;              // 自動で開いた観戦を、自分で閉じた（次の番まで、また開かない）
    ready: number | null;         // 「2回押す」で、1回めに選んだカード（手札の番号）
    pile: number | null;          // 戦いで、中を見ている札の束（0 山札／1 捨て札）
    askEnd: boolean;              // 「まだ出せるカードがある。終える？」と聞いているところ
    myName: string;
    code: string;                 // 部屋のコードの入力欄
    msg: string;
    log: string[];
    mergeMode: boolean;
    target: number;               // 戦闘で狙う敵（敵が複数のとき）
    struck: number;               // 今の攻撃を当てた敵。倒すと target は別の敵に移るので、動きのために別に覚える
    sel: number[];
    bmsg: string;
    shop: { key: string; pick: ShopPick | null; msg: string } | null;   // 商人の店で選んでいるものと、直前の売り買いの結果。key は、どの店か（別の店に入ったら、選び直しにする）
    look: { kind: "weapon" | "armor"; id: string; sid: string | null } | null;   // くわしく見ている武器・防具（sid は店の品物のとき。null は装備中の物）
    inv: boolean;                 // 持ち物の画面を開いているか
    invFor: number;               // 持ち物の画面で見ている人（自分か、仲間）
    pickWith: number | undefined; // 道連れの靴：いっしょに行く仲間
    memo: string | null;          // 地図のメモを書くモード（null＝書かない／safe・danger・fight・clear）
    pickTile: number | null;      // 風の靴の行き先を選んでいる（アイテムの番号）
    useSel: number | null;        // 仲間を指名するアイテムを選んでいる（アイテムの番号）
    invTab: number;               // 持ち物の画面の段（0 持ち物／1 パッシブ／2 デッキ）
    pas: string | null;           // パッシブを選ぶ画面で、いま選びかけているもの（「これにする」を押すと決まる）
    pasAt: number;                // それを選びかけにした時刻（紋章が焼ける動きの、始まり）
    loot: Loot;
    /** 強くするカードを選ぶ画面。open＝休憩から開いている、pick＝選んでいるカード（デッキの何番目か） */
    up: { open: boolean; pick: number | null };
    /** 錬金の釜で選んでいる2枚（デッキの何番目か）と、その案内 */
    pot: { pick: number[]; msg: string };
    result: EventResult | null;   // ？イベントで選んだあとの結果（読み終わって押すまで出す。本人の画面だけで、ほかの人は待たせない）
    fx: string;
    tip: number | null;           // 説明を開いている敵（指でさわったとき）
    fxSub: string;                // 数字の下に小さく出す文字（大技で付いた効果）
    fxSide: "me" | "enemy";
    fxAct: Act | null;            // 何が起きたか（キャラの動きを選ぶ）
    fxFoes: number[];             // こちらの攻撃が当たった敵の番号
    boom: number | undefined;     // 最後の敵が、倒れるときにはじけて、減った体力（守りきったら 0。はじけていなければ undefined）
    fled: number[];               // 飛んで逃げて、戦いを終わらせた敵の番号（見せ終わったら空）
}

/** 確認用の近道：ページのアドレスに ?floor=2 を付けると、2階から始まる（近道を作ることは 2026-12-27 ユーザー決定。アドレスの形・配る物・出す言葉は仮）。遊んで直す間だけ。完成したら、SHORTCUT を使う所と src/core/shortcut.ts を消す */
const SHORTCUT = new URLSearchParams(location.search).get("floor") === "2";
const UNCOUNTED = 0;      // 近道で始めた挑戦の番号（Run.id）。キャラの解放は数えない（テストプレイと同じで、確かめる分は入れない。仮）。番号は仲間にも配るので、いっしょに遊んだ人の分も数えない
const SAVE_KEY = "mazemaw-save" + (SHORTCUT ? "-floor2" : "");      // 近道で遊んでも、いつもの続きが消えないように、保存を分ける
const SAVE_MP = "mazemaw-save-mp" + (SHORTCUT ? "-floor2" : "");
const NAME_KEY = "mazemaw-name";
let ME = 0;
const app: App = { keep: null, up: { open: false, pick: null }, pot: { pick: [], msg: "" }, run: null, view: "title", ask: null, me: 0, names: [], room: null, lobbyNames: [], char: defaultChar(0), chrPas: false, status: "", paused: null, flashBoss: false, bossAnnounced: -1, watch: null, noAuto: false, ready: null, pile: null, askEnd: false, myName: "", code: "", msg: "", log: [], mergeMode: false, target: 0, struck: 0, sel: [], bmsg: "", loot: freshLoot(), result: null, tip: null, fx: "", fxSub: "", fxSide: "enemy", fxAct: null, fxFoes: [], boom: undefined, fled: [], shop: null, look: null, inv: false, memo: null, invFor: 0, invTab: 0, pickTile: null, pickWith: undefined, useSel: null, pas: null, pasAt: 0 };
let stageEl: HTMLElement, rotEl: HTMLElement;

const TILE_BG: Record<string, string> = { fight: SKIN.tileFight, chest: SKIN.tileChest, rest: SKIN.tileRest, trap: SKIN.tileTrap, mystery: SKIN.tileMystery, shop: SKIN.tileShop };
const TILE_MARK: Record<string, string> = { fight: "敵", chest: "箱", rest: "憩", trap: "罠", mystery: "謎", shop: "商", boss: "主", empty: "", start: "" };

// ---------- 保存 ----------
function readSave(): Run | null
{
    try { const t = localStorage.getItem(SAVE_KEY); if (!t) return null; const r = parseSave(t); return r.ok && r.run.status === "playing" ? r.run : null; } catch { return null; }
}
/** この端末で解放したキャラの記録。中身の読み方と、足し合わせ方は core の unlock.ts */
const UNLOCK_KEY = "mazemaw-unlock";
let unlocks = parseLog(((): string | null => { try { return localStorage.getItem(UNLOCK_KEY); } catch { return null; } })());
/** 画面を作り直すたび（＝状態が変わるたび）に、自分の数えを記録に足す。テストプレイ中の分は数えない。解放したら知らせる */
function trackUnlocks(): void
{
    const run = app.run, m = run?.members[ME];
    if (!run || !m || run.id === UNCOUNTED) return;
    const r = observe(unlocks, run.id ?? run.seed, m.char, m.tally ?? {}, !prefs.test);
    if (r.log === unlocks) return;
    unlocks = r.log;
    try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(unlocks)); } catch { /* 保存できなくても遊べる */ }
    if (r.newly.length > 0) showUnlockBand(stageEl, r.newly.map(id => charDef(id)?.name ?? ""));
}
/** 挑戦の番号（解放の数えの見分け）。無ければ付ける。乱数の種は仲間に配らないので、別の番号を持つ */
function tag(run: Run): Run
{
    run.id ??= crypto.getRandomValues(new Uint32Array(1))[0] as number;
    return run;
}
/** 地図の画面に戻ったときだけ保存する（イベントや戦いの途中は保存しない。続きは、そのマスの手前から） */
function save(): void { if (app.run) try { localStorage.setItem(SAVE_KEY, serialize(app.run)); } catch { /* 保存できなくても遊べる */ } }
/** ひとり用の保存だけを消す。みんなの保存（SAVE_MP）は消さない（変更前は消していて、ひとりで遊ぶと「みんなでつづきから」が無くなっていた）。みんなの保存は、次に部屋で始めたときに上書きされる */
function clearSave(): void { try { localStorage.removeItem(SAVE_KEY); } catch { /* 何もしない */ } }

/** みんなで遊ぶときの保存（ホストだけが持つ。全員の名前つき）。通信が切れて止まったあと、ここから再開する */
interface MpSave { names: string[]; run: string }
function saveMp(): void { if (app.run && app.room?.isHost) try { localStorage.setItem(SAVE_MP, JSON.stringify({ names: app.names, run: serialize(app.run) } satisfies MpSave)); } catch { /* 何もしない */ } }
function readMp(): { names: string[]; run: Run } | null
{
    try
    {
        const t = localStorage.getItem(SAVE_MP); if (!t) return null;
        const m = JSON.parse(t) as MpSave; const r = parseSave(m.run);
        return r.ok && r.run.status === "playing" && Array.isArray(m.names) ? { names: m.names.map(String), run: r.run } : null;
    } catch { return null; }
}

// ---------- 流れ ----------
/** ひとり用：キャラを選ぶ画面を開く。前の続きは、ここではまだ消さない（「もどる」で戻れるように。消すのは、始めたとき） */
function chooseSolo(): void { app.run = null; app.chrPas = false; if (!canPick(app.char, prefs.test, unlocks.done)) app.char = defaultChar(0); app.view = "chars"; render(); }
let asked: string | null = null;      // ホストに「これにする」と送って、返事を待っているキャラ
/** 同時に押して、先に取られたときは、理由を出す（黙って元のキャラのままにしない） */
function answered(): void
{
    if (asked === null) return;
    if (app.lobbyNames.some(p => p.i !== ME && p.char === asked)) app.status = (charDef(asked)?.name ?? "") + "は、ほかの人が先に選んだ";
    else if (lobbyChar() !== asked) return;
    asked = null;
}
/** 部屋で、自分が選んでいるキャラ。前の挑戦の続きでは、選べないので無い */
const lobbyChar = (): string | undefined => app.lobbyNames.find(p => p.i === ME)?.char;

/** 新しい挑戦を作る（ひとり用と、部屋のホスト） */
function freshRun(players: number, chars: readonly (string | undefined)[]): Run
{
    const run = newRun(crypto.getRandomValues(new Uint32Array(1))[0] as number, players, chars);
    if (SHORTCUT) { skipFirstFloor(run); run.id = UNCOUNTED; }
    return run;
}
/** 始めたときに、地図の横に出す言葉（近道の分は仮） */
const enterLog = (text: string): string[] => [SHORTCUT ? "確認用：2階から始めた。1階で手に入るくらいの、カードや武器・防具・コインなどを、もう持っている。新しい仲間の解放は、数えない。" : text];

function newGame(): void
{
    app.run = tag(freshRun(1, [app.char])); app.view = "play"; app.me = ME = 0;
    const evTest = new URLSearchParams(location.search).get("event") ?? "";      // 確認用：?event=c05 で、始めてすぐ、そのイベントを開く（遊んで直す間だけ。完成したら消す）
    if (eventDef(evTest)) { const at = app.run.floor.pos[ME] as [number, number]; app.run.ev[ME] = { type: "mystery", choices: [], back: at, at, eid: evTest }; app.run.floor.step[ME] = "event"; }
    app.result = null; app.names = []; app.room = null; app.paused = null;
    app.log = enterLog("迷宮に入った。1マスずつ進もう。");
    app.msg = "進みたいマスを押してください（光っているマス）";
    app.bmsg = ""; app.mergeMode = false; app.sel = [];
    save(); render();
}
function resume(run: Run): void
{
    app.run = tag(run); app.view = "play"; app.me = ME = 0; app.result = null; app.names = []; app.room = null; app.paused = null; app.log = ["続きから始めた。"]; app.msg = "進みたいマスを押してください（光っているマス）"; app.bmsg = ""; app.mergeMode = false; app.sel = [];
    render();
}

/** 操作を渡す。ひとり用とホストは、その場でルールを動かす。仲間は、ホストへ送って、状態が返るのを待つ */
function dispatch(a: Action): void
{
    const run = app.run as Run;
    app.ready = null; app.askEnd = false; app.mergeMode = false; app.sel = [];      // 手札の番号で覚えているので、何かしたら選び直してもらう（手札が変わると、別のカードを指してしまう）
    if (app.paused) return;
    const fight = battleOf(run, ME);
    played = a.t === "card" ? fight?.st[ME]?.hand[a.i]?.id ?? "" : "";      // 出すと手札から無くなるので、先に覚える
    was = fight ? wasOf(fight, ME, a, targetFoe(fight)) : null;
    if (app.room && !app.room.isHost) { pendingBefore = sceneOf(run, ME); app.room.sendAct(a); return; }
    const before = sceneOf(run, ME);
    const r = applyAction(run, ME, a);
    if (!r.ok) { app.bmsg = r.reason; if (app.shop) app.shop.msg = r.reason; app.pickTile = null; app.pickWith = undefined; if (sceneOf(run, ME) === "map") app.msg = r.reason; render(); return; }
    app.pickTile = null; app.pickWith = undefined; app.useSel = null; app.pas = null;
    afterAction(before, r.note);
    if (app.room) { saveMp(); app.room.publish(run, ME, r.note); }
}

let pendingBefore: Scene = "map";
let played = "", luck: boolean | null = null;            // いま出したカードの id／これから見せる、くじの当たりはずれ（見せる物が無ければ null）
let was: Was | null = null, own: Own | null = null;      // カードを出す前の写し／これから見せる、自分の番の動き（special.ts）
let spent = -1;                                          // 1ターンに1回だけの特技を、もう見せたラウンド（-1＝まだ）

/** 操作の結果（本人への知らせ）を、画面のひとことや記録に反映する */
function afterAction(before: Scene, n: Note): void
{
    const run = app.run as Run;
    if (n.log) app.log.push(n.log);
    const after = sceneOf(run, ME);
    const now = after === "battle" ? battleOf(run, ME) : null;
    if (now) app.bmsg = newsLine(now, n.msg, callOf) || app.bmsg;      // 敵の強みが起こしたことも、1文ずつ足す
    else if (n.msg) app.msg = n.msg;
    if (after === "event" && before === "event" && app.shop && n.msg) app.shop.msg = n.msg;      // 店の中では、売り買いの結果を、その場で知らせる
    if (n.fx && played) luck = reelOf(played, n.fx);
    played = "";
    if (n.fx) { app.fx = n.fx.text; app.fxSub = n.fx.sub ?? ""; app.fxSide = n.fx.side; app.fxAct = n.fx.act ?? null; app.fxFoes = n.fx.foes ?? [app.struck]; }
    own = ownMove(run.members[ME]?.char ?? "", was, battleOf(run, ME) ?? null, ME, n.fx, was?.round === spent);
    if (own.once && was) spent = was.round;
    was = null;
    if (luck === false) { app.fx = missText(app.fx); app.fxSide = "me"; app.fxAct = null; own = null; }      // くじがはずれた：敵を攻撃する動きはせず、守りの数字は自分の所に出す（変更前は、敵に光が当たって「守り ＋8」と出ていた）
    if (n.ev) app.result = n.ev;
    app.boom = n.boom; app.fled = n.fled ?? [];
    if (after === "battle" && before !== "battle") app.bmsg = "";
    if (after !== "battle") { app.mergeMode = false; app.sel = []; }
    app.keep = null;
    if (!app.room)
    {
        if (after === "map" || after === "keep" || after === "floorclear" || after === "passive") save();
        if (after === "end") clearSave();
    }
    render();
}

/** 仲間：ホストから状態が届いた */
function onState(raw: unknown, note?: Note): void
{
    const r = parseSave(JSON.stringify(raw));
    if (!r.ok) { app.paused = "ホストから、読めない状態が届いた（" + r.reason + "）"; render(); return; }
    const before = pendingBefore;
    const first = app.run === null;
    app.run = r.run; app.view = "play";
    if (first) { app.log = ["迷宮に入った。1マスずつ進もう。"]; app.msg = "進みたいマスを押してください（光っているマス）"; }
    if (note) afterAction(before, note); else render();
    pendingBefore = sceneOf(r.run, ME);
}

// ---------- 操作 ----------
function onCard(i: number): void
{
    const b = battleOf(app.run as Run, ME); if (!b) return;
    if (app.mergeMode)
    {
        const [main, sub] = app.sel, hand = b.st[ME]?.hand ?? [], c = hand[i];
        if (c && isStuck(c)) app.bmsg = cardRefusal(b, ME, i);                             // 鍵のかかったカードと、じゃまな札は、「合わせられるカードが無い」ではなく、使えないわけを言う
        else if (main === undefined) { if (partnersOf(hand, i).length) { app.sel = [i]; app.bmsg = "メインを選んだ。光っているカードを押すと、できあがりが見える"; } else app.bmsg = "このカードと合わせられるカードが、手札にない"; }
        else if (i === main) { app.sel = []; app.bmsg = MERGE_START; }
        else if (i === sub) { mergeNow(); return; }                                      // 2枚目をもう一度押しても、決まる
        else if (!partnersOf(hand, main).includes(i)) app.bmsg = MERGE_NO;
        else { app.sel = [main, i]; app.bmsg = "できあがりを見て、よければ「合成する」。ほかのカードを押すと、相手をえらび直せる"; }
        render(); return;
    }
    // 出せないカードは、1回めで、わけを出す（下の dispatch が断る。変更前は、出せなくても「もう一度押すと、出す」と出ていた）
    if (prefs.play === PLAY.twice && app.ready !== i && !cardRefusal(b, ME, i)) { app.ready = i; app.bmsg = "もう一度押すと、出す"; render(); return; }
    if (app.ready !== null) app.bmsg = "";
    app.struck = targetFoe(b);
    dispatch({ t: "card", i, e: app.struck });
}
/** 手札を持ち上げて出す操作（handdrag.ts）が、ゲームに聞くこと・頼むこと */
const handHost: HandHost = {
    card: i => stageEl.dataset.screen === "battle" && !stageEl.querySelector(".over,.settings,.ask") ? battleOf(app.run as Run, ME)?.st[ME]?.hand[i] : undefined,
    movable: () => !app.mergeMode,
    refusal: i =>
    {
        const b = battleOf(app.run as Run, ME);
        return b ? cardRefusal(b, ME, i) : "この番は、もう終えている";      // 理由の文は、出そうとして断られたとき（actions.ts）と同じ
    },
    target: () => { const b = battleOf(app.run as Run, ME); return b ? targetFoe(b) : 0; },
    reach: i => { const b = battleOf(app.run as Run, ME); return b ? pickFoe(b, i) : i; },
    mid: () => handMid(),
    stamp: () => { const b = battleOf(app.run as Run, ME), s = b?.st[ME]; return JSON.stringify([b?.turn, s?.played, s?.hand]); },
    play: (i, foe) =>
    {
        const b = battleOf(app.run as Run, ME);
        if (!b) return true;
        if (foe !== null) app.target = foe;      // ねらって出した敵を、そのまま「狙う敵」にする（次に短く押して出すときも、同じ敵に当たる）
        app.struck = targetFoe(b); app.bmsg = "";
        dispatch({ t: "card", i, e: app.struck });
        return !app.room || app.room.isHost;
    },
    tell: text => { const bar = stageEl.querySelector<HTMLElement>("#stage>.bar"); if (!bar) return; if (text !== null) { bar.dataset.was ??= bar.textContent ?? ""; bar.textContent = text; } else if (bar.dataset.was !== undefined) { bar.textContent = bar.dataset.was; delete bar.dataset.was; } },
};

/** ターンを終える前に、聞き返すか（設定の「終了の確認」）。出せるカードが無いのに聞くと、うるさいだけなので聞かない */
function asksBeforeEnd(): boolean
{
    const b = battleOf(app.run as Run, ME), s = b?.st[ME];
    if (!b || !s || s.done || prefs.end === END.never) return false;
    return prefs.end === END.always || s.hand.some((_, i) => !cardRefusal(b, ME, i));      // エネルギーが足りないカードと、敵の強みで出せないカード（鍵・眠気など）は、数えない
}
function onMerge(): void
{
    const b = battleOf(app.run as Run, ME); if (!b || (b.st[ME]?.energy ?? 0) < 1) return;
    const hand = b.st[ME]?.hand ?? [];
    if (!app.mergeMode && !hand.some((_, i) => partnersOf(hand, i).length)) { app.bmsg = "いまの手札に、合成できる組み合わせがない"; render(); return; }
    app.mergeMode = !app.mergeMode; app.sel = []; app.ready = null; app.bmsg = app.mergeMode ? MERGE_START : ""; render();
}
const MERGE_START = "合成する2枚を選ぼう（最初に選んだほうがメインで強くなる。◇のある組み合わせは新しいカードに）";
/** 選んだ2枚を合成する。エネルギーと2枚のカードを使うので、できあがりを見てから決めてもらう（変更前は、2枚目を押すとすぐに合成。#76） */
function mergeNow(): void
{
    const [a, b] = app.sel;
    if (a !== undefined && b !== undefined) dispatch({ t: "merge", a, b });
}

/** 合成のできあがりの見本。敵と自分の間に、手札の上のはしまでの高さで出す（場所と大きさは仮。枠・文・ボタンの場所は style.css の .mgprev。カードの場所を変えたら、そちらも直す） */
function mergePreview(b: Battle, pl: number): string
{
    const hand = b.st[pl]?.hand ?? [], [i, j] = app.sel, x = hand[i ?? -1], y = hand[j ?? -1];
    if (!app.mergeMode || !x || !y || !canMerge(x, y)) return "";
    const made = mergeCard(x, y), after = [...hand.filter((_, k) => k !== i && k !== j), made];      // after＝合成したあとの手札。数は、そこから出したときの物（変更前は、パッシブや数えて増える分が入らず、手札の数より小さく見えることがあった）
    return '<div class="mgprev' + (bossDrawn(b) ? " slim" : "") + '"><div class="hd">できあがり</div>' + cardHtml(made, -1, false, { left: 8, top: 36, act: "noop", ba: atkBonus(b, pl), bg: grdBonus(b, pl), gp: b.st[pl]?.pst?.guardPct, cost: cardCost(b, pl, made), weak: !!b.st[pl]?.ail?.weak, ...cardNow(b, pl, made, after) }) +
        '<div class="mgtx">' + (x.id !== y.id ? "<b>新しいカード<br>になる！</b>" : "") + 'この戦いの<br>間だけ。<br>' + (keepsMerged(app.run as Run, b) ? "ボスに勝つと<br>1枚だけ、<br>残せる。" : "終わると、<br>もとの2枚に<br>戻る。") + '</div><button class="btn go" data-act="mergeok">合成する</button></div>';
}

// ---------- 表示 ----------

const nameOf = (p: number): string => app.names[p] ?? (p === ME ? "自分" : "P" + (p + 1));
/** 文の中での呼び方。自分は、名前ではなく「あなた」 */
const callOf = (p: number): string => (p === ME ? "あなた" : nameOf(p));

/** 全員の表記（上の帯＝自分、左＝仲間）。fight＝いま画面に出している戦い */
const hud = (fight: Battle | null = null): string => hudHtml(beforeLoot(app.run as Run), ME, nameOf, fight);

/** 右の枠の中の、ボタンを並べる場所。枠の下の線から内側へ6あける（変更前 bottom 46 は、枠の下の線に重なって8はみ出していた） */
const SIDE_BTNS = "position:absolute;left:658px;bottom:60px;width:124px;gap:6px;z-index:5";

const memoOpen = (run: Run): boolean => app.memo !== null && run.status === "playing";

/**
 * メモの印を選ぶ所。右の枠（幅136・高さ326）に、押す場所40以上・間6以上（ui-rules）で 2列×6段 に収める（変更前は 58×28・間4・絵22・「消す」の文字13 で、スマホで押し間違えやすかった）。
 * 観戦や「運ぶ」のボタンまで並べると入りきらないので、メモの間は出さない（「やめる」を押すと戻る）。
 * 並びは仮（モックに、メモの画面は無い）。印は絵だけなので、選んだ印の名前を枠の見出しに出す（title の文字は、スマホでは見えない）。
 */
function memoPalette(): string
{
    const cell = (act: string, k: string, inner: string): string => '<button class="btn flow' + (app.memo === k ? " go" : "") + '" data-act="' + act + '" data-m="' + k + '" title="' + (MEMO_NAME[k] ?? "") + '" style="height:' + SIZE.minTap + 'px;padding:0;font-size:14px;display:flex;align-items:center;justify-content:center">' + inner + "</button>";
    return '<div style="' + SIDE_BTNS + ';display:grid;grid-template-columns:1fr 1fr">' +
        MEMO_MARKS.map(k => cell("memomark", k, markSvg(k, 26, 0, true))).join("") + cell("memomark", "clear", "消す") + cell("memomode", "", "やめる") + "</div>";
}

/** 右の列のボタン：運ぶ・降ろす、店に入る、メモ、ほかの人の画面を観戦する */
function actionButtons(run: Run): string
{
    if (memoOpen(run)) return memoPalette();
    const btns: string[] = [];
    const fs = run.floor, me = run.members[ME];
    if (me && me.hp > 0 && fs.step[ME] === "move" && !run.ev[ME] && !battleOf(run, ME))
    {
        const here = fs.pos[ME] as [number, number], carried = fs.carrying?.[ME];
        if (carried !== undefined) btns.push('<button class="btn" data-act="putdown" style="font-size:14px;padding:6px 4px">' + esc(nameOf(carried)) + " を降ろす</button>");
        else for (const q of fs.players) { const mq = run.members[q], at = fs.pos[q] as [number, number] | undefined; if (q !== ME && mq && mq.hp <= 0 && at && at[0] === here[0] && at[1] === here[1] && !Object.values(fs.carrying ?? {}).includes(q)) btns.push('<button class="btn go" data-act="carry" data-i="' + q + '" style="font-size:14px;padding:6px 4px">' + esc(nameOf(q)) + " を運ぶ</button>"); }
    }
    if (me && me.hp > 0 && !run.ev[ME] && !battleOf(run, ME) && canEnterShop(fs, ME)) btns.push('<button class="btn go" data-act="entershop" style="font-size:14px;padding:6px 4px">店に入る</button>');      // 来たことのある店は、通っただけでは開かないため（#80）
    if (run.status === "playing")
    {
        btns.push('<button class="btn" data-act="memomode" style="font-size:14px;padding:2px">メモ</button>');      // 高さは .btn の 40（変更前 28）
    }
    for (const q of watchable(run, ME)) btns.push('<button class="btn" data-act="watch" data-i="' + q + '" style="font-size:14px;padding:6px 4px">' + esc(nameOf(q)) + " を観戦</button>");
    if (!btns.length) return "";
    return '<div style="' + SIDE_BTNS + ';display:flex;flex-direction:column">' + btns.map(b => b.replace('class="btn', 'class="btn flow').replace(/class="btn flow go"/, 'class="btn flow go"')).join("") + "</div>";
}

const MEMO_NAME: Record<string, string> = { safe: "安全", danger: "危険", fight: "戦闘", chest: "宝箱", shop: "商人", rest: "休憩", boss: "ボス", trap: "罠", rally: "集合", avoid: "行かない" };
const MEMO_COLOR: Record<string, string> = { safe: SKIN.enemy, danger: SKIN.atk, fight: SKIN.mix, chest: SKIN.wood, shop: SKIN.gold, rest: SKIN.fire, boss: SKIN.boss, trap: SKIN.stoneDark, rally: SKIN.def, avoid: SKIN.atkBg };

/** そのマスに、みんなが書いたメモの印（書いた人の色の枠つき） */
function memoBadges(fs: Run["floor"], x: number, y: number, ts: number): string
{
    const cell = fs.memos?.[x + "," + y];
    if (!cell) return "";
    const w = Math.max(18, Math.floor(ts * 0.40));      // 部屋の印を隠さない大きさ（変更前 0.46、マスの上限は 44）
    return (Object.entries(cell) as [string, string][]).map(([p, m], k) => '<span style="position:absolute;top:-1px;left:' + (k * (w + 1) - 1) + 'px;pointer-events:none">' + scrap(m, w, MEMO_COLOR[m] ?? SKIN.dark, SKIN.allies[Number(p)] ?? SKIN.ink, x * 7 + y * 13 + Number(p)) + "</span>").join("");
}

/** マスのマークの大きさ（1マスの大きさに対して）。いびつな部屋の壁に当たらないように少し小さくした（変更前 room 0.58、doneFade 0.45）。済みと未知は、まだのマスより目立たせない */
const MARK = { room: 0.54, done: 0.46, fog: 0.40, doneFade: 0.5 };

/** 人の駒の足もとの場所。right・down＝部屋の半径に対する寄せ方（マークの中心を隠さず、部屋からはみ出しすぎない所）、step＝同じ部屋に重なるときのずらし（駒の幅18の半分） */
const PAWN = { right: 0.62, down: 0.86, step: 9 };

/** 「出来事」の文を出す高さ（ボタンが無いとき）。ボタン1つにつき、高さ40＋間6を引く。ボタンの裏に文がもぐらないように */
const LOG_H = 294;
const LEGEND: readonly [string, string][] = [["fog", "未知"], ["fight", "戦闘"], ["chest", "宝箱"], ["rest", "休憩"], ["trap", "罠"], ["mystery", "イベント"], ["pot", "釜"], ["shop", "商人"], ["boss", "ボス"], ["safe", "済み"]];

/** 凡例と、この階のこと。ボスの一言は1行に収める（変更前「ボスは、どこかに隠れている」。2行になり、4人のとき枠からはみ出した）。仲間の行の下に置く。仲間が2人以上だと高さが足りないので、印を2列にする（デッキのボタンは、上の帯へ移した）。ボスの一言は、紙の文字色のまま（変更前は補助の色 SKIN.sub。紙の上で読めない） */
function legendHtml(run: Run): string
{
    const mates = Object.keys(run.members).length - 1, top = mates ? matesBottom(run) : SIDE.top;
    const chip = (k: string): string => '<span class="chip" style="background:' + (k === "fog" ? SKIN.dark : k === "safe" ? SKIN.tileDone : k === "boss" ? SKIN.atkBg : TILE_BG[k === "pot" ? "mystery" : k] ?? SKIN.tile) + '">' + markSvg(k === "fog" ? "mystery" : k, 13, 0, k === "fog") + "</span>";
    const me = '<span><svg width="18" height="16" viewBox="-10 -23 20 25">' + pawnMark(SKIN.allies[ME] ?? SKIN.gold) + "</svg>自分</span>";
    return '<div class="panel key" style="left:' + HUD.mateLeft + "px;top:" + top + "px;width:" + HUD.mateW + "px;height:" + (SIDE.end - top) + 'px;padding:6px 8px;font-size:12px"><h4>凡例</h4><div class="legend' + (mates > 1 ? " two" : "") + '">' +
        LEGEND.map(([k, n]) => "<span>" + chip(k) + n + "</span>").join("") + me + '</div><h4 style="margin-top:6px">' + (run.floorIndex + 1) + " 階／" + MAX_FLOOR + ' 階建て</h4><div style="line-height:1.25">ボスは隠れている</div></div>';
}

/** いま描く地図の形。mapHtml が作り、画面に入れたあとに mountMap が絵にする */
let mapScene: MapScene | null = null;

function mapHtml(): string
{
    const run = app.run as Run, fs = run.floor;
    const near = moves(fs, ME), far = farMoves(fs, ME).map(m => m.at);      // far＝自分が踏んだマスをたどって、一度に行けるマス
    // 風の靴の行き先を選んでいるとき：届く範囲の、見えているマスを光らせる
    const pickReach = new Set<string>();
    if (app.pickTile !== null)
    {
        const d = gearDef("item", (app.run as Run).members[ME]?.items[app.pickTile] ?? null), here = fs.pos[ME] as [number, number];
        if (d?.use) for (const k of itemTargets(fs, here, d.use, d.range ?? 0)) pickReach.add(k);
    }
    // 通路のある範囲（壁だけの端は除く）を、地図の場所いっぱいに収める
    let x0 = fs.map.w, x1 = -1, y0 = fs.map.h, y1 = -1;
    for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if (fs.map.tiles[y]?.[x]?.type !== "wall") { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const AREA = { x: 164, y: 77, w: 472, h: 314 };      // 地図の縁取りの内側（変更前 156,70 から 488×328）
    const ts = Math.min(SIZE.tile, Math.floor(AREA.w / bw), Math.floor(AREA.h / bh));
    const gx = AREA.x + Math.floor((AREA.w - bw * ts) / 2) - x0 * ts, gy = AREA.y + Math.floor((AREA.h - bh * ts) / 2) - y0 * ts;
    const shape = mapShape(fs, run.floorIndex, gx, gy, ts), colors: Record<string, string> = {};
    const spotAt = (x: number, y: number): { cx: number; cy: number; r: number } => shape.spots.find(s => s.x === x && s.y === y) ?? { cx: gx + (x + 0.5) * ts, cy: gy + (y + 0.5) * ts, r: ts * 0.36 };
    let t = "";
    for (const s of shape.spots)
    {
        const { x, y } = s, v = visible(fs, x, y), tile = fs.map.tiles[y]?.[x];
        const isNear = app.pickTile !== null ? pickReach.has(x + "," + y) : [...near, ...far].some(([a, b]) => a === x && b === y);
        const isFar = app.pickTile === null && far.some(([a, b]) => a === x && b === y);
        const here = fs.pos[ME]?.[0] === x && fs.pos[ME]?.[1] === y;
        const hasMark = v === "fight" || v === "boss" || v === "chest" || v === "rest" || v === "trap" || v === "mystery";
        const doneHere = isDoneFor(fs, x, y, ME) && hasMark, bossHere = v === "boss" && !tile?.cleared;
        const iconKey = doneHere ? "safe" : v === "mystery" && tile?.eid === POT_ID ? "pot" : hasMark || v === "shop" ? v : "";      // 錬金の釜は、見つけたら釜の印にする（仲間も、あとから行けるように）
        const seed = x * 5 + y * 3, label = v === "fog" ? markSvg("mystery", Math.floor(ts * MARK.fog), seed, true) : v === "start" ? '<span class="note">入口</span>' : iconKey ? '<span style="opacity:' + (doneHere ? MARK.doneFade : 1) + '">' + markSvg(iconKey, Math.floor(ts * (doneHere ? MARK.done : MARK.room)), seed) + "</span>" : "";
        const bg = doneHere ? SKIN.tileDone : TILE_BG[v];
        if (bg) colors[x + "," + y] = bg;
        // 押す場所は升目いっぱいの四角のまま（40 以上）。見える形は、いびつな部屋（地図の絵と roomRing）
        const box = { x: gx + x * ts + 1, y: gy + y * ts + 1, size: ts - 2 };
        const kind = ringKind(isNear, bossHere, here, isFar);
        t += '<button class="tile' + (v === "fog" ? " fog" : "") + (isNear ? " near" : "") + (here ? " cur" : "") + (bossHere ? " boss" : "") + '" data-act="tile" data-x="' + x + '" data-y="' + y + '" style="left:' + box.x + "px;top:" + box.y + "px;width:" + box.size + "px;height:" + box.size + 'px"' + (isNear ? "" : " tabindex=-1") + ">" +
            roomRing(s, box, kind) + '<span class="mark" style="transform:translate(' + (s.cx - box.x - box.size / 2).toFixed(1) + "px," + (s.cy - box.y - box.size / 2).toFixed(1) + 'px)">' + label + "</span>" + memoBadges(fs, x, y, ts) + "</button>";
    }
    const mine = fs.pos[ME] as [number, number], home = spotAt(mine[0], mine[1]);
    mapScene = { floorIndex: run.floorIndex, shape, colors, me: [home.cx, home.cy] };
    // ボスが見つかったら、全員の地図にボスのマスが出て、知らせる。方向と、直線のマス数も教える（道のりではない）
    // bossMsg＝誰かが戦っている間の知らせ（帯をまるごと使う）。bossLead＝負けたあと、誰も戦っていない間の短い前置き（操作の案内や、断られた理由を隠さないよう、その前に付けるだけにする）
    let bossMsg = "", bossLead = "", arrow = "";
    if (fs.bossFinder !== null && !fs.cleared)
    {
        const [bx, by] = fs.map.boss, [mx, my] = fs.pos[ME] as [number, number];
        const dx = bx - mx, dy = by - my;
        const words = [dx > 0 ? "右に" + dx : dx < 0 ? "左に" + -dx : "", dy > 0 ? "下に" + dy : dy < 0 ? "上に" + -dy : ""].filter(Boolean).join("・");
        const up = run.boss ? alive(run.boss) : [];      // 見つけた人が負けて、別の人が挑んでいることもあるので、いま戦っている人を出す。名前は1人だけ（全員分だと帯からはみ出し、方向が切れる）
        if (up.length) bossMsg = "ボスが見つかった！ " + nameOf(up[0] as number) + (up.length > 1 ? "と、ほか" + (up.length - 1) + "人" : " ") + "が戦っている。赤い印は、ここから（" + (words || "ここ") + "）";
        else bossLead = "ボス（" + (fs.bossHp !== undefined ? "残り" + fs.bossHp + "・" : "") + (words || "ここ") + "）　";
        if (dx || dy)
        {
            const ang = Math.atan2(dy, dx) * 180 / Math.PI, { cx: ax, cy: ay, r } = spotAt(mx, my), n = Math.round(r) + 1;      // 部屋の壁のすぐ外に出す（変更前は中心から 10〜20）
            arrow = '<svg class="abs" style="left:' + Math.round(ax - 36) + "px;top:" + Math.round(ay - 36) + 'px;pointer-events:none;z-index:4;overflow:visible" width="72" height="72" viewBox="-36 -36 72 72"><g transform="rotate(' + Math.round(ang) + ')">' + arrowMark(n) + "</g></svg>";
        }
    }
    // 人の駒。部屋の印を隠さないように、右下に寄せる。同じ部屋に何人もいるときは、左へずらして並べる（自分がいちばん手前）
    let pawns = "";
    const crowd = new Map<string, number>();
    for (const q of [...fs.players].sort((a, b) => (a === ME ? 1 : 0) - (b === ME ? 1 : 0)))
    {
        const pos = fs.pos[q] as [number, number], k = crowd.get(pos.join()) ?? 0, s = spotAt(pos[0], pos[1]);
        crowd.set(pos.join(), k + 1);
        pawns += pawn(SKIN.allies[q] ?? SKIN.allies[0], s.cx + s.r * PAWN.right - k * PAWN.step, s.cy + s.r * PAWN.down);
    }
    const buttons = actionButtons(run), taps = (buttons.match(/data-act=/g) ?? []).length;
    const logs = app.log.slice(-9).reverse().map((l, i) => '<div style="opacity:' + (1 - i * SIDE.logFade) + '">・' + esc(l) + "</div>").join("");
    return '<div id="mapart" class="abs"></div>' + notesHtml(Object.keys(run.members).map(Number).filter(p => p !== ME).sort((a, b) => a - b)) + hud() +
        legendHtml(run) +
        t + pawns + arrow +
        '<div class="panel sidelog" style="left:' + SIDE.logLeft + "px;top:" + SIDE.top + "px;width:" + SIDE.logW + "px;height:" + (SIDE.end - SIDE.top) + 'px;overflow:hidden;padding:8px">' + (memoOpen(run) ? "<h4>メモ：" + (MEMO_NAME[app.memo ?? ""] ?? "消す") + "</h4>" : '<h4>出来事</h4><div class="logs" style="height:' + (LOG_H - taps * (SIZE.minTap + 6)) + 'px">' + logs + "</div>") + "</div>" + buttons +
        '<div class="bar' + (bossMsg || pressureNote(run.floor.round) ? " alert" : "") + '">' + esc(bossMsg || bossLead + (pressureNote(run.floor.round) || app.msg)) + "</div>";
}

/** アイテムの見た目（カードと同じ大きさ）。「名前・絵・効果」の順に並べる */
function itemCardHtml(id: string, left: number, top: number): string
{
    const d = gearDef("item", id);
    const eff = d?.use === "move" ? (d.range ?? 0) + "マス移動" : d?.use === "jump" ? "2マス先へ跳ぶ" : d?.use === "warpSeen" ? "行った所へ" : d?.use === "gatherAll" ? "全員を呼ぶ" : d?.use === "gatherOne" ? "1人を呼ぶ" : d?.use === "swap" ? "場所を交換" : d?.use === "healOne" ? "仲間を回復" : d?.use === "healAll" ? "みんなを回復" : d?.use === "giveCoin" ? "コインを渡す" : d?.use === "moveWith" ? "2人で移動" : d?.use === "healSelf" ? "体力回復" : d?.use === "buffAtk" ? "攻撃強化" : d?.use === "buffDef" ? "守り強化" : d?.use === "hitEnemy" ? "敵にダメージ" : d?.use === "energy" ? "エネルギー＋" : "（あとで）";
    const art = itemArt(id, SIZE.cardArt);
    // 絵があるときは「道具」の文字を省き、名前・絵・効果の順に置く（絵と枠の色で種類が分かるので、場所を絵に使う）
    if (art) return '<div class="card t-mix pic" style="left:' + left + "px;top:" + top + 'px"><span class="nm">' + esc(d?.name ?? "？") + "</span>" + art + '<span class="ds">' + eff + "</span></div>";
    return '<div class="card t-mix" style="left:' + left + "px;top:" + top + 'px"><span class="nm" style="margin-left:4px">道具</span><span class="nm" style="margin:14px 0 0 4px;font-size:14px">' + esc(d?.name ?? "？") + '</span><span class="ds" style="margin-top:14px">' + eff + "</span></div>";
}

type Wear = "weapon" | "armor";
const wearClass = (kind: Wear): string => (kind === "weapon" ? "t-atk" : "t-def");
const wearPlus = (kind: Wear, n: number): string => (kind === "weapon" ? "攻撃" : "守り") + "＋" + n;
/** 段（ノーマル・特殊効果・レア）の札。レアだけ金色にする */
const tierTag = (d: GearDef | undefined): string => '<span class="tier' + (tierOf(d) === 3 ? " rare" : "") + '">' + esc(TIER_NAMES[tierOf(d) - 1] ?? "") + "</span>";

/** 持ち物の画面で、いま装備している物を左右に見せる。押すと、くわしく見られる。何も無ければ、空の枠。もとの持ち主が着けていれば、足された＋で出し、「よくなじむ」と書く */
function wornHtml(m: Member, kind: Wear, left: number, top: number): string
{
    const id = m[kind];
    if (id === null) return '<div class="worn"><div class="card none" style="left:' + left + "px;top:" + top + 'px"><span class="nm">' + (kind === "weapon" ? "武器なし" : "防具なし") + "</span></div></div>";
    const d = gearDef(kind, id);
    return '<div class="worn"><button class="card pic ' + wearClass(kind) + '" data-act="look" data-slot="' + kind + '" data-id="' + id + '" style="left:' + left + "px;top:" + top + 'px"><span class="nm">' + esc(d?.name ?? "？") + "</span>" + gearArt(kind, id, SIZE.wornArt) +
        '<span class="ds"><b>' + wearPlus(kind, wornPlus(m, kind)) + "</b><br>" + (ownerPlus(m, kind) ? "<i>よくなじむ</i>" : "くわしく見る") + "</span></button></div>";
}

/** 武器・防具を、くわしく見る画面（仮の見た目）。効果の全文と、もとの持ち主を考える手がかりを読める。店の品物なら、ここで買う。だれが持ち主かは、店では教えず、持ち主が身につけたときに分かる */
function lookHtml(kind: Wear, id: string, sid: string | null): string
{
    const run = app.run as Run, d = gearDef(kind, id), pl = sid !== null && app.watch !== null ? app.watch : ME, ev = run.ev[pl], me = run.members[ME];
    const good = sid !== null && ev?.at ? run.floor.map.tiles[ev.at[1]]?.[ev.at[0]]?.stock?.find(g => g.sid === sid) : undefined;
    let buy = "", note = good?.was !== undefined ? "この商人の得意な品なので、" + FAV_DISCOUNT / 10 + "割引。" : "";
    const by = sid === null ? run.members[app.inv ? app.invFor : app.watch ?? ME] : undefined, own = by && by[kind] === id ? ownerPlus(by, kind) : 0;      // 持ち物や、店の荷物から開いたとき：着けている人が、もとの持ち主か
    if (sid !== null && pl === ME && me)
    {
        const price = good ? costOf(me, good) : 0, old = gearDef(kind, me[kind]), block = good ? buyBlock(me, good) : null;
        note = !good ? "ほかの人が、先に買った。" : block ?? (note + (old ? "買うと、いまの「" + old.name + "」（" + wearPlus(kind, wornPlus(me, kind)) + "）は " + sellPrice(old) + currencyName + "で売れる" : ""));
        buy = '<button class="btn flow go' + (good && !block ? "" : " dim") + '" data-act="buy" data-sid="' + sid + '">' + (good ? price + currencyName + "で買う" : "売り切れ") + "</button>";
    }
    return '<div class="over look"><div class="in"><span class="art ' + wearClass(kind) + '">' + gearArt(kind, id, SIZE.lookArt) + '</span><div class="tx">' + tierTag(d) + '<span class="kd">' + (kind === "weapon" ? "武器" : "防具") + '</span><div class="t">' + esc(d?.name ?? "？") + "</div>" +
        "<div>" + (kind === "weapon" ? "攻撃カードのダメージ" : "守りカードの守り") + "<b>＋" + (d?.bonus ?? 0) + "</b>。</div>" + (d?.effects ?? []).map(e => '<div class="ef">' + sayHtml(effectText(e, "text")) + "</div>").join("") +
        (d?.hint ? '<div class="hint">' + esc(d.hint) + (own ? '<div class="own">よくなじむ。もとの持ち主なので、' + (kind === "weapon" ? "攻撃" : "守り") + "が、さらに＋" + own + "</div>" : "<div>もとの持ち主が身につけると、少し強くなる。</div>") + "</div>" : "") + '</div></div><div class="nt">' + esc(note) + '</div><div class="bt">' + buy + '<button class="btn flow" data-act="lookclose">もどる</button></div></div>';
}

/** 手札のまん中と、合成・ターン終了のボタンの左。設定の「左きき用の並び」では、左右を入れかえる */
const handMid = (): number => prefs.left ? SIZE.stageW - HAND.mid : HAND.mid, ACT_LEFT = 652, ACT_W = 136;

/** 手札を、扇のように並べる（並べ方は handfan.ts）。数とコストは、いまの強化・パッシブを入れたものを出す */
function handHtml(b: Battle, pl: number, ro = false): string
{
    const hand = b.st[pl]?.hand ?? [], ba = atkBonus(b, pl), bg = grdBonus(b, pl), places = fan(hand.length, handMid());
    // 合成できるカードは、いつも光らせる（docs/tutorial.md）。1枚目を選んだら、その相手だけを強く光らせ、合わないカードは薄くする
    const st = b.st[pl], main = app.mergeMode ? app.sel[0] : undefined, on = !ro && !!st && !st.done && st.energy >= floors.player.mergeCost;
    const mark = (i: number): CardPos["mg"] => !on || i === main ? undefined : main !== undefined ? (partnersOf(hand, main).includes(i) ? "mate" : "off") : partnersOf(hand, i).length ? "can" : app.mergeMode ? "off" : undefined;
    return hand.map((c, i) => cardHtml(c, i, app.sel.includes(i), { left: 0, top: 0, ...places[i], hand: true, act: ro ? "noop" : "card", ready: !ro && app.ready === i, mg: mark(i), ba, bg, cost: cardCost(b, pl, c), weak: !!st?.ail?.weak, ...cardNow(b, pl, c, hand), gp: st?.pst?.guardPct, ...stopOf(b, pl, c) })).join("");
}

/** 敵の強みで、この番は出せないカードの、わけ（鍵とじゃまな札は、カードの側に印がある）。番を終えたあとは、どれも出せないので、付けない */
function stopOf(b: Battle, pl: number, c: Card): Pick<CardPos, "stop">
{
    const why = b.st[pl]?.done ? null : cardStop(b, pl, c);
    return why === "lull" || why === "name" || why === "lure" ? { stop: why } : {};
}

/** ボスの絵（仮。ふつうの敵は foe.ts）。場所は skin.ts の FIELD.boss */
function bossSvg(): string
{
    const f = SKIN.boss, [left, top, w, h] = FIELD.boss;
    return '<svg class="abs" style="left:' + left + 'px;top:' + top + 'px" width="' + w + '" height="' + h + '" viewBox="-4 -8 56 56"><g fill="' + SKIN.dark + '"><ellipse cx="23" cy="42" rx="25" ry="4.6" opacity=".35"/><ellipse cx="23" cy="42" rx="20" ry="3" opacity=".6"/></g><path d="M6 8 L10 -4 L18 5 M34 5 L42 -4 L44 10" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><path d="M4 22 C2 4 14 2 22 3 C36 2 46 6 44 24 C46 38 32 42 22 41 C10 42 2 36 4 22Z" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><circle cx="15" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="31" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="16" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><circle cx="30" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><path d="M13 32 Q23 38 33 31" fill="none" stroke="' + SKIN.ink + '" stroke-width="1.6" stroke-linecap="round"/></svg>';
}

/** 狙う敵（押して選んだ敵。倒れていたら、生きている最初の敵） */
const targetFoe = (b: Battle): number => pickFoe(b, app.target);

/** 主人公が飛ばした物（ジャックのコインなど）を当てる場所。こちらを向いた側の端 */
function aimAt(b: Battle, i: number): [number, number]
{
    const [x, y, w, h] = FIELD.boss;
    return plainBoss(b) ? [x + w * FIELD.bossHit[0], y + h * FIELD.bossHit[1]] : foeHit(foeId(foeHp(b, i)), cellOf(b, i).spot);
}
/** まだ部品の絵が無いボス（2階・3階）との戦いか。仮の絵（bossSvg）を出す */
const plainBoss = (b: Battle): boolean => b.kind === "boss" && !bossDrawn(b);

/** 戦闘の画面の左にいる人：自分か、観戦している相手 */
const eye = (): number => app.watch !== null && currentScene() === "map" ? app.watch : ME;

/** こちらの攻撃が当たった敵の場所（光を出す所） */
function markOf(i: number): Mark | null
{
    const [x, y, w, h] = FIELD.boss, b = app.run ? battleOf(app.run, eye()) : null;
    return foeMark(i) ?? (b && plainBoss(b) ? { x: x + w / 2, edge: x + w * FIELD.bossHit[0], foot: y + h, half: w * FIELD.bossFoot } : null);
}

const marksOf = (ids: readonly number[]): Mark[] => ids.map(markOf).filter(m => m !== null);

/** 敵 i の絵。fight は、続けて別の戦いを見たとき（観戦の切りかえなど）に、前の戦いの敵の続きと取りちがえないための印 */
function foeArt(b: Battle, i: number, pl: number, spot: FoeSpot): string
{
    const run = app.run as Run, f = foeHp(b, i);
    return foeHtml({ slot: i, hp: f.hp, fight: b.kind === "boss" ? "boss" + run.floorIndex : pl + ":" + (run.floor.pos[pl] ?? []).join(","), look: { id: foeId(f), ...lookOf(b, i) } }, spot);
}

/** 敵ぜんぶ：絵と、頭の上の次の行動の印、体力の棒、名前、強みと状態異常。2体以上なら、押すと狙う敵になる（狙っている敵に、金のかぎ） */
function foesHtml(b: Battle, pl: number): string
{
    const shown = shownFoes(b), many = shown.length > 1, tg = targetFoe(b), takes = previewHits(b, pl), wall = wallOf(b);
    let h = many && !bossDrawn(b) ? '<div class="abs foeveil"></div>' : "";
    for (const i of shown)
    {
        const f = foeHp(b, i), dead = f.hp <= 0, v = viewOf(b, i, pl, takes), c = cellOf(b, i), plain = plainBoss(b), touch = c.touch;
        h += '<div style="opacity:' + (!dead ? 1 : f.t?.back ? FIELD.away : FIELD.dead) + '">' + (plain ? bossSvg() : foeArt(b, i, pl, c.spot)) + (dead || STILL.includes(v.trait?.k ?? "") ? "" : intentHtml(v, c.mark[0], c.mark[1], c.kind !== "one")) +
            hpBar(f.hp, f.max, "left:" + (c.mid - c.bar.w / 2) + "px;top:" + c.bar.top + "px;width:" + c.bar.w + "px", { big: c.kind !== "mini", foe: true, block: dead ? 0 : f.block ?? 0, slot: i }) + feetOf(b, i, c, v) + "</div>" +
            (dead ? "" : (many ? '<div class="aim' + (i === tg ? "" : wall !== undefined ? " far" : " off") + '" style="left:' + touch.x + "px;width:" + touch.w + 'px"></div>' : "") + touchHtml(v, i, f.name, touch.x, touch.w));
    }
    return h;
}
/** 自分からは何もしない敵（骨玉・小さなきのこ）。頭の上に印を出しても、「休み」がずっと並ぶだけなので、出さない（Code の案・仮。ui-rules の「いつも敵の頭の上に出す」の、ただ1つの例外） */
const STILL: readonly string[] = ["orb", "sprout"];
/** 敵の足もと：名前と、強みの札（倒れた敵は、もどってくるときだけ）、状態異常のマーク。ボスから落ちた敵と、行列のかつぎ手は、せまいので出さない（さわると、説明に出る） */
function feetOf(b: Battle, i: number, c: FoeCell, v: IntentView): string
{
    if (c.kind === "mini") return "";
    if (c.kind === "march")      // 上に、かつぎ手の棒があって場所が無いので、名前と強みを1行に並べる。状態異常のマークが付いたら、右の端を決めて、左へのばす（変更前は、2つめから画面の外へ出て切れた）
    {
        const marks = ailsHtml(foeSt(b, i), i, true), left = marks ? FIELD.big.march.end - FIELD.feet.w : c.mid - FIELD.feet.w / 2;
        return '<div class="ails march' + (marks ? " full" : "") + '" style="left:' + left + "px;width:" + FIELD.feet.w + "px;top:" + (c.bar.top + FIELD.feet.one) + 'px"><b class="hd">' + esc(foeHp(b, i).name) + "</b>" + (v.trait ? traitHtml(v.trait, false) : "") + marks + "</div>";
    }
    const one = c.kind === "one", st = foeSt(b, i), F = FIELD.feet, box = (top: number, cls: string, html: string): string => '<div class="' + cls + '" style="left:' + (one ? c.mid - F.w / 2 : c.left) + "px;width:" + (one ? F.w : c.w) + "px;top:" + top + 'px">' + html + "</div>";
    const t = foeHp(b, i).hp > 0 || foeHp(b, i).t?.back ? v.trait : undefined, ails = ailsHtml(st, i, !one || !!t), name = box(c.bar.top + (one ? F.one : F.many), "abs hd foename" + (one ? " one" : ""), esc(foeHp(b, i).name)), under = c.bar.top + F.tags;
    return one ? name + box(under, "ails foot", (t ? traitHtml(t, false) : "") + ails) + (t?.goal ? '<div class="abs goal" style="left:' + FIELD.big.goal.left + "px;width:" + FIELD.big.goal.w + "px;top:" + FIELD.big.goal.top + 'px">' + t.goal.map(esc).join("<br>") + "</div>" : "") : name + (t ? box(under, "ails foot", traitHtml(t, true)) : "") + (ails ? box(under + (t ? F.row : 0), "ails foot", ails) : "");
}

/** 敵 i の次の行動を、pl の人から見た形にまとめる（計算は core） */
function viewOf(b: Battle, i: number, pl: number, takes: readonly number[] = previewHits(b, pl)): IntentView
{
    const crowd = alive(b).length > 1, f = foeHp(b, i);
    const acts = actsOf(b, i).map((a): ActView =>
    {
        const aimed = victimsOf(b, i, a), hits = a.dmg > 0 && aimed.includes(pl);
        // だれをねらうかは、2人以上で戦っているときだけ出す（1人なら、いつも自分）
        return { name: a.name, dmg: a.dmg, n: a.n, g: a.g, big: a.big, ...(a.fx ? { fx: a.fx } : {}), ...(a.do ? { does: a.do } : {}), rest: a.rest ?? false, hits, who: !crowd || a.dmg <= 0 ? "" : a.target === "all" ? "全員" : hits && pl === ME ? "あなた" : esc(nameOf(aimed[0] ?? pl)) };
    });
    return { acts, stun: (foeSt(b, i).stun ?? 0) > 0, hidden: hiddenNow(b), block: b.st[pl]?.block ?? 0, take: takes[i] ?? 0, trait: traitView(b, i), hint: foeDef(f.id)?.trait ? foeDef(f.id)?.text ?? "" : "" };
}
/** 敵をさわる場所と、さわったときに出す説明。説明は、マウスなら乗せている間（style.css）、指なら押すたびに出し入れする（app.tip） */
function touchHtml(v: IntentView, i: number, name: string, x: number, w: number): string
{
    return '<button class="foebtn" data-act="foe" data-i="' + i + '" aria-label="' + esc(name) + "　" + intentLabel(v) + '" style="left:' + x + "px;width:" + w + 'px"></button>' + tipsHtml(v, app.tip === i);
}

/** 戦っている人のキャラ。絵がまだ無いキャラは、仮の冒険者を出す。data-down＝倒れている（hero.ts が読む） */
function heroHtml(pl: number): string
{
    const run = app.run as Run, id = run.members[pl]?.char ?? "", b = battleOf(run, pl);
    return hasHero(id) ? '<div class="abs hero" id="hero" data-char="' + id + '" data-down="' + (b && (b.hp[pl] ?? 0) <= 0 ? 1 : 0) + '"' + heroStyle(id) + '></div>' : heroSvg();
}

/** 仮のキャラ（盾と剣を持った冒険者）。右の敵と向かい合う */
function heroSvg(): string
{
    const ink = SKIN.ink;
    return '<svg class="abs" style="left:' + (HUD.heroMid - 85) + 'px;top:66px" width="170" height="150" viewBox="0 0 64 56">' +
        '<path d="M16 52 C16 36 22 31 32 31 C42 31 48 36 48 52Z" fill="' + SKIN.def + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="20" r="10.5" fill="' + SKIN.heroFace + '" stroke="' + ink + '" stroke-width="1.6"/>' +
        '<path d="M21 19 C21 8 30 6 33 6 C43 6 44 14 43 19 C38 15 28 14 21 19Z" fill="' + SKIN.gold + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="36" cy="21" r="1.7" fill="' + SKIN.eyeDark + '"/><circle cx="43" cy="21" r="1.7" fill="' + SKIN.eyeDark + '"/><path d="M36 26 Q40 29 44 26" fill="none" stroke="' + ink + '" stroke-width="1.3" stroke-linecap="round"/>' +
        '<path d="M52 12 L57 17 L45 41 L41 41 L41 37Z" fill="' + SKIN.steel + '" stroke="' + ink + '" stroke-width="1.4" stroke-linejoin="round"/><path d="M38 36 L48 46" stroke="' + SKIN.gold + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M6 30 C12 33 18 33 22 32 C22 44 18 50 14 53 C8 50 5 44 6 30Z" fill="' + SKIN.mix + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        "</svg>";
}

/** 召喚獣：画面の中央に、名前・やること・残り番数を並べる（敵には狙われない）。下のはしを、足もとの札のすぐ上にそろえ、増えたら上へ伸ばす（変更前は上から204で、2体以上いると、札や手札の1番上に重なった）。行の間をつめるのは、うしろに立つ霊（beast.ts）の足もとを隠さないため */
function summonsHtml(b: Battle): string
{
    const ss = b.summons ?? [];
    if (!ss.length) return "";
    const rows = ss.map(m => esc(m.name) + "　" + [m.a > 0 ? (m.aoe ? "全体攻" : "攻") + summonAtk(b, m) : "", m.poison ? "毒" + m.poison : "", m.g > 0 ? "守" + m.g : "", m.h > 0 ? "回復" + m.h : "", m.burst ? "去ると全体" + m.burst : ""].filter(x => x).join("・") + "　" + ((m.max ?? m.turns) >= 99 ? "ずっと" : "あと" + m.turns + "番"));
    return '<div class="abs" style="left:296px;width:208px;bottom:' + (SIZE.stageH - TAGS.top + TAGS.gap) + 'px;text-align:center;font-size:12px;line-height:1.2;border:2px solid ' + SKIN.gold + ';border-radius:8px;background:' + SKIN.goldBg + ';padding:2px 0"><span style="color:' + SKIN.gold + '">召喚獣</span><br>' + rows.join("<br>") + "</div>";
}

/** 自分に付いている効果（敵の大技）を、足もとの札の言葉にする。short＝札が多いとき（2段になると手札に隠れるので、名前と数字だけにする）。何が起きるかは、付いたときに下の帯にも出す */
function ailTags(a: Ail | undefined, short: boolean): Tag[]
{
    if (!a) return [];
    const tags: Tag[] = [], add = (k: SkillKind, more: string, color: string, less = ""): void => { const text = fxName(k) + (short ? less : more); tags.push({ text, short: text, color }); };
    const bleed = " －" + (a.bleed ?? []).reduce((n, x) => n + x.dmg, 0);
    if (a.bleed?.length) add("bleed", bleed + "（あと" + Math.max(...a.bleed.map(x => x.turns)) + "）", SKIN.ail.bleed, bleed);
    if (a.poison) add("poison", " －" + a.poison, SKIN.ail.poison, " －" + a.poison);
    if (a.burn) add("burn", "：カードごと －" + a.burn, SKIN.fire, " －" + a.burn);
    if (a.weak) add("weak", "：攻撃が弱い", SKIN.ail.weak);
    if (a.daze) add("daze", "：エネルギー －" + a.daze, SKIN.atk);
    if (a.snare) add("snare", "：手札 －" + a.snare, SKIN.atk);
    if (a.lull !== undefined) add("lull", "：カードは" + a.lull + "枚まで", SKIN.mark.note, "：" + a.lull + "枚");
    return tags;
}

/** 戦闘の画面。右のボタンは、下に捨て札の枚数を入れたので、上へ詰めた（変更前：観戦をやめる top 330、合成 top 290・高さ 48、ターン終了 top 346・高さ 50） */
function battleHtml(pl: number = ME): string
{
    const run = app.run as Run, b = battleOf(run, pl), ro = pl !== ME;
    if (!b) return "";
    const s = b.st[pl], blk = s?.block ?? 0, en = s?.energy ?? 0, myHp = b.hp[pl] ?? 0;
    const actX = prefs.left ? SIZE.stageW - ACT_LEFT - ACT_W : ACT_LEFT;
    const orbX = prefs.left ? SIZE.stageW - HUD.orbLeft - HUD.orb : HUD.orbLeft, preview = ro ? "" : mergePreview(b, pl);      // できあがりの見本が出ている間は、同じ場所の「2つの道具」を出さない
    const caged = isCaged(b, pl);
    return hud(b) + (caged ? cageHtml(HUD.heroMid, "back") : "") + heroHtml(pl) + (caged ? cageHtml(HUD.heroMid, "front") : "") +
        selfHtml(b, pl, myHp, blk, ro ? nameOf(pl) : "あなた") + energyOrb(en, orbX) + pilesHtml(s?.draw.length ?? 0, discOf(s).length, orbX + HUD.orb / 2, actX + ACT_W / 2) +
        (ro ? "" : skillHtml(b, pl)) + foesHtml(b, pl) + (preview ? "" : toolsHtml(b, targetFoe(b), !ro && !s?.done)) +
        summonsHtml(b) +
        handHtml(b, pl, ro) + preview +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:' + actX + 'px;top:326px;width:136px;height:56px">観戦をやめて<br>地図にもどる</button>' : (
        '<button class="btn ' + (app.mergeMode ? "on" : "") + " " + (en < 1 ? "dim" : "") + '" data-act="merge" style="left:' + actX + 'px;top:284px;width:136px;height:46px;font-size:14px;line-height:.86">' + (app.mergeMode ? "合成をやめる" : "合成") + '<br><span style="font-size:12px;font-family:var(--font-body)">エネルギー' + floors.player.mergeCost + '</span></button>' +      // 2行の文字が、石板の溝の中に収まる大きさ（変更前は 15px・行の間はブラウザまかせ）
        '<button class="btn ' + (s?.done ? "dim" : "go") + '" data-act="end" style="left:' + actX + 'px;top:336px;width:136px;height:46px;font-size:15px;line-height:.9">' + (s?.done ? "待っている" : "ターン終了") + '<br><span style="font-size:12px;font-family:var(--font-body)">ラウンド ' + b.turn + "</span></button>" + (app.askEnd ? askEndHtml(b) : "")      // 何ラウンドめかを、いつでも見られるように（変更前は「ターン終了」だけの 16px・行の間 1.1 で、終えて仲間を待つ間も光っていた）
        )) +
        '<div class="fx" id="fx" style="width:' + FIELD.fxW + 'px"></div><div class="call" id="call"></div>' +
        // 帯は、カードの足もとより手前に出す。文字だけなので、押す操作は通す（ふさぐと、40に広げてある山札・捨て札の押せる所の、下の端が押せなくなる）
        '<div class="bar" style="bottom:4px;height:26px;padding:3px 12px;font-size:12px;z-index:2;pointer-events:none">' + esc((ro ? esc(nameOf(pl)) + " の戦いを観戦中（見るだけ）" : app.bmsg || (s?.done ? "ほかの人を待っている" : (run.floorIndex + 1) + " 階　" + b.enemy.name + "との戦い"))) + "</div>" + (app.pile !== null ? pileHtml(b, pl, app.pile) : "");
}

/** 自分（観戦中は、見ている人）の足もと：体力の棒・名前・かかっている効果 */
function selfHtml(b: Battle, pl: number, hp: number, block: number, name: string): string
{
    const tags: Tag[] = [], tag = (text: string, color: string, short = text): void => { tags.push({ text, short, color }); }, ail = b.st[pl]?.ail, t = b.st[pl]?.pst, next = nextAtkOf(b, pl);
    if (t?.turn === 1 && t.flip) tag(t.flip === "atk" ? "コインは表：攻撃アップ" : "コインは裏：守りアップ", SKIN.gold, t.flip === "atk" ? "コイン表：攻撃" : "コイン裏：守り");      // コイン投げは、最初の番だけ知らせる
    if (t?.dice !== undefined) tag(t.dice ? "さいころ当たり" : "さいころはずれ：1枚追加", SKIN.gold, t.dice ? "さいころ当たり" : "さいころ：1枚追加");
    if (t?.free1) tag("最初の1枚はコスト0", SKIN.gold, "1枚め コスト0");
    // ためた力は、月の帳や、クロエのパッシブが使うので、仲間からもらった分と分けて出す（変更前は、足した数だけ。どこまでが「ためた力」か、分からなかった）
    const held = b.st[pl]?.charge ?? 0;
    if (held > 0) tag("次の攻撃＋" + held + "（ためた力）", SKIN.gold, "ためた力＋" + held);
    if (next > held) tag("次の攻撃＋" + (next - held), SKIN.gold);
    const shade = b.st[pl]?.pwx;
    if ((shade?.nextMult ?? 0) > 1) tag("次の攻撃 " + shade?.nextMult + "倍", SKIN.gold);      // 勝てば倍（変更前は、当たったあと、画面のどこにも出なかった）
    if (b.st[pl]?.dbl) tag("この番の攻撃 " + b.st[pl]?.dbl + "倍", SKIN.gold, "攻撃 " + b.st[pl]?.dbl + "倍");      // 狂戦士の咆哮（同じ。変更前は、いつも2倍。合成すると3倍・4倍になる）
    if (shade?.atkDraw && (shade.atkDrawK ?? 0) === shade.atkDraw - 1) tag("次の攻撃で" + (shade.atkDrawN ?? 1) + "枚引く", SKIN.gold);      // 残影の型：数えが見えないと、いつ引けるか分からない
    if (b.counter?.[pl]) tag("反撃 " + b.counter[pl] + (b.counterAll?.includes(pl) ? "（全体）" : ""), SKIN.atk, (b.counterAll?.includes(pl) ? "全体反撃 " : "反撃 ") + b.counter[pl]);
    // 合成した見切り・庇い流しなどは、次の番も続く。敵の攻撃 半分と同じ形で、残りの番の数を出す（parryTurns・tauntTurns は「次の番から」の数なので、いまの番の分の1を足す）
    const on = (n = 0): string => (n > 0 ? "（あと" + (n + 1) + "番）" : "");
    if (b.parry?.includes(pl)) tag("受け流し" + on(t?.parryTurns), SKIN.def, "受け流し");
    if (b.taunt === pl) tag("かばい中" + on(t?.tauntTurns), SKIN.def, "かばい中");
    if (isCaged(b, pl)) tag("おりの中", SKIN.atk);
    // 守りの見直しで足した、番だけの効果。カードを出したあとは、どこにも残らないので、札で知らせる
    if (t?.guardPct) tag("得る守り " + t.guardPct / 100 + "倍", SKIN.def);
    if (t?.keepG) tag("守りが残る", SKIN.def);
    if (b.half) tag("敵の攻撃 半分" + (b.half > 1 ? "（あと" + b.half + "番）" : ""), SKIN.def, "敵の攻撃 半分");
    if (t?.skillLess) tag("次のスキル コスト－" + t.skillLess, SKIN.gold, "スキル コスト－" + t.skillLess);
    if (t?.keepHand) tag("手札を残す", SKIN.gold);
    if (t?.calm && t.atk === 0) tag("攻撃しなければ、次の番＋" + t.calm + "枚", SKIN.gold, "攻撃なしで次の番＋" + t.calm + "枚");
    // 補助の見直しで足した分。追撃は、いくつ出るかが、ほかのどこにも出ない（変更前は、追い風を出しても、画面では何も変わらなかった）
    const chase = assistOf(b, pl);
    if (chase) tag("追撃 " + chase, SKIN.atk);
    if (shade?.echo && !t?.echoed) tag("最初の攻撃＋" + shade.echo + "％", SKIN.atk, "初撃＋" + shade.echo + "％");
    if (t?.hitPoison) tag("攻撃すると毒" + t.hitPoison, SKIN.atk, "攻撃で毒" + t.hitPoison);
    if (t?.atkGuard) tag("攻撃すると守り＋" + t.atkGuard, SKIN.def, "攻撃で守り＋" + t.atkGuard);
    if (t?.buffLess) tag("次のバフ コスト－" + t.buffLess, SKIN.gold, "バフ コスト－" + t.buffLess);
    if (t?.folDraw) tag("追い打ち・追撃で引く（あと" + t.folDraw + "枚）", SKIN.gold, "追撃で引く");
    // 回復の見直しで足した分
    if (shade?.onceAoe) tag("「1戦1回」を出すと全体に" + shade.onceAoe, SKIN.atk, "「1戦1回」で全体に" + shade.onceAoe);
    if (t?.healDraw) tag("回復カードで引く（あと" + t.healDraw + "枚）", SKIN.gold, "回復で引く");
    if (t?.healG) tag("回復カードで守り＋" + t.healG, SKIN.def, "回復で守り＋" + t.healG);
    const free = t?.healFree ?? 0;                                                           // 「呪いの囁き」を合成するか、続けて出すと、2枚・3枚のコストが0になる
    if (free) tag("次の回復カード" + (free > 1 ? free + "枚" : "") + " コスト0", SKIN.gold, "回復" + (free > 1 ? "×" + free : "") + " コスト0");
    if (t?.onceLess) tag("次の「1戦1回」 コスト－" + t.onceLess, SKIN.gold, "1戦1回 コスト－" + t.onceLess);
    // 運まかせの見直しで足した分。成功率の上乗せは、変更前は、画面のどこにも出なかった（カードの成功率にも入れて見せる。cardtext.ts）
    const luck = luckOf(b, pl), only = nextLuckOf(b, pl), back = b.st[pl]?.held ?? [];
    if (luck > 0) tag("成功率の上乗せ＋" + luck + "％", SKIN.gold, "成功率＋" + luck + "％");
    if (only) tag("次だけ成功率＋" + only + "％", SKIN.gold, "次の成功＋" + only + "％");      // 幸運の鈴など＋二度目の正直（変更前の「次の運まかせ＋35％」は、ダメージの＋にも読めた）
    if (t?.reroll) tag("はずれたら、" + t.reroll + "回だけ振り直す", SKIN.gold, "振り直し" + (t.reroll > 1 ? "×" + t.reroll : ""));
    if (back.length) tag("次の番に戻る" + fromText(back), SKIN.gold, new Set(back.map(cardLabel)).size > 1 ? "戻るカード " + back.length + "枚" : "戻る" + fromText(back));
    if (b.st[pl]?.hand.some(c => { const d = effDef(c); return d?.coinSum || d?.coinDouble; })) tag("この戦いで得たコイン " + (t?.coinUp ?? 0), SKIN.gold, "得たコイン " + (t?.coinUp ?? 0));      // 使うカード（金貨の嵐・大儲け）を持っているときだけ
    return feetHtml(HUD.heroMid, hpBar(hp, maxHpIn(b, pl), barAt(HUD.heroMid), { block, big: true }), name, [...ailTags(ail, tags.length + ailTags(ail, true).length > 2), ...tags]);
}

const barAt = (mid: number): string => "left:" + (mid - HUD.bar / 2) + "px;top:221px;width:" + HUD.bar + "px";
/** 足もとの並び：体力の棒・名前・かかっている効果の札（置き方は tagfit.ts。変更前は幅290のまま横へずらすだけで、札が5枚ほどになると3段めが手札に隠れた）。名前の大きさは、棒の下に入れたので 14（変更前 16） */
function feetHtml(mid: number, bar: string, name: string, tags: Tag[] = []): string
{
    const at = tagFit(tags, mid, prefs.left ? TAGS.fromLeft : TAGS.from, TAGS.to);
    return bar + '<div class="abs hd" style="left:' + (mid - 100) + 'px;width:200px;top:241px;text-align:center;font-size:14px">' + esc(name) + "</div>" +
        (tags.length ? '<div class="abs tags" style="left:' + at.left + "px;width:" + at.width + "px;top:" + TAGS.top + 'px">' + tags.map((t, i) => '<span style="border-color:' + t.color + '">' + at.texts[i] + "</span>").join("") + "</div>" : "");
}

/** 捨て札として見せるカード。この番に出したカードは、ルールの上では番の終わりまで脇（spent）にあるが、画面では捨て札に入れる（どこにも数えられないと、カードが消えたように見えるため） */
const discOf = (s: Battle["st"][number] | undefined): Card[] => [...(s?.disc ?? []), ...(s?.spent ?? [])];

/** 山札か捨て札の中身。並べ方は cardGrid（山札は、引く順番が分からないように、種類の順）。見せ方はユーザーが選んだ。大きさと言葉は仮（モックは無い） */
function pileHtml(b: Battle, pl: number, k: number): string
{
    const s = b.st[pl], piles = [s?.draw ?? [], discOf(s)], cards = piles[k] ?? [], grid = cardGrid(cards, { a: atkBonus(b, pl), g: grdBonus(b, pl), heal: healUp(b, pl) });
    const tabs = ["山札", "捨て札"].map((t, i) => '<button class="btn flow' + (i === k ? " go" : "") + '" data-act="pile" data-i="' + i + '" style="min-width:130px;height:40px;padding:0 14px;font-size:15px">' + t + "　" + (piles[i]?.length ?? 0) + "枚</button>").join("");
    const hint = k === 0 ? (cards.length ? "これから引くカード（引く順番ではなく、種類の順に並べている）" : "山札は空。次に引くときに、捨て札を混ぜて山札にもどす") : cards.length ? "使ったカードと、番の終わりに手札に残ったカード。山札が無くなると、山札にもどる（この番に使った分は、次の番から）" : "捨て札は、まだ無い";
    // 弔いの静けさ（捨て札の上から戻す）を持っているときだけ、どのカードが戻るのかを知らせる。カードは種類の順に並べているので、順番が見えないため
    const back = k === 1 ? backCards(b, pl) : null, tops = back?.cards.length ? "。「" + back.name + "」で戻るのは、" + fromText(back.cards) : "";
    const more = grid.more ? "。下へ動かすと、続きがある" : "";
    return '<div class="over piles"><div class="tabs">' + tabs + "</div><div>" + (pl === ME ? "" : esc(nameOf(pl)) + "：") + hint + esc(tops) + more + '</div><div class="bag" data-scroll="' + pl + "/" + k + '">' + grid.html + "</div>" +
        '<button class="btn flow go" data-act="pileclose">戦いにもどる</button></div>';
}

/** 「ターン終了」を押したときの聞き返し。押し間違えを防ぐための物なので、ターン終了のボタンとは違う場所に出す。見た目は仮（モックは無い） */
function askEndHtml(b: Battle): string
{
    const en = b.st[ME]?.energy ?? 0;
    return '<div class="ask"><div class="askbox"><h4>ターンを終える？</h4><p>' + (en > 0 ? "エネルギーが " + en + " 残っている。" : "このまま、敵の番になる。") + '</p><button class="btn flow" data-act="endyes">終える</button><button class="btn flow go" data-act="endno">まだ続ける</button></div></div>';
}

/** ボタンで使うパッシブ（1戦に1回。1キャラに1つまで）。使い終わったら薄くする。置き場所は、仲間の行と、足もとの効果の間（左きき用の並びでも同じ）。仮：モックがまだ無い（変更前は、左下の top 340・104×52。そこにエネルギーの玉と山札が入ったので、移した） */
function skillHtml(b: Battle, pl: number): string
{
    const s = b.st[pl];
    return activesOf(s?.pas).map(({ def, k }) =>
    {
        const used = s?.pst?.used.includes(k) ?? false, arm = s?.pst?.arm.includes(k) ?? false;
        return '<button class="btn skill' + (arm ? " on" : used ? " dim" : " go") + '" data-act="skill" data-k="' + k + '" title="' + esc(def.text) + '" style="top:' + HUD.skillTop + 'px">' + esc(def.name) + "<small>" + (used ? "使った" : arm ? "構え中" : "1戦に1回") + "</small></button>";
    }).join("");
}

/** パッシブを選ぶ画面（階の最初）。並べ方は passiveview.ts */
function passiveHtml(): string
{
    const run = app.run as Run, m = run.members[ME];
    if (!m) return "";
    const opts = passiveOptions(m.char, pendingFloor(run, ME) ?? 1);
    preloadCrests(opts.map(d => d.id));
    return hud() + passivePickHtml({ opts, picked: app.pas, since: performance.now() - app.pasAt, owned: m.passives.map(id => passiveDef(id)?.name ?? "？"), mates: Object.keys(run.members).length > 1, room: app.room !== null });
}

function pic(type: "rest" | "trap"): string
{
    const ink = SKIN.ink;
    if (type === "rest") return '<image href="' + restArt + '" x="3" y="3" width="234" height="234"/>';
    return '<path d="M40 150 L70 100 L100 150 L130 100 L160 150 L190 100 L200 150Z" fill="' + SKIN.stone + '" stroke="' + ink + '" stroke-width="3"/><rect x="30" y="150" width="180" height="14" fill="' + SKIN.stoneDark + '"/>';
}

/** 武器・防具・道具を1行ずつ。道具は3つ持つと長いので、入りきらない分は「…」にする（全部は「持ち物」で見られる） */
function gearLine(m: { weapon: string | null; armor: string | null; items: string[] } | undefined): string
{
    if (!m) return "";
    const n = (k: "weapon" | "armor" | "item", id: string | null): string => gearDef(k, id)?.name ?? "なし";
    return "武器 " + n("weapon", m.weapon) + "<br>防具 " + n("armor", m.armor) + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">道具 ' + (m.items.length ? m.items.map(id => n("item", id)).join("・") : "なし") + "</div>";
}

/** その店のマス（商人・得意な品・並んでいる品） */
const shopTile = (run: Run, ev: PendingEvent): Tile | undefined => ev.at ? run.floor.map.tiles[ev.at[1]]?.[ev.at[0]] : undefined;
const stockOf = (run: Run, ev: PendingEvent): Good[] => shopTile(run, ev)?.stock ?? [];

/** 店の画面に渡すもの。別の店（または別の人の観戦）に移ったら、選んでいるものと知らせを消す */
function shopScene(run: Run, ev: PendingEvent, pl: number): ShopScene
{
    const key = [run.floorIndex, ev.at, pl].join(":");
    if (app.shop?.key !== key) app.shop = { key, pick: null, msg: "" };
    const t = shopTile(run, ev);
    // 名前の分からない商人（新しい版の部屋に入ったときなど）は、1人目として出す
    return { mer: merchantDef(t?.mer) ?? MERCHANTS[0] as MerchantDef, fav: t?.fav, floorIndex: run.floorIndex, stock: t?.stock ?? [], me: run.members[pl] as Member, pick: app.shop.pick, msg: esc(app.shop.msg).replace("よくなじむ！", '<em class="whole">$&</em>'), who: pl === ME ? null : esc(nameOf(pl)), mates: Object.keys(run.members).length - 1 };
}

/** 出来事の画面に出す、その人の体力・デッキの枚数・お金 */
const statsOf = (m: Member | undefined): string[] => ["体力 " + (m?.hp ?? 0) + "／" + maxHpOf(m ?? {}), "デッキ " + (m?.deck.length ?? 0) + " 枚", currencyName + " " + (m?.coin ?? 0)];
/** 宝箱とご褒美の左下に出す欄。仲間がいるときは、ほかの出来事の画面と同じく、上の帯と重なる自分の体力などは出さない（stats＝出すか） */
const statusHtml = (m: Member | undefined, stats: boolean): string => '<div class="panel" style="left:24px;top:326px;width:240px;height:' + (stats ? 82 : 64) + 'px;padding:6px 10px;font-size:12px;line-height:1.4">' + (stats ? statsOf(m).join("　") : '<b style="color:var(--gold);font-weight:400">いまの装備</b>') + "<br>" + gearLine(m) + "</div>";

/** 報酬の画面のキャラ：戦闘の絵（足もとは style.css の .lootme）を広げる倍率・足もとの高さ・広げる前の背の高さ */
const LOOT_HERO = { scale: 1.5, foot: 394, h: 160 } as const;

/** まだ拾っていない物。ルールの上では、勝ったときにもう受け取っている（core の win）。拾うまでは、上の欄と持ち物に出さず、拾ったときに増えて見えるようにする。仲間がいるときは、隠さない（どこまで拾ったかは自分の画面しか知らないので、仲間の画面と数が食い違うため） */
function lootLeft(): { coin: number; relic: string }
{
    const ev = app.run?.ev[ME];
    return ev?.type === "reward" && app.run?.players === 1 ? { coin: app.loot.coin ? 0 : ev.coin ?? 0, relic: app.loot.relic ? "" : ev.relic ?? "" } : { coin: 0, relic: "" };
}

/** まだ拾っていない物を、自分の分から引いた写し（上の帯に出すため。元の挑戦は変えない） */
function beforeLoot(run: Run): Run
{
    const left = lootLeft(), m = run.members[ME];
    return m && (left.coin || left.relic) ? { ...run, members: { ...run.members, [ME]: { ...m, coin: m.coin - left.coin, relics: m.relics.filter(id => id !== left.relic) } } } : run;
}

/** 床に落ちている物1つ。絵と文字の全体が、押す場所になる。x＝中心、top＝押す場所の上のはし、lines＝文字の行数。more は、薄くする（dim）・上に重ねる絵（pic） */
function dropHtml(art: LootArt, act: string, x: number, w: number, top: number, lines: 1 | 2 | 3, text: string, more: { dim?: boolean; pic?: string } = {}): string
{
    const textTop = lines === 3 ? 344 : 350, bottom = lines === 3 ? 408 : 388;
    return '<i class="lootglow' + (art === "relic" ? " rare" : "") + '" style="left:' + x + 'px"></i>' + lootArt(art, x, more.dim ? "dim" : "") + (more.pic ?? "") +
        '<button class="lootdrop" data-act="' + act + '" data-k="' + art + '" style="left:' + (x - w / 2) + "px;top:" + top + "px;width:" + w + "px;height:" + (bottom - top) + "px;padding-top:" + (textTop - top) + 'px">' + text + "</button>";
}

/**
 * 戦いに勝ったあとの、ご褒美の画面（ユーザーが選んだ「床に落ちた物」。見本は Tools/style-samples/reward-look/ の E）。
 * 戦った場所の床に、コイン・レリック・カードが落ちていて、1つずつ押して受け取る。
 * コインとレリックは勝ったときに受け取り済みなので、押し忘れて進んでも失わない。カードは「先へ進む」までえらび直せるように、画面の側で覚えておく（app.loot）。
 */
function rewardHtml(pl: number): string
{
    const run = app.run as Run, ev = run.ev[pl] as PendingEvent, relic = relicDef(ev.relic ?? ""), mates = Object.keys(run.members).length > 1;
    // 仲間の行が左上に並ぶので、人数が多いときは、頭が行にかからない大きさまで小さくする（足もとの位置は同じ）
    const tall = mates ? Math.min(LOOT_HERO.scale, (LOOT_HERO.foot - matesBottom(run)) / LOOT_HERO.h) : LOOT_HERO.scale;
    const base = hud() + '<div class="lootme" style="--big:' + tall.toFixed(2) + '">' + heroHtml(pl) + "</div>";
    if (pl !== ME || app.loot.open) return base + lootCardsHtml(ev, pl);
    const relicX = 442, [coinX, cardX, w] = relic ? [276, 608, 134] : [330, 530, 160];      // レリックが無いときは、2つを真ん中に寄せる
    const pic = (look: "" | "gone"): string => '<div class="lootrelic ' + look + '" style="left:' + (relicX - SIZE.lootArt / 2) + "px;top:" + (RELIC_Y - SIZE.lootArt / 2) + 'px">' + itemArt(relic?.id ?? "", SIZE.lootArt) + "</div>";
    const got = (k: "coin" | "relic", x: number, text: string): string => (app.loot.fx === k ? lootArt(k, x, "gone") + (k === "relic" ? pic("gone") : "") : "") + '<div class="abs loottx" style="left:' + (x - 95) + 'px;top:358px;font-size:13px;color:' + SKIN.sub + '">' + text + "</div>";
    const coin = ev.coin === undefined ? ""                                   // 古いセーブの選びかけには、コインの記録が無い
        : app.loot.coin ? got("coin", coinX, currencyName + " ＋" + ev.coin + " を受け取った") : dropHtml("coin", "take", coinX, w, 280, 1, '<span class="hd">' + currencyName + " <b>＋" + ev.coin + "</b></span>");
    const rare = !relic ? "" : app.loot.relic ? got("relic", relicX, "「" + esc(relic.name) + "」を持った") : dropHtml("relic", "take", relicX, 186, 186, 3, '<span class="hd rare">' + esc(relic.name) + "<small>レア</small></span>" + sayHtml(relic.text), { pic: pic("") });
    const k = app.loot.pick, card = ev.choices[k ?? -1], again = "<br>押すと、えらび直せる";
    const cards = card ? cardHtml(card, k as number, false, { left: cardX - 52, top: 210, act: "lootcards" }) + lootArt("pick", cardX) + '<div class="abs loottx" style="left:' + (cardX - 95) + 'px;top:351px"><span class="hd">これをもらう</span>' + again + "</div>"
        : k !== null ? dropHtml("cards", "lootcards", cardX, w, 240, 2, '<span class="hd">もらわない</span>' + again, { dim: true })
        : dropHtml("cards", "lootcards", cardX, w, 240, 1, '<span class="hd">カードを1枚えらぶ</span>');
    const rest = [ev.coin !== undefined && !app.loot.coin ? currencyName : "", relic && !app.loot.relic ? "レリック" : ""].filter(s => s);      // まだ床にある物
    return base + lootArt("title", 400) + '<div class="abs hd loottt" style="top:78px;font-size:30px">戦いに勝った！</div>' + (ev.extra ? '<div class="abs hd loottt lootex">' + esc(ev.extra) + "</div>" : "") + coin + rare + cards +
        '<button class="btn go" data-act="lootgo" style="left:656px;top:150px;width:132px;height:52px;font-size:18px">先へ進む</button>' +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (rest.length ? "押すと、1つずつ受け取れる。押さずに進んでも、" + rest.join("と") + "は受け取れる。" : k === null ? "カードをえらんで、「先へ進む」。いらないときは「もらわない」も選べる。" : "「先へ進む」で、地図にもどる。") + "</div>";
}

/** ご褒美のカード3枚を、大きく開いた画面。仲間の観戦では、いつもこちらを出す（どこまで拾ったかは、その人の画面だけが知っているため） */
function lootCardsHtml(ev: PendingEvent, pl: number): string
{
    const ro = pl !== ME, relic = relicDef(ev.relic ?? ""), won = (ev.coin === undefined ? "" : "　" + currencyName + " ＋" + ev.coin) + (relic ? "　レリック「" + esc(relic.name) + "」" : "") + (ev.extra ? "　" + esc(ev.extra) : "");
    const dx = Object.keys((app.run as Run).members).length > 1 ? 36 : 0;      // 仲間がいるときは、左の仲間の行にカードがかからないように、全体を右へ寄せる
    return '<div class="lootdim"></div>' + lootArt("title", 400 + dx) + '<div class="abs hd loottt" style="left:' + (200 + dx) + 'px;top:82px;font-size:24px">' + (ro ? esc(nameOf(pl)) + " が選んでいる" : "カードを1枚えらぼう") + "</div>" +
        '<div class="bigs">' + ev.choices.map((c, i) => cardHtml(c, i, !ro && app.loot.pick === i, { left: 140 + dx + i * 186, top: 146, act: ro ? "noop" : "lootpick" })).join("") + "</div>" +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:' + (290 + dx) + 'px;top:360px;width:220px;height:44px;font-size:15px">観戦をやめて地図にもどる</button>' : '<button class="btn" data-act="lootskip" style="left:' + (330 + dx) + 'px;top:360px;width:140px;height:44px">もらわない</button>') +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? esc(nameOf(pl)) + " のご褒美を観戦中（見るだけ）" + (won ? "。手に入れた物：" + won.trim() : "") : app.loot.pick === null ? "選んだカードは、デッキに入る。いらないときは「もらわない」。" : ev.choices[app.loot.pick] ? "いまは、上がって光っているカードを選んでいる。ほかを押すと、えらび直せる。" : "いまは「もらわない」を選んでいる。カードを押すと、えらび直せる。") + "</div>";
}

/** ？イベントの右の板（docs/shared-decisions.md：絵を画面いっぱいに出し、右に文と選択肢を重ねる）。絵は mountEventArt が奥に置く */
const evPanel = (title: string, body: string, foot: string): string => '<div class="evp"><div class="evt">' + esc(title) + "</div>" + body + '<div class="evc">' + foot + "</div></div>";

/** 効果の文を「、」「／」ごとに区切り、長いときは区切りで行を変える（「＋1」だけが次の行に落ちないように） */
const phrases = (text: string): string => esc(text).split(/(?<=[、／])(?<!勝つと、)/).map(t => "<span>" + t + "</span>").join("");

/** 選択肢のボタン。効果も書く。得意なキャラだけの選択肢は、溝の金の灯りと「〇〇だけ」の札で見分ける */
function choiceButton(def: EventDef, c: EventChoice, i: number, m: Member, ro: boolean): string
{
    const why = choiceBlock(m, c), boost = boostFor(m, c);
    return '<button class="btn evb' + (c.who ? " go" : "") + '" data-act="' + (ro ? "noop" : "opt") + '" data-i="' + i + '"' + (why || ro ? " disabled" : "") + "><b>" + esc(c.label) + "</b>" + (c.who ? "<i>" + esc(charDef(c.who)?.name ?? "") + "だけ</i>" : "") +
        "<small>" + phrases(why ?? stepsText(c.steps, luckFor(m, c, def))) + "</small>" + (boost?.steps ? "<small>パッシブで、さらに " + phrases(stepsText(boost.steps)) + "</small>" : "") + "</button>";
}

function mysteryHtml(pl: number): string
{
    const run = app.run as Run, m = run.members[pl] as Member, def = eventDef(run.ev[pl]?.eid), ro = pl !== ME;
    if (!def) return "";
    const say = (def.say ?? []).map(([who, t]) => '<div class="evs"><b>' + esc(charDef(who)?.name ?? "") + "</b>「" + esc(t) + "」</div>").join("");
    const mate = def.chars?.find(c => c !== m.char), hint = ro ? esc(nameOf(pl)) + " が選んでいる所を観戦中（見るだけ）" : mate ? esc(charDef(mate)?.name ?? "") + "と、二人だけの出来事。選ぶのも、もらうのも、それぞれ。" : "どうするか、1つ選ぼう。";
    return hud() + evPanel(def.name, '<div class="evx">' + esc(def.text) + "</div>" + say, choicesFor(def, m).map(x => choiceButton(def, x.c, x.i, m, ro)).join("")) +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:160px;top:' + UNWATCH_TOP + "px;width:246px;height:" + SIZE.minTap + 'px">観戦をやめて地図にもどる</button>' : "") + '<div class="bar evbar">' + hint + "</div>";
}

/** 選んだあとの結果。読み終わったら、本人が押して先へ進む */
function resultHtml(r: EventResult): string
{
    const next = sceneOf(app.run as Run, ME);
    return hud() + evPanel(eventDef(r.id)?.name ?? "", r.story.map(t => '<div class="evx">' + esc(t) + "</div>").join("") + (r.gains.length ? '<div class="evg">' + r.gains.map(t => "<div>" + esc(t) + "</div>").join("") + "</div>" : ""),
        '<button class="btn evb go" data-act="evnext"><b>' + (r.fight ? "戦う" : next === "map" ? "地図にもどる" : "つづける") + "</b></button>") + '<div class="bar evbar">' + (r.fight ? "戦いになった！" : "読み終わったら、ボタンを押そう。") + "</div>";
}

function eventHtml(pl: number = ME): string
{
    const run = app.run as Run, ev = run.ev[pl] as PendingEvent, ro = pl !== ME, party = Object.keys(run.members).length > 1;
    if (ev.type === "shop") return hud() + shopHtml(shopScene(run, ev, pl));
    if (ev.type === "reward") return rewardHtml(pl);
    if (ev.type === "mystery") return mysteryHtml(pl);
    if (ev.type === "chest") return hud() + chestHtml({ cards: chestLoot(run, ev), me: run.members[pl] as Member, who: ro ? esc(nameOf(pl)) : null, party }, statusHtml(run.members[pl], ro || !party));
    if (ev.type === "merge") return hud() + potHtml({ deck: run.members[pl]?.deck ?? [], pick: ro ? [] : app.pot.pick, msg: app.pot.msg, who: ro ? esc(nameOf(pl)) : null, party });
    if (ev.type === "upgrade" || (ev.type === "rest" && !ro && app.up.open))
        return hud() + upgradeHtml({ deck: run.members[pl]?.deck ?? [], pick: ro ? null : app.up.pick, rest: ev.type === "rest", who: ro ? esc(nameOf(pl)) : null, party, more: (run.after[pl] ?? []).filter(e => e.type === "upgrade").length });
    const title = { rest: "休める場所だ", trap: "罠だ！" }[ev.type];
    let body = "", btns = "";
    if (ev.type === "rest")
    {
        body = (run.members[pl]?.hp ?? 0) <= 0 ? "たき火の暖かさで、倒れていた体が動く。" : "たき火の暖かさに、少し気持ちが落ち着く。どうする？";
        btns = '<button class="btn" data-act="heal" style="left:300px;top:220px;width:250px;height:48px">体力を ' + restAmount(run.members[pl] as Run["members"][number]) + ' 回復する</button><button class="btn" ' + (run.members[pl]?.deck.some(c => canUpgrade(c)) ? "" : "disabled ") + 'data-act="up" style="left:300px;top:278px;width:250px;height:48px">' + (run.members[pl]?.deck.some(c => canUpgrade(c)) ? "カードを1枚えらんで、強くする" : "強くできるカードがない") + '</button>' + payHtml(run, pl);
    }
    else
    {
        body = "床に、仕掛けが見える。さあどうする？";
        btns = '<button class="btn" data-act="hit" style="left:300px;top:220px;width:250px;height:48px">走り抜ける（体力－5）</button><button class="btn" data-act="skip" style="left:300px;top:278px;width:250px;height:48px">引き返す（このマスは、あとで）</button>';
    }
    if (ro) btns = "";
    // 仲間がいるときは、左上に仲間の行が入るので、絵を少し小さくして下へ、体力や装備の枠を行の右へ動かす
    const art = party ? { x: 48, y: 218, s: 188 } : { x: 24, y: 80, s: 240 };
    const who = run.members[pl], stats = statsOf(who);
    // 仲間がいるときの枠は幅が狭いので、1つずつ改行する。自分の体力などは上の帯にあるので、観戦している人の分だけ出す
    const info = party ? { at: "left:152px;top:" + SIDE.top + "px;width:132px;height:154px", lh: 1.25, text: '<h4 style="line-height:1.4">' + (ro ? esc(nameOf(pl)) : "いまの装備") + "</h4>" + [...(ro ? stats : []), gearLine(who)].join("<br>") }
        : { at: "left:24px;top:326px;width:240px;height:82px", lh: 1.35, text: stats.join("　") + "<br>" + gearLine(who) };
    return hud() +
        '<svg class="abs" style="left:' + art.x + "px;top:" + art.y + 'px" width="' + art.s + '" height="' + art.s + '" viewBox="0 0 240 240"><rect x="2" y="2" width="236" height="236" rx="8" fill="' + SKIN.dark + '" stroke="' + SKIN.ink + '" stroke-width="2"/>' + pic(ev.type) + "</svg>" +
        '<div class="abs hd" style="left:296px;top:96px;font-size:30px;color:' + SKIN.gold + '">' + title + "</div>" +
        '<div class="abs" style="left:296px;top:150px;width:470px;font-size:15px;line-height:1.7">' + body + "</div>" + btns +
        '<div class="panel" style="' + info.at + ';padding:6px 10px;font-size:12px;line-height:1.4;overflow:hidden">' + info.text + "</div>" +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? esc(nameOf(pl)) + " が選んでいる所を観戦中（見るだけ）" : "選んだら、地図にもどります。") + "</div>" +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:300px;top:' + UNWATCH_TOP + "px;width:250px;height:" + SIZE.minTap + 'px">観戦をやめて地図にもどる</button>' : "");
}

/** 休憩で、コインを払って回復するボタン（パッシブ「投資」を持つ人だけ）。何度でも押せて、休憩は続く */
function payHtml(run: Run, pl: number): string
{
    const m = run.members[pl], d = m?.passives.map(passiveDef).find(x => x?.fx.restPayCoin);
    if (!m || !d) return "";
    return '<button class="btn" ' + (restPay(m) ? "" : "disabled ") + 'data-act="pay" style="left:300px;top:336px;width:250px;height:48px">' + d.fx.restPayCoin + currencyName + "を払って、体力を " + d.fx.restPayHeal + " 回復</button>";
}

/** 持ち物の画面（いつでも開ける。仲間の分も見られる。捨てられるのは、自分のアイテムだけ）。大きさと並びは仮（モックは無い） */
function inventoryHtml(): string
{
    const run = app.run as Run, who = app.invFor, m = run.members[who];
    if (!m) return "";
    if (app.useSel !== null && who === ME)
    {
        const d = gearDef("item", m.items[app.useSel] ?? null);
        const names = [0, 1, 2, 3].filter(q => q !== ME && run.members[q]).map(q => '<button class="btn flow go" data-act="usewho" data-i="' + q + '" style="min-height:0">' + esc(nameOf(q)) + "</button>").join("");
        return '<div class="over" style="background:var(--dark)">' + (d ? itemArt(d.id, SIZE.pickArt) : "") + '<div class="t" style="font-size:30px">' + esc(d?.name ?? "") + '</div><div>' + sayHtml(d?.text) + "だれに使う？</div>" + names + '<button class="btn flow" data-act="usecancel">やめる</button></div>';
    }
    const mine = who === ME;
    const pick = [0, 1, 2, 3].filter(p => run.members[p]).map(p => '<button class="btn flow' + (p === who ? " go" : "") + '" data-act="invwho" data-i="' + p + '">' + (p === ME ? "★" : "") + esc(nameOf(p)) + "</button>").join("");
    const tabs = ["持ち物", "パッシブ　" + m.passives.length + "つ", "デッキ　" + m.deck.length + "枚"].map((t, k) => '<button class="btn flow' + (k === app.invTab ? " go" : "") + '" data-act="invtab" data-i="' + k + '">' + t + "</button>").join("");
    let body: string, worn = "";
    if (app.invTab === 0)
    {
        const left = mine ? lootLeft() : { coin: 0, relic: "" }, relics = m.relics.filter(id => id !== left.relic);      // 床にまだある物は、出さない
        const inBattle = mine && sceneOf(run, ME) === "battle" && !(battleOf(run, ME)?.st[ME]?.done);
        const onMap = mine && sceneOf(run, ME) === "map" && run.floor.step[ME] === "move";
        const rows = m.items.length ? m.items.map((id, i) => { const d = gearDef("item", id); const myTurn = isBattleUse(d?.use) ? inBattle : onMap;
            return '<div style="display:flex;gap:10px;align-items:center;justify-content:center">' + itemArt(id, SIZE.bagArt) + '<span style="width:300px;text-align:left;line-height:1.3"><b>' + esc(d?.name ?? "？") + '</b><small>' + sayHtml(d?.text) + "</small></span>" +
            (mine && d?.use ? '<button class="btn flow' + (myTurn ? " go" : " dim") + '" data-act="use" data-i="' + i + '" style="min-height:0;padding:6px 14px;font-size:13px">使う</button>' : "") +
            (mine ? '<button class="btn flow" data-act="drop" data-i="' + i + '" style="min-height:0;padding:6px 14px;font-size:13px">捨てる</button>' : "") + "</div>"; }).join("") : "<div>アイテムは持っていない。</div>";
        worn = wornHtml(m, "weapon", 8, 157) + wornHtml(m, "armor", 688, 157);      // 中身を上下に動かしても、装備はいつも見えるように、外に置く
        body = "<div>体力 " + hpOf(run, who) + "／" + maxOf(run, who) + "　" + currencyName + " " + (m.coin - left.coin) + "</div>" + (nextFxText(m.next) ? "<div>次の戦いで：" + esc(nextFxText(m.next)) + "</div>" : "") +
            "<div>アイテム（" + m.items.length + "／" + ITEM_MAX + "）" + (relics.length ? "　レリック " + relics.length + "個は、この下に続く" : "") + "</div>" + rows +       // 使うボタンのあるアイテムを、レリックより先に置く（レリックが増えても隠れないように）
            (relics.length ? '<div class="relics">' + relics.map(id => "<div>" + itemArt(id, SIZE.relicBagArt) + "<span><b>" + esc(relicDef(id)?.name ?? "？") + "</b><small>" + sayHtml(relicDef(id)?.text) + "</small></span></div>").join("") + "</div>" : "<div>レリック：まだ無い</div>");
    }
    else if (app.invTab === 1)
    {
        body = "<div>" + esc(charDef(m.char)?.name ?? "") + "の力。階の最初に1つずつ選んだもの。</div>" + (m.passives.length ? m.passives.map((id, i) => { const d = passiveDef(id);
            return '<div style="width:520px;text-align:left;border:2px solid ' + SKIN.gold + ";border-radius:6px;background:" + SKIN.goldBg + ';padding:4px 14px;line-height:1.45"><b class="hd" style="font-size:16px;color:' + SKIN.gold + '">' + (d?.floor ?? i + 1) + " 階　" + esc(d?.name ?? "？") + "</b>" + sayHtml(d?.text) + "</div>"; }).join("") : "<div>まだ選んでいない。</div>");
    }
    else
    {
        const grid = cardGrid(m.deck);
        body = "<div>種類の順に並べている" + (grid.more ? "。下へ動かすと、続きがある" : "") + "</div>" + grid.html;
    }
    // だれの物かは、金のボタンで分かるので、大きな見出しは置かない（変更前は「★自分 の持ち物」。カードを2段見せる高さが要るため）
    return '<div class="over bagview"><div class="tabs">' + pick + '<i></i>' + tabs + "</div>" + worn + '<div class="bag' + (worn ? " mid" : "") + '" data-scroll="bag' + who + "/" + app.invTab + '">' + body + "</div>" +
        '<button class="btn flow go" data-act="invclose">閉じる</button></div>';
}

/** first＝主なボタンの前に置く、もう1つのボタン（あれば、そちらを金色にする） */
function overlay(title: string, text: string, act: string, label: string, first = ""): string
{
    return '<div class="over"><div class="t">' + title + "</div><div>" + text + '</div><div class="menu">' + first + '<button class="btn flow' + (first ? "" : " go") + '" data-act="' + act + '">' + label + "</button></div></div>";
}

function menuHtml(): string
{
    return '<div class="over page"><div class="t" style="font-size:34px">みんなで遊ぶ</div>' +
        '<div>名前：<input id="nm" class="inp" maxlength="12" value="' + esc(app.myName) + '" placeholder="なまえ"></div>' +
        '<div style="display:flex;gap:30px;align-items:center"><div><button class="btn flow go" data-act="create">部屋を作る</button></div><div>または</div>' +
        '<div><input id="cd" class="inp" maxlength="5" value="' + esc(app.code) + '" placeholder="コード5文字" style="width:150px;text-transform:uppercase"> <button class="btn flow" data-act="join">入る</button></div></div>' +
        '<div style="color:' + SKIN.sub + ';font-size:13px;min-height:20px">' + esc(app.status) + '</div><button class="btn flow" data-act="back">もどる</button></div>';
}

function lobbyHtml(): string
{
    const r = app.room as Room;
    const list = app.lobbyNames.map(p => (p.i === app.me ? "★" : "") + esc(p.name) + (p.char ? "（" + esc(charDef(p.char)?.name ?? "") + "）" : "")).join("　／　");
    return '<div class="over page"><div>部屋のコード</div><div class="t" style="font-size:54px;letter-spacing:8px;user-select:text;-webkit-user-select:text">' + esc(r.code) + '</div><button class="btn flow" data-act="copy" style="min-height:36px;padding:6px 16px;font-size:14px">コードをコピー</button>' +
        '<div style="font-size:13px;color:' + SKIN.sub + '">友だちに、このコードを教えてください（4人まで）</div><div>いま：' + list + "</div>" +
        '<div style="color:' + SKIN.sub + ';font-size:13px;min-height:20px">' + esc(app.status) + '</div>' +
        '<div style="display:flex;gap:12px;align-items:center"><button class="btn flow" data-act="leave">やめる</button>' +      // 横に並べる（縦に3つ積むと、下の端からはみ出す）
        (lobbyChar() ? '<button class="btn flow" data-act="chars">キャラを選ぶ</button>' : "") +
        (r.isHost ? '<button class="btn flow go' + (app.lobbyNames.length >= 2 ? "" : " dim") + '" data-act="go">始める（2人から）</button>' : "<div>ホストが始めるのを待っています…</div>") + "</div></div>";
}

function currentScene(): Scene | Exclude<View, "play"> | "result"
{
    if (app.view !== "play") return app.view;
    if (app.run && app.result) return "result";
    return app.run ? sceneOf(app.run, ME) : "title";
}

/** 勝ったあと、敵が倒れるのを見せている間のタイマー。この間は、戦闘の画面のままにする（0＝見せていない） */
let falling = 0;

/** 画面を作り直さずに、体力の棒（hud.ts の hpBar）の長さと数字だけを直す。自分の大きな棒なら、上の帯の数字も（観戦中の大きな棒は、見ている仲間のもの） */
function setBar(e: Element | null, hp: number): void
{
    const bar = e?.querySelector<HTMLElement>("i"), n = e?.querySelector("span"), max = Number(n?.textContent?.split("／")[1]);
    if (!bar || !n || !max) return;
    const now = Math.min(max, Math.max(0, hp));      // 見せている間に、仲間の体力の上限が増えることがある（聖女の奇跡）。棒の上限は、次に作り直すまで前のままなので、「70／65」のように見えないようにする
    bar.style.width = now / max * 100 + "%"; n.textContent = now + "／" + max;
    const top = e?.matches(".big:not(.foe)") && eye() === ME ? stageEl.querySelector(".pl.me .stat b") : null;
    if (top) top.textContent = String(now);
}

/** 見せるのをやめて、いまの状態の画面へ進む */
function endFall(): void { clearTimeout(falling); falling = 0; stageEl.classList.remove("won"); render(); }

const foeBars = (): HTMLElement[] => Array.from(stageEl.querySelectorAll<HTMLElement>(".hp.foe")), ourBars = (): Element[] => Array.from(stageEl.querySelectorAll(".hp:not(.foe)")), barHp = (e: Element): number => parseInt(e.querySelector("span")?.textContent ?? "0", 10), barMax = (e: Element): number => Number(e.querySelector("span")?.textContent?.split("／")[1] ?? 0);
/** その棒が、どの敵のものか。手下のいる敵や、逃げた敵がいると、棒の並びと敵の番号は同じにならない */
const slotOf = (e: HTMLElement): number => Number(e.dataset.slot ?? -1);
let held: { e: Element; to: number; timer: number }[] = [];
/**
 * 体力の棒を、sec 秒後まで、前（old。undefined＝前とは別の敵なので、待たせない）のままにしておく。敵の棒は、攻撃が当たる瞬間に減らす（変更前は、動きだした瞬間に減っていた。長い技では、当たる前に減って見える）。
 * up＝自分と仲間の棒。回復の光が届く瞬間に増やす（変更前は、カードを出した瞬間に増えていた）
 */
function holdBars(bars: readonly Element[], old: readonly (number | undefined)[], sec: number, up = false): void
{
    if (sec <= 0 || old.length !== bars.length) return;
    bars.forEach((e, i) =>
    {
        const from = old[i], to = barHp(e);
        if (from === undefined || (up ? from >= to : from <= to)) return;
        setBar(e, from);
        const one = { e, to, timer: window.setTimeout(() => { held = held.filter(h => h !== one); setBar(e, to); }, sec * 1000) };
        held.push(one);
    });
}
/** 待たせていた体力の棒を、いまの値にする */
function flushBars(): void
{
    const all = held;
    dropBars();
    all.forEach(h => setBar(h.e, h.to));
}
/** 待たせるのをやめる（画面を作り直すとき。新しい棒は、はじめからいまの値になっている） */
function dropBars(): void { held.forEach(h => clearTimeout(h.timer)); held = []; }

/** 勝って、次へ進む所：ふつうの戦いのご褒美か、ボスのあとの画面 */
function wonFight(run: Run): boolean
{
    const sc = sceneOf(run, ME);
    return sc === "event" ? run.ev[ME]?.type === "reward" : run.floor.cleared && (sc === "keep" || sc === "floorclear");
}
/** 敵の体力の棒を、空にする。off 番の敵は、倒れたのではなく、飛んで逃げたので、そのまま */
const emptyBars = (off: readonly number[]): void => foeBars().forEach(e => { if (!off.includes(slotOf(e))) setBar(e, 0); });

/** 最後の敵が、倒れるときにはじけた（ふくれ胞子）。自分の体力も減るので、わけを見せる。hit＝その敵が倒れるまでの秒数、foot＝その敵の足もとの場所 */
function showBoom(run: Run, hit: number, foot: Mark | null): void
{
    if (app.boom === undefined) return;
    const bar = stageEl.querySelector(".bar"), mine = stageEl.querySelector(".hp.big:not(.foe)"), m = run.members[ME], now = m?.hp ?? 0;
    // 戦いの間だけ体力の上限が増えていると（聖女の奇跡・体を張る）、勝ったあとの体力は、もう、ふだんの上限まで下げてある。そのまま出すと、もっと減ったように見えるので、いま見えている数から引く
    const hp = m && mine && now >= maxHpOf(m) ? Math.max(now, barHp(mine) - app.boom) : now;
    tellBoom(stageEl, app.struck, app.boom, hit, foot); app.boom = undefined;
    window.setTimeout(() => { if (falling || foeTurn.length) setBar(stageEl.querySelector(".hp.big:not(.foe)"), hp); }, (hit + NEWS.after + NEWS.boom) * 1000);
    if (bar) bar.textContent = app.msg;
}

/** 最後の敵が倒れるのを見せる。見せる物が無ければ（まだ動く絵の無いボス・「動きを減らす」設定）false。画面を押せば、すぐ進む（onClick） */
function showFall(): boolean
{
    const run = app.run, off = app.fled;
    if (stageEl.dataset.screen !== "battle" || !run) { app.fled = []; return false; }
    if (!app.fx && drawn && wonBack(drawn) && wonFight(run)) return false;      // やり返して勝ったときは、先に敵の攻撃を見せる（showFoeTurn）
    app.fled = [];
    if (!wonFight(run)) return sceneOf(run, ME) !== "battle" && off.length > 0 && showEscape(off);      // 勝っていないのに戦いが終わったのは、残りの敵に逃げられたとき（負けたときは、off が空）
    const beast = !app.fx && beastsCouldWin() ? beastsStrike(stageEl, markOf) : { hit: 0, last: 0, all: 0 };      // 番の終わりの召喚獣の攻撃で、勝った
    flushBars();
    const foot = markOf(app.struck), own = showFx().own, hit = own + beast.last, sec = Math.max(foesFall(hit, off), beast.all), empty = beast.hit || own;
    if (!sec) return false;
    stageEl.querySelector(".ask")?.remove();              // 「ターンを終える？」の聞き返し。毒や召喚獣で、番の終わりに勝ったとき、残っていると、倒れる敵を隠す
    if (empty) window.setTimeout(() => { if (falling) emptyBars(off); }, empty * 1000); else emptyBars(off);      // 体力の棒が空になるのも、当たる瞬間（変更前は、動きだした瞬間）
    showBoom(run, hit, foot);
    stageEl.classList.add("won");                         // 手札・ボタン・敵の次の行動の印を消す（style.css）
    falling = window.setTimeout(endFall, sec * 1000);
    return true;
}

/** 運まかせの、くじを見せている間のタイマー。この間は、カードを出す前の画面のままにする（0＝見せていない） */
let rolling = 0, rollingAt = 0;
/** くじを見せ終わる（または、とばす）。結果の画面へ進む */
function endReel(): void { clearTimeout(rolling); rolling = 0; stageEl.classList.remove("rolling"); stopReel(); render(); }
/** 運まかせのカードを出したら、結果を画面に出す前に、くじを見せる。見せる物が無ければ false。画面を押せば、すぐ進む（onClick） */
function showReel(): boolean
{
    const hit = luck;
    luck = null;
    if (hit === null || stageEl.dataset.screen !== "battle" || app.paused || app.view !== "play") return false;
    const ms = startReel(stageEl, hit);
    if (!ms) return false;
    stageEl.classList.add("rolling");                     // 手札を押せなくする（style.css）
    rollingAt = performance.now(); rolling = window.setTimeout(endReel, ms);
    return true;
}

let drawn: Drawn | null = null;                        // いま画面に描いてある戦い（戦闘の画面でなければ null）
/** 敵のターンを見せている間のタイマー。この間は、前のラウンドの画面のままにする（空＝見せていない） */
let foeTurn: number[] = [], foeTurnAt = 0;
let cut = false;                                       // 敵が動く前に、とばした（次の描画では、敵の動きは出さず、受けたダメージの数字だけを出す）

/** 敵のターンを見せ終わる（または、とばす）。次のラウンドの画面へ進む */
function endFoeTurn(): void { foeTurn.forEach(t => clearTimeout(t)); foeTurn = []; clearTimeout(hurtTimer); stageEl.classList.remove("foeturn", "beastturn", "won", "fled"); render(); }

/**
 * ターンが終わったら、次のラウンドの画面にする前に、「敵のターン」の帯 → 敵の攻撃、の順に見せる。見せる物が無ければ false。画面を押せば、すぐ進む（onClick）。
 * 変更前は、次のラウンドの手札が配られた画面に、敵の攻撃が重なって、どこまでが敵の番か分からなかった
 */
function showFoeTurn(): boolean
{
    const run = app.run, prev = drawn, off = app.fled;
    app.fled = [];
    if (!run || !prev || app.paused || app.view !== "play" || app.inv || app.pile !== null || settingsOpen()) return false;      // 持ち物などを開いて待っている人には、その後ろで見せても見えない
    const who = prev.who;
    if (who !== ME && app.watch !== who) return false;    // 観戦をやめた
    const next = sceneOf(run, who) === "battle" ? battleOf(run, who) : null, hp = next?.hp[who] ?? run.members[who]?.hp ?? 0;
    const won = !next && who === ME && !app.fx && wonFight(run) && wonBack(prev);      // 敵の番に、やり返して勝った
    if (!won && !foeTurnUnseen(prev, next, hp <= 0 || run.status === "lost")) return false;
    prev.foe = next ? next.turn : prev.round + 1;
    if (who === ME && !app.fx) app.bmsg = "";              // 仲間がラウンドを終わらせた：「ほかの人を待っている」を、次のラウンドまで残さない
    const foes = next ? hpsMeanwhile(prev, next) : [], sore = prev.early && foes.length > 0;
    flushBars();
    const hurtFoes = (): void => { foesHurt(foes); foeBars().forEach(e => { const n = foes[slotOf(e)]; if (n !== undefined) setBar(e, n); }); };
    const later = (ms: number, f: () => void): void => void foeTurn.push(window.setTimeout(f, ms));
    foeTurnAt = performance.now();
    cancelHand();                                         // 終えたあとに持ち上げていたカードは、離す（画面を作り直さないので、残ってしまう）
    sweepHand(stageEl);                                   // 手札が捨て札へ飛ぶのは、敵が動く前（変更前は、次のラウンドの画面になってから、敵の攻撃のあとに飛んでいた）
    stageEl.querySelector(".ask")?.remove();              // 「ターンを終える？」の聞き返し
    stageEl.classList.add("foeturn");                     // 手札とボタンを消し、ふちを赤くする（style.css）
    // 召喚獣は、持ち主の番の終わりに動く。先に見せてから、「敵のターン」の帯を出す（いっしょに出すと、帯が霊の動きを隠す）
    const beast = sore ? beastsStrike(stageEl, markOf) : { hit: 0, last: 0, all: 0 }, first = beast.all * 1000;
    const foeSide = (): void => { stageEl.classList.remove("beastturn"); tellTurn("敵のターン", who); showBand(stageEl, "foe", prev.round); };
    if (first) { stageEl.classList.add("beastturn"); tellTurn("召喚獣の番", who); later(first, foeSide); } else foeSide();
    if (sore) later(first ? beast.hit * 1000 : FOE_TURN.sore, hurtFoes);
    later(first + FOE_TURN.strike + (sore && !first ? FOE_TURN.soreMore : 0), () =>
    {
        if (!app.fx && !won && hp < prev.hp) { app.fx = "－" + (prev.hp - hp); app.fxSub = ""; app.fxSide = "me"; app.fxAct = null; }      // 自分の操作で終わったラウンドでなければ、数字は届かない。体力の差を出す
        // 数字が届いていなくても、攻撃された（攻撃する前に出血などで倒れた敵は、数えない）のに体力が減っていなければ、防いでいる
        const from = cameAt(prev, next), took = app.fx ? tookOf() : hp < prev.hp ? "damage" : from.length ? "guard" : "";
        const reply = replyOf(run.members[who]?.char ?? "", prev.ready, next, who, took, hp), { hit, back, fell } = app.fx ? showFx(reply, from, prev.ready.cover).foe : foesStrike(reply, from, prev.ready.cover);
        if (won) { later(Math.max(hit, back) * 1000, () => { stageEl.classList.add("won"); emptyBars(off); showBoom(run, 0, markOf(app.struck)); later(foesFall(0, off) * 1000, endFoeTurn); }); return; }
        if (!sore) later(Math.max(hit, back) * 1000, hurtFoes);      // 反撃などで減った分
        const left = reply === "revive" && hp > 1 ? 0 : hp;          // 倒れてから体力が戻るもの（生き返りの術）は、倒れる間は 0 に見せる。戻った体力は、起き上がる所（endFoeTurn）で出る。先に出すと、体力があるのに倒れて見える
        later(hit * 1000, () =>
        {
            setBar(stageEl.querySelector(".hp.big:not(.foe)"), left);
            for (const p of Object.keys(run.members).map(Number)) setBar(stageEl.querySelector('.pl.mate[data-p="' + p + '"] .hp'), battleOf(run, p)?.hp[p] ?? run.members[p]?.hp ?? 0);
        });
        later(Math.max(Math.max(hit, back) * 1000 + FOE_TURN.after, fell && fell * 1000 + (reply === "fall" ? FOE_TURN.lie : FOE_TURN.rise)), endFoeTurn);
    });
    return true;
}

/** ターン終了のボタンと、下の帯に、いま見せている番を書く。who＝見ている戦いの人（観戦中は「観戦中」の文を残す） */
function tellTurn(text: string, who: number): void
{
    const btn = stageEl.querySelector<HTMLElement>("[data-act=end]"), bar = stageEl.querySelector(".bar");
    if (btn) { btn.className = "btn"; btn.textContent = text; mountStones(stageEl); }
    if (bar && who === ME) bar.textContent = text + "（画面を押すと、とばせる）";
}

/**
 * 残っていた敵（off 番）が、敵の番に飛んで逃げて、戦いが終わった（あばら烏）。「敵のターン」の帯 → 飛んで行く動き、の順に見せてから、次の画面へ進む。
 * 見せないと、ターンを終えたとたんに地図へ変わって、何が起きたか分からない。画面を押せば、すぐ進む（showFoeTurn と同じ。onClick）
 */
function showEscape(off: readonly number[]): boolean
{
    if (!canLeave(off)) return false;
    const later = (ms: number, f: () => void): void => void foeTurn.push(window.setTimeout(f, ms));
    foeTurnAt = performance.now();
    cancelHand(); sweepHand(stageEl); stageEl.querySelector(".ask")?.remove();
    stageEl.classList.add("foeturn"); tellTurn("敵のターン", ME); showBand(stageEl, "foe", drawn?.round ?? 1);
    later(FOE_TURN.strike, () =>
    {
        const bar = stageEl.querySelector(".bar");
        stageEl.classList.add("won", "fled"); tellFled(stageEl, off, foeMark);      // 敵の次の行動の印・ボタンと、敵の体力の棒・名前・札を消す（style.css）
        if (bar) bar.textContent = app.msg;
        later(foesLeave(off) * 1000 + FOE_TURN.guard, endFoeTurn);
    });
    return true;
}

/** 描いた戦いを覚えておき、ラウンドが変わっていたら、だれの番かの帯を出す */
function followRound(b: Battle | null | undefined, who: number): void
{
    if (!b) { drawn = null; spent = -1; hideBand(stageEl); return; }
    if (drawn && drawn.who !== who) spent = -1;            // 観戦から、自分の戦いに移った：見ていた人の分は、数えない
    const side = bandFor(drawn, b, who, ME);
    if (side) showBand(stageEl, side, b.turn, stageEl.querySelector(".bossflash") ? AFTER_BOSS : 0);
    drawn = drawnOf(b, who);
}

let hurtTimer = 0;                                     // 敵の攻撃が当たるまでに、次のカードを出したら、痛がる動きはやめる
/** いま浮かべる数字から、敵の攻撃を防いだか、体力が減ったか。毒や出血だけで減ったときも（act は無い）、前からどおり痛がる */
const tookOf = (): "" | "guard" | "damage" => app.fxAct === "guard" ? "guard" : app.fx.startsWith("－") ? "damage" : "";

/** その仲間たちが、左の何行目にいるか（上から 0。上の帯にいる自分は、数えない） */
const rowAt = (ps: readonly number[]): number[] => { const rows = rowsOf(app.run as Run, ME); return ps.map(p => rows.indexOf(p)).filter(k => k >= 0); };
/** 数字（ダメージ・守りなど）を浮かべ、自分の番の動き（own）か、敵の攻撃を始める。reply・from・cover＝敵の攻撃を受ける動きと、攻撃してくる敵の番号と、かばっている仲間。返すのは、当たるまでの秒数（own＝自分の攻撃。敵に当たらない動きは 0、show＝召喚獣の霊が現れるまで（自分の技の決まる所。獣が出てくる技は、帰るまで。動かなければ null）、sec＝自分の動きの決まる所（回復や守りの技も。体力の棒が増えるのは、この時）、foe＝敵の攻撃） */
function showFx(reply: Reply = tookOf(), from: readonly number[] = [], cover: readonly number[] = []): { own: number; show: number | null; sec: number; foe: Strike }
{
    const e = document.getElementById("fx"), text = app.fx, mine = app.fxSide === "enemy", still = cut, move = own;
    app.fx = ""; cut = false; own = null;
    if (!e) return { own: 0, show: null, sec: 0, foe: NO_STRIKE };
    if (text || move?.name) window.clearTimeout(hurtTimer);
    const who = eye(), fight = app.run ? battleOf(app.run, who) : null, first = move?.foes[0], far = fight && first !== undefined ? aimAt(fight, Math.min(first, foeCount(fight) - 1)) : undefined, sec = move?.name ? playHero(move.name, { at: far, foes: marksOf(move.foes), rows: rowAt(move.gifts) }) : 0, hit = move?.hits ? sec : 0;
    const show = !move?.name ? null : callsBeast(app.run?.members[who]?.char ?? "", move.name) ? Math.max(sec, heroLong(move.name) - BEAST.come) : sec;
    if (!text) return { own: hit, show, sec, foe: NO_STRIKE };      // 数字の無い動き（ボタンで使うパッシブ）
    e.textContent = text; if (app.fxSub) { const sub = document.createElement("small"); sub.textContent = app.fxSub; e.append(sub); }
    const struck = !mine && !still && (text.startsWith("－") || text === "防いだ！"), foe = struck ? foesStrike(reply, from, cover) : NO_STRIKE;      // struck＝敵の攻撃を受けた
    const marks = mine ? marksOf(app.fxFoes) : [], mid = marks.reduce((n, m) => n + m.x, 0) / marks.length;      // 当たった敵の上に出す（何体にも当たったときは、そのまん中）
    const at = marks.length ? { x: Math.min(SIZE.stageW - FIELD.fxW, mid - FIELD.fxW / 2), y: (marks[0] as Mark).foot <= FIELD.many.foot ? FIELD.fxMany : FIELD.fxFoe.y } : mine ? FIELD.fxFoe : Object.keys(app.run?.members ?? {}).length < 2 ? FIELD.fxMe : FIELD.fxMeMates;
    e.style.left = at.x + "px"; e.style.top = at.y + "px"; e.style.animationDelay = (struck ? foe.hit : mine ? hit : 0) + "s";      // 敵に付けた毒などのカードは、カードの名前を自分の所にすぐ出し、敵の印だけを、当たる瞬間に出す
    restart(e);
    return { own: hit, show, sec, foe };
}

/** 敵の攻撃を見せる長さ（始めてからの秒数）。hit＝当たるまで、back＝受けて返した攻撃が、敵に当たるまで（返さなければ 0）、fell＝倒れきるまで（倒れなければ 0） */
interface Strike { hit: number; back: number; fell: number }
const NO_STRIKE: Strike = { hit: 0, back: 0, fell: 0 };
/** 敵に攻撃の動きをさせ、大技なら名前の帯を出す。reply＝当たる瞬間に合わせる、自分のキャラの動き（防ぎきったときは「防いだ！」なので、痛がらない）、from＝攻撃してくる敵の番号（受けて返す技を当てる）、cover＝かばっている仲間 */
function foesStrike(reply: Reply, from: readonly number[] = [], cover: readonly number[] = []): Strike
{
    const take = heroTake(reply === "fall" ? "revive" : reply), foe = foesAttack(take.sec, take.at), call = document.getElementById("call"), hit = Math.max(foe.hit, take.sec);
    if (reply) hurtTimer = window.setTimeout(() => { if (reply === "fall") fallHero(); else playHero(reply, { foes: reply === "special" ? marksOf(from) : [], raid: true, rows: rowAt(cover) }); }, (hit - take.sec) * 1000);
    if (call) { call.textContent = foe.skills.join("・"); if (call.textContent) restart(call); }
    return { hit, back: take.back && hit + take.back, fell: take.hold && hit + take.hold };
}
/** CSS の動きを、始めから動かす（同じ画面で続けて出すときも） */
function restart(e: HTMLElement): void { e.classList.remove("on"); void e.offsetWidth; e.classList.add("on"); }

/** 設定の画面が、ゲームに聞くこと・知らせること */
const settingsHost = {
    // 部屋でキャラを選んでいる間は、挑戦（run）がまだ無いので、部屋の顔ぶれから出す
    party: (): { name: string; color: string }[] => app.view !== "play" && app.room ? app.lobbyNames.map(p => ({ name: p.name, color: SKIN.allies[p.i] ?? SKIN.ink }))
        : Object.keys(app.run?.members ?? {}).map(p => ({ name: nameOf(Number(p)), color: SKIN.allies[Number(p)] ?? SKIN.ink })),
    myName: (): string => app.view !== "play" ? app.lobbyNames.find(p => p.i === ME)?.name ?? "自分" : nameOf(ME),
    playing: (): boolean => app.view === "play",
    quitText: (): string => app.room ? "あなたが抜けると、全員の遊びが止まる。\nここまでは保存されるので、" + (app.room.isHost ? "" : "ホストの") + "「みんなでつづきから」で再開できる。"
        : ["map", "keep", "floorclear", "passive"].includes(sceneOf(app.run as Run, ME)) ? "ここまで保存してある。\nタイトルの「つづきから」で、続きから遊べる。" : "保存してあるのは、このマスに入る前まで。\nタイトルの「つづきから」で、このマスの手前から始まる。",
    quit: (): void => leaveRoom(),
    changed: (key: string): void =>
    {
        if (key === "shake") tryShake();                      // 変えたらすぐ、どうなるかを見せる
        else if (key === "dust") wakeBackdrop();
        else if (key === "se") sfxChanged(true);
        else if (key === "master") { musicChanged(); sfxChanged(prefs.bgm === 0); }      // 音楽が鳴っていれば、それで大きさが分かる
        else if (key.startsWith("bgm") || key === "mute") musicChanged();
        else if (key === "turn") { if (prefs.turn !== TURN.off) flashTurn(); }
        else if (key === "test") render();                    // キャラを選ぶ画面の影と、決めるボタンが変わる
        else if (key === "left" || key === "play" || key === "watch") { app.ready = null; app.noAuto = false; render(); }
    },
};

/** 番の合図：画面のふちが、金色に1回光る。画面を作り直しても消えないように残す（data-keep） */
function flashTurn(): void
{
    stageEl.querySelector(".turnflash")?.remove();
    const e = document.createElement("div");
    e.className = "turnflash"; e.dataset.keep = "1";
    e.addEventListener("animationend", () => e.remove());
    stageEl.append(e);
}

let watched: { who: number; b: Battle } | null = null;      // 観戦している戦いを、前に描いたときの写し
/** 観戦：見ている人がカードを出していたら、自分が出したときと同じ動きと数字を、これから見せる（変更前は、カードだけが飛んで、キャラは立ったままだった） */
function followWatch(b: Battle, who: number): void
{
    const prev = watched?.who === who ? watched.b : null, did = prev && !app.fx ? seenPlay(prev, b, who) : null;
    if (!prev || !did) return;
    const w = wasOf(prev, who, did.act, did.foe);
    app.fx = did.fx.text; app.fxSub = ""; app.fxSide = did.fx.side; app.fxAct = did.fx.act ?? null; app.fxFoes = did.fx.foes ?? [];
    own = ownMove(app.run?.members[who]?.char ?? "", w, b, who, did.fx, b.turn === spent);
    if (own.once) spent = b.turn;
}

let waited = false;      // 直前まで、ほかの人を待っていたか
/** 待ち終わったら知らせ、待ち始めたら（設定がオンなら）観戦を開く */
function followTurn(sc: string): void
{
    const run = app.run;
    if (!run || run.status !== "playing" || app.view !== "play") { waited = false; return; }
    const doing = doingOf(run, ME);
    if (waited && (doing === "move" || doing === "battle") && prefs.turn !== TURN.off && !app.paused) flashTurn();
    waited = doing === "wait";
    const seen = watchable(run, ME);
    if (!seen.length) app.noAuto = false;
    // メモを書いている途中や、自分で観戦を閉じたあとは、勝手に切りかえない
    if (prefs.watch && sc === "map" && app.watch === null && !app.noAuto && app.memo === null && !app.inv) app.watch = seen[0] ?? null;
}

function render(): void
{
    trackUnlocks();      // 演出の途中で return しても、数えは先に足す
    const rewardOf = (p: number): boolean => app.run?.ev[p]?.type === "reward";
    if (!rewardOf(ME)) app.loot = freshLoot();
    if (app.run?.ev[ME]?.type !== "merge") app.pot = { pick: [], msg: "" };
    if (!["rest", "upgrade"].includes(app.run?.ev[ME]?.type ?? "")) app.up = { open: false, pick: null };
    if (falling) { if (app.paused || app.view !== "play") endFall(); return; }
    if (foeTurn.length) { if (app.paused || app.view !== "play") endFoeTurn(); return; }
    if (rolling) { if (app.paused || app.view !== "play") endReel(); return; }
    if (showReel() || showFall() || showFoeTurn()) return;
    const sc = currentScene();
    if (sc !== "battle") { app.ready = null; app.askEnd = false; if (app.watch === null) app.pile = null; }
    // 設定は、挑戦の間と、キャラを選ぶ画面で開ける。画面が入れ替わったら閉じる（ボタンの並びが違うので）
    if (settingsOpen() && (sc === "end" || app.paused || (app.view !== "play" && app.view !== "chars") || settingsPlaying() !== (app.view === "play"))) closeSettings();
    followTurn(sc);
    stageEl.dataset.screen = sc;
    let h = "", art: string | null = null;           // art：奥に絵を出す ？イベント
    if (sc === "title") h = titleHtml(readSave(), readMp(), SHORTCUT ? "確認用：2階から始まる　" : "");
    else if (sc === "guide") h = guideHtml((c, left, top) => cardHtml(c, -1, false, { left, top, act: "noop" }));
    else if (sc === "credits") h = creditsHtml();
    else if (sc === "menu") h = menuHtml();
    else if (sc === "lobby") h = lobbyHtml();
    else if (sc === "chars") h = charSelectHtml(app.char, app.room ? app.lobbyNames : [], ME, app.status, prefs.test, unlocks) + (app.chrPas ? charPassivesHtml(app.char) : "");
    else if (sc === "result") { h = resultHtml(app.result as EventResult); art = (app.result as EventResult).id; }
    else if (sc === "map")
    {
        const run = app.run as Run;
        if (app.watch !== null && watchable(run, ME).includes(app.watch)) { const fights = sceneOf(run, app.watch) === "battle"; h = fights ? battleHtml(app.watch) : eventHtml(app.watch); art = fights ? null : run.ev[app.watch]?.eid ?? null; }
        else { app.watch = null; h = mapHtml(); }
    }
    else if (sc === "battle") h = battleHtml();
    else if (sc === "event") { h = eventHtml(); art = (app.run as Run).ev[ME]?.eid ?? null; }
    else if (sc === "passive") h = passiveHtml();
    else if (sc === "keep") { const run = app.run as Run; h = hud() + keepHtml(run.keep[ME] ?? [], app.keep, Object.keys(run.members).length > 1); }
    else if (sc === "floorclear")
    {
        const run = app.run as Run, waiting = run.ready.includes(ME);
        h = mapHtml() + overlay("勝利！", run.floorIndex + 1 + " 階のボス「" + esc(bossSpec(run).name) + "」を倒した！" + (waiting ? "<br>ほかの人を待っている…" : ""), "next", waiting ? "待っている…" : "次の階へ");
    }
    else
    {
        const won = (app.run as Run).status === "won";
        const again = app.room ? "" : '<button class="btn flow go" data-act="again">もう一度</button>';      // 仲間と遊んだあとは、部屋から始めなおす
        h = overlay(won ? "クリア！" : "全滅…", won ? "3つの階をぬけて、大ボスを倒した。" : "体力が0になった。", "leave", "タイトルへ", again);
    }
    if (app.run && app.view === "play" && app.run.floor.bossFinder !== null && app.bossAnnounced !== app.run.floorIndex) { app.bossAnnounced = app.run.floorIndex; h += '<div class="bossflash"><div>ボス発見！<small>' + esc(bossSpec(app.run).name) + "</small></div></div>"; }
    if (app.run && app.run.floor.bossFinder === null) app.bossAnnounced = -1;
    if (app.inv && app.run && app.view === "play") h += inventoryHtml();
    if (app.look && app.run && app.view === "play" && (app.inv || sc === "event" || app.watch !== null)) h += lookHtml(app.look.kind, app.look.id, app.look.sid);
    else app.look = null;                       // 開いていた画面が閉じたら、いっしょに閉じる
    if (app.ask) h = askHtml(app.ask, readSave(), readMp());      // 重ねずに入れ替える（後ろの文字が透けると、大事な文が読みにくい）
    if (app.paused) h += overlay("止まった", esc(app.paused), "leave", "タイトルへ");
    const inBattle = sc === "battle" || (sc === "map" && app.watch !== null && sceneOf(app.run as Run, app.watch) === "battle");      // 仲間の戦いの観戦も、同じ背景
    const seen = app.watch !== null && sc === "map" ? app.watch : ME, found = sc === "event" || (sc === "map" && app.watch !== null) ? app.run?.ev[seen]?.type : undefined;
    const inShop = found === "shop", inChest = found === "chest", inLoot = found === "reward";      // 店・宝箱・ご褒美（戦った場所に落ちている）は、戦闘と同じ階の床に置く
    stageEl.toggleAttribute("data-loot", inLoot);
    playMusic(trackOf(sc, inBattle, inShop));
    if (!inBattle) app.pile = null;
    const bars = new Map(foeBars().map(e => [slotOf(e), [barHp(e), barMax(e)] as const])), ours = ourBars().map(barHp);      // いま見えている体力（攻撃が当たる・回復が届くまで、このままにする）
    const before = (e: HTMLElement): number | undefined => { const [hp, max] = bars.get(slotOf(e)) ?? []; return max === barMax(e) ? hp : undefined; };      // 分かれた・くっついた・起き上がった敵は、体力の上限が変わっている。前の体力を入れると「78／39」のようになる
    dropBars();
    const old = stageEl.querySelector<HTMLElement>("[data-scroll]"), at = old?.scrollTop ?? 0;      // 仲間が動くたびに作り直すので、読んでいた所を覚えておく
    setStage(stageEl, h, inBattle || inShop || inChest || inLoot || sc === "passive" || sc === "keep" ? (app.run as Run).floorIndex : sc === "chars" ? 0 : app.view === "play" ? null : "title", inShop ? "shop" : inChest ? "chest" : "battle");      // キャラ選択の背景は、1階（最初に行く所）
    mountEventArt(stageEl, art, app.run?.floorIndex ?? 0);
    if (sc === "chars") { preloadHeroes(canPick(app.char, prefs.test, unlocks.done) ? app.char : defaultChar(0), PLAYABLE.map(c => c.id)); CHARACTERS.forEach(c => { preloadStand(c.id); if (canPick(c.id, prefs.test, unlocks.done)) preloadCardArt(ownCards(c.id)); }); }      // 切り替えたときに、待たせない
    const bag = at ? stageEl.querySelector<HTMLElement>("[data-scroll]") : null;
    if (bag && bag.dataset.scroll === old?.dataset.scroll) bag.scrollTop = at;
    if (app.run) { preloadBackdrop(app.run.floorIndex); preloadFoes(app.run.floorIndex, bossSpec(app.run).id); preloadItems(); preloadGear(); preloadShops(app.run.floorIndex); }
    if (sc === "map" && app.run) prepareArt(Object.keys(app.run.members).length - 1);
    if (app.run) for (const row of app.run.floor.map.tiles) for (const t of row) if (t.eid && !t.done?.includes(ME)) preloadEventArt(t.eid, app.run.floorIndex);      // 仲間が先に踏んだマスは、次に自分が踏むと、同じイベントが起きる
    const mine = app.run?.members[ME];
    if (sc === "chars") preloadCrests(passiveOptions(app.char, 1).map(d => d.id));
    if (mine && app.run) preloadCrests(passiveOptions(mine.char, app.run.floorIndex + 2).map(d => d.id));      // 次の階のはじめに選ぶ分（最後の階では空）
    if (mine) { preloadHero(mine.char); preloadCardArt([...mine.deck, junkCard()]); preloadBeasts(mine.deck); if (mine.deck.some(c => hasReel(c.id))) preloadReel(); }      // じゃまな札は、敵が戦いの途中でまぜる
    const loot = app.run?.ev[ME];
    if (loot?.type === "reward") preloadCardArt(loot.choices);      // ご褒美のカードは、開いた瞬間に絵が抜けて見えないように、床を見ている間に読んでおく
    mountHero();
    mountStones(stageEl);
    mountMap(mapScene);
    mountNotes();
    const run = app.run, shop = inShop ? run?.ev[seen] : null;
    mountShopFx(stageEl, run && shop && app.shop ? takeShelf(app.shop.key, stockOf(run, shop), run.members, shopTile(run, shop)?.fav) : null, seen, run?.members ?? {});
    mountLoot(stageEl);
    app.loot.fx = null;
    const fight = inBattle ? battleOf(app.run as Run, seen) : null, guest = fight && seen !== ME;
    if (guest) followWatch(fight, seen);
    watched = guest ? { who: seen, b: structuredClone(fight) } : null;
    const { own: hit, show, sec } = showFx();      // hit＝自分の攻撃が当たるまで（数字とダメージの動きは、当たる瞬間に出す）
    mountFoes(hit); holdBars(foeBars(), foeBars().map(before), hit); holdBars(ourBars(), ours, sec, true);
    mountBeasts(stageEl, fight, seen, show, p => ownBeasts(app.run?.members[p]?.char ?? ""));
    followRound(fight, seen);
    mountNews(stageEl, fight, seen, seen + (fight?.kind ?? "") + app.run?.floorIndex, Math.max(hit, stageEl.querySelector(".turnband") ? NEWS.band : 0), markOf, callOf);
    if (mountBattleFx(stageEl, fight, seen, hit)) document.getElementById("fx")?.classList.remove("on");      // 合成の数字は、合成の動きの中で大きく出す
    mountHandFx(stageEl, fight, seen);
    mountHand();
}

// ---------- 部屋（仲間と遊ぶ） ----------
function loadName(): void { try { app.myName = localStorage.getItem(NAME_KEY) ?? ""; } catch { app.myName = ""; } }
function myNameOrDefault(): string
{
    const n = app.myName.trim() || "なまえ";
    try { localStorage.setItem(NAME_KEY, app.myName.trim()); } catch { /* 何もしない */ }
    return n;
}

function roomEvents(resumeRun: Run | null)
{
    return {
        onLobby: (players: LobbyPlayer[], you: number) => { app.lobbyNames = players; app.me = ME = you; answered(); if (app.view !== "chars") app.view = "lobby"; render(); },
        onStatus: (t: string) => { app.status = t; render(); },
        onStart: () =>
        {
            const room = app.room as Room;
            app.result = null; app.names = []; app.lobbyNames.forEach(p => { app.names[p.i] = p.name; });
            if (room.isHost)
            {
                const chars: (string | undefined)[] = []; app.lobbyNames.forEach(p => { chars[p.i] = p.char; });
                const run = tag(resumeRun ?? freshRun(app.lobbyNames.length, chars));
                app.run = run; app.view = "play"; app.me = ME = 0; app.paused = null;
                app.log = resumeRun ? ["続きから始めた。"] : enterLog("迷宮に入った。みんなで1マスずつ進もう。"); app.msg = "進みたいマスを押してください（光っているマス）";
                saveMp(); room.publish(run); render();
            }
            else { app.view = "play"; app.paused = null; app.run = null; render(); }
        },
        onAct: (p: number, a: Action) =>
        {
            const run = app.run; if (!run || app.paused) return;
            const r = applyAction(run, p, a);
            saveMp();
            (app.room as Room).publish(run, p, r.ok ? r.note : { msg: r.reason });
            render();
        },
        onState,
        onPause: (text: string) => { app.paused = text; render(); },
    };
}

/** 部屋のコードをコピーする。クリップボードが使えない環境では、選択して手でコピーできるよう知らせる */
function copyCode(): void
{
    const code = app.room?.code; if (!code) return;
    const done = (ok: boolean): void => { app.status = ok ? "コードをコピーした。友だちに送ろう（" + code + "）" : "コピーできなかった。コードを長押しして、コピーしてください"; render(); };
    if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(code).then(() => done(true), () => done(false)); return; }
    try { const t = document.createElement("textarea"); t.value = code; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); done(ok); } catch { done(false); }
}

function leaveRoom(): void
{
    asked = null;
    app.room?.close(); app.room = null; app.run = null; app.result = null; app.view = "title"; app.paused = null; app.status = ""; app.lobbyNames = []; app.names = []; app.me = ME = 0; pendingBefore = "map";
    app.inv = false; app.memo = null; app.pickTile = null; app.pickWith = undefined; app.useSel = null; app.watch = null; app.noAuto = false;      // 次に遊ぶときに、前の画面の途中を持ちこさない
    render();
}

function onClick(ev: Event): void
{
    if (rolling) { if (performance.now() - rollingAt >= REEL.guard) endReel(); return; }      // くじを、とばす
    if (falling) { endFall(); return; }                   // 敵が倒れるのを、とばす
    const t = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null, tip = app.tip;
    if (foeTurn.length)                                   // 敵のターンを、とばす。「観戦をやめる」だけは、そのまま効かせる
    {
        const quit = t?.dataset.act === "unwatch";
        if (!quit && performance.now() - foeTurnAt < FOE_TURN.guard) return;
        cut = app.fx !== ""; endFoeTurn();
        if (!quit) return;
    }
    app.tip = null;                                       // 敵の説明は、どこを押しても閉じる
    if (!t) { if (tip !== null) render(); return; }
    const a = t.dataset.act as string, i = Number(t.dataset.i ?? -1);
    if (a === "menu") { loadName(); app.status = ""; app.view = "menu"; render(); }
    else if (a === "back") { app.view = "title"; render(); }
    else if (a === "guide" || a === "credits") { app.view = a; render(); }
    else if (a === "askno") { app.ask = null; render(); }
    else if (a === "create" && readMp()) { app.ask = "create"; render(); }
    else if (a === "create" || a === "createyes") { app.ask = null; app.status = "部屋を作っている…"; app.room = createRoom(myNameOrDefault(), roomEvents(null)); app.view = "lobby"; app.lobbyNames = []; render(); }
    else if (a === "join")
    {
        const code = app.code.trim();
        if (code.length < 5) { app.status = "コードは5文字です"; render(); return; }
        app.status = "部屋に入っている…"; app.room = joinRoom(code, myNameOrDefault(), roomEvents(null)); app.view = "lobby"; app.lobbyNames = []; render();
    }
    else if (a === "go") { if (!app.room?.start()) { app.status = "2人以上そろってから、始められます"; render(); } }
    else if (a === "watch") { app.watch = i; render(); }
    else if (a === "shoppick" && app.shop) { app.shop.pick = { side: "buy", sid: t.dataset.sid ?? "" }; app.shop.msg = ""; render(); }
    else if (a === "shopbag" && app.shop) { app.shop.pick = { side: "sell", slot: t.dataset.slot as GearKind, i }; app.shop.msg = ""; render(); }
    else if (a === "opt") dispatch({ t: "event", c: "opt", i });
    else if (a === "evnext") { app.result = null; render(); }
    else if (a === "carry") dispatch({ t: "carry", to: i });
    else if (a === "putdown") dispatch({ t: "putdown" });
    else if (a === "entershop") dispatch({ t: "shop" });
    else if (a === "inv") { app.inv = true; app.invFor = i >= 0 ? i : ME; app.invTab = 0; render(); }
    else if (a === "use")
    {
        const run = app.run as Run, d = gearDef("item", run.members[ME]?.items[i] ?? null);
        if (!d?.use) return;
        if (isBattleUse(d.use)) { app.inv = false; dispatch({ t: "use", i }); return; }
        if (d.use === "move" || d.use === "jump" || d.use === "warpSeen") { app.pickTile = i; app.inv = false; app.msg = "行き先のマスを押そう（光っているマス）"; render(); }
        else if (d.use === "gatherOne" || d.use === "swap" || d.use === "healOne" || d.use === "giveCoin" || d.use === "moveWith") { app.useSel = i; render(); }
        else { app.inv = false; dispatch({ t: "use", i }); }
    }
    else if (a === "usewho")
    {
        const k = app.useSel; app.useSel = null; app.inv = false;
        if (k === null) return;
        const run = app.run as Run;
        if (gearDef("item", run.members[ME]?.items[k] ?? null)?.use === "moveWith") { app.pickTile = k; app.pickWith = i; app.msg = "行き先のマスを押そう（光っているマス。仲間もいっしょに行く）"; render(); }
        else dispatch({ t: "use", i: k, to: i });
    }
    else if (a === "usecancel") { app.useSel = null; app.pickTile = null; app.pickWith = undefined; render(); }
    else if (a === "invwho") { app.invFor = i; render(); }
    else if (a === "invtab") { app.invTab = i; render(); }
    else if (a === "invclose") { app.inv = false; app.look = null; render(); }
    else if (a === "drop") dispatch({ t: "drop", i });
    else if (a === "unwatch") { app.watch = null; app.noAuto = true; render(); }
    else if (a === "noop") { /* 観戦中は、見るだけ */ }
    else if (a === "copy") copyCode();
    else if (a === "leave") leaveRoom();
    else if (a === "mpresume")
    {
        const m = readMp(); if (!m) return;
        app.myName = m.names[0] ?? "ホスト"; app.status = "部屋を作っている…"; app.lobbyNames = [];
        app.room = createRoom(app.myName, roomEvents(m.run), m.names);
        app.view = "lobby"; render();
    }
    else if (a === "new" && readSave()) { app.ask = "new"; render(); }
    else if (a === "new" || a === "newyes" || a === "again") { app.ask = null; chooseSolo(); }      // 前の続きは、キャラを決めて始めるとき（charok）に消す
    else if (a === "resume") { const r = readSave(); if (r) resume(r); else chooseSolo(); }
    else if (a === "chars") { app.char = lobbyChar() ?? app.char; app.chrPas = false; app.view = "chars"; render(); }
    else if (a === "chrpas" || a === "chrpasclose") { app.chrPas = a === "chrpas"; render(); }
    else if (a === "char") { app.char = t.dataset.id ?? app.char; render(); }
    else if (a === "charback") { app.view = app.room ? "lobby" : "title"; render(); }
    else if (a === "charok") { if (!canPick(app.char, prefs.test, unlocks.done)) return; if (app.room) { app.view = "lobby"; asked = app.char; app.room.pick(app.char); render(); } else { clearSave(); newGame(); } }
    else if (a === "next") dispatch({ t: "next" });
    else if (a === "memomode") { app.memo = app.memo ? null : "danger"; render(); }
    else if (a === "memomark") { app.memo = t.dataset.m ?? "danger"; render(); }
    else if (a === "tile") { const x = Number(t.dataset.x), y = Number(t.dataset.y); if (app.memo) { const cur = (app.run as Run).floor.memos?.[x + "," + y]?.[ME]; dispatch({ t: "memo", x, y, m: app.memo === "clear" || cur === app.memo ? null : app.memo }); return; } if (app.pickTile !== null) dispatch({ t: "use", i: app.pickTile, x, y, ...(app.pickWith === undefined ? {} : { to: app.pickWith }) }); else dispatch({ t: "move", x, y }); }
    else if (a === "foe")
    {
        const b = battleOf(app.run as Run, ME), note = b ? ailsText(foeSt(b, i)) : "";      // 狙うついでに、付いているマークの意味を、下の帯で説明する
        app.target = i; if (b && note) app.bmsg = foeHp(b, i).name + "　" + note;
        if (b && pickFoe(b, i) !== i && foeHp(b, i).hp > 0) app.bmsg = WALL_NOTE;      // 通せんぼする敵がいて、ねらえない
        if ((ev as PointerEvent).pointerType !== "mouse" && tip !== i) app.tip = i;      // 指なら、押すたびに「次の行動」の説明を出し入れする
        render();
    }
    else if (a === "card") onCard(i);
    else if (a === "tool") dispatch({ t: "pick", i, k: Number(t.dataset.k) });
    else if (a === "merge") onMerge();
    else if (a === "mergeok") mergeNow();
    else if (a === "end") { if (asksBeforeEnd()) { app.askEnd = true; render(); } else dispatch({ t: "end" }); }
    else if (a === "endyes") dispatch({ t: "end" });
    else if (a === "endno") { app.askEnd = false; render(); }
    else if (a === "set") openSettings(stageEl, settingsHost);
    else if (a === "pile") { app.pile = i; render(); }
    else if (a === "pileclose") { app.pile = null; render(); }
    else if (a === "deck") { app.inv = true; app.invFor = ME; app.invTab = 2; render(); }      // 持ち物の画面の「デッキ」を開く（変更前は window.alert）
    else if (a === "pas") { const id = t.dataset.id ?? null; if (id !== app.pas) { app.pas = id; app.pasAt = performance.now(); render(); } }
    else if (a === "pasok") { if (app.pas) dispatch({ t: "passive", id: app.pas }); }
    else if (a === "skill") dispatch({ t: "skill", k: t.dataset.k as ActiveFx });
    else if (a === "pay") dispatch({ t: "event", c: "pay" });
    else if (a === "pick") dispatch({ t: "event", c: "pick", i });
    else if (a === "sell" || a === "buy")
    {
        // 先に品書きを閉じる。仲間（ゲスト）は、ホストの返事が来るまで画面が変わらないので、続けて押すと、次の荷物まで売ってしまう
        app.look = null;
        if (app.shop) { app.shop.pick = null; app.shop.msg = "取引中…"; render(); }
        dispatch(a === "buy" ? { t: "buy", sid: String(t.dataset.sid ?? "") } : { t: "sell", slot: t.dataset.slot as GearKind, i });
    }
    else if (a === "shopout") { app.shop = null; dispatch({ t: "event", c: "leave" }); }
    else if (a === "take") { const k = t.dataset.k === "relic" ? "relic" : "coin"; app.loot[k] = true; app.loot.fx = k; render(); }
    else if (a === "lootcards") { app.loot.open = true; render(); }
    else if (a === "lootpick" || a === "lootskip") { app.loot.pick = a === "lootpick" ? i : -1; app.loot.open = false; render(); }
    else if (a === "lootgo")
    {
        const k = app.loot.pick;
        if (k === null) { app.loot.open = true; render(); }      // カードを選び忘れたまま進まないように、先に選んでもらう
        else dispatch(k < 0 ? { t: "event", c: "skip" } : { t: "event", c: "pick", i: k });
    }
    else if (a === "look") { app.look = { kind: t.dataset.slot as "weapon" | "armor", id: String(t.dataset.id ?? ""), sid: t.dataset.sid ?? null }; render(); }
    else if (a === "lookclose") { app.look = null; render(); }
    else if (a === "potpick") { app.pot = potPick(app.run?.members[ME]?.deck ?? [], app.pot.pick, i); render(); }
    else if (a === "keeppick") { app.keep = app.keep === i ? null : i; render(); }
    else if (a === "keepok") { if (app.keep !== null) dispatch({ t: "keep", i: app.keep }); }
    else if (a === "keepno") dispatch({ t: "keep", i: null });
    else if (a === "potok") { const [x, y] = app.pot.pick; app.pot = { pick: [], msg: "" }; if (x !== undefined && y !== undefined) dispatch({ t: "event", c: "merge", i: x, j: y }); }
    else if (a === "up") { app.up = { open: true, pick: null }; render(); }      // 選ぶ画面を開くだけ。決めるのは upok
    else if (a === "upclose") { app.up = { open: false, pick: null }; render(); }
    else if (a === "uppick") { app.up.pick = i; render(); }
    else if (a === "upok") { app.up = { open: false, pick: null }; dispatch({ t: "event", c: "up", i }); }
    else if (a === "heal" || a === "hit" || a === "skip") dispatch({ t: "event", c: a });
}

function fit(): void
{
    const sc = Math.min(innerWidth / SIZE.stageW, innerHeight / SIZE.stageH);
    stageEl.style.transform = "scale(" + sc + ")";
    rotEl.style.display = innerHeight > innerWidth ? "block" : "none";
}

/** Esc：いちばん手前に開いている物を閉じる。何も開いていなければ、設定を開く */
function onEsc(): void
{
    if (rolling) { endReel(); return; }                                    // くじを、とばす（設定を開くと、その上にくじが重なる）
    if (cancelHand()) return;                                               // 持ち上げているカードを、手札に戻す
    if (app.view === "chars" && app.chrPas) { app.chrPas = false; render(); return; }
    if (app.view === "chars") { if (settingsOpen()) escSettings(); else if (!app.paused) openSettings(stageEl, settingsHost); return; }
    if (app.view !== "play" || !app.run || app.run.status !== "playing" || app.paused) return;
    if (settingsOpen()) escSettings();
    else if (app.askEnd) { app.askEnd = false; render(); }
    else if (app.look) { app.look = null; render(); }                       // 持ち物や店の上に重なっているので、先に閉じる
    else if (app.inv) { app.inv = false; app.useSel = null; render(); }
    else if (app.pile !== null) { app.pile = null; render(); }
    else openSettings(stageEl, settingsHost);
}

export function start(stage: HTMLElement, rot: HTMLElement): void
{
    stageEl = stage; rotEl = rot;
    loadPrefs(stage);
    startMusic();
    startSfx();
    addEventListener("keydown", e => { if (e.key === "Escape" && !e.repeat) onEsc(); });
    initHand(stage, handHost);
    stage.addEventListener("click", onClick);
    stage.addEventListener("input", e =>
    {
        const t = e.target as HTMLInputElement;
        if (t.id === "nm") app.myName = t.value; else if (t.id === "cd") app.code = t.value.toUpperCase();
    });
    addEventListener("resize", fit);
    render(); fit();
}
