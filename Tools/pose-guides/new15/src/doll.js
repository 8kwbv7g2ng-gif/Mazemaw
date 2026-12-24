// まだ絵の無い15人の、構えと動きの案を描くマネキン。色・髪・服・持ち物を付けて、立ち絵の感じが分かるようにしてある。ゲームには入らない
// 座標はメートル。x＝画面の右（敵の方）、y＝上、z＝手前。R＝本人の右（手前に見える）、L＝本人の左（奥）
import * as T from "three";
const D = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const add = (p, d, l) => p.clone().addScaledVector(d, l), lerp = (a, b, k) => a.clone().lerp(b, k), arr = a => V(...a);
const dirY = a => V(Math.sin(a * D), 0, Math.cos(a * D)), rightY = a => V(-Math.cos(a * D), 0, Math.sin(a * D));
const perp = (v, n) => add(v, n, -v.dot(n));

// ---- 塗り：影は1段だけ、暗い輪郭線（いまの5人の絵の、線とベタ塗りに寄せる） ----
const ramp = new T.DataTexture(new Uint8Array([118, 118, 200, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
const mats = new Map(), INK = "#1b1520";
const paint = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, o.glow ? new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o.a ?? 1, side: T.DoubleSide }) : new T.MeshToonMaterial({ color: c, gradientMap: ramp, side: T.DoubleSide, transparent: !!o.a, opacity: o.a ?? 1 })); return mats.get(k); };
const line = w => { const k = "line" + w; if (!mats.has(k)) mats.set(k, new T.ShaderMaterial({ side: T.BackSide, clipping: true, uniforms: { w: { value: w }, c: { value: new T.Color(INK) } }, vertexShader: "#include <clipping_planes_pars_vertex>\nuniform float w;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);mvPosition.xyz+=normalize(normalMatrix*normal)*w;gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}", fragmentShader: "#include <clipping_planes_pars_fragment>\nuniform vec3 c;void main(){\n#include <clipping_planes_fragment>\ngl_FragColor=linearToOutputTexel(vec4(c,1.));}" })); return mats.get(k); };
const SPH = new T.SphereGeometry(1, 26, 18), CONE = new T.ConeGeometry(1, 1, 16).translate(0, .5, 0), BOX = new T.BoxGeometry(1, 1, 1), CYL = new Map();

/** 描き方の切りかえ。halo＝玉やランタンのまわりの、うすい光を描く（画像AIに渡す見本では消す） */
export const OPT = { halo: true };
class Pen {
  constructor(g) { this.g = g; }
  mesh(geo, c, o = {}) { const q = new T.Group(), m = new T.Mesh(geo, paint(c, o)); q.add(m); if (!o.glow && !o.bare) q.add(geo.userData.edge ? new T.Mesh(geo.userData.edge, paint(INK, { glow: 1 })) : new T.Mesh(geo, line(o.w ?? .009))); this.g.add(q); return q; }
  ball(p, r, c, o) { const m = this.mesh(SPH, c, o); m.position.copy(p); m.scale.setScalar(r); return m; }
  egg(p, u, ri, s, c, o) { const m = this.mesh(SPH, c, o); m.position.copy(p); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ri, u, ri.clone().cross(u).normalize())); m.scale.set(...s); return m; }
  limb(a, b, r1, r2, c, o) { const k = (r2 / r1).toFixed(2), d = b.clone().sub(a), l = d.length() || .001; if (!CYL.has(k)) CYL.set(k, new T.CylinderGeometry(r2 / r1, 1, 1, 18)); const m = this.mesh(CYL.get(k), c, o); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(r1, l, r1); this.ball(a, r1, c, o); this.ball(b, r2, c, o); }
  spike(a, d, l, r, c, o) { const m = this.mesh(CONE, c, o); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); m.scale.set(r, l, r); }
  tube(pts, r, c, o) { return this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, r, 10), c, o); }
  /** 先へ行くほど細くなる管（角・髪） */
  horn(pts, r1, r2, c, o) { const cv = new T.CatmullRomCurve3(pts), n = 14; for (let i = 0; i < n; i++) { const k = i / n, a = cv.getPoint(k), b = cv.getPoint((i + 1) / n), ra = r1 + (r2 - r1) * k, rb = r1 + (r2 - r1) * (i + 1) / n; this.limb(a, b, ra, rb, c, o); } }
  /** 輪の並びを面でつなぐ。gap＝開けておく角度（コートの前） */
  loft(rings, c, o = {}) { const n = rings[0].length, pos = [], ix = []; rings.forEach(r => r.forEach(p => pos.push(p.x, p.y, p.z))); for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - (o.open ? 1 : 0); j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.mesh(g, c, o); }
  /** 物を、向き k（先の方）と f（刃の側）に合わせて置く */
  put(p, k, f, make, s = 1) { const g = new T.Group(), y = k.clone().normalize(); let x = perp(f, y); if (x.lengthSq() < 1e-4) x = perp(V(1, .3, .1), y); x.normalize(); g.position.copy(p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); g.scale.setScalar(s); make(new Pen(g)); this.g.add(g); }
}
const slab = (pts, t) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2); };
/** 平らな板。輪郭線は、ひと回り大きく薄い、暗い板で出す */
const plate = (pts, t = .02, w = .011) => {
  const n = pts.length, area = pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % n]; return a + x * v - u * y; }, 0), sg = Math.sign(area), nor = i => { const [x, y] = pts[i], [u, v] = pts[(i + 1) % n], l = Math.hypot(u - x, v - y) || 1; return [(v - y) / l * sg, -(u - x) / l * sg]; };
  const big = pts.map(([x, y], i) => { const a = nor((i + n - 1) % n), b = nor(i), m = [a[0] + b[0], a[1] + b[1]], l = Math.max(.7, (m[0] ** 2 + m[1] ** 2) / 2); return [x + m[0] / l * w, y + m[1] / l * w]; }), g = slab(pts, t); g.userData.edge = slab(big, t * .7); return g; };

