import floors from "../../data/floors.json";
import { Battle, allDone, bossBody, cardStop, defeated, foeCount, foeHp, endRound, endTurn, mergeInHand, playCard, pickFoe, foeHps, useBattleItem, usePassive, canPay, payLack, ghostOf, healUp } from "./battle";
import { ACTIVES, ActiveFx, activesOf, maxHpOf, passiveDef, passiveSum } from "./passives";
import { MERGE_NO, baseName, canMerge, doneText, effDef, healText, isAttack, mergeAt, mergeText, upgradeCard, upgradeText } from "./cards";
import type { Card, CardDef } from "./cards";
import { bossHpAfterLoss } from "./enemies";
import { allDown } from "./run";
import { CURSED_CHEST_ID, CURSED_CHEST_PERCENT, TIE_PERCENT, cardLabel, choiceBlock, eventDef, eventsFor, outcomeText, runChoice, runSteps, tieOf } from "./events";
import { RELIC_DROP_PERCENT } from "./relic";
import { fxName, fxText } from "./skills";
import { gearDef, isBattleUse, perkSum } from "./gear";
import { dotDamage } from "./pressure";
import { gainCoin, income, openShop, buy, sell, currencyName } from "./shop";
import { Member, PendingEvent, Run, addCard, battleOf, canFight, gainRelic, joinRunBattle, nextBattleRound, nextFloor, pendingFloor, pickPassive, restHeal, restPay, restUpgrade, withRng, keepMerged, keepsMerged, offerKeep, rewardChoices, settleBattle, settleCoin, settleTally, markFell1, addTallyTo, startBossBattle, startSoloBattle, trapHit } from "./run";
import { POT_ID } from "./map";
import { actsOf, allFled, lostHp, stateOf, stolenFrom, traitOf } from "./traits";
import { MEMO_MARKS, MemoMark, enterShop, finishBoss, farMoves, finishEvent, markTrod, move, nextRound, publicView, itemTargets, reach, retreat, spectators } from "./floor";

/**
 * 遊ぶ人の操作と、その結果。ルールはすべてここ（と battle・floor・run）にあり、画面は操作を渡して、状態を描くだけ。
 * 仲間と遊ぶときは、部屋を作った人（ホスト）だけが applyAction を呼び、できた状態を全員に配る。
 * 他の人の操作は、誰からのものかをホストが知っているので、なりすましはできない（p は通信の層が決める）。
 */
export type Action =
    | { t: "move"; x: number; y: number }
    | { t: "card"; i: number; e?: number }
    | { t: "merge"; a: number; b: number }
    | { t: "end" }
    | { t: "event"; c: "pick" | "heal" | "up" | "hit" | "skip" | "leave" | "opt" | "pay" | "merge"; i?: number; j?: number }      // i：up は、デッキの何番目を強くするか。merge は、i がメインで j が合わせるほう
    | { t: "passive"; id: string }  // 階の最初に、パッシブを1つ選ぶ
    | { t: "skill"; k: ActiveFx }   // 戦いの中で、使いどきを自分で決めるパッシブを使う（1戦に1回）
    | { t: "sell"; slot: "weapon" | "armor" | "item"; i?: number }   // 店の中で、持ち物を半値で売る
    | { t: "use"; i: number; to?: number; x?: number; y?: number }   // マップでアイテムを使う（to＝指名する仲間、x・y＝行き先のマス）
    | { t: "carry"; to: number }    // 倒れた仲間（同じマスにいる）を運ぶ。運ぶ人が進むと、いっしょに動く
    | { t: "memo"; x: number; y: number; m: string | null }   // 地図のメモ（m が null なら消す）。いつでも書ける・全員に見える
    | { t: "shop" }                 // いるマスの店に入る（来たことのある店は、通っただけでは開かない）
    | { t: "putdown" }              // 運んでいる仲間を、そのマスに降ろす
    | { t: "drop"; i: number }      // アイテムを捨てる（いつでもできる）
    | { t: "buy"; sid: string }     // 商人から買う（商品の名前 sid で指す）
    | { t: "pick"; i: number; k: number }   // 戦いの中で、敵 i（運び屋）が出した2つの道具から、使われるほうを選ぶ（k＝0か1。番を終えるまで、選びなおせる）
    | { t: "keep"; i: number | null }   // ボスに勝ったあと、その戦いで合成したカードを1枚、デッキに残す（null なら残さない）
    | { t: "next" };

/** 戦いで何が起きたか。画面が、キャラの動きを選ぶために使う。hit＝基本の攻撃カード（とアイテム）、cast＝名前の付いた攻撃カード、guard＝敵の攻撃を防ぎきった、hurt＝敵の攻撃で体力が減った */
export const ACTS = ["hit", "cast", "guard", "hurt"] as const;
export type Act = typeof ACTS[number];
/** 操作した本人に見せる知らせ（状態には入らない。画面のひとことと、ふわっと出る文字） */
/** fx＝浮かぶ数字。sub＝数字の下に小さく出す文字（大技で付いた効果）。foes＝こちらの攻撃が当たった敵の番号（狙った敵が先）。戦いが終わると、戦いの記録ごと消えるので、そのとき見せる物も、ここで伝える：boom＝最後の敵がはじけて減った体力、fled＝飛んで逃げた敵の番号 */
export interface Note { msg: string; log?: string; fx?: { text: string; side: "me" | "enemy"; sub?: string; act?: Act; foes?: number[] }; ev?: EventResult; boom?: number; fled?: number[] }
/** ？イベントで選んだあとに見せる結果。id＝イベント、story＝結果の文、gains＝増えたり減ったりしたもの、fight＝このあと戦いになる。見せるのは本人の画面だけで、ほかの人は待たせない */
export interface EventResult { id: string; story: string[]; gains: string[]; fight: boolean }
export type ActResult = { ok: true; note: Note } | { ok: false; reason: string };

const no = (reason: string): ActResult => ({ ok: false, reason });
const yes = (note: Note): ActResult => ({ ok: true, note });
const MIN_PLAYERS_NOTE = "ほかの人を待っている";

/** 全員が片づけ終わっていたら、次の一歩へ */
const advance = (run: Run): void =>
{
    const fs = run.floor;
    if (!nextRound(fs)) return;
    const dot = dotDamage(run.floor.round);                         // 階が長引くと、毎回、全員に継続ダメージ（ボス戦の最中の人は除く）
    if (dot > 0) for (const p of run.floor.players)
    {
        const m = run.members[p] as Member;
        if (run.boss?.ps.includes(p) || perkSum(m, "noDot") > 0) continue;       // 砂時計の欠片は、継続ダメージを受けない
        m.hp = Math.max(0, m.hp - dot);
    }
    if (allDown(run)) { run.status = "lost"; return; }
    for (const p of fs.players) if ((run.members[p] as Member).hp <= 0) fs.step[p] = "wait";   // 倒れた人は歩けない（運ばれるのを待つ）
};

