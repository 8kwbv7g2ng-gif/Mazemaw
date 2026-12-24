// 案C（版画）の5枚を作る。暗い紙に、明るい線と役割の色1色だけで刷った木版画のように描く。使い方：node make-c.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const SCALE = Number(process.env.SCALE || 7), OUT = process.env.OUT || new URL("..", import.meta.url).pathname;
const K = "#17131d", W = "#efe2c4";      // 墨・紙の明るい所
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pol = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], f = n => n.toFixed(2);
/** 彫刻刀のあと：細長いくさび形を、中心から外へ並べる */
const gouges = (cx, cy, r0, r1, n, col, o = {}) => { seed = o.seed || 11; let s = ""; for (let i = 0; i < n; i++) { const a = (o.a0 ?? 0) + (o.a1 ?? Math.PI * 2) * (i + 0.25 + rnd() * 0.5) / n; let r = r0 + rnd() * (o.jit ?? 5); while (r < r1) { const len = (o.len ?? 9) * (0.5 + rnd()), wd = (o.wd ?? 0.55) * (0.5 + rnd() * 0.8) * (0.6 + r / 60), [x0, y0] = pol(cx, cy, r, a), [x1, y1] = pol(cx, cy, r + len, a + (rnd() - 0.5) * 0.02), [mx, my] = pol(cx, cy, r + len * 0.62, a), nx = -Math.sin(a) * wd, ny = Math.cos(a) * wd; s += `M${f(x0)} ${f(y0)}Q${f(mx + nx)} ${f(my + ny)} ${f(x1)} ${f(y1)}Q${f(mx - nx)} ${f(my - ny)} ${f(x0)} ${f(y0)}Z`; r += len + 1.2 + rnd() * 3.5; } } return `<path d="${s}" fill="${col}"/>`; };
/** 横や斜めにそろえた彫りあと（面の陰） */
const cuts = (x, y, w, h, ang, gap, col, wd = 0.5, sd = 5) => { seed = sd; let s = ""; for (let v = -h; v < h * 2; v += gap) { let u = -w * 0.5 + rnd() * 5; while (u < w * 1.5) { const l = 4 + rnd() * 9, k = wd * (0.6 + rnd() * 0.7), yy = v + (rnd() - 0.5) * gap * 0.4; s += `M${f(u)} ${f(yy)}Q${f(u + l * 0.6)} ${f(yy + k)} ${f(u + l)} ${f(yy)}Q${f(u + l * 0.6)} ${f(yy - k)} ${f(u)} ${f(yy)}Z`; u += l + 0.8 + rnd() * 3; } } return `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="${s}" fill="${col}"/></g>`; };
const star = (x, y, r, col, k = 0.2, n = 4, rot = 0) => { let s = ""; for (let i = 0; i < n * 2; i++) { const [a, b] = pol(x, y, i % 2 ? r * k : r, rot - Math.PI / 2 + i * Math.PI / n); s += (i ? "L" : "M") + f(a) + " " + f(b); } return `<path d="${s}Z" fill="${col}"/>`; };
const flame = (x, y, r, c1, c2) => `<g transform="translate(${x} ${y}) scale(${r})"><path d="M0.2 -3.1C0.4 -1.9 1.9 -1.2 1.75 0.35C1.6 1.7 0.8 2.1 0 2.1C-0.9 2.1 -1.7 1.6 -1.75 0.4C-1.8 -0.5 -1.1 -0.9 -0.9 -1.7C-0.5 -1.4 -0.4 -1.1 -0.35 -0.8C0.1 -1.5 0.3 -2.2 0.2 -3.1Z" fill="${c1}"/><path d="M0.1 -1.1C0.3 -0.3 1.0 0 0.9 0.8C0.8 1.5 0.4 1.75 0 1.75C-0.5 1.75 -0.9 1.4 -0.85 0.8C-0.8 0.2 -0.1 -0.2 0.1 -1.1Z" fill="${c2}"/></g>`;

