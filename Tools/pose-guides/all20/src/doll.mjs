// マネキン1体を描く。骨（body.mjs）の上に、決まった立ち絵の色・服・持ち物を付ける。ゆれる物は soft.mjs にまかせる
import { D, LEN, v, clamp, clip, clipOf, dirOf, joints, sample, smooth } from "./body.mjs";
import { Pen, T, INK, shade, mixc } from "./pen.mjs";
import { ITEMS, card, GOLD } from "./items.mjs";
import { Chain, Sheet, Swing } from "./soft.mjs";
import { FX, deep } from "./fx.mjs";
import { skeleton } from "./bones.mjs";

const legAt = (J, s, k) => k < .5 ? v.lerp(J["hj" + s], J["kn" + s], k * 2) : v.lerp(J["kn" + s], J["an" + s], k * 2 - 1);
const mid = (a, b) => v.lerp(a, b, .5);
/** 顔の前・上・本人の右 で書いた場所 */
export const headAt = (J, H, x, y, z) => v.add(v.add(v.add(J.head, J.hf, x * H), J.hu, y * H), J.hr, z * H);
const headDir = (J, x, y, z) => v.add(v.add(v.mul(J.hf, x), J.hu, y), J.hr, z);
const bodyAt = (J, o, f, u, r) => v.add(v.add(v.add(o, J.cf, f), J.up, u), J.cr, r), bodyDir = (J, f, u, r) => v.add(v.add(v.mul(J.cf, f), J.up, u), J.cr, r);

/** すそ・外套の、目標の形。o：len 長さ（1＝足首まで）, r 太さ, flare すその広がり, open 前の開き（ラジアン）, sway 後ろへの流れ */
function skirtShape(J, P, o) {
  const R = 10, N = 26, rows = [], fl = (o.flare ?? .06) * (P.fl ?? 1), op = o.open ? Math.min(3.4, o.open + (P.op ?? 0)) : 0;
  for (let i = 0; i < R; i++) {
    const k = i / (R - 1), a = legAt(J, "R", k * o.len), b = legAt(J, "L", k * o.len), nx = mid(legAt(J, "R", Math.min(1, k * o.len + .08)), legAt(J, "L", Math.min(1, k * o.len + .08))); let m = mid(a, b), t = v.sub(nx, m); if (v.len(t) < 1e-4) t = [0, -1, 0]; t = v.norm(v.lerp(v.norm(t), [0, -1, 0], .45));
    m = v.add(m, [-(o.sway ?? .05) * k * k, 0, 0]); if (k < .15) m = v.add(m, J.up, .11 * (1 - k / .15));
    let ax = v.perp(v.sub(a, b), t); const w = v.len(ax) / 2; ax = w < 2e-3 ? v.perp(J.pr, t) : ax; ax = v.norm(ax); const az = v.norm(v.cross(ax, t)), r = (o.r ?? .13) + fl * k, front = Math.atan2(v.dot(J.pf, az), v.dot(J.pf, ax)), gap = op * Math.min(1, .35 + k), ring = [];
    for (let j = 0; j < N; j++) { const q = op ? front + gap / 2 + (Math.PI * 2 - gap) * j / (N - 1) : front + Math.PI * 2 * j / N, rag = o.rag && i === R - 1 ? (j % 2 ? .05 : -.03) * o.rag : 0, p = v.add(v.add(v.add(m, ax, Math.cos(q) * (r + w * .92)), az, Math.sin(q) * r), t, rag); p[1] = Math.max(.012, p[1]); ring.push(p); }
    rows.push(ring);
  }
  return rows;
}
/** 背中の布（マント・肩かけ）の、目標の形 */
function capeShape(J, P, o) {
  const R = 10, N = 11, rows = [], down = v.norm(v.lerp([0, -1, 0], v.mul(J.up, -1), .4)), w0 = o.w ?? .2, front = o.front ?? .10;
  for (let i = 0; i < R; i++) { const k = i / (R - 1), c = v.add(v.add(v.add(J.neck, J.cf, -.05 - .10 * Math.min(1, k * 3)), down, -.02 + (o.len ?? .8) * k), [-1, 0, 0], ((o.sway ?? .15) + (P.cs ?? 0)) * k * k), w = w0 * (.72 + .5 * k), r = []; for (let j = 0; j < N; j++) { const u = j / (N - 1) * 2 - 1, q = v.add(v.add(c, J.cr, u * w), J.cf, u * u * front * (1.5 - k) + Math.sin(u * 6 + k * 2) * .018 * k); if (o.rag && i === R - 1) q[1] += (j % 2 ? .05 : -.04) * o.rag; q[1] = Math.max(.012, q[1]); r.push(q); } rows.push(r); }
  return rows;
}

