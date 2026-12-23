// 武器・防具の絵。絵は tools/make-gear-art.mjs で作る（コードで描いた物。名前も見た目も仮）。
// キャラごとの武器・防具はまだ作らない（ユーザーが決めた）。絵が無い物には、布で包んだ「仮の絵」を出すので、data/gear.json に足すだけで画面は崩れない。
import w1 from "./art/gear_w1.webp";
import w2 from "./art/gear_w2.webp";
import w3 from "./art/gear_w3.webp";
import a1 from "./art/gear_a1.webp";
import a2 from "./art/gear_a2.webp";
import a3 from "./art/gear_a3.webp";
import weaponTmp from "./art/gear_weapon_tmp.webp";
import armorTmp from "./art/gear_armor_tmp.webp";

/** id は data/gear.json と同じ */
const ART: Record<"weapon" | "armor", Record<string, string>> = { weapon: { w1, w2, w3 }, armor: { a1, a2, a3 } };
const TMP: Record<"weapon" | "armor", string> = { weapon: weaponTmp, armor: armorTmp };

/** 武器・防具の絵の置き場所。まだ絵が無い物は、仮の絵 */
export const gearArt = (kind: "weapon" | "armor", id: string): string => ART[kind][id] ?? TMP[kind];
