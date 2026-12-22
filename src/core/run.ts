import floors from "../../data/floors.json";
import { Battle, beginRound, joinBattle, newBossBattle, newSoloBattle } from "./battle";
import { Card, chestCards, roundHalfUp, starterDeck } from "./cards";
import { FloorState, newFloorState } from "./floor";
import { Rng } from "./rng";

/**
 * 1回の挑戦（階・位置・デッキ・体力・報酬・乱数）。ただのデータ（JSON にできる）で、保存・通信・照合に使う。
 *
 * セーブの版（SAVE_VERSION）：
 *  1 …… 最初の形（2026-12-22）。
 * 形を変えるときは、版を上げ、MIGRATIONS に「1つ前の版 → この版」の変換を足し、何が変わったかをここに書く（CLAUDE.md ルール4）。
 * 版を上げるのは、ほかの変更とまとめて1回にする。
 */
export const SAVE_VERSION = 1;

export interface Member { deck: Card[]; hp: number }
export type RunStatus = "playing" | "won" | "lost";

export interface Run
{
    v: number;
    seed: number;
    rngState: number;                       // 乱数の状態（数値1つ）。続きから遊んでも同じ並びになる
    players: number;
    floorIndex: number;                     // 0 から。3階建てなら 0〜2
    floor: FloorState;
    members: Record<number, Member>;
    battle: Battle | null;                  // 戦っている最中のとき
    status: RunStatus;
}

const P = floors.player;
export const MAX_FLOOR = floors.floors.length;

export function newRun(seed: number, players: number): Run
{
    const rng = new Rng(seed);
    const members: Record<number, Member> = {};
    for (let p = 0; p < players; p++) members[p] = { deck: starterDeck(), hp: P.hp };
    const floor = newFloorState(rng, players);
    return { v: SAVE_VERSION, seed: seed >>> 0, rngState: rng.state, players, floorIndex: 0, floor, members, battle: null, status: "playing" };
}

/** 乱数を使う処理を、状態の保存つきで包む（呼ぶ側が rngState を戻し忘れないように） */
export function withRng<T>(run: Run, f: (rng: Rng) => T): T
{
    const rng = new Rng(run.rngState);
    const r = f(rng);
    run.rngState = rng.state;
    return r;
}

// ---- 戦い ----

/** 通常の戦いを始める（その階の小鬼）。手札は最初の番の分まで配る */
export function startSoloBattle(run: Run, p: number): Battle
{
    const b = newSoloBattle(run.floorIndex, p);
    return openBattle(run, b, [p]);
}

/** ボスの戦いを始める（見つけた人から。体力は、パーティの人数で決まる） */
export function startBossBattle(run: Run, finder: number): Battle
{
    const b = newBossBattle(run.floorIndex, run.players, [finder]);
    return openBattle(run, b, [finder]);
}

function openBattle(run: Run, b: Battle, ps: number[]): Battle
{
    withRng(run, rng =>
    {
        for (const p of ps) joinBattle(b, p, (run.members[p] as Member).deck, rng, (run.members[p] as Member).hp);
        beginRound(b, rng, {});
    });
    run.battle = b;
    return b;
}

/** 戦いに途中参加する（ボス戦）。次の番の始まりに手札が配られる */
export function joinRunBattle(run: Run, p: number): void
{
    const b = run.battle;
    if (!b) return;
    const m = run.members[p] as Member;
    withRng(run, rng => joinBattle(b, p, m.deck, rng, m.hp));
}

/** 次の番を始める（全員が番を終え、敵が行動したあとに呼ぶ） */
export function nextBattleRound(run: Run): void
{
    const b = run.battle;
    if (b) withRng(run, rng => beginRound(b, rng, {}));
}

/**
 * 戦いの結果を、挑戦の状態に書き戻す。
 * 勝ち：体力をそのまま書き戻す。**倒れた人（体力0）は倒れたまま**で、休憩のマスか、次の階の始まりの回復で戻る（2026-12-22 ユーザー決定）。
 * 負け：挑戦が終わる（status = "lost"）。
 */
export function settleBattle(run: Run, won: boolean): void
{
    const b = run.battle;
    if (!b) return;
    for (const p of b.ps) { const m = run.members[p]; if (m) m.hp = b.hp[p] ?? m.hp; }
    run.battle = null;
    if (!won) run.status = "lost";
}

// ---- 報酬・イベント ----

/** 宝箱・ご褒美に出る、3枚の候補（階ごとに強くなる） */
export function rewardChoices(run: Run): Card[]
{
    const scale = (floors.floors[run.floorIndex] as { cardScale: number }).cardScale;
    return withRng(run, rng => chestCards(scale, pool => rng.shuffle(pool).slice(0, 3)));
}

