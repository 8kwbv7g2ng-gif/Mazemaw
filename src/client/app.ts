// 画面（ブラウザ）側：地図・戦闘・イベントの画面と、操作。ルールは src/core にあり、ここは表示と入力だけにする。
// ひとり用と、仲間との通信（部屋を作った人＝ホストがルールを動かし、状態を全員に配る）の、両方をここで扱う。
import {
    cardKind, cardDef, rarityOf, RARITY_NAMES, effDef, Battle, foeCount, foeHp, foeSt, intentOf, liveFoes, pickFoe, MEMO_MARKS, eventDef, choiceBlock, priceFor, relicDef, isBattleUse, itemTargets, gearDef, sellPrice, ITEM_MAX, GearDef, pressureNote, currencyName, Action, Note, Card, chestLoot, watchable, MAX_FLOOR, PendingEvent, Run, Scene, applyAction, battleOf, intent, moves, newRun, parseSave, sceneOf, serialize, visible, alive, shown, isDoneFor,
    ActiveFx, PassiveDef, activesOf, atkBonus, cardCost, charDef, grdBonus, maxHpIn, maxHpOf, nextAtkOf, passiveDef, passiveOptions, pendingFloor, picking, previewHit, restAmount, restPay, summonAtk,
} from "../core";
import { SKIN, SIZE } from "./skin";
import { preloadBackdrop, setStage } from "./backdrop";
import { hasHero, mountHero, playHero, preloadHero } from "./hero";
import { gearArt, preloadGear } from "./gearart";
import { itemArt, preloadItems } from "./itemart";
import { LootArt, RELIC_Y, lootArt, mountLoot } from "./loot";
import { mapShape, ringKind } from "./mapshape";
import { MapScene, mountMap, pawn, roomRing } from "./mapview";
import { arrowMark, markSvg, pawnMark, scrap } from "./marks";
import { Room, createRoom, joinRoom } from "./net";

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

interface App
{
    run: Run | null;
    view: "title" | "menu" | "lobby" | "play";
    me: number;                   // 自分の番号（ひとり用・ホストは0）
    names: string[];              // 全員の名前（ひとり用は空）
    room: Room | null;            // 仲間と遊ぶときの部屋
    lobbyNames: { i: number; name: string }[];
    status: string;               // 部屋の画面のひとこと
    paused: string | null;        // 通信が切れて止まったときの理由
    flashBoss: boolean;           // ボスが見つかった瞬間の演出を、次の描画で出す
    bossAnnounced: number;        // 演出を出した階（-1 = まだ）
    watch: number | null;         // 観戦している相手（待っている間だけ）
    myName: string;
    code: string;                 // 部屋のコードの入力欄
    msg: string;
    log: string[];
    mergeMode: boolean;
    target: number;               // 戦闘で狙う敵（敵が複数のとき）
    sel: number[];
    bmsg: string;
    shopTab: number;              // 商人の画面の段（0 カード／1 武器・防具／2 アイテム）
    inv: boolean;                 // 持ち物の画面を開いているか
    invFor: number;               // 持ち物の画面で見ている人（自分か、仲間）
    pickWith: number | undefined; // 道連れの靴：いっしょに行く仲間
    memo: string | null;          // 地図のメモを書くモード（null＝書かない／safe・danger・fight・clear）
    pickTile: number | null;      // 風の靴の行き先を選んでいる（アイテムの番号）
    useSel: number | null;        // 仲間を指名するアイテムを選んでいる（アイテムの番号）
    invTab: number;               // 持ち物の画面の段（0 持ち物／1 パッシブ／2 デッキ）
    pas: string | null;           // パッシブを選ぶ画面で、いま選びかけているもの（「これにする」を押すと決まる）
    loot: Loot;
    fx: string;
    fxSide: "me" | "enemy";
}

const SAVE_KEY = "mazemaw-save";
const SAVE_MP = "mazemaw-save-mp";
const NAME_KEY = "mazemaw-name";
let ME = 0;
const app: App = { run: null, view: "title", me: 0, names: [], room: null, lobbyNames: [], status: "", paused: null, flashBoss: false, bossAnnounced: -1, watch: null, myName: "", code: "", msg: "", log: [], mergeMode: false, target: 0, sel: [], bmsg: "", loot: freshLoot(), fx: "", fxSide: "enemy", shopTab: 0, inv: false, memo: null, invFor: 0, invTab: 0, pickTile: null, pickWith: undefined, useSel: null, pas: null };
let stageEl: HTMLElement, rotEl: HTMLElement;

const TILE_BG: Record<string, string> = { fight: SKIN.tileFight, chest: SKIN.tileChest, rest: SKIN.tileRest, trap: SKIN.tileTrap, mystery: SKIN.tileMystery, shop: SKIN.tileShop };
const TILE_MARK: Record<string, string> = { fight: "敵", chest: "箱", rest: "憩", trap: "罠", mystery: "謎", shop: "商", boss: "主", empty: "", start: "" };

// ---------- 保存 ----------
function readSave(): Run | null
{
    try { const t = localStorage.getItem(SAVE_KEY); if (!t) return null; const r = parseSave(t); return r.ok && r.run.status === "playing" ? r.run : null; } catch { return null; }
}
/** 地図の画面に戻ったときだけ保存する（イベントや戦いの途中は保存しない。続きは、そのマスの手前から） */
function save(): void { if (app.run) try { localStorage.setItem(SAVE_KEY, serialize(app.run)); } catch { /* 保存できなくても遊べる */ } }
function clearSave(): void { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_MP); } catch { /* 何もしない */ } }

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
function newGame(): void
{
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
    app.run = newRun(seed, 1); app.view = "play"; app.me = ME = 0;
    const test = new URLSearchParams(location.search).get("char") ?? "", mine = app.run.members[ME];      // 確認用：?char=noa で、動きを見たいキャラにする（キャラ選択の画面ができたら消す）
    if (mine && hasHero(test)) mine.char = test;
    app.names = []; app.room = null; app.paused = null;
    app.log = ["迷宮に入った。1マスずつ進もう。"];
    app.msg = "進みたいマスを押してください（光っているマス）";
    app.bmsg = ""; app.mergeMode = false; app.sel = [];
    save(); render();
}
function resume(run: Run): void
{
    app.run = run; app.view = "play"; app.me = ME = 0; app.names = []; app.room = null; app.paused = null; app.log = ["続きから始めた。"]; app.msg = "進みたいマスを押してください（光っているマス）"; app.bmsg = ""; app.mergeMode = false; app.sel = [];
    render();
}

/** 操作を渡す。ひとり用とホストは、その場でルールを動かす。仲間は、ホストへ送って、状態が返るのを待つ */
function dispatch(a: Action): void
{
    const run = app.run as Run;
    if (app.paused) return;
    if (app.room && !app.room.isHost) { pendingBefore = sceneOf(run, ME); app.room.sendAct(a); return; }
    const before = sceneOf(run, ME);
    const r = applyAction(run, ME, a);
    if (!r.ok) { app.bmsg = r.reason; app.pickTile = null; app.pickWith = undefined; if (sceneOf(run, ME) === "map") app.msg = r.reason; render(); return; }
    app.pickTile = null; app.pickWith = undefined; app.useSel = null; app.pas = null;
    afterAction(before, r.note);
    if (app.room) { saveMp(); app.room.publish(run, ME, r.note); }
}

let pendingBefore: Scene = "map";

/** 操作の結果（本人への知らせ）を、画面のひとことや記録に反映する */
function afterAction(before: Scene, n: Note): void
{
    const run = app.run as Run;
    if (n.log) app.log.push(n.log);
    const after = sceneOf(run, ME);
    if (after === "battle") app.bmsg = n.msg || app.bmsg;
    else if (n.msg) app.msg = n.msg;
    if (n.fx) { app.fx = n.fx.text; app.fxSide = n.fx.side; }
    if (after === "battle" && before !== "battle") app.bmsg = "";
    if (after !== "battle") { app.mergeMode = false; app.sel = []; }
    if (!app.room)
    {
        if (after === "map" || after === "floorclear" || after === "passive") save();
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
        const k = app.sel.indexOf(i);
        if (k >= 0) app.sel.splice(k, 1); else if (app.sel.length < 2) app.sel.push(i);
        if (app.sel.length === 2) { const [x, y] = app.sel as [number, number]; app.mergeMode = false; app.sel = []; dispatch({ t: "merge", a: x, b: y }); return; }
        render(); return;
    }
    dispatch({ t: "card", i, e: targetFoe(b) });
}
function onMerge(): void
{
    const b = battleOf(app.run as Run, ME); if (!b || (b.st[ME]?.energy ?? 0) < 1) return;
    app.mergeMode = !app.mergeMode; app.sel = []; app.bmsg = app.mergeMode ? "合成する2枚を選ぼう（最初に選んだほうがメインで強くなる。◇のある組み合わせは新しいカードに）" : ""; render();
}

// ---------- 表示 ----------
const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

const nameOf = (p: number): string => app.names[p] ?? (p === ME ? "自分" : "P" + (p + 1));

function topbar(): string
{
    const run = app.run as Run;
    const stateOf = (p: number): string =>
    {
        const m = run.members[p]; if (m && m.hp <= 0) return Object.values(run.floor.carrying ?? {}).includes(p) ? "倒れている（運ばれている）" : "倒れている";
        if (sceneOf(run, p) === "battle") return battleOf(run, p)?.st[p]?.done ? "待っている" : "戦っている…";
        if (picking(run, p)) return "選んでいる…";
        const st = run.floor.step[p];
        return st === "wait" ? "待っている" : st === "event" ? "選んでいる…" : (p === ME ? "進行中…（あなたの番）" : "進行中…");
    };
    let h = "";
    for (let p = 0; p < 4; p++)
    {
        const m = run.members[p];
        if (!m) { h += '<div class="pl" style="left:' + (12 + p * 196) + 'px;opacity:.35"><b>空き</b></div>'; continue; }
        const s = stateOf(p);
        h += '<div class="pl ' + (p === ME ? "me" : "") + '" style="left:' + (12 + p * 196) + 'px"><b>' + (p === ME ? "★" : "") + esc(app.names[p] ?? (p === ME ? "自分" : "P" + (p + 1))) + "</b>　体力 " + m.hp + "　" + (m.coin - (p === ME ? lootLeft().coin : 0)) + currencyName + "<br><small class=\"" + (m.hp <= 0 ? "dn" : s.includes("…") ? "go" : "") + '">' + s + "</small></div>";
        if (app.view === "play") h += '<button class="btn" data-act="inv" data-i="' + p + '" style="left:' + (12 + p * 196 + 116) + 'px;top:34px;width:70px;height:24px;min-height:0;font-size:12px;padding:0;z-index:5">' + (p === ME ? "持ち物" : "見る") + "</button>";
    }
    return h;
}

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

