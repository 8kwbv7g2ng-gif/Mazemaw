import { FloorMap, Tile, TileType, genFloorMap } from "./map";
import { Rng } from "./rng";

/**
 * 1つの階の進み具合。ただのデータ（JSON にできる）。
 * 進み方：それぞれが、戦闘や出来事が起きるマスに着くまで、1マスずつ進む（自分が来たことのあるマスへは、離れていても一度に行ける） → 中身を片づける → 全員が片づけ終わったら次の一歩、を繰り返す。
 * 先に片づけた人は wait（観戦できる）。全員が wait になったとき、次の一歩が始まる。
 */
export type Step = "move" | "event" | "wait";

/** 地図のメモの印（文字のメモは作らない）：安全・危険・戦闘／宝箱・商人・休憩・ボス・罠／集合・行かない */
export const MEMO_MARKS = ["safe", "danger", "fight", "chest", "shop", "rest", "boss", "trap", "rally", "avoid"] as const;
export type MemoMark = typeof MEMO_MARKS[number];

export interface FloorState
{
    map: FloorMap;
    players: number[];
    pos: Record<number, [number, number]>;
    step: Record<number, Step>;
    round: number;                 // 何歩目か（1から）
    bossFinder: number | null;     // ボスのマスに最初に入った人
    bossJoined: number[];          // 戦いに途中参加した人
    bossHp?: number;               // ボスに負けたあとの、ボスの残り体力（減らした分の一部が戻ったあとの数字。次に挑む人は、ここから続ける）。無ければ満タン
    cleared: boolean;              // ボスを倒した
    noRevive?: number[];            // 命の献上をして、この階では蘇生できない人
    memos?: Record<string, Record<number, MemoMark>>;   // 地図のメモ：マス（"x,y"）→ 書いた人 → 印。全員に見える（共有）
    carrying?: Record<number, number>;   // 運んでいる人 → 運ばれている人（倒れた仲間）。運ぶ人が動くと、いっしょに動く
}

/** マスに入った結果。画面は、これを見て戦闘やイベントを開く */
export interface Entry
{
    tile: TileType;
    /** 片づける中身があるか。無ければ（空・来たことのある所・スタート）、そのまま wait になる */
    event: boolean;
    first: boolean;                // その階で初めて、誰かがこのマスを見た
}

export function newFloorState(rng: Rng, players: number): FloorState
{
    const map = genFloorMap(rng, players);
    const ps = Array.from({ length: players }, (_, i) => i);
    const pos: Record<number, [number, number]> = {}, step: Record<number, Step> = {};
    for (const p of ps) { pos[p] = [map.start[0], map.start[1]]; step[p] = "move"; }
    const fs: FloorState = { map, players: ps, pos, step, round: 1, bossFinder: null, bossJoined: [], cleared: false };
    markTrod(fs);
    return fs;
}

const tileAt = (fs: FloorState, x: number, y: number): Tile | undefined => fs.map.tiles[y]?.[x];

/** 人ごとに取れるマス（宝箱・休憩・罠）。誰かが取っても、ほかの人はまた取れる */
export const isPerPlayer = (type: TileType): boolean => type === "chest" || type === "rest" || type === "trap" || type === "mystery";

/** その人にとって、このマスの中身は片づいているか（画面の「済」の表示に使う） */
export function isDoneFor(fs: FloorState, x: number, y: number, p: number): boolean
{
    const t = tileAt(fs, x, y);
    if (!t) return false;
    return isPerPlayer(t.type) ? (t.done ?? []).includes(p) || t.cleared : t.cleared;
}

/** 動ける隣のマス（上下左右）。動ける番でなければ空 */
export function moves(fs: FloorState, p: number): [number, number][]
{
    if (fs.step[p] !== "move" || fs.cleared) return [];
    const [x, y] = fs.pos[p] as [number, number];
    return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
        .map(([a, b]) => [x + a, y + b] as [number, number])
        .filter(([a, b]) => { const t = tileAt(fs, a, b); return t !== undefined && t.type !== "wall"; });
}

