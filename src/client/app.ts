// 画面（ブラウザ）側：地図・戦闘・イベントの画面と、操作。ルールは src/core にあり、ここは表示と入力だけにする。
// いまは1人用（ひとり用の試し遊び）。仲間との通信は #7 以降で、ここに重ねる。
import {
    Card, Entry, MAX_FLOOR, Run, canFight, defeated, endRound, endTurn, allDone, finishBoss, finishEvent, intent, mergeInHand, move, moves,
    newRun, nextBattleRound, nextFloor, nextRound, parseSave, playCard, restHeal, restUpgrade, retreat, rewardChoices, serialize, settleBattle,
    startBossBattle, startSoloBattle, trapHit, visible, addCard, alive,
} from "../core";
import { SKIN, SIZE } from "./skin";

type Screen = "title" | "map" | "battle" | "event" | "floorclear" | "end";
type EventType = "chest" | "reward" | "rest" | "trap";
interface EventState { type: EventType; choices: Card[]; back: [number, number] }

interface App
{
    run: Run | null;
    screen: Screen;
    ev: EventState | null;
    msg: string;
    log: string[];
    mergeMode: boolean;
    sel: number[];
    bmsg: string;
    fx: string;
}

const SAVE_KEY = "mazemaw-save";
const ME = 0;
const app: App = { run: null, screen: "title", ev: null, msg: "", log: [], mergeMode: false, sel: [], bmsg: "", fx: "" };
let stageEl: HTMLElement, rotEl: HTMLElement;

const TILE_MARK: Record<string, string> = { fight: "敵", chest: "箱", rest: "憩", trap: "罠", boss: "主", empty: "", start: "" };
const TILE_NAME: Record<string, string> = { fight: "戦闘", chest: "宝箱", rest: "休憩", trap: "罠", boss: "ボス", empty: "何もない", start: "スタート" };

// ---------- 保存 ----------
function readSave(): Run | null
{
    try { const t = localStorage.getItem(SAVE_KEY); if (!t) return null; const r = parseSave(t); return r.ok && r.run.status === "playing" ? r.run : null; } catch { return null; }
}
/** 地図の画面に戻ったときだけ保存する（イベントや戦いの途中は保存しない。続きは、そのマスの手前から） */
function save(): void { if (app.run) try { localStorage.setItem(SAVE_KEY, serialize(app.run)); } catch { /* 保存できなくても遊べる */ } }
function clearSave(): void { try { localStorage.removeItem(SAVE_KEY); } catch { /* 何もしない */ } }

// ---------- 流れ ----------
function newGame(): void
{
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
    app.run = newRun(seed, 1);
    app.log = ["迷宮に入った。1マスずつ進もう。"];
    app.msg = "進みたいマスを押してください（光っているマス）";
    toMap(); save();
}
function resume(run: Run): void
{
    app.run = run; app.log = ["続きから始めた。"]; app.msg = "進みたいマスを押してください（光っているマス）"; toMap();
}
function toMap(): void { app.screen = "map"; app.ev = null; app.mergeMode = false; app.sel = []; render(); }

/** 済んだ人が全員なら、次の一歩へ。地図の画面に戻して保存 */
function afterStep(): void
{
    const run = app.run as Run;
    nextRound(run.floor);
    app.msg = "次のマスを選ぼう。";
    toMap(); save();
}

function onTile(x: number, y: number): void
{
    const run = app.run as Run;
    const back = [...(run.floor.pos[ME] as [number, number])] as [number, number];
    const e: Entry | null = move(run.floor, ME, x, y);
    if (!e) return;
    if (!e.event)
    {
        app.log.push(e.tile === "empty" ? "何もなかった。" : "来たことのあるマス。");
        app.msg = e.tile === "empty" ? "何もなかった。次のマスへ。" : "次のマスへ。";
        afterStep(); return;
    }
    app.log.push("「" + TILE_NAME[e.tile] + "」のマスに入った。");
    if (e.tile === "fight" || e.tile === "boss")
    {
        if (!canFight(run, ME))
        {
            retreat(run.floor, ME, back); app.log.push("倒れているので戦えない。休憩か次の階で戻ろう。");
            app.msg = "倒れているので、戦えない（引き返した）。"; afterStep(); return;
        }
        if (e.tile === "boss") startBossBattle(run, ME); else startSoloBattle(run, ME);
        app.screen = "battle"; app.mergeMode = false; app.sel = []; app.bmsg = ""; render(); return;
    }
    app.ev = { type: e.tile as EventType, choices: e.tile === "chest" ? rewardChoices(run) : [], back };
    app.screen = "event"; render();
}

