// ユノの動きの案のマネキン。姿勢（poses.js）を立体の人形にして描く。ゲームには入らない
// 橙＝本人の右の手足（手前）、青＝本人の左の手足（奥）。すその長い服は、足の運びが見えるように半透明にしてある
import * as T from "three";
import { GROUPS, SIDE } from "./poses.js";

const D = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const add = (p, d, l) => p.clone().addScaledVector(d, l), wood = c => new T.MeshStandardMaterial({ color: c, roughness: .62 });
const M = { body: wood("#d9b98c"), R: wood("#e0854e"), L: wood("#6f9fd0"), joint: wood("#5b4636"), staff: wood("#8a5a36"), foe: wood("#5f8a70"), eye: wood("#e8dcc0"), robe: wood("#f1efec"),
  gem: new T.MeshStandardMaterial({ color: "#7d35e0", emissive: "#5a18c0", emissiveIntensity: .7, roughness: .2 }) };
const HEAD_H = .36, ARM = [.29, .32], LEG = [.42, .41], SHOULDER = .17;

// つえの形。原点は、絵の構えで右手（下の手）が持つ所。[かぎの開く方, 先の方]
const CURVE = [[0, -.73], [.004, -.32], [0, 0], [.012, .37], [.045, .54], [-.012, .68], [-.03, .79], [.03, .885], [.125, .867], [.185, .775]], TIP = [.178, .745];

export const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
const E = { in: k => k * k, out: k => 1 - (1 - k) ** 3, io: k => k * k * (3 - 2 * k), lin: k => k };
/** その秒の姿勢 */
export function at(m, t) {
  const L = m.keys; let i = 0;
  while (i < L.length - 2 && L[i + 1].at < t) i++;
  const A = L[i], B = L[i + 1], k = E[B.e](clamp((t - A.at) / (B.at - A.at))), o = {};
  for (const n in A) if (n !== "name" && n !== "e") o[n] = mix(A[n], B[n], k);
  for (const f of ["RF", "LF"]) {      // 床の足を置きかえるときは、すらずに持ち上げて運ぶ
    const far = Math.hypot(B[f][0] - A[f][0], B[f][2] - A[f][2]);
    if (far > .03 && A[f][1] < .02 && B[f][1] < .02) o[f][1] += 4 * k * (1 - k) * Math.min(.07, far * .45);
  }
  return o;
}
/** つえの置き方。O＝原点、K＝先の方向、C＝かぎの開く方 */
function staffOf(P) {
  const K = V(...P.K).normalize(), C = K.clone().cross(V(...P.n));
  if (C.lengthSq() < 1e-4) C.set(1, 0, 0);
  C.normalize();
  const O = add(V(...P.H), K, -P.s), low = Math.min(...[[0, -.73], [-.02, 1], [.185, .775]].map(([x, y]) => O.y + C.y * x + K.y * y));
  O.y += Math.max(0, .03 - low);      // 床より下へは行かない
  return { O, K, C, N: C.clone().cross(K) };
}
const onStaff = (q, x, y) => add(add(q.O, q.C, x), q.K, y);
const tipAt = (m, t) => onStaff(staffOf(at(m, clamp(t, 0, m.len))), ...TIP);

/** 2本の骨で a から t へ届かせる。[曲がる所, 先] */
function ik(a, t, l1, l2, pole) {
  const d = t.clone().sub(a), L = Math.min(d.length(), (l1 + l2) * .995);
  d.normalize();
  const c = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)), p = add(pole, d, -pole.dot(d)).normalize();
  return [add(add(a, d, c), p, h), add(a, d, L)];
}
const dirY = a => V(Math.sin(a * D), 0, Math.cos(a * D)), rightY = a => V(-Math.cos(a * D), 0, Math.sin(a * D));

