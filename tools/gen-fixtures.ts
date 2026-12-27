// 照合データを作り直す：npm run fixtures
// ルールや数値を変えたら、これを実行して fixtures/core_expected.json をコミットする（CLAUDE.md ルール3）。
import floors from "../data/floors.json";
import { traitFight, traitFoes } from "./trait-fights";
import { runSoloFight, starterDeck } from "../src/core";

const deck = starterDeck();
const soloFights = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => ({ seed, ...runSoloFight(seed, deck, floors.floors[0]!.solo) }));
// 強みのある敵（1・2階の30体ずつとボス）。番ごとの体力 [自分, 敵1, 敵2 …] も書く（強みは働く順番が大事なので、どの番からずれたかが分かるように）
const traitFights = traitFoes().flatMap(e => [1, 2].map(seed => traitFight(e.id, seed)));
const text = JSON.stringify({ note: "src/core の結果。他の言語へ移したら、同じ種・同じデッキでこの結果になるか確かめる", soloFights }, null, 1);
console.log(text.slice(0, -2) + ',\n "traitFights": [\n  ' + traitFights.map(f => JSON.stringify(f)).join(",\n  ") + "\n ]\n}");      // 番ごとの数字は、1つの戦いを1行に（差分を見やすく）
