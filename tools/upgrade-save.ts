// e2e-upgrade.mjs 用：2人とも休憩にいて、ゲストには、そのあとにイベントでもらった強化が1枚と、錬金の釜の合成が続くセーブを作って、JSON で出す
import { newRun, serialize, type PendingEvent } from "../src/core/index";
const r = newRun(3, 2, ["kiri", "noa"]); r.picks = {};      // 1階のパッシブは選び終わったことにする
const ev = (type: "rest" | "upgrade" | "merge"): PendingEvent => ({ type, choices: [], back: [...(r.floor.pos[0] as [number, number])] });
for (const p of [0, 1]) { r.ev[p] = ev("rest"); r.floor.step[p] = "event"; }
r.after[1] = [ev("upgrade"), ev("merge")];
console.log(JSON.stringify({ save: serialize(r) }));
