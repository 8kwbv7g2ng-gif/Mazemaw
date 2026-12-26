// 見本用：人数ぶんの、少し進んだ1階のセーブを JSON で出す（使い方は ../README.md）
import { newRun, serialize } from "../../../../src/core/index";
const n = Number(process.argv[2] ?? 3), r = newRun(5, n);
r.picks = {};
const { map, pos } = r.floor, [sx, sy] = pos[0] as [number, number];
// 入口から近い順に、12マスを見えている状態にする
const seen: [number, number][] = [[sx, sy]];
for (let i = 0; i < seen.length && seen.length < 13; i++) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const)
{
    const x = seen[i]![0] + a, y = seen[i]![1] + b, t = map.tiles[y]?.[x];
    if (t && t.type !== "wall" && !seen.some(s => s[0] === x && s[1] === y)) { seen.push([x, y]); t.seen = true; }
}
for (let p = 0; p < n; p++) { r.floor.pos[p] = seen[[2, 5, 7, 3][p]!]!; r.members[p]!.hp -= [6, 17, 3, 29][p]!; r.members[p]!.coin = 34; }
console.log(serialize(r));
