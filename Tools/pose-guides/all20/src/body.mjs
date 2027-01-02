// 20人が同じ数字の形で動く「骨」。こま（key）→ その時刻の姿勢（pose）→ 関節の場所（joints）。画面にも three.js にも頼らない（あとで本番の絵を動かすときも、同じ数字を使うため）
// 単位はメートル（身長170cmの体で書き、描くときに身長に合わせて大きさを変える）。x＝画面の右（敵の方）、y＝上、z＝手前。角度は度
//
// 姿勢の項目（書かない項目は、1つ前のこまと同じ）
//   x, y        腰の場所（まっすぐ立つと y は .83。下げるほど、ひざが曲がる）
//   lean        体の前への傾き（−で後ろ。±90 で寝る）   tz ＝ 手前への傾き
//   yaw, cy     腰・胸の向き（90＝真横で敵を向く、0＝見る人を向く）   roll ＝ 寝たときの、体の軸まわりの回り
//   hy, hp, hr  顔の向き・うつむき（＋で下）・首のかしげ   hx, hz2 ＝ 頭だけのずれ（骸骨の頭が外れるとき）
//   rf, lf      足 [x, 浮き, z, 向き, かかとの上がり（−でつま先が上がる）]。r＝本人の右（手前）、l＝左（奥）
//   R, L        手の場所 [x, y, z]。1つ前のこまから、肩を中心に、弧をえがいて動く
//   Rw, Lw      1＝手を世界の場所に止めておく（床や、刺した剣に置いた手）
//   eR,eL,kR,kL ひじ・ひざを向ける方 [x, y, z]
//   a, az, f, s 1つ目の持ち物：先の向き（0＝右、90＝上、180＝左、−90＝下。続けて回すときは 360 を足していく）、手前への傾き、軸まわりの回り、にぎる所のずれ
//   o2, og      もう一方の手も1つ目の持ち物をにぎる（0〜1）と、その場所（主の手からの距離）
//   d, D        1つ目の持ち物が手から離れた度合い（0〜1）と、その場所
//   ox, oy      体まるごとのずれ（影に沈む・上から降りてくる）。描く時と、光の場所だけに使う
//   b, bz, bf, bs, bd, B   2つ目の持ち物（もう一方の手）の、同じ項目
// ほかの名前の数字も、同じようになめらかにつながる（水晶玉の高さ、札の開き方など）
// こまは [秒, 着き方, {変える項目}]。着き方："" ＝そこで止まる、"f"＝通りすぎる、"h"＝勢いよく着いて止まる、"l"＝同じ速さ。{} の代わりに "stand" と書くと、構えに戻る
export const D = Math.PI / 180;
export const LEN = { upper: .285, fore: .305, thigh: .385, shin: .375, ankle: .075, toe: .15 };
export const v = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  rot: (a, n, deg) => { const c = Math.cos(deg * D), s = Math.sin(deg * D), d = v.dot(a, n) * (1 - c), x = v.cross(n, a); return [a[0] * c + x[0] * s + n[0] * d, a[1] * c + x[1] * s + n[1] * d, a[2] * c + x[2] * s + n[2] * d]; },
  /** a から、向き n の分を取りのぞく */
  perp: (a, n) => v.add(a, n, -v.dot(a, n)),
};
const UP = [0, 1, 0], face = a => [Math.sin(a * D), 0, Math.cos(a * D)], right = a => [-Math.cos(a * D), 0, Math.sin(a * D)];
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 0→1 を、始めと終わりがゆっくりになるようにつなぐ */
export const smooth = k => { const q = clamp(k); return q * q * (3 - 2 * q); };
/** 角度 a（画面の中の向き）と az（手前への傾き）から、向きを作る */
export const dirOf = (a, az = 0) => [Math.cos(a * D) * Math.cos(az * D), Math.sin(a * D) * Math.cos(az * D), Math.sin(az * D)];