/** 待っている間にできること：ほかの人の画面を観戦する */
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

/** いま描く地図の形。mapHtml が作り、画面に入れたあとに mountMap が絵にする */
let mapScene: MapScene | null = null;

function mapHtml(): string
{
    const run = app.run as Run, fs = run.floor;
    const near = moves(fs, ME);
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
        const isNear = app.pickTile !== null ? pickReach.has(x + "," + y) : near.some(([a, b]) => a === x && b === y);
        const here = fs.pos[ME]?.[0] === x && fs.pos[ME]?.[1] === y;
        const hasMark = v === "fight" || v === "boss" || v === "chest" || v === "rest" || v === "trap" || v === "mystery";
        const doneHere = isDoneFor(fs, x, y, ME) && hasMark, bossHere = v === "boss" && !tile?.cleared;
        const iconKey = doneHere ? "safe" : hasMark || v === "shop" ? v : "";
        const seed = x * 5 + y * 3, label = v === "fog" ? markSvg("mystery", Math.floor(ts * MARK.fog), seed, true) : v === "start" ? '<span class="note">入口</span>' : iconKey ? '<span style="opacity:' + (doneHere ? MARK.doneFade : 1) + '">' + markSvg(iconKey, Math.floor(ts * (doneHere ? MARK.done : MARK.room)), seed) + "</span>" : "";
        const bg = doneHere ? SKIN.tileDone : TILE_BG[v];
        if (bg) colors[x + "," + y] = bg;
        // 押す場所は升目いっぱいの四角のまま（40 以上）。見える形は、いびつな部屋（地図の絵と roomRing）
        const box = { x: gx + x * ts + 1, y: gy + y * ts + 1, size: ts - 2 };
        const kind = ringKind(isNear, bossHere, here);
        t += '<button class="tile' + (v === "fog" ? " fog" : "") + (isNear ? " near" : "") + (here ? " cur" : "") + (bossHere ? " boss" : "") + '" data-act="tile" data-x="' + x + '" data-y="' + y + '" style="left:' + box.x + "px;top:" + box.y + "px;width:" + box.size + "px;height:" + box.size + 'px"' + (isNear ? "" : " tabindex=-1") + ">" +
            roomRing(s, box, kind) + '<span class="mark" style="transform:translate(' + (s.cx - box.x - box.size / 2).toFixed(1) + "px," + (s.cy - box.y - box.size / 2).toFixed(1) + 'px)">' + label + "</span>" + memoBadges(fs, x, y, ts) + "</button>";
    }
    const mine = fs.pos[ME] as [number, number], home = spotAt(mine[0], mine[1]);
    mapScene = { floorIndex: run.floorIndex, shape, colors, me: [home.cx, home.cy] };
    // ボスが見つかったら、全員の地図にボスのマスが出て、知らせる。方向と、直線のマス数も教える（道のりではない）
    let bossMsg = "", arrow = "";
    if (fs.bossFinder !== null && !fs.cleared)
    {
        const [bx, by] = fs.map.boss, [mx, my] = fs.pos[ME] as [number, number];
        const dx = bx - mx, dy = by - my;
        const words = [dx > 0 ? "右に" + dx : dx < 0 ? "左に" + -dx : "", dy > 0 ? "下に" + dy : dy < 0 ? "上に" + -dy : ""].filter(Boolean).join("・");
        bossMsg = "ボスが見つかった！ " + nameOf(fs.bossFinder) + " が戦っている。赤い印は、ここから（" + (words || "ここ") + "）";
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
    const logs = app.log.slice(-9).reverse().map((l, i) => '<div style="opacity:' + (1 - i * 0.09) + ';font-size:12px;line-height:1.5">・' + esc(l) + "</div>").join("");
    return '<div id="mapart" class="abs"></div>' + topbar() +
        '<div class="panel" style="left:12px;top:70px;width:136px;height:326px;padding:8px;font-size:12px;line-height:1.22"><h4>凡例</h4>' + [["fog", "未知のマス"], ["fight", "戦闘"], ["chest", "宝箱"], ["rest", "休憩"], ["trap", "罠"], ["mystery", "？イベント"], ["shop", "商人"], ["boss", "ボス"], ["safe", "済み"]].map(([k, n]) => '<span style="display:flex;align-items:center;gap:4px;height:15px"><span class="chip" style="background:' + (k === "fog" ? SKIN.dark : k === "safe" ? SKIN.tileDone : k === "boss" ? SKIN.atkBg : TILE_BG[k as string] ?? SKIN.tile) + '">' + markSvg(k === "fog" ? "mystery" : k as string, 13, 0, k === "fog") + "</span>" + n + "</span>").join("") + '<span style="display:flex;align-items:center;gap:4px;height:15px"><svg width="14" height="15" viewBox="-9 -23 18 25">' + pawnMark(SKIN.gold) + '</svg>自分</span><br><h4>この階</h4>' + (run.floorIndex + 1) + " 階／" + MAX_FLOOR + ' 階建て<br><span style="font-size:12px;color:' + SKIN.sub + '">ボスは、どこかに隠れている</span>' +
        '<button class="btn" data-act="deck" style="left:8px;bottom:8px;width:116px;height:40px;font-size:14px">デッキ ' + (run.members[ME]?.deck.length ?? 0) + " 枚</button></div>" +
        t + pawns + arrow +
        '<div class="panel" style="left:652px;top:70px;width:136px;height:326px;overflow:hidden;padding:8px">' + (memoOpen(run) ? "<h4>メモ：" + (MEMO_NAME[app.memo ?? ""] ?? "消す") + "</h4>" : "<h4>出来事</h4>" + logs) + "</div>" + actionButtons(run) +
        '<div class="bar' + (bossMsg || pressureNote(run.floor.round) ? " alert" : "") + '">' + esc(bossMsg || pressureNote(run.floor.round) || app.msg) + "</div>";
}

/** brief＝費用・名前・絵・数字だけを出す（小さく置くとき。説明の文は、押して開く大きいカードで読む） */
interface CardPos { ba?: number; bg?: number; cost?: number; left: number; top: number; rot?: number; y?: number; z?: number; act?: string; brief?: boolean }

/** 武器・防具・アイテムの見た目（カードと同じ大きさ）。どれも「名前・絵・効果」の順に並べる */
function gearCardHtml(kind: "weapon" | "armor" | "item", id: string, left: number, top: number): string
{
    const d = gearDef(kind, id);
    const cls = kind === "weapon" ? "t-atk" : kind === "armor" ? "t-def" : "t-mix";
    const mark = kind === "weapon" ? "武器" : kind === "armor" ? "防具" : "道具";
    const eff = kind === "weapon" ? "攻撃に <b>＋" + (d?.bonus ?? 0) + "</b>" : kind === "armor" ? "守りに <b>＋" + (d?.bonus ?? 0) + "</b>" : (d?.use === "move" ? (d.range ?? 0) + "マス移動" : d?.use === "jump" ? "2マス先へ跳ぶ" : d?.use === "warpSeen" ? "行った所へ" : d?.use === "gatherAll" ? "全員を呼ぶ" : d?.use === "gatherOne" ? "1人を呼ぶ" : d?.use === "swap" ? "場所を交換" : d?.use === "healOne" ? "仲間を回復" : d?.use === "healAll" ? "みんなを回復" : d?.use === "giveCoin" ? "コインを渡す" : d?.use === "moveWith" ? "2人で移動" : d?.use === "healSelf" ? "体力回復" : d?.use === "buffAtk" ? "攻撃強化" : d?.use === "buffDef" ? "守り強化" : d?.use === "hitEnemy" ? "敵にダメージ" : d?.use === "energy" ? "エネルギー＋" : "（あとで）");
    const art = kind === "item" ? itemArt(id, SIZE.cardArt) : gearArt(kind, id, SIZE.cardArt);
    // 絵があるときは「道具」などの文字を省き、名前・絵・効果の順に置く（絵と枠の色で種類が分かるので、場所を絵に使う）
    if (art) return '<div class="card ' + cls + ' pic" style="left:' + left + "px;top:" + top + 'px"><span class="nm">' + esc(d?.name ?? "？") + "</span>" + art + '<span class="ds">' + eff + "</span></div>";
    return '<div class="card ' + cls + '" style="left:' + left + "px;top:" + top + 'px"><span class="nm" style="margin-left:4px">' + mark + '</span><span class="nm" style="margin:14px 0 0 4px;font-size:14px">' + esc(d?.name ?? "？") + '</span><span class="ds" style="margin-top:14px">' + eff + "</span></div>";
}

/** 持ち物の画面で、いま装備している物を左右に見せる。何も無ければ、空の枠 */
function wornHtml(kind: "weapon" | "armor", id: string | null, left: number, top: number): string
{
    if (id !== null) return '<div class="worn">' + gearCardHtml(kind, id, left, top) + "</div>";
    return '<div class="worn"><div class="card none" style="left:' + left + "px;top:" + top + 'px"><span class="nm">' + (kind === "weapon" ? "武器なし" : "防具なし") + "</span></div></div>";
}

