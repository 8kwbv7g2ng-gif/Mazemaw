// 画面（ブラウザ）側。ルールは src/core にあり、ここは表示と入力だけにする。
import floors from "../../data/floors.json";
import { genFloorMap, Rng, runSoloFight, starterDeck } from "../core";

const out = document.getElementById("out")!;
const map = genFloorMap(new Rng(1), 2);
const fights = [1, 2, 3, 4, 5].map(seed => runSoloFight(seed, starterDeck(), floors.floors[0]!.solo));
out.textContent =
    "core がブラウザで動いている\n" +
    "地図 " + map.w + "×" + map.h + "、ボスは (" + map.boss.join(",") + ") に隠れている\n" +
    "基準の遊び方で小鬼と戦った結果（種1〜5）：" + fights.map(f => (f.win ? "勝" : "負") + "(" + f.turns + "番)").join(" ");
