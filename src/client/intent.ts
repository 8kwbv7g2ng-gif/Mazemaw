// 敵が次に何をするかを、頭の上の印と数字で出す（2026-12-24 ユーザーが選んだ形）。くわしい説明は、敵をさわった（PCはマウスを乗せた）ときだけ出す。
// ここは文字列を作るだけで、画面（document）にさわらない。ダメージの計算もしない（core から受け取る）
import type { ActDo } from "../core/enemies";
import { fxName, fxText, type SkillFx, type SkillKind } from "../core/skills";
import type { TraitView } from "../core/traits";
import { INTENT, SKIN } from "./skin";

/** 敵の行動1つ。dmg＝1回のダメージ（守りを引く前）、n＝当てる回数、g＝行動のあとに付く守り、big＝大技か、fx＝守りきれないと付く効果、does＝強みに合わせてすること、rest＝何もしない番、hits＝この画面の人に当たるか、who＝だれをねらうか（自分しかいない戦いでは空。名前は、画面に出せる形にしてから渡す） */
export interface ActView { name: string; dmg: number; n: number; g: number; big: boolean; fx?: SkillFx; does?: ActDo; rest: boolean; hits: boolean; who: string }
/** 出したい中身。acts＝次の番にすること（ふつうは1つ）、stun＝しびれて動けない、hidden＝けむりで見えない、block＝この画面の人の守り、take＝全部の攻撃から、守りなどを引いたあとに受けるダメージ、trait＝その敵の強み、hint＝倒し方のヒント（空なら出さない） */
export interface IntentView { acts: ActView[]; stun: boolean; hidden: boolean; block: number; take: number; trait: TraitView | null; hint: string }
/** 攻撃でない行動の印。shine・light は同じ「火」、eat・suck は同じ「かじったカード」、roll・throw は同じ「骨玉」。crush（かみ砕く）は、ただの攻撃に見える */
type DoMark = "open" | "flame" | "smoke" | "bitten" | "puff" | "junk" | "tongue" | "broom" | "lock" | "breath" | "wool" | "thread" | "ball" | "bow" | "tomb" | "kid" | "wing" | "cage" | "steps";
/** 印の種類。a1〜a4＝攻撃（強いほど大きな武器）、rest＝休み、guard＝守り、hidden＝見えない、trait＝強み、lure＝さそい灯（出せないカードに重ねる。cardview.ts）、あとは大技の効果と、強みに合わせてすること */
export type Mark = "a1" | "a2" | "a3" | "a4" | "rest" | "guard" | "hidden" | "trait" | "lure" | DoMark | SkillKind;

/** 強みに合わせてすること：印と、何が起きるか（敵をさわったときの説明）。数は、強みの説明のほうに出るので、ここには書かない */
const DOES: Record<ActDo, { m?: DoMark; text: string }> = {
    open: { m: "open", text: "口を開けて、待っている" },
    shine: { m: "flame", text: "ほかの敵を照らして、攻撃を強くしている" },
    light: { m: "flame", text: "敵に火をともす。ともされた敵は、次の番に2回行動する" },
    smoke: { m: "smoke", text: "次の番、敵みんなの行動が見えなくなる" },
    eat: { m: "bitten", text: "番の終わりに、手札に残ったカードを1枚食べる" },
    suck: { m: "bitten", text: "番の終わりに、手札に残ったカードを1枚飲みこむ" },
    crush: { text: "飲みこんだカードの分だけ、強くなる。カードはもどる" },
    swell: { m: "puff", text: "ふくらんでいるだけで、攻撃してこない" },
    giggle: { m: "junk", text: "じゃまな札「くすくす」を、山札に1枚まぜる" },
    grab: { m: "tongue", text: "つかまれると、番の始まりのエネルギーが1減る" },
    sweep: { m: "broom", text: "敵みんなの毒・出血・弱体を消し、あなたの守りを半分にしてから攻撃する" },
    padlock: { m: "lock", text: "次の番、数字のいちばん大きいカードに、鍵をかける" },
    // 2階の敵
    inhale: { m: "breath", text: "息を吸っている。この番に受けたダメージの分だけ、次の攻撃が強くなる" },
    plant: { m: "wool", text: "取れたわたが、いくつかもどる" },
    thread: { m: "thread", text: "次の番、手札の2枚が、糸でつながる" },
    roll: { m: "ball", text: "骨玉が、大きくなる" },
    throw: { m: "ball", text: "骨玉の体力の分だけ、ダメージになる" },
    bow: { m: "bow", text: "礼をして、次の番の突きにそなえている" },
    engrave: { m: "tomb", text: "あなたがこの番、最後に出したカードの名前を刻む" },
    spawn: { m: "kid", text: "ふたが開いて、小骨が1体出てくる" },
    flee: { m: "wing", text: "飛んで逃げる。ぬすまれたコインは、もどらない" },
    cage: { m: "cage", text: "1人を、骨のおりに閉じこめる" },
    march: { m: "steps", text: "墓へ、1歩近づく" },
    grave: { text: "行列が、墓に着いた" },
};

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

