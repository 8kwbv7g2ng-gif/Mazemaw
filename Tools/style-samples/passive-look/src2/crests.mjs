// 2回目の見本で使う「紋章」の形。白＝形、黒＝すきま。ここでは形だけを作り、金属の質感は relief.py が付ける。
// 使い方（リポジトリの一番上で）：node Tools/style-samples/passive-look/src2/crests.mjs <出す場所>
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), OUT = process.argv[2] || ".", N = Number(process.env.N || 1100), D = Math.PI / 180, f = n => n.toFixed(2);

/** 刃や羽根の形：根元から先へ、曲がりながら細くなる。w＝いちばん太い所の半分、peak＝太い所の位置、root＝根元の太さの割合 */
function leaf(x0, y0, x1, y1, bend, w, peak = 0.35, root = 0.25)
{
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), cx = (x0 + x1) / 2 - dy / L * bend, cy = (y0 + y1) / 2 + dx / L * bend, l = [], r = [];
    for (let i = 0; i <= 28; i++)
    {
        const t = i / 28, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1, tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy), k = Math.hypot(tx, ty);
        const h = w * (t < peak ? root + (1 - root) * Math.sin(t / peak * Math.PI / 2) : Math.cos((t - peak) / (1 - peak) * Math.PI / 2) ** 0.85);
        l.push([x - ty / k * h, y + tx / k * h]); r.push([x + ty / k * h, y - tx / k * h]);
    }
    return "M" + [...l, ...r.reverse()].map(p => f(p[0]) + " " + f(p[1])).join("L") + "Z";
}
const polar = (r, a, cx = 0, cy = 0) => [cx + Math.cos(a * D) * r, cy + Math.sin(a * D) * r];
/** 先が細くなる弧 */
function arc(r, a0, a1, w, cx = 0, cy = 0, fat = 0.5)
{
    const o = [], i = [], n = 48;
    for (let k = 0; k <= n; k++) { const t = k / n, a = a0 + (a1 - a0) * t, h = w * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(fat))) ** 0.8; o.push(polar(r + h, a, cx, cy)); i.push(polar(r - h, a, cx, cy)); }
    return "M" + [...o, ...i.reverse()].map(p => f(p[0]) + " " + f(p[1])).join("L") + "Z";
}
const on = (d, gap = 0, t = "") => (gap ? `<path d="${d}" ${t} fill="#000" stroke="#000" stroke-width="${gap * 2}" stroke-linejoin="round"/>` : "") + `<path d="${d}" ${t} fill="#fff"/>`, cut = (d, t = "") => `<path d="${d}" ${t} fill="#000"/>`, line = (d, w, t = "") => `<path d="${d}" ${t} fill="none" stroke="#000" stroke-width="${w}" stroke-linejoin="miter"/>`;
const range = n => Array.from({ length: n }, (_, i) => i);

