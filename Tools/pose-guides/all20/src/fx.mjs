// 光・けむり・当たりの印。場所は、描く大きさにした後のメートル（体の関節は F.w(…) で直す）。同じ秒なら、いつも同じ形になる
import { D, v, clamp, clipOf, joints, sample } from "./body.mjs";
import { INK, mixc } from "./pen.mjs";
import { ITEMS, card, GOLD } from "./items.mjs";
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = k => 1 - (1 - k) ** 3;
export class FX {
  constructor(o) { Object.assign(this, o); }
  /** 体の場所 → 舞台の場所 */
  w(p) { return v.mul(p, this.s); }
  /** ほかの動きを、影に踊らせるときの、動きの形。k＝種類（attack など） */
  clip(k) { const m = this.C.moves.find(q => q.k === k); return clipOf(this.C, m); }
  /** t0〜t1 の間に 0→1 */
  k(t0, t1) { return clamp((this.t - t0) / (t1 - t0)); }
  /** t0〜t1 の間だけ、山形に 0→1→0。r＝立ち上がり・消えるのにかける割合 */
  on(t0, t1, r = .25) { if (this.t < t0 || this.t > t1) return 0; const k = (this.t - t0) / (t1 - t0); return clamp(Math.min(k / r, (1 - k) / r)); }
  glow(p, r, c, a = 1, add = true, sy = 1) { return this.world.glow(p, r, c, a, add, sy); }
  ring(p, R, w, c, a, o) { return this.world.ring(p, R, w, c, a, o); }
  moon(p, R, ang, sp, w, c, a, o) { return this.world.moon(p, R, ang, sp, w, c, a, o); }
  dash(a, b, w0, w1, c, al, add, z) { return this.world.dash(a, b, w0, w1, c, al, add, z); }
  /** 練習用の的（わら人形）。当たった時にゆれる */
  dummy(x, hits) {
    let tilt = 0, back = 0; for (const [t0, , n = 1, , push = 0] of hits) { const q = this.t - t0; if (q > 0) { back += push * (1 - Math.exp(-q * 6)); tilt += Math.exp(-q * 4.5) * Math.sin(q * 17) * 15 * n * -1; back += Math.exp(-q * 5) * (1 - Math.exp(-q * 60)) * .12 * n; } }
    const a = (90 + tilt) * D, up = [Math.cos(a), Math.sin(a), 0], b = [x + back, 0, 0], at = (h, z = 0) => [b[0] + up[0] * h, up[1] * h, z], w = this.world; const g = w.glow([x + back, .004, 0], .42, "#2a2233", .55, false, .14); if (g) g.renderOrder = -1;
    w.limb([b[0], .02, 0], at(.62), .035, .035, "#7a5b3e"); w.limb([b[0] - .16, .02, 0], [b[0] + .16, .02, 0], .035, .035, "#6a4d34"); w.limb(at(1.16, -.30), at(1.16, .30), .035, .035, "#7a5b3e"); w.egg(at(.98), up, [0, 0, 1], [.22, .36, .19], "#d3b77f"); w.egg(at(1.52), up, [0, 0, 1], [.13, .15, .13], "#d9c08c"); w.torus(at(1.38), up, .08, .022, "#8a4a3a"); w.torus(at(.80), up, .19, .018, "#8a4a3a");
    for (const [r, c] of [[.13, "#efe6d0"], [.09, "#b5473c"], [.045, "#efe6d0"]]) { const m = w.limb(v.add(at(1.02), [-.178 - (.14 - r) * .12, 0, .06]), v.add(at(1.02), [-.190 - (.14 - r) * .12, 0, .06]), r, r, c, { cut: 1, bare: 1 }); void m; }
  }
  /** 当たった印。[秒, 場所, 大きさ, 色] */
  star([t0, p, n = 1, c = "#ffd27a"]) { const k = (this.t - t0) / .26; if (k < 0 || k > 1 || !p) return; const a = 1 - k * k, r = .16 * n * (.55 + ease(k)); this.glow(p, .34 * n * (1 - k * .4), c, .85 * a); const pts = []; for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2, l = i % 2 ? .38 : 1 + .35 * rnd(i + t0 * 9); pts.push([Math.cos(q) * l, Math.sin(q) * l]); } this.world.poly([p[0], p[1], .55], pts, c, .92 * a, false, 7, t0 * 90, r); this.world.poly([p[0], p[1], .56], pts, "#fffdf2", a, false, 8, t0 * 90, r * .58); for (let i = 0; i < 7; i++) { const q = i / 7 * 6.283 + t0, r0 = .16 * n + .34 * n * ease(k), r1 = r0 + .13 * n * a; this.dash([p[0] + Math.cos(q) * r0, p[1] + Math.sin(q) * r0, .5], [p[0] + Math.cos(q) * r1, p[1] + Math.sin(q) * r1, .5], .014 * n, .002, c, a, false, 7); } }
  /** 残像・分身。動き c の τ 秒の姿を、平たい影で描く。dx, dy＝ずらす（舞台のメートル）、z＝奥行き、i＝影の番号（1〜。同時に出す影は、番号を変える）、eye＝光る目の色 */
  ghost(c, τ, { dx = 0, dy = 0, z = -.35, c: col = "#3b3a55", a = .5, i = 1, eye, flip = 1 } = {}) {
    if (a <= .02) return; const C = this.C, P = sample(c, τ), J = joints(P, C), W = J.W, H = C.head ?? 1, s = this.s, o = { flat: 1, a, gh: i }, w = this.world, m = q => [q[0] * s * flip + dx, q[1] * s + dy, q[2] * s * .2 + z], L = (a0, b, r0, r1) => w.limb(m(a0), m(b), r0 * s, r1 * s, col, o);
    for (const k of ["R", "L"]) { const yd = J["yd" + k], an = J["an" + k]; L(J["hj" + k], J["kn" + k], .072, .054); L(J["kn" + k], an, .052, .038); L(v.add(an, [0, -.036, 0]), v.add(v.add(an, yd, .145), [0, -.044, 0]), .042, .032); L(J["sh" + k], J["el" + k], .056, .044); L(J["el" + k], J["ha" + k], .042, .040); }
    L(J.hip, J.chest, .125 * W, .135 * W); L(J.chest, J.neck, .135 * W, .06); w.ball(m(J.head), .132 * H * s, col, o); if (C.hat?.k === "hood") L(v.add(J.head, J.hf, -.05), v.add(v.add(J.head, J.hf, -.17), J.hu, .02), .11, .02); if (C.cape) L(v.add(J.neck, J.cf, -.06), v.add(v.add(J.neck, J.cf, -.30), J.up, -.34), .09, .03);
    if (C.item && !(P.hide > .5)) L(v.add(J.item, J.dir, -.08), v.add(J.item, J.dir, .24), .020, .004); if (C.item2 && !(P.hide2 > .5)) L(v.add(J.item2, J.dir2, -.08), v.add(J.item2, J.dir2, .24), .020, .004); if (eye) for (const k of [-.02, .045]) this.glow(m(v.add(v.add(J.head, J.hf, .11), J.hr, k)), .030, eye, Math.min(1, a * 1.6));
  }
  /** 武器の軌跡。{ y0, y1＝武器のどこからどこまで, x＝刃の側へのずれ, c＝色, n＝長さ（1/160秒の数）, two＝2つ目の持ち物, from/to＝出す時間 } */
  trail(o) {
    for (const q of Array.isArray(o) ? o : [o]) {
      if (q.from !== undefined && (this.t < q.from || this.t > (q.to ?? 99) + .12)) continue; const N = (q.n ?? 16) * 3, dt = 1 / 480, c = this.stage.c, pts = []; let was, peak = 0;
      for (let i = 0; i <= N; i++) { const t = this.t - i * dt; if ((t < 0 && !this.m.loop) || (q.from !== undefined && t < q.from)) break; const S = sample(c, t), J = joints(S, this.C), it = q.two ? J.item2 : J.item, d = q.two ? J.dir2 : J.dir, sd = q.two ? J.side2 : J.side, at = y => this.w(v.add(v.add(it, d, y), sd, q.x ?? 0)), a = at(q.y0), b = at(q.y1); if (was) peak = Math.max(peak, v.len(v.sub(b, was)) / dt); was = b; pts.push([a, b]); }
      if (pts.length < 4) continue; const al = clamp((peak - 4.5) / 7) * (q.a ?? .8); if (al < .04) continue; const n = pts.length - 1;
      for (let s = 0; s < 4; s++) { const P = [], I = [], i0 = Math.floor(n * s / 4), i1 = Math.floor(n * (s + 1) / 4); for (let i = i0; i <= i1; i++) { const k = i / n, [a, b] = pts[i], m = v.lerp(a, b, k * .72); P.push(...m, ...b); if (i < i1) { const z = (i - i0) * 2; I.push(z, z + 1, z + 2, z + 2, z + 1, z + 3); } } this.world.flat(P, I, q.c ?? "#fff6e0", al * (1 - (s + .35) / 4.4) ** 1.2, q.add ?? false, 4); }
    }
  }
  /** 火の玉（たましい・灯火） */
  flame(p, r, c = "#4db8ff", a = 1, seed = 0) { const f = 1 + .10 * Math.sin(this.t * 19 + seed * 5) + .06 * Math.sin(this.t * 31 + seed), lean = .10 * Math.sin(this.t * 9 + seed * 3); this.glow(p, r * 3.0, c, .55 * a); const tear = s => { const q = []; for (let i = 0; i <= 14; i++) { const u = i / 14 * Math.PI * 2, y = -Math.cos(u), x = Math.sin(u) * (y > 0 ? (1 - y) ** .9 * .95 + .06 : 1); q.push([(x + (y > 0 ? lean * y * 2 : 0)) * s, (y > 0 ? y * 1.9 * f : y) * s]); } return q; }; this.world.poly([p[0], p[1], p[2] + .02], tear(1), c, .95 * a, false, 7, 0, r); this.world.poly([p[0], p[1] - r * .15, p[2] + .03], tear(.55), "#e9fbff", a, false, 8, 0, r); }
  /** けむり。ふくらんで消える */
  smoke(p, r, c, a, seed = 0, n = 7) { if (a <= .02) return; for (let i = 0; i < n; i++) { const q = rnd(seed + i) * 6.283, d = rnd(seed + i + 40) * r * .8; this.glow([p[0] + Math.cos(q) * d, p[1] + Math.sin(q) * d * .7 + Math.sin(this.t * 2 + i) * .02, p[2] + (rnd(i + seed) - .5) * .2], r * (.55 + .5 * rnd(seed + i + 9)), i % 3 ? c : mixc(c, "#ffffff", .25), a, false); } }
  /** 粒が集まる（dir −1）・散る（＋1） */
  motes(p, n, r0, r1, k, c, size = .03, seed = 0, a = 1) { for (let i = 0; i < n; i++) { const d = clamp(k * 1.5 - rnd(seed + i) * .5), q = rnd(seed + i + 20) * 6.283 + d * .8, r = (r0 + (r1 - r0) * d) * (.6 + .6 * rnd(seed + i + 7)); if (d <= 0 || d >= 1) continue; this.glow([p[0] + Math.cos(q) * r, p[1] + Math.sin(q) * r, p[2] + .2], size * (1.2 - .5 * d) * 2.2, c, a * Math.sin(d * Math.PI)); } }
  /** 上へのぼる光の粒 */
  rise(x, w, n, h, c, a = 1, seed = 0, sp = .8) { for (let i = 0; i < n; i++) { const k = (this.t * sp * (.6 + .7 * rnd(seed + i)) + rnd(seed + i + 3)) % 1; this.glow([x + (rnd(seed + i + 11) - .5) * w, .05 + k * h, .25], .045, c, a * Math.sin(k * Math.PI)); } }
  /** 光の柱 */
  beam(x, w, h, c, a, y = 0) { if (a <= .02) return; this.world.shaft(x, y, w * 1.7, h * 1.12, c, Math.min(1, a * .80)); this.glow([x, y + .03, .1], w * 1.1, c, a * .7, true, .22); }
  /** 床の輪・魔法陣 */
  circle(x, r, c, a, spin = 0, y = .03) { if (a <= .02) return; const o = { ry: .22 }; this.ring([x, y, .1], r, .022, c, a, o); this.ring([x, y, .1], r * .80, .012, c, a * .8, o); for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283 + spin; this.dash([x + Math.cos(q) * r * .82, y + Math.sin(q) * r * .82 * .22, .1], [x + Math.cos(q) * r * .97, y + Math.sin(q) * r * .97 * .22, .1], .010, .010, c, a, true); } }
  /** 立てた魔法陣（体の前など） */
  seal(p, r, c, a, spin = 0, rx = .42) { if (a <= .02) return; this.glow(p, r * 1.5, c, a * .35); for (const [q, w] of [[1, .030], [.80, .014], [.42, .014]]) this.ring(p, r * q, w, c, a, { rx }); for (let i = 0; i < 12; i++) { const u = i / 12 * 6.283 + spin; this.dash([p[0] + Math.cos(u) * r * .82 * rx, p[1] + Math.sin(u) * r * .82, p[2]], [p[0] + Math.cos(u) * r * .96 * rx, p[1] + Math.sin(u) * r * .96, p[2]], .012, .012, c, a, true); } for (let i = 0; i < 3; i++) { const u = i / 3 * 6.283 - spin * .6, z = u + 2.094; this.dash([p[0] + Math.cos(u) * r * .78 * rx, p[1] + Math.sin(u) * r * .78, p[2]], [p[0] + Math.cos(z) * r * .78 * rx, p[1] + Math.sin(z) * r * .78, p[2]], .010, .010, c, a * .9, true); } }
  /** 時計（時を読む・巻きもどす） */
  clock(p, r, c, a, hour, minute, rx = 1) { if (a <= .02) return; this.glow(p, r * 1.35, c, a * .35, false); const o = { rx, add: false }; this.ring(p, r, .035, c, a, o); this.ring(p, r * .99, .010, "#ffffff", a, o); this.ring(p, r * .84, .012, c, a * .9, o); for (let i = 0; i < 12; i++) { const u = i / 12 * 6.283, l = i % 3 ? .74 : .62; this.dash([p[0] + Math.cos(u) * r * l * rx, p[1] + Math.sin(u) * r * l, p[2]], [p[0] + Math.cos(u) * r * .82 * rx, p[1] + Math.sin(u) * r * .82, p[2]], .014, .014, i % 3 ? c : "#ffffff", a, false); } for (const [q, l, w] of [[hour, .45, .026], [minute, .68, .018]]) { const u = (90 - q) * D; this.dash(p, [p[0] + Math.cos(u) * r * l * rx, p[1] + Math.sin(u) * r * l, p[2]], w, w * .5, "#ffffff", a, false, 7); } }
  /** 音符 */
  note(p, s, c, a, tilt = 0) { if (a <= .02) return; this.glow(p, s * 1.6, c, a * .5); const w = this.world, q = 12 * Math.sin(tilt); w.poly(p, Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * 6.283) * .34, Math.sin(i / 12 * 6.283) * .24]), c, a, false, 7, q + 20, s); const t = [p[0] + s * .30, p[1] + s * .05, p[2]]; this.dash(t, [t[0] + s * .05, t[1] + s * 1.1, p[2]], s * .05, s * .05, c, a, false, 7); this.dash([t[0] + s * .05, t[1] + s * 1.1, p[2]], [t[0] + s * .42, t[1] + s * .75, p[2]], s * .12, s * .04, c, a, false, 7); }
  /** 小さな星 */
  twinkle(p, s, c, a, rot = 0) { if (a <= .02) return; this.glow(p, s * 1.7, c, a * .6); const q = []; for (let i = 0; i < 10; i++) { const u = i / 10 * 6.283 + 1.571, l = i % 2 ? .42 : 1; q.push([Math.cos(u) * l, Math.sin(u) * l]); } this.world.poly(p, q, c, a, false, 7, rot, s); }
  /** コイン（回って見える） */
  coin(p, r, spin, a = 1) { const sx = Math.max(.14, Math.abs(Math.cos(spin))); if (a < .98) { if (a > .02) this.ring(p, r, r, "#f2c34d", a, { rx: sx, add: false, z: 7 }); return; } const w = this.world; w.put(p, [Math.sin(spin), 0, Math.cos(spin)], [0, 1, 0], q => { q.limb([0, -.010, 0], [0, .010, 0], r, r, "#f2c34d", { cut: 1, w: .007 }); q.limb([0, -.012, 0], [0, .012, 0], r * .68, r * .68, "#ffe08a", { cut: 1, bare: 1 }); }); }
  /** 札1枚。ang＝画面の中の向き、flip＝裏返り（ラジアン） */
  card(p, s, ang, flip = 0, c, mark) { this.world.put(p, [Math.cos(ang * D), Math.sin(ang * D), 0], [-Math.sin(ang * D) * Math.cos(flip), Math.cos(ang * D) * Math.cos(flip), Math.sin(flip)], q => card(q, s, c, mark)); }
  item(name, p, k, f, s = 1) { this.world.put(p, k, f, ITEMS[name], s); }
  /** 敵の攻撃（赤い光の刃）。t0 に出て、t1 に p に当たる */
  foe(t0, t1, p, o = {}) { const from = o.from ?? [2.1, 1.35, .25], k = this.k(t0, t1), c = o.c ?? "#ff6a4a"; if (this.t < t0 || this.t > t1 + (o.stay ?? 0)) return; const e = k * k * (3 - 2 * k) * .4 + k * .6, q = v.lerp(from, p, e), a = clamp(k * 6); this.glow(q, .26, c, .8 * a); this.moon([q[0] + .20, q[1], .3], .30, 180, 130, .11, c, a, { add: false }); this.moon([q[0] + .20, q[1], .31], .27, 180, 100, .05, "#fff0dc", a, { add: false, z: 7 }); this.dash([q[0] + .10, q[1], .29], [q[0] + .62, q[1] + .04, .29], .05, .002, c, .45 * a); }
  /** 仲間（見えない人の代わりの、うすい影） */
  friend(x, h, a = .5, c = "#d9d2e6") { const w = this.world, o = { flat: 1, a }; w.limb([x, .10, -.3], [x, h * .62, -.3], h * .085, h * .12, c, o); w.ball([x, h * .86, -.3], h * .085, c, o); }
  /** よみがえる光：床の輪・光の柱・のぼる粒。x＝場所 */
  revive(t0, t1, c = "#ffe9a8", x = 0) { const a = this.on(t0, t1, .3); if (a <= 0) return; this.circle(x, .62, c, a * .8, this.t * 1.5); this.beam(x, .95, 2.4, c, a * .50); this.rise(x, 1.0, 16, 1.7, c, a, 3, 1.1); }
  /** 体のまわりの気（オーラ）。下から上へゆらめく */
  aura(c, a, w = .62, h = 1.75, x = 0) { if (a <= .02) return; for (let i = 0; i < 9; i++) { const k = (this.t * 1.7 + rnd(i)) % 1, y = .10 + k * h; this.glow([x + (rnd(i + 5) - .5) * w * (1 - k * .5) + Math.sin(this.t * 7 + i) * .03, y, -.25], .28 * (1 - k * .55), c, a * .60 * Math.sin(k * Math.PI), false); } this.glow([x, h * .5, -.3], h * .58, c, a * .42, false, 1.1); }
  /** 広がる輪（衝撃波）。t0＝出る秒、d＝消えるまで、ry＝つぶし（床なら .22） */
  shock(t0, d, p, R, c, ry = 1, rx = 1) { const k = this.k(t0, t0 + d); if (k <= 0 || k >= 1) return; const e = 1 - (1 - k) ** 2.2; this.ring(p, R * e, R * .20 * (1 - k) + .015, c, (1 - k) * .9, { ry, rx, add: false }); this.ring(p, R * e * .97, R * .06 * (1 - k) + .006, "#ffffff", (1 - k) * .8, { ry, rx, add: false }); }
  /** 床のほこり。x＝場所、n＝大きさ */
  dust(t0, x, n = 1, c = "#cfc3cf") { const k = this.k(t0, t0 + .55); if (k <= 0 || k >= 1) return; for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, u = (.12 + .5 * rnd(i + t0 * 7)) * n * (1 - (1 - k) ** 2); this.glow([x + s * u, .05 + .16 * n * k * rnd(i + 5), .3], (.07 + .10 * k) * n, c, (1 - k) * .65, false); } }
  /** 床のひび割れ */
  crack(t0, x, n = 1, c = "#241a26") { const k = this.k(t0, t0 + .10), a = 1 - this.k(t0 + .7, t0 + 1.2); if (k <= 0 || a <= 0) return; for (let i = 0; i < 7; i++) { let p = [x, .012, .2]; const d = (i / 7 * 2 - 1) * 1.0 + (rnd(i + 3) - .5) * .2; for (let j = 0; j < 3; j++) { const q = [p[0] + d * .17 * n * k + (rnd(i * 3 + j) - .5) * .07, p[1] - (.018 + .03 * rnd(i + j * 5)) * k * (j % 2 ? .3 : 1), .2]; this.dash(p, q, .012 * n * (1 - j * .28), .010 * n * (1 - (j + 1) * .3), c, a * .9, false, 2); p = q; } } }
  /** 長い布・包帯。pts＝通り道、w＝太さ（数か、0〜1 の関数） */
  ribbon(pts, w, c, o = {}) { const n = pts.length; this.world.cloth(pts.map((q, i) => { const t = v.norm(v.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])), m = v.norm([-t[1], t[0], .2]), ww = typeof w === "function" ? w(i / (n - 1)) : w; return [v.add(q, m, ww), v.add(q, m, -ww)]; }), c, { w: .007, ...o }); }
  /** 風のうず。p＝まん中、r＝大きさ */
  swirl(p, r, c, a, sp = 9, n = 5) { if (a <= .02) return; this.glow(p, r * 1.25, c, a * .35); for (let i = 0; i < n; i++) { const q = r * (.35 + .65 * (i + 1) / n), s = (this.t * sp * (i % 2 ? 1 : .8) + i * 1.7) * 57.3; this.ring(p, q, .030 * (1 - i / n * .5), c, a * .9, { from: -s, to: -s + 150 + 40 * rnd(i), add: false, ry: .82 + .18 * rnd(i + 3), tilt: i * 36 }); } }
  /** 大きな光の盾。pts＝形（上が＋y）、p＝まん中、s＝大きさ、rx＝横につぶす */
  wall(p, pts, s, c, a, rx = .45) { if (a <= .02) return; const q = pts.map(([x, y]) => [x * rx, y]); this.glow(p, s * 1.25, c, a * .30, false, 1.1); this.world.poly(p, q, c, a * .42, false, 3, 0, s); this.world.poly(p, q.map(([x, y]) => [x * .78, y * .84]), "#ffffff", a * .22, false, 3, 0, s); for (const [k, w] of [[1, .030], [.86, .012]]) q.forEach((u, i) => { const z = q[(i + 1) % q.length]; this.dash([p[0] + u[0] * s * k, p[1] + u[1] * s * k, p[2] + .02], [p[0] + z[0] * s * k, p[1] + z[1] * s * k, p[2] + .02], w, w, "#ffffff", a * .95, false); }); }
  /** 飛んでいく弧（衝撃・斬撃）。from→to、t0→t1 */
  wave(t0, t1, from, to, R, c, w = .14, n = 1) { for (let i = 0; i < n; i++) { const k = this.k(t0 + i * .05, t1 + i * .05); if (k <= 0 || k >= 1) continue; const p = v.lerp(from, to, k), a = clamp((1 - k) * 5) * (1 - i * .28); this.moon([p[0] - R * .7, p[1], p[2] ?? .4], R * (.7 + .3 * k), 0, 130, w, c, a, { add: false }); this.moon([p[0] - R * .72, p[1], (p[2] ?? .4) + .01], R * (.66 + .3 * k), 0, 105, w * .45, "#ffffff", a * .9, { add: false, z: 7 }); this.glow([p[0], p[1], .3], R * .8, c, a * .5); } }
  /** 子狼。x, y＝足もと、d＝向き（1＝右）、run＝走る速さの進み（0〜1で1周）、sit＝すわる、nod＝頭を下げる、wag＝しっぽ */
  pup(x, y, { d = 1, run = null, sit = 0, nod = 0, wag = 0, z = .45, s = 1 } = {}) {
    const w = this.world, c = "#8794a6", c2 = "#ece8df", P = (u, h, q = 0) => [x + u * d * s, y + h * s, z + q * s], o = { w: .008 }, hip = P(-.13, .21 - .09 * sit), sh = P(.10 - .04 * sit, .23 + .10 * sit), g = w.glow([x, .004, .1], .30 * s, "#2a2233", .5 * clamp(1 - y), false, .14); if (g) g.renderOrder = -1;
    for (const i of [1, 3, 0, 2]) { const fr = i < 2, q = i % 2 ? -.05 : .05, ph = (run ?? 0) * 6.283 + (fr ? 0 : 2.4) + (i % 2) * .7, sw = run === null ? 0 : Math.sin(ph) * .12, up = run === null ? 0 : Math.max(0, Math.cos(ph)) * .06, b = fr ? sh : hip, ft = P((fr ? .11 - .02 * sit : -.13 + .10 * sit) + sw, .025 + up, q); w.limb([b[0], b[1] - .03 * s, z + q * s], ft, .034 * s, .025 * s, i % 2 ? "#6d7a8c" : c, o); w.ball(v.add(ft, [.012 * d * s, 0, 0]), .029 * s, c2, o); }
    w.sweep([P(-.19, .23 - .08 * sit), P(-.29, .30 - .10 * sit + wag * .05, wag * .05), P(-.34, .42 - .08 * sit + wag * .06, wag * .08)], [.034 * s, .056 * s, .012 * s], c, o); w.limb(hip, sh, .088 * s, .098 * s, c, o); w.ball(v.add(sh, [.03 * d * s, -.035 * s, .02 * s]), .072 * s, c2, { bare: 1 });
    const h = P(.19 - .05 * sit, .40 + .12 * sit - nod * .16), q = (u, k, m = 0) => [h[0] + u * d * s, h[1] + k * s, h[2] + m * s]; for (const m of [-.055, .055]) { w.spike(q(-.025, .055, m), [-.25 * d, 1, m * 4], .135 * s, .050 * s, m > 0 ? c : "#6d7a8c", o); if (m > 0) w.spike(q(-.015, .070, m + .022), [-.25 * d, 1, m * 4], .085 * s, .026 * s, "#e3b9ae", { bare: 1 }); } w.ball(h, .102 * s, c, o); w.limb(q(.05, -.030), q(.125, -.040), .052 * s, .036 * s, c2, o); w.ball(q(.160, -.028), .019 * s, INK, { bare: 1 }); w.ball(q(.055, .024, .082), .017 * s, "#2b3b55", { bare: 1 }); w.ball(q(.062, .031, .096), .006 * s, "#ffffff", { bare: 1 }); w.ball(q(-.02, .078, .055), .012 * s, c, { bare: 1 });
  }
  /** 紙ふぶき。広がって、ひらひら落ちる */
  confetti(t0, d, p, R, n = 26, fall = .6, seed = 0) { const k = this.k(t0, t0 + d); if (k <= 0 || k >= 1) return; const C = ["#e2574c", "#f2c34d", "#4a9a5a", "#4f86c6", "#f3eee2", "#c86ab0"]; for (let i = 0; i < n; i++) { const a = rnd(seed + i) * 6.283, e = 1 - (1 - k) ** 2.4, r = R * (.3 + .8 * rnd(seed + i + 7)) * e, x = p[0] + Math.cos(a) * r + Math.sin(this.t * 6 + i) * .03, y = p[1] + Math.sin(a) * r * .8 - fall * k * k * (.6 + .7 * rnd(i + 3)); if (y < .02) continue; const q = .024, sx = Math.cos(this.t * 11 + i * 2); this.world.poly([x, y, .55], [[-q * sx, -q * .7], [q * sx, -q * .7], [q * sx, q * .7], [-q * sx, q * .7]], C[i % 6], clamp((1 - k) * 3), false, 7, i * 37 + this.t * 200); } }
  /** 四つ葉（幸運の印） */
  clover(p, s, a, rot = 0, c = "#57b56a") { if (a <= .02) return; this.glow(p, s * 1.6, "#ffe08a", a * .7, false); const q = []; for (let i = 0; i < 48; i++) { const u = i / 48 * 6.283, r = .30 + .72 * Math.abs(Math.sin(u * 2)) ** .55; q.push([Math.cos(u) * r, Math.sin(u) * r]); } this.dash([p[0], p[1], p[2]], [p[0] + s * .35, p[1] - s * 1.35, p[2]], s * .09, s * .05, c, a, false, 6); this.world.poly(p, q, c, a, false, 7, rot, s); this.world.poly([p[0], p[1], p[2] + .01], q, "#c9f0b8", a * .7, false, 8, rot, s * .52); }
  /** 飛んでいく物の通り道。a→b、h＝山の高さ */
  arc(a, b, h, k) { const m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h, ((a[2] ?? .4) + (b[2] ?? .4)) / 2]; return v.lerp(v.lerp(a, m, k), v.lerp(m, b, k), k); }
  /** 頭の前・上・右で書いた場所（体の座標） */
  headAt(x, y, z) { const J = this.J, H = this.C.head ?? 1; return v.add(v.add(v.add(J.head, J.hf, x * H), J.hu, y * H), J.hr, z * H); }
  /** t 秒のときの、クロエの水晶玉の場所 */
  stageAt(t) { const P = sample(this.stage.c, Math.max(0, t)), J = joints(P, this.C); return this.w(v.add(J.haR, P.orb ?? [0, 0, 0])); }
  /** くり返す動きで、1周でつながる角度・回数にする。sp＝速さ */
  spin(sp) { const L = this.m.loop ? this.stage.c.len : 0; return L ? this.t * Math.PI * 2 * Math.max(1, Math.round(sp * L / Math.PI / 2)) / L : this.t * sp; }
  cyc(rate) { const L = this.m.loop ? this.stage.c.len : 0; return L ? this.t * Math.max(1, Math.round(rate * L)) / L : this.t * rate; }
  /** 口からひびく、ほえ声の輪（前へ広がる弧） */
  roar(t0, p, c, n = 3, R = 1.1, ang = 20) { for (let i = 0; i < n; i++) { const k = this.k(t0 + i * .11, t0 + i * .11 + .42); if (k <= 0 || k >= 1) continue; const r = .16 + R * (1 - (1 - k) ** 1.8); this.moon([p[0], p[1], .45], r, ang, 100, .09 * (1 - k * .5), c, (1 - k) * .95, { add: false }); this.moon([p[0], p[1], .46], r * .985, ang, 86, .03 * (1 - k * .5), "#ffffff", (1 - k) * .9, { add: false, z: 7 }); } }
  /** 斬った線。a→b に、すっと光って消える */
  cut(t0, a, b, w = .05, c = "#ffffff", d = .30) { const k = this.k(t0, t0 + d); if (k <= 0 || k >= 1) return; const e = clamp(k * 5), s = clamp((k - .2) * 1.25), p0 = v.lerp(a, b, s * .9), p1 = v.lerp(a, b, e), m = v.lerp(p0, p1, .5); this.dash(m, p0, w * (1 - k), 0, c, .98, false, 8); this.dash(m, p1, w * (1 - k), 0, c, .98, false, 8); }
  void() { void INK; void GOLD; }
}