export const BASE = { x: 0, y: .83, lean: 3, tz: 0, yaw: 76, cy: 72, roll: 0, hy: 74, hp: 2, hr: 0, hx: 0, hz2: 0, rf: [-.15, 0, .10, 70, 0], lf: [.16, 0, -.08, 80, 0], R: [-.06, .80, .28], L: [.20, .82, -.18], Rw: 0, Lw: 0,
  eR: [0, 0, 0], eL: [0, 0, 0], kR: [0, 0, 0], kL: [0, 0, 0], a: 90, az: 0, f: 0, s: 0, o2: 0, og: 0, d: 0, D: [0, 0, 0], b: 90, bz: 0, bf: 0, bs: 0, bd: 0, B: [0, 0, 0] };

/** 胴だけを解く（肩の場所を知るため） */
function trunk(P, C) {
  const W = C.bk ?? 1, hip = [P.x, P.y, 0], pf = face(P.yaw); let up = v.norm(v.add(v.mul(UP, Math.cos(P.lean * D)), pf, Math.sin(P.lean * D))); if (P.tz) up = v.norm(v.add(up, [0, 0, 1], Math.sin(P.tz * D)));
  const twist = a => P.roll ? v.rot(a, up, P.roll) : a, cr = twist(v.norm(v.perp(right(P.cy), up))), pr = twist(v.norm(v.perp(right(P.yaw), up))), cf = v.norm(v.cross(up, cr)), pf2 = v.norm(v.cross(up, pr));
  const chest = v.add(hip, up, .34), neck = v.add(hip, up, .51), sh = s => v.add(v.add(chest, up, .115), cr, s * .165 * (.55 + .45 * W));
  return { hip, up, cr, pr, cf, pf: pf2, chest, neck, shR: sh(1), shL: sh(-1), W };
}
/** 付け根 a、行き先 t、上と下の長さ、曲げたい方。[まん中の関節, 先, 届かなかった長さ] */
function ik(a, t, l1, l2, pole) {
  const d0 = v.sub(t, a), far = v.len(d0), L = clamp(far, Math.abs(l1 - l2) + .05, (l1 + l2) * .996), d = v.norm(d0), c = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c));
  let p = v.perp(pole, d); if (v.len(p) < 1e-3) p = v.perp([.1, -1, .2], d); p = v.norm(p); return [v.add(v.add(a, d, c), p, h), v.add(a, d, L), Math.max(0, far - L)];
}
/** ひじの向き（体つきの表に bend: 1 と書いた人だけ）：人の体で曲がる側へ向ける。腕が下なら後ろ、前なら下、上なら前、後ろなら上。これを使わない人は、いつも下と後ろ（腕を後ろや上へのばすと、横から見て、逆へ反って見える） */
const natural = (sh, t, T, s) =>
{
  const d = v.sub(t, sh), f = v.dot(d, T.pf), l = Math.hypot(f, d[1]), k = smooth(l / .30), a = l > 1e-4 ? [f / l, d[1] / l] : [0, -1];
  // うしろへのばすときは、ひじを真上へ上げず、横（体の外側）へ張る。肩の高さまで上がると、横から見て、腕が変な向きに曲がって見えた
  const back = Math.max(0, -a[0]), up = a[0] > 0 ? -a[0] : -back * .30, out = s * (.30 + .50 * back);
  return v.add(v.add(v.add([0, up * k - (1 - k) * .8, 0], T.pf, a[1] * k - (1 - k) * .5), T.cr, out), [0, -.15, 0]);
};
const ankleOf = F => [F[0], F[1] + LEN.ankle + Math.sin(Math.max(0, F[4] || 0) * D) * LEN.toe, F[2]];
/** 姿勢から、関節の場所を出す。C＝その人の体（bk 体の太さ、head 頭の大きさ、main 1つ目の持ち物を持つ手） */
export function joints(P, C = {}) {
  let q = P, drop = 0; const reach = (LEN.thigh + LEN.shin) * .995;
  // 足が床に届かないときは、足を浮かせずに、腰を下げる
  for (let i = 0; i < 6; i++) { const T = trunk(q, C); let need = 0; for (const [s, k] of [[1, "rf"], [-1, "lf"]]) { const hj = v.add(v.add(T.hip, T.pr, s * .085 * T.W), T.up, -.03), an = ankleOf(q[k]), dx = Math.hypot(hj[0] - an[0], hj[2] - an[2]), dy = hj[1] - an[1]; if (Math.hypot(dx, dy) > reach && dx < reach) need = Math.max(need, dy - Math.sqrt(reach * reach - dx * dx)); } if (need < 5e-4) break; drop += need; q = { ...q, y: q.y - need }; }
  const PL = P.pl, T = trunk(q, C), H = C.head ?? 1, lie = clamp((Math.abs(P.lean - 360 * Math.round(P.lean / 360)) - 40) / 40), hf = v.norm(v.add(v.mul(face(P.hy), Math.cos(P.hp * D)), UP, -Math.sin(P.hp * D)));
  let hu = v.norm(v.perp(v.lerp(UP, T.up, .35 + .65 * lie), hf)); if (P.hr) hu = v.rot(hu, hf, P.hr);
  const J = { ...T, drop, hf, hu, hr: v.norm(v.cross(hf, hu)), head: v.add(v.add(v.add(T.neck, T.up, .07 + .02 * H), v.norm(v.lerp(UP, T.up, .4 + .6 * lie)), .10 * H), hf, .025), over: {} };
  if (P.hx || P.hz2) J.head = v.add(J.head, [P.hx, P.hz2, 0]);
  const main = C.main ?? "R", off = main === "R" ? "L" : "R", K = J.dir = dirOf(P.a, P.az), hands = { R: P.R, L: P.L };
  J.item = v.lerp(v.add(hands[main], K, -P.s), P.D, clamp(P.d)); J.dir2 = dirOf(P.b, P.bz);
  if (P.o2 > 0) hands[off] = v.lerp(hands[off], v.add(hands[main], K, P.og), clamp(P.o2));
  for (const [s, k] of [[1, "R"], [-1, "L"]]) { const sh = J["sh" + k], pole = v.add(C.bend ? natural(sh, hands[k], T, s) : v.add(v.add([0, -1, 0], T.cr, s * .45), T.pf, -.35), P["e" + k], 1), [el, ha, over] = ik(sh, [hands[k][0], Math.max(.035, hands[k][1]), hands[k][2]], LEN.upper, LEN.fore, PL?.[k] ?? pole); el[1] = Math.max(.045, el[1]); J["el" + k] = el; J["ha" + k] = ha; J.over[k] = over; }
  J.item2 = v.lerp(v.add(J["ha" + off], J.dir2, -P.bs), P.B, clamp(P.bd)); J.main = main; J.off = off;
  for (const [s, k, f] of [[1, "R", P.rf], [-1, "L", P.lf]]) { const hj = v.add(v.add(T.hip, T.pr, s * .085 * T.W), T.up, -.03), yd = face(f[3]), toe = f[4] || 0, [kn, an, over] = ik(hj, ankleOf(f), LEN.thigh, LEN.shin, PL?.["f" + k] ?? v.add(v.add(yd, [.25, .1, 0]), P["k" + k], 1)); kn[1] = Math.max(.055, kn[1]); J["hj" + k] = hj; J["kn" + k] = kn; J["an" + k] = an; J["yd" + k] = yd; J["toe" + k] = toe; J.over["f" + k] = over; }
  J.side = side(K, P.a, P.f); J.side2 = side(J.dir2, P.b, P.bf); return J;
}
/** 持ち物の、刃や表の向き（f＝0 なら、先を見て左＝反時計回りの側） */
const side = (K, a, f) => v.norm(v.perp(v.rot([-Math.sin(a * D), Math.cos(a * D), 0], K, f), K));

