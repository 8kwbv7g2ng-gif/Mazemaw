// 部屋の中でやりとりするメッセージ。ただのデータ（JSON）なので、どの言語・どの通信方式でも同じ形で使える。
// 形を変えるときは PROTOCOL_VERSION を上げ、古い版の相手をどう扱うかを書く（CLAUDE.md ルール4）。
export const PROTOCOL_VERSION = 1;

import type { Action } from "./actions";
import type { EventResult, Note } from "./actions";

export interface LobbyPlayer { i: number; name: string }

/** 友達 → 部屋を作った人：入りたい */
export interface HelloMsg { v: 1; t: "hello"; name: string }
/** 部屋を作った人 → 全員：いまの顔ぶれ。you は受け取った人の番号 */
export interface LobbyMsg { v: 1; t: "lobby"; players: LobbyPlayer[]; you: number }
/** 部屋を作った人 → 全員：始める。同じ種から、全員が同じ地図を作る */
export interface StartMsg { v: 1; t: "start"; seed: number; players: number }
/** 部屋を作った人 → 入りたい人：満員 */
export interface FullMsg { v: 1; t: "full" }
/** 版が合わない */
export interface VersionMsg { v: 1; t: "version"; host: number }

/** 仲間 → 部屋を作った人：この操作をしたい（誰の操作かは、受け取った側が通信の相手から決める） */
export interface ActMsg { v: 1; t: "act"; a: Action }
/** 部屋を作った人 → 全員：いまの状態（秘密は取り除いてある）。note は操作した本人にだけ付く */
export interface StateMsg { v: 1; t: "state"; run: unknown; note?: Note }
/** 部屋を作った人 → 全員：通信が切れて、止まった（text は画面に出す理由） */
export interface PauseMsg { v: 1; t: "pause"; text: string }

/** 生きているかの合図（数秒おきに、お互いに送る。一定時間とだえたら、切れたとみなす） */
export interface PingMsg { v: 1; t: "ping" | "pong" }

export type Msg = PingMsg | HelloMsg | LobbyMsg | StartMsg | FullMsg | VersionMsg | ActMsg | StateMsg | PauseMsg;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const int = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= -1000 && x <= 1000;

/** 受け取った操作を読む。形が違えば null（相手を信用しない） */
export function parseAction(x: unknown): Action | null
{
    if (!isObj(x) || typeof x.t !== "string") return null;
    switch (x.t)
    {
        case "move": return int(x.x) && int(x.y) ? { t: "move", x: x.x, y: x.y } : null;
        case "card": return int(x.i) ? { t: "card", i: x.i, ...(int(x.e) && x.e >= 0 ? { e: x.e } : {}) } : null;
        case "merge": return int(x.a) && int(x.b) ? { t: "merge", a: x.a, b: x.b } : null;
        case "end": return { t: "end" };
        case "event":
            return (x.c === "pick" || x.c === "heal" || x.c === "up" || x.c === "hit" || x.c === "skip" || x.c === "leave" || x.c === "opt") ? { t: "event", c: x.c, i: int(x.i) ? x.i : 0 } : null;
        case "next": return { t: "next" };
        case "sell": return (x.slot === "weapon" || x.slot === "armor" || x.slot === "item") && (x.i === undefined || (Number.isInteger(x.i) && (x.i as number) >= 0 && (x.i as number) < 10)) ? { t: "sell", slot: x.slot, ...(x.i === undefined ? {} : { i: x.i as number }) } : null;
        case "use":
        {
            if (!Number.isInteger(x.i) || (x.i as number) < 0 || (x.i as number) >= 10) return null;
            const out: Extract<Action, { t: "use" }> = { t: "use", i: x.i as number };
            if (x.to !== undefined) { if (!Number.isInteger(x.to) || (x.to as number) < 0 || (x.to as number) > 3) return null; out.to = x.to as number; }
            if (x.x !== undefined || x.y !== undefined) { if (!Number.isInteger(x.x) || !Number.isInteger(x.y)) return null; out.x = x.x as number; out.y = x.y as number; }
            return out;
        }
        case "carry": return Number.isInteger(x.to) && (x.to as number) >= 0 && (x.to as number) <= 3 ? { t: "carry", to: x.to as number } : null;
        case "putdown": return { t: "putdown" };
        case "memo": return int(x.x) && int(x.y) && (x.m === null || typeof x.m === "string") ? { t: "memo", x: x.x, y: x.y, m: x.m } : null;
        case "drop": return Number.isInteger(x.i) && (x.i as number) >= 0 && (x.i as number) < 10 ? { t: "drop", i: x.i as number } : null;
        case "buy": return typeof x.sid === "string" && x.sid.length > 0 && x.sid.length <= 20 ? { t: "buy", sid: x.sid } : null;
        default: return null;
    }
}

function parseNote(x: unknown): Note | undefined
{
    if (!isObj(x) || typeof x.msg !== "string") return undefined;
    const n: Note = { msg: x.msg.slice(0, 200) };
    if (typeof x.log === "string") n.log = x.log.slice(0, 200);
    if (isObj(x.fx) && typeof x.fx.text === "string" && (x.fx.side === "me" || x.fx.side === "enemy")) n.fx = { text: x.fx.text.slice(0, 40), side: x.fx.side };
    const ev = parseResult(x.ev);
    if (ev) n.ev = ev;
    return n;
}

/** ？イベントの結果の文。長さと数に上限を付ける（相手を信用しない） */
function parseResult(x: unknown): EventResult | undefined
{
    if (!isObj(x) || typeof x.id !== "string" || !Array.isArray(x.story) || !Array.isArray(x.gains)) return undefined;
    const lines = (l: unknown[]): string[] => l.filter((t): t is string => typeof t === "string").slice(0, 10).map(t => t.slice(0, 100));
    return { id: x.id.slice(0, 20), story: lines(x.story), gains: lines(x.gains), fight: x.fight === true };
}


/** 受け取った生のデータを、メッセージとして読む。形が違えば null（相手を信用しない） */
export function parseMsg(x: unknown): Msg | null
{
    if (!isObj(x) || typeof x.t !== "string") return null;
    if (x.v !== PROTOCOL_VERSION) return null;
    switch (x.t)
    {
        case "hello":
            return typeof x.name === "string" ? { v: 1, t: "hello", name: x.name.slice(0, 12) } : null;
        case "lobby":
            if (!Array.isArray(x.players) || typeof x.you !== "number") return null;
            const players: LobbyPlayer[] = [];
            for (const p of x.players) { if (!isObj(p) || typeof p.i !== "number" || typeof p.name !== "string") return null; players.push({ i: p.i, name: p.name }); }
            return { v: 1, t: "lobby", players, you: x.you };
        case "start":
            return typeof x.seed === "number" && typeof x.players === "number" ? { v: 1, t: "start", seed: x.seed >>> 0, players: x.players } : null;
        case "full": return { v: 1, t: "full" };
        case "version": return typeof x.host === "number" ? { v: 1, t: "version", host: x.host } : null;
        case "ping": return { v: 1, t: "ping" };
        case "pong": return { v: 1, t: "pong" };
        case "act": { const a = parseAction(x.a); return a ? { v: 1, t: "act", a } : null; }
        case "state": return isObj(x.run) ? { v: 1, t: "state", run: x.run, note: parseNote(x.note) } : null;
        case "pause": return typeof x.text === "string" ? { v: 1, t: "pause", text: x.text.slice(0, 200) } : null;
        default: return null;
    }
}
