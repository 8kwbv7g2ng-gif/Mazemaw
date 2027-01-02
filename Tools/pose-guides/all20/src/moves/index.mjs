import * as attack from "./attack.mjs";
import * as defense from "./defense.mjs";
import * as support from "./support.mjs";
import * as heal from "./heal.mjs";
import * as luck from "./luck.mjs";
import * as five from "./five.mjs";
// five の5人は、ほかのファイルの空の並びを上書きする
export const MOVES = { ...attack, ...defense, ...support, ...heal, ...luck, ...five };