/** 運ばれている人を、運ぶ人と同じマスに置く（運ぶ人が倒れたら、そこで降ろす） */
function syncCarried(run: Run): void
{
    const fs = run.floor;
    if (!fs.carrying) return;
    for (const c of Object.keys(fs.carrying).map(Number))
    {
        const q = fs.carrying[c] as number;
        if (((run.members[c] as Member | undefined)?.hp ?? 0) <= 0) { delete fs.carrying[c]; continue; }
        fs.pos[q] = [...(fs.pos[c] as [number, number])] as [number, number];
    }
}

export function applyAction(run: Run, p: number, a: Action): ActResult
{
    const r = applyInner(run, p, a);
    if (r.ok)
    {
        syncCarried(run); markTrod(run.floor);
        for (const b of [run.boss, ...Object.values(run.solo)]) if (b) { settleCoin(run, b); settleTally(run, b); }
        markFell1(run);
    }
    return r;
}

function applyInner(run: Run, p: number, a: Action): ActResult
{
    if (run.status !== "playing") return no("挑戦は終わっている");
    if (!run.members[p]) return no("その人はいない");
    if (picking(run, p) && a.t !== "passive" && a.t !== "memo" && a.t !== "drop") return no("先に、この階のパッシブを選ぼう");
    switch (a.t)
    {
        case "move": return doMove(run, p, a.x, a.y);
        case "card": return doCard(run, p, a.i, a.e);
        case "merge": return doMerge(run, p, a.a, a.b);
        case "end": return doEnd(run, p);
        case "passive": return doPassive(run, p, a.id);
        case "skill": return doSkill(run, p, a.k);
        case "pick": return doPick(run, p, a.i, a.k);
        case "event": return doEvent(run, p, a.c, a.i ?? (a.c === "up" || a.c === "merge" ? -1 : 0), a.j ?? -1);
        case "keep": return doKeep(run, p, a.i);
        case "next": return doNext(run, p);
        case "use": return doUse(run, p, a);
        case "carry": return doCarry(run, p, a.to);
        case "shop": return doShop(run, p);
        case "putdown": return doPutdown(run, p);
        case "memo": return doMemo(run, p, a.x, a.y, a.m);
        case "drop": return doDrop(run, p, a.i);
        case "buy": return doBuy(run, p, a.sid);
        case "sell": return doSell(run, p, a.slot, a.i ?? 0);
        default: return no("知らない操作");
    }
}

/** その人は、いまパッシブを選んでいる最中か（戦いや出来事の途中で古いセーブを読んだときは、それが終わってから選ぶ） */
export const picking = (run: Run, p: number): boolean => pendingFloor(run, p) !== undefined && !battleOf(run, p) && !run.ev[p] && !run.floor.cleared;

function doPassive(run: Run, p: number, id: string): ActResult
{
    if (!picking(run, p)) return no("いまは、パッシブを選ぶときではない");
    if (!pickPassive(run, p, id)) return no("そのパッシブは選べない");
    const msg = "パッシブ「" + (passiveDef(id)?.name ?? "") + "」を選んだ。";
    return yes({ msg: msg + (picking(run, p) ? "" : "進みたいマスを押そう。"), log: msg });
}

/** 使いどきを自分で決めるパッシブ（ボタン）。構えるものは、もう一度押すとやめられる */
function doSkill(run: Run, p: number, k: ActiveFx): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const name = activesOf(b.st[p]?.pas).find(x => x.k === k)?.def.name;
    if (!ACTIVES.includes(k) || !name || !withRng(run, rng => usePassive(b, p, k, rng))) return no("いまは使えない（自分の番のあいだ、1戦に1回だけ）");
    const armed = b.st[p]?.pst?.arm.includes(k), used = b.st[p]?.pst?.used.includes(k);
    return yes({ msg: used ? name + "を使った。" : armed ? name + "を構えた。次に出すカードに効く。" : name + "を、やめた。" });
}

function doMove(run: Run, p: number, x: number, y: number): ActResult
{
    const fs = run.floor;
    if (!Number.isInteger(x) || !Number.isInteger(y)) return no("場所が正しくない");
    if ((run.members[p] as Member).hp <= 0) return no("倒れているので歩けない。仲間に運んでもらおう");
    if (run.ev[p] || battleOf(run, p)) return no("いまは動けない");
    const back = farMoves(fs, p).find(m => m.at[0] === x && m.at[1] === y)?.prev ?? ([...(fs.pos[p] as [number, number])] as [number, number]);      // 引き返す先は、着いたマスの1つ手前（何マスか飛ばしても、1マスずつ歩いたときと同じ所）
    const e = move(fs, p, x, y);
    if (!e) return no("そこへは動けない");
    if (e.tile === "rest" && fs.carrying?.[p] !== undefined)           // 倒れた仲間を連れて、休憩所に着いた：運ばれた人だけが回復する。運んだ人は、何も起きない（休憩はそのまま残る）
    {
        const q = fs.carrying[p] as number;
        const healed = restHeal(run, q);
        fs.pos[q] = [x, y]; delete fs.carrying[p]; fs.step[p] = "move";
        const msg = "休憩所に着いた。" + "仲間の体力が " + healed + " 戻った。";
        return yes({ msg, log: msg });
    }
    if (!e.event)
    {
        if (e.tile === "shop") return yes({ msg: "来たことのある店。寄るなら「店に入る」、通るなら次のマスへ。", log: "来たことのある店に着いた。" });
        const msg = e.tile === "empty" ? "何もなかった。" : "来たことのあるマス。";
        return yes({ msg: msg + "次のマスへ進もう。", log: msg });
    }
    const name = ({ fight: "戦闘", chest: "宝箱", rest: "休憩", trap: "罠", boss: "ボス", mystery: "？イベント", shop: "商人" } as Record<string, string>)[e.tile] ?? e.tile;
    const log = "「" + name + "」のマスに入った。";
    if (e.tile === "fight" || e.tile === "boss")
    {
        if (!canFight(run, p))
        {
            retreat(fs, p, back); fs.step[p] = "move";            // 戦えないので、引き返して、続きを進める
            return yes({ msg: "倒れているので、戦えない（引き返した）。", log: "倒れているので戦えない。休憩か次の階で戻ろう。" });
        }
        if (e.tile === "fight") startSoloBattle(run, p, true);
        else if (!run.boss) startBossBattle(run, p);
        else { joinRunBattle(run, p); if (!fs.bossJoined.includes(p) && fs.bossFinder !== p) fs.bossJoined.push(p); }
        return yes({ msg: "", log });
    }
    const ev: PendingEvent = { type: e.tile as PendingEvent["type"], choices: [], back, at: [x, y] };
    if (e.tile === "shop")
    {
        const t = fs.map.tiles[y]![x]!;
        openShop(run, t);                                             // 最初に入った人が、商人と在庫を決める（以後は全員で共通）
    }
    // ？イベント（と、一部の宝箱が変わった「呪いの宝箱」）：どのイベントかは、そのマスを最初に踏んだ人が決め、あとの人も同じ（全員同じ出来事が起きる）
    if (e.tile === "mystery" || e.tile === "chest")
    {
        const t = fs.map.tiles[y]![x]!;
        if (e.tile === "chest" && t.eid === undefined)
        {
            if (eventDef(CURSED_CHEST_ID) && withRng(run, rng => rng.int(100)) < CURSED_CHEST_PERCENT) t.eid = CURSED_CHEST_ID; else t.eid = "";
        }
        if (e.tile === "mystery" && t.eid === undefined)
        {
            const list = eventsFor(run.floorIndex + 1, run.players, run.used);
            t.eid = list.length ? withRng(run, rng => rng.pick(list)).id : "";
            if (t.eid) run.used.push(t.eid);
        }
        if (t.eid)
        {
            ev.type = "mystery"; ev.eid = t.eid;
        }
        else if (e.tile === "mystery") { finishEvent(fs, p); advance(run); return yes({ msg: "何も起きなかった。", log: "何も起きなかった。" }); }
    }
    if (e.tile === "chest" && (ev.type as string) === "chest")
    {
        const t = fs.map.tiles[y]![x]!;
        if (!t.loot) t.loot = fs.players.flatMap(q => rewardChoices(run, 1, q));        // 最初に開けた人が、中身（人数分）を決める
    }
    run.ev[p] = ev;
    if (e.tile === "mystery") meet(run, p, x, y);
    return yes({ msg: "", log });
}