// ---- 持ち物。原点＝にぎる所、+Y＝先、+X＝刃や表の側 ----
const STEEL = "#cfd6dc", WOOD = "#8a5a36", GOLD = "#e0a83c", DARK = "#3a2c2a";
const saw = (() => { const o = [], i = [], n = 11; for (let k = 0; k <= n; k++) { const a = k / n; o.push([a * .62, .10 + Math.sin(a * 2.2) * .13 - a * a * .22]); i.push([a * .60, .0 + Math.sin(a * 2.2) * .10 - a * a * .17 + (k % 2 ? .035 : 0)]); } return plate([...o, ...i.reverse()], .018); })();
export const ITEMS = {
  scythe(p) { p.limb(V(0, -.55, 0), V(0, .92, 0), .018, .018, "#54343c"); const b = p.mesh(saw, STEEL); b.position.set(-.03, .86, 0); p.ball(V(0, .90, 0), .035, "#54343c"); for (const y of [-.06, .30]) p.limb(V(0, y - .05, 0), V(0, y + .05, 0), .024, .024, "#8d2f55"); },
  heavy(p) { p.limb(V(0, -.16, 0), V(0, .16, 0), .021, .021, "#efe8dc"); p.mesh(plate([[-.075, .18], [.085, .18], [.095, 1.22], [-.02, 1.42], [-.075, 1.30]], .026), "#aab0b6"); p.mesh(BOX, "#6b2a2c").position.set(0, .17, 0); p.g.children.at(-1).scale.set(.20, .035, .06); for (const y of [.30, .36, .42]) { p.mesh(BOX, "#efe8dc").position.set(.005, y, 0); p.g.children.at(-1).scale.set(.175, .04, .036); } },
  great(p) { p.limb(V(0, -.18, 0), V(0, .16, 0), .022, .022, DARK); p.ball(V(0, -.20, 0), .036, "#8b8f94"); p.mesh(BOX, "#8b8f94").position.set(0, .18, 0); p.g.children.at(-1).scale.set(.36, .05, .06); p.mesh(plate([[-.10, .2], [.10, .2], [.11, .62], [.075, .66], [.11, .72], [.105, 1.22], [0, 1.45], [-.105, 1.22], [-.11, .5]], .03), "#b9bfc4"); p.mesh(BOX, "#7d8388", { bare: 1 }).position.set(0, .72, 0); p.g.children.at(-1).scale.set(.035, .9, .036); },
  shield(p) { const c = new T.CylinderGeometry(.36, .36, .05, 32); const a = p.mesh(c, "#b5372c"); a.rotation.z = Math.PI / 2; const r = p.mesh(new T.TorusGeometry(.345, .028, 10, 40), GOLD); r.rotation.y = Math.PI / 2; p.spike(V(.02, 0, 0), V(1, 0, 0), .15, .09, GOLD); for (let i = 0; i < 6; i++) p.spike(V(.02, Math.sin(i * 1.047) * .22, Math.cos(i * 1.047) * .22), V(1, 0, 0), .06, .03, STEEL); },
  buckler(p) { const s = p.mesh(plate([[-.22, .24], [0, .29], [.22, .24], [.21, -.05], [0, -.33], [-.21, -.05]], .04), "#3f73ad"); s.rotation.y = Math.PI / 2; const h = p.mesh(plate([[-.03, .22], [.03, .22], [.03, .05], [.15, .05], [.15, -.01], [.03, -.01], [.03, -.24], [-.03, -.24], [-.03, -.01], [-.15, -.01], [-.15, .05], [-.03, .05]], .05), "#f0dfb4", { w: .004 }); h.rotation.y = Math.PI / 2; h.position.x = .004; },
  spear(p) { p.limb(V(0, -.75, 0), V(0, .95, 0), .018, .018, WOOD); p.mesh(plate([[0, 1.28], [.055, 1.08], [.03, .95], [-.03, .95], [-.055, 1.08]], .018), STEEL); p.limb(V(0, .88, 0), V(0, .96, 0), .027, .027, GOLD); p.limb(V(0, -.05, 0), V(0, .30, 0), .021, .021, "#4a3a30"); },
  sword(p) { p.limb(V(0, -.12, 0), V(0, .08, 0), .016, .016, "#f3f0e8"); p.mesh(BOX, GOLD).position.set(0, .10, 0); p.g.children.at(-1).scale.set(.11, .022, .05); p.mesh(plate([[-.016, .11], [.018, .11], [.016, .86], [-.006, .94]], .01), "#e6ecf0", { w: .006 }); },
  sheath(p, c = "#2b2f52") { p.limb(V(0, 0, 0), V(0, .84, 0), .024, .02, c); p.limb(V(0, .02, 0), V(0, .06, 0), .028, .028, GOLD); },
  sheathed(p, c = "#7c3b22") { p.limb(V(0, 0, 0), V(0, .84, 0), .025, .02, c); p.limb(V(0, .02, 0), V(0, .06, 0), .029, .029, GOLD); p.limb(V(0, -.22, 0), V(0, -.02, 0), .017, .017, "#efe6d4"); p.mesh(BOX, GOLD).position.set(0, 0, 0); p.g.children.at(-1).scale.set(.10, .022, .05); },
  orb(p) { if (OPT.halo) p.ball(V(0, 0, 0), .19, "#c9a4ff", { glow: 1, a: .20 }); p.ball(V(0, 0, 0), .115, "#a88be8"); p.ball(V(.03, .04, .075), .035, "#ffffff", { glow: 1, a: .9 }); p.tube([V(-.06, .07, .08), V(-.01, .02, .117), V(-.03, -.03, .113), V(.03, -.07, .09)], .004, "#f6eeff", { glow: 1 }); },
  dimorb(p) { p.ball(V(0, 0, 0), .115, "#7d7590"); p.tube([V(-.06, .07, .08), V(-.01, .02, .117), V(-.03, -.03, .113), V(.03, -.07, .09)], .004, "#1b1520", { glow: 1 }); },
  ring(p) { for (const [r, w] of [[.52, .013], [.40, .008]]) { const t = p.mesh(new T.TorusGeometry(r, w, 8, 60), "#8a5cf0", { glow: 1, a: .85 }); t.rotation.y = Math.PI / 2; } for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.limb(V(0, Math.cos(a) * .42, Math.sin(a) * .42), V(0, Math.cos(a) * .50, Math.sin(a) * .50), .010, .010, "#8a5cf0", { glow: 1 }); } p.limb(V(0, 0, 0), V(0, .34, .08), .012, .008, "#8a5cf0", { glow: 1 }); p.limb(V(0, 0, 0), V(0, -.06, .24), .012, .008, "#8a5cf0", { glow: 1 }); },
  vial(p, c = "#a8d048") { p.limb(V(0, -.05, 0), V(0, .03, 0), .034, .034, c, { w: .006 }); p.limb(V(0, .05, 0), V(0, .085, 0), .015, .015, "#e9efe8", { w: .006 }); p.limb(V(0, .09, 0), V(0, .105, 0), .018, .018, WOOD, { w: .006 }); },
  vials(p) { [["#a8d048", -.075], ["#d86aa8", 0], ["#69c3c9", .075]].forEach(([c, x], i) => p.put(V(x, .06, i * .012), V(x * 3.2, 1, 0), V(1, 0, 0), q => ITEMS.vial(q, c))); },
  needles(p) { for (const [y, z] of [[.09, 0], [0, .03], [-.09, -.02]]) { p.spike(V(0, y, z), V(1, y * 1.2, 0), .26, .011, STEEL, { w: .005 }); p.ball(V(0, y, z), .017, "#a8d048", { w: .005 }); } },
  smoke(p) { for (const [x, y, z, r] of [[0, .1, .1, .17], [.2, .16, -.1, .2], [-.2, .12, 0, .15], [.34, .06, .1, .14], [.1, .34, 0, .15], [.3, .42, -.1, .11]]) p.ball(V(x, y, z), r, "#a9c77c", { glow: 1, a: .55 }); },
  lantern(p, on = 1) { p.tube([V(-.05, .13, 0), V(0, .2, 0), V(.05, .13, 0)], .008, DARK); if (on && OPT.halo) p.ball(V(0, 0, 0), .26, "#ffcf6e", { glow: 1, a: .20 }); p.ball(V(0, 0, 0), .062, on ? "#ffdf8a" : "#8a6a48", on ? { glow: 1 } : {}); for (const y of [-.095, .095]) { p.mesh(BOX, DARK).position.set(0, y, 0); p.g.children.at(-1).scale.set(.15, .025, .15); } for (const [x, z] of [[-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) p.limb(V(x, -.09, z), V(x, .09, z), .008, .008, DARK, { w: .004 }); p.spike(V(0, .1, 0), V(0, 1, 0), .06, .07, DARK); },
  lanternoff(p) { ITEMS.lantern(p, 0); },
  shovel(p) { p.limb(V(0, -.42, 0), V(0, .52, 0), .018, .018, WOOD); p.limb(V(-.06, -.44, 0), V(.06, -.44, 0), .018, .018, WOOD); const b = p.mesh(plate([[-.11, .50], [.11, .50], [.115, .72], [.06, .84], [0, .88], [-.06, .84], [-.115, .72]], .022), "#9aa1a8"); b.rotation.y = Math.PI / 2; },
  flute(p) { p.limb(V(0, -.24, 0), V(0, .34, 0), .02, .017, "#b98046"); for (let i = 0; i < 5; i++) p.ball(V(.017, .02 + i * .055, 0), .007, INK, { bare: 1 }); p.limb(V(0, -.24, 0), V(0, -.20, 0), .025, .025, "#4f8f86"); },
  beast(p, c = "#5fb7ab") { const g = "#dff5ee"; p.egg(V(0, .24, 0), V(0, 1, 0), V(0, 0, 1), [.10, .11, .19], c); p.ball(V(.20, .36, 0), .10, c); p.egg(V(.29, .335, 0), V(0, 1, 0), V(0, 0, 1), [.045, .04, .06], g); p.ball(V(.345, .35, 0), .014, INK, { bare: 1 }); for (const z of [-.05, .05]) { p.spike(V(.17, .43, z), V(-.35, 1, z * 5), .17, .035, c); p.ball(V(.275, .385, z * .9), .014, INK, { bare: 1 }); } for (const [x, z] of [[.12, .06], [.12, -.06], [-.11, .06], [-.11, -.06]]) p.limb(V(x, .20, z), V(x + .02, .035, z), .035, .028, c); p.horn([V(-.17, .27, 0), V(-.30, .34, 0), V(-.36, .50, 0), V(-.28, .60, 0)], .05, .02, c); p.ball(V(-.28, .60, 0), .035, g); },
  leap(p) { ITEMS.beast(p, "#74d6c8"); },
  book(p) { for (const s of [-1, 1]) { const b = p.mesh(BOX, "#241d2c"); b.scale.set(.03, .27, .20); b.position.set(-.028, 0, s * .098); b.rotation.y = s * .28; const q = p.mesh(BOX, "#efe4cb", { w: .005 }); q.scale.set(.026, .24, .175); q.position.set(.004, 0, s * .095); q.rotation.y = s * .28; } },
  shut(p) { p.mesh(BOX, "#241d2c").scale.set(.075, .27, .20); const q = p.mesh(BOX, "#efe4cb", { bare: 1 }); q.scale.set(.05, .245, .205); const g = p.mesh(BOX, "#7a57c8", { bare: 1 }); g.scale.set(.079, .09, .07); },
  curse(p) { for (const [x, y, r] of [[.0, 0, .11], [.16, .07, .075], [.18, -.08, .06], [.31, .0, .05]]) { p.ball(V(x, y, 0), r * 1.6, "#6a3fc0", { glow: 1, a: .25 }); p.ball(V(x, y, 0), r, "#2a1b3e"); } },
  wand(p) { p.limb(V(0, -.06, 0), V(0, .28, 0), .014, .010, "#4b3140"); p.ball(V(0, .30, 0), .026, "#7a57c8"); },
  toy(p) { p.limb(V(0, -.09, 0), V(0, .06, 0), .017, .017, "#f4ede0"); p.ball(V(0, -.11, 0), .028, "#d5453d"); p.mesh(BOX, "#e0a83c").position.set(0, .08, 0); p.g.children.at(-1).scale.set(.17, .035, .05); p.mesh(plate([[-.03, .10], [.03, .10], [.03, .52], [0, .62], [-.03, .52]], .016), "#e6ecf0"); },
  balls(p) { [["#d5453d", -.17, .05], ["#f4ede0", 0, .22], ["#3f7a45", .18, .06]].forEach(([c, x, y]) => p.ball(V(x, y, 0), .055, c)); },
  flower(p) { p.limb(V(0, -.05, 0), V(0, .16, 0), .007, .007, "#3f7a45", { w: .004 }); for (let i = 0; i < 6; i++) p.ball(V(Math.cos(i * 1.047) * .04, .19 + Math.sin(i * 1.047) * .04, 0), .025, "#d5453d", { w: .005 }); p.ball(V(0, .19, .01), .022, "#e0a83c", { w: .004 }); },
  purse(p) { p.egg(V(0, -.02, 0), V(0, 1, 0), V(1, 0, 0), [.105, .10, .075], "#e8b23a"); p.limb(V(-.06, .075, 0), V(.06, .075, 0), .02, .02, "#a8741c"); for (const x of [-.018, .018]) p.ball(V(x, .108, 0), .02, "#f7dc8a"); },
  empty(p) { p.egg(V(0, 0, 0), V(0, 1, 0), V(1, 0, 0), [.085, .09, .03], "#e8b23a"); p.limb(V(-.06, -.08, 0), V(.06, -.08, 0), .018, .018, "#a8741c"); },
  coins(p) { for (const [x, y, z, a] of [[0, 0, 0, .2], [.13, 0, .06, 1.2], [-.12, 0, .05, 2], [.24, 0, -.04, .6], [.06, 0, -.09, 0]]) { const c = p.mesh(new T.CylinderGeometry(.034, .034, .012, 18), "#f2c34d", { w: .006 }); c.position.set(x, .012 + y, z); c.rotation.y = a; } },
  spill(p) { for (const [x, y, a] of [[0, 0, .3], [.10, .11, 1.2], [.19, -.05, 2], [.06, -.18, .9], [.22, .16, .1]]) { const c = p.mesh(new T.CylinderGeometry(.036, .036, .012, 18), "#f2c34d", { w: .006 }); c.position.set(x, y, a * .03); c.rotation.set(1.2 + a, a, a); } },
  dagger(p) { p.limb(V(0, -.07, 0), V(0, .05, 0), .016, .016, "#5a3b2c"); p.mesh(BOX, GOLD).position.set(0, .06, 0); p.g.children.at(-1).scale.set(.10, .02, .04); p.mesh(plate([[-.02, .07], [.024, .07], [.02, .30], [-.004, .37]], .012), "#e6ecf0", { w: .006 }); },
  dice(p) { const b = p.mesh(BOX, "#f4ede0"); b.scale.setScalar(.12); b.rotation.set(.3, .5, .2); p.ball(V(.012, .02, .073), .017, "#c0403a", { bare: 1 }); },
  specs(p) { for (const s of [-1, 1]) p.mesh(new T.TorusGeometry(.036, .006, 8, 24), "#2a2630", { w: .003 }).position.set(s * .044, 0, 0); p.limb(V(-.01, 0, 0), V(.01, 0, 0), .005, .005, "#2a2630", { bare: 1 }); },
  star(p) { for (const [x, y] of [[0, 0], [.16, .10], [.27, -.03], [.42, .08]]) p.ball(V(x, y, 0), .022, "#f6e9a8", { glow: 1 }); p.tube([V(0, 0, 0), V(.16, .10, 0), V(.27, -.03, 0), V(.42, .08, 0)], .005, "#c9a4ff", { glow: 1 }); },
  hit(p) { for (let i = 0; i < 9; i++) { const a = i * .7; p.spike(V(Math.cos(a) * .06, Math.sin(a) * .06, 0), V(Math.cos(a), Math.sin(a), 0), .10 + (i % 2) * .09, .022, "#ffb85c", { glow: 1 }); } },
};

// ---- 骨 ----
function ik(a, t, l1, l2, pole) { const d = t.clone().sub(a), L = Math.max(.12, Math.min(d.length(), (l1 + l2) * .995)); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); let p = perp(pole, d); if (p.lengthSq() < 1e-5) p = perp(V(.1, -1, .2), d); p.normalize(); return [add(add(a, d, c), p, h), add(a, d, L)]; }
export const BASE = { x: 0, y: .83, lean: 4, yaw: 70, cy: 68, roll: 0, hd: [76, 4], RF: [-.15, 0, .10, 62, 0], LF: [.16, 0, -.08, 78, 0], RH: [-.06, .80, .28], LH: [.20, .82, -.18] };
function solve(P, C) {
  const B = C.bk ?? 1, hip = V(P.x, P.y, 0), pf = dirY(P.yaw), pr0 = rightY(P.yaw), up = add(UP.clone().multiplyScalar(Math.cos(P.lean * D)), pf, Math.sin(P.lean * D)).normalize();
  const turn = v => v.applyAxisAngle(up, P.roll * D), cr = turn(perp(rightY(P.cy), up).normalize()), pr = turn(perp(pr0, up).normalize()), cf = up.clone().cross(cr).negate().normalize(); if (cf.dot(dirY(P.cy)) < 0 && Math.abs(P.lean) < 60 && !P.roll) cf.negate();
  const chest = add(hip, up, .34), neck = add(hip, up, .51), hf = dirY(P.hd[0]).multiplyScalar(Math.cos(P.hd[1] * D)).addScaledVector(UP, -Math.sin(P.hd[1] * D)).normalize();
  const lie = Math.min(1, Math.max(0, (Math.abs(P.lean) - 40) / 40)), hu = perp(UP.clone().lerp(up, .35 + .65 * lie), hf).normalize(), H = C.head ?? 1, head = add(add(neck, up, .07 + .02 * H), lerp(UP, up, .4 + .6 * lie).normalize(), .10 * H).addScaledVector(hf, .025);
  const arms = [], legs = [];
  for (const [s, k] of [[1, "R"], [-1, "L"]]) {
    const sh = add(add(chest, up, .115), cr, s * .165 * (.55 + .45 * B)), pole = P["e" + k] ? arr(P["e" + k]) : add(add(V(0, -1, 0), cr, s * .45), pf, -.35), [el, hand] = ik(sh, P.at[k], .285, .305, pole);
    arms.push({ s, k, sh, el, hand });
    const F = P[k + "F"], hj = add(add(hip, pr, s * .085 * B), up, -.03), yd = dirY(F[3]), toe = F[4] || 0, an = V(F[0], F[1] + .075 + Math.sin(Math.max(0, toe) * D) * .15, F[2]), [kn, ak] = ik(hj, an, .385, .375, P["k" + k] ? arr(P["k" + k]) : add(yd, V(.25, .1, 0), 1)); kn.y = Math.max(.06, kn.y);
    legs.push({ s, hj, kn, ak, yd, toe });
  }
  return { hip, pf, up, cr, pr, cf, chest, neck, head, hf, hu, hr: hu.clone().cross(hf).normalize().negate(), arms, legs };
}

