// 線と塗りの道具。キャラの絵と同じ描き方（細いインクの線・平らな塗り・かたい影）で、顔・面・頭巾・持ち物を描き足すために使う。
// 同じ種から始めるので、何度作っても同じ絵になる
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const N = 1000; const INK = "#1b1318";
const mk = (w = N, h = N) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.lineCap = g.lineJoin = "round"; return g; };
/** 点を通るなめらかな線。[x,y,1] は角 */
function curve(p, closed)
{
    const out = [], n = p.length, at = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < (closed ? n : n - 1); i++)
    {
        const a = at(i), b = at(i + 1), z = a[2] ? a : at(i - 1), y = b[2] ? b : at(i + 2), S = 14;
        for (let k = 0; k < S; k++) { const t = k / S, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(d => 0.5 * (2 * a[d] + (b[d] - z[d]) * t + (2 * z[d] - 5 * a[d] + 4 * b[d] - y[d]) * t2 + (3 * a[d] - z[d] - 3 * b[d] + y[d]) * t3))); }
    }
    if (!closed) out.push(p[n - 1].slice(0, 2)); return out;
}
const path = q => { const s = new Path2D(); q.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
const shape = p => { const s = path(curve(p, true)); s.closePath(); return s; };
/** 入りと抜きのある線。w＝太さ、a・b＝両端の細さ（0〜1） */
function pen(g, p, w = 4, col = INK, a = 0.15, b = 0.1, raw = false)
{
    const q = raw ? p : curve(p), L = [], R = [], n = q.length; if (n < 2) return; const ph = rnd() * 9;
    for (let i = 0; i < n; i++)
    {
        const t = i / (n - 1), u = q[Math.max(0, i - 1)], v = q[Math.min(n - 1, i + 1)], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1;
        const env = Math.min(1, a + (1 - a) * Math.min(1, t / 0.28), b + (1 - b) * Math.min(1, (1 - t) / 0.4)), ww = w / 2 * env * (0.9 + 0.16 * Math.sin(t * 7 + ph));
        L.push([q[i][0] - dy / l * ww, q[i][1] + dx / l * ww]); R.unshift([q[i][0] + dy / l * ww, q[i][1] - dx / l * ww]);
    }
    g.fillStyle = col; g.fill(path([...L, ...R]));
}
/** 1枚の部品。base＝地の色、sh＝[形,色,濃さ]の影や光（部品の中だけに塗る）、ln＝中の線、w＝輪郭の太さ */
function part(g, p, base, { sh = [], ln = [], w = 5, open = false, tex = 0.5, line = INK, soft = [] } = {})
{
    const c = mk(), s = shape(p); c.fillStyle = base; c.fill(s); c.globalCompositeOperation = "source-atop";
    for (const [x, y, r, col, al] of soft) { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col + "00"); c.globalAlpha = al; c.fillStyle = q; c.fillRect(0, 0, N, N); }
    for (const [q, col, al = 1] of sh) { c.globalAlpha = al; c.fillStyle = col; c.fill(shape(q)); }
    c.globalAlpha = tex; c.drawImage(grain(), 0, 0); c.globalAlpha = 1;
    for (const [q, lw = 3, col = INK, a, b] of ln) pen(c, q, lw, col, a, b);
    g.drawImage(c.canvas, 0, 0);
    if (w) { const q = curve(p, true); q.push(q[0], q[1]); pen(g, q, w, line, 0.9, 0.9, true); }
}
let gr; function grain()
{
    if (gr) return gr.canvas; gr = mk(); const d = gr.createImageData(N, N);
    const small = mk(90, 90), sd = small.createImageData(90, 90); for (let i = 0; i < sd.data.length; i += 4) { const v = rnd() * 255; sd.data[i] = sd.data[i + 1] = sd.data[i + 2] = v < 128 ? 0 : 255; sd.data[i + 3] = 34 * Math.abs(v - 128) / 128; } small.putImageData(sd, 0, 0);
    for (let i = 0; i < d.data.length; i += 4) { const v = rnd(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v < 0.5 ? 0 : 255; d.data[i + 3] = Math.abs(v - 0.5) * 40; } gr.putImageData(d, 0, 0); gr.imageSmoothingQuality = "high"; gr.drawImage(small.canvas, 0, 0, N, N); return gr.canvas;
}
/** 髪の束。根もとから先へ、先細りの形。pts＝通り道、w＝根もとの太さ */
function lock(g, pts, w, base, dark, lite, lw = 3.4)
{
    const q = curve(pts), L = [], R = [], n = q.length;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), u = q[Math.max(0, i - 1)], v = q[Math.min(n - 1, i + 1)], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1, ww = w / 2 * Math.sqrt(Math.min(1, t / 0.16)) * Math.pow(1 - t, 0.62) * (0.72 + 0.56 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.2))); L.push([q[i][0] - dy / l * ww, q[i][1] + dx / l * ww]); R.push([q[i][0] + dy / l * ww, q[i][1] - dx / l * ww]); }
    const c = mk(); c.fillStyle = base; c.fill(path([...L, ...R.slice().reverse()])); c.globalCompositeOperation = "source-atop";
    c.fillStyle = dark; c.fill(path([...L, ...q.slice().reverse()])); c.globalAlpha = 0.9;
    if (lite) { const a = Math.floor(n * 0.2), b = Math.floor(n * 0.48); pen(c, q.slice(a, b).map((p, i) => [p[0] + (R[a + i][0] - p[0]) * 0.5, p[1] + (R[a + i][1] - p[1]) * 0.5]), w * 0.17, lite, 0, 0, true); }
    c.globalAlpha = 0.55; for (const k of [0.35, -0.3]) pen(c, q.map((p, i) => { const e = k > 0 ? R[i] : L[i]; return [p[0] + (e[0] - p[0]) * Math.abs(k) * 1.6, p[1] + (e[1] - p[1]) * Math.abs(k) * 1.6]; }).slice(2, Math.floor(n * 0.86)), 2, INK, 0, 0, true);
    c.globalAlpha = 0.3; c.drawImage(grain(), 0, 0); g.drawImage(c.canvas, 0, 0); pen(g, L, lw, INK, 0.2, 0.3, true); pen(g, R, lw, INK, 0.2, 0.3, true);
}
const off = (p, dx, dy, s = 1) => p.map(q => [q[0] * s + dx, q[1] * s + dy, ...(q[2] ? [1] : [])]);
/** しわ：影のくさび＋光の筋＋インクの線。w＝影の太さ */
function fold(c, p, w, dark, lite, k = 1)
{
    const q = curve(p), n = q.length, sh = (d) => q.map((v, i) => { const u = q[Math.max(0, i - 1)], z = q[Math.min(n - 1, i + 1)], dx = z[0] - u[0], dy = z[1] - u[1], l = Math.hypot(dx, dy) || 1; return [v[0] - dy / l * d, v[1] + dx / l * d]; });
    c.globalAlpha = 0.62; pen(c, sh(w * 0.42), w, dark, 0.1, 0.05, true); c.globalAlpha = 0.5; if (lite) pen(c, sh(-w * 0.34), w * 0.42, lite, 0, 0, true); c.globalAlpha = 1; if (k) pen(c, q, 2.9 * k, INK, 0.2, 0.05, true);
    if (w > 14) { c.globalAlpha = 0.5; for (let i = Math.floor(n * 0.2); i < n * 0.7; i += 5) { const a = q[i], b = sh(w * (0.75 + rnd() * 0.3))[i]; pen(c, [a, b.map((v, d) => v + (d ? 9 : 0))], 1.7, INK, 0.6, 0, true); } c.globalAlpha = 1; }
}
/** しわのある布。folds＝[点, 太さ] の並び */
function cloth(g, p, [base, dark, lite], folds, o = {})
{
    part(g, p, base, { ...o, w: 0 });
    const c = mk(); c.fillStyle = "#000"; c.fill(shape(p)); c.globalCompositeOperation = "source-in"; c.clearRect(0, 0, N, N); c.globalCompositeOperation = "source-over";
    c.save(); c.clip(shape(p)); for (const [q, w, k] of folds) fold(c, q, w, dark, lite, k); c.restore(); g.drawImage(c.canvas, 0, 0);
    if (o.w !== 0) { const q = curve(p, true); q.push(q[0], q[1]); pen(g, q, o.w ?? 5, INK, 0.9, 0.9, true); }
}
/** 毛の流れ：根もとの列から先の列へ、束を順に重ねる */
function hair(g, locks, col, lw = 3) { for (const [p, w] of locks) lock(g, p, w, ...col, lw); }
/** 傷・よごれ・縫い目 */
function stitch(g, p, col, gap = 13, len = 7) { const q = curve(p); let d = 0; for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); d += l; if (d > gap) { d = 0; const dx = (q[i][0] - q[i - 1][0]) / l, dy = (q[i][1] - q[i - 1][1]) / l; pen(g, [[q[i][0], q[i][1]], [q[i][0] + dx * len, q[i][1] + dy * len]], 2.4, col, 0.8, 0.8, true); } } }
function lantern(g, x, y, s)
{
    const T = p => off(p, x, y, s), m = ["#8a6a3c", "#4c3822", "#d9b36a"]; const q = g.createRadialGradient(x, y + 30 * s, 4, x, y + 30 * s, 170 * s); q.addColorStop(0, "rgba(255,190,96,.6)"); q.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = q; g.fillRect(x - 180 * s, y - 150 * s, 360 * s, 360 * s);
    pen(g, T([[-26, -34], [-20, -72], [0, -84], [20, -72], [26, -34]]), 5 * s, INK, 0.8, 0.8); pen(g, T([[-26, -34], [-20, -72], [0, -84], [20, -72], [26, -34]]), 2.4 * s, m[2], 0.8, 0.8);
    part(g, T([[-32, -10, 1], [32, -10, 1], [36, 70, 1], [-36, 70, 1]]), "#ffcf7a", { w: 4 * s, tex: 0.1, soft: [[x, y + 36 * s, 34 * s, "#fffbe6", 1]], sh: [[T([[-32, -10], [-18, -10], [-20, 70], [-36, 70]]), "#e08a3a", 0.6], [T([[18, -10], [32, -10], [36, 70], [20, 70]]), "#e08a3a", 0.5]] });
    pen(g, T([[-9, -10], [-10, 70]]), 4 * s, INK, 0.9, 0.9); pen(g, T([[11, -10], [12, 70]]), 4 * s, INK, 0.9, 0.9);
    part(g, T([[-20, -34, 1], [20, -34, 1], [42, -6, 1], [-42, -6, 1]]), m[0], { w: 4 * s, sh: [[T([[-42, -6], [-20, -34], [-6, -34], [-12, -6]]), m[1], 0.8]] }); part(g, T([[-42, 68, 1], [42, 68, 1], [38, 88, 1], [-38, 88, 1]]), m[0], { w: 4 * s, sh: [[T([[-42, 68], [-10, 68], [-12, 88], [-38, 88]]), m[1], 0.8]] });
}
/** 細い髪の流れ。1本ずつ、太さと明るさを変えて重ねる（元絵の髪と同じ描き方）。p＝通り道、w0・w1＝根もとと先の広がり */
function strands(g, p, w0, w1, n, [base, dark, lite])
{
    const q = curve(p), m = q.length, nor = q.map((v, i) => { const u = q[Math.max(0, i - 1)], z = q[Math.min(m - 1, i + 1)], dx = z[0] - u[0], dy = z[1] - u[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
    for (let k = 0; k < n; k++)
    {
        const o = (rnd() - 0.5) * 2, end = Math.floor(m * (0.62 + rnd() * 0.38)), wob = (rnd() - 0.5) * 5, f = k / n, col = f < 0.3 ? dark : f < 0.42 ? INK : rnd() < 0.62 ? base : rnd() < 0.55 ? lite : dark;
        const st = Math.floor(m * rnd() * 0.16); const s = q.slice(st, end).map((v, j) => { const i = j + st, t = i / (m - 1), d = o * (w0 + (w1 - w0) * t) / 2 + Math.sin(t * 5 + o * 3) * wob; return [v[0] + nor[i][0] * d, v[1] + nor[i][1] * d]; });
        pen(g, s, f < 0.3 ? 8 : f < 0.42 ? 5.5 : 1.6 + rnd() * 2.6, col, 0.04, 0.03, true);
    }
}
/** 革ひも（縫い目つき）と、留め金 */
const LEATHER = ["#5f3a27", "#341d17", "#9a6440"], BRASS = "#b98f4a";
const strap = (g, a, b, w, col = LEATHER) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; part(g, [[a[0] + nx, a[1] + ny, 1], [a[0] - nx, a[1] - ny, 1], [b[0] - nx, b[1] - ny, 1], [b[0] + nx, b[1] + ny, 1]], col[0], { w: 4, sh: [[[[a[0] + nx, a[1] + ny], [a[0], a[1]], [b[0], b[1]], [b[0] + nx, b[1] + ny]], col[1], 0.6]] }); for (const k of [0.68, -0.68]) stitch(g, [[a[0] + nx * k, a[1] + ny * k], [b[0] + nx * k, b[1] + ny * k]], col[2], 14, 7); };
const stud = (g, x, y, r = 10) => { g.fillStyle = BRASS; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#f0d596"; g.beginPath(); g.arc(x + r * 0.25, y - r * 0.3, r * 0.34, 0, 7); g.fill(); g.lineWidth = 2.8; g.strokeStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
