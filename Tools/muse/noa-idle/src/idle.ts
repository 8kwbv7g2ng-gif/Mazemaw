// @ts-nocheck
import { FrameHero } from "./frames.ts"; import sheet from "./sheet.json";
// 静かな待機（ユーザーが選んだ）：剣をはねるのは呼吸2回に1回＝約10秒に1回。1呼吸を長くし、呼吸は6割、剣のはねは3分の1、ひざの沈みは4割
const L = 3.8, LEN = 4.8, LOOP = LEN * 2, QB = .6, QU = .33, QD = .4, S = x => x * x * (3 - 2 * x), C = x => Math.min(1, Math.max(0, x)), at = (t, K) => { let i = 1; while (i < K.length - 1 && K[i][0] < t) i++; const [a, x] = K[i - 1], [b, y] = K[i]; return x + (y - x) * S(C((t - a) / (b - a))); };
const rot = (p, o, q) => { const x = p[0] - o[0], y = p[1] - o[1], c = Math.cos(q), s = Math.sin(q); return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
// 1枚の立ち絵から、待機「剣を肩にかつぐ」の1周を作る。u＝秒。足は動かさない
function move(js, u) {
  const o = {}; for (const n in js) o[n] = [...js[n]];
  const rest = u % LOOP >= LEN; u = u % LEN * L / LEN; const b = QB * (.5 - .5 * Math.cos(6.2832 * u / L)), sh = (ns, x, y) => { for (const n of ns) { o[n][0] += x; o[n][1] += y; } };
  const up = rest ? 0 : QU * at(u, [[0, 0], [1.75, 0], [2.05, 1], [2.32, -.32], [2.55, .12], [2.8, 0], [L, 0]]), dip = rest ? 0 : QD * at(u, [[0, 0], [1.6, 0], [1.85, 1], [2.05, -.3], [2.32, .7], [2.7, 0], [L, 0]]);
  sh(["hip", "h1", "h2", "cl"], -1 * b, 3 - 4 * b + 4 * dip); sh(["k1", "k2"], 2 * dip, 1.5 * dip);
  sh(["neck"], -3 * b, 4 - 11 * b + 5 * dip); sh(["top"], -5 * b + 2 * dip, 4 - 12 * b + 6 * dip); sh(["sh"], -4 * b, 5 - 13 * b + 4 * dip); sh(["el"], -5 * b + 3 * up, 5 - 11 * b + 3 * dip - 6 * up);
  sh(["wr", "po", "ti"], -4 * b + 3 * up, 5 - 13 * b + 3 * dip - 22 * up); sh(["s0", "s1"], 2 * b, 2 - 5 * b + 3 * dip);
  const q = .012 * b + .14 * up; for (const n of ["po", "ti"]) o[n] = rot(o[n], o.wr, q);
  return o;
}
window.boot = async (src) => {
  const im = new Image(); im.src = src; await im.decode(); const V = [640, 10, 720, 1070];
  const mk = (w, h, v) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), glow = [.43, .61, 1]; return new FrameHero(c, { stance: 0, glow, motions: {} }, sheet, im, v); };
  const h = mk(720, 1070, V), out = Object.assign(document.createElement("canvas"), { width: 1080, height: 1080 }), g = out.getContext("2d"), base = { ...h.joints };
  for (const n in h.pose["0"]) base[n] = [...h.pose["0"][n]];
  // 刃は曲がらない：つばより先は、剣の骨だけで動かす
  { const q = h.meshes["0"].arm, po = base.po, ti = base.ti, dx = ti[0] - po[0], dy = ti[1] - po[1], l = Math.hypot(dx, dy);
    for (let v = 0; v < q.rest.length / 2; v++) { const x = q.rest[v * 2] - po[0], y = q.rest[v * 2 + 1] - po[1], s = (x * dx + y * dy) / l, d = Math.abs(x * dy - y * dx) / l, k = C((s - 105) / 25) * C((92 - d) / 14); for (let i = 0; i < 3; i++) q.weights[v * 3 + i] = q.weights[v * 3 + i] * (1 - k) + (i === 2 ? k : 0); } }
  let prev = 0; h.step(0);
  window.frame = t => { const n = Math.max(1, Math.round((t - prev) * 240)); for (let i = 1; i <= n; i++) { const u = prev + (t - prev) * i / n; h.joints = move(base, (u - (t - prev) / n + LOOP) % LOOP); h.calmness = 1; const keep = h.joints.hip; h.step((t - prev) / n); } prev = t; h.joints = move(base, t % LOOP); h.draw();
    g.fillStyle = "#1e1a24"; g.fillRect(0, 0, 1080, 1080); g.fillStyle = "#2f2838"; g.fillRect(0, 985, 1080, 95); g.drawImage(h.canvas, 180, -8); return out.toDataURL("image/jpeg", .93); };
  window.start = t => { prev = t; h.joints = move(base, t % LOOP); };
  window.raw = u => { h.lag = [0, 0]; h.joints = move(base, u); h.draw(); return h.canvas.toDataURL("image/png"); };
  window.ok = 1;
};