// ---- 体と服 ----
const legAt = (l, k) => k < .5 ? lerp(l.hj, l.kn, k * 2) : lerp(l.kn, l.ak, k * 2 - 1);
function skirt(p, J, o) {      // o: c 色, len 0〜1（足首まで）, r 太さ, flare 広がり, open 前を開ける, sway 後ろへ流す, edge すその色
  const N = 30, rows = 12, make = (k0, k1, grow, c, op) => { const rings = []; for (let i = 0; i <= rows; i++) { const k = k0 + (k1 - k0) * i / rows, a = legAt(J.legs[0], k * o.len), b = legAt(J.legs[1], k * o.len), m = lerp(a, b, .5), nx = lerp(legAt(J.legs[0], Math.min(1, k * o.len + .08)), legAt(J.legs[1], Math.min(1, k * o.len + .08)), .5), t = nx.sub(m); if (t.lengthSq() < 1e-6) t.set(0, -1, 0); t.normalize(); t.lerp(V(0, -1, 0), .5).normalize(); m.addScaledVector(V(-1, 0, 0), (o.sway ?? .05) * k * k); if (k < .12) m.addScaledVector(J.up, .10 * (1 - k / .12)); let ax = perp(a.clone().sub(b), t); const w = ax.length() / 2; if (w < 1e-3) ax = perp(J.pr, t); ax.normalize(); const az = ax.clone().cross(t).normalize(), R = (o.r ?? .13) + (o.flare ?? .06) * k + grow, ring = []; const front = Math.atan2(J.pf.dot(az), J.pf.dot(ax)), gap = op ? op * k : 0; for (let j = 0; j < N; j++) { const th = front + gap / 2 + (Math.PI * 2 - gap) * j / (N - (op ? 1 : 0)), wob = 1 + .06 * k * Math.sin(th * 7); const q = add(add(m, ax, Math.cos(th) * (w + R) * wob), az, Math.sin(th) * R * wob); q.y = Math.max(.012, q.y); ring.push(q); } rings.push(ring); } p.loft(rings, c, { open: !!op }); };
  make(0, 1, 0, o.c, o.open); if (o.edge) make(.88, 1.01, .014, o.edge, o.open); if (o.lining) make(.05, .985, -.014, o.lining, o.open);
}
function cape(p, J, o) {      // 背中の布。o: c, len, w, sway
  const rows = 12, N = 12, down = lerp(UP.clone().negate(), J.up.clone().negate(), .35).normalize(), rings = [];
  for (let i = 0; i <= rows; i++) { const k = i / rows, c = add(add(add(J.neck, J.pf, -.07 - .10 * Math.min(1, k * 3)), down, .0 + (o.len ?? .8) * k), V(-1, 0, 0), (o.sway ?? .15) * k * k), w = (o.w ?? .2) * (.75 + .45 * k), r = []; for (let j = 0; j <= N; j++) { const u = j / N * 2 - 1, q = add(add(c, J.cr, u * w), J.pf, u * u * .10 * (1 - k * .4) + Math.sin(u * 6 + k * 2) * .018 * k); q.y = Math.max(.012, q.y); r.push(q); } rings.push(r); }
  p.loft(rings, o.c, { open: true });
}
const headAt = (J, H, x, y, z) => add(add(add(J.head, J.hf, x * H), J.hu, y * H), J.hr, z * H);      // x＝顔の前、y＝上、z＝本人の右
function hair(p, J, C, o) {
  const H = C.head ?? 1, at = (...a) => headAt(J, H, ...a), dir = (x, y, z) => V(0, 0, 0).addScaledVector(J.hf, x).addScaledVector(J.hu, y).addScaledVector(J.hr, z), c = o.c;
  p.egg(at(-.022, .022, 0), J.hu, J.hr, [.112 * H, .132 * H, .117 * H], c);
  const lock = (a, d, l, r) => p.spike(at(...a), dir(...d), l * H, r * H, c, { w: .007 });
  p.egg(at(.052, .072, 0), J.hu, J.hr, [.086 * H, .046 * H, .062 * H], c, { w: .006 });      // 前髪
  if (o.k === "wild") for (const [a, d, l] of [[[-.05, .10, .03], [-.6, 1, .3], .15], [[-.09, .06, 0], [-1, .5, 0], .17], [[-.10, .0, .04], [-1, -.1, .3], .17], [[-.09, -.05, -.02], [-1, -.6, 0], .16], [[.01, .12, .02], [.1, 1, .3], .12], [[-.02, .05, .09], [-.5, .3, 1], .11], [[-.09, -.06, .06], [-.8, -.9, .5], .15]]) lock(a, d, l, .045);
  if (o.k === "mop") { for (const [a, d, l] of [[[-.07, .09, .02], [-1, .25, .2], .11], [[-.10, .02, .05], [-1, -.5, .3], .13], [[-.10, -.03, -.02], [-.7, -1, 0], .15], [[-.07, -.05, .07], [-.35, -1, .3], .15], [[-.02, .10, .05], [-.7, .55, .5], .08], [[.0, -.01, .10], [.1, -1, .35], .13], [[.05, .09, .04], [.7, -.35, .4], .09]]) lock(a, d, l, .05); }
  if (o.k === "bob") { p.egg(at(-.04, -.045, 0), J.hu, J.hr, [.118 * H, .105 * H, .095 * H], c); for (const z of [-.08, .0, .08]) lock([-.06, -.07, z], [-.35, -1, z * 2], .10, .042); }
  if (o.k === "short") for (const [a, d] of [[[-.09, -.02, .03], [-.7, -.8, .2]], [[-.08, -.04, -.03], [-.6, -1, 0]], [[-.05, .11, 0], [-1, .7, 0]], [[-.03, -.03, .095], [-.1, -1, .3]]]) lock(a, d, .10, .042);
  if (o.k === "tail" || o.k === "long") { const r = at(-.115, .06, 0), L = o.len ?? .5, w = o.sway ?? .14; p.ball(r, .036 * H, o.tie ?? "#c0403a"); p.horn([r, add(add(r, J.hf, -.09), UP, -.02), add(add(r, V(-1, 0, 0), .10 + w * .5), UP, -L * .55), add(add(r, V(-1, 0, 0), .06 + w), UP, -L)].map(q => (q.y = Math.max(.03, q.y), q)), .05, .012, c, { w: .007 }); lock([-.02, -.05, .10], [.1, -1, .1], .14, .028); }
  if (o.k === "flow") { const rows = []; for (let i = 0; i <= 8; i++) { const k = i / 8, L = o.len ?? .55, q = add(add(at(-.07, -.02, 0), V(-1, 0, 0), .03 + (o.sway ?? .1) * k * k), UP, -L * k), r = []; for (let j = 0; j <= 8; j++) { const u = j / 8 * 2 - 1, s = add(add(q, J.hr, u * .11 * (1 - k * .5) * H), J.hf, u * u * .07 * (1 - k)); s.y = Math.max(.02, s.y); r.push(s); } rows.push(r); } p.loft(rows, c, { open: true }); lock([-.0, -.05, .10], [.0, -1, .1], .20, .03); }
  if (o.k === "twin") for (const s of [-1, 1]) { const r = at(-.05, .05, s * .115), w = o.sway ?? .06; p.ball(r, .034 * H, o.tie ?? "#e0a83c"); p.horn([r, add(add(r, J.hr, s * .10), UP, .02), add(add(add(r, J.hr, s * .13), UP, -.18), V(-1, 0, 0), w * .6), add(add(add(r, J.hr, s * .10), UP, -.36), V(-1, 0, 0), w)].map(q => (q.y = Math.max(.03, q.y), q)), .05, .012, c, { w: .007 }); }
}
function hat(p, J, C, o) {
  const H = C.head ?? 1, at = (...a) => headAt(J, H, ...a), dir = (x, y, z) => V(0, 0, 0).addScaledVector(J.hf, x).addScaledVector(J.hu, y).addScaledVector(J.hr, z);
  if (o.k === "hood") { p.egg(at(-.03, .015, 0), J.hu, J.hr, [.135 * H, .155 * H, .135 * H], o.c); p.horn([at(-.10, .08, 0), at(-.18, .06, 0), at(-.22, -.02, 0)], .07, .018, o.c); p.egg(at(.052, -.012, 0), J.hu, J.hr, [.094 * H, .115 * H, .064 * H], C.skin); return true; }
  if (o.k === "horned") {      // 顔が見える兜。眉間にしわ
    p.egg(at(-.03, .025, 0), J.hu, J.hr, [.128 * H, .142 * H, .134 * H], o.c); p.egg(at(.050, -.018, 0), J.hu, J.hr, [.094 * H, .104 * H, .070 * H], C.skin); p.egg(at(.006, .078, 0), J.hu, J.hr, [.112 * H, .020 * H, .124 * H], GOLD, { w: .006 });
    for (const s of [-1, 1]) { p.limb(at(.134, .018, s * .014), at(.120, .036, s * .062), .010, .008, "#2c2024", { bare: 1 }); p.horn([at(-.01, .07, s * .11), at(-.01, .10, s * .20), at(.05, .20, s * .23), at(.13, .27, s * .19)], .040, .006, "#efe2c0"); }
    return true;
  }
  if (o.k === "round") { p.egg(at(-.01, .04, 0), J.hu, J.hr, [.142 * H, .122 * H, .142 * H], o.c); const t = p.mesh(new T.TorusGeometry(.150 * H, .022, 10, 36), o.c2); t.position.copy(at(-.008, .025, 0)); t.quaternion.setFromUnitVectors(V(0, 0, 1), J.hu); p.ball(at(-.01, .165, 0), .025, o.c2); }
  if (o.k === "jester") { p.egg(at(-.02, .03, 0), J.hu, J.hr, [.124 * H, .136 * H, .124 * H], o.c); const sw = o.sway ?? 0; [[1, o.c], [-1, o.c2]].forEach(([s, c]) => { const pts = [at(-.02, .10, s * .03), at(s * .07 - .03, .24, s * .07), at(s * .20 - .04 - sw, .27, s * .09), at(s * .27 - .04 - sw * 1.6, .15, s * .10)]; p.horn(pts, .075, .022, c); }); const t = p.mesh(new T.TorusGeometry(.120 * H, .018, 8, 32), GOLD); t.position.copy(at(-.01, .045, 0)); t.quaternion.setFromUnitVectors(V(0, 0, 1), J.hu); }
  return false;
}