/** 全員の、いまいるマスを「踏んだ」ことにする。歩いたときも、アイテムで動いたときや運ばれたときも同じ（操作が1つ通るたびに呼ぶ） */
export function markTrod(fs: FloorState): void
{
    for (const p of fs.players)
    {
        const [x, y] = fs.pos[p] as [number, number], t = tileAt(fs, x, y);
        if (t && !t.trod?.includes(p)) t.trod = [...(t.trod ?? []), p];
    }
}

/** 飛ばして通れるマスか。商人はあとからでも寄れて、宝箱と休憩所は得をするだけなので、中身が残っていても素通りしてよい。罠・戦闘・イベントは、済むまで通れない */
const passable = (fs: FloorState, p: number, x: number, y: number): boolean =>
    ["shop", "chest", "rest"].includes(tileAt(fs, x, y)?.type ?? "wall") || isDoneFor(fs, x, y, p);

/**
 * 自分が踏んだことのあるマスだけをたどって着ける、2マス以上離れたマス。途中を飛ばして、一度に行ける（1マスずつ押すのが面倒なため。2026-12-24 ユーザー決定。曲がった先でもよい）。
 * 戦闘とボスが残っているマスは、行き先にもできない（押し間違いで戦いが始まらないように、隣まで行ってから入る）。
 * prev は、いちばん短い道での1つ手前のマス（罠から引き返すときに戻る所）。
 */
export function farMoves(fs: FloorState, p: number): { at: [number, number]; prev: [number, number] }[]
{
    const out: { at: [number, number]; prev: [number, number] }[] = [];
    if (fs.step[p] !== "move" || fs.cleared) return out;
    const here = fs.pos[p] as [number, number], near = moves(fs, p);
    const found = new Set<string>([here, ...near].map(c => c.join()));
    const trod = (x: number, y: number): boolean => { const t = tileAt(fs, x, y); return t !== undefined && t.type !== "wall" && (t.trod ?? []).includes(p); };
    const queue = near.filter(([x, y]) => trod(x, y) && passable(fs, p, x, y));
    for (let i = 0; i < queue.length; i++)
    {
        const [x, y] = queue[i] as [number, number];
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
        {
            const at: [number, number] = [x + a, y + b], t = tileAt(fs, at[0], at[1]);
            if (!t || !trod(at[0], at[1]) || found.has(at.join()) || ((t.type === "fight" || t.type === "boss") && !t.cleared)) continue;
            found.add(at.join()); out.push({ at, prev: [x, y] });
            if (passable(fs, p, at[0], at[1])) queue.push(at);
        }
    }
    return out;
}

export const canMove = (fs: FloorState, p: number, x: number, y: number): boolean => [...moves(fs, p), ...farMoves(fs, p).map(m => m.at)].some(([a, b]) => a === x && b === y);

/** 隣か、踏んだマスをたどって着けるマスへ動く。動けなければ null */
export function move(fs: FloorState, p: number, x: number, y: number): Entry | null
{
    if (!canMove(fs, p, x, y)) return null;
    const t = tileAt(fs, x, y) as Tile;
    fs.pos[p] = [x, y];
    const first = !t.seen;
    t.seen = true;
    // 商人のマスは、その人が初めて来たときだけ、店が開く。2回目からは通りぬけられ、入りたいときは enterShop（変更前は、通るたびに開いて、番も終わった。#80）。ほかは、片づくまで／人ごとに一度
    const event = t.type === "shop" ? !(t.trod ?? []).includes(p) : isPerPlayer(t.type) ? !(t.done ?? []).includes(p) && !t.cleared : !t.cleared && t.type !== "empty" && t.type !== "start";
    if (t.type === "empty" || t.type === "start") t.cleared = true;
    if (t.type === "boss" && event && fs.bossFinder === null) fs.bossFinder = p;
    // 何も起きないマス（空き・来たことのある所・済みのマス）では、番が終わらない。戦闘や出来事が起きるまで、続けて進める（2026-12-22 ユーザー決定）
    fs.step[p] = event ? "event" : "move";
    return { tile: t.type, event, first };
}

/** いま商人のマスにいて、店に入れるか（来たことのある店は、通っただけでは開かないので、自分で入る） */
export const canEnterShop = (fs: FloorState, p: number): boolean =>
{
    const [x, y] = fs.pos[p] as [number, number];
    return fs.step[p] === "move" && !fs.cleared && tileAt(fs, x, y)?.type === "shop";
};

