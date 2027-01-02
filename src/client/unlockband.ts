// キャラを解放した知らせ。まん中の上に、少しの間だけ出す（仮の見た目。turnband.ts と同じ作り）。
import { esc } from "./text";

/** 知らせを出す。画面を作り直しても消えないように残し（data-keep）、押す操作のじゃまはしない（style.css） */
export function showUnlockBand(stage: HTMLElement, names: readonly string[]): void
{
    stage.querySelector(".unlockband")?.remove();
    const e = document.createElement("div");
    e.className = "unlockband"; e.dataset.keep = "1"; e.setAttribute("role", "status");
    e.innerHTML = "<small>新しい仲間が使えるようになりました</small><b>" + names.map(esc).join("・") + "</b>";
    e.addEventListener("animationend", () => e.remove());
    stage.append(e);
}
