// e2e-hand.mjs 用：2人とも、戦闘のマスの隣にいる状態のセーブを作って、JSON で出す
import { newRun, serialize } from "../src/core/index";
const r = newRun(5, 2); r.picks = {};      // パッシブを選ぶ所は飛ばして、すぐ歩ける状態にする
const [x, y] = r.floor.pos[0]!;
const near = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).filter(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall");
for (const [a, b] of near) r.floor.map.tiles[b]![a]!.type = "fight";
r.floor.pos[1] = [x, y];
console.log(JSON.stringify({ fight: near[0], save: serialize(r) }));
