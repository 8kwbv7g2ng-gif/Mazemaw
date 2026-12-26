// ゆれる物（布・髪・ひも）。体の動きに遅れて付いてくる。手で動かさず、ここで計算する
import { v, clamp } from "./body.mjs";
/** 線分 [a, b, 太さ] の中に入った点を、外へ押し出す */
const push = (p, caps) => { for (const [a, b, r] of caps) { const ab = v.sub(b, a), k = clamp(v.dot(v.sub(p, a), ab) / (v.dot(ab, ab) || 1)), c = v.add(a, ab, k), d = v.sub(p, c), l = v.len(d); if (l < r && l > 1e-5) { const q = r / l; p[0] = c[0] + d[0] * q; p[1] = c[1] + d[1] * q; p[2] = c[2] + d[2] * q; } } };
/** 布のます目。目標の形（体から決まる）を、ばねで追いかける。上の列はすぐ、すそはゆっくり */
export class Sheet {
  constructor(o = {}) { this.o = { w0: 42, w1: 9, z: .30, max: .55, ...o }; this.p = null; }
  step(dt, target, caps = [], t = 0) {
    const { w0, w1, z, max } = this.o, R = target.length; if (!this.p) { this.p = target.map(r => r.map(q => [...q])); this.q = target.map(r => r.map(() => [0, 0, 0])); return; }
    for (let i = 0; i < R; i++) { const k = i / (R - 1), w = w0 * (1 - k) ** 1.6 + w1 + (i === 0 ? 40 : 0), lim = max * k + .01; for (let j = 0; j < target[i].length; j++) { const p = this.p[i][j], q = this.q[i][j], g = target[i][j]; for (let c = 0; c < 3; c++) { q[c] += ((g[c] - p[c]) * w * w - q[c] * 2 * z * w) * dt; p[c] += q[c] * dt; } const d = v.sub(p, g), l = v.len(d); if (l > lim) { const s = lim / l; for (let c = 0; c < 3; c++) p[c] = g[c] + d[c] * s; } if (i > 0 && caps.length) push(p, caps); if (p[1] < .012) { p[1] = .012; if (q[1] < 0) q[1] = 0; } } }
  }
}
/** 髪の束は、顔の面（face）より前へ出さない（よつんばいから起きた時に、髪が頭の上をまわるのを防ぐ）。ひも・髪の束・長い布。n 個の点をつないだもの。wind＝後ろ（左）へなびく強さ（0＝まっすぐ垂れる） */
export class Chain {
  constructor(n, len, o = {}) { this.n = n; this.seg = len / (n - 1); this.o = { g: 9, wind: 0, wave: 1, drag: 2.2, stiff: .5, bend: 0, ...o }; this.p = null; }
  step(dt, root, dir, caps = [], t = 0, L = 0, face = null) {
    const { g, wind, wave, drag, stiff, bend } = this.o, n = this.n, s = this.seg, d0 = v.norm(dir), W = f => L ? Math.max(1, Math.round(L * f)) / L * Math.PI * 2 * t : t * f * Math.PI * 2;      // くり返す動きでは、ちょうど1周でつながる速さにする
    if (!this.p) { this.p = Array.from({ length: n }, (_, i) => v.add(root, v.norm(v.add(v.lerp(d0, [0, -1, 0], clamp(i / n * (1.4 - wind))), [-wind * .8, 0, 0])), s * i)); this.o0 = this.p.map(q => [...q]); }
    const P = this.p, O = this.o0, damp = Math.exp(-drag * dt);
    for (let i = 1; i < n; i++) { const p = P[i], o = O[i], k = i / n, ax = -wind * g * (1 + .30 * Math.sin(W(.55) - k * 3)), ay = -g + wind * g * (.86 + .55 * wave * Math.sin(W(.8) - k * 5.2)), az = wave * wind * g * .25 * Math.sin(W(.65) - k * 4); for (let c = 0; c < 3; c++) { const x = p[c]; p[c] = x + (x - o[c]) * damp + (c === 0 ? ax : c === 1 ? ay : az) * dt * dt; o[c] = x; } }
    P[0] = [...root]; for (let it = 0; it < 6; it++) {
      const want = v.add(P[0], d0, s); P[1] = v.lerp(P[1], want, stiff);
      for (let i = 1; i < n; i++) { const a = P[i - 1], b = P[i], d = v.sub(b, a), l = v.len(d) || 1e-6, e = (l - s) / l; if (i === 1) P[i] = v.add(b, d, -e); else { P[i - 1] = v.add(a, d, e * .5); P[i] = v.add(b, d, -e * .5); } }
      if (bend) for (let i = 2; i < n; i++) { const w = v.add(P[i - 1], v.sub(P[i - 1], P[i - 2]), 1); P[i] = v.lerp(P[i], w, bend); }
      P[0] = [...root];
    }
    for (let i = 1; i < n; i++) { if (caps.length) push(P[i], caps); if (face) { const d = v.dot(v.sub(P[i], face.p), face.n) - face.d; if (d > 0) P[i] = v.add(P[i], face.n, -d); } if (P[i][1] < .015) { P[i][1] = .015; O[i][0] += (P[i][0] - O[i][0]) * .3; } }
  }
}
/** ふりこ（ランタン・操り人形）。長さ len の糸の先が、遅れてゆれる */
export class Swing { constructor(len, o = {}) { this.len = len; this.o = { g: 9.8, drag: len < .3 ? 2.6 : 1.1, max: len < .3 ? 1.35 : 1.9, ...o }; this.a = 0; this.w = 0; this.was = null; }
  step(dt, root) { if (!this.was) { this.was = [...root]; this.vx = 0; return; } const vx = (root[0] - this.was[0]) / dt, ax = clamp((vx - this.vx) / dt, -120, 120); this.vx = vx; this.was = [...root]; this.w += (-this.o.g / this.len * Math.sin(this.a) - ax / this.len * Math.cos(this.a) - this.w * this.o.drag) * dt; this.w = clamp(this.w, -14, 14); const a = this.a + this.w * dt, m = this.o.max; if (Math.abs(a) > m) this.w *= -.25; this.a = clamp(a, -m, m); } }