const HAND = new Set(["R", "L"]), polar = (p, s) => { const o = v.sub(p, s); return [Math.atan2(o[1], o[0]) / D, Math.hypot(o[0], o[1]), o[2]]; };
/** 構えに書いていない項目の、はじめの値。書かないと、その動きの最初のこまで急に現れてしまう（人形が光ったまま始まる、など） */
const FIRST = C => ({ smile: C.smile ?? 0, wind: 1, fl: 1, br: 1, sr: 1, soul: 1, fm: 1, ra: 78, fn: 5, fa: 62, fan: 62, wa: -90, wl: .30, ws: 1.3, cn: 1, cz: 1, bo: 1, pb: C.stand?.pa ?? .1 });
/** こまの並びを、つなげられる形にする。stand＝その人の構え */
export function clip(C, stand, keys, o = {}) {
  const S = { ...BASE, ...stand }, first = FIRST(C); for (const [, , ch] of keys) if (typeof ch === "object") for (const [k, q] of Object.entries(ch)) if (S[k] === undefined && typeof q === "number") S[k] = first[k] ?? 0; let last = S; const K = [];
  const list = Array.isArray(keys[0]) && keys[0][0] === 0 ? keys : [[0, "", {}], ...keys];
  for (const [t, m, ch] of list) { const p = { ...last, ...(ch === "stand" ? { ...S, a: S.a + 360 * Math.round((last.a - S.a) / 360), b: S.b + 360 * Math.round((last.b - S.b) / 360) } : ch) }; last = p; K.push({ t, m, p }); }
  // 手は、肩から見た角度と長さに直しておく。角度は、近い方へ回す
  for (const h of ["R", "L"]) { let was; K.forEach((k, i) => { const T = trunk(k.p, C), q = polar(k.p[h], T["sh" + h]); if (was !== undefined) { if (q[1] < .07) q[0] = was; else q[0] += 360 * Math.round((was - q[0]) / 360); } q[0] += (k.p[h + "t"] ?? 0) - 0; was = q[0]; k[h] = q; }); }
  const c = { C, S, keys: K, len: K[K.length - 1].t, loop: !!o.loop, breath: o.breath ?? 0, ...o }; if (o.rewind) c.len = o.rewind.at + o.rewind.from / o.rewind.rate; c.pl = poles(c); return c;
}
/** 動き m（種類・こま・くり返しなど）から、つなげられる形を作る。1回作ったら使い回す */
export const clipOf = (C, m) => m.clip ??= clip(C, C.stand, m.keys, { loop: m.loop, breath: m.breath ?? (m.loop ? 1 : 0), period: m.period, rewind: m.rewind });
/** 巻きもどし（クロエの蘇生）：at 秒を過ぎたら、from 秒の姿から rate 倍の速さでさかのぼる */
export const backTo = (c, t) => c.rewind && t > c.rewind.at ? Math.max(0, c.rewind.from - (t - c.rewind.at) * c.rewind.rate) : t;
/** ひじ・ひざの曲がる向きの表。手の場所だけから決めると、1こまでひっくり返ることがあるので、1秒に回れる角度を抑えて、時間にそってつなぐ */
const PDT = 1 / 240, TURN = { R: 1000, L: 1000, fR: 700, fL: 700 };
function poles(c) {
  const n = Math.max(2, Math.ceil(c.len / PDT) + 1), tab = []; let was = null;
  const step = i => { const P = sample(c, Math.min(c.len, i * PDT)), J = joints(P, c.C), o = {}; for (const [k, a, m, b] of [["R", J.shR, J.elR, J.haR], ["L", J.shL, J.elL, J.haL], ["fR", J.hjR, J.knR, J.anR], ["fL", J.hjL, J.knL, J.anL]]) { const d = v.norm(v.sub(b, a)); let want = v.perp(v.sub(m, a), d); want = v.len(want) > 1e-3 ? v.norm(want) : null; if (!was) { o[k] = want ?? v.norm(v.perp([.2, -1, .3], d)); continue; } let p = v.perp(was[k], d); p = v.len(p) > 1e-3 ? v.norm(p) : want ?? was[k]; if (want) { const g = Math.acos(clamp(v.dot(p, want), -1, 1)) / D, sg = Math.sign(v.dot(v.cross(p, want), d)) || 1, mx = TURN[k] * PDT; p = v.rot(p, d, sg * Math.min(g, mx, .4 + g * .16)); } o[k] = p; } return was = o; };
  if (c.loop) for (let i = 0; i < n; i++) step(i); for (let i = 0; i < n; i++) tab.push(step(i)); return tab;
}
const herm = (u, x0, x1, m0, m1) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * x0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * x1 + (u3 - u2) * m1; };
export function sample(c, time) {
  const K = c.keys, n = K.length; let t = c.loop ? ((time % c.len) + c.len) % c.len : clamp(backTo(c, time), 0, c.len), i = 0; if (n === 1) return finish(c, { ...K[0].p }, time); while (i < n - 2 && t >= K[i + 1].t) i++;
  const A = K[i], B = K[i + 1], dt = B.t - A.t, u = clamp((t - A.t) / dt), pv = i > 0 ? K[i - 1] : c.loop ? K[n - 2] : null, nx = i + 2 < n ? K[i + 2] : c.loop ? K[1] : null, tp = i > 0 ? pv?.t ?? 0 : (pv?.t ?? 0) - c.len, tn = i + 2 < n ? nx?.t ?? 0 : (nx?.t ?? 0) + c.len;
  const fa = (A.m === "f" || (c.loop && (i === 0))) && pv, fb = (B.m === "f" || (c.loop && i + 2 === n)) && nx;
  const mix = (x0, x1, xp, xn) => B.m === "l" ? x0 + (x1 - x0) * u : herm(u, x0, x1, fa && xp !== undefined ? (x1 - xp) / (B.t - tp) * dt : 0, B.m === "h" ? 2.1 * (x1 - x0) : fb && xn !== undefined ? (xn - x0) / (tn - A.t) * dt : 0);
  const p = {}, a = A.p, b = B.p, pa = pv?.p, nb = nx?.p;
  for (const k of Object.keys(b)) {
    const x0 = a[k], x1 = b[k]; if (x0 === undefined || typeof x1 === "string" || typeof x1 === "boolean" || x1 === null) { p[k] = u >= 1 ? x1 : x0 ?? x1; continue; }
    // くり返しの継ぎ目：持ち物をくるりと回した動きは、終わりと始まりの角度が1周ちがう。同じ向きとして数えないと、構えに戻る所で、持ち物が行きすぎてから戻る（ベルタの待機・案1の槍）
    const turn = k === "a" || k === "b", seam = (q, r) => turn && q !== undefined ? q + 360 * Math.round((r - q) / 360) : q;
    p[k] = Array.isArray(x1) ? x1.map((q, j) => mix(x0[j], q, pa?.[k]?.[j], nb?.[k]?.[j])) : mix(x0, x1, c.loop && i === 0 ? seam(pa?.[k], x0) : pa?.[k], c.loop && i + 2 === n ? seam(nb?.[k], x1) : nb?.[k]);
  }
  const T = trunk(p, c.C);
  for (const h of ["R", "L"]) if (!(a[h + "w"] && b[h + "w"])) { const w = c.loop && !pv ? undefined : 0, fix = (q, r) => q && r ? q[0] + 360 * Math.round((r[0] - q[0]) / 360) : q?.[0], P0 = A[h], P1 = B[h], Pp = pv?.[h], Pn = nx?.[h], th = mix(P0[0], P1[0], fix(Pp, P0), fix(Pn, P1)), r = Math.max(0, mix(P0[1], P1[1], Pp?.[1], Pn?.[1])), z = mix(P0[2], P1[2], Pp?.[2], Pn?.[2]); p[h] = v.add(T["sh" + h], [Math.cos(th * D) * r, Math.sin(th * D) * r, z]); void w; }
  // 足：場所が変わるときは、自動で持ち上げて運ぶ（すべらせたいときは sl: 1）
  for (const f of ["rf", "lf"]) { const go = Math.hypot(b[f][0] - a[f][0], b[f][2] - a[f][2]); if (go > .04 && !b.sl) p[f][1] += Math.min(.10, go * .32) * 4 * u * (1 - u); p[f][1] = Math.max(0, p[f][1]); }
  for (const k of ["o2", "d", "bd"]) p[k] = clamp(p[k]);
  if (c.pl) { const q = (c.loop ? t : clamp(time, 0, c.len)) / PDT, j = Math.min(c.pl.length - 2, Math.floor(q)), w = Math.min(1, q - j), A0 = c.pl[j], B0 = c.pl[j + 1]; p.pl = {}; for (const k of ["R", "L", "fR", "fL"]) p.pl[k] = v.lerp(A0[k], B0[k], w); }
  return finish(c, p, time);
}
/** 息：腰がわずかに沈み、胸と手が上がる。止まって見える間も、死んだように固まらないように */
function finish(c, p, t) { if (c.breath) { const q = (1 - Math.cos(t / (c.period ?? 3.2) * Math.PI * 2)) / 2 * c.breath * (p.br ?? 1); p.lean -= 1.5 * q; p.hp += .8 * q; p.y -= .004 * q; for (const h of ["R", "L"]) if (!p[h + "w"]) p[h] = v.add(p[h], [-.004 * q, .011 * q, 0]); } return p; }