/** いるマスの店に、自分で入る */
function doShop(run: Run, p: number): ActResult
{
    const fs = run.floor, [x, y] = fs.pos[p] as [number, number];
    if ((run.members[p] as Member).hp <= 0) return no("倒れているので、店に入れない");
    if (run.ev[p] || battleOf(run, p)) return no("いまは店に入れない");
    if (!enterShop(fs, p)) return no("ここには店が無い");
    openShop(run, fs.map.tiles[y]![x]!);
    run.ev[p] = { type: "shop", choices: [], back: [x, y], at: [x, y] };
    return yes({ msg: "", log: "店に入った。" });
}

/**
 * 関係のある2人が、同じ番のうちに同じ？イベントのマスに着いたら、決まった割合で、2人のイベントが起きる（data/ties.json）。
 * そのマスのイベントとは別に、もう1つ起きる（先に着いた人が、もう選び終えていても損をしないように）。
 * いま手が空いている人には、すぐに出す。まだ選んでいる・戦っている人には、それが済んでから出す。
 */
function meet(run: Run, p: number, x: number, y: number): void
{
    const fs = run.floor, t = fs.map.tiles[y]![x]!, me = run.members[p] as Member;
    if (t.met?.r !== fs.round) t.met = { r: fs.round, ps: [] };
    const here = t.met.ps.filter(q => q !== p && (run.members[q] as Member).hp > 0);
    if (!t.met.ps.includes(p)) t.met.ps.push(p);
    for (const q of here)
    {
        const tie = tieOf(me.char, (run.members[q] as Member).char);
        if (!tie || run.used.includes(tie.id) || withRng(run, rng => rng.int(100)) >= TIE_PERCENT) continue;
        run.used.push(tie.id);
        const make = (): PendingEvent => ({ type: "mystery", choices: [], back: [x, y], at: [x, y], eid: tie.id });
        run.after[p] = [run.ev[p] as PendingEvent, ...(run.after[p] ?? [])]; run.ev[p] = make();      // いま着いた人：2人のイベントが先、マスのイベントがあと
        if (!run.ev[q] && !battleOf(run, q)) { run.ev[q] = make(); fs.step[q] = "event"; }
        else run.after[q] = [...(run.after[q] ?? []), make()];
        return;                                                    // 1度に起きるのは1つだけ
    }
}

/** 地図のメモ：安全・危険・戦闘の印を付ける／消す。歩く番かどうかに関係なく、いつでも。印は全員に見える */
function doMemo(run: Run, p: number, x: number, y: number, m: string | null): ActResult
{
    const fs = run.floor, t = fs.map.tiles[y]?.[x];
    if (!Number.isInteger(x) || !Number.isInteger(y) || !t || t.type === "wall") return no("そのマスには、メモを書けない");
    if (m !== null && !(MEMO_MARKS as readonly string[]).includes(m)) return no("その印は使えない");
    const k = x + "," + y;
    fs.memos = fs.memos ?? {};
    const cell = fs.memos[k] ?? {};
    if (m === null) delete cell[p]; else cell[p] = m as MemoMark;
    if (Object.keys(cell).length) fs.memos[k] = cell; else delete fs.memos[k];
    return yes({ msg: "" });
}

/** 手札の i 枚目を、いま出せない理由（出せるなら空）。画面が、カードを持ち上げたときに見せる文も、同じになるように、ここだけで決める */
export function cardRefusal(b: Battle, p: number, i: number): string
{
    const s = b.st[p], c = s?.hand[i];
    if (!s || s.done) return "この番は、もう終えている";
    const stop = c ? cardStop(b, p, c) : null;                              // 敵の強みで、出せない
    if (stop === "lock") return "鍵がかかっている。このカードは、この番は使えない。";      // 次の番には外れる
    if (stop === "junk") return "じゃまな札「" + baseName(c as Card) + "」は、出せない。番が終わると、捨て札へ行く。";
    if (stop === "lull") return "眠くて、この番は、もうカードを出せない。ターン終了を押そう。";
    if (stop === "name") return "「" + baseName(c as Card) + "」は、名前を刻まれたので、この番は使えない。" + (c?.id === undefined && !c?.n ? "合成すると名前が変わって、使える。" : "");
    if (stop === "lure") return "さそい灯に目をうばわれている。番の最初の1枚は、攻撃のカードだけ。";
    const lack = c ? payLack(b, p, c) : "";                                 // エネルギー・コイン・守り・成功率が足りない
    return lack ? lack + "。" + (s.hand.some(x => canPay(b, p, x) && !cardStop(b, p, x)) ? "" : "ターン終了を押そう。") : "";      // ほかに出せるカードがあるのに「ターン終了を」と言うと、損をさせてしまう
}

/** 最後の敵が、倒れるときにはじけた（ふくれ胞子）こと。戦いが終わると、戦いの記録ごと消えて、体力が減ったわけが分からなくなるので、結果（Note の boom と文）に入れておく */
function boomOf(b: Battle): { n: number; text: string } | null
{
    const x = defeated(b) ? b.news?.filter(n => n.k === "burst").at(-1) : undefined, n = x?.lost ?? 0;
    return x ? { n, text: foeHp(b, x.i).name + (n ? "がはじけて " + n + " ダメージ" : "がはじけた（守りで防いだ）") } : null;
}