/** レリックの見た目。説明が長いので、横長のカードにして、絵を左、名前と説明を右に置く（買う前に全部読めるように） */
function relicCardHtml(id: string, left: number, top: number, width: number): string
{
    const d = relicDef(id), art = Math.min(SIZE.relicArt, width - SIZE.relicText);      // カードが狭いときは、文字の場所を先に取り、絵を縮める
    return '<div class="card t-mix relic" style="left:' + left + "px;top:" + top + "px;width:" + width + 'px">' + itemArt(id, art) + '<div><span class="nm">' + esc(d?.name ?? "？") + '</span><span class="ds">' + esc(d?.text ?? "") + "</span></div></div>";
}

/** 持ち物を半値で売るボタン */
function sellButtons(m: { weapon: string | null; armor: string | null; items: string[] }, tab: number): string
{
    const out: string[] = [];
    const add = (label: string, slot: string, i: number, d: GearDef | undefined): void =>
    {
        if (d) out.push('<button class="btn" data-act="sell" data-slot="' + slot + '" data-i="' + i + '" style="left:' + (288 + out.length * 102) + 'px;top:376px;width:96px;height:32px;min-height:0;font-size:11px;line-height:1.15;padding:0">売る：' + esc(d.name) + "<br>＋" + sellPrice(d) + currencyName + "</button>");
    };
    if (tab === 1) { add("武器", "weapon", 0, gearDef("weapon", m.weapon)); add("防具", "armor", 0, gearDef("armor", m.armor)); }
    if (tab === 2) m.items.forEach((id, i) => add("道具", "item", i, gearDef("item", id)));
    return out.join("");
}

/** カードの見た目：枠・費用・名前・絵・効果の説明。種類で枠の色が変わる（攻撃＝赤、守り＝青、両方＝金） */
function cardHtml(c: Card, i: number, sel: boolean, pos: CardPos): string
{
    const atk = c.a > 0 && c.g === 0, mix = c.a > 0 && c.g > 0;
    const def = effDef(c), fxOnly = !!def && c.a === 0 && c.g === 0;
    const name = (def ? def.name : mix ? "反撃" : atk ? (c.n ? "強斬" : "斬撃") : (c.n ? "鉄壁" : "防御")) + "＋".repeat(c.n);
    const sword = '<g><path d="M30 4 L35 9 L16 38 L11 38 L11 33 Z" fill="' + SKIN.steel + '" stroke="' + SKIN.ink + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 30 L19 41 M4 40 L10 34" stroke="' + SKIN.gold + '" stroke-width="3" stroke-linecap="round"/></g>';
    const shield = '<path d="M30 6 C38 10 46 10 50 9 C50 28 44 38 30 46 C16 38 10 28 10 9 C14 10 22 10 30 6Z" fill="' + SKIN.def + '" stroke="' + SKIN.steel + '" stroke-width="2.4" stroke-linejoin="round"/><path d="M30 14 L30 38" stroke="' + SKIN.steel + '" stroke-width="2"/>';
    const long = !pos.brief && ((def?.text ?? "").length > 12 || !!def?.pair);                         // 説明が長いカードは、絵を省いて文字の場所を広げる
    const art = long ? "" : mix ? '<svg width="64" height="48" viewBox="0 0 60 48"><g transform="translate(-6 2) scale(0.9)">' + shield + '</g><g transform="translate(14 -2) scale(0.9)">' + sword + "</g></svg>"
        : atk ? '<svg width="64" height="48" viewBox="0 0 48 48"><g transform="translate(2 2)">' + sword + "</g></svg>" : '<svg width="64" height="48" viewBox="0 0 60 52">' + shield + "</svg>";
    const rows = (c.a ? "<div><b>" + (c.a + (pos.ba ?? 0)) + "</b> ダメージ</div>" : "") + (c.g ? "<div><b>" + (c.g + (pos.bg ?? 0)) + "</b> 守り</div>" : "") + (def?.text && !pos.brief ? '<div style="font-size:10px;line-height:1.2;color:' + SKIN.sub + '">' + esc(def.text) + "</div>" : "") + (def?.pair && !pos.brief ? '<div style="font-size:10px;line-height:1.2;color:' + SKIN.cyan + '">◇' + esc(def.pair) + "</div>" : "");   // 武器・防具の＋も入れた数を出す
    const st = "left:" + pos.left + "px;top:" + pos.top + "px;--r:" + (pos.rot ?? 0) + "deg;--y:" + (pos.y ?? 0) + "px;z-index:" + (pos.z ?? 1);
    const small = ((long || pos.brief) && name.length > 5) || name.length > 7;                        // 名前が1行に入らないカードは、字を小さくする（変更前は、説明が長いカードだけ。8文字の名前が2行になり、下の文字に重なっていた）
    const kind = pos.brief ? "" : '<span class="kd" style="position:absolute;left:0;right:0;bottom:2px;text-align:center;font-size:10px;color:' + (cardKind(c) === "power" ? SKIN.cyan : cardKind(c) === "attack" ? SKIN.atk : SKIN.def) + '">' + ({ attack: "攻撃", skill: "スキル", power: "強化" })[cardKind(c)] + (def?.once ? "・1戦1回" : "") + (rarityOf(c) > 1 ? "・" + RARITY_NAMES[rarityOf(c) - 1] : "") + "</span>";
    return '<button class="card ' + (long ? "lg " : pos.brief ? "brief " : "") + (mix ? "t-mix" : atk ? "t-atk" : fxOnly ? "t-mix" : "t-def") + (sel ? " sel" : "") + '" data-act="' + (pos.act ?? "card") + '" data-i="' + i + '" style="' + st + '">' + kind + '<span class="cost' + ((pos.cost ?? def?.cost ?? 1) < (def?.cost ?? 1) ? " less" : "") + '">' + (pos.cost ?? def?.cost ?? 1) + '</span><span class="nm' + (small ? " s" : "") + '">' + name + "</span>" + art + (rows ? '<span class="ds">' + rows + "</span>" : "") + "</button>";
}

/** 手札を、扇のように並べる。数とコストは、いまの強化・パッシブを入れたものを出す */
function handHtml(b: Battle, pl: number, ro = false): string
{
    const hand = b.st[pl]?.hand ?? [], ba = atkBonus(b, pl), bg = grdBonus(b, pl);
    const n = hand.length, step = Math.min(96, Math.floor(384 / Math.max(1, n - 1))), total = 104 + (n - 1) * step, x0 = 384 - total / 2;
    return hand.map((c, i) =>
    {
        const m = i - (n - 1) / 2;
        return cardHtml(c, i, app.sel.includes(i), { left: Math.round(x0 + i * step), top: 282, rot: Math.round(m * 4 * 10) / 10, y: Math.round(m * m * 3), z: i + 1, act: ro ? "noop" : "card", ba, bg, cost: cardCost(b, pl, c) });
    }).join("");
}

function monsterSvg(boss: boolean, left = 530, top = 66, w = 170, h = 150): string
{
    const f = boss ? SKIN.boss : SKIN.enemy;
    return '<svg class="abs" style="left:' + left + 'px;top:' + top + 'px" width="' + w + '" height="' + h + '" viewBox="-4 -8 56 56"><g fill="' + SKIN.dark + '"><ellipse cx="23" cy="42" rx="25" ry="4.6" opacity=".35"/><ellipse cx="23" cy="42" rx="20" ry="3" opacity=".6"/></g><path d="M6 8 L10 -4 L18 5 M34 5 L42 -4 L44 10" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><path d="M4 22 C2 4 14 2 22 3 C36 2 46 6 44 24 C46 38 32 42 22 41 C10 42 2 36 4 22Z" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><circle cx="15" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="31" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="16" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><circle cx="30" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><path d="M13 32 Q23 38 33 31" fill="none" stroke="' + SKIN.ink + '" stroke-width="1.6" stroke-linecap="round"/></svg>';
}

/** 狙う敵（押して選んだ敵。倒れていたら、生きている最初の敵） */
const targetFoe = (b: Battle): number => pickFoe(b, app.target);

/** 敵が複数のとき：横に並べる。押すと狙う敵になる。名前・体力・状態・次の行動を、敵ごとに出す */
function foesHtml(b: Battle): string
{
    const n = foeCount(b), w = Math.floor(290 / n), tg = targetFoe(b);
    let h = '<div class="abs foeveil"></div>';
    for (let i = 0; i < n; i++)
    {
        const f = foeHp(b, i), st = foeSt(b, i), x = 510 + i * w, dead = f.hp <= 0, it = dead ? null : intentOf(b, i);
        const size = Math.min(w - 8, 120);
        const stat = [(st.bleed?.length ?? 0) > 0 ? "出血" + (st.bleed ?? []).reduce((a, y) => a + y.dmg, 0) : "", (st.poison ?? 0) > 0 ? "毒" + st.poison : "", (st.weak ?? 0) > 0 ? "弱体" : "", (st.stun ?? 0) > 0 ? "しびれ" : "", (st.vuln ?? 0) > 0 ? "隙" + st.vuln : ""].filter(Boolean).join(" ");
        h += '<div style="opacity:' + (dead ? 0.25 : 1) + '">' + monsterSvg(b.kind === "boss", x + Math.floor((w - size) / 2), 78, size, Math.floor(size * 0.88)) +
            '<div class="abs hd" style="left:' + x + 'px;width:' + w + 'px;top:178px;text-align:center;font-size:13px">' + esc(f.name) + "</div>" +
            '<div class="abs" style="left:' + x + 'px;width:' + w + 'px;top:196px;text-align:center;font-size:12px">' + Math.max(0, f.hp) + "／" + f.max + "</div>" +
            '<div class="hpbar" style="left:' + (x + 8) + 'px;width:' + (w - 16) + 'px;top:212px"><i style="width:' + Math.max(0, f.hp) / f.max * 100 + '%"></i></div>' +
            '<div class="abs" style="left:' + x + 'px;width:' + w + 'px;top:226px;text-align:center;font-size:11px;color:' + SKIN.mix + '">' + esc(stat) + "</div>" +
            (it ? '<div class="abs" style="left:' + x + 'px;width:' + w + 'px;top:242px;text-align:center;font-size:12px;color:' + SKIN.gold + '">次：<b>' + it.dmg + "</b>" + (it.target === "all" ? "（全員）" : "") + "</div>" : "") +
            "</div>" +
            (dead ? "" : '<button class="btn" data-act="foe" data-i="' + i + '" style="left:' + x + 'px;top:72px;width:' + w + 'px;height:200px;background:transparent;border:' + (i === tg ? "3px solid " + SKIN.gold : "1px dashed " + SKIN.sub) + ';box-shadow:none;opacity:' + (i === tg ? 1 : 0.5) + '"></button>');
    }
    return h;
}