// ---------- 戦闘 ----------
function onCard(i: number): void
{
    const run = app.run as Run, b = run.battle;
    if (!b || defeated(b)) return;
    if (app.mergeMode)
    {
        const k = app.sel.indexOf(i);
        if (k >= 0) app.sel.splice(k, 1); else if (app.sel.length < 2) app.sel.push(i);
        if (app.sel.length === 2)
        {
            const [a, c] = app.sel as [number, number];
            const x = (b.st[ME]?.hand[a]) as Card, y = (b.st[ME]?.hand[c]) as Card;
            if (mergeInHand(b, ME, a, c))
            {
                const n = (b.st[ME]?.hand[(b.st[ME]?.hand.length ?? 1) - 1]) as Card;
                app.bmsg = "合成！ " + (x.a || x.g) + " ＋ " + (y.a || y.g) + " → " + (n.a || n.g); app.fx = (x.a || x.g) + " ＋ " + (y.a || y.g) + " → " + (n.a || n.g);
            }
            app.mergeMode = false; app.sel = [];
        }
        render(); return;
    }
    const s = b.st[ME]; if (!s) return;
    if (s.energy < 1) { app.bmsg = "エネルギーが足りない。ターン終了を押そう。"; render(); return; }
    const c = s.hand[i]; if (!c) return;
    if (playCard(b, ME, i))
    {
        app.bmsg = c.a ? c.a + " ダメージ！" : "守り ＋" + c.g; app.fx = c.a ? "－" + c.a : "守り ＋" + c.g;
        if (defeated(b)) { winBattle(); return; }
    }
    render();
}
function onMerge(): void
{
    const b = (app.run as Run).battle; if (!b || defeated(b) || (b.st[ME]?.energy ?? 0) < 1) return;
    app.mergeMode = !app.mergeMode; app.sel = []; render();
}
function onEndTurn(): void
{
    const run = app.run as Run, b = run.battle; if (!b || defeated(b)) return;
    endTurn(b, ME);
    if (!allDone(b)) { render(); return; }
    const r = endRound(b);
    const d = r.damage[ME] ?? 0;
    app.bmsg = d ? "敵の攻撃！ " + d + " ダメージをくらった" : "守りで、攻撃を完全に防いだ！"; app.fx = d ? "－" + d : "防いだ！";
    if (r.lost) { settleBattle(run, false); app.screen = "end"; clearSave(); render(); return; }
    nextBattleRound(run); app.mergeMode = false; app.sel = []; render();
}
function winBattle(): void
{
    const run = app.run as Run, b = run.battle; if (!b) return;
    const boss = b.kind === "boss";
    settleBattle(run, true);
    app.log.push("戦いに勝った！");
    if (boss) { finishBoss(run.floor); app.screen = "floorclear"; render(); return; }
    app.ev = { type: "reward", choices: rewardChoices(run), back: run.floor.pos[ME] as [number, number] };
    app.screen = "event"; render();
}
function onFloorClear(): void
{
    const run = app.run as Run;
    nextFloor(run);
    if (run.status === "won") { app.screen = "end"; clearSave(); render(); return; }
    app.log.push((run.floorIndex + 1) + " 階に進んだ。体力が少し戻った。"); app.msg = "新しい階だ。進みたいマスを押そう。"; toMap(); save();
}

