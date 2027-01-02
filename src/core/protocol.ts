// 部屋の中でやりとりするメッセージ。ただのデータ（JSON）なので、どの言語・どの通信方式でも同じ形で使える。
// 形を変えるときは PROTOCOL_VERSION を上げ、古い版の相手をどう扱うかを書く（CLAUDE.md ルール4）。
// 版1：最初の形
// 版2：キャラを選べるようにした（hello と lobby に char を足した）。版1の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版1の人は自分のキャラを選べず、理由も分からないため。ページを開き直せば、いつも新しい版になる）
// 版3：知らせ（Note.fx）に act・foes（何が起きたか・当たった敵）を足した。版2の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版2のホストが act を送ってこないので、魔法やガードの動きだけが出ず、理由も分からないため）
// 版4：？イベントで選んだ結果（note.ev）を送るようにした。配る状態も、セーブの版13の形になった。版3の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版3の人は配られた状態を読めずに、途中で止まるため）
// 版5：強くするカードを自分で選ぶようにした（up の i＝デッキの何番目）。錬金の釜で合成する2枚（merge の i・j）も送る。配る状態も、セーブの版14の形になった。版4の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版4の人は選ぶ画面が無く、どのカードかを送れずに、休憩で止まるため）
// 版6：ボスに勝ったあと、合成したカードを残す操作（keep）を足した。配る状態も、セーブの版15の形になった。版5の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版5の人は残すカードを選べず、全員が次の階へ進めなくなるため）
// 版7：来たことのある店に、自分で入る操作（shop）を足した。通っただけでは店が開かなくなった。版6の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版6の人は「店に入る」ボタンが無く、2回目からの店に入れないため）。配る状態の形は、版6と同じ
// 版8：攻めのカードを見直した。配る状態が、セーブの版16の形になった。版7の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版7の人の画面には、新しいカードの名前も絵も無く、文と違うことが起きて見えるため）
// 版9：守りのカードを見直した。配る状態が、セーブの版17の形になった。版8の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版8の人の画面には、新しいカードの名前も絵も無く、守りを使うカードが出せない理由も分からないため）
// 版10：補助のカードを見直した。配る状態が、セーブの版18の形になった。版9の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版9の人の画面には、新しいカードの名前も絵も無く、文と違うことが起きて見えるため）
// 版11：回復のカードを見直した。配る状態が、セーブの版19の形になった。版10の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版10の人の画面には、新しいカードの名前も絵も無く、文と違うことが起きて見えるため）
// 版12：運まかせのカードを見直した。配る状態が、セーブの版20の形になった。版11の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版11の人の画面には、新しいカードの名前も絵も無く、コインを払うカードが出せない理由も分からないため）
// 版13：数字の無いカード34枚を、合成で強くなるようにした。配る状態が、セーブの版21の形になった。版12の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版12の人の画面には、合成したカードの文が前のままで、文と違うことが起きて見えるため）
// 版14：キャラの解放の数え（Member.tally）を足した。配る状態が、セーブの版22の形になった。版13の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版13の人は配られた状態を読めずに、途中で止まるため）
// 版15：1階と2階の敵を、強みのある新しい敵に入れかえた。道具を選ぶ操作（pick）を足した。配る状態も、セーブの版23の形になった。版14の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版14の人は配られた状態を読めず、敵の絵や強みも分からないまま止まるため）
// 版16：攻撃や守りの数字が増えないカードも、「強くする」で強くできるようにした。配る状態が、セーブの版24の形（カードの up）になった。版15の相手とは遊ばせず、「ページを開き直して」と知らせる
//      （混ぜると、版15の人の画面では、強くしたカードが、合成したカードの文と数で出てしまい、起きることと合わないため）
export const PROTOCOL_VERSION = 16;

import { ACTS } from "./actions";
import type { Action, EventResult, Note } from "./actions";
import { ACTIVES } from "./passives";

/** char＝選んでいるキャラ。前の挑戦の続きでは、セーブのキャラを使うので付けない（付いていなければ、選べない） */
export interface LobbyPlayer { i: number; name: string; char?: string }

/** 友達 → 部屋を作った人：入りたい。入ったあとに char を付けて送り直すと、キャラを選び直せる */
export interface HelloMsg { v: typeof PROTOCOL_VERSION; t: "hello"; name: string; char?: string }
/** 部屋を作った人 → 全員：いまの顔ぶれ。you は受け取った人の番号 */
export interface LobbyMsg { v: typeof PROTOCOL_VERSION; t: "lobby"; players: LobbyPlayer[]; you: number }
/** 部屋を作った人 → 全員：始める。同じ種から、全員が同じ地図を作る */
export interface StartMsg { v: typeof PROTOCOL_VERSION; t: "start"; seed: number; players: number }
/** 部屋を作った人 → 入りたい人：満員 */
export interface FullMsg { v: typeof PROTOCOL_VERSION; t: "full" }
/** 版が合わない。どの版の相手にも読めるように、これだけは v を1のままにする */
export interface VersionMsg { v: 1; t: "version"; host: number }

/** 仲間 → 部屋を作った人：この操作をしたい（誰の操作かは、受け取った側が通信の相手から決める） */
export interface ActMsg { v: typeof PROTOCOL_VERSION; t: "act"; a: Action }
/** 部屋を作った人 → 全員：いまの状態（秘密は取り除いてある）。note は操作した本人にだけ付く */
export interface StateMsg { v: typeof PROTOCOL_VERSION; t: "state"; run: unknown; note?: Note }
/** 部屋を作った人 → 全員：通信が切れて、止まった（text は画面に出す理由） */
export interface PauseMsg { v: typeof PROTOCOL_VERSION; t: "pause"; text: string }

