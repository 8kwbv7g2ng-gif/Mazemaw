// 案B（人物の場面）の5枚を作る。先に make-a.mjs を動かして、地と切り抜きを作っておく。
// 人物は、いまゲームで使っている絵（src/client/art/）をそのまま切り取って使う。使い方：node make-b.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const root = new URL("../../../../", import.meta.url).pathname, SCALE = Number(process.env.SCALE || 7), OUT = process.env.OUT || new URL("..", import.meta.url).pathname, TMP = process.env.TMP_ART || root + ".tmp/card-art";
// fx, fy＝元の絵（520×760）での顔の中心。x, y＝カードの絵（98×84）で顔を置く場所。k＝1目盛りが元の絵の何ピクセルか
const SET = [
    { id: "slayer", who: "kiri", fx: 311, fy: 132, x: 40, y: 32, k: 4.1, role: "#b04a48", pale: "#ffd9b8" },
    { id: "guardian", who: "noa", fx: 316, fy: 126, x: 36, y: 35, k: 4.3, role: "#4a7cb4", pale: "#dcecff" },
    { id: "tactician", who: "vio", fx: 262, fy: 122, x: 51, y: 36, k: 4.3, role: "#7560b4", pale: "#e6dcff" },
    { id: "cleric", who: "yuno", fx: 258, fy: 166, x: 34, y: 38, k: 4.5, role: "#4f9a96", pale: "#e4fff2" },
    { id: "wildcard", who: "jack", fx: 268, fy: 158, x: 36, y: 41, k: 4.6, role: "#5a9a62", pale: "#f2ffc8" },
];
const url = f => "data:image/webp;base64," + readFileSync(f).toString("base64");
const browser = await chromium.launch();
try
{
    const page = await browser.newPage();
    for (const s of SET)
    {
        const data = await page.evaluate(async ({ s, ground, hero, dice, S }) =>
        {
            const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
            const [bg, im, cut] = await Promise.all([load(ground), load(hero), load(dice)]);
            const cv = document.createElement("canvas"); cv.width = 98 * S; cv.height = 84 * S; const c = cv.getContext("2d"); c.imageSmoothingQuality = "high";
            let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            c.scale(S, S); c.drawImage(bg, 0, 0, 98, 84);
            const INK = "#0b0910", w = 520 / s.k, h = 760 / s.k, ox = s.x - s.fx / s.k, oy = s.y - s.fy / s.k;
            const layer = (draw) => { const l = document.createElement("canvas"); l.width = cv.width; l.height = cv.height; const d = l.getContext("2d"); d.imageSmoothingQuality = "high"; d.scale(S, S); draw(d); return l; };
            const put = (l, dx = 0, dy = 0) => c.drawImage(l, dx, dy, 98, 84);
            const glow = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + "00"); c.save(); c.globalCompositeOperation = "screen"; c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
            const star = (x, y, r, col = s.pale) => { c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 4; i++) { c.lineTo(0, -r); c.lineTo(r * 0.13, -r * 0.13); c.rotate(Math.PI / 2); } c.fill(); c.restore(); glow(x, y, r * 1.3, col, 0.55); };
            /** 両端のとがった弧（斬りの跡） */
            const arc = (x0, y0, x1, y1, bend, wd, fill, line = true) =>
            {
                const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
                c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx * (bend + wd), my + ny * (bend + wd), x1, y1); c.quadraticCurveTo(mx + nx * (bend - wd), my + ny * (bend - wd), x0, y0); c.closePath();
                if (line) { c.strokeStyle = INK; c.lineWidth = 1.1; c.lineJoin = "round"; c.stroke(); }
                c.fillStyle = fill; c.fill();
            };
            /** 小さな火 */
            const flame = (x, y, r) => { glow(x, y, r * 7, "#ffb066", 0.75); for (const [k, col] of [[1.16, "#6b2a22"], [1, "#f08a45"], [0.76, "#ffbf6e"], [0.48, "#fff6d8"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(x + r * 0.15, y - r * 2.3 * k); c.bezierCurveTo(x + r * 0.2 * k, y - r * 1.1 * k, x + r * 1.15 * k, y - r * 0.6 * k, x + r * 0.95 * k, y + r * 0.3 * k); c.bezierCurveTo(x + r * 0.7 * k, y + r * 1.15 * k, x - r * 0.7 * k, y + r * 1.15 * k, x - r * 0.95 * k, y + r * 0.3 * k); c.bezierCurveTo(x - r * 1.1 * k, y - r * 0.6 * k, x - r * 0.1 * k, y - r * 1.2 * k, x + r * 0.15, y - r * 2.3 * k); c.fill(); } };

            // ---- 人物の後ろ ----
            if (s.id === "tactician")
            {
                // 星図：輪と目盛り、星座
                c.save(); c.translate(60, 36); c.strokeStyle = s.pale; c.globalAlpha = 0.55; c.lineWidth = 0.55;
                for (const r of [23, 30, 41]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
                for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, r = i % 6 ? 1.2 : 3; c.beginPath(); c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a) * (30 + r), Math.sin(a) * (30 + r)); c.stroke(); }
                c.restore();
                const P = [[8, 26], [17, 34], [10, 47], [22, 55], [80, 22], [90, 31], [84, 45], [92, 57]];
                c.save(); c.strokeStyle = s.pale; c.lineWidth = 0.6; c.setLineDash([1.8, 1.3]); c.beginPath(); P.forEach(([x, y], i) => i === 4 || !i ? c.moveTo(x, y) : c.lineTo(x, y)); c.stroke(); c.restore();
                P.forEach(([x, y], i) => star(x, y, i % 3 ? 3.4 : 5));
            }
            if (s.id === "cleric") glow(66, 34, 40, "#ffca8a", 0.75);
            if (s.id === "wildcard") for (let i = 0; i < 26; i++) { c.save(); c.translate(rnd() * 98, 14 + rnd() * 60); c.rotate(rnd() * 6); c.fillStyle = ["#d98a94", "#f2e2b0", "#8fc48a"][i % 3]; c.globalAlpha = 0.85; c.fillRect(-1.1, -0.5, 2.2, 1.0 + rnd()); c.restore(); }      // 紙ふぶき

            // ---- 人物。ふちに役割の色の光を当て、下を暗くして、背景となじませる ----
            const body = layer(d => d.drawImage(im, ox, oy, w, h));
            const tint = (col, a) => layer(d => { d.drawImage(im, ox, oy, w, h); d.globalCompositeOperation = "source-in"; d.globalAlpha = a; d.fillStyle = col; d.fillRect(0, 0, 98, 84); });
            if (s.id === "slayer") for (let i = 4; i >= 1; i--) { c.save(); c.globalAlpha = 0.72 - i * 0.13; put(layer(d => { d.drawImage(im, ox + i * 10, oy, w, h); d.globalCompositeOperation = "source-in"; d.fillStyle = i % 2 ? "#e0776a" : "#8a3038"; d.fillRect(0, 0, 98, 84); })); c.restore(); }      // 残像4つ
            c.save(); c.filter = "blur(" + S * 1.1 + "px)"; put(tint(s.role, 1), 0.9, -0.3); c.restore();
            c.save(); c.filter = "brightness(" + ({ slayer: 1.2, guardian: 1.45 }[s.id] ?? 1.08) + ")"; put(body); c.restore();      // 小さく出しても沈まないように、暗い人物は明るくする
            const lit = layer(d => { d.drawImage(im, ox, oy, w, h); d.globalCompositeOperation = "source-in"; const g = d.createLinearGradient(14, 0, 90, 20); g.addColorStop(0.35, s.role + "00"); g.addColorStop(1, s.role); d.fillStyle = g; d.fillRect(0, 0, 98, 84); });
            c.save(); c.globalCompositeOperation = "soft-light"; put(lit); c.globalCompositeOperation = "screen"; c.globalAlpha = 0.22; put(lit); c.restore();
            const dark = layer(d => { d.drawImage(im, ox, oy, w, h); d.globalCompositeOperation = "source-in"; const g = d.createLinearGradient(0, 40, 0, 84); g.addColorStop(0, "#0b091000"); g.addColorStop(1, "#0b0910c0"); d.fillStyle = g; d.fillRect(0, 0, 98, 84); });
            put(dark);

            // ---- 人物の前 ----
            if (s.id === "slayer")
            {
                const A = [[52, 80, 95, 12, 7, 2.0], [97, 70, 55, 22, -5, 1.7], [3, 57, 97, 52, -7, 2.3], [6, 74, 90, 30, 9, 2.1], [97, 78, 30, 50, -5, 1.6]];
                A.forEach(([a, b, d, e, f, g]) => arc(a, b, d, e, f, g, "#d9645a")); A.forEach(([a, b, d, e, f, g]) => arc(a, b, d, e, f, g * 0.52, "#fff1dc", false));
                star(73, 48, 9, "#fff1dc");
                for (let i = 0; i < 16; i++) { const a = rnd() * 6.3, r = 16 + rnd() * 34, q = 0.5 + rnd() * 1.1; const px = 72 + Math.cos(a) * r * 0.8, py = 48 + Math.sin(a) * r * 0.75; if (px < 54 && py < 50) continue; c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = "#c94a48"; c.strokeStyle = INK; c.lineWidth = 0.5; c.beginPath(); c.ellipse(0, 0, q * 1.8, q * 0.8, 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
            }
            if (s.id === "guardian")
            {
                // 盾の正面ではじける火花と、押し返される衝撃の弧
                const x = 78, y = 42; glow(x, y, 22, "#9fd0ff", 0.6);
                for (let i = 0; i < 22; i++) { const a = -1.75 + i * 0.165 + rnd() * 0.08, r0 = 4 + rnd() * 3, r1 = 12 + rnd() * 17; c.fillStyle = i % 3 ? "#f3f8ff" : "#8dc2f2"; c.beginPath(); c.moveTo(x + Math.cos(a - 0.05) * r0, y + Math.sin(a - 0.05) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.lineTo(x + Math.cos(a + 0.05) * r0, y + Math.sin(a + 0.05) * r0); c.fill(); }
                arc(82, 14, 82, 74, -13, 1.4, "#e8f3ff"); arc(88, 24, 88, 66, -9, 0.9, "#9dcaf2"); star(x, y, 11, "#ffffff");
            }
            if (s.id === "tactician") { star(74, 47, 8); star(70, 50, 3); star(26, 25, 4); for (let i = 0; i < 14; i++) glow(rnd() * 98, 18 + rnd() * 50, 1.4, s.pale, 1); }
            if (s.id === "cleric") { const x = 66.5, y = 36.5; glow(x, y, 26, "#ffd08a", 0.9); flame(x, y, 4.6); flame(83, 52, 2.2); flame(88, 29, 1.7); flame(14, 30, 1.7); flame(10, 54, 2.3); flame(52, 21, 1.4); for (let i = 0; i < 18; i++) glow(rnd() * 98, 14 + rnd() * 56, 1.1, "#ffe2ae", 1); }
            if (s.id === "wildcard") { c.save(); c.translate(75, 52); c.rotate(0.12); c.drawImage(cut, -49 * 0.62, -43 * 0.62, 98 * 0.62, 84 * 0.62); c.restore(); star(70, 24, 6); star(91, 37, 4); }
            // 四すみを少し暗く
            const v = c.createRadialGradient(49, 40, 34, 49, 42, 72); v.addColorStop(0, "#0b091000"); v.addColorStop(1, "#0b0910b0"); c.fillStyle = v; c.fillRect(0, 0, 98, 84);
            return cv.toDataURL("image/webp", 0.86);
        }, { s, S: SCALE, ground: url(TMP + "/_ground_" + s.id + ".webp"), hero: url(root + "src/client/art/" + s.who + ".webp"), dice: url(TMP + "/_cut_wildcard.webp") });
        writeFileSync(OUT + "/b_" + s.id + ".webp", Buffer.from(data.split(",")[1], "base64"));
    }
}
finally { await browser.close(); }