/** こちらの攻撃の結果。dealt＝敵の体力が減った合計、foes＝当てた敵の番号（ねらった敵が先）、held＝守りで、全部止められた */
interface Blow { dealt: number; foes: number[]; held: boolean }
/** 攻撃する前の、敵の体力と守りを写しておき、当てたあとに、結果を数える。aim＝ねらった敵、wide＝敵全体への攻撃 */
function watchBlow(b: Battle, aim: number, wide = false): () => Blow
{
    const wallOf = (k: number): number => foeHp(b, k).block ?? 0, was = foeHps(b), walls = was.map((_, k) => wallOf(k)), up = was.flatMap((h, k) => (h > 0 ? [k] : []));
    return () =>
    {
        const lost = was.map((h, k) => (h > 0 ? lostHp(b, k, h) : 0)), dealt = lost.reduce((n, x) => n + x, 0);      // 合計の差で数えないのは、分かれて増えた敵の体力が、引かれてしまうため
        const held = dealt > 0 ? [] : up.filter(k => wallOf(k) < (walls[k] ?? 0));
        // 体力が減らなくても（かわされた・守りで全部止まった）、キャラの動きは当たったときと同じなので、ねらった敵を入れておく
        const foes = dealt > 0 ? lost.flatMap((x, k) => (x > 0 ? [k] : [])) : held.length ? held : wide ? up : [aim];
        return { dealt, foes: foes.sort((x, y) => Number(y === aim) - Number(x === aim)), held: held.length > 0 };
    };
}

function doCard(run: Run, p: number, i: number, e?: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p], why = cardRefusal(b, p, i);
    if (!s || why) return no(why);
    const c = s.hand[i];
    const blow = watchBlow(b, pickFoe(b, e), !!effDef(c)?.aoe), g0 = s.block, burn = s.ail?.burn ?? 0, ghost = c && ghostOf(b, p, effDef(c)), up = healUp(b, p, effDef(c));
    if (!c || !withRng(run, rng => playCard(b, p, i, rng, e))) return no("そのカードは出せない");
    const { dealt, foes, held } = blow(), def = effDef(c), hits = isAttack(c);
    if (def?.sacrifice)                                                // 命の献上：この階では、もう蘇生できない。自分が抜けて、残りが全員終えていたら、番を進める
    {
        const fs = run.floor; fs.noRevive = [...(fs.noRevive ?? []), p];
        if (!defeated(b) && allDone(b)) return resolveRound(run, b, p);
    }
    const crit = dealt > 0 && s.pst?.crit ? "大当たり！ " : "";           // 強運：ダメージが2倍になった
    const miss = !!def?.gamble && !!s.pst?.missed, gotG = s.block > g0 ? "守り ＋" + (s.block - g0) : "", luckText = def?.gamble ? luckSay(def, !miss) : "", redo = s.pst?.redo ? "振り直した！ " : "";
    const gold = b.coinGain?.[p] ?? 0, goldText = gold ? "　" + currencyName + " " + (gold > 0 ? "＋" : "－") + Math.abs(gold) : "";      // 増えた・払ったコイン（パッシブの分も）。財布の数は、上の帯で変わる
    const stopped = hits && !miss && held, text = dealt > 0 ? crit + "－" + dealt : stopped ? "防がれた" : gotG || (miss ? "はずれ…" : def?.gamble && !hits ? "当たり！" : def ? def.name : "");      // はずれた攻撃は「はずれ…」（変更前は、カードの名前が、敵の所に浮かんだ）
    // 攻撃のカードなら、体力が減らなくても、攻撃した敵を知らせる（キャラが斬りかかるように）。くじがはずれたときは、だれも攻撃していない
    const fx: Note["fx"] = dealt > 0 || (hits && !(miss && gotG)) ? { text, side: dealt > 0 || stopped || miss ? "enemy" : "me", act: def ? "cast" : "hit", foes: dealt > 0 || !miss ? foes : [] } : { text, side: "me" };
    const full = s.pst?.full && !defeated(b) ? "手札がいっぱい（" + floors.player.handMax + "枚まで）　" : "";      // 頭に置く。後ろだと、説明の長いカードで帯からはみ出して読めない
    const out = s.pst?.auto ?? [], auto = !def?.autoplay ? "" : out.length ? out.map(x => "「" + cardLabel(x) + "」").join("") + "が出た！ " : "攻撃カードが、もう残っていなかった。";      // 狂乱：何が出たかを言う（狙いも中身も選べないので、言わないと何が起きたか分からない）
    const said = def ? healText(def.text, def, up) : (c.g > 0 ? "{g}。" : "") + (c.a > 0 ? "{a}。" : "");      // ふつうの「防御」などは文を持たないので、形だけ渡す。渡さないと、守りを得られない番に出したとき、何も起きなかった理由が出ない
    const note: Note = { msg: full + (def ? def.name + "：" : "") + auto + redo + (dealt > 0 ? crit + dealt + " ダメージ！" : miss ? "はずれ…" + (gotG && " " + gotG) : gotG ? gotG : def?.gamble ? "当たり！" : ghost ? "亡霊" + ((ghost.n ?? 1) > 1 ? "が" + ghost.n + "体" : "が") + "現れた。いっしょに戦ってくれる。" : auto ? "" : doneText(said)) + luckText + goldText + (burn ? "　やけどで " + burn + " ダメージ" : ""), fx };
    const boom = boomOf(b);
    if (boom) { note.msg += "　" + boom.text; note.boom = boom.n; }
    if (defeated(b)) { const got = win(run, b); if (got) note.log = "戦いに勝った！ " + (boom ? boom.text + "。" : "") + got; }
    return yes(note);
}

/** 運まかせの、当たり・はずれで起きたことの文（ダメージ・守り・コインは、数が別に出るので入れない）。カードの文には、両方が書いてあって、どちらが起きたか分からないため */
function luckSay(def: CardDef, hit: boolean): string
{
    const x: { draw?: number; energy?: number; luck?: number; hold?: boolean } = (hit ? def.onHit : def.onMiss) ?? {};
    const say = (x.draw ? "カードを" + x.draw + "枚引いた。" : "") + (x.energy ? "エネルギー" + x.energy + "を得た。" : "") + (x.luck ? "成功率＋" + x.luck + "％。" : "") + (x.hold ? "次の番、手札に戻る。" : "");
    return say ? " " + say : "";
}

function doMerge(run: Run, p: number, i: number, j: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p];
    if (!s || s.done) return no("この番は、もう終えている");
    const x = s.hand[i], y = s.hand[j];
    if (!x || !y || i === j || !canMerge(x, y)) return no(MERGE_NO);
    if (!mergeInHand(b, p, i, j)) return no("いまは合成できない（エネルギーが足りない）");
    const text = mergeText(x, y, s.hand[s.hand.length - 1] as Card);
    return yes({ msg: "合成！ " + text + (keepsMerged(run, b) ? "（ボスに勝つと、1枚だけデッキに残せる）" : ""), fx: { text, side: "me" } });
}

