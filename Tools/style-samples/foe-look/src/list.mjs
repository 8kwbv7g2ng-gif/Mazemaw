// 99体の絵の組み立てを、1つにまとめる
import { FLOOR1 } from "./floor1.mjs";
import { FLOOR2 } from "./floor2.mjs";
import { FLOOR3 } from "./floor3.mjs";
import { BOSSES } from "./boss.mjs";

export const FOES = [...FLOOR1, ...FLOOR2, ...FLOOR3, ...BOSSES];
