// カルロの骨。攻撃を受けて、骨がばらばらに飛び散り、邪悪な力で、足から順に元の姿へ組み上がる（蘇生だけで使う）
// 動きに bones: { out 散る秒, up 浮き始める秒, keys 骸骨の姿勢のこま, dress [ローブが着せられる始め, 終わり] } を付けると、その間だけ、体の代わりに骨を描く
import { v, clamp, smooth, dirOf } from "./body.mjs";
import { T } from "./pen.mjs";
import { RISE, SNAP } from "./moves/common.mjs";
import { INK, mixc } from "./color.mjs";
export const BONE = "#ece5d4";
const DARK = "#d6cdb7", o = { w: .007 };
/** 長い骨。まん中が原点、+Y が体に近い方 */
const long = (p, L, r) => { p.limb([0, -L / 2, 0], [0, L / 2, 0], r, r * .9, BONE, { ...o, cut: 1 }); for (const y of [-1, 1]) for (const x of [-1, 1]) p.ball([x * r * .95, y * L / 2, 0], r * 1.45, BONE, o); };
/** 2本ならんだ骨（ひじから先・すね） */
const pair = (p, L, r) => { for (const x of [-1, 1]) p.limb([x * r * .95, -L / 2, 0], [x * r * .95, L / 2, 0], r * .72, r * .66, x > 0 ? BONE : DARK, { ...o, cut: 1 }); for (const y of [-1, 1]) for (const x of [-1, 1]) p.ball([x * r * .95, y * L / 2, 0], r * 1.15, BONE, o); };
const ribs = (p, W) => {
  p.sweep([[-.050, -.30, 0], [-.066, -.18, 0], [-.076, 0, 0], [-.066, .14, 0], [-.045, .20, 0]], .017, BONE, o); for (let i = 0; i < 8; i++) p.ball([-.060 - .018 * Math.sin((i + 1) / 9 * 3.14), -.28 + i * .062, 0], .024, DARK, o);
  for (let i = 0; i < 5; i++) { const y = .105 - i * .062, rx = .092 - Math.abs(i - 1.6) * .008, rz = (.128 - Math.abs(i - 1.8) * .013) * (.5 + .5 * W), q = []; for (let j = 0; j <= 18; j++) { const u = (j / 18 * 1.86 + .07 + 1) * Math.PI, x = -.070 + (1 + Math.cos(u)) * rx, z = Math.sin(u) * rz; q.push([x, y - (x + .07) * .32, z]); } p.sweep(q, .0125, BONE, { ...o, n: 7 }); }
  p.sweep([[.105, .075, 0], [.116, -.02, 0], [.100, -.115, 0]], [.017, .015, .008], BONE, o); for (const s of [-1, 1]) { p.sweep([[.075, .112, s * .02], [.045, .135, s * .10], [0, .118, s * .165 * (.55 + .45 * W)]], .0125, BONE, o); p.ball([0, .115, s * .165 * (.55 + .45 * W)], .030, BONE, o); }
};
const pelvis = (p, W) => { for (const s of [-1, 1]) { p.egg([-.005, .035, s * .066 * W], [0, 1, 0], [0, 0, 1], [.022, .070, .078], BONE, o); p.egg([.012, .040, s * .082 * W], [0, 1, 0], [0, 0, 1], [.010, .036, .040], DARK, { bare: 1 }); p.ball([0, -.030, s * .085 * W], .032, BONE, o); } p.limb([-.050, .065, 0], [-.040, -.045, 0], .030, .016, BONE, o); p.limb([.045, -.035, -.05], [.045, -.035, .05], .015, .015, BONE, o); };
const hand = p => { p.egg([0, .010, 0], [0, 1, 0], [0, 0, 1], [.030, .034, .016], BONE, o); for (const [z, l, a] of [[-.026, .072, -.30], [-.009, .088, -.08], [.009, .086, .10], [.026, .070, .30]]) { const m = [0, .034 + l * .5, z + a * .022], e = [.012, .034 + l, z + a * .040]; p.limb([0, .030, z], m, .0085, .0080, BONE, { w: .005 }); p.limb(m, e, .0080, .0060, BONE, { w: .005 }); } p.limb([.006, .010, .030], [.020, .052, .052], .0085, .0065, BONE, { w: .005 }); };
const foot = p => { p.ball([-.020, -.022, 0], .030, BONE, o); p.limb([-.030, -.044, 0], [.060, -.030, 0], .022, .020, BONE, o); for (const z of [-.026, -.009, .009, .026]) p.limb([.050, -.034, z * .7], [.142, -.052, z * 1.25], .0100, .0075, BONE, { w: .005 }); };
/** 頭の骨。jaw＝あごの開き、eye＝目の火の強さ、evil＝邪悪さ（0 青い火、1 むらさきの火） */
export const skull = (p, H, { jaw = 0, eye = 0, evil = 0 } = {}) => {
  const fire = mixc("#4db8ff", "#a23bff", evil), core = mixc("#c8f0ff", "#f3d2ff", evil), Y = [0, 1, 0], Z = [0, 0, 1]; p.egg([-.012 * H, .014 * H, 0], Y, Z, [.100 * H, .118 * H, .118 * H], BONE, o); p.egg([.050 * H, -.034 * H, 0], Y, Z, [.066 * H, .066 * H, .062 * H], BONE, o);
  const q = jaw * .62, c = Math.cos(q), s = Math.sin(q), J = (x, y, z) => { const a = x + .010, b = y + .050; return [(-.010 + a * c + b * s) * H, (-.050 - a * s + b * c) * H, z * H]; }; p.sweep([J(-.010, -.050, .066), J(.030, -.105, .056), J(.088, -.118, .024), J(.088, -.118, -.024), J(.030, -.105, -.056), J(-.010, -.050, -.066)], [.018 * H, .021 * H, .020 * H, .020 * H, .021 * H, .018 * H], BONE, o);
  if (jaw > .12) p.egg([.066 * H, (-.086 - .012 * jaw) * H, 0], Y, Z, [.040 * H, (.012 + .024 * jaw) * H, .030 * H], "#2a1622", { bare: 1 }); for (let i = -2; i <= 2; i++) { const x = (.108 - Math.abs(i) * .006) * H, z = i * .0155 * H; p.box([x, -.084 * H, z], [.010 * H, .020 * H, .0125 * H], "#f7f2e4", { w: .003 }); p.box(J(.100 - Math.abs(i) * .006, -.106, i * .0155), [.009 * H, .015 * H, .0125 * H], "#f7f2e4", { w: .003 }); }
  for (const k of [-1, 1]) { p.egg([.080 * H, .004 * H, k * .046 * H], Y, [.45 * k, 0, 1], [.030 * H, .033 * H, .024 * H], INK, { bare: 1 }); if (eye > .02) { p.ball([.100 * H, .004 * H, k * .050 * H], (.009 + .009 * eye) * H, core, { flat: 1 }); p.glow([.112 * H, .006 * H, k * .054 * H], (.07 + .10 * eye) * H, fire, Math.min(1, .4 + .6 * eye)); p.poly([.112 * H, .004 * H, k * .060 * H], [[-.020, -.014], [.014, -.016], [.018, .004], [-.004 + .010 * evil, .046 * eye], [-.022, .010]], fire, .85 * Math.min(1, eye), false, 7, 0, H); } }
  p.egg([.112 * H, -.040 * H, 0], Y, Z, [.012 * H, .017 * H, .012 * H], INK, { bare: 1 });
};
/** 部品の一覧：名前 → [まん中の場所, +Y の向き, +X の向き, 描き方]。J＝関節 */
const parts = (J, H, L, o = {}) => {
  const W = J.W, u = v.sub, m = (a, b) => v.lerp(a, b, .5), q = { ribs: [J.chest, J.up, J.cf, p => ribs(p, W)], pelvis: [J.hip, J.up, J.pf, p => pelvis(p, W)], skull: [J.head, J.hu, J.hf, p => skull(p, H, o)] };
  for (const s of ["R", "L"]) { const sh = J["sh" + s], el = J["el" + s], ha = J["ha" + s], hj = J["hj" + s], kn = J["kn" + s], an = J["an" + s], yd = J["yd" + s], a = J["toe" + s] / 57.3; Object.assign(q, { ["ua" + s]: [m(sh, el), u(sh, el), J.cf, p => long(p, L.upper - .03, .019)], ["fa" + s]: [m(el, ha), u(el, ha), J.cf, p => pair(p, L.fore - .05, .019)], ["ha" + s]: [ha, u(ha, el), [0, 1, .25], hand], ["th" + s]: [m(hj, kn), u(hj, kn), J.pf, p => long(p, L.thigh - .04, .024)], ["sn" + s]: [m(kn, an), u(kn, an), J.pf, p => pair(p, L.shin - .05, .023)], ["ft" + s]: [an, v.add(v.mul(yd, Math.sin(a)), [0, 1, 0], Math.cos(a)), v.add(v.mul(yd, Math.cos(a)), [0, 1, 0], -Math.sin(a)), foot] }); }
  return q;
};
/** 床に散らばった場所：[x, 高さ, z, +Y の向き, 手前への傾き, 飛ぶ山の高さ, 回る数, 遅れ, 床に着くまでの秒] */
const PILE = {
  skull: [.70, .108, .46, 122, 6, .50, -1, .00, .46], ribs: [-.06, .235, .20, 24, 4, .20, 0, .04, .34], pelvis: [.24, .15, .34, 62, 8, .14, 0, .06, .30],
  uaR: [-.50, .050, .44, 12, 16, .40, -1, .01, .42], faR: [.42, .050, .60, -8, 22, .46, 1, .00, .46], haR: [.96, .040, .30, 6, 8, .56, 1, .00, .52], uaL: [-.30, .19, .10, 146, 0, .42, -1, .02, .42], faL: [.02, .050, .64, 172, 10, .44, 1, .01, .46], haL: [-.84, .040, .36, 174, 8, .60, -2, .00, .54],
  thR: [-.70, .055, .16, 8, 12, .22, -1, .06, .38], snR: [.56, .11, .16, 152, 8, .18, 1, .07, .36], ftR: [-1.04, .058, .24, 74, 0, .26, -1, .07, .42], thL: [.20, .20, .02, 38, 0, .20, 1, .06, .34], snL: [-.30, .055, .60, -6, 16, .18, -1, .08, .38], ftL: [1.10, .058, .14, 100, 0, .30, 1, .07, .44],
};
const quat = (k, f) => { const y = v.norm(k); let x = v.perp(f, y); if (v.len(x) < .02) x = v.perp([1, .3, .1], y); x = v.norm(x); const z = v.cross(x, y), V = a => new T.Vector3(...a); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(x), V(y), V(z))); }, turn = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a);
/** 骨をぜんぶ描く。J0＝散る瞬間の関節、J1＝いま組み上がる先の関節、t＝動きの秒、b＝動きの bones。戻り値＝いまの場所（光を付けるため） */
export function skeleton(p, J0, J1, t, b, H, L, face) {
  const from = parts(J0, H, L), to = parts(J1, H, L, face), at = {}; let i = 0;
  for (const id of Object.keys(PILE)) {
    const [x, y, z, a, az, h, n, late, dur] = PILE[id], A = from[id], B = to[id], floor = [x, y - .10 * z, z], qf = quat(dirOf(a, az), id.startsWith("ft") ? [1, 0, .2] : id === "skull" ? [.75, .3, .8] : [.2, .2, 1]), hop = [x - (x > 0 ? .13 : -.13), floor[1], z], seed = i++; let pos, q;
    const k = clamp((t - b.out - late) / dur), g = t - b.out - late - dur; q = quat(A[1], A[2]).slerp(qf, smooth(k)).premultiply(turn(n * 6.283 * (1 - k)));
    if (k < 1) pos = v.add(v.lerp(A[0], hop, k), [0, 1, 0], (A[0][1] - hop[1]) * (k - k * k) + 4 * h * k * (1 - k)); else { const e = clamp(g / .17); pos = v.add(v.lerp(hop, floor, e), [0, 1, 0], .30 * h * e * (1 - e)); if (id === "skull") { const r = clamp(g / .62), w = Math.exp(-g * 3.2) * Math.sin(g * 11) * .34; q.premultiply(turn((1 - r) * (1 - r) * .9 + w)); } }
    // 邪悪な力で浮き上がり、うずを巻いて、元の場所へはまる
    const lift = smooth((t - b.up - seed % 5 * .02) / .30); if (lift > 0) { pos = v.add(pos, [0, 1, 0], lift * (.10 + .05 * Math.sin(seed * 2.3)) + lift * .016 * Math.sin(t * 13 + seed * 2)); q.premultiply(turn(lift * .10 * Math.sin(t * 11 + seed))); }
    const s0 = b.up + RISE[id], d = SNAP(id) - RISE[id], e = clamp((t - s0) / d); if (e > 0) { const u = smooth(e), w = Math.sin(u * Math.PI), ph = seed * 1.9 + u * 4.6; pos = v.add(v.add(v.lerp(pos, B[0], u), [Math.cos(ph) * .24 * w, (id === "skull" ? .22 : .10) * w, Math.sin(ph) * .26 * w]), [0, 0, 0]); q = q.slerp(quat(B[1], B[2]), u).premultiply(turn((seed % 2 ? 1 : -1) * 6.283 * (id === "ribs" || id === "pelvis" ? 0 : 1) * (1 - u) * (u > 0 ? 1 : 0))); }
    const grp = p.put(pos, [0, 1, 0], [1, 0, 0], B[3]); grp.quaternion.copy(q); at[id] = pos;
  }
  return at;
}
