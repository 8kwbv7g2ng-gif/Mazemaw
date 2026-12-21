import floors from "../../data/floors.json";
import { Rng } from "./rng";

export type TileType = "start" | "fight" | "chest" | "rest" | "trap" | "empty" | "boss";
export interface Tile { type: TileType; seen: boolean; cleared: boolean }
export interface FloorMap { w: number; h: number; start: [number, number]; boss: [number, number]; tiles: Tile[][] } // tiles[y][x]

export function mapSize(players: number): number
{
    const sizes = floors.map.sizeByPlayers as Record<string, number>;
    const n = Math.min(4, Math.max(2, players));
    return sizes[String(n)] as number;
}

/** 階の地図を作る。ボスはスタートから遠い所に隠れている */
export function genFloorMap(rng: Rng, players: number): FloorMap
{
    const w = mapSize(players), h = w;
    const start: [number, number] = [0, h - 1];
    const coords: [number, number][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x !== start[0] || y !== start[1]) coords.push([x, y]);
    const minDist = w + h - 5;
    const far = coords.filter(([x, y]) => Math.abs(x - start[0]) + Math.abs(y - start[1]) >= minDist);
    const boss = rng.pick(far);

    // マスの数は、割合を（スタートとボスを除いた）マス数に合わせて丸め、端数は「空」に足す
    const ratio = floors.map.tileRatio as Record<string, number>;
    const total = Object.values(ratio).reduce((s, v) => s + v, 0);
    const area = w * h - 2;
    const counts: Record<string, number> = {};
    let used = 0;
    for (const k of Object.keys(ratio)) { counts[k] = Math.floor((ratio[k] as number) * area / total + 0.5); used += counts[k] as number; }
    counts["empty"] = (counts["empty"] ?? 0) + (area - used);
    const pool: TileType[] = [];
    for (const k of Object.keys(counts)) for (let i = 0; i < (counts[k] as number); i++) pool.push(k as TileType);
    const shuffled = rng.shuffle(pool);

    const tiles: Tile[][] = [];
    for (let y = 0; y < h; y++) { tiles.push([]); for (let x = 0; x < w; x++) (tiles[y] as Tile[]).push({ type: "empty", seen: false, cleared: false }); }
    (tiles[start[1]] as Tile[])[start[0]] = { type: "start", seen: true, cleared: true };
    for (const [x, y] of coords)
    {
        const isBoss = x === boss[0] && y === boss[1];
        (tiles[y] as Tile[])[x] = { type: isBoss ? "boss" : (shuffled.pop() ?? "empty"), seen: false, cleared: false };
    }
    return { w, h, start, boss, tiles };
}