/** 1人を描く。C＝見た目、Q＝姿勢 */
export function figure(C, Q) {
  const g = new T.Group(), p = new Pen(g), P = { ...BASE, ...Q }, B = C.bk ?? 1, W = { ...C, ...(Q.wear ?? {}) };
  P.at = { R: arr(P.RH), L: arr(P.LH) };
  if (P.lg != null && P.R) P.at.L = add(P.at.R, arr(P.R[1]).normalize(), P.lg);
  if (P.rg != null && P.L) P.at.R = add(P.at.L, arr(P.L[1]).normalize(), P.rg);
  const J = solve(P, C), H = C.head ?? 1, top = W.top, thick = W.armor ? 1.28 : 1;
  // 足
  for (const { s, hj, kn, ak, yd, toe } of J.legs) {
    const td = yd.clone().multiplyScalar(Math.cos(toe * D)).addScaledVector(UP, -Math.sin(toe * D)), f = (.8 + .2 * B) * thick; const lc = s < 0 && W.legL ? W.legL : null; p.limb(hj, kn, .068 * f * B ** .5, .050 * f, lc ?? W.legs); p.limb(kn, ak, .050 * f, .036 * f, lc ?? W.shin ?? W.legs); if (W.armor) p.ball(kn, .062 * f, W.top);
    p.limb(add(add(ak, td, -.03), UP, -.035), add(add(ak, td, .14), UP, -.043), .040 * f, .032 * f, W.boots);
    if (W.wrap) for (const k of [.25, .45, .65, .85]) p.limb(lerp(kn, ak, k - .02), lerp(kn, ak, k + .02), .052 - k * .008, .052 - k * .008, W.wrap, { w: .004 });
  }
  // 胴
  p.egg(add(J.hip, J.up, .02), J.up, J.pr, [.128 * B, .115, .108 * (.6 + .4 * B)], W.legs === W.top ? W.top : W.belly ?? W.legs); p.limb(add(J.hip, J.up, .06), add(J.chest, J.up, -.05), .098 * B, .112 * B, W.belly ?? top); p.egg(J.chest, J.up, J.cr, [.158 * B, .185, .112 * (.55 + .45 * B)], top); p.limb(add(J.neck, J.up, -.04), add(J.neck, J.up, .06), .042, .040, W.skin);
  if (W.belt) { const t = p.mesh(new T.TorusGeometry(1, .22, 8, 32), W.belt); t.position.copy(add(J.hip, J.up, .10)); t.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(J.pr, J.pr.clone().cross(J.up).normalize().negate(), J.up)); t.scale.set(.118 * B, .108 * (.6 + .4 * B), .13); }
  if (W.sash) p.limb(add(add(J.chest, J.up, .12), J.cr, .12), add(add(J.hip, J.up, .08), J.cr, -.10), .03, .03, W.sash);
  if (W.skirt) skirt(p, J, { ...W.skirt, ...(Q.skirt ?? {}) });
  if (W.cape) cape(p, J, { ...W.cape, ...(Q.cape ?? {}) });
  // 腕
  for (const { s, sh, el, hand } of J.arms) {
    const f = (.75 + .25 * B) * thick, wr = add(hand, hand.clone().sub(el).normalize(), -.05), slv = s < 0 && W.sleeveL ? W.sleeveL : W.sleeve, c = slv ?? top;
    p.limb(sh, el, .054 * f * B ** .4, .042 * f, W.bare ? W.skin : c); p.limb(el, wr, .041 * f, .030 * f, W.arm ?? (W.bare ? W.skin : c)); p.ball(hand, (s > 0 && W.fist ? .075 : .042) * (.8 + .2 * B), s > 0 && W.fist ? W.fist : W.glove ?? W.skin);
    if (W.wide) { const d = wr.clone().sub(el), a = lerp(el, wr, -.35), N = 18, rows = 6, ax = d.clone().normalize(), u = perp(V(0, -1, .01), ax).normalize(), v = u.clone().cross(ax).normalize(), rings = []; for (let i = 0; i <= rows; i++) { const k = i / rows, m = add(add(a, ax, d.length() * 1.25 * k), u, W.wide * .55 * k), r = .056 + W.wide * k, ring = []; for (let j = 0; j < N; j++) { const t = j / N * Math.PI * 2; ring.push(add(add(m, u, Math.cos(t) * r), v, Math.sin(t) * (.052 + .03 * k))); } rings.push(ring); } p.loft(rings, W.haori ?? c); if (W.cuff) p.loft([rings[rows - 1], rings[rows]].map(r => { const m = r.reduce((q, z) => q.add(z), V(0, 0, 0)).multiplyScalar(1 / N); return r.map(z => add(m, z.clone().sub(m), 1.05)); }), W.cuff); }
    if (W.wrap) for (const k of [.2, .45, .7, .92]) p.limb(lerp(el, wr, k - .03), lerp(el, wr, k + .03), .046 - k * .01, .046 - k * .01, W.wrap, { w: .004 });
    if (W.scar) for (const k of [.3, .55]) p.limb(add(lerp(sh, el, k), J.cr, s * .045 * B), add(add(lerp(sh, el, k), J.cr, s * .045 * B), V(.05, .05, 0), 1), .006, .006, "#8d3b32", { bare: 1 });
    if (W.pad) p.egg(add(sh, J.up, .02), J.up, J.cr, [.098 * B, .085 * B, .10 * B], W.pad);
  }
  if (W.haori) { const rows = 8, N = 22, rings = []; for (let i = 0; i <= rows; i++) { const k = i / rows, m = lerp(add(J.neck, J.up, -.02), add(J.hip, J.up, -.02), k), a = .085 + (.16 * B - .02) * Math.min(1, k * 4), b = .075 + .055 * Math.min(1, k * 4), ring = []; for (let j = 0; j < N; j++) { const t = .55 + (Math.PI * 2 - 1.1) * j / (N - 1); ring.push(add(add(m, J.cf, Math.cos(t) * b * 1.08), J.cr, Math.sin(t) * a * 1.08)); } rings.push(ring); } p.loft(rings, W.haori, { open: true }); }
  if (W.apron) { const a = add(J.hip, J.up, .10); [-1, 0, 1].forEach(i => p.put(add(add(add(a, J.pr, .13), J.pf, i * .075), J.up, -.09), J.up, J.pf, q => ITEMS.vial(q, ["#d86aa8", "#a8d048", "#69c3c9"][i + 1]), .85)); }
  // 頭
  const bareHead = W.hat && Q.nohat, hooded = W.hat && !bareHead && (W.hat.k === "hood" || W.hat.k === "horned");
  p.egg(J.head, J.hu, J.hr, [.096 * H, .124 * H, .108 * H], W.skin);
  if (W.hair && !hooded) hair(p, J, C, { ...W.hair, ...(Q.hair ?? {}) });
  const helm = W.hat && !bareHead ? hat(p, J, C, { ...W.hat, ...(Q.hat ?? {}) }) : false;
  if (bareHead && W.hat.k === "hood") p.egg(add(add(J.neck, J.pf, -.11), J.up, .02), J.up, J.cr, [.13, .08, .07], W.hat.c);
  if (!helm || hooded) { for (const s of [-1, 1]) { const e = headAt(J, H, .098 + (hooded ? .012 : 0), -.008, s * .040); if (Q.shut) p.limb(add(e, J.hr, -.014), add(e, J.hr, .014), .005, .005, INK, { bare: 1 }); else p.egg(e, J.hu, J.hr, [.011 * H, (W.narrow ? .007 : .019) * H, .010], W.eye ?? INK, { bare: 1 }); } if (W.nose) p.ball(headAt(J, H, .118, -.035, 0), .030, W.nose, { w: .006 }); else p.egg(headAt(J, H, .108, -.036, 0), J.hu, J.hr, [.011, .014, .014], W.skin, { w: .004 }); if (W.smile) p.tube([headAt(J, H, .086, -.066, -.036), headAt(J, H, .098, -.080, 0), headAt(J, H, .084, -.060, .040)], .005, "#7d2b2b", { bare: 1 }); }
  if (W.beard) { p.egg(headAt(J, H, .040, -.082, 0), J.hu, J.hr, [.074 * H, .058 * H, .070 * H], W.beard, { w: .007 }); p.egg(headAt(J, H, .006, -.045, 0), J.hu, J.hr, [.104 * H, .060 * H, .040 * H], W.beard, { w: .006 }); }
  if (W.ear) p.ball(headAt(J, H, -.005, -.085, .105), .018, W.ear, { w: .005 });
  if (W.specs && !Q.nospecs) { for (const s of [-1, 1]) { const m = p.mesh(new T.TorusGeometry(.034, .006, 8, 24), "#2a2630", { bare: 1 }); m.position.copy(headAt(J, H, .110, -.006, s * .042)); m.quaternion.setFromUnitVectors(V(0, 0, 1), J.hf); } p.limb(headAt(J, H, .105, 0, .075), headAt(J, H, .0, .0, .102), .005, .005, "#2a2630", { bare: 1 }); }
  if (W.scarf) { const o = { ...W.scarf, ...(Q.scarf ?? {}) }, t = p.mesh(new T.TorusGeometry(.095, .052, 12, 28), o.c); t.position.copy(add(J.neck, J.up, .05)); t.quaternion.setFromUnitVectors(V(0, 0, 1), J.up); const a = add(add(J.neck, J.pf, -.10), J.up, .04), sw = o.sway ?? .3, L = o.len ?? .7, rows = [], N = 12; for (let i = 0; i <= N; i++) { const k = i / N, q = add(add(a, V(-1, 0, 0), sw * k), UP, -L * k * (sw > .5 ? .35 : 1) + Math.sin(k * 7) * .035); q.y = Math.max(.02, q.y); const w = .055 + .02 * k; rows.push([add(add(q, V(0, 1, 0), w * (sw > .5 ? 1 : .2)), V(0, 0, 1), sw > .5 ? .02 : w), add(add(q, V(0, 1, 0), -w * (sw > .5 ? 1 : .2)), V(0, 0, 1), sw > .5 ? -.02 : -w)]); } p.loft(rows, o.c, { open: true }); }
  // 持ち物
  for (const a of J.arms) { const it = P[a.k]; if (!it) continue; const [n, k, f, slide = 0] = it, K = arr(k).normalize(); p.put(add(a.hand, K, -slide), it[4] ? K.clone().negate() : K, f ? arr(f) : V(1, 0, 0), ITEMS[n], it[4] ? 1.25 : 1); if (it[4]) p.limb(a.hand, add(a.hand, K, -slide), .006, .006, "#8a5a2a", { bare: 1 }); }
  for (const [n, at, k, f, s] of [...(Q.noback ? [] : W.back ?? []).map(b => { const q = add(add(add(J.chest, J.pf, b[1][0]), J.up, b[1][1]), J.cr, b[1][2]); const d = v => V(0, 0, 0).addScaledVector(J.pf, v[0]).addScaledVector(J.up, v[1]).addScaledVector(J.cr, v[2]); return [b[0], q, d(b[2]), d(b[3])]; }), ...(P.X ?? []).map(([n, a, k, f, s]) => [n, arr(a), arr(k || [0, 1, 0]), arr(f || [1, 0, 0]), s])]) p.put(at, k, f, ITEMS[n], s ?? 1);
  g.scale.setScalar(C.h ?? 1);
  if (P.lift) g.position.y = P.lift;
  return g;
}