// ---------- イベント ----------
function finishEv(msg: string): void
{
    const run = app.run as Run;
    finishEvent(run.floor, ME); app.log.push(msg); app.msg = msg; afterStep();
}
function onEvent(action: string, i: number): void
{
    const run = app.run as Run, ev = app.ev; if (!ev) return;
    if (action === "pick") { const c = ev.choices[i]; if (c) { addCard(run, ME, c); finishEv("カードを手に入れた（デッキ " + (run.members[ME]?.deck.length ?? 0) + " 枚）"); } return; }
    if (action === "heal") { const n = restHeal(run, ME); finishEv("体力を " + n + " 回復した。"); return; }
    if (action === "up")
    {
        const u = restUpgrade(run, ME);
        finishEv(u ? "カードが「強打＋ " + u.a + "」になった。" : "強くできるカードがなかった。"); return;
    }
    if (action === "hit") { const n = trapHit(run, ME); finishEv(n ? "罠で " + n + " ダメージ。先へ進もう。" : "罠を抜けた。"); return; }
    if (action === "skip") { retreat(run.floor, ME, ev.back); app.log.push("引き返した。"); app.msg = "引き返した。このマスは、あとで。"; afterStep(); return; }
}

// ---------- 表示 ----------
const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

function topbar(): string
{
    const run = app.run as Run;
    const stateOf = (p: number): string =>
    {
        const m = run.members[p]; if (m && m.hp <= 0) return "倒れている";
        if (app.screen === "battle") return p === ME ? "あなたの番…" : "";
        const st = run.floor.step[p];
        return st === "wait" ? "待っている" : st === "event" ? "選んでいる…" : "進行中…（あなたの番）";
    };
    let h = "";
    for (let p = 0; p < 4; p++)
    {
        const m = run.members[p];
        if (!m) { h += '<div class="pl" style="left:' + (12 + p * 196) + 'px;opacity:.35"><b>空き</b></div>'; continue; }
        const s = stateOf(p);
        h += '<div class="pl ' + (p === ME ? "me" : "") + '" style="left:' + (12 + p * 196) + 'px"><b>' + (p === ME ? "★自分" : "P" + (p + 1)) + "</b>　体力 " + m.hp + "<br><small class=\"" + (m.hp <= 0 ? "dn" : s.includes("…") ? "go" : "") + '">' + s + "</small></div>";
    }
    return h;
}

function mapHtml(): string
{
    const run = app.run as Run, fs = run.floor, W = fs.map.w, H = fs.map.h;
    const near = moves(fs, ME);
    const gx = 200 + Math.floor((308 - W * SIZE.tile) / 2), gy = 76;
    let t = "";
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    {
        const v = visible(fs, x, y), tile = fs.map.tiles[y]?.[x];
        const isNear = near.some(([a, b]) => a === x && b === y);
        const here = fs.pos[ME]?.[0] === x && fs.pos[ME]?.[1] === y;
        const label = v === "fog" ? "？" : tile?.cleared && (v === "fight" || v === "boss" || v === "chest" || v === "rest" || v === "trap") ? "済" : (TILE_MARK[v] ?? "");
        t += '<button class="tile ' + (v === "fog" ? "fog" : "") + " " + (isNear ? "near" : "") + " " + (here ? "cur" : "") + '" data-act="tile" data-x="' + x + '" data-y="' + y + '" style="left:' + (gx + x * SIZE.tile) + "px;top:" + (gy + y * SIZE.tile) + 'px"' + (isNear ? "" : " tabindex=-1") + ">" + label + "</button>";
    }
    const pos = fs.pos[ME] as [number, number];
    const dot = '<div class="dot" style="background:' + SKIN.allies[0] + ";left:" + (gx + pos[0] * SIZE.tile + 15) + "px;top:" + (gy + pos[1] * SIZE.tile + 15) + 'px"></div>';
    const logs = app.log.slice(-8).reverse().map((l, i) => '<div style="opacity:' + (1 - i * 0.1) + '">・' + esc(l) + "</div>").join("");
    return topbar() +
        '<div class="panel" style="left:12px;top:70px;width:176px;height:326px"><h4>凡例</h4>？ まだ見ていない<br>敵 戦闘　箱 宝箱<br>憩 休憩　罠 罠<br>主 ボス　済 済み<br><span style="color:' + SKIN.gold + '">●</span> 自分<br><br><h4>この階</h4>' + (run.floorIndex + 1) + " 階／" + MAX_FLOOR + " 階建て<br>ボスは、どこかに隠れている" +
        '<button class="btn" data-act="deck" style="left:10px;bottom:10px;width:154px;height:40px">デッキ ' + (run.members[ME]?.deck.length ?? 0) + " 枚 ≡</button></div>" +
        t + dot +
        '<div class="panel" style="left:520px;top:70px;width:268px;height:326px;overflow:hidden"><h4>出来事</h4>' + logs + "</div>" +
        '<div class="bar">' + esc(app.msg) + "</div>";
}