/** 関節の位置を全部出す（描画と、点検の両方で使う） */
export function solve(P) {
  const hip = V(...P.hip), pf = dirY(P.yaw), pr = rightY(P.yaw), up = add(add(UP.clone().multiplyScalar(Math.cos(P.lean * D)), pf, Math.sin(P.lean * D)), pr, Math.sin(P.tilt * D)).normalize();
  const r0 = rightY(P.cy), cr = add(r0, up, -r0.dot(up)).normalize(), chest = add(hip, up, .36), neck = add(hip, up, .52), q = staffOf(P), arms = [], legs = [];
  const hf = dirY(P.hd[0]).multiplyScalar(Math.cos(P.hd[1] * D)).addScaledVector(UP, -Math.sin(P.hd[1] * D)), head = add(add(neck, up, .08 + .10 * P.lie), UP, .10 * (1 - P.lie)).addScaledVector(hf, .02);
  for (const [s, on, f] of [[1, P.s, P.fR], [-1, P.s + P.g, P.fL]]) {
    const want = onStaff(q, 0, on).lerp(V(f[1], f[2], f[3]), f[0]), sh = add(add(chest, up, .12), cr, s * SHOULDER);
    const [el, hand] = ik(sh, want, ...ARM, add(add(V(0, -1 + 1.05 * P.lie, 0), cr, s * (.5 + P.lie)), pf, -.3 * (1 - P.lie)));
    el.y = Math.max(.04, el.y);
    arms.push({ s, sh, el, hand, open: f[0], palm: s > 0 ? P.pR : P.pL, miss: hand.distanceTo(want) });
  }
  for (const [s, F, toe] of [[1, P.RF, P.toeR], [-1, P.LF, P.toeL]]) {
    const hj = add(add(hip, pr, s * .09), UP, -.03), yd = dirY(F[3]), want = V(F[0], F[1] + .09 + Math.sin(Math.max(0, toe) * D) * .15, F[2]);
    const [kn, ak] = ik(hj, want, ...LEG, yd.clone().add(V(.2, .1, 0)));
    kn.y = Math.max(.052, kn.y);      // ひざは床の上で止まる
    legs.push({ s, hj, kn, ak, yd, toe, miss: ak.distanceTo(want) });
  }
  return { hip, pf, pr, up, cr, chest, neck, head, hf, top: UP.clone().lerp(up, P.lie).normalize(), q, arms, legs };
}

/** 光の丸い絵 */
function glowTexture() {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 128;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,255,255,.65)"); r.addColorStop(.6, "rgba(255,255,255,.16)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
/** 魔法の輪の絵 */
function circleTexture() {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 256; g.translate(128, 128); g.strokeStyle = "#fff"; g.lineWidth = 6;
  for (const r of [118, 98, 46]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.lineWidth = 3; }
  for (const o of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 3; i++) g[i ? "lineTo" : "moveTo"](Math.sin(o + i * 2.0944) * 98, Math.cos(o + i * 2.0944) * 98); g.closePath(); g.stroke(); }
  return new T.CanvasTexture(c);
}

/** 光の壁の絵（六角の模様と、明るいふち） */
function wallTexture() {
  const c = document.createElement("canvas"), g = c.getContext("2d"), R = 32;
  c.width = 384; c.height = 384; g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(0, 0, 384, 384); g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 3;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) { g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(x * R * 1.732 + (y % 2) * R * .866 + Math.sin(i * Math.PI / 3) * R, y * R * 1.5 + Math.cos(i * Math.PI / 3) * R); g.stroke(); }
  g.strokeStyle = "#fff"; g.lineWidth = 12; g.strokeRect(4, 4, 376, 376);
  return new T.CanvasTexture(c);
}

const RINGS = 12, SIDES = 36, TRAIL = 40;
const VIEW_H = 2.86, LEFT = -1.36;            // 写す高さ（メートル）と、左のはし