export class Doll {
  constructor(C) { this.C = C; this.reset(); }
  reset() { const C = this.C; this.sheets = []; if (C.coat) this.sheets.push({ o: C.coat, f: skirtShape, s: new Sheet({ w1: 9, ...C.coat.soft }), legs: 1 }); if (C.under) this.sheets.push({ o: C.under, f: skirtShape, s: new Sheet({ w1: 13, max: .3 }), legs: 1 }); if (C.cape) this.sheets.push({ o: C.cape, f: capeShape, s: new Sheet({ w1: 7, max: .7, ...C.cape.soft }) }); this.chains = (C.chains ?? []).map(o => ({ o, s: new Chain(o.n ?? 12, o.len, o) })); this.swing = {}; this.sv = { R: [0, -1, 0], L: [0, -1, 0] }; this.was = null; }
  caps(J) { const W = J.W, q = []; for (const s of ["R", "L"]) { q.push([J["hj" + s], J["kn" + s], .070 * W ** .5], [J["kn" + s], J["an" + s], .052]); } return q; }
  body(J) { const W = J.W, H = this.C.head ?? 1; return [[J.hip, J.neck, .115 * W], [J.head, v.add(J.head, J.hu, .04), .115 * H], [J.shR, J.shL, .075 * W]]; }
  root(J, o) { const H = this.C.head ?? 1; if (o.at === "head") return [headAt(J, H, ...o.off), headDir(J, ...o.dir)]; if (o.at === "neck") return [bodyAt(J, J.neck, ...o.off), bodyDir(J, ...o.dir)]; if (o.at === "waist") return [v.add(v.add(v.add(J.hip, J.pf, o.off[0]), J.up, o.off[1]), J.pr, o.off[2]), v.add(v.add(v.mul(J.pf, o.dir[0]), J.up, o.dir[1]), J.pr, o.dir[2])]; const p = J[o.at], q = o.at.slice(-1), e = J["el" + q], d = v.norm(v.sub(p, e)); return [v.add(v.add(p, d, o.off[0]), [0, 1, 0], o.off[1]), v.add(v.mul(d, o.dir[0]), [0, 1, 0], o.dir[1])]; }
  /** ゆれる物を、dt 秒だけ進める */
  step(J, P, dt, t, L) {
    const legs = this.caps(J), body = this.body(J); for (const s of this.sheets) s.s.step(dt, s.f(J, P, s.o), s.legs ? legs : [], t);
    for (const c of this.chains) { const [r, d] = this.root(J, c.o); if (c.s.o.windBase === undefined) c.s.o.windBase = c.s.o.wind; c.s.o.wind = c.s.o.windBase * (P.wind ?? 1); c.s.step(dt, r, d, c.o.free ? [] : body, t, L, c.o.behind === undefined ? null : { p: J.head, n: J.hf, d: c.o.behind }); }
    for (const k of ["R", "L"]) { const h = J["ha" + k], q = this.was ? v.mul(v.sub(h, this.was["ha" + k]), 1 / dt) : [0, 0, 0], want = v.norm(v.add([0, -1, 0], q, -.35)); this.sv[k] = v.lerp(this.sv[k], want, clamp(dt * 11)); }
    for (const [k, len] of Object.entries(this.C.swing ?? {})) { const s = this.swing[k] ??= new Swing(len); s.step(dt, J["ha" + k]); }
    this.was = J;
  }
  /** 絵にする。p＝ペン、robe＝1 なら、中身のない服だけ */
  draw(p, J, P, F, robe = 0) {
    const C = this.C, W = J.W, H = C.head ?? 1, far = (c, s) => s === "L" ? shade(c, .78) : c, bulk = (.8 + .2 * W) * (C.armor ? 1.22 : 1), ghost = {};
    // 足
    if (!robe) for (const s of ["R", "L"]) {
      const hj = J["hj" + s], kn = J["kn" + s], an = J["an" + s], yd = J["yd" + s], toe = J["toe" + s], c = far(C.legs, s), sh = far(C.shin ?? C.legs, s), bt = far(C.boots, s); p.limb(hj, kn, .070 * bulk * W ** .4, .052 * bulk, c); p.limb(kn, an, .051 * bulk, .036 * bulk, C.boot === "high" ? c : sh); if (C.armor) p.ball(kn, .064 * bulk, far(C.top, s));
      if (C.boot === "high") p.limb(v.lerp(kn, an, .18), an, .058 * bulk, .042 * bulk, bt); if (C.boot === "mid") p.limb(v.lerp(kn, an, .52), an, .046 * bulk, .042 * bulk, bt);
      const td = v.add(v.mul(yd, Math.cos(toe * D)), [0, 1, 0], -Math.sin(toe * D)), heel = v.add(v.add(an, td, -.035), [0, 1, 0], -.036), tip = v.add(v.add(an, td, .145), [0, 1, 0], -.044);
      if (C.feet) { p.limb(heel, tip, .032, .024, far(C.feet, s)); if (C.sole) p.limb(v.add(heel, [0, -1, 0], .026), v.add(v.add(tip, td, .02), [0, -1, 0], .012), .016, .016, far(C.sole, s)); } else p.limb(heel, tip, .042 * bulk, .034 * bulk, bt);
      if (C.wrapLeg) for (const k of [.25, .45, .65, .85]) p.limb(v.lerp(kn, an, k - .02), v.lerp(kn, an, k + .02), .055 - k * .010, .055 - k * .010, far(C.wrapLeg, s), { w: .004, cut: 1 });
      if (C.bangle) p.torus(v.add(an, [0, 1, 0], .02), v.sub(kn, an), .042, .010, C.bangle, { w: .004 });
    }
    // 胴
    const bc = C.belly ?? C.top, dp = .6 + .4 * W; if (!robe) { p.egg(v.add(J.hip, J.up, .02), J.up, J.pr, [.128 * W, .115, .108 * dp], C.coat || C.under ? bc : C.legs === C.top ? C.top : C.belly ?? C.legs); p.limb(v.add(J.hip, J.up, .06), v.add(J.chest, J.up, -.05), .098 * W, .112 * W, bc); p.egg(J.chest, J.up, J.cr, [.158 * W, .185, .112 * (.55 + .45 * W)], C.top); p.limb(v.add(J.neck, J.up, -.04), v.add(J.neck, J.up, .06), .042, .040, C.neck ?? C.skin); }
    if (C.vest) p.egg(v.add(J.chest, J.cf, .018), J.up, J.cr, [.105 * W, .165, .108 * (.55 + .45 * W)], C.vest, { w: .005 });
    // すそ・外套・マント
    for (const s of this.sheets) { const o = s.o, rows = s.s.p; if (!rows || (P.nocape > .5 && !s.legs)) continue; if (o.lining) p.cloth(rows.map(r => r.map(q => v.lerp(q, v.add(J.hip, [0, -.4, 0]), .02))), o.lining, { closed: !o.open && s.legs, w: .004 }); p.cloth(rows, o.c, { closed: !o.open && s.legs }); if (o.edge) { const r = rows.slice(-2), m = r[1].map((q, j) => v.lerp(r[0][j], q, .35)); p.cloth([m, r[1].map(q => v.add(q, [0, -.004, .004]))].map(l => l.map(q => { const c = v.sub(q, [J.hip[0], q[1], J.hip[2]]); return v.add(q, v.norm(c), .008); })), o.edge, { closed: !o.open && s.legs, bare: 1 }); } if (o.stripe && s.legs) { const j = Math.round(rows[0].length * .25), a = rows.map(r => v.add(r[j], [0, 0, .012])), b = rows.map(r => v.add(r[j + 2], [0, 0, .012])); p.cloth(a.map((q, i) => [q, b[i]]), o.stripe, { bare: 1 }); } }
    if (C.belt) { const m = p.torus(v.add(J.hip, J.up, .10), J.up, 1, .22, C.belt); m.scale.set(.122 * W, .112 * dp, .12); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...[J.pr, v.cross(J.up, J.pr), J.up].map(q => new T.Vector3(...q)))); }
    if (C.jacket) { const rows = []; for (let i = 0; i <= 8; i++) { const k = i / 8, m = v.lerp(v.add(J.neck, J.up, -.01), v.add(J.hip, J.up, C.coat ? .0 : -.10), k), a = .085 + (.165 * W - .02) * Math.min(1, k * 4), b = .078 + (.055 * W) * Math.min(1, k * 4), r = []; for (let j = 0; j < 22; j++) { const q = (C.gap ?? .5) + (Math.PI * 2 - (C.gap ?? .5) * 2) * j / 21; r.push(v.add(v.add(m, J.cf, Math.cos(q) * b * 1.10), J.cr, Math.sin(q) * a * 1.08)); } rows.push(r); } p.cloth(rows, C.jacket); }
    if (C.strap) p.sweep([.0, .25, .5, .75, 1].map(k => v.add(v.add(v.lerp(v.add(J.shL, J.up, .03), v.add(v.add(J.hip, J.up, .08), J.cr, .13 * W), k), J.cf, .118 * Math.sin(k * Math.PI) * (.55 + .45 * W) + .02), J.cr, 0)), .014, C.strap, { w: .005 });
    // 腕
    if (!robe) for (const s of ["L", "R"]) {
      const sh = J["sh" + s], el = J["el" + s], ha = J["ha" + s], f = (.75 + .25 * W) * (C.armor ? 1.22 : 1), wr = v.add(ha, v.norm(v.sub(ha, el)), -.05), sl = far(C.sleeve ?? C.jacket ?? C.top, s), sk = far(C.skin, s), k = s === "R" ? 1 : -1;
      p.limb(sh, el, .056 * f * W ** .4, .044 * f, C.bare ? sk : sl); p.limb(el, wr, .042 * f, .031 * f, C.arm ? far(C.arm, s) : C.bare ? sk : sl);
      if (C.wide) { const d = v.sub(wr, el), l = v.len(d), ax = v.norm(d), u0 = v.perp(this.sv[s], ax), u = v.len(u0) < .1 ? v.norm(v.perp([0, -1, .1], ax)) : v.norm(u0), w = v.cross(ax, u), a = v.lerp(el, wr, -.10), rows = []; for (let i = 0; i <= 6; i++) { const q = i / 6, m = v.add(v.add(a, ax, l * 1.04 * q), u, C.wide * .85 * q), r = .058 + C.wide * q, ring = []; for (let j = 0; j < 16; j++) { const g = j / 16 * Math.PI * 2; ring.push(v.add(v.add(m, u, Math.cos(g) * r), w, Math.sin(g) * (.056 + .02 * q))); } rows.push(ring); } p.cloth(rows, sl, { closed: 1 }); if (C.cuff) { const r = rows.slice(-2).map((q, i) => i ? q : q.map((x, j) => v.lerp(x, rows[6][j], .35))), c = v.add(v.add(a, ax, l * 1.04), u, C.wide * .85); p.cloth(r.map(q => q.map(x => v.add(x, v.norm(v.perp(v.sub(x, c), ax)), .007))), far(C.cuff, s), { closed: 1, bare: 1 }); } }
      if (C.wrapArm) for (const q of [.12, .34, .56, .78, .96]) p.limb(v.lerp(el, wr, q - .025), v.lerp(el, wr, q + .025), .047 * f - q * .010, .047 * f - q * .010, far(C.wrapArm, s), { w: .004, cut: 1 });
      if (C.cuffs) p.limb(v.lerp(el, wr, .72), v.lerp(el, wr, .98), .044 * f, .048 * f, far(C.cuffs, s), { cut: 1 });
      if (C.pad) p.egg(v.add(sh, J.up, .02), J.up, J.cr, [.100 * W, .088 * W, .100 * W], far(C.pad, s));
      const hc = far(C.glove ?? C.skin, s), hr = .044 * (.8 + .2 * W), op = P["op" + s] ?? 0; if (op > .25) { const d = v.norm(v.sub(ha, el)), n = v.norm(v.perp([0, 1, .2], d)); p.ball(ha, hr * .86, hc); for (const q of [-1, 0, 1]) p.limb(ha, v.add(v.add(ha, d, .085), n, q * .045), .015, .011, hc, { w: .006 }); } else p.ball(ha, hr, hc);
      if (P["pt" + s] > .4) { const d = P["pd" + s] ? v.norm(P["pd" + s]) : v.norm(v.sub(ha, el)); p.limb(ha, v.add(ha, d, .10), .016, .012, hc, { w: .006 }); if (P["pt" + s] > 1.4) p.limb(ha, v.add(v.add(ha, d, .10), [d[1], -d[0], 0], -.03), .015, .012, hc, { w: .006 }); } void k;
    }
    this.neckwear(p, J, P); if (robe) { this.hat(p, J, { empty: 1 }, H, (x, y, z) => headAt(J, H, x, y, z), (x, y, z) => headDir(J, x, y, z)); return; } this.head(p, J, P, H); this.ribbons(p); this.gear(p, J, P, F, ghost);
  }
  neckwear(p, J) {
    const C = this.C, W = J.W, n = v.add(J.neck, J.up, .01);
    if (C.collar === "fur") { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, q = v.add(v.add(v.add(n, J.up, -.02), J.cf, Math.cos(a) * .135), J.cr, Math.sin(a) * .20 * W ** .5); p.ball(q, .062, i % 2 ? C.furC : shade(C.furC, .86), { w: .007 }); } }
    if (C.collar === "fluff") for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; p.ball(v.add(v.add(n, J.cf, Math.cos(a) * .085), J.cr, Math.sin(a) * .10), .046, "#f3efe6", { w: .006 }); }
    if (C.collar === "scarf") { p.torus(v.add(n, J.up, .03), v.add(J.up, J.cf, .15), .088, .046, C.scarfC); }
    if (C.collar === "frill") { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; p.ball(v.add(v.add(v.add(n, J.up, .01), J.cf, Math.cos(a) * .085), J.cr, Math.sin(a) * .095), .040, "#f4efe4", { w: .005 }); } p.torus(v.add(n, J.up, .05), J.up, .070, .030, C.scarfC); p.egg(v.add(v.add(J.chest, J.cf, .10), J.up, .06), J.up, J.cr, [.05, .11, .04], "#f4efe4", { w: .006 }); }
    if (C.collar === "up") p.torus(v.add(n, J.up, .02), J.up, .075, .030, C.jacket ?? C.top);
    if (C.collar === "hood") p.egg(v.add(v.add(J.neck, J.cf, -.09), J.up, .02), J.up, J.cr, [.15, .08, .09], C.hoodC);
  }
  ribbons(p) { for (const c of this.chains) { const o = c.o, P = c.s.p; if (!P) continue; const n = P.length; if (o.w) { const rows = P.map((q, i) => { const t = v.norm(v.sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), k = i / (n - 1), w = (o.w * (1 - (o.taper ?? 0) * k)) * (.75 + .25 * Math.cos(k * 7)), m = v.norm([-t[1], t[0], .25]); return [v.add(q, m, w), v.add(q, m, -w)]; }); p.cloth(rows, o.c, { w: .008 }); if (o.c2) p.cloth(rows.slice(-3), o.c2, { bare: 1 }); } else { const r0 = o.r0 ?? .05, r1 = o.r1 ?? .012; p.sweep(P, P.map((_, i) => { const k = i / (n - 1); return (r0 + (r1 - r0) * k ** (o.pow ?? 1)) * (o.braid ? 1 + .16 * Math.cos(i * 3.14) : 1); }), o.c, { w: .008 }); if (o.tie) { const i = o.tieAt ?? 1; p.ball(P[i], r0 * 1.15, o.tie, { w: .007 }); } if (o.end) p.ball(P[n - 1], r1 * 2.2, o.end, { w: .007 }); } } }
  head(p, J, P, H) {
    const C = this.C, hood = C.hat?.k === "hood" && !P.nohat, at = (x, y, z) => headAt(J, H, x + (hood && x > .06 ? .024 : 0), y, z), dir = (x, y, z) => headDir(J, x, y, z), hu = J.hu, hr = J.hr;
    p.egg(J.head, hu, hr, [.096 * H, .124 * H, .108 * H], C.face === "plague" ? "#2b2a30" : C.face === "skull" ? "#e6e0cf" : C.white ? "#f2ece2" : C.skin);
    if (C.hair && !(C.hat?.k === "full")) this.hair(p, J, H, at, dir); if (C.hat && !P.nohat) { if ((P.hk ?? 0) > .004) this.loose(p, J, P, H); else this.hat(p, J, P, H, at, dir); }
    if (C.face === "plague") { p.sweep([at(.075, -.010, 0), at(.17, -.022, 0), at(.27, -.065, 0), at(.35, -.150, 0)], [.062 * H, .050 * H, .032 * H, .008], "#3a383f"); for (const s of [-1, 1]) { p.torus(at(.082, .020, s * .058), dir(.75, 0, s), .030, .009, "#6b6470", { w: .003 }); p.ball(at(.078, .020, s * .054), .026, mixc("#8a4be0", "#e3c4ff", clamp(P.eye ?? 0)), { bare: 1 }); if ((P.eye ?? 0) > .05) p.glow(at(.10, .020, s * .07), .10 + .10 * P.eye, "#b06cff", .7 * P.eye); } return; }
    if (C.face === "skull") { const ev = clamp(P.evil ?? 0); p.egg(at(.030, -.082 - .030 * (P.jaw ?? 0), 0), hu, hr, [.062 * H, .036 * H, .072 * H], "#ddd6c3", { w: .006 }); for (const s of [-1, 1]) { p.egg(at(.086, .004, s * .040), hu, hr, [.026, .029, .018], INK, { bare: 1 }); p.ball(at(.098, .004, s * .040), .008 + .008 * (P.eye ?? 0), ev > .02 ? mixc("#7fd8ff", "#e7b8ff", ev) : "#7fd8ff", { flat: 1 }); if ((P.eye ?? 0) > .05) p.glow(at(.11, .004, s * .04), .08 + .08 * P.eye, ev > .02 ? mixc("#4db8ff", "#a23bff", ev) : "#4db8ff", .8 * P.eye); } p.spike(at(.100, -.048, 0), dir(.3, 1, 0), .032, .012, INK, { bare: 1 }); for (let i = -2; i <= 2; i++) p.box(at(.080 - Math.abs(i) * .006, -.070, i * .015), [.009, .014, .009], "#f5f0e2", { w: .003 }); return; }
    if (C.face === "helm") { p.egg(at(.0, .012, 0), hu, hr, [.112 * H, .142 * H, .128 * H], C.hatC); p.egg(at(.052, .010, 0), hu, hr, [.090, .026, .082], "#171420", { bare: 1 }); for (const s of [-1, 1]) p.ball(at(.128, .010, s * .034), .010, "#8fd0ff", { flat: 1 }); p.limb(at(.10, -.03, 0), at(.085, -.10, 0), .012, .010, shade(C.hatC, .8), { w: .004 }); p.torus(at(-.01, .055, 0), hu, .122 * H, .012, shade(C.hatC, .85), { w: .004 }); return; }
    // 目・鼻・口
    const shut = clamp(P.shut ?? 0), ey = C.eye ?? INK; for (const s of [-1, 1]) { if (C.patch && s === 1 * (C.patchSide ?? 1)) { p.egg(at(.094, .0, s * .042), hu, hr, [.032, .030, .020], "#18151d", { w: .004 }); p.sweep([at(.09, .02, s * .06), at(.02, .06, s * .105), at(-.08, .08, s * .06)], .006, "#18151d", { bare: 1 }); continue; } const e = at(.098, -.006, s * .040); if (shut > .5) p.limb(v.add(e, hr, -.014), v.add(e, hr, .014), .005, .005, INK, { bare: 1 }); else { p.egg(e, hu, hr, [.011 * H, .019 * H * (1 - shut), .010], mixc(ey, "#ff3b30", clamp(P.red ?? 0)), { bare: 1 }); if ((P.red ?? 0) > .1) p.glow(v.add(e, J.hf, .02), .07 + .06 * P.red, "#ff4a3a", .8 * P.red); } if (C.brow) p.limb(v.add(v.add(e, hu, .034), hr, -s * .020), v.add(v.add(e, hu, .046), hr, s * .020), .007, .006, C.brow, { bare: 1 }); }
    if (C.nose) p.ball(at(.120, -.034, 0), .030, C.nose, { w: .006 }); else p.egg(at(.108, -.034, 0), hu, hr, [.011, .014, .014], C.white ? "#f2ece2" : C.skin, { w: .004 });
    const sm = P.smile ?? C.smile ?? 0; if (P.mouth > .25) p.egg(at(.092, -.074, 0), hu, hr, [.022, .010 + .016 * P.mouth, .012], "#6d1f24", { bare: 1 }); else if (sm) p.sweep([at(.086, -.066 + .012 * (sm - 1), -.034), at(.098, -.080, 0), at(.084, -.060 + .012 * (sm - 1), .038)], .005, "#7d2b2b", { bare: 1 });
    if (C.maskC) p.egg(at(.030, -.052, 0), hu, hr, [.086 * H, .062 * H, .090 * H], C.maskC, { w: .006 });
    if (C.beard) { p.egg(at(.040, -.084, 0), hu, hr, [.074 * H, .050 * H, .068 * H], C.beard, { w: .006 }); p.egg(at(.002, -.045, 0), hu, hr, [.103 * H, .056 * H, .040 * H], C.beard, { w: .005 }); }
    if (C.specs) { const dn = (P.spec ?? 0), sk = clamp(P.sk ?? 0), u0 = dirOf(P.sa ?? 90), f0 = v.norm(v.add(dirOf((P.sa ?? 90) - 90), [0, 0, 1], .7)), L0 = sk > .004 ? this.frame(J, sk, v.add(P.SP, f0, -.11), u0, f0) : J, g = (x, y, z) => headAt(L0, H, x + dn * .02, y - dn * .045, z); for (const s of C.specs === "mono" ? [1] : [-1, 1]) p.torus(g(.112, -.004, s * .042), L0.hf, .034, .006, C.specC ?? "#2a2630", { bare: 1 }); if (C.specs !== "mono") p.limb(g(.105, .002, .075), g(.0, .002, .102), .005, .005, C.specC ?? "#2a2630", { bare: 1, cut: 1 }); }
    if (C.ear) p.ball(at(-.005, -.085, .105), .018, C.ear, { w: .005 });
  }
  hair(p, J, H, at, dir) {
    const C = this.C, o = C.hair, c = o.c, lock = (a, d, l, r, q = c) => p.spike(at(...a), dir(...d), l * H, r * H, q, { w: .007 }), cap = () => { p.egg(at(-.022, .022, 0), J.hu, J.hr, [.112 * H, .132 * H, .117 * H], c); p.egg(at(.052, .074, 0), J.hu, J.hr, [.086 * H, .046 * H, .062 * H], c, { w: .006 }); };
    if (C.hat?.k === "hood") { for (const z of [-.05, .0, .05]) lock([.050, .100, z], [.42, -1, z * 4], .11, .026); return; }
    cap(); if (o.k === "short") for (const [a, d, l] of [[[-.09, -.02, .03], [-.7, -.8, .2], .10], [[-.08, -.04, -.03], [-.6, -1, 0], .10], [[-.075, .085, .01], [-1, .18, .1], .10], [[-.03, -.03, .095], [-.1, -1, .3], .09], [[.045, .118, .05], [1, .12, .35], .075], [[.055, .105, .03], [1, -.55, .2], .115], [[.055, .105, -.03], [1, -.40, -.2], .11]]) lock(a, d, l, .042);
    if (o.k === "mop") for (const [a, d, l] of [[[-.07, .09, .02], [-1, .25, .2], .11], [[-.10, .02, .05], [-1, -.5, .3], .13], [[-.10, -.03, -.02], [-.7, -1, 0], .14], [[-.07, -.05, .07], [-.35, -1, .3], .13], [[-.02, .10, .05], [-.7, .55, .5], .08], [[.050, .100, .04], [.75, -.30, .4], .11]]) lock(a, d, l, .05);
    if (o.k === "bob") { p.egg(at(-.035, -.045, 0), J.hu, J.hr, [.120 * H, .105 * H, .098 * H], c); for (const z of [-.08, 0, .08]) lock([-.055, -.07, z], [-.25, -1, z * 2], .10, .044); for (const z of [-.085, .085]) lock([.030, .0, z], [.15, -1, z], .15, .034); for (const z of [-.045, .0, .045]) lock([.052, .108, z], [.52, -1, z * 4], .125, .030); }
    if (o.k === "wild") for (const [a, d, l] of [[[-.05, .10, .03], [-.6, 1, .3], .12], [[-.09, .06, 0], [-1, .5, 0], .13], [[-.10, .0, .04], [-1, -.1, .3], .13], [[-.09, -.05, -.02], [-1, -.6, 0], .12], [[.01, .12, .02], [.1, 1, .3], .10], [[-.02, .05, .09], [-.5, .3, 1], .09], [[.055, .105, .03], [1, .0, .3], .115], [[-.03, -.03, .095], [-.1, -1, .3], .10], [[.058, .095, -.02], [.9, -.6, 0], .12]]) lock(a, d, l, .042);
    if (o.k === "long" || o.k === "tail") { for (const z of [-.045, .0, .045]) lock([.052, .108, z], [.52, -1, z * 4], .125, .030); lock([.012, .03, .088], [.10, -1, .1], .21, .026); }
    if (o.k === "curly") for (const [x, y, z, r] of [[-.09, .02, .05, .065], [-.10, -.05, .0, .07], [-.05, -.06, .09, .06], [-.05, .06, .09, .06], [-.11, .05, -.03, .06], [0, .0, .11, .045], [-.02, -.05, .10, .05]]) p.ball(at(x, y, z), r * H, c, { w: .007 });
    if (o.band) { p.torus(at(-.008, .050, 0), v.add(J.hu, J.hf, -.18), .118 * H, .020, o.band, { w: .005 }); }
    if (o.braid) p.limb(at(.0, -.01, .105), at(-.05, -.09, .10), .028, .032, c, { w: .006 });
  }
  /** 頭と、別の場所の間（k＝0 頭の上、1＝場所 c）の向きと場所。帽子・眼鏡が頭から外れるときに使う */
  frame(J, k, c, hu, hf) { const u = v.norm(v.lerp(J.hu, hu, k)), f = v.norm(v.perp(v.lerp(J.hf, hf, k), u)); return { ...J, head: v.lerp(J.head, c, k), hu: u, hf: f, hr: v.norm(v.cross(f, u)) }; }
  /** 頭から外れた帽子。hk＝離れた度合い、HA＝つばのまん中の場所、ha＝てっぺんの向き（90＝上。回すときは 360 を足す）、haz＝手前への傾き */
  loose(p, J, P, H) { const hu = dirOf(P.ha ?? 90, P.haz ?? 0), L = this.frame(J, clamp(P.hk), v.add(P.HA, hu, -.077 * H), hu, dirOf((P.ha ?? 90) - 90)); this.hat(p, L, {}, H, (x, y, z) => headAt(L, H, x, y, z), (x, y, z) => headDir(L, x, y, z)); }
  hat(p, J, P, H, at, dir) {
    const o = this.C.hat, sk = this.C.skin; let lift = [0, 0, 0]; if (P.hatU) lift = v.mul(J.hu, P.hatU); const g = (x, y, z) => v.add(at(x, y, z), lift);
    if (o.k === "hood") { p.egg(g(-.030, .018, 0), J.hu, J.hr, [.138 * H, .158 * H, .138 * H], o.c); p.sweep([g(-.09, .09, 0), g(-.16, .07, 0), g(-.20, -.01, 0)], [.075, .050, .018], o.c); if (this.C.face !== "skull") { p.egg(at(.058, -.014, 0), J.hu, J.hr, [.092 * H, .112 * H, .068 * H], sk); } else if (P.empty) p.egg(at(.052, -.018, 0), J.hu, J.hr, [.094 * H, .118 * H, .066 * H], "#15131a"); else p.egg(at(.058, -.018, 0), J.hu, J.hr, [.094 * H, .118 * H, .066 * H], "#ece6d6"); if (o.rim) p.torus(at(.020, .004, 0), J.hf, .116 * H, .014, o.rim, { w: .004 }); }
    if (o.k === "horned") { p.egg(g(-.030, .028, 0), J.hu, J.hr, [.130 * H, .142 * H, .136 * H], o.c); p.egg(at(.050, -.020, 0), J.hu, J.hr, [.094 * H, .102 * H, .070 * H], sk); p.egg(g(.006, .078, 0), J.hu, J.hr, [.114 * H, .020 * H, .126 * H], GOLD, { w: .006 }); for (const s of [-1, 1]) p.sweep([g(-.01, .07, s * .11), g(-.02, .10, s * .19), g(.02, .19, s * .23), g(.08, .28, s * .20)], [.042, .036, .022, .006], "#efe2c0"); }
    if (o.k === "round") { p.egg(g(-.012, .046, 0), J.hu, J.hr, [.140 * H, .118 * H, .140 * H], o.c); p.torus(g(-.008, .030, 0), v.add(J.hu, J.hf, .1), .142 * H, .020, GOLD); }
    if (o.k === "wide") { const c = g(-.005, .075, 0), n = v.norm(v.add(J.hu, J.hf, .10)); p.limb(v.add(c, n, -.006), v.add(c, n, .010), o.r ?? .24, o.r ?? .24, o.c, { cut: 1 }); p.limb(c, v.add(c, n, .13), .118 * H, .092 * H, o.c, { cut: 1 }); p.egg(v.add(c, n, .13), n, J.hr, [.092 * H, .030, .092 * H], o.c); p.torus(v.add(c, n, .028), n, .114 * H, .014, o.band ?? "#4a3a30", { w: .004 }); }
    if (o.k === "top") { const c = g(-.005, .078, 0), n = v.norm(v.add(J.hu, J.hf, -.06)); p.limb(v.add(c, n, -.006), v.add(c, n, .008), .175, .175, o.c, { cut: 1 }); p.limb(c, v.add(c, n, .20), .108 * H, .122 * H, o.c, { cut: 1 }); p.torus(v.add(c, n, .030), n, .110 * H, .018, o.band ?? "#c86a76", { w: .004 }); }
    if (o.k === "jester") { p.egg(g(-.018, .046, 0), J.hu, J.hr, [.126 * H, .118 * H, .126 * H], o.c); p.torus(g(-.008, .034, 0), J.hu, .124 * H, .022, shade(o.c, .8)); const sw = clamp((P.bell ?? 0), -1, 1); for (const s of [-1, 1]) { const q = [g(s * .02 - .02, .12, 0), g(s * .12 - .03, .24, 0), g(s * .21 - .04 - sw * .03, .25 - .02 * sw * s, 0), g(s * .27 - .04 - sw * .05, .17 - .05 * sw * s, 0)]; p.sweep(q, [.075, .052, .034, .018], s > 0 ? o.c : mixc(o.c, "#c0403a", .0)); p.ball(q[3], .030, GOLD, { w: .006 }); } }
    if (o.plume) { const c = g(-.05, .13, .06); p.sweep([c, v.add(c, dir(-.4, .5, 0), .16), v.add(c, dir(-1, .55, 0), .27), v.add(c, dir(-1.5, .2, 0), .30)], [.020, .050, .055, .014], o.plume); }
  }
  /** 手に持つ物・体に付いた物 */
  gear(p, J, P, F) {
    const C = this.C, W = J.W, H = C.head ?? 1; if (C.item && !(P.hide > .5)) p.put(J.item, J.dir, J.side, ITEMS[C.item]); if (C.item2 && !(P.hide2 > .5)) p.put(J.item2, J.dir2, J.side2, ITEMS[C.item2], C.item2s ?? 1);
    for (const b of C.back ?? []) { if (P["hide_" + b[0]] > .5) continue; const o = bodyAt(J, J.chest, ...b[1]); p.put(o, bodyDir(J, ...b[2]), bodyDir(J, ...b[3]), ITEMS[b[0]], b[4] ?? 1); }
    if (C.purse && !((P.hold ?? 0) > .02 || (P.wh ?? 0) > .02)) { p.put(v.add(v.add(v.add(J.hip, J.pf, .05), J.up, .02), J.pr, .150 * W), [0, 1, 0], J.pf, ITEMS.purse); }
    if (C.bag) { const b = v.add(v.add(v.add(J.hip, J.pf, -.13), J.up, -.02), J.pr, .13); p.box(b, [.20, .19, .10], C.bag, {}); p.box(v.add(b, [0, .055, .012]), [.205, .08, .10], shade(C.bag, .82)); if (C.bagWand && P.hide2 > .5) p.put(v.add(b, [-.06, .09, 0]), [-.25, 1, 0], [1, 0, 0], ITEMS.wand, .9); }
    C.extra?.({ p, J, P, F, H, W, ITEMS, card, headAt: (x, y, z) => headAt(J, H, x, y, z), swing: this.swing, T, doll: this });
  }
}