/** 敵が複数のとき：中央の「敵の次の行動」の枠。敵ごとの行動を並べる */
function intentsHtml(b: Battle, blk: number, take: number): string
{
    const rows = liveFoes(b).map(i => { const it = intentOf(b, i); return esc(foeHp(b, i).name) + '　<b style="font-size:15px">' + it.dmg + "</b>" + (it.target === "all" ? "（全員）" : ""); });
    return '<div class="intent" style="left:296px;width:208px;top:96px">敵の次の行動<div style="font-size:13px;line-height:1.35;text-align:left;padding:0 8px">' + rows.join("<br>") + '</div><div style="font-size:12px">' + (blk ? "守り " + blk + "　" : "") + "受けるダメージ <b style=\"font-size:15px\">" + take + "</b></div></div>";
}

/** 戦っている人のキャラ。絵がまだ無いキャラは、仮の冒険者を出す */
function heroHtml(id: string): string
{
    return hasHero(id) ? '<div class="abs hero" id="hero" data-char="' + id + '"></div>' : heroSvg();
}

/** 仮のキャラ（盾と剣を持った冒険者）。右の敵と向かい合う */
function heroSvg(): string
{
    const ink = SKIN.ink;
    return '<svg class="abs" style="left:100px;top:66px" width="170" height="150" viewBox="0 0 64 56">' +
        '<path d="M16 52 C16 36 22 31 32 31 C42 31 48 36 48 52Z" fill="' + SKIN.def + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="20" r="10.5" fill="' + SKIN.heroFace + '" stroke="' + ink + '" stroke-width="1.6"/>' +
        '<path d="M21 19 C21 8 30 6 33 6 C43 6 44 14 43 19 C38 15 28 14 21 19Z" fill="' + SKIN.gold + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="36" cy="21" r="1.7" fill="' + SKIN.eyeDark + '"/><circle cx="43" cy="21" r="1.7" fill="' + SKIN.eyeDark + '"/><path d="M36 26 Q40 29 44 26" fill="none" stroke="' + ink + '" stroke-width="1.3" stroke-linecap="round"/>' +
        '<path d="M52 12 L57 17 L45 41 L41 41 L41 37Z" fill="' + SKIN.steel + '" stroke="' + ink + '" stroke-width="1.4" stroke-linejoin="round"/><path d="M38 36 L48 46" stroke="' + SKIN.gold + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M6 30 C12 33 18 33 22 32 C22 44 18 50 14 53 C8 50 5 44 6 30Z" fill="' + SKIN.mix + '" stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        "</svg>";
}

/** 召喚獣：画面の中央に、名前・やること・残り番数を並べる（敵には狙われない） */
function summonsHtml(b: Battle): string
{
    const ss = b.summons ?? [];
    if (!ss.length) return "";
    const rows = ss.map(m => esc(m.name) + "　" + [m.a > 0 ? "攻" + summonAtk(b, m) : "", m.g > 0 ? "守" + m.g : "", m.h > 0 ? "回復" + m.h : ""].filter(x => x).join("・") + "　" + (m.turns >= 99 ? "ずっと" : "あと" + m.turns + "番"));
    return '<div class="abs" style="left:296px;width:208px;top:204px;text-align:center;font-size:12px;border:2px solid ' + SKIN.gold + ';border-radius:8px;background:' + SKIN.goldBg + ';padding:2px 0"><span style="font-size:11px;color:' + SKIN.gold + '">召喚獣</span><br>' + rows.join("<br>") + "</div>";
}

function battleHtml(pl: number = ME): string
{
    const run = app.run as Run, b = battleOf(run, pl), ro = pl !== ME;
    if (!b) return "";
    const multi = foeCount(b) > 1, s = b.st[pl], d = intent(b), blk = s?.block ?? 0, take = previewHit(b, pl), en = s?.energy ?? 0;
    const myHp = b.hp[pl] ?? 0, myMax = maxHpIn(b, pl);
    const fxX = app.fxSide === "enemy" ? 530 : 100;
    return topbar() + heroHtml(run.members[pl]?.char ?? "") + (multi ? "" : monsterSvg(b.kind === "boss")) +
        '<div class="abs hd" style="left:90px;width:190px;top:218px;text-align:center;font-size:16px">' + (ro ? esc(nameOf(pl)) : "あなた") + "　体力 " + myHp + "／" + myMax + "</div>" +
        '<div class="hpbar me" style="left:110px;width:150px;top:242px"><i style="width:' + Math.max(0, myHp) / myMax * 100 + '%"></i></div>' +
        '<div class="abs" style="left:90px;width:190px;top:252px;text-align:center;font-size:13px">守り <b class="hd" style="font-size:17px;color:' + SKIN.def + '">' + blk + '</b>　エネルギー <b class="hd" style="font-size:15px;color:' + SKIN.gold + '">' + (en > 5 ? "● × " + en : "●".repeat(en) + "○".repeat(Math.max(0, 3 - en))) + "</b></div>" + stateLine(b, pl) + (ro ? "" : skillHtml(b, pl)) +
        (multi ? foesHtml(b) : ('<div class="abs hd" style="left:510px;width:210px;top:218px;text-align:center;font-size:16px">' + esc(b.enemy.name) + "　体力 " + Math.max(0, b.enemy.hp) + "／" + b.enemy.max + "</div>" +
        '<div class="hpbar" style="left:540px;width:150px;top:242px"><i style="width:' + Math.max(0, b.enemy.hp) / b.enemy.max * 100 + '%"></i></div>' +
        ((b.poison ?? 0) > 0 || (b.weak ?? 0) > 0 || (b.stun ?? 0) > 0 || (b.vuln ?? 0) > 0 ? '<div class="abs" style="left:510px;width:210px;top:270px;text-align:center;font-size:12px;color:' + SKIN.mix + '">' + [(b.poison ?? 0) > 0 ? "毒 " + b.poison : "", (b.weak ?? 0) > 0 ? "弱体 " + b.weak + "回" : "", (b.stun ?? 0) > 0 ? "しびれ" : "", (b.vuln ?? 0) > 0 ? "隙（受けるダメージ＋" + b.vuln + "）" : ""].filter(Boolean).join("　") + "</div>" : "") +
        (b.bleed?.length ? '<div class="abs" style="left:510px;width:210px;top:254px;text-align:center;font-size:12px;color:' + SKIN.atk + '">出血 ' + b.bleed.reduce((n, x) => n + x.dmg, 0) + " ダメージ／番（あと " + Math.max(...b.bleed.map(x => x.turns)) + " 回）</div>" : ""))) +
        (multi ? intentsHtml(b, blk, take) : ('<div class="intent" style="left:296px;width:208px;top:96px">敵の次の行動<br><b>' + d.dmg + "</b> ダメージ" + (d.target === "all" ? "（全員）" : "") + '<div style="font-size:13px">' + (take < d.dmg ? (blk ? "守り " + blk + " で " : "") + "<b>" + take + "</b> に減る" : "→ " + (ro ? esc(nameOf(pl)) : "あなた")) + "</div></div>")) +
        summonsHtml(b) +
        handHtml(b, pl, ro) +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:652px;top:330px;width:136px;height:56px">観戦をやめて<br>地図にもどる</button>' : (
        '<button class="btn ' + (app.mergeMode ? "on" : "") + " " + (en < 1 ? "dim" : "") + '" data-act="merge" style="left:652px;top:290px;width:136px;height:48px;font-size:15px">合成<br><span style="font-size:12px;font-family:var(--font-body)">エネルギー1</span></button>' +
        '<button class="btn go" data-act="end" style="left:652px;top:346px;width:136px;height:50px">ターン終了</button>' 
        )) +
        '<div class="fx" id="fx" style="left:' + fxX + 'px;width:170px;top:80px"></div>' +
        '<div class="bar" style="bottom:4px;height:26px;padding:3px 12px;font-size:12px">' + esc((ro ? esc(nameOf(pl)) + " の戦いを観戦中（見るだけ）" : app.bmsg || (run.floorIndex + 1) + " 階　" + b.enemy.name + "との戦い")) + "</div>";
}

/** 自分の状態を1行で：次の攻撃の＋・反撃・受け流し・かばい中・コイン投げの結果・最初の1枚が0・さいころの結果 */
function stateLine(b: Battle, pl: number): string
{
    const n = nextAtkOf(b, pl), c = b.counter?.[pl] ?? 0, tag = (t: string, color: string): string => '<span style="color:' + color + '">' + t + "</span>";
    const t = b.st[pl]?.pst, coin = t?.turn === 1 ? t.flip : undefined;             // コイン投げは、最初の番だけ知らせる
    const l = [coin ? tag(coin === "atk" ? "コインは表：攻撃アップ" : "コインは裏：守りアップ", SKIN.gold) : "", t?.dice !== undefined ? tag(t.dice ? "さいころは当たり" : "さいころは外れ：1枚多く引いた", SKIN.gold) : "", t?.free1 ? tag("最初の1枚はコスト0", SKIN.gold) : "", n > 0 ? tag("次の攻撃＋" + n, SKIN.gold) : "", c ? tag("反撃 " + c, SKIN.atk) : "", b.parry?.includes(pl) ? tag("受け流し", SKIN.def) : "", b.taunt === pl ? tag("かばい中", SKIN.def) : ""].filter(Boolean);
    return l.length ? '<div class="abs" style="left:12px;width:280px;top:274px;text-align:center;font-size:12px">' + l.join("・") + "</div>" : "";
}