/** 運び屋が出した2つの道具から、使われるほうを選ぶ */
function doPick(run: Run, p: number, i: number, k: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    if (b.st[p]?.done !== false) return no("この番は、もう終えている");
    const f = i >= 0 && i < foeCount(b) ? foeHp(b, i) : undefined;
    if (!f || f.hp <= 0 || traitOf(f)?.k !== "choice" || (k !== 0 && k !== 1)) return no("いまは、それは選べない");
    stateOf(f).pick = k;
    return yes({ msg: f.name + "は、「" + (actsOf(b, i)[0]?.name ?? "") + "」を使う" });
}

function doEnd(run: Run, p: number): ActResult
{
    const b = battleOf(run, p);
    if (!b || defeated(b)) return no("戦っていない");
    const s = b.st[p];
    if (!s || s.done) return no("この番は、もう終えている");
    endTurn(b, p);
    if (!allDone(b)) return yes({ msg: MIN_PLAYERS_NOTE });
    return resolveRound(run, b, p);
}

/** 全員が番を終えた：敵が行動して、次の番へ（または、勝ち・負け） */
function resolveRound(run: Run, b: Battle, p: number): ActResult
{
    const r = withRng(run, rng => endRound(b, rng)), dice = b.st[p]?.pst?.dice;
    const rolled = dice === undefined ? "" : dice ? "さいころは当たり！ " : "さいころははずれ。次の番に1枚多く引く。";   // 勝負勘
    if (defeated(b))                                                 // 出血や反撃で、敵が倒れた
    {
        const boom = boomOf(b), gone = allFled(b), off = foeHps(b).map((_, i) => i).filter(i => foeHp(b, i).t?.fled), got = win(run, b);
        const t = rolled + (gone ? "敵に逃げられた。" : "敵が倒れた！") + (boom ? " " + boom.text + "。" : "") + (got ? " " + got : "");
        return yes({ msg: t, log: t, ...(boom ? { boom: boom.n } : {}), ...(off.length ? { fled: off } : {}) });
    }
    const d = r.damage[p] ?? 0, hurt = r.hurt?.[p] ?? 0, got = r.got?.[p] ?? [], names = Array.from(new Set(got.map(f => fxName(f.k))));
    const tell = [rolled + (d ? "敵の攻撃！ " + d + " ダメージをくらった" : "守りで、攻撃を完全に防いだ！"), ...(hurt ? ["出血・毒で " + hurt + " ダメージ"] : []), ...(r.drained ? ["敵の体力が " + r.drained + " 回復した"] : []),
        ...got.filter((f, i) => f.k !== "drain" && got.findIndex(x => x.k === f.k) === i).map(f => fxName(f.k) + "：" + fxText(f))];      // くらった効果は、何が起きるかまで書く
    const note: Note = { msg: tell.join("　"), fx: { text: d + hurt ? "－" + (d + hurt) : "防いだ！", side: "me", ...(r.attacked?.includes(p) ? { act: d ? "hurt" : "guard" } : {}), ...(names.length ? { sub: names.join("・") } : {}) } };
    if (r.lost)
    {
        settleBattle(run, b, false);
        if (run.status === "playing")                                // 仲間がいる：戦っていた人だけが倒れる。戦った場所に、倒れたまま残る（運んでもらう）
        {
            const fs = run.floor;
            for (const q of b.ps) delete run.after[q];                  // 倒れたので、続きの出来事は起きない
            for (const q of b.ps) if (fs.step[q] === "event") fs.step[q] = "wait";      // ボス戦は、途中から入った人も全員
            if (b.kind === "boss")                                   // ボスは残る。次に着いた人が、続きから戦う（引き継ぐのは体力だけ。毒や出血は消える）。ただし、減らした分の一部は戻る
            {
                const body = bossBody(b), left = bossHpAfterLoss(body.max, body.hp), back = left - body.hp;
                fs.bossJoined = []; fs.bossHp = left;
                note.log = "ボスに負けて、倒れた。" + (back ? "ボスの体力が " + back + " 戻って、" : "ボスの体力は、") + "残り " + left + "。";
            }
            advance(run);
        }
        return yes(note);
    }
    nextBattleRound(run, b);
    return yes(note);
}

/** 戦いに勝った。ひとりの戦いならご褒美の選びへ、ボス戦なら階の終わり。返すのは、手に入れた物の文（ボス戦は空） */
function win(run: Run, b: Battle): string
{
    for (const q of b.ps) { const m = run.members[q]; if (m && b.gl?.[q]) m.gl = Math.min(30, (m.gl ?? 0) + (b.gl[q] as number)); if (m && b.gx?.[q]) m.gx = true; }
    const fs = run.floor;
    if (b.kind === "boss")
    {
        settleBattle(run, b, true);
        winPassives(run, b);
        tallyBoss(run, b);
        offerKeep(run, b);
        finishBoss(fs);
        for (const q of fs.players) for (const e of [run.ev[q], ...(run.after[q] ?? [])]) if (e?.type === "upgrade") upgradeCard((run.members[q] as Member).deck);      // もらった強化を選ぶ前に階が終わった人は、損をしないように、自動で強くする
        run.solo = {}; run.ev = {}; run.after = {};    // 階が終わった。途中だった出来事は、そのまま閉じる
        return "";
    }
    const p = b.ps[0] as number, m = run.members[p] as Member, stolen = stolenFrom(b, p), taken = stolen ? stolen + " " + currencyName + "をぬすまれた。" : "";      // 逃げた敵が持っていった分。財布からは、ぬすまれたときに、もう引いてある
    if (allFled(b))                                                         // 1体も倒せずに、逃げられた：ごほうびは無く、マスは済みになる
    {
        settleBattle(run, b, true);
        close(run, p);
        return taken;
    }
    settleBattle(run, b, true);
    winPassives(run, b);
    const choices = rewardChoices(run, 3, p), base = income(run, "fightWin") + perkSum(m, "winCoin");
    gainCoin(run, p, base);
    if (m.hp > 0) m.hp = Math.min(maxHpOf(m), m.hp + perkSum(m, "winHeal"));   // 傷薬の瓶・涙じみの杖など
    // レリックは最後に引く。いま落ちた金の指輪などが、この勝ちから効いてしまわないように
    const relic = withRng(run, rng => rng.int(100)) < RELIC_DROP_PERCENT ? gainRelic(run, p) : undefined;
    const coin = base + passiveSum(m.passives, "winCoin");      // 勝ったことでもらう分だけ。戦いの中でカードが増やしたコインは、そのとき財布に入れて、もう見せている（変更前は、ここにまとめて入れた）
    run.ev[p] = { type: "reward", choices, back: [...(fs.pos[p] as [number, number])] as [number, number], coin, ...(relic ? { relic: relic.id } : {}) };
    const prize = b.prize ? outcomeText(runSteps(run, p, b.prize)) : "";                            // イベントの戦いの分
    if (prize) (run.ev[p] as PendingEvent).extra = prize;
    return coin + " " + currencyName + "を手に入れた。" + taken + (relic ? "レリック「" + relic.name + "」を見つけた！" : "") + prize;
}

