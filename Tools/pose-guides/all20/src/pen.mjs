// 絵を描く道具（three.js）。1こまごとに、球・筒・板・布・光を置いて描き、描き終わったら捨てる
// 塗りは、決まった立ち絵に寄せて、影は1段だけ・暗い輪郭線にする
import * as T from "three";
import { v } from "./body.mjs";
import { INK, shade, mixc } from "./color.mjs";
export const V = a => new T.Vector3(a[0], a[1], a[2]);
const UP3 = new T.Vector3(0, 1, 0);
const ramp = new T.DataTexture(new Uint8Array([128, 128, 205, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
const mats = new Map(), memo = (k, make) => { let m = mats.get(k); if (!m) mats.set(k, m = make()); return m; }, q20 = a => Math.round(a * 25) / 25;
const paint = (c, o = {}) => memo(`${c}|${o.flat ? 1 : 0}|${q20(o.a ?? 1)}|${o.add ? 1 : 0}|${o.gh ?? 0}`, () => { const a = q20(o.a ?? 1), base = { color: c, side: T.DoubleSide, transparent: a < 1 || !!o.add || !!o.gh, opacity: a, depthWrite: a >= 1 && !o.add && !o.gh, blending: o.add ? T.AdditiveBlending : T.NormalBlending };
  // gh＝影の番号。1つの影の中では、手足が重なった所も同じ濃さにする（型ぬきの機能を使う）
  if (o.gh) Object.assign(base, { stencilWrite: true, stencilRef: o.gh, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }); return o.flat || o.add ? new T.MeshBasicMaterial(base) : new T.MeshToonMaterial({ ...base, gradientMap: ramp }); });
const line = w => memo("line" + w, () => new T.ShaderMaterial({ side: T.BackSide, clipping: true, uniforms: { w: { value: w }, c: { value: new T.Color(INK) } }, vertexShader: "#include <clipping_planes_pars_vertex>\nuniform float w;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);mvPosition.xyz+=normalize(normalMatrix*normal)*w;gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}", fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform vec3 c;void main(){\n#include <clipping_planes_fragment>\ngl_FragColor=linearToOutputTexel(vec4(c,1.));}" }));
const SPH = new T.SphereGeometry(1, 24, 16), CONE = new T.ConeGeometry(1, 1, 14).translate(0, .5, 0), BOX = new T.BoxGeometry(1, 1, 1), CYL = new Map(), TOR = new Map(), PLATE = new Map();
/** ふちがぼけた丸（光・けむり用） */
const soft = (() => { let t; return () => { if (t) return t; const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.35, "rgba(255,255,255,.62)"); r.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return t = new T.CanvasTexture(c); }; })();
/** 光の柱の絵。まん中が明るく、左右のふちと上のはしが、なめらかに消える */
const shaft = (() => { let t; return () => { if (t) return t; const w = 64, h = 128, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = Math.abs((i + .5) / w * 2 - 1), k = 1 - (j + .5) / h, side = u < .30 ? 1 : u < .62 ? .62 + .38 * Math.cos((u - .30) / .32 * Math.PI / 2) ** 2 : .62 * Math.cos((u - .62) / .38 * Math.PI / 2) ** 1.4, a = side * (1 - k) ** 1.15 * Math.min(1, k * 18 + .35), q = (j * w + i) * 4; d.data[q] = d.data[q + 1] = d.data[q + 2] = 255; d.data[q + 3] = Math.round(255 * a); } x.putImageData(d, 0, 0); return t = new T.CanvasTexture(c); }; })();
/** 少し暗い色（奥の手足） */
const slab = (pts, t) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2); };
/** 平らな板。輪郭線は、ひと回り大きく薄い、暗い板で出す。同じ板は使い回す */
export const plate = (key, pts, t = .02, w = .011) => { let g = PLATE.get(key); if (g) return g; const n = pts.length, area = pts.reduce((a, [x, y], i) => { const [p, q] = pts[(i + 1) % n]; return a + x * q - p * y; }, 0), sg = Math.sign(area), nor = i => { const [x, y] = pts[i], [p, q] = pts[(i + 1) % n], l = Math.hypot(p - x, q - y) || 1; return [(q - y) / l * sg, -(p - x) / l * sg]; };
  const big = pts.map(([x, y], i) => { const a = nor((i + n - 1) % n), b = nor(i), m = [a[0] + b[0], a[1] + b[1]], l = Math.max(.7, (m[0] ** 2 + m[1] ** 2) / 2); return [x + m[0] / l * w, y + m[1] / l * w]; }); g = slab(pts, t); g.userData.edge = slab(big, t * .7); PLATE.set(key, g); return g; };

export class Pen {
  constructor(g, bin) { this.g = g; this.bin = bin ?? []; }
  mesh(geo, c, o = {}) { const q = new T.Group(); q.add(new T.Mesh(geo, paint(c, o))); if (!o.flat && !o.bare && !o.add && !(o.a < 1)) q.add(geo.userData.edge ? new T.Mesh(geo.userData.edge, paint(INK, { flat: 1 })) : new T.Mesh(geo, line(o.w ?? .009))); this.g.add(q); return q; }
  ball(p, r, c, o) { const m = this.mesh(SPH, c, o); m.position.set(...p); m.scale.setScalar(r); return m; }
  /** 楕円の球。u＝上の向き、ri＝右の向き、s＝[右, 上, 前] の大きさ */
  egg(p, u, ri, s, c, o) { const m = this.mesh(SPH, c, o); m.position.set(...p); const y = V(u), x = V(ri); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y).normalize())); m.scale.set(...s); return m; }
  limb(a, b, r1, r2, c, o) { const k = (r2 / r1).toFixed(2), d = V(b).sub(V(a)), l = d.length() || .001; if (!CYL.has(k)) CYL.set(k, new T.CylinderGeometry(r2 / r1, 1, 1, 16)); const m = this.mesh(CYL.get(k), c, o); m.position.copy(V(a)).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP3, d.normalize()); m.scale.set(r1, l, r1); if (!o?.cut) { this.ball(a, r1, c, o); this.ball(b, r2, c, o); } }
  spike(a, d, l, r, c, o) { const m = this.mesh(CONE, c, o); m.position.set(...a); m.quaternion.setFromUnitVectors(UP3, V(d).normalize()); m.scale.set(r, l, r); return m; }
  box(p, s, c, o) { const m = this.mesh(BOX, c, o); m.position.set(...p); m.scale.set(...s); return m; }
  torus(p, n, R, r, c, o) { const k = (r / R).toFixed(3); if (!TOR.has(k)) TOR.set(k, new T.TorusGeometry(1, r / R, 10, 40)); const m = this.mesh(TOR.get(k), c, o); m.position.set(...p); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), V(n).normalize()); m.scale.setScalar(R); return m; }
  plate(key, pts, c, t, o = {}) { return this.mesh(plate(key, pts, t, o.w), c, o); }
  /** 点の並びにそった、太さの変わる管（髪・角・ひも） */
  sweep(pts, rs, c, o = {}) {
    const n = pts.length, N = o.n ?? 9, P = [], I = []; let u = null;
    for (let i = 0; i < n; i++) { const t = v.norm(v.sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])); u = v.norm(v.perp(u ?? (Math.abs(t[2]) > .9 ? [0, 1, 0] : [0, 0, 1]), t)); if (v.len(u) < .5) u = v.norm(v.perp([0, 1, .3], t)); const w = v.cross(t, u), r = Array.isArray(rs) ? rs[Math.min(rs.length - 1, i)] : rs; for (let j = 0; j < N; j++) { const a = j / N * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(pts[i][0] + u[0] * x + w[0] * y, pts[i][1] + u[1] * x + w[1] * y, pts[i][2] + u[2] * x + w[2] * y); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
    const c0 = P.length / 3; P.push(...pts[0], ...pts[n - 1]); for (let j = 0; j < N; j++) { I.push(c0, j, (j + 1) % N); const b = (n - 1) * N; I.push(c0 + 1, b + (j + 1) % N, b + j); }
    return this.raw(P, I, c, o);
  }
  raw(P, I, c, o) { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.bin.push(g); return this.mesh(g, c, o); }
  /** 点のます目（布）。rows＝[上の列の点…, 次の列…]。closed＝輪になっている */
  cloth(rows, c, o = {}) { const n = rows[0].length, P = [], I = []; for (const r of rows) for (const p of r) P.push(p[0], p[1], p[2]); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - (o.closed ? 0 : 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, b, a + n, b, b + n, a + n); } return this.raw(P, I, c, o); }
  /** 物を、向き k（先の方）と f（刃の側）に合わせて置く。中の座標は +Y＝先、+X＝刃や表の側 */
  put(p, k, f, make, s = 1) { const g = new T.Group(), y = v.norm(k); let x = v.perp(f, y); if (v.len(x) < .02) x = v.perp([1, .3, .1], y); x = v.norm(x); g.position.set(...p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(x), V(y), V(v.cross(x, y)))); g.scale.setScalar(s); make(new Pen(g, this.bin)); this.g.add(g); return g; }
  // ---- 光（見る人の方を向く板で描く） ----
  /** ぼけた丸い光。add＝足し算（まぶしい光）、add を切ると、けむりや影 */
  glow(p, r, c, a = 1, add = true, sy = 1) { if (a <= .02 || r <= 0) return; const s = new T.Sprite(memo(`sp${c}|${q20(a)}|${add}`, () => new T.SpriteMaterial({ map: soft(), color: c, opacity: q20(a), transparent: true, depthWrite: false, depthTest: true, blending: add ? T.AdditiveBlending : T.NormalBlending }))); s.position.set(...p); s.scale.set(r * 2, r * 2 * sy, 1); s.renderOrder = 5; this.g.add(s); return s; }
  /** 光の柱（1枚の絵）。x＝まん中、y＝下のはし */
  shaft(x, y, w, h, c, a, z = -.1) { if (a <= .02) return; const s = new T.Sprite(memo(`sh${c}|${q20(a)}`, () => new T.SpriteMaterial({ map: shaft(), color: c, opacity: q20(a), transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); s.center.set(.5, 0); s.position.set(x, y, z); s.scale.set(w, h, 1); s.renderOrder = 3; this.g.add(s); return s; }
  /** 画面に平行な、平らな形 */
  flat(P, I, c, a = 1, add = false, z = 6) { if (a <= .02) return; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); this.bin.push(g); const m = new T.Mesh(g, paint(c, { flat: 1, a: Math.min(.99, a), add })); m.renderOrder = z; this.g.add(m); return m; }
  /** 輪（ry で、つぶして床や斜めの輪に見せる）。from〜to は、かく範囲（度） */
  ring(p, R, w, c, a = 1, { ry = 1, rx = 1, from = 0, to = 360, add = true, tilt = 0, z = 6 } = {}) { const N = 56, P = [], I = [], ct = Math.cos(tilt / 57.3), st = Math.sin(tilt / 57.3); for (let i = 0; i <= N; i++) { const t = (from + (to - from) * i / N) / 57.3; for (const r of [R, Math.max(0, R - w)]) { const x = Math.cos(t) * r * rx, y = Math.sin(t) * r * ry; P.push(p[0] + x * ct - y * st, p[1] + x * st + y * ct, p[2]); } } for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); return this.flat(P, I, c, a, add, z); }
  /** 三日月（斬撃）。ang＝まん中の向き、spread＝広がり（度）、w＝まん中の太さ */
  moon(p, R, ang, spread, w, c, a = 1, { ry = 1, add = true, z = 6 } = {}) { const N = 40, P = [], I = []; for (let i = 0; i <= N; i++) { const k = i / N, t = (ang - spread / 2 + spread * k) / 57.3, h = Math.sin(k * Math.PI) ** .8 * w; for (const r of [R, R - h]) P.push(p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r * ry, p[2]); } for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); return this.flat(P, I, c, a, add, z); }
  /** 太さのある線（先を細くできる） */
  dash(a, b, w0, w1, c, al = 1, add = true, z = 6) { const d = v.norm(v.sub(b, a)), n = [-d[1], d[0], 0]; return this.flat([...v.add(a, n, w0), ...v.add(a, n, -w0), ...v.add(b, n, w1), ...v.add(b, n, -w1)], [0, 1, 2, 2, 1, 3], c, al, add, z); }
  /** 多角形（画面に平行） */
  poly(p, pts, c, a = 1, add = false, z = 6, rot = 0, s = 1) { const cs = Math.cos(rot / 57.3) * s, sn = Math.sin(rot / 57.3) * s, P = [...p], I = []; pts.forEach(([x, y], i) => { P.push(p[0] + x * cs - y * sn, p[1] + x * sn + y * cs, p[2]); I.push(0, i + 1, (i + 1) % pts.length + 1); }); return this.flat(P, I, c, a, add, z); }
  done() { for (const g of this.bin) g.dispose(); this.bin.length = 0; }
}
export { T, INK, shade, mixc };
