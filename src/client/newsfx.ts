// 敵の強みが起こしたことを知らせる、短い言葉（「ひらり」「分かれた」など）を、その敵の上に浮かべる。強みのせいで体力が減ったときは、自分の上にも、数を浮かべる。
// 何を出すかは newsplan.ts。ここは、画面に置くだけ。見た目は仮（2026-12-26）
import type { Battle } from "../core";
import { boomFloats, fledFloats, floatsOf, type Float, isFresh, ME_SIDE, type Told } from "./newsplan";
import { FIELD, HUD, NEWS } from "./skin";
import type { Mark } from "./spells";

const told: Told = { where: "", stamp: "" };

/**
 * 画面を作り直したあとに、毎回呼ぶ。b＝いま画面に出している戦い（戦闘の画面でなければ null）、who＝その戦いを見ている人、place＝どこの戦いか。
 * wait＝出すまでの秒数（自分の攻撃が当たる瞬間や、「自分のターン」の帯のあと）、at＝敵の足もとの場所
 */
export function mountNews(stage: HTMLElement, b: Battle | null, who: number, place: string, wait: number, at: (i: number) => Mark | null, whoOf: (p: number) => string): void
{
    if (!b) { if (told.where) stage.querySelectorAll(".news").forEach(e => e.remove()); told.where = told.stamp = ""; return; }
    if (isFresh(told, b, place)) for (const f of floatsOf(b, who, whoOf)) drop(stage, f, wait, at);
}

/** 最後の敵（i 番）が、倒れるときにはじけた。n＝自分の減った体力、foot＝その敵の足もとの場所 */
export function tellBoom(stage: HTMLElement, i: number, n: number, wait: number, foot: Mark | null): void
{
    for (const f of boomFloats(i, n)) drop(stage, f, wait + NEWS.boom, () => foot);
}

/** 飛んで逃げた敵（slots 番）の上に、「逃げた」を出す */
export function tellFled(stage: HTMLElement, slots: readonly number[], at: (i: number) => Mark | null): void
{
    for (const f of fledFloats(slots)) drop(stage, f, 0, at);
}

function drop(stage: HTMLElement, f: Float, wait: number, at: (i: number) => Mark | null): void
{
    const me = f.i === ME_SIDE, foot = me ? null : at(f.i);
    if (!me && !foot) return;
    const small = !!foot && foot.foot <= FIELD.many.foot, e = document.createElement("div");      // 敵が並んでいるときは、となりの敵の言葉と重ならないように、小さくする
    e.className = "news" + (f.good ? " good" : "") + (small ? " s" : ""); e.dataset.keep = "1"; e.setAttribute("role", "status"); e.textContent = f.text;
    e.style.left = Math.min(NEWS.right, foot ? foot.x : HUD.heroMid) + "px"; e.style.top = (foot ? foot.foot - NEWS.up : NEWS.meTop) + f.row * (small ? NEWS.stepSmall : NEWS.step) + "px";
    e.style.animationDelay = (wait + NEWS.after + NEWS.apart * f.order).toFixed(2) + "s";
    e.addEventListener("animationend", () => e.remove());
    stage.append(e);
}