/** ボスに勝ったときの数え（キャラの解放）。boss・boss1 は戦いに入っていた人、clean1 は1階で一度も倒れなかった全員（階が進むのは、このあとの「次の階へ」） */
function tallyBoss(run: Run, b: Battle): void
{
    for (const q of b.ps) { const m = run.members[q]; if (m) { addTallyTo(m, "boss"); if (run.floorIndex === 0) addTallyTo(m, "boss1"); } }
    if (run.floorIndex !== 0) return;
    for (const [key, m] of Object.entries(run.members)) if (!m.fell1 && m.hp > 0 && !b.down.includes(Number(key))) addTallyTo(m, "clean1");
}

/** 戦いに勝つたびのパッシブ（コイン・回復）。ボス戦でも、入っていた全員に効く */
function winPassives(run: Run, b: Battle): void
{
    for (const q of b.ps)
    {
        const m = run.members[q];
        if (!m) continue;
        gainCoin(run, q, passiveSum(m.passives, "winCoin"));
        if (m.hp > 0) m.hp = Math.min(maxHpOf(m), m.hp + passiveSum(m.passives, "winHeal") + ((b.st[q]?.block ?? 0) > 0 ? passiveSum(m.passives, "winGuardHeal") : 0));
    }
}

/** 宝箱の、いま残っている中身（取るたびに減る） */
export function chestLoot(run: Run, ev: PendingEvent): Card[]
{
    const t = ev.at ? run.floor.map.tiles[ev.at[1]]?.[ev.at[0]] : undefined;
    return t?.loot ?? [];
}

const ALLOWED: Record<PendingEvent["type"], string[]> = { chest: ["pick"], reward: ["pick", "skip"], rest: ["heal", "up", "pay"], trap: ["hit", "skip"], shop: ["leave"], mystery: ["opt"], upgrade: ["up", "skip"], merge: ["merge", "skip"] };

/** いまの出来事を閉じる。続けて起きる出来事（2人のイベントなど）があれば、それを開き、無ければ、全員が済んだかを見て次の一歩へ */
function close(run: Run, p: number): void
{
    finishEvent(run.floor, p); delete run.ev[p];
    const next = run.after[p]?.shift();
    if (!run.after[p]?.length) delete run.after[p];
    if (next) { run.ev[p] = next; run.floor.step[p] = "event"; }
    else advance(run);
}

function doEvent(run: Run, p: number, c: string, i: number, j: number): ActResult
{
    const ev = run.ev[p];
    if (!ev) return no("選ぶ出来事がない");
    if (!(ALLOWED[ev.type] as string[]).includes(c)) return no("いまは、それは選べない");
    const fs = run.floor;
    const done = (msg: string, kind?: "chest" | "rest" | "trap"): ActResult =>
    {
        let text = msg;
        if (kind === "rest" || kind === "chest") addTallyTo(run.members[p] as Member, kind);      // 休憩所に立ち寄った・宝箱を開けた（キャラの解放）
        if (kind) { const m = run.members[p] as Member, base = income(run, kind) + (kind === "chest" ? perkSum(m, "chestCoin") : 0), coin = kind === "chest" ? Math.floor((base * (100 + passiveSum(m.passives, "chestCoinPct")) + 50) / 100) : base; if (coin) { gainCoin(run, p, coin); text += "（+" + coin + " " + currencyName + "）"; } }
        close(run, p); return yes({ msg: text, log: text });
    };
    if (c === "opt")                                                // ？イベントの選択肢（data/events.json）
    {
        const def = eventDef(ev.eid), ch = def?.choices[i];
        if (!def || !ch) return no("その選択肢はない");
        const why = choiceBlock(run.members[p] as Member, ch);
        if (why) return no(why);
        const o = runChoice(run, p, ch, def), text = def.name + "：" + outcomeText(o);
        if (o.fight) { delete run.ev[p]; startSoloBattle(run, p, true, o.fight); }      // 戦いに勝って、ごほうびを選ぶと、このマスが済む
        else close(run, p);
        return yes({ msg: text, log: text, ev: { id: def.id, story: o.story, gains: o.gains, fight: o.fight !== undefined } });
    }
    if (c === "pick")
    {
        const loot = ev.type === "chest" ? chestLoot(run, ev) : ev.choices;
        const card = loot[i];
        if (!card) return no("そのカードはない");
        if (ev.type === "chest")
        {
            loot.splice(i, 1);                                           // 取ったカードは、宝箱から無くなる
            if (loot.length === 0) (fs.map.tiles[ev.at![1]]![ev.at![0]] as { cleared: boolean }).cleared = true;   // 全員が取ったら、宝箱は無くなる
        }
        addCard(run, p, card);
        return done("カードを手に入れた（デッキ " + (run.members[p] as Member).deck.length + " 枚）", ev.type === "chest" ? "chest" : undefined);
    }
    if (c === "skip" && ev.type === "reward") return done("カードはもらわなかった。");      // 罠の skip（引き返す）と違い、元のマスへは戻らない
    if (c === "leave") return done("店を出た。");
    if (c === "pay")                                                 // 投資：コインを払って回復する。休憩は、そのまま続けて選べる
    {
        const m = run.members[p] as Member, r = restPay(m);
        if (!r) return no("いまは払えない（コインが足りないか、体力が満タン）");
        const before = m.hp;
        m.coin -= r.coin; m.hp = Math.min(maxHpOf(m), m.hp + r.heal);
        const msg = r.coin + " " + currencyName + "を払って、体力が " + (m.hp - before) + " 回復した。";
        return yes({ msg, log: msg });
    }
    if (c === "heal") { addTallyTo(run.members[p] as Member, "restHeal"); return done("体力を " + restHeal(run, p) + " 回復した。", "rest"); }
    if (c === "up")                                                  // i＝デッキの何番目のカードか
    {
        const was = (run.members[p] as Member).deck[i], u = restUpgrade(run, p, i);
        if (!was || !u) return no("そのカードは強くできない");
        return done("カードが「" + cardLabel(u) + "」になった（" + upgradeText(was, u) + "）。", ev.type === "rest" ? "rest" : undefined);
    }
    if (c === "merge")                                               // 錬金の釜：デッキの i 番目と j 番目を、ずっと残る1枚にする
    {
        const d = (run.members[p] as Member).deck, x = d[i], y = d[j], made = mergeAt(d, i, j);
        if (!x || !y || !made) return no(MERGE_NO);
        close(run, p);
        const text = "錬金の釜：" + (made.id === x.id ? "「" + cardLabel(made) + "」になった（" + mergeText(x, y, made) + "）。" : mergeText(x, y, made));
        return yes({ msg: text, log: text, ev: { id: POT_ID, story: ["光がおさまると、釜の底に、カードが1枚だけ残っていた。"], gains: [...(made.id === x.id ? [mergeText(x, y, made)] : []), "「" + cardLabel(made) + "」が、デッキに入った"], fight: false } });
    }
    if (c === "skip" && ev.type === "merge") return done("合成はしなかった。");
    if (c === "skip" && ev.type === "upgrade") return done("カードは強くしなかった。");
    if (c === "hit") { const n = trapHit(run, p); return done(n ? "罠で " + n + " ダメージ。先へ進もう。" : "罠を抜けた。", "trap"); }
    retreat(fs, p, ev.back); delete run.ev[p]; advance(run);       // skip（引き返す）
    return yes({ msg: "引き返した。このマスは、あとで。", log: "引き返した。" });
}

