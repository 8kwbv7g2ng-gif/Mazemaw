// e2e-events.mjs 用：それぞれのイベントを開いたところのセーブを作って、JSON で出す（出番のあるキャラぶん。合うパッシブも持たせる）
import { EVENTS, newRun, serialize, sceneOf } from "../src/core/index";
import { TIES } from "../src/core/events";
const out = [];
for (const e of [...EVENTS, ...TIES])
{
    // ふつうのイベントは、「だけ」の選択肢が無いキャラ（zakuro）でも開く
    const owners = [...new Set(e.choices.map(c => c.who).filter(w => w !== undefined)), "zakuro"];
    for (const who of e.chars ?? owners)
    {
        const run = newRun(3, 1), m = run.members[0]!, at = run.floor.pos[0] as [number, number];
        const mine = e.choices.filter(c => !c.who || c.who === who), pas = mine.flatMap(c => (c.boost ? [c.boost.p] : []));
        Object.assign(m, { char: who, coin: 100, passives: [...new Set(pas)] });      // どの選択肢も試せるように、コインを持たせる
        run.picks = {};                                                                // 1階のパッシブは選び終わったことにする
        run.ev[0] = { type: "mystery", choices: [], back: at, at, eid: e.id }; run.floor.step[0] = "event";
        if (sceneOf(run, 0) !== "event") throw new Error(e.id + " が開かない");
        out.push({ id: e.id, who, choices: mine.length, boosts: mine.filter(c => c.boost?.steps).length, save: serialize(run) });
    }
}
console.log(JSON.stringify(out));