/** いるマスの店に入る。入れなければ false。店を出ると、番が終わる（初めて来たときと同じ） */
export function enterShop(fs: FloorState, p: number): boolean
{
    if (!canEnterShop(fs, p)) return false;
    fs.step[p] = "event";
    return true;
}

/** マスの中身を片づけた（戦いに勝った・イベントを選び終えた）。マスは「済み」になり、その人は wait になる */
export function finishEvent(fs: FloorState, p: number): void
{
    if (fs.step[p] !== "event") return;
    const [x, y] = fs.pos[p] as [number, number];
    const t = tileAt(fs, x, y) as Tile;
    if (t.type === "shop") { /* 店を出ただけ。マスは、何も変わらない */ }
    else if (isPerPlayer(t.type)) { t.done = t.done ?? []; if (!t.done.includes(p)) t.done.push(p); }
    else t.cleared = true;
    fs.step[p] = "wait";
    if (t.type === "boss") fs.cleared = true;
}

/** 引き返す（罠の「引き返す」など）。マスは未済のまま、その人は wait になり、元の場所へ戻る */
export function retreat(fs: FloorState, p: number, back: [number, number]): void
{
    if (fs.step[p] !== "event") return;
    fs.pos[p] = [back[0], back[1]];
    fs.step[p] = "wait";
}

/** ボスの戦いに途中から入れるか。ボスが見つかっていて、倒されておらず、本人がいまイベント中でない */
export function canJoinBoss(fs: FloorState, p: number): boolean
{
    return fs.bossFinder !== null && !fs.cleared && p !== fs.bossFinder && !fs.bossJoined.includes(p) && fs.step[p] !== "event";
}

/** ボスの戦いに入る。その人は event になる（戦いに勝つと finishEvent で全員が済み、階が終わる） */
export function joinBoss(fs: FloorState, p: number): boolean
{
    if (!canJoinBoss(fs, p)) return false;
    fs.bossJoined.push(p);
    fs.pos[p] = [fs.map.boss[0], fs.map.boss[1]];
    fs.step[p] = "event";
    return true;
}

/** ボスの戦いが終わったとき、途中参加した人も含めて全員を済みにする */
export function finishBoss(fs: FloorState): void
{
    const t = tileAt(fs, fs.map.boss[0], fs.map.boss[1]) as Tile;
    t.cleared = true; fs.cleared = true;
    for (const p of fs.players) fs.step[p] = "wait";
}

/** 全員が済んだか */
export const allWaiting = (fs: FloorState): boolean => fs.players.every(p => fs.step[p] === "wait");

/** 先に済んで、待っている人（他の人の画面を観戦できる） */
export const spectators = (fs: FloorState): number[] => allWaiting(fs) ? [] : fs.players.filter(p => fs.step[p] === "wait");

/** 全員が済んでいたら、次の一歩を始める。始めたら true。階が終わっていれば始めない */
export function nextRound(fs: FloorState): boolean
{
    if (fs.cleared || !allWaiting(fs)) return false;
    fs.round++;
    for (const p of fs.players) fs.step[p] = "move";
    return true;
}

export type Seen = TileType | "fog";

/** 画面に出すマスの種類。まだ誰も見ていないマスは "fog" で、種類を渡さない（通信で隠れたマスの中身を漏らさないため） */
export function visible(fs: FloorState, x: number, y: number): Seen
{
    const t = tileAt(fs, x, y);
    return t && (t.seen || t.known || t.type === "rest") ? t.type : "fog";
}

/** 画面に描くマスか。壁のほかは、はじめから全部描く（どこにマスがあるかは、地図の全体が見える。中身は visible が "fog" にして隠す。2027-01-02 ユーザー決定） */
export function shown(fs: FloorState, x: number, y: number): boolean
{
    const t = tileAt(fs, x, y);
    return t !== undefined && t.type !== "wall";
}

/**
 * 近くまで来て、分かっているマスか。見たことのあるマスと、誰かが踏んだマスの隣。移動系のアイテムの行き先は、この中だけ
 * （地図の全体が見えるようになる前の、見える範囲と同じ。アイテムの強さを変えないため）。踏んだ人（trod）から分かるので、セーブと通信の形は変わらない。
 */
