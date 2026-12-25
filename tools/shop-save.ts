// e2e-shop.mjs 用：2人とも、商人のマスの隣にいる状態のセーブを作って、JSON で出す
import { gearList, makeStock, newRun, serialize } from "../src/core/index";
const r = newRun(5, 2); r.picks = {};      // パッシブを選ぶ所は飛ばして、すぐ歩ける状態にする
let f: [number, number] | null = null;
for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "shop") { f = [x, y]; break; }
const [x, y] = f!;
const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
r.floor.pos[0] = nb; r.floor.pos[1] = nb; r.members[0]!.coin = 100; r.members[1]!.coin = 100;
// ホストは、売るボタンの確かめ用に、名前の長い装備とアイテムを持つ（文字がボタンに収まるかを見る）
Object.assign(r.members[0]!, { weapon: "w3", armor: "a1", items: ["m8", "m5", "m11"] });
// 店には、ゲストがもとの持ち主の武器か防具を1つ置く（買うと「よくなじむ」と出るかを見る）。ホストが買ういちばん安い品とは、別の物にする
const stock = makeStock(r), who = r.members[1]!.char, kind = gearList("weapon").some(g => g.from?.includes(who) && g.price <= 30) ? "weapon" as const : "armor" as const;
const own = gearList(kind).find(g => g.from?.includes(who) && g.price <= 30)!;
Object.assign(stock.find(g => g.sid === (kind === "weapon" ? "w1" : "a1"))!, { id: own.id, price: 30 });
Object.assign(stock.find(g => g.sid === "w0")!, { id: "w3", price: 10 });
r.floor.map.tiles[y]![x]!.stock = stock;
console.log(JSON.stringify({ shop: [x, y], own: own.id, save: serialize(r) }));