/** ボタンで使うパッシブ（1戦に1回）。使い終わったら薄くする */
function skillHtml(b: Battle, pl: number): string
{
    const s = b.st[pl];
    return activesOf(s?.pas).map(({ def, k }, i) =>
    {
        const used = s?.pst?.used.includes(k) ?? false, arm = s?.pst?.arm.includes(k) ?? false;
        return '<button class="btn' + (arm ? " on" : used ? " dim" : " go") + '" data-act="skill" data-k="' + k + '" title="' + esc(def.text) + '" style="left:12px;top:' + (340 - i * 56) + 'px;width:104px;height:52px;font-size:14px;z-index:2">' + esc(def.name) +
            '<br><span style="font-size:12px;font-family:var(--font-body)">' + (used ? "使った" : arm ? "構え中" : "1戦に1回") + "</span></button>";
    }).join("");
}

/**
 * パッシブを選ぶ画面（階の最初）。仮：モックがまだ無いので、いまの色と部品だけで並べた。
 * 選んだら変えられないので、押して選びかけにして、下のボタンで決める（押しまちがいを防ぐ）
 */
function passiveHtml(): string
{
    const run = app.run as Run, m = run.members[ME], floor = pendingFloor(run, ME) ?? 1;
    if (!m) return "";
    const opts = passiveOptions(m.char, floor), cur = opts.find(d => d.id === app.pas);
    const panel = (d: PassiveDef, i: number): string =>
        '<button class="btn pas' + (d.id === app.pas ? " on" : "") + '" data-act="pas" data-id="' + d.id + '" style="left:' + (12 + i * 262) + 'px;top:150px;width:252px;height:158px"><span class="pn">' + esc(d.name) + '</span><span class="pt">' + esc(d.text) + "</span>" +
        (activesOf([d.id]).length ? '<span class="pk">戦いの中で、ボタンを押して使う</span>' : "") + "</button>";
    return topbar() +
        '<div class="abs hd" style="left:12px;width:776px;top:74px;text-align:center;font-size:26px;color:' + SKIN.gold + '">' + floor + " 階のはじまり　パッシブを1つ選ぼう</div>" +
        '<div class="abs" style="left:12px;width:776px;top:114px;text-align:center;font-size:14px">' + esc(charDef(m.char)?.name ?? "") + "の力。選んだら変えられず、最後まで残る。</div>" +
        opts.map(panel).join("") +
        '<div class="abs" style="left:12px;width:776px;top:318px;text-align:center;font-size:13px;color:' + SKIN.sub + '">' + (m.passives.length ? "いまの力：" + m.passives.map(id => "<b>" + esc(passiveDef(id)?.name ?? "？") + "</b>").join("・") : "") + "</div>" +
        '<button class="btn go' + (cur ? "" : " dim") + '" data-act="pasok" style="left:270px;top:346px;width:260px;height:50px">' + (cur ? "「" + esc(cur.name) + "」にする" : "どれかを押して選ぶ") + "</button>" +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (app.room ? "仲間も、自分の分をそれぞれ選びます。選び終わった人から進めます。" : "選び終わったら、地図に出ます。") + "</div>";
}

/** 商人の絵（フードをかぶり、大きな荷物を背負った旅の商人。台の上に品物と金貨） */
function merchantSvg(): string
{
    const ink = SKIN.ink;
    return '<rect x="150" y="60" width="64" height="86" rx="10" fill="' + SKIN.wood + '" stroke="' + ink + '" stroke-width="3"/><path d="M150 84 H214 M150 108 H214" stroke="' + ink + '" stroke-width="2"/>' +   // 背負った荷物
        '<path d="M70 206 L78 118 Q120 96 162 118 L170 206Z" fill="' + SKIN.def + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +                                     // マント
        '<path d="M78 74 Q120 24 162 74 L168 118 Q120 100 72 118Z" fill="' + SKIN.atk + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +                              // フード
        '<ellipse cx="120" cy="86" rx="24" ry="22" fill="' + SKIN.dark + '" stroke="' + ink + '" stroke-width="2"/>' +                                                                      // 顔の影
        '<circle cx="110" cy="84" r="3" fill="' + SKIN.gold + '"/><circle cx="130" cy="84" r="3" fill="' + SKIN.gold + '"/>' +                                                             // 光る目
        '<path d="M108 98 Q120 106 132 98" fill="none" stroke="' + SKIN.gold + '" stroke-width="2.5" stroke-linecap="round"/>' +                                                           // 笑った口
        '<rect x="26" y="168" width="188" height="14" rx="3" fill="' + SKIN.wood + '" stroke="' + ink + '" stroke-width="3"/>' +                                                           // 台
        '<circle cx="52" cy="158" r="10" fill="' + SKIN.gold + '" stroke="' + ink + '" stroke-width="2.5"/><circle cx="74" cy="161" r="8" fill="' + SKIN.gold + '" stroke="' + ink + '" stroke-width="2.5"/>' +  // 金貨
        '<path d="M184 168 L190 144 H208 L214 168Z" fill="' + SKIN.fire + '" stroke="' + ink + '" stroke-width="2.5"/>';                                                                  // 小びん
}

function pic(type: Exclude<PendingEvent["type"], "reward">): string
{
    const ink = SKIN.ink;
    if (type === "shop") return merchantSvg();
    if (type === "mystery") return '<circle cx="120" cy="120" r="70" fill="' + SKIN.stoneDark + '" stroke="' + SKIN.gold + '" stroke-width="3"/><text x="120" y="152" text-anchor="middle" font-size="96" fill="' + SKIN.gold + '">？</text>';
    if (type === "chest") return '<rect x="60" y="90" width="120" height="70" rx="6" fill="' + SKIN.wood + '" stroke="' + ink + '" stroke-width="3"/><path d="M60 90 Q120 40 180 90Z" fill="' + SKIN.woodLight + '" stroke="' + ink + '" stroke-width="3"/><rect x="108" y="100" width="24" height="26" fill="' + SKIN.gold + '" stroke="' + SKIN.dark + '" stroke-width="2"/>';
    if (type === "rest") return '<path d="M120 50 C90 100 80 140 120 170 C160 140 150 100 120 50Z" fill="' + SKIN.fire + '" stroke="' + SKIN.gold + '" stroke-width="3"/><rect x="85" y="170" width="70" height="10" rx="3" fill="' + SKIN.wood + '"/>';
    return '<path d="M40 150 L70 100 L100 150 L130 100 L160 150 L190 100 L200 150Z" fill="' + SKIN.stone + '" stroke="' + ink + '" stroke-width="3"/><rect x="30" y="150" width="180" height="14" fill="' + SKIN.stoneDark + '"/>';
}

/** 装備と持ち物の1行 */
function gearLine(m: { weapon: string | null; armor: string | null; items: string[] } | undefined): string
{
    if (!m) return "";
    const n = (k: "weapon" | "armor" | "item", id: string | null): string => gearDef(k, id)?.name ?? "なし";
    return "武器 " + n("weapon", m.weapon) + "　防具 " + n("armor", m.armor) + "<br>道具 " + (m.items.length ? m.items.map(id => n("item", id)).join("・") : "なし");
}

/** 出来事の画面の左側：絵の枠と、その人の体力・持ち物。どの出来事でも同じ場所に出す */
function eventSide(pl: number, art: string): string
{
    const m = (app.run as Run).members[pl];
    return '<svg class="abs" style="left:24px;top:80px" width="240" height="240" viewBox="0 0 240 240"><rect x="2" y="2" width="236" height="236" rx="8" fill="' + SKIN.dark + '" stroke="' + SKIN.ink + '" stroke-width="2"/>' + art + "</svg>" +
        '<div class="panel" style="left:24px;top:326px;width:240px;height:82px;padding:6px 10px;font-size:12px;line-height:1.4">体力 ' + (m?.hp ?? 0) + "／" + maxHpOf(m ?? {}) + "　デッキ " + (m?.deck.length ?? 0) + " 枚　" + currencyName + " " + (m?.coin ?? 0) + "<br>" + gearLine(m) + "</div>";
}

/** まだ拾っていない物。ルールの上では、勝ったときにもう受け取っている（core の win）。拾うまでは、上の欄と持ち物に出さず、拾ったときに増えて見えるようにする。仲間がいるときは、隠さない（どこまで拾ったかは自分の画面しか知らないので、仲間の画面と数が食い違うため） */
function lootLeft(): { coin: number; relic: string }
{
    const ev = app.run?.ev[ME];
    return ev?.type === "reward" && app.run?.players === 1 ? { coin: app.loot.coin ? 0 : ev.coin ?? 0, relic: app.loot.relic ? "" : ev.relic ?? "" } : { coin: 0, relic: "" };
}

/** 床に落ちている物1つ。絵と文字の全体が、押す場所になる。x＝中心、top＝押す場所の上のはし、lines＝文字の行数。more は、薄くする（dim）・上に重ねる絵（pic） */
function dropHtml(art: LootArt, act: string, x: number, w: number, top: number, lines: 1 | 2 | 3, text: string, more: { dim?: boolean; pic?: string } = {}): string
{
    const textTop = lines === 3 ? 344 : 350, bottom = lines === 3 ? 408 : 388;
    return '<i class="lootglow' + (art === "relic" ? " rare" : "") + '" style="left:' + x + 'px"></i>' + lootArt(art, x, more.dim ? "dim" : "") + (more.pic ?? "") +
        '<button class="drop" data-act="' + act + '" data-k="' + art + '" style="left:' + (x - w / 2) + "px;top:" + top + "px;width:" + w + "px;height:" + (bottom - top) + "px;padding-top:" + (textTop - top) + 'px">' + text + "</button>";
}

/**
 * 戦いに勝ったあとの、ご褒美の画面（ユーザーが選んだ「床に落ちた物」。見本は Tools/style-samples/reward-look/ の E）。
 * 戦った場所の床に、コイン・レリック・カードが落ちていて、1つずつ押して受け取る。
 * コインとレリックは勝ったときに受け取り済みなので、押し忘れて進んでも失わない。カードは「先へ進む」までえらび直せるように、画面の側で覚えておく（app.loot）。
 */
