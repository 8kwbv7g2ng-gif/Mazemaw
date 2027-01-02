// 選んでもらっている間の動き（<id>.json の trial。待機の案 idle1〜5 など）に付ける光。ゲームには入らない。
// 選ばれたら、その光を src/client/acts/<id>.ts（Tools/puppet/cast/<id>.ts）へ移して、ここから消す
import type { Act } from "../../src/client/puppet";

// いまは、選んでもらっている案は無い（待機の案は、2027-01-01 の4回目の答えで決まり、光は acts へ移した）
export const LIGHTS: Readonly<Record<string, Readonly<Record<string, Act>>>> = {};