const HOLE = new T.MeshBasicMaterial({ colorWrite: false });
/** 舞台：カメラ・明かり・床・的（まと）・光 */
export class Stage {
  constructor() {
    this.gl = new T.WebGLRenderer({ antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: true }); this.scene = new T.Scene(); this.scene.add(new T.HemisphereLight("#ffffff", "#9a8fa0", 1.75)); const s = new T.DirectionalLight("#fff4e0", 2.1); s.position.set(-1.5, 4, 5); this.scene.add(s); this.cam = new T.PerspectiveCamera(12, 1, .1, 60);
    const c = document.createElement("canvas"); c.width = 8; c.height = 256; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); for (const [k, q] of [[0, "#857c90"], [.62, "#a49bab"], [.845, "#aea5b3"], [.847, "#8a8093"], [1, "#6f6679"]]) g.addColorStop(k, q); x.fillStyle = g; x.fillRect(0, 0, 8, 256); this.bg = new T.CanvasTexture(c); this.bg.colorSpace = T.SRGBColorSpace; this.scene.background = this.bg;
  }
  /** cast＝人、c＝clip。使う前に呼ぶ */
  begin(C, m) {
    this.C = C; this.m = m; this.c = clipOf(C, m); if (m.bones) { this.bc = clip(C, C.stand, m.bones.keys); this.J0 = joints(sample(this.c, m.bones.out), C); } this.h = C.cm / 170; this.doll = new Doll(C); this.t = -1; this.foeHit = 0;
    const P = sample(this.c, 0), J = joints(P, C), L = m.loop ? this.c.len : 0; for (let i = 0; i < 260; i++) this.doll.step(J, P, 1 / 120, m.loop ? i / 120 - 260 / 120 + this.c.len * 4 : 0, L);
    if (m.loop) for (let i = 0; i < Math.round(this.c.len * 120); i++) { const t = i / 120, Q = sample(this.c, t); this.doll.step(joints(Q, C), Q, 1 / 120, t, L); }
    this.now = 0; return this.c.len;
  }
  /** 体の代わりに、つぶれたローブと、骨を描く。ローブを着せている間は、[着た姿, 高さ, 手前の光] を返す */
  bones(t, J, P, F, p, g, bin) {
    const C = this.C, b = this.m.bones, s = this.h, [d0, d1] = b.dress, k = clamp((t - b.out) / .34) ** 2, e = smooth((t - d0) / (d1 - d0)), Q = sample(this.bc, t), J1 = joints(Q, C), h = new T.Group(), x = J.hip[0]; F.at = skeleton(p, this.J0, J1, t, b, C.head ?? 1, LEN, Q); F.J1 = J1; F.dressed = e;
    if (e < 1) { h.scale.set((1 + .42 * k) * (1 - .75 * e), (1 - .865 * k) * (1 - .9 * e) + .004, 1); h.position.set(x - x * h.scale.x + .02 * k, .006, 0); this.doll.draw(new Pen(h, bin), J, P, F, 1); g.add(h); } if (!(P.hide > .5)) p.put(J.item, J.dir, J.side, ITEMS[C.item]);
    if (t < d0) return; const g2 = new T.Group(), g3 = new T.Group(); g2.scale.setScalar(s); this.doll.draw(new Pen(g2, bin), J, { ...P, hide: 1 }, F); this.m.over?.(new FX({ ...F, world: new Pen(g3, bin) })); return [g2, 2.2 * s * e, g3];
  }
  /** ローブを、床から上へ着せていく（着た姿を、だんだん高い所まで見せる） */
  dress([g2, y, g3]) { const G = this.gl, bg = this.scene.background; G.autoClear = false; this.scene.background = null; for (const [q, cut] of [[g2, [new T.Plane(new T.Vector3(0, -1, 0), y)]], [g3, []]]) { G.clippingPlanes = cut; this.scene.add(q); G.render(this.scene, this.cam); this.scene.remove(q); } G.clippingPlanes = []; G.autoClear = true; this.scene.background = bg; }
  /** t 秒の絵。順番に進めること（布の計算のため） */
  frame(t, w, h, o = {}) {
    const C = this.C, m = this.m, s = this.h, L = m.loop ? this.c.len : 0; while (this.now < t - 1e-6) { const dt = Math.min(1 / 120, t - this.now); this.now += dt; const P = sample(this.c, this.now); this.doll.step(joints(P, C), P, dt, this.now, L); }
    const P = sample(this.c, t), J = joints(P, C), root = new T.Group(), bin = [], g = new T.Group(), world = new Pen(root, bin), p = new Pen(g, bin); root.add(g); g.scale.setScalar(s); g.position.set((P.ox ?? 0) * s, (P.oy ?? 0) * s, 0);
    if (this.gl.domElement.width !== w || this.gl.domElement.height !== h) this.gl.setSize(w, h, false);
    // カメラ：床から 2.5m ぶんを写す
    const zm = o.zoom ?? (m.zoom ?? 1) * (C.zoom ?? 1), view = 2.6 * zm, d = view / 2 / Math.tan(6 * D), cx = o.cx ?? m.cx ?? 0, mid = o.cy ?? view / 2 - .385 * zm; let sx = 0, sy = 0; for (const [q, a] of m.shake ?? []) if (t >= q && t < q + .28) { const k = (1 - (t - q) / .28) * a; sx += Math.sin((t - q) * 95) * .030 * k; sy += Math.cos((t - q) * 120) * .038 * k; }
    this.cam.aspect = w / h; this.cam.position.set(cx + sx, mid + .32 + sy, d); this.cam.lookAt(cx + sx, mid + sy, 0); this.cam.updateProjectionMatrix();
    if ((P.oy ?? 0) < -.005) { const q = new T.Mesh(new T.PlaneGeometry(9, 3), HOLE); const top = deep(this.cam.position, [0, 0, 0], .6); q.position.set(0, top[1] - 1.5, .6); q.renderOrder = -9; bin.push(q.geometry); root.add(q); }      // 影に沈む動き：床より下の体を、見えない板でかくす（z .6 より手前の光は、かくれない）
    // 床の影
    const gone = clamp(-(P.oy ?? 0) / 1.2), xs = [P.rf[0], P.lf[0], J.hip[0], J.head[1] < .7 ? J.head[0] : J.hip[0]].map(q => (q + (P.ox ?? 0)) * s), a = Math.min(...xs) - .20, b = Math.max(...xs) + .26, sh = world.glow([(a + b) / 2, .004, 0], (b - a) * .62, "#2a2233", .62 * (1 - Math.min(1, Math.max(gone, (P.oy ?? 0) * .6, P.gone ?? 0))), false, .13); if (sh) sh.renderOrder = -1;
    const F = new FX({ world, p, J, P, t, s, C, m, stage: this }); if (m.foe !== undefined) F.dummy(m.foe, m.hits ?? []);
    m.back?.(F); if (m.trail) F.trail(m.trail, P); const over = m.bones && t >= m.bones.out && t < m.bones.dress[1] ? this.bones(t, J, P, F, p, g, bin) : P.gone > .5 ? null : void this.doll.draw(p, J, P, F); m.fx?.(F); C.aura?.(F); for (const q of m.hits ?? []) F.star(q);
    this.scene.add(root); this.gl.render(this.scene, this.cam); this.scene.remove(root); if (over) this.dress(over); for (const q of bin) q.dispose(); return this.gl.domElement;
  }
}
