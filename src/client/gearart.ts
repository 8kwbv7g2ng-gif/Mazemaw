// 武器・防具の絵。絵は tools/make-gear-art.mjs で作る。描き方と大きさは、アイテム・レリックの絵（itemart.ts）にそろえてある。
// キャラが持っていたと考えられる50種（2026-12-24 に追加）は、レア10種だけ絵がある。絵が無い物には、布で包んだ「仮の絵」を出すので、data/gear.json に足すだけで画面は崩れない。
import w1 from "./art/gear_w1.webp";
import w2 from "./art/gear_w2.webp";
import w3 from "./art/gear_w3.webp";
import a1 from "./art/gear_a1.webp";
import a2 from "./art/gear_a2.webp";
import a3 from "./art/gear_a3.webp";
import w24 from "./art/gear_w24.webp";
import w25 from "./art/gear_w25.webp";
import w26 from "./art/gear_w26.webp";
import w27 from "./art/gear_w27.webp";
import w28 from "./art/gear_w28.webp";
import a24 from "./art/gear_a24.webp";
import a25 from "./art/gear_a25.webp";
import a26 from "./art/gear_a26.webp";
import a27 from "./art/gear_a27.webp";
import a28 from "./art/gear_a28.webp";
import weaponTmp from "./art/gear_weapon_tmp.webp";
import armorTmp from "./art/gear_armor_tmp.webp";

/** id は data/gear.json と同じ */
const ART: Record<"weapon" | "armor", Record<string, string>> = { weapon: { w1, w2, w3, w24, w25, w26, w27, w28 }, armor: { a1, a2, a3, a24, a25, a26, a27, a28 } };
const TMP: Record<"weapon" | "armor", string> = { weapon: weaponTmp, armor: armorTmp };

let loaded: HTMLImageElement[] = [];

/** 先に読んでおく（店や持ち物を開いた瞬間に、絵が遅れて出ないように） */
export function preloadGear(): void
{
    if (loaded.length) return;
    loaded = [...Object.values(ART).flatMap(k => Object.values(k)), ...Object.values(TMP)].map(url => { const im = new Image(); im.src = url; return im; });
}

/** 武器・防具の絵。size は舞台での大きさ（正方形）。まだ絵が無い物は、仮の絵 */
export function gearArt(kind: "weapon" | "armor", id: string, size: number): string
{
    return '<i class="itemart" style="width:' + size + "px;height:" + size + "px;background:url(" + (ART[kind][id] ?? TMP[kind]) + ') 0 0/100% 100%"></i>';
}
