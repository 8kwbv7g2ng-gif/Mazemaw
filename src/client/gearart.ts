// 武器・防具の絵。絵は tools/make-gear-art.mjs で作る。描き方と大きさは、アイテム・レリックの絵（itemart.ts）にそろえてある。
// キャラが持っていたと考えられる50種（2026-12-24 に追加）にも、全部絵がある。あとから足して絵がまだ無い物には、布で包んだ「仮の絵」を出すので、data/gear.json に足すだけで画面は崩れない。
import w1 from "./art/gear_w1.webp";
import w2 from "./art/gear_w2.webp";
import w3 from "./art/gear_w3.webp";
import a1 from "./art/gear_a1.webp";
import a2 from "./art/gear_a2.webp";
import a3 from "./art/gear_a3.webp";
import w4 from "./art/gear_w4.webp";
import w5 from "./art/gear_w5.webp";
import w6 from "./art/gear_w6.webp";
import w7 from "./art/gear_w7.webp";
import w8 from "./art/gear_w8.webp";
import w9 from "./art/gear_w9.webp";
import w10 from "./art/gear_w10.webp";
import w11 from "./art/gear_w11.webp";
import w12 from "./art/gear_w12.webp";
import w13 from "./art/gear_w13.webp";
import w14 from "./art/gear_w14.webp";
import w15 from "./art/gear_w15.webp";
import w16 from "./art/gear_w16.webp";
import w17 from "./art/gear_w17.webp";
import w18 from "./art/gear_w18.webp";
import w19 from "./art/gear_w19.webp";
import w20 from "./art/gear_w20.webp";
import w21 from "./art/gear_w21.webp";
import w22 from "./art/gear_w22.webp";
import w23 from "./art/gear_w23.webp";
import w24 from "./art/gear_w24.webp";
import w25 from "./art/gear_w25.webp";
import w26 from "./art/gear_w26.webp";
import w27 from "./art/gear_w27.webp";
import w28 from "./art/gear_w28.webp";
import a4 from "./art/gear_a4.webp";
import a5 from "./art/gear_a5.webp";
import a6 from "./art/gear_a6.webp";
import a7 from "./art/gear_a7.webp";
import a8 from "./art/gear_a8.webp";
import a9 from "./art/gear_a9.webp";
import a10 from "./art/gear_a10.webp";
import a11 from "./art/gear_a11.webp";
import a12 from "./art/gear_a12.webp";
import a13 from "./art/gear_a13.webp";
import a14 from "./art/gear_a14.webp";
import a15 from "./art/gear_a15.webp";
import a16 from "./art/gear_a16.webp";
import a17 from "./art/gear_a17.webp";
import a18 from "./art/gear_a18.webp";
import a19 from "./art/gear_a19.webp";
import a20 from "./art/gear_a20.webp";
import a21 from "./art/gear_a21.webp";
import a22 from "./art/gear_a22.webp";
import a23 from "./art/gear_a23.webp";
import a24 from "./art/gear_a24.webp";
import a25 from "./art/gear_a25.webp";
import a26 from "./art/gear_a26.webp";
import a27 from "./art/gear_a27.webp";
import a28 from "./art/gear_a28.webp";
import weaponTmp from "./art/gear_weapon_tmp.webp";
import armorTmp from "./art/gear_armor_tmp.webp";

/** id は data/gear.json と同じ */
const ART: Record<"weapon" | "armor", Record<string, string>> = {
    weapon: { w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12, w13, w14, w15, w16, w17, w18, w19, w20, w21, w22, w23, w24, w25, w26, w27, w28 },
    armor: { a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12, a13, a14, a15, a16, a17, a18, a19, a20, a21, a22, a23, a24, a25, a26, a27, a28 },
};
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