/** 札（じゃまな札と、かじられた札）。bite＝右上をかじられているか */
const CARD = (bite: boolean): string => bite ? "M11 5 H27 a6 6 0 0 0 5 9 a6 6 0 0 0 6 7 V43 H11Z" : "M11 5 H37 V43 H11Z";
/** 5つの角の星 */
const STAR = "M24 3 L30 17 L45 18.5 L33.7 28.5 L37 43.5 L24 35.7 L11 43.5 L14.3 28.5 L3 18.5 L18 17Z";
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
    guard: edged('<path d="M24 3 L43 9 V24 C43 35 34 42 24 46 C14 42 5 35 5 24 V9Z" fill="' + SKIN.def + '"/>') + '<path d="M24 3 L43 9 V24 C43 35 34 42 24 46Z" fill="' + SKIN.dark + '" opacity=".22"/>',
    lull: lined("M18 35 V10 L37 6 V30", M.note, 4) + edged('<ellipse cx="13" cy="36" rx="7" ry="5.5" fill="' + M.note + '"/><ellipse cx="32" cy="31" rx="7" ry="5.5" fill="' + M.note + '"/>'),
    hidden: lined("M15 16 a9 9 0 1 1 13 9 c-3 2 -4 3.5 -4 7 M24 41 v.5", SKIN.text, 5.5),
    trait: edged('<path d="' + STAR + '" fill="' + SKIN.gold + '"/>'),
    lure: lined("M24 2 V8 M16 13 C16 6 32 6 32 13", M.blade, 3.4) + edged('<path d="M13 14 H35 L38 39 H10Z" fill="' + SKIN.wood + '"/>') + lined("M13 14 L10 40 M35 14 L38 40 M8 41 H40 M12 14 H36", M.blade, 3.6) + '<path d="M24 19 C31 26 31 36 24 36 C17 36 17 26 24 19Z" fill="' + SKIN.fire + '"/><path d="M24 26 C27 30 27 34 24 34 C21 34 21 30 24 26Z" fill="' + M.flame + '"/>',
    open: edged('<path d="M5 20 C5 8 14 4 24 4 C34 4 43 8 43 20Z M5 30 C5 40 14 44 24 44 C34 44 43 40 43 30Z" fill="' + SKIN.boss + '"/>') + '<path d="M7 20 L12 27 L17 20Z M19 20 L24 27 L29 20Z M31 20 L36 27 L41 20Z M12 30 L17 23 L21 30Z M27 30 L31 23 L36 30Z" fill="' + SKIN.text + '" stroke="' + SKIN.dark + '" stroke-width="1.5"/>',
    flame: edged('<path d="M25 2 C28 13 40 19 40 31 A16 14 0 0 1 8 31 C8 24 14 21 15 13 C19 16 20 19 20 22 C25 17 26 10 25 2Z" fill="' + SKIN.gold + '"/>') + '<path d="M24 40 V27 M18 32 L24 26 L30 32" stroke="' + SKIN.dark + '" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    smoke: edged('<path d="M13 40 a9.5 9.5 0 0 1 -1 -19 a11 11 0 0 1 19 -9 a10 10 0 0 1 8 11 a8.5 8.5 0 0 1 -3 17Z" fill="' + SKIN.stone + '"/>') + '<path d="M17 31 a6 6 0 1 1 9 -5 M31 22 a5 5 0 0 1 4 7" stroke="' + SKIN.stoneDark + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
    bitten: edged('<path d="' + CARD(true) + '" fill="' + SKIN.text + '"/>') + '<path d="M17 29 H32 M17 36 H27" stroke="' + SKIN.stoneDark + '" stroke-width="3.5" stroke-linecap="round"/>',
    puff: edged('<path d="' + BURST + '" fill="' + SKIN.ail.poison + '" transform="translate(3 3) scale(.88)"/>') + '<circle cx="24" cy="25" r="9" fill="' + SKIN.text + '" opacity=".85"/>',
    junk: edged('<path d="' + CARD(false) + '" fill="' + SKIN.boss + '"/>') + '<path d="M16 21 q2.5 -4 5 0 M27 21 q2.5 -4 5 0 M16 28 q8 10 16 0Z" stroke="' + SKIN.text + '" stroke-width="2.6" fill="' + SKIN.text + '" stroke-linecap="round" stroke-linejoin="round"/>',
    tongue: lined("M42 8 C22 6 7 16 8 29 C9 41 25 44 29 35 C32 27 22 23 19 30", SKIN.atk, 8),
    broom: edged('<path d="M20 22 L30 28 L25 45 L5 34Z" fill="' + SKIN.woodLight + '"/><path d="M26 24 L42 4" stroke="' + SKIN.wood + '" stroke-width="5" fill="none" stroke-linecap="round"/>') + '<path d="M18 27 L12 36 M24 30 L19 40" stroke="' + SKIN.stoneDark + '" stroke-width="2.4" stroke-linecap="round"/>',
    lock: lined("M15 23 V15 a9 9 0 0 1 18 0 V23", SKIN.steel, 5) + edged('<path d="M8 22 H40 V44 H8Z" fill="' + SKIN.gold + '"/>') + '<circle cx="24" cy="31" r="3.6" fill="' + SKIN.dark + '"/><path d="M24 32 V38" stroke="' + SKIN.dark + '" stroke-width="3.4" stroke-linecap="round"/>',
    breath: lined("M4 17 H29 a7 7 0 1 0 -7 -7 M4 27 H37 a7 7 0 1 1 -7 7 M4 37 H19", M.blade, 4),
    wool: edged('<path d="M13 41 a10 10 0 0 1 -3 -19 a10 10 0 0 1 15 -11 a11 11 0 0 1 15 11 a10 10 0 0 1 -4 19Z" fill="' + SKIN.text + '"/>') + '<path d="M17 32 a5.5 5.5 0 1 1 8 -5 M30 32 a5 5 0 1 0 -1 -8" stroke="' + SKIN.sub + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
    thread: edged('<path d="M4 6 H20 V32 H4Z M28 16 H44 V42 H28Z" fill="' + SKIN.text + '"/>') + lined("M12 19 C22 40 26 8 36 29", SKIN.thread, 3),
    ball: edged('<circle cx="27" cy="24" r="17" fill="' + SKIN.text + '"/>') + '<circle cx="21" cy="21" r="3.6" fill="' + SKIN.dark + '"/><circle cx="33" cy="19" r="3.6" fill="' + SKIN.dark + '"/><path d="M22 31 L27 28 L31 33 L36 29" stroke="' + SKIN.dark + '" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + lined("M2 32 H6 M3 41 H13", SKIN.text, 3),
    bow: lined("M35 44 V26 L19 17 M29 23 L18 33", SKIN.text, 6) + edged('<circle cx="10" cy="13" r="7" fill="' + SKIN.text + '"/>'),
    tomb: edged('<path d="M9 44 V20 a15 15 0 0 1 30 0 V44Z" fill="' + SKIN.stone + '"/>') + '<path d="M17 21 H31 M17 29 H31 M17 37 H25" stroke="' + SKIN.stoneDark + '" stroke-width="3.6" stroke-linecap="round"/>',
    kid: edged('<path d="M24 5 C36 5 43 13 43 22 C43 29 39 32 35 33 V43 H13 V33 C9 32 5 29 5 22 C5 13 12 5 24 5Z" fill="' + SKIN.text + '"/>') + '<circle cx="16" cy="22" r="5" fill="' + SKIN.dark + '"/><circle cx="32" cy="22" r="5" fill="' + SKIN.dark + '"/><path d="M20 36 V43 M28 36 V43" stroke="' + SKIN.dark + '" stroke-width="2.6"/>',
    wing: edged('<path d="M5 42 C6 20 20 8 44 5 C43 13 39 18 33 20 H41 C38 27 32 31 26 31 H33 C26 40 15 43 5 42Z" fill="' + M.bladeDark + '"/>') + '<path d="M11 37 C16 26 24 18 36 12" stroke="' + M.blade + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
    cage: lined("M8 43 V23 A16 15 0 0 1 40 23 V43 Z M16 43 V11 M24 43 V8 M32 43 V11 M8 29 H40 M24 8 V3", SKIN.text, 3.4),
    steps: edged('<ellipse cx="15" cy="27" rx="6.5" ry="9" fill="' + SKIN.text + '"/><circle cx="15" cy="42" r="4.4" fill="' + SKIN.text + '"/><ellipse cx="34" cy="13" rx="6.5" ry="9" fill="' + SKIN.text + '"/><circle cx="34" cy="28" r="4.4" fill="' + SKIN.text + '"/>'),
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

