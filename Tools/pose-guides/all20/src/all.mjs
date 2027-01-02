// 20人の見た目と、全部の動きを、1つにまとめる
import { LOOKS } from "./looks.mjs";
import { MOVES } from "./moves/index.mjs";
export const ALL = Object.values(LOOKS).map(C => ({ ...C, moves: MOVES[C.id] ?? [] }));
