// 見本を撮る用：店・休憩・戦闘のマスの隣から始まる、ひとりのセーブを作って JSON で出す
import { newRun, serialize } from "../../../src/core/index";
const out: Record<string, { at: [number, number]; save: string }> = {};
for (const want of ["shop", "rest", "fight"]) for (let seed = 1; !out[want] && seed < 60; seed++)
{
    const r = newRun(seed, 1), t = r.floor.map.tiles;
    for (let y = 0; y < r.floor.map.h && !out[want]; y++) for (let x = 0; x < r.floor.map.w && !out[want]; x++) if (t[y]?.[x]?.type === want)
    {
        const near = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([a, b]): [number, number] => [x + a, y + b]).find(([a, b]) => t[b]?.[a] && t[b]?.[a]?.type !== "wall"), me = r.members[0];
        if (!near || !me) continue;
        r.floor.pos[0] = near; me.coin = 60; out[want] = { at: [x, y], save: serialize(r) };
    }
}
console.log(JSON.stringify(out));
