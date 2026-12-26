import eventsData from "../../data/events.json";
import floors from "../../data/floors.json";
import { Rng } from "./rng";

export type TileType = "start" | "fight" | "chest" | "rest" | "trap" | "empty" | "boss" | "wall" | "shop" | "mystery";

/** 店の段（品物の分け方）。gear は武器と防具 */
export type GoodGroup = "card" | "gear" | "item" | "relic";
/** 商人の商品1つ。sid は、その商人の中で重ならない名前（買う操作は sid で指す。他の人が先に買っても、取り違えないため）。was は、得意な品で安くなる前の値段（安くなっていなければ、無い） */
export type Good =
    | { sid: string; kind: "card"; card: { a: number; g: number; n: number }; price: number; was?: number }
    | { sid: string; kind: "weapon" | "armor" | "item" | "relic"; id: string; price: number; was?: number }
/**
 * seen：誰かが見た。cleared：片づいた（戦闘・ボス・空き・スタートは、みんなで共有）。
 * done：宝箱・休憩・罠を、すでに取った人の番号（これらは人ごとに取れる。2026-12-22 ユーザー決定）。無ければ、まだ誰も取っていない
 * stock：商人の在庫（全員で共通。最初に入った人が、中身を決める。1人が買えば、その分は無くなる）
 * known：踏んでいないが、イベントの効果で見えたマス（地図に種類が出る）
 * met：？イベントのマスに、その番（r）に着いた人（関係のある2人のイベントの判定に使う）
 * mer・fav：その店の商人の id（data/merchants.json）と、得意な品の段。stock と一緒に決まる
 * loot：宝箱の中身（最初に開けたときに、人数分のカードが入る。1人が1枚ずつ取り、全員が取ると空になって、宝箱は無くなる）
 * trod：このマスに来たことのある人の番号（地図で、離れた所から一度に行けるのは、自分が踏んだマスだけ。2026-12-24 ユーザー決定）。無ければ、まだ誰も来ていない
 */
export interface Tile { type: TileType; seen: boolean; cleared: boolean; done?: number[]; trod?: number[]; loot?: { a: number; g: number; n: number }[]; stock?: Good[]; mer?: string; fav?: GoodGroup; eid?: string; known?: boolean; met?: { r: number; ps: number[] } }
/** tiles[y][x]。"wall" は壁（通れない・描かない）。w×h は地図を作った箱の大きさで、通路はその中の一部 */
export interface FloorMap { w: number; h: number; start: [number, number]; boss: [number, number]; tiles: Tile[][] }

/** 錬金の釜（デッキの2枚を合成できるイベント）。くじで選ばず、地図を作るときに、？イベントのマスから決めておく（毎回、必ず出会えるように。2026-12-25 ユーザー決定） */
export const POT_ID = "a01";

const MAP = floors.map as { sizeByPlayers: Record<string, number>; boxByPlayers: Record<string, number[]>; grow: { newestBias: number; loopPercent: number }; shopMin: number; shopMax: number; tileRatio: Record<string, number>; mysteryByPlayers: Record<string, number> };
const clampN = (players: number): string => String(Math.min(4, Math.max(2, players)));

/** 通れるマスの数 */
export const mapSize = (players: number): number => MAP.sizeByPlayers[clampN(players)] as number;
/** 地図を作る箱の大きさ [横, 縦] */
export const mapBox = (players: number): [number, number] => { const b = MAP.boxByPlayers[clampN(players)] as number[]; return [b[0] as number, b[1] as number]; };

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * 階の地図を作る。スタートから、通路を枝のように伸ばしていく（行き止まりと分かれ道がある、四角くない形）。
 * 直前のマスから伸ばしやすくして細長くし、ときどき輪になる分かれ道を許す。ボスは、スタートから歩く道のりが遠い所に隠れている。
 * Tools/balance_sim.py の gen_tiles と同じ作り方（数値は data/floors.json の map.grow）。
 */
