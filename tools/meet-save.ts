// 画面の点検用：セーブ（標準入力）を読んで、次に歩いた所で、決めた敵1体との戦いになるように直して出す。
// 1階の敵は1体ずつ強みがあり、くじで変わるので、相手を決めておかないと、点検の結果が毎回変わる（使い方は e2e-settings.mjs）
import { type Run, applyAction, battleOf, moves, parseSave, serialize } from "../src/core/index";

/** 隣のマスを全部「戦闘」にして、次の戦いの相手が id の敵1体になる乱数を探す */
export function meetNext(r: Run, id: string): Run
{
    const near = moves(r.floor, 0); for (const [x, y] of near) (r.floor.map.tiles[y]![x]!).type = "fight";
    for (let s = 1; s < 20000; s++)
    {
        r.rngState = s;
        const q = JSON.parse(serialize(r)) as Run; applyAction(q, 0, { t: "move", x: near[0]![0], y: near[0]![1] });
        const b = battleOf(q, 0); if (b?.enemy.id === id && !b.mobs) return r;
    }
    throw new Error("その敵に会う乱数が見つからない：" + id);
}

if (process.argv[2])
{
    let text = ""; process.stdin.setEncoding("utf8"); for await (const x of process.stdin) text += x;
    const res = parseSave(text); if (!res.ok) throw new Error(res.reason);
    process.stdout.write(serialize(meetNext(res.run, process.argv[2])));
}