export function scouted(fs: FloorState, x: number, y: number): boolean
{
    const t = tileAt(fs, x, y);
    if (!t || t.type === "wall") return false;
    if (t.seen || t.known || t.type === "rest") return true;
    const stood = (a: number, b: number): boolean => !!tileAt(fs, a, b)?.trod?.length || fs.players.some(p => fs.pos[p]?.[0] === a && fs.pos[p]?.[1] === b);      // いまいる所も数える（踏んだ印が付くのは、操作が通ったあとなので）
    return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([a, b]) => stood(x + a, y + b));
}

/** 通信で配る地図。まだ見ていないマスの種類は "empty" に塗りつぶす（ホストだけが本当の種類を持つ。壁と休憩所はそのまま）。ボスの場所は、見つかるまで隠す */
export function publicView(fs: FloorState): FloorState
{
    const copy: FloorState = JSON.parse(JSON.stringify(fs));
    for (const row of copy.map.tiles) for (const t of row) if (!t.seen && !t.known && t.type !== "wall" && t.type !== "rest") { t.type = "empty"; delete t.eid; }      // eid も消す（残すと、錬金の釜の場所が分かってしまう）
    // ボスは、誰かが見つけたら、全員の地図に出る（見つけるまでは隠す）
    if (fs.bossFinder === null) copy.map.boss = [-1, -1];
    return copy;
}

/** 道をたどって、range マス以内で行ける場所（壁は通れない）。から数えた歩数と、1つ手前のマスを返す */
export function reach(fs: FloorState, from: [number, number], range: number): Map<string, { d: number; prev: [number, number] | null }>
{
    const out = new Map<string, { d: number; prev: [number, number] | null }>();
    out.set(from[0] + "," + from[1], { d: 0, prev: null });
    let frontier: [number, number][] = [from];
    for (let d = 1; d <= range; d++)
    {
        const next: [number, number][] = [];
        for (const [x, y] of frontier) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
        {
            const nx = x + a, ny = y + b, k = nx + "," + ny, t = tileAt(fs, nx, ny);
            if (!t || t.type === "wall" || out.has(k)) continue;
            out.set(k, { d, prev: [x, y] }); next.push([nx, ny]);
        }
        frontier = next;
    }
    return out;
}

/** 歩いて range マス先までのマスを、地図に見えるようにする（全員に見える）。新しく見えたマスの数を返す。まだ踏んでいないので、seen にはしない（「行った所へ」のアイテムの行き先に入れないため） */
export function revealAround(fs: FloorState, p: number, range: number): number
{
    let n = 0;
    for (const k of reach(fs, fs.pos[p] as [number, number], range).keys())
    {
        const [x, y] = k.split(",").map(Number) as [number, number], t = tileAt(fs, x, y) as Tile;
        if (t.seen || t.known) continue;
        t.known = true; n++;
    }
    return n;
}

/** スタートのマスの場所 */
export function startPos(fs: FloorState): [number, number]
{
    for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) if ((fs.map.tiles[y] as Tile[])[x]?.type === "start") return [x, y];
    return [0, 0];
}

/** 「行き先のマスを選ぶ」アイテム（移動系）で、選べるマスの一覧（"x,y"）。分かっているマス（scouted）だけ */
export function itemTargets(fs: FloorState, from: [number, number], use: string, range: number): Set<string>
{
    const out = new Set<string>();
    const open = (x: number, y: number): boolean => { const t = tileAt(fs, x, y); return t !== undefined && t.type !== "wall"; };
    if (use === "move" || use === "moveWith") { for (const [k, v] of reach(fs, from, range)) { const [x, y] = k.split(",").map(Number) as [number, number]; if (v.d > 0 && scouted(fs, x, y)) out.add(k); } }
    else if (use === "jump") { for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as [number, number][]) { const x = from[0] + a, y = from[1] + b; if (open(x, y) && scouted(fs, x, y)) out.add(x + "," + y); } }
    else if (use === "warpSeen") { for (let y = 0; y < fs.map.h; y++) for (let x = 0; x < fs.map.w; x++) { const t = tileAt(fs, x, y); if (t && t.type !== "wall" && t.seen && !(x === from[0] && y === from[1])) out.add(x + "," + y); } }
    return out;
}