/** 持ち物の、いちばん遠い所（[刃の側, 先の側]）。床へのめりこみの点検に使う */
export const TIPS = { scythe: [[0, 1.36], [1.10, 1.02], [.8, 1.3], [0, -.30]], heavy: [[0, 1.74], [0, -.22]], great: [[0, 1.24], [0, -.18]], hammer: [[.12, .46], [-.12, .46], [0, -.2]], spear: [[0, 1.02], [0, -.98]], shovel: [[0, 1.31], [0, -.32]], sword: [[0, 1.04], [0, -.16]], staff: [[0, -.98], [0, .86]], kunai: [[0, .25]], katana: [[0, .93]], sheathed: [[0, -.62], [0, .2]], sheath: [[0, -.62], [0, .2]], flute: [[0, .4]], wand: [[0, .34]], maps: [[0, .32], [0, -.32]] };
/** 点検：床へのめりこみ、届かない手、関節の急な飛び、支える足のすべり。注意だけを返す */
export function inspect(c, name = "") {
  const out = [], N = Math.round(c.len * 60), worst = {}, note = (k, x, t, lim, text) => { if (x > lim && x > (worst[k]?.x ?? 0)) worst[k] = { x, t, text }; }; let was;
  for (let i = 0; i <= N; i++) {
    const t = i / 60, p = sample(c, t), J = joints(p, c.C);
    for (const [k, r] of [["haR", .035], ["haL", .035], ["elR", .035], ["elL", .035], ["head", .10], ["hip", .09], ["chest", .09]]) note("床" + k, r - J[k][1], t, .035, `${k} が床に ${((r - J[k][1]) * 100).toFixed(0)}cm めりこむ`);
    for (const k of ["R", "L"]) if (!(p.o2 > .02 && p.o2 < .98 && k === J.off)) note("届" + k, J.over[k], t, .07, `${k}手が ${(J.over[k] * 100).toFixed(0)}cm 届かない`);
    for (const k of ["fR", "fL"]) note("足" + k, J.over[k], t, .04, `${k} が ${(J.over[k] * 100).toFixed(0)}cm 届かない`);
    for (const [it, o, d, sd, no] of [[c.C.item, J.item, J.dir, J.side, p.hide], [c.C.item2, J.item2, J.dir2, J.side2, p.hide2]]) for (const [x, y] of no > .5 ? [] : TIPS[it] ?? []) { const q = v.add(v.add(o, d, y), sd, x)[1]; note("物" + it, -q, t, .06, `${it} が床に ${(-q * 100).toFixed(0)}cm めりこむ`); }
    note("腰", J.drop, t, .14, `腰が自動で ${(J.drop * 100).toFixed(0)}cm 下がった`);
    if (was) for (const k of ["knR", "knL", "elR", "elL"]) { const d = v.len(v.sub(v.sub(J[k], J.hip), v.sub(was[k], was.hip))); note("飛" + k, d, t, .24, `${k} が1こまで ${(d * 100).toFixed(0)}cm 飛ぶ`); }
    was = J;
  }
  for (const w of Object.values(worst)) out.push(`${name} ${w.t.toFixed(2)}秒 ${w.text}`); return out;
}