function cardHtml(c: Card, i: number, sel: boolean): string
{
    const atk = c.a > 0 && c.g === 0, mix = c.a > 0 && c.g > 0;
    const name = (mix ? "反撃" : atk ? (c.n ? "強打" : "打") : (c.n ? "鉄壁" : "守")) + "＋".repeat(c.n);
    const col = mix ? SKIN.mix : atk ? SKIN.atk : SKIN.def;
    return '<button class="card ' + (sel ? "sel" : "") + '" data-act="card" data-i="' + i + '" style="left:' + (40 + i * 88) + 'px;top:296px"><span class="nm">' + name + '</span><span class="ic" style="background:' + col + '">' + (mix ? "両" : atk ? "攻" : "守") + '</span><span class="v">' + (c.a || "") + (c.a && c.g ? "／" : "") + (c.g || "") + "</span></button>";
}

function enemySvg(boss: boolean): string
{
    const f = boss ? SKIN.boss : SKIN.enemy;
    return '<svg class="abs" style="left:300px;top:66px" width="200" height="150" viewBox="-4 -8 56 56"><path d="M6 8 L10 -4 L18 5 M34 5 L42 -4 L44 10" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><path d="M4 22 C2 4 14 2 22 3 C36 2 46 6 44 24 C46 38 32 42 22 41 C10 42 2 36 4 22Z" fill="' + f + '" stroke="' + SKIN.ink + '" stroke-width="1.5"/><circle cx="15" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="31" cy="20" r="5.2" fill="' + SKIN.eyeWhite + '"/><circle cx="16" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><circle cx="30" cy="21" r="2.2" fill="' + SKIN.eyeDark + '"/><path d="M13 32 Q23 38 33 31" fill="none" stroke="' + SKIN.ink + '" stroke-width="1.6" stroke-linecap="round"/></svg>';
}

function battleHtml(): string
{
    const run = app.run as Run, b = run.battle;
    if (!b) return "";
    const s = b.st[ME], d = intent(b), blk = s?.block ?? 0, take = Math.max(0, d.dmg - blk), en = s?.energy ?? 0;
    const hand = (s?.hand ?? []).map((c, i) => cardHtml(c, i, app.sel.includes(i))).join("");
    const allies = alive(b).filter(p => p !== ME);
    return topbar() + enemySvg(b.kind === "boss") +
        '<div class="abs hd" style="left:250px;width:300px;top:222px;text-align:center;font-size:18px">' + esc(b.enemy.name) + "　体力 " + Math.max(0, b.enemy.hp) + "／" + b.enemy.max + "</div>" +
        '<div class="hpbar" style="left:310px;width:180px;top:248px"><i style="width:' + Math.max(0, b.enemy.hp) / b.enemy.max * 100 + '%"></i></div>' +
        '<div class="intent" style="left:240px;width:320px;top:260px">次の行動：<b>' + d.dmg + "</b> ダメージ" + (d.target === "all" ? "（全員）" : "") + (blk ? "　→ 守り " + blk + " で <b>" + take + "</b>" : "") + "</div>" +
        '<div class="panel" style="left:12px;top:70px;width:200px;height:190px"><h4>仲間の戦況</h4>' + (allies.length ? "仲間が戦っている" : "ひとりで戦っている") + '<br><span style="color:' + SKIN.sub + ';font-size:12px">先に終えた人は、待ちながら見られる</span></div>' +
        '<div class="panel" style="left:588px;top:70px;width:200px;height:190px"><h4>' + (app.mergeMode ? "合成" : "手のうち") + "</h4>" + (app.mergeMode ? "合成する2枚を選ぼう<br>（同じ種類だと強くなる）" : "カードを押して出す。<br>エネルギーが1減る。") +
        '<br><br>エネルギー <b class="hd" style="font-size:18px;color:' + SKIN.gold + '">' + "●".repeat(en) + "○".repeat(Math.max(0, 3 - en)) + '</b><br>守り <b class="hd" style="font-size:18px">' + blk + "</b></div>" +
        hand +
        '<button class="btn ' + (app.mergeMode ? "on" : "") + " " + (en < 1 ? "dim" : "") + '" data-act="merge" style="left:596px;top:296px;width:190px;height:44px">合成（エネルギー1）</button>' +
        '<button class="btn go" data-act="end" style="left:596px;top:350px;width:190px;height:44px">ターン終了</button>' +
        '<div class="fx" id="fx" style="top:150px"></div>' +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">' + esc(app.bmsg || (run.floorIndex + 1) + " 階　" + b.enemy.name + "との戦い") + "</div>";
}

