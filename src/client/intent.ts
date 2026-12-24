// 敵が次に何をするかを、頭の上の印と数字で出す（2026-12-24 ユーザーが選んだ形）。くわしい説明は、敵をさわった（PCはマウスを乗せた）ときだけ出す。
// ここは文字列を作るだけで、画面（document）にさわらない。ダメージの計算もしない（core から受け取る）
import { fxName, fxText, type Skill, type SkillKind } from "../core/skills";
import { INTENT, SKIN } from "./skin";

/** 出したい中身。dmg＝守りを引く前のダメージ、stun＝しびれて動けない、hits＝この画面の人に当たるか、who＝だれをねらうか（自分しかいない戦いでは空。名前は、画面に出せる形にしてから渡す） */
export interface IntentView { dmg: number; stun: boolean; hits: boolean; who: string; skill: Skill | null; block: number; take: number }
/** 印の種類。a1〜a4＝攻撃（強いほど大きな武器）、rest＝休み、あとは大技の効果 */
export type Mark = "a1" | "a2" | "a3" | "a4" | "rest" | SkillKind;

const M = SKIN.mark;
/** 暗いふちどりを先に描いて、明るい背景の前でも形が分かるようにする */
const edged = (d: string): string => '<g stroke="' + SKIN.dark + '" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">' + d + "</g>" + d;
const spin = (deg: number, d: string): string => '<g transform="rotate(' + deg + ' 24 24)">' + d + "</g>";
/** 上を向いた剣。w＝刃の半分の幅、l＝刃の長さ */
const blade = (w: number, l: number): string =>
    '<path d="M24 ' + (46 - l) + " L" + (24 + w) + " " + (54 - l) + " L" + (24 + w) + " 33 L" + (24 - w) + " 33 L" + (24 - w) + " " + (54 - l) + 'Z" fill="' + M.blade + '"/>' +
    '<path d="M24 ' + (46 - l) + " L" + (24 + w) + " " + (54 - l) + " L" + (24 + w) + ' 33 L24 33Z" fill="' + M.bladeDark + '"/>' +
    '<path d="M' + (20 - w) + " 34 H" + (28 + w) + '" stroke="' + SKIN.gold + '" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M24 36 V43" stroke="' + SKIN.woodLight + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
const BURST = "M24 0 L29 10 L40 4 L38 16 L48 20 L39 27 L45 38 L33 37 L29 48 L22 39 L10 45 L12 33 L0 29 L10 22 L3 11 L16 12Z";

/** 鎖の輪1つ（ななめの長丸）。x・y＝まん中 */
const CHAIN = (x: number, y: number): string => "M" + (x - 8.5) + " " + (y + 2.8) + " a8 8 0 0 1 0 -11.3 a8 8 0 0 1 11.3 0 l5.7 5.7 a8 8 0 0 1 0 11.3 a8 8 0 0 1 -11.3 0Z";

/** 印の絵（48×48）。どれも自分で描いた形で、ほかのゲームの絵は使っていない */
const MARKS: Record<Mark, string> = {
    a1: spin(40, edged(blade(3.5, 32))),
    a2: spin(40, edged(blade(4.5, 43))),
    a3: spin(40, edged(blade(4, 43))) + spin(-40, edged(blade(4, 43))),
    a4: lined(BURST, SKIN.gold, 2) + '<path d="' + BURST + '" fill="' + SKIN.ail.bleed + '"/>' + spin(40, edged(blade(6.5, 45))),
    rest: edged('<path d="M27 8 A17 17 0 1 0 41 30 A14 14 0 0 1 27 8Z" fill="' + M.moon + '"/>') + lined("M33 5 H42 L33 15 H42", SKIN.text, 3),
    bleed: edged('<path d="M24 4 C30 15 38 22 38 31 A14 14 0 0 1 10 31 C10 22 18 15 24 4Z" fill="' + SKIN.ail.bleed + '"/>') + '<path d="M17 30 A8 8 0 0 0 23 38" stroke="' + SKIN.hurt + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
    poison: edged('<path d="M20 6 V17 L9 36 A6 6 0 0 0 14 44 H34 A6 6 0 0 0 39 36 L28 17 V6Z" fill="' + M.flask + '"/>') + '<path d="M14 28 H34 L39 36 A6 6 0 0 1 34 44 H14 A6 6 0 0 1 9 36Z" fill="' + SKIN.ail.poison + '"/><path d="M17 6 H31" stroke="' + M.blade + '" stroke-width="4" stroke-linecap="round"/><circle cx="20" cy="36" r="3" fill="' + SKIN.text + '"/><circle cx="28" cy="33" r="2" fill="' + SKIN.text + '"/>',
    daze: lined("M24 25 a3 3 0 0 1 5 2 a7 7 0 0 1 -12 3 a11 11 0 0 1 12 -16 a14 14 0 0 1 9 20 a18 18 0 0 1 -30 -4", SKIN.gold, 4),
    pierce: edged('<path d="M24 4 L41 10 V24 C41 34 33 41 24 45 C15 41 7 34 7 24 V10Z" fill="' + SKIN.def + '"/>') + lined("M27 5 L20 18 L28 23 L19 33 L24 44", SKIN.text, 3.5),
    weak: edged('<path d="M17 5 H31 V24 H41 L24 44 L7 24 H17Z" fill="' + SKIN.ail.weak + '"/>'),
    snare: lined(CHAIN(18, 19), M.blade, 5) + lined(CHAIN(31, 32), M.bladeDark, 5),
    drain: edged('<path d="M24 43 C6 30 5 20 8 14 C12 6 21 7 24 15 C27 7 36 6 40 14 C43 20 42 30 24 43Z" fill="' + SKIN.ail.bleed + '"/>') + '<path d="M24 19 V33 M17 26 H31" stroke="' + SKIN.text + '" stroke-width="4.5" stroke-linecap="round"/>',
    burn: edged('<path d="M25 3 C28 13 39 18 39 31 A15 14 0 0 1 9 31 C9 24 14 21 15 14 C19 16 20 19 20 22 C25 17 26 10 25 3Z" fill="' + SKIN.fire + '"/>') + '<path d="M24 25 C26 30 31 31 31 36 A7 7 0 0 1 17 36 C17 32 22 30 24 25Z" fill="' + M.flame + '"/>',
};
/** 線だけの印。暗い太い線の上に、色の線を重ねる */
function lined(d: string, color: string, w: number): string
{
    const line = (c: string, n: number): string => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + n + '" stroke-linecap="round" stroke-linejoin="round"/>';
    return line(SKIN.dark, w + 5) + line(color, w);
}