/** 続けて2回する、同じ行動は、1つにまとめる（回数と、守りの合計にする）。別々に並べると、敵1体の幅（96）からはみ出して、となりの敵の印と重なる */
function packed(acts: readonly ActView[]): ActView[]
{
    const out: ActView[] = [], same = (a: ActView, c: ActView): boolean => a.dmg === c.dmg && a.who === c.who && a.does === c.does && a.fx?.k === c.fx?.k && a.fx?.n === c.fx?.n && (a.g > 0) === (c.g > 0) && (a.dmg > 0 || a.g > 0);
    for (const a of acts)
    {
        const was = out.at(-1);
        if (was && same(was, a)) out[out.length - 1] = { ...was, n: was.n + a.n, g: was.g + a.g };
        else out.push(a);
    }
    return out;
}
/** 1つの行動の、印と数字の並び。s＝大きさ */
function actHtml(a: ActView, s: { icon: number; num: number; fx: number }): string
{
    const does = a.does ? DOES[a.does].m : undefined, hit = a.dmg > 0, shield = Math.max(hit || does ? s.fx : s.icon, INTENT.guardMin / INTENT.guard);      // 盾は、中の数字が読める大きさより小さくしない
    const inner = (hit ? markSvg(attackMark(a.dmg * a.n), s.icon) + '<b style="font-size:' + s.num + 'px">' + a.dmg + (a.n > 1 ? "<i>×" + a.n + "</i>" : "") + "</b>" : "") +
        (does ? markSvg(does, hit ? s.fx : s.icon) : "") + (a.g > 0 ? '<span class="gd" style="--gd:' + (shield * INTENT.guard).toFixed(1) + 'px">' + markSvg("guard", shield) + "<b>" + a.g + "</b></span>" : "") + (a.fx ? markSvg(a.fx.k, s.fx) : "");
    return (inner || markSvg("rest", s.icon)) + (hit && a.who ? "<small>" + a.who + "</small>" : "");
}
/** 頭の上の印。x＝まん中、top＝頭のてっぺんの高さ（舞台の座標）。many＝敵が複数のとき（小さく出す） */
export function intentHtml(v: IntentView, x: number, top: number, many: boolean): string
{
    const acts = packed(v.acts), one = many ? INTENT.many : INTENT.one, k = acts.length > 1 ? one.two : 1, s = { icon: one.icon * k, num: one.num, fx: one.fx * k }, y = Math.max(INTENT.top, top - s.icon - INTENT.gap);
    const inner = v.stun ? markSvg("rest", s.icon) : v.hidden ? markSvg("hidden", s.icon) : acts.map(a => actHtml(a, s)).join("");
    return '<div class="intent" style="left:' + x.toFixed(1) + "px;top:" + y.toFixed(1) + 'px"><div>' + inner + "</div></div>";
}