export function genFloorMap(rng: Rng, players: number): FloorMap
{
    const [w, h] = mapBox(players), target = mapSize(players);
    const start: [number, number] = [0, h - 1];
    const open = new Set<number>([start[1] * w + start[0]]);
    const key = (x: number, y: number): number => y * w + x;
    const nb = (x: number, y: number): [number, number][] => DIRS.map(([a, b]) => [x + a, y + b] as [number, number]).filter(([a, b]) => a >= 0 && a < w && b >= 0 && b < h);
    const openNb = (x: number, y: number): number => nb(x, y).filter(([a, b]) => open.has(key(a, b))).length;

    const cells: [number, number][] = [start];
    let active: [number, number][] = [start];
    let restarts = 0;
    for (let guard = 0; cells.length < target && guard < 20000; guard++)
    {
        if (active.length === 0)
        {
            if (restarts >= 3) break;                       // これ以上伸ばせない（箱が狭い）。足りない分は諦める
            restarts++; active = rng.shuffle(cells);
        }
        const i = rng.int(100) < MAP.grow.newestBias ? active.length - 1 : rng.int(active.length);
        const [cx, cy] = active[i] as [number, number];
        const cand = nb(cx, cy).filter(([a, b]) => { if (open.has(key(a, b))) return false; const n = openNb(a, b); return n <= 1 || (n === 2 && rng.int(100) < MAP.grow.loopPercent); });
        if (cand.length === 0) { active.splice(i, 1); continue; }
        const c = rng.pick(cand);
        open.add(key(c[0], c[1])); cells.push(c); active.push(c);
    }

    // スタートからの道のり（幅優先）
    const dist = new Map<number, number>([[key(start[0], start[1]), 0]]);
    const queue: [number, number][] = [start];
    for (let q = 0; q < queue.length; q++)
    {
        const [x, y] = queue[q] as [number, number];
        for (const [a, b] of nb(x, y)) if (open.has(key(a, b)) && !dist.has(key(a, b))) { dist.set(key(a, b), (dist.get(key(x, y)) as number) + 1); queue.push([a, b]); }
    }
    const farD = Math.max(...dist.values());
    const far = cells.filter(([x, y]) => !(x === start[0] && y === start[1]) && (dist.get(key(x, y)) as number) >= Math.max(1, Math.floor(farD * 3 / 4)));
    const boss = rng.pick(far);

    // マスの種類：割合を（スタートとボスを除いた）マス数に合わせて丸め、端数は「空」に足す
    const rest = cells.filter(([x, y]) => !(x === start[0] && y === start[1]) && !(x === boss[0] && y === boss[1]));
    const total = Object.values(MAP.tileRatio).reduce((s, v) => s + v, 0);
    const counts: Record<string, number> = {};
    const nShops = MAP.shopMin + rng.int(MAP.shopMax - MAP.shopMin + 1);      // 商人マスの数も、ランダム（各階1〜3か所）
    let used = 0;
    for (const k of Object.keys(MAP.tileRatio)) { counts[k] = Math.floor((MAP.tileRatio[k] as number) * rest.length / total + 0.5); used += counts[k] as number; }
    counts["empty"] = (counts["empty"] ?? 0) + (rest.length - used);
    const more = Math.min(MAP.mysteryByPlayers[clampN(players)] as number, (counts["mystery"] ?? 0) + (counts["empty"] ?? 0)) - (counts["mystery"] ?? 0);   // ？イベントは、人数で決めた数にそろえる（増えた分は、空きのマスから。戦闘や宝箱の数は変えない）
    counts["mystery"] = (counts["mystery"] ?? 0) + more; counts["empty"] = (counts["empty"] ?? 0) - more;
    for (let i = 0; i < nShops; i++)                                           // 商人マスは、空きのマスから置き換える（足りなければ、いちばん多い種類から）
    {
        const from = (counts["empty"] ?? 0) > 0 ? "empty" : Object.keys(counts).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))[0] as string;
        counts[from] = (counts[from] ?? 0) - 1; counts["shop"] = (counts["shop"] ?? 0) + 1;
    }
    const pool: TileType[] = [];
    for (const k of Object.keys(counts)) for (let i = 0; i < (counts[k] as number); i++) pool.push(k as TileType);
    const shuffled = rng.shuffle(pool);

    const tiles: Tile[][] = [];
    for (let y = 0; y < h; y++) { tiles.push([]); for (let x = 0; x < w; x++) (tiles[y] as Tile[]).push({ type: "wall", seen: false, cleared: false }); }
    (tiles[start[1]] as Tile[])[start[0]] = { type: "start", seen: true, cleared: true };
    (tiles[boss[1]] as Tile[])[boss[0]] = { type: "boss", seen: false, cleared: false };
    for (const [x, y] of rest) (tiles[y] as Tile[])[x] = { type: shuffled.pop() ?? "empty", seen: false, cleared: false };
    const spots = rest.map(([x, y]) => (tiles[y] as Tile[])[x] as Tile).filter(t => t.type === "mystery");
    for (const t of rng.shuffle(spots).slice(0, eventsData.potsPerFloor)) t.eid = POT_ID;
    return { w, h, start, boss, tiles };
}
