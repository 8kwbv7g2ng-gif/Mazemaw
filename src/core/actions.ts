import { allDone, defeated, endRound, endTurn, mergeInHand, playCard } from "./battle";
import { Member, PendingEvent, Run, addCard, battleOf, canFight, joinRunBattle, nextBattleRound, nextFloor, restHeal, restUpgrade, rewardChoices, settleBattle, startBossBattle, startSoloBattle, trapHit } from "./run";
import { canJoinBoss, finishBoss, finishEvent, joinBoss, move, nextRound, publicView, retreat, spectators } from "./floor";

/**
 * 遊ぶ人の操作と、その結果。ルールはすべてここ（と battle・floor・run）にあり、画面は操作を渡して、状態を描くだけ。
 * 仲間と遊ぶときは、部屋を作った人（ホスト）だけが applyAction を呼び、できた状態を全員に配る。
 * 他の人の操作は、誰からのものかをホストが知っているので、なりすましはできない（p は通信の層が決める）。
 */
export type Action =
    | { t: "move"; x: number; y: number }
    | { t: "card"; i: number }
    | { t: "merge"; a: number; b: number }
    | { t: "end" }
    | { t: "event"; c: "pick" | "heal" | "up" | "hit" | "skip"; i?: number }
    | { t: "next" }
    | { t: "join" };            // ボスが見つかっているとき、待っている人が、ボスのもとへ駆けつける

/** 操作した本人に見せる知らせ（状態には入らない。画面のひとことと、ふわっと出る文字） */
export interface Note { msg: string; log?: string; fx?: { text: string; side: "me" | "enemy" } }
export type ActResult = { ok: true; note: Note } | { ok: false; reason: string };

const no = (reason: string): ActResult => ({ ok: false, reason });
const yes = (note: Note): ActResult => ({ ok: true, note });
const MIN_PLAYERS_NOTE = "ほかの人を待っている";

/** 全員が片づけ終わっていたら、次の一歩へ */
const advance = (run: Run): void => { nextRound(run.floor); };

export function applyAction(run: Run, p: number, a: Action): ActResult
{
    if (run.status !== "playing") return no("挑戦は終わっている");
    if (!run.members[p]) return no("その人はいない");
    switch (a.t)
    {
        case "move": return doMove(run, p, a.x, a.y);
        case "card": return doCard(run, p, a.i);
        case "merge": return doMerge(run, p, a.a, a.b);
        case "end": return doEnd(run, p);
        case "event": return doEvent(run, p, a.c, a.i ?? 0);
        case "next": return doNext(run, p);
        case "join": return doJoin(run, p);
        default: return no("知らない操作");
    }
}

function doMove(run: Run, p: number, x: number, y: number): ActResult
{
    const fs = run.floor;
    if (!Number.isInteger(x) || !Number.isInteger(y)) return no("場所が正しくない");
    if (run.ev[p] || battleOf(run, p)) return no("いまは動けない");
    const back = [...(fs.pos[p] as [number, number])] as [number, number];
    const e = move(fs, p, x, y);
    if (!e) return no("そこへは動けない");
    if (!e.event)
    {
        const msg = e.tile === "empty" ? "何もなかった。" : "来たことのあるマス。";
        advance(run);
        return yes({ msg: msg + "次のマスへ。", log: msg });
    }
    const name = ({ fight: "戦闘", chest: "宝箱", rest: "休憩", trap: "罠", boss: "ボス" } as Record<string, string>)[e.tile] ?? e.tile;
    const log = "「" + name + "」のマスに入った。";
    if (e.tile === "fight" || e.tile === "boss")
    {
        if (!canFight(run, p))
        {
            retreat(fs, p, back); advance(run);
            return yes({ msg: "倒れているので、戦えない（引き返した）。", log: "倒れているので戦えない。休憩か次の階で戻ろう。" });
        }
        if (e.tile === "fight") startSoloBattle(run, p);
        else if (!run.boss) startBossBattle(run, p);
        else { joinRunBattle(run, p); if (!fs.bossJoined.includes(p) && fs.bossFinder !== p) fs.bossJoined.push(p); }
        return yes({ msg: "", log });
    }
    const ev: PendingEvent = { type: e.tile as PendingEvent["type"], choices: e.tile === "chest" ? rewardChoices(run) : [], back };
    run.ev[p] = ev;
    return yes({ msg: "", log });
}

function doCard(run: Run, p: number, i: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p];
    if (!s || s.done) return no("この番は、もう終えている");
    if (s.energy < 1) return no("エネルギーが足りない。ターン終了を押そう。");
    const c = s.hand[i];
    if (!c || !playCard(b, p, i)) return no("そのカードは出せない");
    const note: Note = { msg: c.a ? c.a + " ダメージ！" : "守り ＋" + c.g, fx: { text: c.a ? "－" + c.a : "守り ＋" + c.g, side: c.a ? "enemy" : "me" } };
    if (defeated(b)) win(run, b);
    return yes(note);
}

function doMerge(run: Run, p: number, i: number, j: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p];
    if (!s || s.done) return no("この番は、もう終えている");
    const x = s.hand[i], y = s.hand[j];
    if (!x || !y || !mergeInHand(b, p, i, j)) return no("その2枚は合成できない");
    const n = s.hand[s.hand.length - 1] as { a: number; g: number };
    const text = (x.a || x.g) + " ＋ " + (y.a || y.g) + " → " + (n.a || n.g);
    return yes({ msg: "合成！ " + text, fx: { text, side: "me" } });
}

