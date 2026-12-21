// 照合データを作り直す：npm run fixtures
// ルールや数値を変えたら、これを実行して fixtures/core_expected.json をコミットする（CLAUDE.md ルール3）。
import floors from "../data/floors.json";
import { runSoloFight, starterDeck } from "../src/core";

const deck = starterDeck();
const soloFights = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => ({ seed, ...runSoloFight(seed, deck, floors.floors[0]!.solo) }));
console.log(JSON.stringify({ note: "src/core の結果。他の言語へ移したら、同じ種・同じデッキでこの結果になるか確かめる", soloFights }, null, 1));