export function addCard(run: Run, p: number, c: Card): void { (run.members[p] as Member).deck.push({ ...c }); }

/** 戦える人か。倒れている人（体力0）は、戦いを始めたり、ボスの戦いに入ったりできない。マスを歩いたり、休憩や宝箱を使ったりはできる */
export const canFight = (run: Run, p: number): boolean => (run.members[p] as Member).hp > 0;

export function restHeal(run: Run, p: number): number
{
    const m = run.members[p] as Member;
    const before = m.hp;
    m.hp = Math.min(P.hp, m.hp + P.heal);
    return m.hp - before;
}

/** 休憩：デッキの攻撃カードを1枚、25% 強くする（まだ合成していない一番弱いものから）。強くできたら強くしたカード、無ければ null */
export function restUpgrade(run: Run, p: number): Card | null
{
    const d = (run.members[p] as Member).deck;
    let k = -1;
    d.forEach((c, i) => { if (c.n === 0 && c.a > 0 && c.g === 0 && (k < 0 || c.a < (d[k] as Card).a)) k = i; });
    if (k < 0) return null;
    const c = d[k] as Card;
    const up = { a: roundHalfUp(c.a * floors.player.mergeRate), g: 0, n: 1 };
    d[k] = up;
    return up;
}

/** 罠：体力を失う。ただし、これで倒れはしない（1は残る）。すでに倒れている人は、何も起きない */
export function trapHit(run: Run, p: number): number
{
    const m = run.members[p] as Member;
    if (m.hp <= 0) return 0;
    const before = m.hp;
    m.hp = Math.max(1, m.hp - P.trap);
    return before - m.hp;
}

// ---- 階の進み ----

/** 次の階へ。全員が体力を少し回復する（倒れていた人もこれで戻る）。最後の階なら、挑戦に勝つ */
export function nextFloor(run: Run): void
{
    if (run.floorIndex + 1 >= MAX_FLOOR) { run.status = "won"; return; }
    run.floorIndex++;
    for (const m of Object.values(run.members)) m.hp = Math.min(P.hp, m.hp + P.floorHeal);
    run.floor = withRng(run, rng => newFloorState(rng, run.players));
}

// ---- セーブ ----

/** 「版 n の形 → 版 n+1 の形」の変換。いまは版1だけなので空。例：MIGRATIONS[1] = (old) => ({ ...old, v: 2, 新しい項目: 既定値 }) */
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {};

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export type LoadResult = { ok: true; run: Run } | { ok: false; reason: string };

/** セーブを読む。古い版は変換して読み、新しすぎる版や壊れたものは、理由つきで断る（落とさない） */
export function parseSave(text: string, migrations: Record<number, Migration> = MIGRATIONS, current: number = SAVE_VERSION): LoadResult
{
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return { ok: false, reason: "セーブが壊れている（読めない）" }; }
    if (!isObj(raw) || typeof raw.v !== "number") return { ok: false, reason: "セーブが壊れている（版が無い）" };
    if (raw.v > current) return { ok: false, reason: "新しい版のセーブ（ゲームを更新してください）" };
    let cur: Record<string, unknown> = raw;
    for (let v = raw.v; v < current; v++)
    {
        const m = migrations[v];
        if (!m) return { ok: false, reason: "版 " + v + " のセーブを読む変換が無い" };
        cur = m(cur);
    }
    const run = validate(cur);
    return run ? { ok: true, run } : { ok: false, reason: "セーブが壊れている（中身が合わない）" };
}

export const serialize = (run: Run): string => JSON.stringify(run);

/** 最低限の形の確認（相手や古いデータを信用しない）。ここを通ったものだけが Run になる */
function validate(x: Record<string, unknown>): Run | null
{
    const num = (k: string): boolean => typeof x[k] === "number" && Number.isFinite(x[k] as number);
    if (!num("v") || !num("seed") || !num("rngState") || !num("players") || !num("floorIndex")) return null;
    const players = x.players as number, fi = x.floorIndex as number;
    if (!Number.isInteger(players) || players < 1 || players > 4) return null;
    if (!Number.isInteger(fi) || fi < 0 || fi >= MAX_FLOOR) return null;
    if (x.status !== "playing" && x.status !== "won" && x.status !== "lost") return null;
    if (!isObj(x.members) || !isObj(x.floor)) return null;
    for (let p = 0; p < players; p++)
    {
        const m = (x.members as Record<string, unknown>)[String(p)];
        if (!isObj(m) || typeof m.hp !== "number" || !Array.isArray(m.deck)) return null;
        for (const c of m.deck) if (!isObj(c) || typeof c.a !== "number" || typeof c.g !== "number" || typeof c.n !== "number") return null;
    }
    if (x.battle !== null && !isObj(x.battle)) return null;
    return x as unknown as Run;
}
