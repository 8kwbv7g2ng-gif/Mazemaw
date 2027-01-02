// e2e-upgrade.mjs 用：2人とも休憩にいて、ゲストには、そのあとにイベントでもらった強化が2枚と、錬金の釜の合成が続くセーブを作って、JSON で出す。ゲストのデッキには、効果だけのカード（手当て）も1枚ある
import { newRun, serialize, type PendingEvent } from "../src/core/index";
const r = newRun(3, 2, ["kiri", "noa"]); r.picks = {};      // 1階のパッシブは選び終わったことにする
const ev = (type: "rest" | "upgrade" | "merge"): PendingEvent => ({ type, choices: [], back: [...(r.floor.pos[0] as [number, number])] });
for (const p of [0, 1]) { r.ev[p] = ev("rest"); r.floor.step[p] = "event"; }
r.after[1] = [ev("upgrade"), ev("upgrade"), ev("merge")];
r.members[1]!.deck.push({ id: "k5", a: 0, g: 0, n: 0 });
console.log(JSON.stringify({ save: serialize(r) }));