function rewardHtml(pl: number): string
{
    const run = app.run as Run, ev = run.ev[pl] as PendingEvent, relic = relicDef(ev.relic ?? ""), base = topbar() + '<div class="lootme">' + heroHtml(run.members[pl]?.char ?? "") + "</div>";
    if (pl !== ME || app.loot.open) return base + lootCardsHtml(ev, pl);
    const relicX = 442, [coinX, cardX, w] = relic ? [276, 608, 134] : [330, 530, 160];      // レリックが無いときは、2つを真ん中に寄せる
    const pic = (look: "" | "gone"): string => '<div class="lootrelic ' + look + '" style="left:' + (relicX - SIZE.lootArt / 2) + "px;top:" + (RELIC_Y - SIZE.lootArt / 2) + 'px">' + itemArt(relic?.id ?? "", SIZE.lootArt) + "</div>";
    const got = (k: "coin" | "relic", x: number, text: string): string => (app.loot.fx === k ? lootArt(k, x, "gone") + (k === "relic" ? pic("gone") : "") : "") + '<div class="abs loottx" style="left:' + (x - 95) + 'px;top:358px;font-size:13px;color:' + SKIN.sub + '">' + text + "</div>";
    const coin = ev.coin === undefined ? ""                                   // 古いセーブの選びかけには、コインの記録が無い
        : app.loot.coin ? got("coin", coinX, currencyName + " ＋" + ev.coin + " を受け取った") : dropHtml("coin", "take", coinX, w, 280, 1, '<span class="hd">' + currencyName + " <b>＋" + ev.coin + "</b></span>");
    const rare = !relic ? "" : app.loot.relic ? got("relic", relicX, "「" + esc(relic.name) + "」を持った") : dropHtml("relic", "take", relicX, 186, 186, 3, '<span class="hd rare">' + esc(relic.name) + "<small>レア</small></span>" + esc(relic.text), { pic: pic("") });
    const k = app.loot.pick, card = ev.choices[k ?? -1], again = "<br>押すと、えらび直せる";
    const cards = card ? cardHtml(card, k as number, false, { left: cardX - 52, top: 210, act: "lootcards", brief: true }) + lootArt("pick", cardX) + '<div class="abs loottx" style="left:' + (cardX - 95) + 'px;top:351px"><span class="hd">これをもらう</span>' + again + "</div>"
        : k !== null ? dropHtml("cards", "lootcards", cardX, w, 240, 2, '<span class="hd">もらわない</span>' + again, { dim: true })
        : dropHtml("cards", "lootcards", cardX, w, 240, 1, '<span class="hd">カードを1枚えらぶ</span>');
    const rest = [ev.coin !== undefined && !app.loot.coin ? currencyName : "", relic && !app.loot.relic ? "レリック" : ""].filter(s => s);      // まだ床にある物
    return base + lootArt("title", 400) + '<div class="abs hd loottt" style="top:78px;font-size:30px">戦いに勝った！</div>' + coin + rare + cards +
        '<button class="btn go" data-act="lootgo" style="left:656px;top:150px;width:132px;height:52px;font-size:18px">先へ進む</button>' +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (rest.length ? "押すと、1つずつ受け取れる。押さずに進んでも、" + rest.join("と") + "は受け取れる。" : k === null ? "カードをえらんで、「先へ進む」。いらないときは「もらわない」も選べる。" : "「先へ進む」で、地図にもどる。") + "</div>";
}

/** ご褒美のカード3枚を、大きく開いた画面。仲間の観戦では、いつもこちらを出す（どこまで拾ったかは、その人の画面だけが知っているため） */
function lootCardsHtml(ev: PendingEvent, pl: number): string
{
    const ro = pl !== ME, relic = relicDef(ev.relic ?? ""), won = (ev.coin === undefined ? "" : "　" + currencyName + " ＋" + ev.coin) + (relic ? "　レリック「" + esc(relic.name) + "」" : "");
    return '<div class="lootdim"></div>' + lootArt("title", 400) + '<div class="abs hd loottt" style="top:82px;font-size:24px">' + (ro ? esc(nameOf(pl)) + " が選んでいる" : "カードを1枚えらぼう") + "</div>" +
        '<div class="bigs">' + ev.choices.map((c, i) => cardHtml(c, i, !ro && app.loot.pick === i, { left: 140 + i * 186, top: 146, act: ro ? "noop" : "lootpick" })).join("") + "</div>" +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:290px;top:360px;width:220px;height:44px;font-size:15px">観戦をやめて地図にもどる</button>' : '<button class="btn" data-act="lootskip" style="left:330px;top:360px;width:140px;height:44px">もらわない</button>') +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? esc(nameOf(pl)) + " のご褒美を観戦中（見るだけ）" + (won ? "。手に入れた物：" + won.trim() : "") : app.loot.pick === null ? "選んだカードは、デッキに入る。いらないときは「もらわない」。" : ev.choices[app.loot.pick] ? "いまは、上がって光っているカードを選んでいる。ほかを押すと、えらび直せる。" : "いまは「もらわない」を選んでいる。カードを押すと、えらび直せる。") + "</div>";
}

function eventHtml(pl: number = ME): string
{
    const run = app.run as Run, ev = run.ev[pl] as PendingEvent, hp = run.members[pl]?.hp ?? 0, ro = pl !== ME;
    if (ev.type === "reward") return rewardHtml(pl);
    const title = { chest: "宝箱を見つけた！", rest: "休める場所だ", trap: "罠だ！", shop: "旅の商人", mystery: eventDef(ev.eid)?.name ?? "？イベント" }[ev.type];
    let body = "", btns = "";
    if (ev.type === "chest")
    {
        const loot = chestLoot(run, ev);
        body = "中にはカードが " + loot.length + " 枚。仲間と1枚ずつ分け合う。1枚だけ持っていける。取ったカードは、もう無くなる。";
        btns = loot.map((c, i) => cardHtml(c, i, false, { left: 292 + i * 108, top: 222, act: ro ? "noop" : "pick" })).join("");
    }
    else if (ev.type === "shop")
    {
        const stock = ev.at ? run.floor.map.tiles[ev.at[1]]?.[ev.at[0]]?.stock ?? [] : [];
        const coin = run.members[pl]?.coin ?? 0;
        body = stock.length ? "「いらっしゃい。先に買った人の分は、もう無いよ」" : "「すまないね、品物は全部売れてしまった」";
        const me = run.members[pl];
        const TABS: { name: string; kinds: string[] }[] = [{ name: "カード", kinds: ["card"] }, { name: "装備", kinds: ["weapon", "armor"] }, { name: "アイテム", kinds: ["item"] }, { name: "レリック", kinds: ["relic"] }];
        const tab = Math.min(app.shopTab, TABS.length - 1), cur = TABS[tab] as { name: string; kinds: string[] };
        // 段ごとに分けて見せる（品物が多くて1画面に収まらないので、段を切り替える）
        const tabsHtml = TABS.map((t, k) => '<button class="btn' + (k === tab ? " go" : "") + '" data-act="tab" data-i="' + k + '" style="left:' + (288 + k * 102) + 'px;top:176px;width:98px;height:32px;min-height:0;font-size:14px">' + t.name + "（" + stock.filter(g => t.kinds.includes(g.kind)).length + "）</button>").join("");
        const shown = stock.filter(g => cur.kinds.includes(g.kind));
        const relicW = Math.min(204, Math.floor(500 / Math.max(shown.length, 1)) - 8);      // レリックの横長カードの幅。いまは2個並ぶ（economy.json）。3個までは、縮めて収まる
        const goods = shown.map((g, i) =>
        {
            const wide = g.kind === "relic", left = 288 + i * (wide ? relicW + 8 : 102), price = priceFor(run.members[pl] ?? { relics: [] }, g.price), can = !ro && coin >= price;
            return (g.kind === "card" ? cardHtml(g.card, i, false, { left, top: 214, act: "noop" }) : g.kind === "relic" ? relicCardHtml(g.id, left, 214, relicW) : gearCardHtml(g.kind, g.id, left, 214)) +
                '<button class="btn" ' + (can ? "" : "disabled ") + 'data-act="buy" data-sid="' + g.sid + '" style="left:' + left + 'px;top:346px;width:' + (wide ? relicW : 96) + 'px;height:28px;min-height:0;font-size:13px">' + price + currencyName + "</button>";
        }).join("");
        btns = tabsHtml + (shown.length ? goods : '<div class="abs" style="left:288px;top:260px;font-size:14px">この段の品物は、売り切れ。</div>') +
            (ro || !me ? "" : '<button class="btn go" data-act="shopout" style="left:660px;top:96px;width:120px;height:40px">店を出る</button>' + sellButtons(me, tab));
    }
    else if (ev.type === "mystery")
    {
        const def = eventDef(ev.eid), me = run.members[pl];
        body = def?.text ?? "";
        btns = (def?.choices ?? []).map((c, k) => '<button class="btn" ' + (me && choiceBlock(me, c) ? "disabled " : "") + 'data-act="opt" data-i="' + k + '" style="left:300px;top:' + (210 + k * 54) + 'px;width:400px;height:46px;font-size:14px">' + esc(c.label) + "</button>").join("");
    }
    else if (ev.type === "rest")
    {
        body = hp <= 0 ? "たき火の暖かさで、倒れていた体が動く。" : "たき火の暖かさに、少し気持ちが落ち着く。どうする？";
        btns = '<button class="btn" data-act="heal" style="left:300px;top:220px;width:250px;height:48px">体力を ' + restAmount(run.members[pl] as Run["members"][number]) + ' 回復する</button><button class="btn" data-act="up" style="left:300px;top:278px;width:250px;height:48px">カードを1枚、強くする（＋25％）</button>' + payHtml(run, pl);
    }
    else
    {
        body = "床に、仕掛けが見える。さあどうする？";
        btns = '<button class="btn" data-act="hit" style="left:300px;top:220px;width:250px;height:48px">走り抜ける（体力－5）</button><button class="btn" data-act="skip" style="left:300px;top:278px;width:250px;height:48px">引き返す（このマスは、あとで）</button>';
    }
    if (ro && ev.type !== "chest" && ev.type !== "shop") btns = "";
    return topbar() + eventSide(pl, pic(ev.type)) +
        '<div class="abs hd" style="left:296px;top:96px;font-size:30px;color:' + SKIN.gold + '">' + title + "</div>" +
        '<div class="abs" style="left:296px;top:150px;width:470px;font-size:15px;line-height:1.7">' + body + "</div>" + btns +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + (ro ? esc(nameOf(pl)) + " が選んでいる所を観戦中（見るだけ）" : (ev.type === "shop" ? "買い終わったら「店を出る」。地図にもどります。" : "選んだら、地図にもどります。")) + "</div>" +
        (ro ? '<button class="btn go" data-act="unwatch" style="left:300px;top:340px;width:250px;height:44px">観戦をやめて地図にもどる</button>' : "");
}