function doEnd(run: Run, p: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p];
    if (!s || s.done) return no("この番は、もう終えている");
    endTurn(b, p);
    if (!allDone(b)) return yes({ msg: MIN_PLAYERS_NOTE });
    const r = endRound(b);
    const d = r.damage[p] ?? 0;
    const note: Note = { msg: d ? "敵の攻撃！ " + d + " ダメージをくらった" : "守りで、攻撃を完全に防いだ！", fx: { text: d ? "－" + d : "防いだ！", side: "me" } };
    if (r.lost) { settleBattle(run, b, false); return yes(note); }
    nextBattleRound(run, b);
    return yes(note);
}

/** 戦いに勝った。ひとりの戦いならご褒美の選びへ、ボス戦なら階の終わり */
function win(run: Run, b: NonNullable<ReturnType<typeof battleOf>>): void
{
    const fs = run.floor;
    if (b.kind === "boss")
    {
        settleBattle(run, b, true);
        finishBoss(fs);
        run.solo = {}; run.ev = {};                    // 階が終わった。途中だった出来事は、そのまま閉じる
        return;
    }
    const p = b.ps[0] as number;
    settleBattle(run, b, true);
    run.ev[p] = { type: "reward", choices: rewardChoices(run), back: [...(fs.pos[p] as [number, number])] as [number, number] };
}

const ALLOWED: Record<PendingEvent["type"], string[]> = { chest: ["pick"], reward: ["pick"], rest: ["heal", "up"], trap: ["hit", "skip"] };

function doEvent(run: Run, p: number, c: string, i: number): ActResult
{
    const ev = run.ev[p];
    if (!ev) return no("選ぶ出来事がない");
    if (!(ALLOWED[ev.type] as string[]).includes(c)) return no("いまは、それは選べない");
    const fs = run.floor;
    const done = (msg: string): ActResult => { finishEvent(fs, p); delete run.ev[p]; advance(run); return yes({ msg, log: msg }); };
    if (c === "pick")
    {
        const card = ev.choices[i];
        if (!card) return no("そのカードはない");
        addCard(run, p, card);
        return done("カードを手に入れた（デッキ " + (run.members[p] as Member).deck.length + " 枚）");
    }
    if (c === "heal") return done("体力を " + restHeal(run, p) + " 回復した。");
    if (c === "up") { const u = restUpgrade(run, p); return done(u ? "カードが「強斬＋」になった（" + u.a + "）。" : "強くできるカードがなかった。"); }
    if (c === "hit") { const n = trapHit(run, p); return done(n ? "罠で " + n + " ダメージ。先へ進もう。" : "罠を抜けた。"); }
    retreat(fs, p, ev.back); delete run.ev[p]; advance(run);       // skip（引き返す）
    return yes({ msg: "引き返した。このマスは、あとで。", log: "引き返した。" });
}

function doNext(run: Run, p: number): ActResult
{
    if (!run.floor.cleared) return no("まだ階が終わっていない");
    if (!run.ready.includes(p)) run.ready.push(p);
    if (!run.floor.players.every(q => run.ready.includes(q))) return yes({ msg: MIN_PLAYERS_NOTE });
    run.ready = [];
    nextFloor(run);
    if (run.status === "won") return yes({ msg: "クリア！" });
    const n = run.floorIndex + 1;
    return yes({ msg: "新しい階だ。進みたいマスを押そう。", log: n + " 階に進んだ。体力が少し戻った。" });
}

function doJoin(run: Run, p: number): ActResult
{
    if (!run.boss) return no("ボスは、まだ見つかっていない");
    if (!canFight(run, p)) return no("倒れているので、戦えない");
    if (run.ev[p] || battleOf(run, p)) return no("いまは、行けない");
    if (!canJoinBoss(run.floor, p) || !joinBoss(run.floor, p)) return no("いまは、ボスのもとへ行けない");
    joinRunBattle(run, p);
    return yes({ msg: "ボスの戦いに加わった！ 次の番から、手札が配られる。", log: "ボスのもとへ駆けつけた。" });
}

/** 観戦できる相手。自分が先に済んで待っているとき、まだ戦ったり選んだりしている人（その人の画面を、見るだけで見られる） */
export function watchable(run: Run, p: number): number[]
{
    if (run.status !== "playing" || !spectators(run.floor).includes(p)) return [];
    return run.floor.players.filter(q => q !== p && (sceneOf(run, q) === "battle" || sceneOf(run, q) === "event"));
}

/** ボスの戦いに、駆けつけられるか（画面に、ボタンを出すかの判断） */
export const canRush = (run: Run, p: number): boolean =>
    run.status === "playing" && run.boss !== null && canFight(run, p) && !run.ev[p] && !battleOf(run, p) && canJoinBoss(run.floor, p);

/** 画面が見る場面。状態から決まる（保存・通信で状態を渡せば、画面も同じになる） */
export type Scene = "end" | "floorclear" | "battle" | "event" | "map";
export function sceneOf(run: Run, p: number): Scene
{
    if (run.status !== "playing") return "end";
    if (run.floor.cleared) return "floorclear";
    if (battleOf(run, p)) return "battle";
    if (run.ev[p]) return "event";
    return "map";
}

/** 通信で、その人に配る状態。ホストだけが持つ秘密（乱数の状態・見ていないマスの種類・ボスの場所）を取り除く */
export function viewFor(run: Run, _p: number): Run
{
    const v: Run = JSON.parse(JSON.stringify(run));
    v.seed = 0; v.rngState = 0;
    v.floor = publicView(run.floor);
    return v;
}
