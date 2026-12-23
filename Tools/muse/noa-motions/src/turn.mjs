// 決めた動きを、新しい立ち絵の向き（ほぼ真横）へ向け直す。角度を真横に寄せ、手は肩が動いたぶんだけ一緒に動かす。0＝手前、90＝真横
import { SEL as OLD } from "./chosen.mjs";
const D = Math.PI / 180, rt = a => [-Math.cos(a * D), Math.sin(a * D)], W = rt(80)[0] - rt(30)[0];
export const chest = c => c < 30 ? 80 + (c - 30) * 1.1 : 80 + (c - 30) * .38;
const turn = q => {
  const cy = chest(q.cy), a = rt(cy), b = rt(q.cy), dx = (a[0] - b[0]) * .265, dz = (a[1] - b[1]) * .265, u = .75 * Math.max(0, a[0] - b[0]) / W;
  return { ...q, yaw: 80 + Math.max(-4, (q.yaw - 42) * .15), cy, hy: 88, hp: q.hp, RF: [q.RF[0], q.RF[1], q.RF[2], 60 + Math.max(0, q.RF[3] - 25) * .5], LF: [q.LF[0], q.LF[1], q.LF[2], 85 + (q.LF[3] - 66) * .15],
    S: [74 + (q.S[0] - 42) * .5, q.S[1], q.S[2]], RH: [q.RH[0] + dx * .9, q.RH[1], q.RH[2] + dz * .75], RK: [q.RK[0] - .15 * u, q.RK[1], q.RK[2] + .05 * u], LH: [q.LH[0] - dx * .3 + .06 * u, q.LH[1] + .04 * u, q.LH[2] - dz * .9] };
};
export const SEL = Object.fromEntries(Object.entries(OLD).map(([n, m]) => [n, { ...m, keys: m.keys.map(turn) }]));
