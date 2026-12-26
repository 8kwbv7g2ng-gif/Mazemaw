import * as attack from "./attack.mjs";
import * as defense from "./defense.mjs";
import * as support from "./support.mjs";
import * as heal from "./heal.mjs";
import * as luck from "./luck.mjs";
export const MOVES = { ...attack, ...defense, ...support, ...heal, ...luck };