/** 休憩で、コインを払って回復するボタン（パッシブ「投資」を持つ人だけ）。何度でも押せて、休憩は続く */
function payHtml(run: Run, pl: number): string
{
    const m = run.members[pl], d = m?.passives.map(passiveDef).find(x => x?.fx.restPayCoin);
    if (!m || !d) return "";
    return '<button class="btn" ' + (restPay(m) ? "" : "disabled ") + 'data-act="pay" style="left:300px;top:336px;width:250px;height:48px">' + d.fx.restPayCoin + currencyName + "を払って、体力を " + d.fx.restPayHeal + " 回復</button>";
}

/** 持ち物の画面（いつでも開ける。仲間の分も見られる。捨てられるのは、自分のアイテムだけ） */
function inventoryHtml(): string
{
    const run = app.run as Run, who = app.invFor, m = run.members[who];
    if (!m) return "";
    if (app.useSel !== null && who === ME)
    {
        const d = gearDef("item", m.items[app.useSel] ?? null);
        const names = [0, 1, 2, 3].filter(q => q !== ME && run.members[q]).map(q => '<button class="btn flow go" data-act="usewho" data-i="' + q + '" style="min-height:0">' + esc(nameOf(q)) + "</button>").join("");
        return '<div class="over" style="background:var(--dark)">' + (d ? itemArt(d.id, SIZE.pickArt) : "") + '<div class="t" style="font-size:30px">' + esc(d?.name ?? "") + '</div><div>' + esc(d?.text ?? "") + "<br>だれに使う？</div>" + names + '<button class="btn flow" data-act="usecancel">やめる</button></div>';
    }
    const mine = who === ME;
    const who_ = (mine ? "★" : "") + esc(nameOf(who));
    const pick = [0, 1, 2, 3].filter(p => run.members[p]).map(p => '<button class="btn flow' + (p === who ? " go" : "") + '" data-act="invwho" data-i="' + p + '" style="min-height:0;padding:4px 12px;font-size:13px">' + (p === ME ? "★" : "") + esc(nameOf(p)) + "</button>").join("");
    const tabs = ["持ち物", "パッシブ（" + m.passives.length + "）", "デッキ（" + m.deck.length + "）"].map((t, k) => '<button class="btn flow' + (k === app.invTab ? " go" : "") + '" data-act="invtab" data-i="' + k + '" style="min-height:0;padding:4px 14px;font-size:13px">' + t + "</button>").join("");
    let body: string, worn = "";
    if (app.invTab === 0)
    {
        const left = mine ? lootLeft() : { coin: 0, relic: "" }, relics = m.relics.filter(id => id !== left.relic);      // 床にまだある物は、出さない
        const inBattle = mine && sceneOf(run, ME) === "battle" && !(battleOf(run, ME)?.st[ME]?.done);
        const onMap = mine && sceneOf(run, ME) === "map" && run.floor.step[ME] === "move";
        const rows = m.items.length ? m.items.map((id, i) => { const d = gearDef("item", id); const myTurn = isBattleUse(d?.use) ? inBattle : onMap;
            return '<div style="display:flex;gap:10px;align-items:center;justify-content:center">' + itemArt(id, SIZE.bagArt) + '<span style="width:300px;text-align:left;line-height:1.3"><b>' + esc(d?.name ?? "？") + '</b><br><small>' + esc(d?.text ?? "") + "</small></span>" +
            (mine && d?.use ? '<button class="btn flow' + (myTurn ? " go" : " dim") + '" data-act="use" data-i="' + i + '" style="min-height:0;padding:6px 14px;font-size:13px">使う</button>' : "") +
            (mine ? '<button class="btn flow" data-act="drop" data-i="' + i + '" style="min-height:0;padding:6px 14px;font-size:13px">捨てる</button>' : "") + "</div>"; }).join("") : "<div>アイテムは持っていない。</div>";
        worn = wornHtml("weapon", m.weapon, 8, 157) + wornHtml("armor", m.armor, 688, 157);      // 中身を上下に動かしても、装備はいつも見えるように、外に置く
        body = "<div>体力 " + m.hp + "／" + maxHpOf(m) + "　" + currencyName + " " + (m.coin - left.coin) + "</div>" +
            "<div>アイテム（" + m.items.length + "／" + ITEM_MAX + "）" + (relics.length ? "　レリック " + relics.length + "個は、この下に続く" : "") + "</div>" + rows +       // 使うボタンのあるアイテムを、レリックより先に置く（レリックが増えても隠れないように）
            (relics.length ? '<div class="relics">' + relics.map(id => "<div>" + itemArt(id, SIZE.relicBagArt) + "<span><b>" + esc(relicDef(id)?.name ?? "？") + "</b><br><small>" + esc(relicDef(id)?.text ?? "") + "</small></span></div>").join("") + "</div>" : "<div>レリック：まだ無い</div>");
    }
    else if (app.invTab === 1)
    {
        body = "<div>" + esc(charDef(m.char)?.name ?? "") + "の力。階の最初に1つずつ選んだもの。</div>" + (m.passives.length ? m.passives.map((id, i) => { const d = passiveDef(id);
            return '<div style="width:520px;text-align:left;border:2px solid ' + SKIN.gold + ";border-radius:6px;background:" + SKIN.goldBg + ';padding:4px 14px;line-height:1.45"><b class="hd" style="font-size:16px;color:' + SKIN.gold + '">' + (d?.floor ?? i + 1) + " 階　" + esc(d?.name ?? "？") + "</b><br>" + esc(d?.text ?? "") + "</div>"; }).join("") : "<div>まだ選んでいない。</div>");
    }
    else
    {
        const count = new Map<string, { c: Card; n: number }>();
        for (const c of m.deck) { const k = c.a + "/" + c.g + "/" + c.n; const e = count.get(k); if (e) e.n++; else count.set(k, { c, n: 1 }); }
        const chips = [...count.values()].sort((x, y) => (y.c.a + y.c.g) - (x.c.a + x.c.g)).map(({ c, n }) =>
            '<span style="display:inline-block;margin:3px;padding:3px 8px;border:2px solid ' + (c.a > 0 && c.g > 0 ? SKIN.gold : c.a > 0 ? SKIN.atk : SKIN.def) + ';border-radius:6px;font-size:13px">' +
            (c.a > 0 && c.g > 0 ? "反撃 " + c.a + "／" + c.g : c.a > 0 ? "攻撃 " + c.a : "守り " + c.g) + "＋".repeat(c.n) + (n > 1 ? " ×" + n : "") + "</span>").join("");
        body = '<div style="max-width:620px;line-height:1.9">' + chips + "</div>";
    }
    return '<div class="over" style="background:var(--dark);gap:10px;padding:10px 0"><div class="t" style="font-size:30px">' + who_ + " の持ち物</div>" +
        '<div style="display:flex;gap:8px">' + pick + '</div><div style="display:flex;gap:8px">' + tabs + '</div>' + worn + '<div class="bag' + (worn ? " mid" : "") + '">' + body + "</div>" +
        '<button class="btn flow go" data-act="invclose">閉じる</button></div>';
}

function overlay(title: string, text: string, act: string, label: string): string
{
    return '<div class="over"><div class="t">' + title + "</div><div>" + text + '</div><button class="btn flow go" data-act="' + act + '">' + label + "</button></div>";
}

function titleHtml(): string
{
    const has = readSave() !== null, mp = readMp();
    return '<div class="over" style="background:' + SKIN.paper + '"><div class="t" style="font-size:56px">Mazemaw</div><div>道で別れた仲間と合流して、集めて合成したカードで、みんなで大ボスを倒す。</div>' +
        '<div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;max-width:620px">' +
        (has ? '<button class="btn flow go" data-act="resume">ひとり：つづきから</button>' : "") + '<button class="btn flow ' + (has ? "" : "go") + '" data-act="new">' + (has ? "ひとり：はじめから" : "ひとりで遊ぶ") + "</button>" +
        '<button class="btn flow go" data-act="menu">みんなで遊ぶ</button>' +
        (mp ? '<button class="btn flow" data-act="mpresume">みんなでつづきから（' + mp.names.length + "人）</button>" : "") +
        "</div></div>";
}

function menuHtml(): string
{
    return '<div class="over" style="background:' + SKIN.paper + '"><div class="t" style="font-size:34px">みんなで遊ぶ</div>' +
        '<div>名前：<input id="nm" class="inp" maxlength="12" value="' + esc(app.myName) + '" placeholder="なまえ"></div>' +
        '<div style="display:flex;gap:30px;align-items:center"><div><button class="btn flow go" data-act="create">部屋を作る</button></div><div>または</div>' +
        '<div><input id="cd" class="inp" maxlength="5" value="' + esc(app.code) + '" placeholder="コード5文字" style="width:150px;text-transform:uppercase"> <button class="btn flow" data-act="join">入る</button></div></div>' +
        '<div style="color:' + SKIN.sub + ';font-size:13px;min-height:20px">' + esc(app.status) + '</div><button class="btn flow" data-act="back">もどる</button></div>';
}

