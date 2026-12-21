// 部屋の中でやりとりするメッセージ。ただのデータ（JSON）なので、どの言語・どの通信方式でも同じ形で使える。
// 形を変えるときは PROTOCOL_VERSION を上げ、古い版の相手をどう扱うかを書く（CLAUDE.md ルール4）。
export const PROTOCOL_VERSION = 1;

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

export type Msg = HelloMsg | LobbyMsg | StartMsg | FullMsg | VersionMsg;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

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
        default: return null;
    }
}