export const markSvg = (m: Mark, size: number): string => '<svg width="' + size + '" height="' + size + '" viewBox="-3 -3 54 54" aria-hidden="true">' + MARKS[m] + "</svg>";
/** ダメージの大きさで、武器の絵を変える */
export const attackMark = (dmg: number): Mark => (["a1", "a2", "a3", "a4"] as const)[INTENT.tiers.filter(t => dmg >= t).length] ?? "a4";

/** 頭の上の印。x＝まん中、top＝頭のてっぺんの高さ（舞台の座標）。many＝敵が複数のとき（小さく出す） */
export function intentHtml(v: IntentView, x: number, top: number, many: boolean): string
{
    const s = many ? INTENT.many : INTENT.one, y = Math.max(INTENT.top, top - s.icon - INTENT.gap);
    const inner = v.dmg > 0 ? markSvg(attackMark(v.dmg), s.icon) + '<b style="font-size:' + s.num + 'px">' + v.dmg + "</b>" + (v.skill ? markSvg(v.skill.fx.k, s.fx) : "") + (v.who ? "<small>" + v.who + "</small>" : "") : markSvg("rest", s.icon);
    return '<div class="intent" style="left:' + x.toFixed(1) + "px;top:" + y.toFixed(1) + 'px"><div>' + inner + "</div></div>";
}

/** 効果が付くかどうかを、いまの守りに合わせて言う。守りくずしは、もう「守り N で M に減る」の計算に入っているので、言わない */
function untilGuarded(v: IntentView, k: SkillKind): string
{
    if (!v.hits || k === "pierce") return "";
    return "。<br>" + (v.take > 0 ? "守りきれば、" : "守りきれるので、") + (k === "drain" ? "回復しない" : "付かない");
}
/** 敵をさわったときの説明。[印, 見出し, 文] の並び */
export function tipsOf(v: IntentView): [Mark, string, string][]
{
    if (v.dmg <= 0) return [["rest", v.stun ? "しびれ" : "休み", v.stun ? "しびれて、動けない" : "攻撃してこない"]];
    const num = (n: number): string => "<i>" + n + "</i>";
    const guard = !v.hits || v.take >= v.dmg ? "" : (v.block > 0 ? "守り " + v.block + " で" : "") + (v.take > 0 ? (v.block > 0 ? " " : "") + num(v.take) + " に減る" : (v.block > 0 ? "、" : "") + "全部防げる");      // 守りが無くても、パッシブや受け流しで減ることがある
    const out: [Mark, string, string][] = [[attackMark(v.dmg), v.skill ? "大技：" + v.skill.name : "攻撃", (v.who ? v.who + "に " : "") + num(v.dmg) + " ダメージ" + (guard ? "。<br>" + guard : "")]];
    if (v.skill) out.push([v.skill.fx.k, fxName(v.skill.fx.k), fxText(v.skill.fx) + untilGuarded(v, v.skill.fx.k)]);
    return out;
}
export const tipsHtml = (v: IntentView, open: boolean): string =>
    '<div class="tips' + (open ? " open" : "") + '">' + tipsOf(v).map(([m, t, d]) => '<div class="tip"><b>' + markSvg(m, 22) + t + "</b>" + d + "</div>").join("") + "</div>";
/** 読み上げ用の1行（印は絵なので、目で見ないと分からない） */
export const intentLabel = (v: IntentView): string => tipsOf(v).map(([, t, d]) => t + "、" + d.replace(/<[^>]*>/g, "")).join("。");