export class Stage {
  constructor(opt = {}) {
    this.fx = opt.fx ?? true; this.foe = opt.foe ?? true; this.solid = !!opt.solid;      // solid＝Muse に渡す見本。すそを透かさず、足は先だけ見せる
    this.gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.gl.setClearColor(opt.back ?? "#262030");
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(16, 1, .1, 50);
    this.scene.add(new T.HemisphereLight("#ffffff", "#75687c", 1.9));
    const sun = new T.DirectionalLight("#fff1dc", 2.3), rim = new T.DirectionalLight("#7fd8ee", 1.6);
    sun.position.set(-2, 4, 4); rim.position.set(1.5, 2, -4); this.scene.add(sun, rim);
    const floor = new T.Mesh(new T.PlaneGeometry(40, 3.2), new T.MeshBasicMaterial({ color: opt.floor ?? "#3a3244" }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.012; floor.visible = opt.floor !== null; this.scene.add(floor);
    this.pool = []; this.used = 0; this.geo = new Map();
    this.sphere = new T.SphereGeometry(1, 28, 20); this.cone = new T.ConeGeometry(1, 1, 14);
    const pts = CURVE.map(([x, y]) => V(x, y, 0));
    this.staff = new T.Group();
    this.staff.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .029, 10), M.staff), new T.Mesh(new T.TubeGeometry(new T.LineCurve3(V(.02, .88, 0), V(-.02, 1.0, 0)), 2, .024, 10), M.staff));
    for (const [x, y] of [[0, -.73], [-.02, 1.0], [.185, .775]]) { const b = new T.Mesh(this.sphere, M.staff); b.position.set(x, y, 0); b.scale.setScalar(.028); this.staff.add(b); }
    this.scene.add(this.staff);
    // すそ
    const n = (RINGS + 1) * SIDES, ix = [];
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES; ix.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
    this.skirt = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: !!opt.solid, roughness: .9 }));
    this.skirt.geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); this.skirt.geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 4), 4)); this.skirt.geometry.setIndex(ix);
    const white = new T.Color("#eef2fb"), blue = new T.Color("#2f6fb4");
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) { const c = i >= RINGS - 1 ? blue : white; this.skirt.geometry.attributes.color.setXYZW(i * SIDES + j, c.r, c.g, c.b, opt.solid ? 1 : i >= RINGS - 1 ? .75 : .34); }
    this.skirt.frustumCulled = false; this.skirt.renderOrder = 1; this.scene.add(this.skirt);
    // 光
    const glow = glowTexture(), light = (c, o = {}) => new T.MeshBasicMaterial({ color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, ...o });
    this.sprites = Array.from({ length: 20 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); s.renderOrder = 3; this.scene.add(s); return s; });
    const tg = new T.BufferGeometry(), ti = [];
    for (let i = 0; i < TRAIL; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    tg.setAttribute("position", new T.BufferAttribute(new Float32Array((TRAIL + 1) * 6), 3)); tg.setAttribute("color", new T.BufferAttribute(new Float32Array((TRAIL + 1) * 8), 4)); tg.setIndex(ti);
    this.trail = new T.Mesh(tg, light("#ffffff", { vertexColors: true }));
    const shade = (() => { const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 4; c.height = 128; const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(.6, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,1)"); g.fillStyle = r; g.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); })();
    this.pillars = [.34, .2, .09].map((r, i) => new T.Mesh(new T.CylinderGeometry(r, r, 1, 36, 1, true).translate(0, .5, 0), light(["#7a3cff", "#b07cff", "#f4e8ff"][i], { map: shade })));
    this.rings = [0, 1].map(() => new T.Mesh(new T.RingGeometry(.88, 1, 60).rotateX(-Math.PI / 2), light("#b58cff")));
    this.circle = new T.Mesh(new T.PlaneGeometry(1, 1), light("#b58cff", { map: circleTexture() }));
    this.beam = [.075, .03].map((r, i) => new T.Mesh(new T.CylinderGeometry(r, r, 1, 20, 1, true), light(["#8a4dff", "#fbf3ff"][i])));
    this.wall = new T.Mesh(new T.CylinderGeometry(.7, .7, 1, 40, 1, true, Math.PI / 2 - 1.15, 2.3).translate(0, .5, 0), light("#a878ff", { map: wallTexture() }));
    this.lights = [this.wall, this.trail, ...this.pillars, ...this.rings, this.circle, ...this.beam];
    for (const o of this.lights) { o.frustumCulled = false; o.renderOrder = 2; this.scene.add(o); }
  }
  // 同じ形は使い回す（毎こま作り直すと、スマホで重くなる）
  mesh(geo, mat) {
    let o = this.pool[this.used++];
    if (!o) { o = new T.Mesh(geo, mat); this.pool.push(o); this.scene.add(o); }
    o.geometry = geo; o.material = mat; o.visible = true; o.quaternion.identity(); o.scale.set(1, 1, 1);
    return o;
  }
  ball(p, r, m) { const o = this.mesh(this.sphere, m); o.position.copy(p); o.scale.setScalar(r); }
  egg(p, u, ri, s, m) { const o = this.mesh(this.sphere, m); o.position.copy(p); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri, u, ri.clone().cross(u).normalize())); o.scale.set(...s); }
  limb(a, b, r1, r2, m) {
    const key = (r2 / r1).toFixed(2), d = b.clone().sub(a), l = d.length();
    if (!this.geo.has(key)) this.geo.set(key, new T.CylinderGeometry(r2 / r1, 1, 1, 20));
    const o = this.mesh(this.geo.get(key), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.normalize()); o.scale.set(r1, l, r1);
    this.ball(a, r1, m); this.ball(b, r2, m);
  }
  figure(m, t, P, J) {
    const { hip, pr, up, cr, chest, neck, head, hf } = J;
    this.egg(add(hip, up, .02), UP, pr, [.135, .115, .11], this.solid ? M.robe : M.body);
    if (this.solid && hip.y < .42) this.limb(add(hip, UP, -.01), J.legs[0].ak.clone().add(J.legs[1].ak).multiplyScalar(.5).setY(.09), .135, .085, M.robe);      // 座ったとき、おしりからかかとまでも布で包む
    this.ball(add(hip, up, .14), .088, M.joint); this.egg(chest, up, cr, [.16, .19, .112], M.body); this.limb(add(neck, up, -.03), add(neck, up, .05), .04, .038, M.joint);
    const hu = add(J.top, hf, -hf.dot(J.top)).normalize(), hr = hu.clone().cross(hf).normalize();
    this.egg(head, hu, hr.clone().negate(), [.102, .134, .114], M.body);
    const nose = this.mesh(this.cone, M.joint); nose.position.copy(head).addScaledVector(hf, .12); nose.quaternion.setFromUnitVectors(UP, hf); nose.scale.set(.016, .045, .016);
    for (const s of [-1, 1]) this.ball(add(add(add(head, hf, .098), hr, s * .038), hu, .022), .0125, M.joint);
    for (const { s, sh, el, hand, palm } of J.arms) {
      const c = s > 0 ? M.R : M.L, fd = hand.clone().sub(el).normalize(), wr = add(hand, fd, -.05);
      this.ball(sh, .056, M.joint); this.limb(sh.clone().lerp(el, .1), el.clone().lerp(sh, .1), .045, .037, c); this.ball(el, .039, M.joint); this.limb(el.clone().lerp(wr, .1), wr, .036, .027, c);
      if (palm < .5) this.ball(hand, .045, c);
      else {      // 開いた手。指を上へ立てて、手のひらを前へ向ける
        const u = add(UP, fd, -fd.y).normalize(), v = u.clone().cross(fd).normalize();
        this.egg(add(hand, u, .01), u, v, [.044, .05, .02], c);
        for (let i = -1.5; i < 2; i++) this.limb(add(add(hand, u, .045), v, i * .022), add(add(hand, u, .125 - Math.abs(i) * .012), v, i * .034), .011, .009, c);
        this.limb(add(hand, v, -s * .035), add(add(hand, v, -s * .085), u, .045), .012, .010, c);
      }
    }
    for (const { s, hj, kn, ak, yd, toe } of J.legs) {
      const c = s > 0 ? M.R : M.L, td = add(yd.clone().multiplyScalar(Math.cos(toe * D)), UP, -Math.sin(toe * D));
      if (!this.solid) { this.ball(hj, .07, M.joint); this.limb(hj.clone().lerp(kn, .1), kn.clone().lerp(hj, .08), .062, .048, c); this.ball(kn, .048, M.joint); this.limb(kn.clone().lerp(ak, .1), ak.clone().lerp(kn, .05), .045, .033, c); }
      if (!this.solid || toe < 60 || toe > 120) this.limb(add(add(ak, td, -.03), UP, -.045), add(add(ak, td, .15), UP, -.055), .04, .032, c);
    }
    const q = J.q; this.staff.position.copy(q.O); this.staff.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(q.C, q.K, q.N));
    // しずくは、かぎの先からぶら下がる。速く動くと、遅れてなびく
    const tip = onStaff(q, ...TIP), lag = tip.clone().sub(tipAt(m, t - .03)).multiplyScalar(-2.2); if (lag.length() > 1.6) lag.setLength(1.6);
    const hang = add(lag, UP, -1); hang.x += .26 * P.w; hang.normalize(); if (tip.y < .14) hang.set(q.C.x * .5 + .2, (.055 - tip.y) / .1, q.C.z).normalize();      // 床に落ちたら、寝かせる
    const gem = add(tip, hang, .1);
    const o = this.mesh(this.sphere, M.gem); o.position.copy(gem); o.quaternion.setFromUnitVectors(V(0, -1, 0), hang); o.scale.set(.05, .088, .05);
    const w = this.mesh(this.cone, M.gem); w.position.copy(tip).addScaledVector(hang, .035); w.quaternion.setFromUnitVectors(V(0, -1, 0), hang); w.scale.set(.036, .08, .036);
    return gem;
  }
  /** 足を包む長いすそ。腰の動きに少し遅れる。立つ・ひざをつくときは床へまっすぐ垂れ、寝たとき（lie）は足に沿う */
  hem(m, t, P, J) {
    const pos = this.skirt.geometry.attributes.position, drag = V(...at(m, Math.max(0, t - .05)).hip).sub(J.hip).multiplyScalar(.9), top = add(J.hip, J.up, .1), [A, B] = J.legs;
    const leg = (l, u) => (u < .5 ? l.hj.clone().lerp(l.kn, u * 2) : l.kn.clone().lerp(l.ak, u * 2 - 1)).lerp(l.hj.clone().lerp(l.kn, u).lerp(l.kn.clone().lerp(l.ak, u), u), .6);      // ひざの角を丸める
    drag.x += .014 * Math.sin(t / m.len * Math.PI * 2) + .05 * P.w;
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS, r = (.12 + .115 * u ** .8) * (1 + P.fl * u * .7), y = top.y + (Math.min(top.y * .5, .05 + P.fl * .22) - top.y) * u, pull = Math.max(0, 1 - u * 5);
      const ds = [[leg(A, u), 1, r], [leg(B, u), 1, r]];
      for (const l of J.legs) { const w = Math.max(u > .5 ? clamp((y + .05 - l.kn.y) / .1) : 0, clamp((.2 - Math.abs(y - l.kn.y)) / .1)); if (w > 0) ds.push([l.kn, w, .085]); }      // 曲げたひざ・床についたひざも包む
      const mid = ds[0][0].clone().lerp(ds[1][0], .5).lerp(top, pull), along = J.up.clone().negate().lerp(A.ak.clone().add(B.ak).sub(A.hj).sub(B.hj).normalize(), u).normalize(), ez = add(J.pr, along, -J.pr.dot(along)).normalize(), ex = ez.clone().cross(along);
      for (let j = 0; j < SIDES; j++) {
        const f = j / SIDES * Math.PI * 2, d = V(Math.sin(f), 0, Math.cos(f)), fold = 1 + .05 * u * Math.sin(f * 9), c = V(0, 0, 0); let sum = 0;
        for (const [p, w, q] of ds) { const k = w * Math.exp((p.x * d.x + p.z * d.z + q) * 16); c.addScaledVector(p, k).addScaledVector(d, k * (q - r)); sum += k; }
        c.multiplyScalar(1 / sum).lerp(top, pull);
        const over = Math.max(0, c.y + .05 - y) * (1 - clamp((u - .55) / .25));      // 上がったひざには、布がかぶさる
        const p = V(c.x + d.x * r * fold + drag.x * u * u, y + over, c.z + d.z * r * fold + drag.z * u * u);
        if (P.lie > 0) p.lerp(mid.clone().addScaledVector(ex, d.x * r * .75 * fold).addScaledVector(ez, d.z * r * 1.15 * fold), P.lie);
        pos.setXYZ(i * SIDES + j, p.x, Math.max(.012, p.y), p.z);
      }
    }
    pos.needsUpdate = true; this.skirt.geometry.computeVertexNormals();
  }
  /** 敵の目安。m.reach があれば、その分だけ踏みこんで殴ってくる */
  target(m, t) {
    if (!this.foe || !m.foe) return;
    const e = t - m.hit, hurt = !!m.reach, kick = hurt || e < 0 ? 0 : Math.exp(-e * 5) * Math.min(1, e / .03), go = !hurt ? 0 : e < 0 ? clamp(1 + e / .16) ** 2 : 1 - E.io(clamp((e - .08) / .36));
    const x = m.foe + kick * .16 - go * (m.reach ?? 0), a = kick * .45 - go * .3, tilt = V(Math.sin(a), Math.cos(a), 0), side = V(0, 0, 1), P = (h, z = 0) => add(add(V(x, 0, 0), tilt, h), side, z);
    this.egg(P(.42), tilt, side, [.2, .26, .19], M.foe); this.ball(P(.84), .19, M.foe);
    for (const s of [-1, 1]) {
      this.ball(P(.86, s * .075).add(V(-.165, 0, 0)), .024, M.eye); this.limb(P(.2, s * .1), V(x + kick * -.1 + go * .12 * s, .04, s * .12), .055, .045, M.foe);
      const ear = this.mesh(this.cone, M.foe); ear.position.copy(P(1.0, s * .13)); ear.scale.set(.05, .16, .05);
      const sh = P(.56, s * .19), fist = sh.clone().add(s > 0 ? V(-.12 - .30 * go, -.2 + .42 * go, .03) : V(-.06, -.24, -.03)); this.limb(sh, fist, .045, .05, M.foe); this.ball(fist, .07, M.foe);
    }
  }
  glowAt(p, size, color, alpha) { const s = this.sprites[this.lit++]; if (!s || alpha <= 0) return; s.visible = true; s.position.copy(p); s.scale.setScalar(size); s.material.color.set(color); s.material.opacity = alpha; }
  effects(m, t, P, J, gem) {
    this.lit = 0; for (const o of [...this.sprites, ...this.lights]) o.visible = false;
    if (!this.fx) return;
    const chestOfFoe = V((m.foe ?? 2) - .1, .78, .1), dim = m.fx.find(f => f.k === "dim"), life = dim ? 1 - clamp((t - dim.a) / (dim.b - dim.a)) : 1;
    this.glowAt(gem, .34, "#7a3cff", .55 * life);
    for (const f of m.fx) {
      const e = t - f.a, k = clamp(e / ((f.b ?? f.a + .35) - f.a));
      if (e < 0) continue;
      if (f.k === "charge" && t < f.b) { this.glowAt(gem, .3 + .75 * k, "#8a4dff", .4 + .6 * k); this.glowAt(gem, .14 + .3 * k, "#ffffff", k); }
      if (f.k === "orb" && t < f.b) { const a = tipAt(m, f.a).add(V(.05, -.08, 0)); for (let i = 0; i < 6; i++) { const q = clamp(k - i * .09), p = a.clone().lerp(chestOfFoe, q); this.glowAt(p, .75 - i * .09, "#8a4dff", 1 - i * .15); if (!i) this.glowAt(p, .36, "#ffffff", 1); } }
      if (f.k === "burst" && k < 1) { const p = m.fx.some(x => x.k === "trail") ? tipAt(m, m.hit) : chestOfFoe, o = (1 - k) ** 1.5; this.glowAt(p, .5 + 1.5 * k ** .5, "#8a4dff", o); this.glowAt(p, .3 + .5 * k ** .5, "#ffffff", o); for (let i = 0; i < 7; i++) { const a = i * .9 + .3, r = .15 + .6 * k ** .6; this.glowAt(p.clone().add(V(Math.cos(a) * r, Math.sin(a) * r, .05)), .15 * o + .02, "#d9c2ff", o); } }
      if (f.k === "pulse" && t < f.b) { const o = Math.sin(k * Math.PI) ** 2; this.glowAt(gem, .4 + .5 * o, "#8a4dff", o); this.glowAt(gem, .2 + .1 * o, "#ffffff", o * .8); for (let i = 0; i < 5; i++) { const q = (k * 1.6 + i * .21) % 1; this.glowAt(gem.clone().add(V(Math.sin(i * 2.4) * .16, q * .5, Math.cos(i * 2.4) * .16)), .07, "#d9c2ff", o * Math.sin(q * Math.PI)); } }
      if (f.k === "hurt" && k < 1) { const p = V(...f.p), o = (1 - k) ** 2; this.glowAt(p, .5 + .7 * k ** .5, "#ff5a3c", o); this.glowAt(p, .25 + .3 * k, "#ffffff", o); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .5, d = .1 + .45 * k ** .6; this.glowAt(p.clone().add(V(Math.cos(a) * d, Math.sin(a) * d, .05)), .12 * o + .02, "#ffc27a", o); } }
      if (f.k === "clash" && k < 1) { const p = V(...f.p), o = (1 - k) ** 2; this.glowAt(p, .4 + .6 * k ** .5, "#ffd9a0", o); this.glowAt(p, .2 + .3 * k, "#ffffff", o); for (let i = 0; i < 5; i++) { const a = -1.2 + i * .6, d = .1 + .4 * k ** .6; this.glowAt(p.clone().add(V(Math.cos(a) * d, Math.sin(a) * d, .05)), .1 * o + .02, "#ffe7bd", o); } }
      if (f.k === "wall" && t < f.b + .15) { const out = 1 - clamp((t - f.b) / .15), open = E.out(clamp(e / .14)), hit = Math.exp(-Math.max(0, t - m.hit) * 9) * (t >= m.hit ? 1 : 0), o = this.wall; o.visible = true; o.position.set(f.x - .7 - hit * .06, .02, 0); o.scale.set(1, 2.0 * open, 1); o.material.opacity = out * (.6 + .4 * hit); this.glowAt(V(f.x - .02, 1.05, .2), .5 + hit, "#8a4dff", out * (.25 + .6 * hit)); }
      if (f.k === "motes" && k < 1) for (let i = 0; i < 14; i++) { const q = clamp(k * 1.5 - i * .035), a = i * 2.4; this.glowAt(J.hip.clone().add(V(Math.sin(a) * .22, .1 + (i % 5) * .13 + q * .9, Math.cos(a) * .2)), .1 + .06 * (i % 3), i % 2 ? "#b58cff" : "#f2e8ff", Math.sin(q * Math.PI)); }
      if (f.k === "ring") this.rings.forEach((o, i) => { const q = clamp((e - i * .07) / .42); if (q <= 0 || q >= 1) return; o.visible = true; o.position.set(P.H[0], .01, P.H[2]); const r = .1 + 1.5 * (1 - (1 - q) ** 2); o.scale.set(r, 1, r); o.material.opacity = (1 - q) * .9; });
      if (f.k === "pillar" && t < f.b + .2) { const rise = 1 - (1 - clamp(e / .06)) ** 2, out = 1 - clamp((t - f.b) / .2), wob = 1 + .05 * Math.sin(t * 60); this.pillars.forEach((o, i) => { o.visible = true; o.position.set(m.foe, 0, 0); o.scale.set(wob * (.4 + .6 * out), 2.5 * rise, wob * (.4 + .6 * out)); o.material.opacity = out * [.5, .55, .8][i]; }); this.glowAt(V(m.foe, .06, .2), 1.3, "#8a4dff", out); this.rings[1].visible = true; this.rings[1].position.set(m.foe, .012, 0); this.rings[1].scale.set(.46, 1, .46); this.rings[1].material.opacity = out; }
      if (f.k === "palm" && t < f.b + .12) { const out = (1 - clamp((t - f.b) / .12)) * clamp(e / .06), hand = J.arms[0].hand, o = this.circle; o.visible = true; o.position.copy(hand).add(V(.09, .05, 0)); o.rotation.set(0, Math.PI / 2 - .75, 0); o.rotateZ(t * 5); o.scale.setScalar((.3 + .34 * clamp(e / .09)) * (f.size ?? 1)); o.material.opacity = out; this.glowAt(add(hand, V(1, .5, 0), .09), .5, "#8a4dff", out); }
      if (f.k === "beam" && t < f.b + .1) { const grow = clamp(e / .04), out = 1 - clamp((t - f.b) / .1), a = J.arms[0].hand.clone().add(V(.1, .05, 0)), b = a.clone().lerp(chestOfFoe, grow), d = b.clone().sub(a), l = d.length(); this.beam.forEach((o, i) => { o.visible = l > .01; o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); const w = (.6 + .4 * out + .1 * Math.sin(t * 90)) * out; o.scale.set(w, l, w); o.material.opacity = [.6, .95][i] * out; }); this.glowAt(b, .8 * out, "#a070ff", out); this.glowAt(a, .4 * out, "#ffffff", out); }
      if (f.k === "trail" && t < f.b + .16) {      // しずくの通った跡
        const o = this.trail, pa = o.geometry.attributes.position, ca = o.geometry.attributes.color, end = Math.min(t, f.b), from = Math.max(f.a, end - (f.wide ? .16 : .11)), fade = 1 - clamp((t - f.b) / .16);
        for (let i = 0; i <= TRAIL; i++) { const u = i / TRAIL, q = staffOf(at(m, from + (end - from) * u)), a = onStaff(q, .19, .80), b = f.wide ? add(a, UP, -.26 * u) : onStaff(q, 0, .80 - .55 * u); if (f.wide) a.y += .05; pa.setXYZ(i * 2, a.x, a.y, a.z); pa.setXYZ(i * 2 + 1, b.x, b.y, b.z); ca.setXYZW(i * 2, .72, .5, 1, u * fade * (f.wide ? .55 : .9)); ca.setXYZW(i * 2 + 1, .4, .15, .9, 0); }
        pa.needsUpdate = ca.needsUpdate = true; o.visible = true;
      }
    }
  }
  /** 案 m（GROUPS の中の1つ）の t 秒の姿を w×h で描く */
  draw(m, t, w, h) {
    this.gl.setSize(w, h, false); this.gl.setViewport(0, 0, w, h);
    this.render(m, t, w, h);
    return this.gl.domElement;
  }
  /** 2D の絵（ctx）へ w×h で写す。大きさを変えるたびに作り直すと重いので、画面は大きい方に合わせたまま、左下だけを使う */
  paint(ctx, m, t, w, h, pose) {
    if (w > (this.W ?? 0) || h > (this.H ?? 0)) { this.W = Math.max(w, this.W ?? 0); this.H = Math.max(h, this.H ?? 0); this.gl.setSize(this.W, this.H, false); }
    this.gl.setViewport(0, 0, w, h);
    this.render(m, t, w, h, pose);
    ctx.drawImage(this.gl.domElement, 0, this.H - h, w, h, 0, 0, w, h);
  }
  /** pose＝[案, 秒] を渡すと、敵と光は m の t 秒のまま、体だけをその姿勢にする（コマ送りの見え方を確かめる用） */
  render(m, t, w, h, [pm, pt] = [m, t]) {
    const P = at(pm, pt), J = solve(P), c = this.cam, high = this.high ?? VIEW_H, midY = this.midY ?? 1.27, wide = high * w / h;
    c.aspect = w / h; c.position.set(this.midX ?? LEFT + wide / 2, midY + .2, high / 2 / Math.tan(8 * D)); c.lookAt(this.midX ?? LEFT + wide / 2, midY, 0); c.updateProjectionMatrix();
    for (const o of [M.body, M.R, M.L, M.joint, this.skirt.material]) { o.opacity = 1 - P.gone; o.visible = P.gone < .98; if (o !== this.skirt.material && o.transparent !== P.gone > 0) { o.transparent = P.gone > 0; o.needsUpdate = true; } }
    this.used = 0;
    const gem = this.figure(pm, pt, P, J); this.hem(pm, pt, P, J); this.target(m, t); this.effects(m, t, P, J, gem);
    for (let n = this.used; n < this.pool.length; n++) this.pool[n].visible = false;
    this.gl.render(this.scene, c);
  }
}

