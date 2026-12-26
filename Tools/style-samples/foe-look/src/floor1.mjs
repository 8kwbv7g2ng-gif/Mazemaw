// 1階「石の回廊」の30体。ゲームに入れたので、組み立て表は tools/enemy/floor1.mjs にある（2026-12-26 に移した）
import { FLOOR1 as GAME } from "../../../../tools/enemy/floor1.mjs";

export const FLOOR1 = GAME.filter(e => e.id !== "a1b");      // 大歯ころは、戦いの途中にだけ出る姿なので、案の30体に数えない