function doBuy(run: Run, p: number, sid: string): ActResult
{
    const ev = run.ev[p];
    if (!ev || ev.type !== "shop" || !ev.at) return no("店にいない");
    const t = run.floor.map.tiles[ev.at[1]]?.[ev.at[0]];
    if (!t?.stock) return no("店にいない");
    const r = buy(run, p, t.stock, sid);
    if (!r.ok) return no(r.reason);
    return yes({ msg: r.msg, log: r.msg });
}

/** マップで使うアイテム。自分の番（歩ける状態）で、戦闘・出来事の最中でないときだけ。使ったアイテムは無くなる */
function doUse(run: Run, p: number, a: Extract<Action, { t: "use" }>): ActResult
{
    const fs = run.floor, m = run.members[p] as Member;
    const id = Number.isInteger(a.i) ? m.items[a.i] : undefined;
    const d = id === undefined ? undefined : gearDef("item", id);
    if (!d) return no("そのアイテムはない");
    if (!d.use) return no("これは、いまは使えない");
    if (isBattleUse(d.use)) return doBattleItem(run, p, a.i, d.use, d.amount ?? 0, d.name);
    if (fs.step[p] !== "move" || run.ev[p] || battleOf(run, p) || fs.cleared) return no("いまは使えない（自分が歩く番のときだけ）");
    /** 呼ばれる・入れ替わる相手：戦闘や出来事の最中でなく、パッシブも選び終わっている仲間 */
    const free = (q: number): boolean => q !== p && !!run.members[q] && fs.players.includes(q) && !run.ev[q] && !battleOf(run, q) && !(run.boss?.ps.includes(q)) && !picking(run, q);
    const here = fs.pos[p] as [number, number];
    let msg: string;
    if (d.use === "gatherAll")
    {
        const who = fs.players.filter(free);
        if (who.length === 0) return no("呼べる仲間がいない");
        for (const q of who) fs.pos[q] = [...here] as [number, number];
        msg = "仲間 " + who.length + " 人を、このマスに呼んだ。";
    }
    else if (d.use === "healAll")
    {
        // 倒れている人（体力0）は起こさない（蘇生はしない）。戦闘中の人は、戦闘の体力が別にあるので除く
        const who = fs.players.filter(q => !!run.members[q] && (run.members[q] as Member).hp > 0 && !battleOf(run, q) && !(run.boss?.ps.includes(q)));
        for (const q of who) { const mq = run.members[q] as Member; mq.hp = Math.min(maxHpOf(mq), mq.hp + (d.amount ?? 0)); }
        msg = "みんなの体力を " + (d.amount ?? 0) + " 回復した。";
    }
    else if (d.use === "healOne" || d.use === "giveCoin")
    {
        if (a.to === undefined || !Number.isInteger(a.to) || a.to === p || !run.members[a.to] || !fs.players.includes(a.to)) return no("その仲間には使えない");
        const mq = run.members[a.to] as Member;
        if (d.use === "healOne")
        {
            if (battleOf(run, a.to) || run.boss?.ps.includes(a.to)) return no("戦っている仲間には使えない");
            if (mq.hp <= 0) return no("倒れている仲間は、回復では起こせない");                    // 蘇生はしない（休憩か、次の階で戻る）
            const before = mq.hp; mq.hp = Math.min(maxHpOf(mq), mq.hp + (d.amount ?? 0));
            msg = "仲間の体力を " + (mq.hp - before) + " 回復した。";
        }
        else
        {
            const n = d.amount ?? 0;
            if (m.coin < n) return no(currencyName + "が足りない（" + n + " 要る）");
            m.coin -= n; mq.coin += n;
            msg = "仲間に " + n + " " + currencyName + "を渡した。";
        }
    }
    else if (d.use === "gatherOne" || d.use === "swap")
    {
        if (a.to === undefined || !Number.isInteger(a.to) || !free(a.to)) return no("その仲間には使えない");
        const there = fs.pos[a.to] as [number, number];
        if (d.use === "swap") fs.pos[p] = [...there] as [number, number];
        fs.pos[a.to] = [...here] as [number, number];
        msg = d.use === "swap" ? "仲間とマスを入れ替えた。" : "仲間を、このマスに呼んだ。";
    }
    else   // 行き先を選ぶ（移動・跳躍・来たことのあるマスへ）。途中のマスでは何も起きず、着いたマスは、ふつうに入ったのと同じ
    {
        if (!Number.isInteger(a.x) || !Number.isInteger(a.y)) return no("行き先を選ぼう");
        const x = a.x as number, y = a.y as number;
        if (!itemTargets(fs, here, d.use, d.range ?? 0).has(x + "," + y)) return no("そこへは行けない（見えている、届くマスを選ぼう）");
        // 行き先のとなりの道まで一気に進み、最後の一歩は、ふつうに入る
        const via = d.use === "move" ? [reach(fs, here, d.range ?? 3).get(x + "," + y)?.prev ?? here] : ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([u, v]) => [x + u, y + v] as [number, number]).filter(([u, v]) => { const t = fs.map.tiles[v]?.[u]; return !!t && t.type !== "wall"; });
        const stage = via[0];
        if (!stage) return no("そこへは行けない");
        let mate: number | undefined;
        if (d.use === "moveWith")
        {
            if (a.to === undefined || !Number.isInteger(a.to) || !free(a.to)) return no("その仲間には使えない");
            mate = a.to;
        }
        m.items.splice(a.i, 1);
        fs.pos[p] = [...stage] as [number, number];
        const res = doMove(run, p, x, y);
        if (!res.ok) { fs.pos[p] = here; m.items.splice(a.i, 0, id as string); return res; }
        if (mate !== undefined)                                         // 仲間も、同じマスにふつうに入る
        {
            fs.pos[mate] = [...stage] as [number, number];
            if (!doMove(run, mate, x, y).ok) fs.pos[mate] = [x, y];
        }
        return yes({ msg: d.name + "を使った。" + res.note.msg, log: d.name + "を使った。" + (res.note.log ?? "") });
    }
    m.items.splice(a.i, 1);
    return yes({ msg, log: d.name + "を使った。" + msg });
}