const near = (a, b, p) => { const d = b.clone().sub(a), k = clamp(p.clone().sub(a).dot(d) / d.lengthSq()); return add(a, d, k).distanceTo(p); };
/** 数字の点検：手がつえから離れていないか、足が届くか、着いた足が滑らないか、つえが床や体にめり込まないか */
export function inspect(m) {
  const r = { name: m.name, low: 9, hand: 0, foot: 0, slide: 0, floor: 9, head: 9, body: 9, top: 0, right: 0, at: {} }, worst = (k, v, t, f) => { if (f(v, r[k])) { r[k] = +v.toFixed(3); r.at[k] = +t.toFixed(2); } };
  let old = null; const max = (a, b) => a > b, min = (a, b) => a < b;
  for (let t = 0; t <= m.len; t += .005) {
    const P = at(m, t), J = solve(P), lo = onStaff(J.q, 0, -.73), hi = onStaff(J.q, 0, .72), hook = onStaff(J.q, .08, .9), jaw = J.chest;
    if (P.gone < .5) for (const a of J.arms) if (a.open < .02 || a.open > .98) worst("hand", a.miss, t, max);
    for (const l of J.legs) worst("foot", l.miss, t, max);
    if (old) for (const f of ["RF", "LF"]) if (Math.abs(P[f][1]) < .004 && Math.abs(old[f][1]) < .004) worst("slide", Math.hypot(P[f][0] - old[f][0], P[f][2] - old[f][2]) / .005, t, max);
    for (const p of [lo, hi, hook]) worst("floor", p.y - .021, t, min);
    for (const [p, q] of [[J.head, .1], [J.chest, .1], [J.hip, .1], ...J.arms.flatMap(a => [[a.hand, .045], [a.el, .036]]), ...J.legs.flatMap(l => [[l.kn, .046], [l.ak, .035]])]) worst("low", p.y - q, t, min);
    if (P.gone < .5) worst("head", Math.min(near(lo, hi, J.head), near(hi, hook, J.head)) - .125, t, min);
    if (P.gone < .5) for (const p of [jaw, add(J.hip, J.up, .2), J.hip]) worst("body", near(lo, hi, p) - .13, t, min);
    worst("top", Math.max(hook.y, hi.y), t, max); worst("right", Math.max(hook.x, hi.x), t, max);
    old = P;
  }
  return r;
}
export { GROUPS, SIDE };
