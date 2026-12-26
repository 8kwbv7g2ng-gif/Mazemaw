// 旅の商人の絵。大きな荷物を背負い、フードの奥で目だけが光る（前の絵の特徴を残して、品物と同じ筆と影で描き直した）。
// 升目は 240×250。下の端（y=215 より下）は、台や布の後ろに隠れる前提で描く。
import { Shape, artUrl } from "../../../src/client/inkart";
import { SKIN } from "../../../src/client/skin";
import { W } from "./goods";

const D = SKIN.dark;
const PACK: readonly Shape[] = [
    { d: "M40 38 L50 35 L70 96 L60 99 Z", c: SKIN.steel }, { d: "M34 10 L42 8 L49 32 L41 35 Z", c: W.leatherDark }, { d: "M28 40 L58 30 L60 36 L30 46 Z", c: SKIN.gold }, { d: "O 37 7 5 5", c: SKIN.gold },                                                 // 荷物に差した剣
    { d: "M56 82 Q56 44 120 40 Q190 38 196 84 L210 226 L36 226 Z", c: W.leather },
    { d: "M50 116 Q120 100 202 114 L204 126 Q120 112 48 128 Z", c: W.leatherDark }, { d: "M44 176 Q60 170 70 172 M176 170 Q194 170 208 176", w: 2 },
    { d: "M62 50 Q56 30 72 25 L176 18 Q194 22 190 40 Q188 52 174 53 L76 60 Q64 60 62 50 Z", c: W.sack }, { d: "O 72 43 9 15", c: W.leatherDark }, { d: "O 72 43 4 7", w: 1.8 },      // 丸めた敷き布
    { d: "M104 22 L108 58 M148 18 L152 55", w: 5, ink: W.leatherDark }, { d: "M102 22 L106 58 M146 18 L150 55", w: 1.4 },
    { d: "M184 132 Q206 128 214 142 L216 176 Q200 184 184 178 Z", c: W.leatherDark }, { d: "M184 146 Q200 152 215 146", w: 1.8 }, { d: "O 200 151 3 3", c: SKIN.gold, flat: true },      // 横のかばん
    { d: "M34 142 Q50 138 56 146 L56 182 Q44 190 28 184 Z", c: W.moss }, { d: "M33 154 Q44 159 56 154", w: 1.8 },
    { d: "M190 66 Q218 40 228 62", w: 3.6 }, { d: "M228 62 L228 70", w: 2 },
];
const LANTERN: readonly Shape[] = [
    { d: "M219 72 L237 72 L240 80 L216 80 Z", c: W.iron }, { d: "M218 80 L238 80 L237 106 L219 106 Z", c: SKIN.fire, flat: true }, { d: "M228 84 Q236 94 228 103 Q220 94 228 84 Z", c: W.light, flat: true, w: 0 },
    { d: "M224 80 L224 106 M232 80 L232 106", w: 1.3 }, { d: "M215 106 L241 106 L238 113 L218 113 Z", c: W.iron },
];
const BODY: readonly Shape[] = [
    { d: "M82 126 Q52 152 38 236 L204 236 Q190 152 160 126 Q120 112 82 126 Z", c: W.cloak },
    { d: "M100 166 Q92 200 90 232 M140 166 Q150 200 152 232 M120 170 L121 234 M70 176 Q62 204 58 232 M172 176 Q182 204 184 232", w: 1.8 },
    { d: "M84 118 Q56 134 48 170 Q66 164 80 174 Q98 166 120 180 Q142 166 162 174 Q176 164 194 170 Q186 134 158 118 Z", c: W.hood }, { d: "M76 138 Q70 152 70 164 M166 138 Q172 152 172 164 M104 152 L102 168 M138 152 L140 168", w: 1.6 },
    { d: "M108 14 Q138 8 158 46 Q174 76 166 118 Q150 142 120 144 Q90 142 76 118 Q68 78 90 48 Q104 34 108 14 Z", c: W.hood },
    { d: "M112 22 Q126 30 134 44 M92 54 Q82 74 82 98 M152 52 Q160 74 160 98", w: 1.7 },
    { d: "M120 54 Q147 60 149 95 Q144 125 120 130 Q96 125 91 95 Q93 60 120 54 Z", c: D, flat: true, w: 2.6 },
    { d: "M84 124 Q120 152 158 122 Q168 134 156 148 Q120 170 86 150 Q74 138 84 124 Z", c: W.scarf }, { d: "M92 136 Q120 154 150 136 M96 146 Q120 160 144 148", w: 1.5 },
    { d: "M140 152 L158 146 L170 186 L160 182 L154 190 L148 182 Z", c: W.scarf },
];
const FACE: readonly Shape[] = [
    { d: "M102 91 Q109 84 116 92 Q109 99 102 91 Z", c: SKIN.gold, flat: true, w: 0 }, { d: "M125 92 Q132 84 139 91 Q132 99 125 92 Z", c: SKIN.gold, flat: true, w: 0 },
    { d: "M104 109 Q120 121 137 107", w: 2.8, ink: SKIN.gold }, { d: "M112 113 L113 117 M120 115 L120 119 M128 113 L127 117", w: 1.4, ink: SKIN.gold },
];
const HANDS: readonly Shape[] = [
    { d: "M54 164 Q30 188 34 214 L80 220 Q88 194 86 172 Z", c: W.cloak }, { d: "M50 184 Q46 198 48 212 M66 180 Q62 198 64 214", w: 1.5 }, { d: "M32 210 Q56 204 82 214 L80 224 Q56 230 34 222 Z", c: W.leather },
    { d: "M186 160 Q210 178 206 196 L176 208 Q160 192 158 174 Z", c: W.cloak }, { d: "M190 178 Q196 188 194 198", w: 1.5 }, { d: "M170 196 Q182 184 204 188 L206 200 Q190 212 176 208 Z", c: W.leather },
    { d: "M170 200 Q152 196 150 204 Q150 214 164 215 Q176 218 184 208 Z", c: W.leatherDark }, { d: "M152 201 Q144 196 142 202 Q143 208 152 208 Z", c: W.leatherDark },
    { d: "O 150 190 11 11", c: SKIN.gold }, { d: "O 150 190 7 7", w: 1.2, ink: W.goldDark },
];

/** 商人の絵（height は 250 の升目に対する表示の高さ） */
export const merchantImg = (height: number, style = "", cls = ""): string =>
    '<img class="' + cls + '" alt="" draggable="false" src="' + artUrl("merchant", [...PACK, ...LANTERN, ...BODY, ...FACE, ...HANDS], 250, 250, 2, 2) + '" style="height:' + height + "px;width:" + height + "px;pointer-events:none;" + style + '">';