function doCarry(run: Run, p: number, q: number): ActResult
{
    const fs = run.floor, m = run.members[p] as Member;
    if (m.hp <= 0) return no("倒れているので、運べない");
    if (fs.step[p] !== "move" || run.ev[p] || battleOf(run, p)) return no("いまは運べない（自分が歩く番のときだけ）");
    if (!Number.isInteger(q) || !run.members[q] || !fs.players.includes(q) || q === p) return no("その仲間は運べない");
    if ((run.members[q] as Member).hp > 0) return no("元気な仲間は運べない（倒れた仲間だけ）");
    const a = fs.pos[p] as [number, number], b = fs.pos[q] as [number, number];
    if (a[0] !== b[0] || a[1] !== b[1]) return no("同じマスにいる、倒れた仲間だけ運べる");
    fs.carrying = fs.carrying ?? {};
    if (fs.carrying[p] !== undefined) return no("もう1人、運んでいる");
    if (Object.values(fs.carrying).includes(q)) return no("その仲間は、もう運ばれている");
    fs.carrying[p] = q;
    const msg = "倒れた仲間を運び始めた。休憩所まで連れて行こう。";
    return yes({ msg, log: msg });
}

function doPutdown(run: Run, p: number): ActResult
{
    const c = run.floor.carrying;
    if (!c || c[p] === undefined) return no("誰も運んでいない");
    delete c[p];
    const msg = "運んでいた仲間を、このマスに降ろした。";
    return yes({ msg, log: msg });
}

/** 戦闘で使うアイテム。自分の番のあいだだけ。使ったら無くなる。敵が倒れたら、そのまま勝ち */
function doBattleItem(run: Run, p: number, i: number, use: string, amount: number, name: string): ActResult
{
    const b = battleOf(run, p), m = run.members[p] as Member;
    if (!b || defeated(b)) return no("これは、戦闘中に使うアイテム");
    const blow = watchBlow(b, pickFoe(b));
    if (m.hp <= 0 || !useBattleItem(b, p, use, amount)) return no("いまは使えない（自分の番のあいだだけ）");
    m.items.splice(i, 1);
    const { dealt, foes, held } = blow();                              // 敵の強みや守りで、書いてある数より小さくなることがある（変更前は、いつも書いてある数を出していた）
    const note: Note = { msg: name + "を使った。" + ({ healSelf: "体力が回復した。", buffAtk: "攻撃が強くなった。", buffDef: "守りが強くなった。", hitEnemy: dealt > 0 ? dealt + " ダメージ！" : "ダメージは与えられなかった。", energy: "エネルギーが増えた。" } as Record<string, string>)[use], fx: use === "hitEnemy" ? { text: dealt > 0 ? "－" + dealt : held ? "防がれた" : "", side: dealt > 0 || held ? "enemy" : "me", act: "hit", foes } : use === "healSelf" ? { text: "＋" + amount, side: "me" } : undefined };
    const boom = boomOf(b);
    if (boom) { note.msg += "　" + boom.text; note.boom = boom.n; }
    note.log = note.msg;
    if (defeated(b)) { const got = win(run, b); if (got) note.log = "戦いに勝った！ " + (boom ? boom.text + "。" : "") + got; }
    return yes(note);
}

function doDrop(run: Run, p: number, i: number): ActResult
{
    const m = run.members[p] as Member;
    const id = Number.isInteger(i) ? m.items[i] : undefined;
    if (id === undefined) return no("そのアイテムはない");
    m.items.splice(i, 1);                                              // 売らずに、捨てる（通貨は戻らない）
    const msg = (gearDef("item", id)?.name ?? "アイテム") + "を捨てた。";
    return yes({ msg, log: msg });
}

function doSell(run: Run, p: number, slot: "weapon" | "armor" | "item", i: number): ActResult
{
    const ev = run.ev[p];
    if (!ev || ev.type !== "shop") return no("店にいない");
    const r = sell(run, p, slot, i);
    return r.ok ? yes({ msg: r.msg, log: r.msg }) : no(r.reason);
}

/** ボスに勝ったあと、その戦いで合成したカードを1枚だけ、デッキに残す（2026-12-25 ユーザー決定） */
function doKeep(run: Run, p: number, i: number | null): ActResult
{
    if (!run.keep[p]) return no("いまは、残すカードを選ぶときではない");
    const c = keepMerged(run, p, i);
    if (c === false) return no("そのカードは残せない");
    const msg = c ? "「" + cardLabel(c) + "」" + (c.a || c.g ? "（" + (c.a && c.g ? c.a + "／" + c.g : c.a || c.g) + "）" : "") + "を、デッキに残した。" : "合成したカードは、残さなかった。";
    return yes({ msg, log: msg });
}

function doNext(run: Run, p: number): ActResult
{
    if (!run.floor.cleared) return no("まだ階が終わっていない");
    if (run.keep[p]) return no("先に、デッキに残すカードを選ぼう");
    if (!run.ready.includes(p)) run.ready.push(p);
    if (!run.floor.players.every(q => run.ready.includes(q))) return yes({ msg: MIN_PLAYERS_NOTE });
    run.ready = [];
    nextFloor(run);
    if (run.status === "won") return yes({ msg: "クリア！" });
    const n = run.floorIndex + 1;
    return yes({ msg: "新しい階だ。進みたいマスを押そう。", log: n + " 階に進んだ。体力が少し戻った。" });
}

/**
 * 観戦できる相手。まだ戦ったり選んだりしている人（その人の画面を、見るだけで見られる）。
 * 観戦できるのは、①自分が先に済んで待っている人、②倒れている人（体力0。次の回復までの間、仲間の様子を見られる）。
 */
export function watchable(run: Run, p: number): number[]
{
    if (run.status !== "playing") return [];
    const down = (run.members[p]?.hp ?? 1) <= 0;
    if (!down && !spectators(run.floor).includes(p)) return [];
    return run.floor.players.filter(q => q !== p && (sceneOf(run, q) === "battle" || sceneOf(run, q) === "event"));
}

/** 画面が見る場面。状態から決まる（保存・通信で状態を渡せば、画面も同じになる） */
export type Scene = "end" | "keep" | "floorclear" | "battle" | "event" | "passive" | "map";
export function sceneOf(run: Run, p: number): Scene
{
    if (run.status !== "playing") return "end";
    if (run.floor.cleared) return run.keep[p] ? "keep" : "floorclear";
    if (battleOf(run, p)) return "battle";
    if (run.ev[p]) return "event";
    if (picking(run, p)) return "passive";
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