function pic(type: EventType): string
{
    const ink = SKIN.ink;
    if (type === "chest") return '<rect x="60" y="90" width="120" height="70" rx="6" fill="' + SKIN.wood + '" stroke="' + ink + '" stroke-width="3"/><path d="M60 90 Q120 40 180 90Z" fill="' + SKIN.woodLight + '" stroke="' + ink + '" stroke-width="3"/><rect x="108" y="100" width="24" height="26" fill="' + SKIN.gold + '" stroke="' + SKIN.dark + '" stroke-width="2"/>';
    if (type === "reward") return '<rect x="70" y="50" width="100" height="130" rx="8" fill="' + SKIN.cardBg + '" stroke="' + SKIN.gold + '" stroke-width="3"/><circle cx="120" cy="110" r="26" fill="' + SKIN.atk + '" stroke="' + ink + '" stroke-width="2"/>';
    if (type === "rest") return '<path d="M120 50 C90 100 80 140 120 170 C160 140 150 100 120 50Z" fill="' + SKIN.fire + '" stroke="' + SKIN.gold + '" stroke-width="3"/><rect x="85" y="170" width="70" height="10" rx="3" fill="' + SKIN.wood + '"/>';
    return '<path d="M40 150 L70 100 L100 150 L130 100 L160 150 L190 100 L200 150Z" fill="' + SKIN.stone + '" stroke="' + ink + '" stroke-width="3"/><rect x="30" y="150" width="180" height="14" fill="' + SKIN.stoneDark + '"/>';
}

function eventHtml(): string
{
    const run = app.run as Run, ev = app.ev as EventState, hp = run.members[ME]?.hp ?? 0;
    const title = { chest: "宝箱を見つけた！", reward: "ご褒美のカード", rest: "休める場所だ", trap: "罠だ！" }[ev.type];
    let body = "", btns = "";
    if (ev.type === "chest" || ev.type === "reward")
    {
        body = ev.type === "chest" ? "中にはカードが3枚入っている。1枚だけ持っていける。" : "戦いのご褒美だ。カードを1枚えらぼう。";
        btns = ev.choices.map((c, i) => cardHtml(c, i, false).replace('data-act="card"', 'data-act="pick"').replace(/left:\d+px;top:296px/, "left:" + (296 + i * 92) + "px;top:236px")).join("");
    }
    else if (ev.type === "rest")
    {
        body = hp <= 0 ? "たき火の暖かさで、倒れていた体が動く。" : "たき火の暖かさに、少し気持ちが落ち着く。どうする？";
        btns = '<button class="btn" data-act="heal" style="left:300px;top:220px;width:250px;height:48px">体力を12回復する</button><button class="btn" data-act="up" style="left:300px;top:278px;width:250px;height:48px">カードを1枚、強くする（＋25％）</button>';
    }
    else
    {
        body = "床に、仕掛けが見える。さあどうする？";
        btns = '<button class="btn" data-act="hit" style="left:300px;top:220px;width:250px;height:48px">走り抜ける（体力－5）</button><button class="btn" data-act="skip" style="left:300px;top:278px;width:250px;height:48px">引き返す（このマスは、あとで）</button>';
    }
    return topbar() +
        '<svg class="abs" style="left:24px;top:80px" width="240" height="240" viewBox="0 0 240 240"><rect x="2" y="2" width="236" height="236" rx="8" fill="' + SKIN.dark + '" stroke="' + SKIN.ink + '" stroke-width="2"/>' + pic(ev.type) + "</svg>" +
        '<div class="abs hd" style="left:296px;top:96px;font-size:30px;color:' + SKIN.gold + '">' + title + "</div>" +
        '<div class="abs" style="left:296px;top:150px;width:470px;font-size:15px;line-height:1.7">' + body + "</div>" + btns +
        '<div class="panel" style="left:24px;top:330px;width:240px;height:60px;padding:6px 10px;font-size:12px">体力 ' + hp + "／40　デッキ " + (run.members[ME]?.deck.length ?? 0) + " 枚</div>" +
        '<div class="bar" style="bottom:6px;height:30px;padding:4px 12px;font-size:12px">選んだら、地図にもどります。</div>';
}

