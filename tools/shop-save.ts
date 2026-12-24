// e2e-shop.mjs 用：2人とも、商人のマスの隣にいる状態のセーブを作って、JSON で出す（ホストは、売るのを試すために武器を持つ）
import { newRun, serialize } from "../src/core/index";
const r = newRun(5, 2); r.picks = {};      // パッシブを選ぶ所は飛ばして、すぐ歩ける状態にする
let f: [number, number] | null = null;
for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "shop") { f = [x, y]; break; }
const [x, y] = f!;
const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
r.floor.pos[0] = nb; r.floor.pos[1] = nb; r.members[0]!.coin = 100; r.members[1]!.coin = 100;
// ホストは、売るボタンの確かめ用に、名前の長い装備とアイテムを持つ（文字がボタンに収まるかを見る）
Object.assign(r.members[0]!, { weapon: "w3", armor: "a1", items: ["m8", "m5", "m11"] });
console.log(JSON.stringify({ shop: [x, y], save: serialize(r) }));