const ART = {
    // 連続斬り：赤い月が、5回の斬りで6つにずれる
    slayer(R)
    {
        const cx = 49, cy = 41, r = 25.5, ang = -34, h = 9.2; let s = gouges(cx, cy, 31, 80, 74, R + "", { wd: 0.75, len: 11 }), parts = "";
        const shift = [6.5, -4.5, 3.4, -3.6, 5.0, -7.0];
        for (let i = 0; i < 6; i++) { const y = -27.6 + i * h; parts += `<g transform="translate(${shift[i]} 0)" clip-path="url(#s${i})"><circle r="${r}" fill="${W}"/><circle r="${r}" fill="${R}" transform="translate(4.5 5)"/><g clip-path="url(#moon)">${cuts(-30, -30, 60, 60, 20, 3.1, K, 0.42, 9 + i)}</g><circle cx="-7" cy="-9" r="4.6" fill="${K}" opacity=".9"/><circle cx="-7.8" cy="-9.8" r="3.7" fill="${W}"/><circle cx="8" cy="3" r="6" fill="${K}"/><circle cx="7" cy="2.2" r="5" fill="${R}"/><circle cx="-5" cy="12" r="3" fill="${K}"/></g><clipPath id="s${i}"><rect x="-60" y="${f(y + 0.75)}" width="120" height="${f(h - 1.5)}"/></clipPath>`; }
        s += `<circle cx="${cx}" cy="${cy}" r="30.5" fill="${K}"/><g transform="translate(${cx} ${cy}) rotate(${ang})"><clipPath id="moon"><circle r="${r}" transform="translate(4.5 5)"/></clipPath>${parts}`;
        for (let i = 0; i < 5; i++) { const y = -27.6 + (i + 1) * h, l = 44 + (i % 2) * 9, o = i % 2 ? -4 : 5; s += `<path d="M${o - l} ${f(y)}Q${o} ${f(y - 1.7)} ${o + l} ${f(y)}Q${o} ${f(y + 1.7)} ${o - l} ${f(y)}Z" fill="${K}"/><path d="M${o - l + 1} ${f(y)}Q${o} ${f(y - 0.95)} ${o + l - 1} ${f(y)}Q${o} ${f(y + 0.95)} ${o - l + 1} ${f(y)}Z" fill="${W}"/>`; }
        return s + "</g>";
    },
    // 城壁：盾の形をした城。矢を寄せつけない
    guardian(R)
    {
        const sh = "M49 14L49 14M23 24L23 17L30 17L30 21L36 21L36 15L43 15L43 19L46 19L46 13L52 13L52 19L55 19L55 15L62 15L62 21L68 21L68 17L75 17L75 24L75 43C75 58 62 68 49 74C36 68 23 58 23 43Z";
        let s = gouges(49, 40, 30, 82, 70, R, { wd: 0.7, len: 10, seed: 23 }), b = "";
        seed = 5; for (let r = 0; r < 12; r++) for (let c = -1; c < 9; c++) { const x = 20 + c * 7.6 + (r % 2) * 3.8, y = 25 + r * 4.6, l = rnd(); b += `<rect x="${f(x + 0.45)}" y="${f(y + 0.45)}" width="6.7" height="3.7" rx=".5" fill="${x + 3 < 47 ? (l > 0.80 ? R : W) : (l > 0.86 ? W : R)}"/>`; }
        s += `<path d="${sh}" fill="${K}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="${sh}" fill="${K}" stroke="${W}" stroke-width="1.5" stroke-linejoin="miter"/><clipPath id="g"><path d="${sh}"/></clipPath><g clip-path="url(#g)">${b}<path d="M20 12H78V24.4H20Z" fill="${W}"/><path d="M49 12H78V24.4H49Z" fill="${R}"/><path d="M20 24.2H78" stroke="${K}" stroke-width="1.2"/></g>`;
        s += `<path d="M42 75V55C42 50 45 47 49 47C53 47 56 50 56 55V75Z" fill="${K}"/><path d="M44 71V55.4C44 51.6 46 49.4 49 49.4C52 49.4 54 51.6 54 55.4V71" fill="none" stroke="${W}" stroke-width="1"/><path d="M46.6 50V72M49 49.4V73M51.4 50V72M44 56H54M44 61H54M44 66H54" stroke="${W}" stroke-width=".7"/>`;
        for (const [x, y] of [[31, 32], [67, 32]]) s += `<path d="M${x - 2} ${y + 9}V${y + 1}Q${x} ${y - 2} ${x + 2} ${y + 1}V${y + 9}Z" fill="${K}" stroke="${K}" stroke-width="1.6"/>`;
        // 折れて落ちる矢
        const arrow = (x, y, a, l) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0H${l}" stroke="${K}" stroke-width="3.4"/><path d="M0 0H${l}" stroke="${W}" stroke-width="1.2"/><path d="M${l - 0.5} -2.4L${l + 5} 0L${l - 0.5} 2.4Z" fill="${W}" stroke="${K}" stroke-width=".9"/><path d="M1 0L-3.4 -2.7H0.2L4 0L0.2 2.7H-3.4Z" fill="${R}" stroke="${K}" stroke-width=".7"/></g>`;
        return s + arrow(2, 30, 14, 13) + arrow(4, 56, -26, 12) + arrow(96, 26, 160, 12) + arrow(94, 57, 208, 11) + star(20.5, 35, 4.6, W, 0.3, 5) + star(77.5, 33, 4.2, W, 0.3, 5);
    },
    // 星読み：星をうつす目
    tactician(R)
    {
        const eye = "M13 44Q31 22 49 22Q67 22 85 44Q67 65 49 65Q31 65 13 44Z"; let s = gouges(49, 43, 27, 84, 84, R, { wd: 0.62, len: 9, seed: 31 });
        s += `<path d="${eye}" fill="${K}" stroke="${K}" stroke-width="7" stroke-linejoin="round"/><path d="${eye}" fill="${W}"/><clipPath id="e"><path d="${eye}"/></clipPath><g clip-path="url(#e)">${gouges(49, 43.5, 20, 46, 46, K, { wd: 0.32, len: 6, seed: 3 })}<circle cx="49" cy="43.5" r="19.4" fill="${K}"/><circle cx="49" cy="43.5" r="17.8" fill="${R}"/>${gouges(49, 43.5, 9.5, 14.5, 40, K, { wd: 0.55, len: 6.5, jit: 1.5, seed: 8 })}<circle cx="49" cy="43.5" r="10.6" fill="${K}"/><path d="M10 20H88V30Q49 14 10 38Z" fill="${K}" opacity=".9"/></g>`;
        s += `<path d="${eye}" fill="none" stroke="${K}" stroke-width="2.2"/><path d="M10.5 45Q30 19.4 49 19.4Q68 19.4 87.5 45" fill="none" stroke="${W}" stroke-width="1.5" stroke-linecap="round"/><path d="M18 50Q33 67.6 49 67.6Q65 67.6 80 50" fill="none" stroke="${W}" stroke-width="1" stroke-linecap="round"/>`;
        s += star(49, 43.5, 11.5, W, 0.16, 4) + star(49, 43.5, 6.2, W, 0.3, 4, Math.PI / 4) + `<circle cx="49" cy="43.5" r="1.3" fill="${K}"/><circle cx="41.5" cy="35.5" r="2.1" fill="${W}"/>`;
        // まつ毛のように並ぶ星
        for (let i = 0; i < 7; i++) { const a = Math.PI * (1.17 + i * 0.11), [x, y] = pol(49, 58, 47 + (i % 2) * 2, a), [x1, y1] = pol(49, 58, 40.8, a); s += `<path d="M${f(x)} ${f(y)}L${f(x1)} ${f(y1)}" stroke="${K}" stroke-width="3"/><path d="M${f(x)} ${f(y)}L${f(x1)} ${f(y1)}" stroke="${W}" stroke-width=".9"/>` + star(x, y, i % 2 ? 4 : 5.6, K, 0.45) + star(x, y, i % 2 ? 3 : 4.6, W, 0.24); }
        return s;
    },
    // 命の灯火：両手で包む火と、仲間4人の火
    cleric(R)
    {
        let s = gouges(49, 38, 21, 84, 78, R, { wd: 0.72, len: 10, seed: 41 }) + `<circle cx="49" cy="39" r="22.5" fill="${K}"/>` + gouges(49, 39, 15.5, 21, 34, W, { wd: 0.5, len: 5, jit: 1, seed: 6 });
        // 手：片手を描いて、左右に写す
        const palm = "M49 71C42 72.5 34 71 28.5 65.5C24 61 21.8 55 21 48.5C20.6 45.6 23.6 44.4 25.2 47L29.4 54.6C28.6 49.4 27.6 43.6 27.4 38.6C27.3 35.6 30.7 35 31.5 37.9L34.6 50.2C34.6 45 34.7 39.8 35.2 35.4C35.6 32.7 38.8 32.9 39 35.6L39.6 51.4C40.6 48.8 41.4 46.4 42.6 44.4C44 42.2 46.6 43.6 46 46C45 50.6 44.6 54.4 46 58.6C46.6 60.4 48 61.6 49 62Z";
        const line = "M29.4 54.6C30.4 57.4 31.4 59.4 33 61M34.6 50.2C35 53.2 35.6 55.6 36.6 57.6M39.6 51.4C39.8 54 40.2 56 41 57.8";
        const hand = c => `<path d="${palm}" fill="${K}" stroke="${K}" stroke-width="5" stroke-linejoin="round"/><path d="${palm}" fill="${c}"/><clipPath id="h${c.slice(1)}"><path d="${palm}"/></clipPath><g clip-path="url(#h${c.slice(1)})">${cuts(18, 58, 34, 14, 28, 2.5, K, 0.42, 12)}</g><path d="${line}" fill="none" stroke="${K}" stroke-width="1.1" stroke-linecap="round"/>`;
        s += hand(W) + `<g transform="translate(98 0) scale(-1 1)">${hand(W)}</g>`;
        s += `<path d="M22 84C26 76 35 72.5 49 72.5C63 72.5 72 76 76 84Z" fill="${R}" stroke="${K}" stroke-width="2.4"/><path d="M27 82Q36 75.6 49 75.6Q62 75.6 71 82" fill="none" stroke="${K}" stroke-width="1"/>`;
        s += flame(49, 35, 7.0, K, K) + flame(49, 35, 5.9, W, R) + flame(49, 39, 2.2, W, W);
        for (const [x, y, r] of [[10, 34, 2.1], [20, 21, 1.7], [78, 21, 1.7], [88, 34, 2.1]]) s += `<circle cx="${x}" cy="${y - 0.5}" r="${r * 3.4}" fill="${K}"/>` + flame(x, y, r, W, R);
        return s;
    },
    // さいころ一撃：地面を割って落ちる、大きなさいころ
    wildcard(R)
    {
        let s = gouges(49, 56, 26, 100, 62, R, { wd: 0.95, len: 13, seed: 57 });
        // 当たりのとげ
        let b = ""; seed = 21; for (let i = 0; i < 26; i++) { const a = i * Math.PI / 13 + rnd() * 0.05, [x, y] = pol(49, 46, i % 2 ? 26 : 34 + rnd() * 8, a); b += (i ? "L" : "M") + f(x) + " " + f(y); }
        s += `<path d="${b}Z" fill="${K}"/><path d="${b}Z" fill="${W}" transform="translate(49 46) scale(.90) translate(-49 -46)"/><path d="${b}Z" fill="${K}" transform="translate(49 46) scale(.80) translate(-49 -46)"/>`;
        const T = [49, 18], L = [27, 29], Rr = [71, 29], C = [49, 41], BL = [29.5, 55.5], BR = [68.5, 55.5], B = [49, 69], P = (...a) => "M" + a.map(q => q.join(" ")).join("L") + "Z";
        s += `<path d="${P(T, Rr, BR, B, BL, L)}" fill="${K}" stroke="${K}" stroke-width="5.5" stroke-linejoin="round"/>`;
        const face = (q, col) => `<path d="${P(...q)}" fill="${col}" stroke="${col}" stroke-width="1.6" stroke-linejoin="round" transform="translate(${f((q[0][0] + q[2][0]) / 2)} ${f((q[0][1] + q[2][1]) / 2)}) scale(.92) translate(${f(-(q[0][0] + q[2][0]) / 2)} ${f(-(q[0][1] + q[2][1]) / 2)})"/>`;
        s += face([T, Rr, C, L], W) + face([L, C, B, BL], R) + face([Rr, C, B, BR], K) + `<clipPath id="d"><path d="${P(Rr, C, B, BR)}"/></clipPath><g clip-path="url(#d)">${cuts(49, 26, 30, 50, -29, 2.1, R, 0.72, 15)}</g>`;
        // 目：面の2辺に沿わせて置く
        const pip = (o, u, v, a, b2, col, r = 2.5) => { const x = o[0] + (u[0] - o[0]) * a + (v[0] - o[0]) * b2, y = o[1] + (u[1] - o[1]) * a + (v[1] - o[1]) * b2, k = r / 11; return `<g transform="matrix(${f((u[0] - o[0]) / 22 * 1)} ${f((u[1] - o[1]) / 22)} ${f((v[0] - o[0]) / 22)} ${f((v[1] - o[1]) / 22)} ${f(x)} ${f(y)})"><circle r="${r}" fill="${col}"/></g>`; };
        for (const [a, c] of [[0.25, 0.22], [0.25, 0.5], [0.25, 0.78], [0.75, 0.22], [0.75, 0.5], [0.75, 0.78]]) s += pip(T, Rr, L, a, c, K);
        for (const [a, c] of [[0.24, 0.24], [0.76, 0.24], [0.5, 0.5], [0.24, 0.76], [0.76, 0.76]]) s += pip(L, C, BL, a, c, W, 2.6);
        for (const [a, c] of [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]]) s += pip(C, Rr, B, a, c, W, 2.7);
        // 飛びちるコインと、割れた地面
        const coin = (x, y, r, a, q) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(1 ${q})"><circle r="${r + 1.3}" fill="${K}"/><circle r="${r}" fill="${W}"/><circle r="${r * 0.72}" fill="none" stroke="${K}" stroke-width=".9"/>${star(0, 0, r * 0.52, K, 0.42)}</g>`;
        return s + coin(13, 27, 5.4, -20, 0.8) + coin(86, 24, 5.0, 24, 0.7) + coin(88, 53, 4.6, -14, 0.62) + coin(10, 54, 4.4, 30, 0.72);
    },
};
const ROLE = { slayer: "#c4504b", guardian: "#4f86bd", tactician: "#8a72c8", cleric: "#4fa39c", wildcard: "#5fa268" };
const browser = await chromium.launch();
try
{
    const page = await browser.newPage({ viewport: { width: 98 * SCALE, height: 84 * SCALE } });
    for (const [id, R] of Object.entries(ROLE))
    {
        // ふちのがたつき（彫り）と、インクのかすれ（刷り）を、全体にかける
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${98 * SCALE}" height="${84 * SCALE}" viewBox="0 0 98 84"><defs><filter id="carve" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.1" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".62 .80" numOctaves="3" seed="9" result="m"/><feColorMatrix in="m" type="matrix" values="0 0 0 0 .09 0 0 0 0 .075 0 0 0 0 .115 0 0 0 -11 3.55" result="speck"/><feMerge><feMergeNode in="d"/><feMergeNode in="speck"/></feMerge></filter></defs><g filter="url(#carve)"><rect x="-5" y="-5" width="108" height="94" fill="${K}"/>${ART[id](R)}</g></svg>`;
        await page.setContent(`<body style="margin:0;background:${K}">${svg}</body>`);
        const png = (await page.screenshot({ type: "png" })).toString("base64");
        const data = await page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.86); }, "data:image/png;base64," + png);
        writeFileSync(OUT + "/c_" + id + ".webp", Buffer.from(data.split(",")[1], "base64"));
    }
}
finally { await browser.close(); }