function overlay(title: string, text: string, act: string, label: string): string
{
    return '<div class="over"><div class="t">' + title + "</div><div>" + text + '</div><button class="btn flow go" data-act="' + act + '">' + label + "</button></div>";
}

function titleHtml(): string
{
    const has = readSave() !== null;
    return '<div class="over" style="background:' + SKIN.paper + '"><div class="t" style="font-size:56px">Mazemaw</div><div>道で別れた仲間と合流して、集めて合成したカードで、みんなで大ボスを倒す。<br><span style="color:' + SKIN.sub + '">（いまは、ひとり用の試し遊びです）</span></div>' +
        (has ? '<button class="btn flow go" data-act="resume">つづきから</button>' : "") + '<button class="btn flow ' + (has ? "" : "go") + '" data-act="new">' + (has ? "はじめから" : "はじめる") + "</button></div>";
}

function render(): void
{
    stageEl.dataset.screen = app.screen;
    let h = "";
    if (app.screen === "title") h = titleHtml();
    else if (app.screen === "map") h = mapHtml();
    else if (app.screen === "battle") h = battleHtml();
    else if (app.screen === "event") h = eventHtml();
    else if (app.screen === "floorclear") h = (app.run ? battleHtml() : "") + overlay("勝利！", (app.run as Run).floorIndex + 1 + " 階のボスを倒した！", "next", "次の階へ");
    else
    {
        const won = (app.run as Run).status === "won";
        h = (won ? overlay("クリア！", "3つの階をぬけて、大ボスを倒した。", "again", "もう一度") : overlay("全滅…", "体力が0になった。", "again", "もう一度"));
    }
    stageEl.innerHTML = h;
    if (app.fx) { const e = document.getElementById("fx"); if (e) { e.textContent = app.fx; e.classList.add("on"); } app.fx = ""; }
}

function onClick(ev: Event): void
{
    const t = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!t) return;
    const a = t.dataset.act as string, i = Number(t.dataset.i ?? -1);
    if (a === "new") { clearSave(); newGame(); }
    else if (a === "resume") { const r = readSave(); if (r) resume(r); else newGame(); }
    else if (a === "again") { clearSave(); newGame(); }
    else if (a === "next") onFloorClear();
    else if (a === "tile") onTile(Number(t.dataset.x), Number(t.dataset.y));
    else if (a === "card") onCard(i);
    else if (a === "merge") onMerge();
    else if (a === "end") onEndTurn();
    else if (a === "deck") { const run = app.run as Run; window.alert("デッキ：" + (run.members[ME]?.deck ?? []).map(c => (c.a ? "打" + c.a : "") + (c.g ? "守" + c.g : "")).join("　")); }
    else onEvent(a, i);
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
    addEventListener("resize", fit);
    render(); fit();
}