// ---- 舞台 ----
const VIEW = 2.16, FLOOR = .14;
export class Stage {
  constructor() { this.gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); this.gl.setClearColor(0, 0); this.gl.clippingPlanes = [new T.Plane(V(0, 1, 0), .012)]; this.scene = new T.Scene(); this.scene.add(new T.HemisphereLight("#ffffff", "#9a8fa0", 1.6)); const s = new T.DirectionalLight("#fff4e0", 2.2); s.position.set(-2.5, 4, 4); this.scene.add(s); this.cam = new T.PerspectiveCamera(14, 1, .1, 50); const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(27,21,32,.55)"); r.addColorStop(.6, "rgba(27,21,32,.30)"); r.addColorStop(1, "rgba(27,21,32,0)"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); this.shade = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); this.scene.add(this.shade); }
  draw(C, Q, w, h) {
    const g = figure(C, Q), P = { ...BASE, ...Q }, s = C.h ?? 1; this.gl.setSize(w, h, false); this.cam.aspect = w / h; const zm = P.zoom ?? 1, mid = (VIEW / 2 - FLOOR) * zm, d = VIEW * zm / 2 / Math.tan(7 * D), cx = P.cx ?? 0; this.cam.position.set(cx, mid + .55, d); this.cam.lookAt(cx, mid, 0); this.cam.updateProjectionMatrix();
    const xs = [P.RF[0], P.LF[0], P.x], a = Math.min(...xs) * s - .25, b = Math.max(...xs) * s + .3; this.shade.position.set((a + b) / 2, -.004, 0); this.shade.scale.set((b - a) * 1.25, 1, .62); this.scene.add(g); this.gl.render(this.scene, this.cam); this.scene.remove(g); return this.gl.domElement;
  }
}
