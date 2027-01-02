// 敵の強みのうち、札と印だけでは伝わらないものを、戦いの画面に描く：運び屋が出した2つの道具（押して選ぶ石板）と、骨のおり。
// 文字列を作るだけで、画面（document）にはさわらない。モックは無いので、置き場所と大きさは仮（2026-12-27。数値は skin.ts の FIELD.tools・FIELD.cage）
import { type Battle, foeHp, type FoeAct, foeCount, toolsOf } from "../core";
import { fxName } from "../core/skills";
import { attackMark, type Mark, markSvg } from "./intent";
import { FIELD, SKIN } from "./skin";
import { esc } from "./text";

/** 道具を使われると、何が起きるか（短い言葉と、印） */
function toolOf(a: FoeAct): [Mark, string]
{
    if (a.dmg > 0) return [attackMark(a.dmg * a.n), a.dmg * a.n + "ダメージ"];
    if (a.fx) return [a.fx.k, a.fx.k === "snare" ? "次の手札－" + (a.fx.n ?? 0) : fxName(a.fx.k) + " " + (a.fx.n ?? "")];
    return ["guard", "敵の守り＋" + a.g];
}
/** 運び屋が出した2つの道具。押すと、使われるほうが替わる（番を終えるまで、選びなおせる）。target＝狙っている敵（運び屋が2体いるとき、その分を出す）、can＝いま選べるか */
export function toolsHtml(b: Battle, target: number, can: boolean): string
{
    const all = Array.from({ length: foeCount(b) }, (_, i) => i).filter(i => toolsOf(b, i).length > 1), i = all.includes(target) ? target : all[0];
    if (i === undefined) return "";
    const T = FIELD.tools, now = foeHp(b, i).t?.pick === 1 ? 1 : 0;
    return '<div class="abs hd toolhd" style="left:' + T.left + "px;width:" + T.w + "px;top:" + (T.top - T.head) + 'px">どっちを使わせる？</div>' + toolsOf(b, i).map((a, k) =>
    {
        const [m, what] = toolOf(a), on = k === now;      // 選んでいるほうは、色だけでなく、敵の側（右）へ寄せて示す
        return '<button class="btn tool' + (on ? " go" : "") + '" data-act="' + (can ? "tool" : "noop") + '" data-i="' + i + '" data-k="' + k + '" aria-pressed="' + on + '" style="left:' + (T.left + (on ? T.shift : 0)) + "px;top:" + (T.top + k * (T.h + T.gap)) + "px;width:" + T.w + "px;height:" + T.h + 'px"><span class="in">' + markSvg(m, T.mark) + "<span>" + esc(a.name) + "<small>" + esc(what) + "</small></span></span></button>";
    }).join("");
}

/** 骨1本。暗いふち・骨の色・明るい筋を重ねる。n＝太さ、edge＝ふちの太さ（両側の合計） */
function rod(d: string, n: number, edge = 4): string
{
    const [light, bone, dark] = SKIN.foeFx.bone;
    return [[dark, n + edge], [bone, n], [light, n * 0.28]].map(([color, width]) => '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"/>').join("");
}
/** 人の後ろに描く棒（左から0）。まん中は顔にかかるので、これだけ後ろ。ほかの棒と、上下の骨は手前（2026-12-27 ユーザー決定。変更前は、全部が人の後ろで、おりの前に立っているように見えた）。棒の太さ・曲がり・後ろの棒の暗さ（style.css）は仮 */
const BEHIND = 2;
/** 骨のおり（迷宮の大あばら）。あばら骨の棒が、中の人を囲む。人の絵をはさむように、後ろの分（back）を先に、手前の分（front）をあとに置く */
export function cageHtml(mid: number, side: "back" | "front"): string
{
    const { w, h, top } = FIELD.cage, c = w / 2;
    const rib = (x: number): string => { const far = c + (x - c) * 1.16; return "M" + (c + (x - c) * 0.3).toFixed(1) + " 14 C" + far.toFixed(1) + " 24 " + far.toFixed(1) + " " + (h * 0.5).toFixed(1) + " " + x.toFixed(1) + " " + (h - 8); };
    const front = side === "front", ribs = [0.04, 0.27, 0.5, 0.73, 0.96].filter((_, i) => (i !== BEHIND) === front).map(k => rod(rib(8 + (w - 16) * k), 6.5)).join("");
    return '<svg class="abs cage ' + side + '" style="left:' + (mid - c) + "px;top:" + top + 'px" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' + ribs +
        (front ? rod("M6 " + (h - 12) + " Q" + c + " " + (h + 2) + " " + (w - 6) + " " + (h - 12), 7) + rod("M" + (c - 26) + " 16 Q" + c + " 4 " + (c + 26) + " 16", 9) : "") + "</svg>";
}
/** 仲間の行の、おりの印：顔の上に重ねる骨の棒。だれを出せばよいかが、左の列だけで分かるように */
export const shutFace = (size: number): string =>
    '<svg class="shut" width="' + size + '" height="' + size + '" viewBox="0 0 36 36" aria-hidden="true">' + rod("M8 6 V30 M18 3 V33 M28 6 V30", 3, 2.6) + rod("M4 9 Q18 1 32 9 M4 28 Q18 36 32 28", 3, 2.6) + "</svg>";