/** 効果が付くかどうかを、いまの守りに合わせて言う。守りくずしは、もう「守り N で M に減る」の計算に入っているので、言わない */
function untilGuarded(v: IntentView, a: ActView): string
{
    if (!a.hits || !a.fx || a.fx.k === "pierce") return "";
    return "。<br>" + (v.take > 0 ? "守りきれば、" : "守りきれるので、") + (a.fx.k === "drain" ? "回復しない" : "付かない");
}
/** 敵をさわったときの説明。[印, 見出し, 文] の並び。強みは、いつも最後 */
export function tipsOf(v: IntentView): [Mark, string, string][]
{
    const num = (n: number | string): string => "<i>" + n + "</i>", out: [Mark, string, string][] = [];
    if (v.stun) out.push(["rest", "しびれ", "しびれて、動けない"]);
    else if (v.hidden) out.push(["hidden", "見えない", "けむりで、次の行動が見えない"]);
    else
    {
        const hits = v.acts.filter(a => a.dmg > 0), all = hits.reduce((n, a) => n + a.dmg * a.n, 0), mine = hits.some(a => a.hits);
        // 守りが無くても、パッシブや受け流しで減ることがある。攻撃が2つの番は、最後の攻撃に、合わせた数を書く
        const guard = !mine || v.take >= all ? "" : (hits.length > 1 ? "合わせて、" : "") + (v.block > 0 ? "守り " + v.block + " で" : "") + (v.take > 0 ? (v.block > 0 ? " " : "") + num(v.take) + " に減る" : (v.block > 0 ? "、" : "") + "全部防げる");
        for (const a of v.acts)
        {
            const idle = a.dmg <= 0 && a.g <= 0 && !a.does && !a.fx;      // 何もしない番。強みの無い敵（3階）の休みは、rest の印を持たないので、中身で見る（変更前は、文の無い枠が出た）
            const lines = [a.dmg > 0 ? (a.who ? a.who + "に " : "") + num(a.dmg) + " ダメージ" + (a.n > 1 ? "を " + num(a.n) + " 回" : "") : a.rest || idle ? "攻撃してこない" : "", a.does ? DOES[a.does].text : "", a.g > 0 ? "守り " + a.g + " を得る" : "", a.dmg > 0 && a === hits.at(-1) ? guard : ""].filter(x => x);
            const title = a.big ? "大技：" + a.name : a.name || (a.dmg > 0 ? "攻撃" : "休み"), does = a.fx ? fxText(a.fx) + untilGuarded(v, a) : "";
            if (a.fx && !lines.length) { out.push([a.fx.k, title, fxName(a.fx.k) + "：" + does]); continue; }      // 効果だけの行動（運び屋の道具・旗をふる）は、1つの枠にまとめる（変更前は、休みの印と、文の無い枠が出た）
            out.push([a.dmg > 0 ? attackMark(a.dmg * a.n) : a.does && DOES[a.does].m ? DOES[a.does].m as Mark : a.g > 0 ? "guard" : "rest", title, lines.join("。<br>")]);
            if (a.fx) out.push([a.fx.k, fxName(a.fx.k), does]);
        }
    }
    if (v.trait) out.push(["trait", "強み：" + v.trait.name, v.trait.text + (v.hint ? "<em>ヒント：" + v.hint + "</em>" : "")]);
    return out;
}
export const tipsHtml = (v: IntentView, open: boolean): string =>
    '<div class="tips' + (open ? " open" : "") + '">' + tipsOf(v).map(([m, t, d]) => '<div class="tip"><b>' + markSvg(m, 22) + t + "</b>" + d + "</div>").join("") + "</div>";
/** 読み上げ用の1行（印は絵なので、目で見ないと分からない） */
export const intentLabel = (v: IntentView): string => tipsOf(v).map(([, t, d]) => t + "、" + d.replace(/<[^>]*>/g, "").replace(/。$/, "")).join("。");
