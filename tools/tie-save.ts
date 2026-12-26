// e2e-tie.mjs 用：2人が「？イベント」のマスの隣にいて、続けて入ると、2人のイベント（キリとノア）が起きるセーブを作って、JSON で出す
import { applyAction, newRun, parseSave, serialize } from "../src/core/index";
for (let seed = 1; seed < 400; seed++)
{
    const r = newRun(seed, 2, ["kiri", "noa"]); r.picks = {};      // 1階のパッシブは選び終わったことにして、すぐ歩ける状態にする
    let f: [number, number] | null = null;
    for (let y = 0; y < r.floor.map.h && !f; y++) for (let x = 0; x < r.floor.map.w; x++) if (r.floor.map.tiles[y]![x]!.type === "mystery") { f = [x, y]; break; }
    const [x, y] = f!;
    const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).map(([a, b]) => [x + a, y + b] as [number, number]).find(([a, b]) => r.floor.map.tiles[b]?.[a] && r.floor.map.tiles[b]![a]!.type !== "wall")!;
    r.floor.pos[0] = nb; r.floor.pos[1] = nb; r.floor.map.tiles[y]![x]!.eid = "c01"; r.used = ["c01"];
    const save = serialize(r), t = parseSave(save);          // 試すのは写し。セーブは、入る前のまま出す
    if (!t.ok) throw new Error(t.reason);
    applyAction(t.run, 0, { t: "move", x, y }); applyAction(t.run, 1, { t: "move", x, y });
    if (t.run.used.includes("t01")) { console.log(JSON.stringify({ at: [x, y], save })); break; }
}