/** 生きているかの合図（数秒おきに、お互いに送る。一定時間とだえたら、切れたとみなす） */
export interface PingMsg { v: typeof PROTOCOL_VERSION; t: "ping" | "pong" }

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
        case "keep": return x.i === null || int(x.i) ? { t: "keep", i: x.i as number | null } : null;
        case "passive": return typeof x.id === "string" && x.id.length > 0 && x.id.length <= 20 ? { t: "passive", id: x.id } : null;
        case "skill": { const k = ACTIVES.find(n => n === x.k); return k ? { t: "skill", k } : null; }
        case "pick": return int(x.i) && x.i >= 0 && (x.k === 0 || x.k === 1) ? { t: "pick", i: x.i, k: x.k } : null;
        case "event":
            if (x.c === "up") return int(x.i) && x.i >= 0 ? { t: "event", c: "up", i: x.i } : null;      // どのカードかが無い操作は、受け取らない
            if (x.c === "merge") return int(x.i) && int(x.j) && x.i >= 0 && x.j >= 0 ? { t: "event", c: "merge", i: x.i, j: x.j } : null;
            return (x.c === "pick" || x.c === "heal" || x.c === "hit" || x.c === "skip" || x.c === "leave" || x.c === "opt" || x.c === "pay") ? { t: "event", c: x.c, i: int(x.i) ? x.i : 0 } : null;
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
        case "shop": return { t: "shop" };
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
    if (isObj(x.fx) && typeof x.fx.text === "string" && (x.fx.side === "me" || x.fx.side === "enemy"))
    {
        const fx = x.fx, act = ACTS.find(a => a === fx.act);
        n.fx = { text: x.fx.text.slice(0, 40), side: x.fx.side, ...(typeof x.fx.sub === "string" ? { sub: x.fx.sub.slice(0, 40) } : {}), ...(act ? { act } : {}) };      // 動きの無い知らせ（毒だけ・文字だけ）には、act が付かない
        if (act && Array.isArray(fx.foes)) n.fx.foes = fx.foes.filter(i => int(i) && (i as number) >= 0 && (i as number) < 10).slice(0, 10) as number[];
    }
    const ev = parseResult(x.ev);
    if (ev) n.ev = ev;
    if (int(x.boom)) n.boom = Math.max(0, Math.min(999, x.boom as number));
    const fled = Array.isArray(x.fled) ? x.fled.filter(i => int(i) && (i as number) >= 0 && (i as number) < 10).slice(0, 10) as number[] : [];
    if (fled.length) n.fled = fled;
    return n;
}

/** ？イベントの結果の文。長さと数に上限を付ける（相手を信用しない） */
function parseResult(x: unknown): EventResult | undefined
{
    if (!isObj(x) || typeof x.id !== "string" || !Array.isArray(x.story) || !Array.isArray(x.gains)) return undefined;
    const lines = (l: unknown[]): string[] => l.filter((t): t is string => typeof t === "string").slice(0, 10).map(t => t.slice(0, 100));
    return { id: x.id.slice(0, 20), story: lines(x.story), gains: lines(x.gains), fight: x.fight === true };
}

/** キャラの id。知らない id かどうかは、使う側（Lobby）で確かめる */
const charOf = (x: Record<string, unknown>): { char?: string } => typeof x.char === "string" && x.char.length <= 20 ? { char: x.char } : {};

/** 受け取った生のデータを、メッセージとして読む。形が違えば null（相手を信用しない） */
export function parseMsg(x: unknown): Msg | null
{
    if (!isObj(x) || typeof x.t !== "string") return null;
    if (x.t === "version") return typeof x.host === "number" ? { v: 1, t: "version", host: x.host } : null;      // 版が違う相手から届くので、版を確かめる前に読む
    if (x.v !== PROTOCOL_VERSION) return null;
    switch (x.t)
    {
        case "hello":
            return typeof x.name === "string" ? { v: PROTOCOL_VERSION, t: "hello", name: x.name.slice(0, 12), ...charOf(x) } : null;
        case "lobby":
            if (!Array.isArray(x.players) || typeof x.you !== "number") return null;
            const players: LobbyPlayer[] = [];
            for (const p of x.players) { if (!isObj(p) || typeof p.i !== "number" || typeof p.name !== "string") return null; players.push({ i: p.i, name: p.name, ...charOf(p) }); }
            return { v: PROTOCOL_VERSION, t: "lobby", players, you: x.you };
        case "start":
            return typeof x.seed === "number" && typeof x.players === "number" ? { v: PROTOCOL_VERSION, t: "start", seed: x.seed >>> 0, players: x.players } : null;
        case "full": return { v: PROTOCOL_VERSION, t: "full" };
        case "ping": return { v: PROTOCOL_VERSION, t: "ping" };
        case "pong": return { v: PROTOCOL_VERSION, t: "pong" };
        case "act": { const a = parseAction(x.a); return a ? { v: PROTOCOL_VERSION, t: "act", a } : null; }
        case "state": return isObj(x.run) ? { v: PROTOCOL_VERSION, t: "state", run: x.run, note: parseNote(x.note) } : null;
        case "pause": return typeof x.text === "string" ? { v: PROTOCOL_VERSION, t: "pause", text: x.text.slice(0, 200) } : null;
        default: return null;
    }
}