/** 手数の達人：5本の苦無を、扇のように構える。うしろに、斬ったあとの弧 */
function many()
{
    let s = "";
    for (const m of [1, -1]) s += on(arc(92, -90 + m * 78, -90 + m * 176, 5.2, 0, 0, 0.36)) + on(arc(80, -90 + m * 104, -90 + m * 168, 2.4, 0, 0, 0.4));
    for (const a of [-60, 60, -30, 30, 0])
    {
        const t = `transform="rotate(${a} 0 58) translate(0 ${a ? 4 : -2}) scale(0.94)"`;
        s += `<circle cy="55" r="10.5" fill="#000" ${t}/><circle cy="55" r="8.4" fill="#fff" ${t}/><circle cy="55" r="4.4" fill="#000" ${t}/>` + on("M-3.8 47L3.8 47L4.6 14L-4.6 14Z", 2.2, t) + range(3).map(k => line(`M-7 ${41 - k * 9}L7 ${36 - k * 9}`, 1.5, t)).join("");
        s += on("M0 16L13 2L9 -22L0 -92L-9 -22L-13 2Z", 2.6, t) + cut(leaf(0, 4, 0, -56, 0, 1.4, 0.2, 0.4), t);
    }
    return s;
}
/** 先手の連撃：3枚の札が、日の出のように真っ先に開く */
function first()
{
    let s = "";
    for (const k of range(11)) { const a = -90 + (k - 5) * 18, b = 52, [x0, y0] = polar(b, a, 0, 14), [x1, y1] = polar(k % 2 ? 122 : 94, a, 0, 14); s += on(leaf(x0, y0, x1, y1, 0, k % 2 ? 6.2 : 3.4, 0.3, 0.6)); }
    s += on(arc(84, 18, 162, 5.5, 0, 14)) + on(arc(71, 34, 146, 2.4, 0, 14));
    const w = 25, h = 40, c = 6, card = `M${-w + c} ${-h}L${w - c} ${-h}L${w} ${-h + c}L${w} ${h - c}L${w - c} ${h}L${-w + c} ${h}L${-w} ${h - c}L${-w} ${-h + c}Z`;
    for (const [a, d] of [[-34, 46], [34, 46], [0, 58]])
    {
        const t = `transform="rotate(${a} 0 62) translate(0 ${62 - d})"`;
        s += on(card, 3, t) + line(`M${-w + 7.5} ${-h + 5}L${w - 7.5} ${-h + 5}L${w - 5} ${-h + 7.5}L${w - 5} ${h - 7.5}L${w - 7.5} ${h - 5}L${-w + 7.5} ${h - 5}L${-w + 5} ${h - 7.5}L${-w + 5} ${-h + 7.5}Z`, 1.7, t) + line("M2 2L2 -3.5L-5 -3.5L-5 8L8.5 8L8.5 -10L-11.5 -10L-11.5 15L11.5 15", 3.1, t);
    }
    return s;
}
/** 軽業：つばさの生えた苦無 */
function light()
{
    let s = "";
    for (const m of [1, -1])
    {
        const t = `transform="scale(${m} 1)"`;
        for (const k of range(7)) { const a = -64 + k * 15.5, L = 98 - k * 9.5 - (k === 0 ? 4 : 0), x0 = 15 + k * 1.2, y0 = -14 + k * 6.2, [dx, dy] = polar(L, a); s += on(leaf(x0, y0, x0 + dx * 0.92, y0 + dy, -11 + k * 0.6, 7.6 - k * 0.35, 0.55, 0.45), 1.3, t); }
        for (const k of range(5)) { const a = -52 + k * 20, L = 40 - k * 3.5, x0 = 11 + k, y0 = -12 + k * 7.5, [dx, dy] = polar(L, a); s += on(leaf(x0, y0, x0 + dx, y0 + dy, -5, 6.4, 0.5, 0.6), 1.3, t); }
    }
    s += `<circle cy="-84" r="13" fill="#000"/><circle cy="-84" r="10.5" fill="#fff"/><circle cy="-84" r="5.6" fill="#000"/>`;
    s += on("M-4.6 -74L4.6 -74L5.6 -34L-5.6 -34Z", 2.4) + range(4).map(k => line(`M-7 ${-66 + k * 9}L7 ${-71 + k * 9}`, 1.6)).join("");
    return s + on("M0 -36L16 -20L10.5 8L0 100L-10.5 8L-16 -20Z", 2.8) + cut(leaf(0, -20, 0, 62, 0, 1.6, 0.2, 0.4));
}
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: N, height: N } });
for (const [i, s] of [many(), first(), light()].entries())
{
    writeFileSync(OUT + "/crest_" + (i + 1) + ".svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-115 -115 230 230">${s}</svg>`);
    await p.setContent(`<body style="margin:0;background:#000"><svg width="${N}" height="${N}" viewBox="-115 -115 230 230">${s}</svg>`); await p.screenshot({ path: OUT + "/mask_" + (i + 1) + ".png" });
}
await b.close();
