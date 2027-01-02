// 戦闘の区切り（仮の見た目）：「敵のターン」「ラウンド 2　自分のターン」の帯。スレスパ2のように、だれの番かを画面のまん中に短く出す（2026-12-25 ユーザーの希望）。
// いつ・どれを出すかは battlediff.ts が決め、敵のターンの進め方は app.ts の showFoeTurn。ここは、帯を出すだけ。
import type { Side } from "./battlediff";

/** 見せる長さ（ミリ秒）。strike＝帯が出てから敵が動きだすまで、sore＝出血や毒で敵の体力が減るまで、soreMore＝それを見せる分だけ、敵が動くのを待つ、after＝攻撃が当たってから次のラウンドまで（数字を読める長さ）、lie＝自分が倒れきってから次の画面まで、rise＝倒れたが立ち上がるとき、倒れきってから次のラウンドまで（立ち上がる所は、次の画面で続きを見せる）、guard＝この間は、押してもとばさない（「ターン終了」の2度押しで、とばしてしまわないように） */
export const FOE_TURN = { strike: 650, sore: 350, soreMore: 350, after: 750, lie: 500, rise: 300, guard: 300 } as const;
/** 「ボス発見！」の幕（style.css の .bossflash。1.6秒）が薄くなるまで、最初の帯を待たせる秒数 */
export const AFTER_BOSS = 1.2;

const TITLE: Record<Side, string> = { me: "自分のターン", mates: "仲間のターン", foe: "敵のターン" };
/** 帯を出す。画面を作り直しても消えないように残し（data-keep）、押す操作のじゃまはしない（style.css）。wait＝出すまでの秒数 */
export function showBand(stage: HTMLElement, side: Side, round: number, wait = 0): void
{
    hideBand(stage);
    const e = document.createElement("div");
    e.className = "turnband " + side; e.dataset.keep = "1"; e.setAttribute("role", "status"); e.style.animationDelay = wait + "s";
    e.innerHTML = (side === "foe" ? "" : "<small>ラウンド " + round + "</small>") + "<b>" + TITLE[side] + "</b>";
    e.addEventListener("animationend", () => e.remove());
    stage.append(e);
}
export function hideBand(stage: HTMLElement): void { stage.querySelector(".turnband")?.remove(); }