function lobbyHtml(): string
{
    const r = app.room as Room;
    const list = app.lobbyNames.map(p => (p.i === app.me ? "★" : "") + esc(p.name)).join("　／　");
    return '<div class="over" style="background:' + SKIN.paper + '"><div>部屋のコード</div><div class="t" style="font-size:54px;letter-spacing:8px;user-select:text;-webkit-user-select:text">' + esc(r.code) + '</div><button class="btn flow" data-act="copy" style="min-height:36px;padding:6px 16px;font-size:14px">コードをコピー</button>' +
        '<div style="font-size:13px;color:' + SKIN.sub + '">友だちに、このコードを教えてください（4人まで）</div><div>いま：' + list + "</div>" +
        '<div style="color:' + SKIN.sub + ';font-size:13px;min-height:20px">' + esc(app.status) + '</div>' +
        (r.isHost ? '<button class="btn flow go' + (app.lobbyNames.length >= 2 ? "" : " dim") + '" data-act="go">始める（2人から）</button>' : "<div>ホストが始めるのを待っています…</div>") +
        '<button class="btn flow" data-act="leave">やめる</button></div>';
}

function currentScene(): Scene | "title" | "menu" | "lobby"
{
    if (app.view === "title" || app.view === "menu" || app.view === "lobby") return app.view;
    return app.run ? sceneOf(app.run, ME) : "title";
}

function render(): void
{
    const sc = currentScene(), rewardOf = (p: number): boolean => app.run?.ev[p]?.type === "reward";
    if (!rewardOf(ME)) app.loot = freshLoot();
    stageEl.dataset.screen = sc;
    let h = "";
    if (sc === "title") h = titleHtml();
    else if (sc === "menu") h = menuHtml();
    else if (sc === "lobby") h = lobbyHtml();
    else if (sc === "map")
    {
        const run = app.run as Run;
        if (app.watch !== null && watchable(run, ME).includes(app.watch)) h = sceneOf(run, app.watch) === "battle" ? battleHtml(app.watch) : eventHtml(app.watch);
        else { app.watch = null; h = mapHtml(); }
    }
    else if (sc === "battle") h = battleHtml();
    else if (sc === "event") h = eventHtml();
    else if (sc === "passive") h = passiveHtml();
    else if (sc === "floorclear")
    {
        const run = app.run as Run, waiting = run.ready.includes(ME);
        h = mapHtml() + overlay("勝利！", run.floorIndex + 1 + " 階のボスを倒した！" + (waiting ? "<br>ほかの人を待っている…" : ""), "next", waiting ? "待っている…" : "次の階へ");
    }
    else
    {
        const won = (app.run as Run).status === "won";
        h = (won ? overlay("クリア！", "3つの階をぬけて、大ボスを倒した。", "again", "もう一度") : overlay("全滅…", "体力が0になった。", "again", "もう一度"));
        if (app.room) h = h.replace('data-act="again"', 'data-act="leave"').replace("もう一度", "タイトルへ");
    }
    if (app.run && app.view === "play" && app.run.floor.bossFinder !== null && app.bossAnnounced !== app.run.floorIndex) { app.bossAnnounced = app.run.floorIndex; h += '<div class="bossflash"><div>ボス発見！</div></div>'; }
    if (app.run && app.run.floor.bossFinder === null) app.bossAnnounced = -1;
    if (app.inv && app.run && app.view === "play") h += inventoryHtml();
    if (app.paused) h += overlay("止まった", esc(app.paused), "leave", "タイトルへ");
    const inBattle = sc === "battle" || (sc === "map" && app.watch !== null && sceneOf(app.run as Run, app.watch) === "battle");      // 仲間の戦いの観戦も、同じ背景
    const inLoot = (sc === "event" && rewardOf(ME)) || (sc === "map" && app.watch !== null && rewardOf(app.watch));      // ご褒美は、戦った場所の床に落ちている
    stageEl.toggleAttribute("data-loot", inLoot);
    setStage(stageEl, h, inBattle || inLoot ? (app.run as Run).floorIndex : null);
    if (app.run) { preloadBackdrop(app.run.floorIndex); preloadItems(); preloadGear(); }
    const mine = app.run?.members[ME]?.char;
    if (mine) preloadHero(mine);
    mountHero();
    mountMap(mapScene);
    mountLoot(stageEl);
    app.loot.fx = null;
    if (app.fx) { const e = document.getElementById("fx"); if (e) { e.textContent = app.fx; if (app.fxSide === "enemy") e.style.animationDelay = playHero("attack") + "s"; e.classList.add("on"); } app.fx = ""; }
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
        onLobby: (players: { i: number; name: string }[], you: number) => { app.lobbyNames = players; app.me = ME = you; app.view = "lobby"; render(); },
        onStatus: (t: string) => { app.status = t; render(); },
        onStart: () =>
        {
            const room = app.room as Room;
            app.names = []; app.lobbyNames.forEach(p => { app.names[p.i] = p.name; });
            if (room.isHost)
            {
                const run = resumeRun ?? newRun(crypto.getRandomValues(new Uint32Array(1))[0] as number, app.lobbyNames.length);
                app.run = run; app.view = "play"; app.me = ME = 0; app.paused = null;
                app.log = [resumeRun ? "続きから始めた。" : "迷宮に入った。みんなで1マスずつ進もう。"]; app.msg = "進みたいマスを押してください（光っているマス）";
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
    app.room?.close(); app.room = null; app.run = null; app.view = "title"; app.paused = null; app.status = ""; app.lobbyNames = []; app.names = []; app.me = ME = 0; pendingBefore = "map";
    render();
}

function onClick(ev: Event): void
{
    const t = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!t) return;
    const a = t.dataset.act as string, i = Number(t.dataset.i ?? -1);
    if (a === "menu") { loadName(); app.status = ""; app.view = "menu"; render(); }
    else if (a === "back") { app.view = "title"; render(); }
    else if (a === "create") { app.status = "部屋を作っている…"; app.room = createRoom(myNameOrDefault(), roomEvents(null)); app.view = "lobby"; app.lobbyNames = []; render(); }
    else if (a === "join")
    {
        const code = app.code.trim();
        if (code.length < 5) { app.status = "コードは5文字です"; render(); return; }
        app.status = "部屋に入っている…"; app.room = joinRoom(code, myNameOrDefault(), roomEvents(null)); app.view = "lobby"; app.lobbyNames = []; render();
    }
    else if (a === "go") { if (!app.room?.start()) { app.status = "2人以上そろってから、始められます"; render(); } }
    else if (a === "watch") { app.watch = i; render(); }
    else if (a === "tab") { app.shopTab = i; render(); }
        else if (a === "opt") dispatch({ t: "event", c: "opt", i });
        else if (a === "carry") dispatch({ t: "carry", to: i });
    else if (a === "putdown") dispatch({ t: "putdown" });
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
    else if (a === "invclose") { app.inv = false; render(); }
    else if (a === "drop") dispatch({ t: "drop", i });
    else if (a === "unwatch") { app.watch = null; render(); }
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
    else if (a === "new") { clearSave(); newGame(); }
    else if (a === "resume") { const r = readSave(); if (r) resume(r); else newGame(); }
    else if (a === "again") { clearSave(); newGame(); }
    else if (a === "next") dispatch({ t: "next" });
    else if (a === "memomode") { app.memo = app.memo ? null : "danger"; render(); }
    else if (a === "memomark") { app.memo = t.dataset.m ?? "danger"; render(); }
    else if (a === "tile") { const x = Number(t.dataset.x), y = Number(t.dataset.y); if (app.memo) { const cur = (app.run as Run).floor.memos?.[x + "," + y]?.[ME]; dispatch({ t: "memo", x, y, m: app.memo === "clear" || cur === app.memo ? null : app.memo }); return; } if (app.pickTile !== null) dispatch({ t: "use", i: app.pickTile, x, y, ...(app.pickWith === undefined ? {} : { to: app.pickWith }) }); else dispatch({ t: "move", x, y }); }
    else if (a === "foe") { app.target = i; render(); }
    else if (a === "card") onCard(i);
    else if (a === "merge") onMerge();
    else if (a === "end") dispatch({ t: "end" });
    else if (a === "pas") { app.pas = t.dataset.id ?? null; render(); }
    else if (a === "pasok") { if (app.pas) dispatch({ t: "passive", id: app.pas }); }
    else if (a === "skill") dispatch({ t: "skill", k: t.dataset.k as ActiveFx });
    else if (a === "pay") dispatch({ t: "event", c: "pay" });
    else if (a === "deck") { const run = app.run as Run; window.alert("デッキ：" + (run.members[ME]?.deck ?? []).map(c => (c.a ? "打" + c.a : "") + (c.g ? "守" + c.g : "")).join("　")); }
    else if (a === "pick") dispatch({ t: "event", c: "pick", i });
    else if (a === "take") { const k = t.dataset.k === "relic" ? "relic" : "coin"; app.loot[k] = true; app.loot.fx = k; render(); }
    else if (a === "lootcards") { app.loot.open = true; render(); }
    else if (a === "lootpick" || a === "lootskip") { app.loot.pick = a === "lootpick" ? i : -1; app.loot.open = false; render(); }
    else if (a === "lootgo")
    {
        const k = app.loot.pick;
        if (k === null) { app.loot.open = true; render(); }      // カードを選び忘れたまま進まないように、先に選んでもらう
        else dispatch(k < 0 ? { t: "event", c: "skip" } : { t: "event", c: "pick", i: k });
    }
    else if (a === "sell") dispatch({ t: "sell", slot: t.dataset.slot as "weapon" | "armor" | "item", i });
    else if (a === "buy") dispatch({ t: "buy", sid: String(t.dataset.sid ?? "") });
    else if (a === "shopout") dispatch({ t: "event", c: "leave" });
    else if (a === "heal" || a === "up" || a === "hit" || a === "skip") dispatch({ t: "event", c: a });
}

function fit(): void
{
    const sc = Math.min(innerWidth / SIZE.stageW, innerHeight / SIZE.stageH);
    stageEl.style.transform = "scale(" + sc + ")";
    rotEl.style.display = innerHeight > innerWidth ? "block" : "none";
}

export function start(stage: HTMLElement, rot: HTMLElement): void
{
    stageEl = stage; rotEl = rot;
    stage.addEventListener("click", onClick);
    stage.addEventListener("input", e =>
    {
        const t = e.target as HTMLInputElement;
        if (t.id === "nm") app.myName = t.value; else if (t.id === "cd") app.code = t.value.toUpperCase();
    });
    addEventListener("resize", fit);
    render(); fit();
}
