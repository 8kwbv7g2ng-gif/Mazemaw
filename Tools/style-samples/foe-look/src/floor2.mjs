// 2階「あばらの通路」の30体。ゲームに入れたので、組み立て表は tools/enemy/floor2.mjs にある（2026-12-27 に移した）
import { FLOOR2 as GAME } from "../../../../tools/enemy/floor2.mjs";

const LATER = ["b2h", "b7m", "b13m", "b14b", "b22m"];      // 戦いの途中にだけ出る姿。案の30体に数えない
export const FLOOR2 = GAME.filter(e => !LATER.includes(e.id));
