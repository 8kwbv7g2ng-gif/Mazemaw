// タイトルのボタンの見た目 5案（見本）。ゲームに入れたのは1番（src/client/stone.ts）。背景・ロゴ・文字・色は、ゲームの物をそのまま読む。見方：README.md
import "../../../src/client/fonts.css";
import floor1 from "../../../src/client/art/bg_floor1_lit.webp";
import { applySkin, MAP, SKIN } from "../../../src/client/skin";
import { logoSvg } from "../../../src/client/logo";
import { Pen } from "../../../src/client/mappen";
import { closedPath, seeded, type Pt, type Rand } from "../../../src/client/mapshape";
import { markSvg, pawnMark } from "../../../src/client/marks";
import "./mock.css";

applySkin(document.documentElement);

type Ctx = CanvasRenderingContext2D;
/** go＝いちばん押してほしいボタン、down＝押したとき */
interface State { go: boolean; down: boolean }
interface Look { h: number; hGo: number; gap: number; draw(c: Ctx, w: number, h: number, s: State, rand: Rand): void; text(s: State): string; extra?: (tops: number[]) => string }
const PAD = 26, DENS = 3, W = 270;

const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round(v + ((y[i] as number) - v) * t).toString(16).padStart(2, "0")).join(""); };
const P = (pts: readonly Pt[], dx = 0, dy = 0): Path2D => new Path2D("M" + pts.map(([x, y]) => (x + dx).toFixed(2) + " " + (y + dy).toFixed(2)).join("L") + "Z");

/** ふちが少しでこぼこした四角。rough＝でこぼこ、cut＝角の落とし方、chip＝欠け */
function slab(w: number, h: number, rand: Rand, rough: number, cut: number, chip: number): Pt[]
{
    const out: Pt[] = [], j = (): number => (rand() - 0.5) * 2 * rough, side = (a: Pt, b: Pt, nx: number, ny: number): void =>
    {
        const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
        for (let i = 0; i <= n; i++) { const t = i / n, d = i && i < n && rand() < chip ? 2 + rand() * 3.4 : 0; out.push([a[0] + (b[0] - a[0]) * t + j() * Math.abs(nx) + nx * d, a[1] + (b[1] - a[1]) * t + j() * Math.abs(ny) + ny * d]); }
    };
    const c = (): number => cut * (0.6 + rand() * 0.8), [a, b, d, e] = [c(), c(), c(), c()] as [number, number, number, number];
    side([a, 0], [w - b, 0], 0, 1); side([w, b], [w, h - d], -1, 0); side([w - d, h], [e, h], 0, -1); side([0, h - e], [0, a], 1, 0);
    return out;
}
const inside = (c: Ctx, path: Path2D, f: () => void): void => { c.save(); c.clip(path); f(); c.restore(); };
const glow = (c: Ctx, path: Path2D, color: string, blur: number, a = 1): void => { c.save(); c.globalAlpha = a; c.shadowColor = color; c.shadowBlur = blur * DENS; c.fillStyle = color; c.fill(path); c.restore(); };
const grad = (c: Ctx, h: number, ...cs: string[]): CanvasGradient => { const g = c.createLinearGradient(0, 0, 0, h); cs.forEach((x, i) => g.addColorStop(i / (cs.length - 1), x)); return g; };
const specks = (c: Ctx, w: number, h: number, n: number, rand: Rand, color: string, a: number, r = 1): void => { c.fillStyle = color; for (let i = 0; i < n; i++) { c.globalAlpha = a * (0.3 + rand() * 0.7); c.beginPath(); c.ellipse(rand() * w, rand() * h, r * (0.3 + rand()), r * (0.25 + rand() * 0.6), rand() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; };
const ball = (c: Ctx, x: number, y: number, r: number, color: string): void => { const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, mix(color, SKIN.text, 0.65)); g.addColorStop(0.5, color); g.addColorStop(1, mix(color, SKIN.dark, 0.65)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = SKIN.dark; c.lineWidth = 1.2; c.stroke(); };

/** 1 石板：門と同じ石を切り出した厚い板。欠け・ひび・こけ。金は、彫った溝に灯りがともる */
const stone: Look = { h: 44, hGo: 54, gap: 11, text: s => s.go ? "color:var(--gold);text-shadow:0 0 9px color-mix(in srgb,var(--fire) 85%,transparent),0 -1px 0 var(--dark)" : "color:var(--text);text-shadow:0 -1.5px 0 var(--dark),0 1px 0 color-mix(in srgb,var(--stone) 70%,transparent)",
    draw(c, w, h, s, rand)
    {
        const pts = slab(w, h, rand, 0.9, 5, 0.09), face = P(pts), deep = s.down ? 2 : 6, base = mix(SKIN.stone, SKIN.dark, s.down ? 0.62 : 0.48);
        if (s.go) glow(c, P(pts, 0, deep), SKIN.fire, 11, 0.55);
        for (let d = deep; d > 0; d--) { c.fillStyle = mix(base, SKIN.dark, 0.62); c.fill(P(pts, 0, d)); }
        c.strokeStyle = SKIN.dark; c.lineWidth = 2.6; c.lineJoin = "round"; c.stroke(P(pts, 0, deep));
        c.fillStyle = grad(c, h, mix(base, SKIN.ink, 0.16), base, mix(base, SKIN.dark, 0.28)); c.fill(face);
        inside(c, face, () =>
        {
            for (let i = 0; i < 9; i++) { const x = rand() * w, y = rand() * h, r = 14 + rand() * 30, g = c.createRadialGradient(x, y, 0, x, y, r); const k = rand() < 0.5 ? SKIN.dark : SKIN.stone; g.addColorStop(0, k + "38"); g.addColorStop(1, k + "00"); c.fillStyle = g; c.fillRect(0, 0, w, h); }
            specks(c, w, h, 260, rand, SKIN.dark, 0.5); specks(c, w, h, 130, rand, SKIN.ink, 0.28, 0.8);
            c.strokeStyle = mix(base, SKIN.ink, 0.6); c.lineWidth = 3; c.stroke(P(pts, 0.6, 1.4)); c.strokeStyle = SKIN.dark + "90"; c.lineWidth = 3.4; c.stroke(P(pts, -0.8, -1.8));
            const pen = new Pen(c, SKIN.dark, rand), crack = (x: number, y: number, a: number, n: number): void => { const l: Pt[] = [[x, y]]; for (let i = 0; i < n; i++) { a += (rand() - 0.5) * 1.1; x += Math.cos(a) * 7; y += Math.sin(a) * 7; l.push([x, y]); } pen.line(l, 1.5, 0.95, 0); };
            crack(w * 0.10, 0, 1.2, 4); crack(w * 0.92, h, -2, 4); crack(w, h * 0.35, 3, 3);
            for (const [mx, my, n] of [[4, h - 2, 70], [w - 26, 1, 46], [w * 0.62, h, 30]] as const) for (let i = 0; i < n; i++) { c.fillStyle = mix(SKIN.enemy, SKIN.dark, 0.1 + rand() * 0.5); c.globalAlpha = 0.75; c.beginPath(); c.arc(mx + (rand() + rand() - 1) * 24, my + (rand() + rand() - 1) * 7, 0.7 + rand() * 1.7, 0, 7); c.fill(); }
            c.globalAlpha = 1;
        });
        // 彫った溝（1周）。金は、溝に灯りが入る
        const q = slab(w - 18, h - 14, rand, 0.5, 5, 0).map(([x, y]) => [x + 9, y + 7] as const);
        c.save(); if (s.go) { c.shadowColor = SKIN.fire; c.shadowBlur = 5 * DENS; } c.strokeStyle = s.go ? SKIN.gold : SKIN.dark; c.globalAlpha = s.go ? 0.95 : 0.75; c.lineWidth = s.go ? 1.5 : 1.7; c.stroke(P(q)); c.restore();
        if (!s.go) { c.strokeStyle = SKIN.ink; c.globalAlpha = 0.2; c.lineWidth = 0.9; c.stroke(P(q, 0.4, 1.3)); c.globalAlpha = 1; }
        c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(face);
    } };

/** 2 つり看板：ロゴのあごから、くさりでぶら下がる木の板。鉄の帯とびょう */
const wood: Look = { h: 42, hGo: 52, gap: 16, text: s => s.go ? "color:var(--gold);text-shadow:0 2px 0 var(--dark),0 0 5px var(--dark)" : "color:var(--text);text-shadow:0 2px 0 var(--dark),0 0 5px var(--dark)",
    draw(c, w, h, s, rand)
    {
        const pts = slab(w, h, rand, 1.1, 3, 0.06), face = P(pts), base = mix(s.go ? SKIN.woodLight : SKIN.wood, SKIN.dark, s.down ? 0.5 : s.go ? 0.24 : 0.36), deep = s.down ? 1 : 4;
        if (s.go) glow(c, face, SKIN.gold, 10, 0.5);
        c.fillStyle = mix(base, SKIN.dark, 0.7); c.fill(P(pts, 0, deep)); c.strokeStyle = SKIN.dark; c.lineWidth = 2.6; c.stroke(P(pts, 0, deep));
        c.fillStyle = grad(c, h, mix(base, SKIN.ink, 0.12), base, mix(base, SKIN.dark, 0.3)); c.fill(face);
        inside(c, face, () =>
        {
            const pen = new Pen(c, mix(base, SKIN.dark, 0.75), rand), kx = w * (0.2 + rand() * 0.12), ky = h * (0.3 + rand() * 0.4);
            for (let y = 2; y < h; y += 3.1) { const l: Pt[] = []; for (let x = -4; x <= w + 8; x += 14) { const near = Math.exp(-(((x - kx) / 26) ** 2)); l.push([x, y + Math.sin(x * 0.021 + y * 0.3) * 1.6 + Math.sign(y - ky || 1) * near * 5 * Math.exp(-Math.abs(y - ky) / 9)]); } pen.line(l, 0.5 + rand() * 0.9, 0.55 + rand() * 0.35, 0.25, false); }
            for (const r of [5, 3.2, 1.4]) pen.outline(Array.from({ length: 12 }, (_, i) => [kx + Math.cos(i / 12 * 6.283) * r * 1.5, ky + Math.sin(i / 12 * 6.283) * r * 0.8] as const), 1, 0.9, 0);
            const seam = h * 0.52; pen.line([[0, seam], [w * 0.3, seam + 1], [w * 0.7, seam - 1], [w, seam]], 1.8, 0.8, 0, false);
            c.strokeStyle = mix(base, SKIN.ink, 0.5); c.globalAlpha = 0.7; c.lineWidth = 2; c.stroke(P(pts, 0.5, 1.2)); c.globalAlpha = 1;
            specks(c, w, h, 60, rand, SKIN.dark, 0.5, 0.8);
        });
        c.strokeStyle = SKIN.dark; c.lineWidth = 2; c.stroke(face);
        for (const x of [20, w - 34])
        {
            const iron = mix(SKIN.steel, SKIN.dark, 0.62), b = slab(14, h + 5, rand, 0.5, 2, 0).map(([u, v]) => [u + x, v - 2.5] as const); c.fillStyle = grad(c, h, mix(iron, SKIN.steel, 0.35), iron, mix(iron, SKIN.dark, 0.5)); c.fill(P(b)); c.strokeStyle = SKIN.dark; c.lineWidth = 1.7; c.stroke(P(b));
            for (const y of [7, h - 7]) ball(c, x + 7, y, 3, s.go ? SKIN.gold : mix(SKIN.steel, SKIN.dark, 0.25));
        }
    },
    extra: tops =>
    {
        const link = (x: number, y0: number, y1: number): string => { let o = ""; for (let y = y0, i = 0; y < y1; y += 7, i++) o += i % 2 ? '<path d="M' + x + " " + y + "v9" + '" stroke-width="3"/>' : '<ellipse cx="' + x + '" cy="' + (y + 4.5) + '" rx="3.4" ry="5.6"/>'; return o; };
        const seg: [number, number][] = [[122, tops[0] as number], [(tops[0] as number) + 52, tops[1] as number], [(tops[1] as number) + 42, tops[2] as number]];
        const all = [292, 508].map(x => seg.map(([a, b]) => link(x, a + 2, b + 2)).join("")).join("");
        return '<svg class="abs" style="left:0;top:0;z-index:1" width="800" height="450" fill="none"><g stroke="' + SKIN.dark + '" stroke-width="5">' + all + '</g><g stroke="' + mix(SKIN.steel, SKIN.dark, 0.35) + '" stroke-width="1.9">' + all.replace(/ stroke-width="3"/g, "") + "</g></svg>";
    } };

/** 3 地図の切れはし：ちぎった古い紙に、インクの文字。小さな駒とたき火。金は、赤い封ろう */
const paper: Look = { h: 44, hGo: 54, gap: 8, text: () => "color:var(--dark)",
    draw(c, w, h, s, rand)
    {
        const pts = slab(w, h, rand, 1.5, 4, 0.16), face = P(pts), base = mix(MAP.frame, s.go ? SKIN.gold : MAP.paper[1], s.down ? 0.7 : s.go ? 0.28 : 0.34);
        c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 7 * DENS; c.shadowOffsetY = (s.down ? 1 : 4) * DENS; c.fillStyle = base; c.fill(face); c.restore();
        if (s.go) glow(c, face, SKIN.gold, 9, 0.6);
        c.fillStyle = grad(c, h, mix(base, SKIN.text, 0.25), base, mix(base, SKIN.wood, 0.22)); c.fill(face);
        inside(c, face, () =>
        {
            for (let i = 0; i < 12; i++) { const x = rand() * w, y = rand() * h, r = 10 + rand() * 34, g = c.createRadialGradient(x, y, r * 0.2, x, y, r), k = rand() < 0.7 ? SKIN.wood : SKIN.text; g.addColorStop(0, k + "30"); g.addColorStop(1, k + "00"); c.fillStyle = g; c.fillRect(0, 0, w, h); }
            const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, SKIN.wood + "90"); e.addColorStop(0.1, SKIN.wood + "00"); e.addColorStop(0.9, SKIN.wood + "00"); e.addColorStop(1, SKIN.wood + "90"); c.fillStyle = e; c.fillRect(0, 0, w, h);
            specks(c, w, h, 150, rand, SKIN.wood, 0.5, 0.8);
            c.strokeStyle = SKIN.text; c.globalAlpha = 0.85; c.lineWidth = 3.4; c.stroke(face); c.globalAlpha = 1;
            const pen = new Pen(c, SKIN.dark, rand);      // 地図と同じ、ペンの縁取り
            for (const o of [5, 8]) pen.outline([[o + 1, o], [w - o - 1, o], [w - o - 1, h - o], [o + 1, h - o]], o === 5 ? 1.5 : 0.7, 0.75, 0.15);
            c.globalAlpha = 0.16; c.fillStyle = SKIN.dark; c.fillRect(w * 0.5 - 0.6, 0, 1.2, h); c.globalAlpha = 1;
        });
        c.strokeStyle = mix(SKIN.wood, SKIN.dark, 0.6); c.lineWidth = 1.1; c.stroke(face);
        if (s.go)
        {
            const x = w - 26, y = h / 2 + 1, seal = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.283, r = 15 + Math.sin(i * 2.1) * 1.1 + rand() * 1.4; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const; }), sp = new Path2D(closedPath(seal));
            c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 4 * DENS; c.shadowOffsetY = 2 * DENS; c.fillStyle = SKIN.atk; c.fill(sp); c.restore();
            const g = c.createRadialGradient(x - 5, y - 6, 1, x, y, 17); g.addColorStop(0, mix(SKIN.atk, SKIN.text, 0.4)); g.addColorStop(0.5, SKIN.atk); g.addColorStop(1, mix(SKIN.atk, SKIN.dark, 0.5)); c.fillStyle = g; c.fill(sp); c.strokeStyle = mix(SKIN.atk, SKIN.dark, 0.7); c.lineWidth = 1.2; c.stroke(sp); c.beginPath(); c.arc(x, y, 10.5, 0, 7); c.stroke();
            c.fillStyle = mix(SKIN.atk, SKIN.dark, 0.55); for (const [u, d] of [[-5, 1], [0, 1], [5, 1], [-2.5, -1], [2.5, -1]] as const) { c.beginPath(); c.moveTo(x + u - 2.2, y - d * 6.5); c.lineTo(x + u + 2.2, y - d * 6.5); c.lineTo(x + u, y - d * 0.5); c.fill(); }      // 封ろうの印は、牙
        }
    } };

/** 4 迷宮の口：ロゴと同じ口。上下の歯ぐきと牙の間に文字。押すと、かむ */
const maw: Look = { h: 50, hGo: 64, gap: 5, text: s => (s.go ? "color:var(--gold);" : "color:var(--text);") + "text-shadow:0 0 5px var(--dark),0 1px 2px var(--dark)",
    draw(c, w, h, s, rand)
    {
        const bow = 6, gum = s.go ? 8 : 7, bite = s.down ? 4 : 0, flesh = s.go ? mix(SKIN.boss, SKIN.atk, 0.45) : SKIN.boss, lip = (top: boolean, off: number): Pt[] => Array.from({ length: 41 }, (_, i) => { const t = i / 40, y = (bow + off) * Math.sin(t * Math.PI) ** 0.55; return [w * t, top ? h * 0.36 + bite - y - (h * 0.36 - bow - gum) * Math.sin(t * Math.PI) ** 0.42 : h * 0.64 - bite + y + (h * 0.36 - bow - gum) * Math.sin(t * Math.PI) ** 0.42] as const; });
        const outer = [...lip(true, gum), ...lip(false, gum).reverse()], hole = [...lip(true, 0), ...lip(false, 0).reverse()], op = P(outer), hp = P(hole);
        c.save(); c.shadowColor = s.go ? SKIN.gold : SKIN.dark; c.shadowBlur = (s.go ? 12 : 6) * DENS; c.fillStyle = flesh; c.fill(op); c.restore();
        c.fillStyle = grad(c, h, mix(flesh, SKIN.text, 0.22), flesh, mix(flesh, SKIN.dark, 0.35)); c.fill(op);
        inside(c, op, () => { const pen = new Pen(c, mix(flesh, SKIN.text, 0.5), rand); pen.line(lip(true, gum * 0.62).slice(6, 24), 1.6, 0.8, 0.1); pen.ink = mix(flesh, SKIN.dark, 0.6); for (let i = 3; i < 38; i += 2) for (const top of [true, false]) { const p = lip(top, gum * 0.15)[i] as Pt, q = lip(top, gum * 0.62)[i] as Pt; pen.flick(p, [q[0] + 1.5, q[1]], 0.9, 0.4, 2); } });
        c.fillStyle = grad(c, h, mix(SKIN.dark, SKIN.atk, 0.12), mix(SKIN.dark, SKIN.atk, 0.24), mix(SKIN.dark, SKIN.atk, 0.12)); c.fill(hp);
        const n = 23;
        for (const top of [true, false]) { const row = lip(top, 1.5); for (let i = 1; i < n - 1; i++)
        {
            const t0 = (i + 0.06) / n, t1 = (i + 0.94) / n, at = (t: number): Pt => row[Math.min(40, Math.round(t * 40))] as Pt, edge = Math.min(i, n - 1 - i), big = edge === 3 || edge === 4 && !top, d = top ? 1 : -1, side = edge < 5, len = (big ? (s.go ? 19 : 15) : side ? 6 + rand() * 2 : 3.2 + rand() * 1.2) * (s.down && side ? 1.25 : 1) * (edge < 2 ? 0.6 : 1);      // 真ん中は、文字にかからないように短くする
            const [ax, ay] = [w * t0, at(t0)[1]], [bx, by] = [w * t1, at(t1)[1]], tx = (ax + bx) / 2, ty = (ay + by) / 2 + d * len, tooth = new Path2D("M" + ax + " " + ay + "Q" + (ax + 1) + " " + (ay + d * len * 0.6) + " " + tx + " " + ty + "Q" + (bx - 1) + " " + (by + d * len * 0.6) + " " + bx + " " + by + "Z");
            c.fillStyle = grad(c, h, SKIN.text, SKIN.ink); c.strokeStyle = SKIN.dark; c.lineWidth = 1.5; c.lineJoin = "round"; c.stroke(tooth); c.fill(tooth);
        } }
        c.strokeStyle = SKIN.dark; c.lineWidth = 2.2; c.stroke(op);
    } };

/** 5 鉄と金の飾り板：角をくり抜いた鉄の板に、金の線と唐草、両はしに宝石 */
const iron: Look = { h: 44, hGo: 56, gap: 9, text: s => (s.go ? "color:var(--text);text-shadow:0 0 8px var(--fire),0 1px 0 var(--dark)" : "color:var(--text);text-shadow:0 1px 0 var(--dark)"),
    draw(c, w, h, s, rand)
    {
        const plate = (o: number, r: number): Path2D => { const p = new Path2D(), x0 = o, y0 = o, x1 = w - o, y1 = h - o; p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.arc(x1, y0, r, Math.PI, Math.PI / 2, true); p.lineTo(x1, y1 - r); p.arc(x1, y1, r, -Math.PI / 2, Math.PI, true); p.lineTo(x0 + r, y1); p.arc(x0, y1, r, 0, -Math.PI / 2, true); p.lineTo(x0, y0 + r); p.arc(x0, y0, r, Math.PI / 2, 0, true); p.closePath(); return p; };
        const face = plate(0, 9), base = s.go ? mix(SKIN.goldBg2, SKIN.wood, 0.25) : mix(SKIN.stoneDark, SKIN.dark, 0.45), metal = s.go ? SKIN.gold : mix(SKIN.mix, SKIN.ink, 0.25);
        if (s.go) glow(c, face, SKIN.gold, 12, 0.55);
        c.save(); c.shadowColor = SKIN.dark; c.shadowBlur = 6 * DENS; c.shadowOffsetY = (s.down ? 1 : 4) * DENS; c.fillStyle = SKIN.dark; c.fill(face); c.restore();
        c.fillStyle = grad(c, h, mix(base, SKIN.ink, s.down ? 0.02 : 0.2), base, mix(base, SKIN.dark, 0.45)); c.fill(face);
        inside(c, face, () => { for (let i = 0; i < 120; i++) { const x = rand() * w, y = rand() * h, r = 3 + rand() * 6, g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); g.addColorStop(0, SKIN.ink + "16"); g.addColorStop(0.7, SKIN.dark + "20"); g.addColorStop(1, SKIN.dark + "00"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } });
        const line = (p: Path2D, lw: number, a = 1): void => { c.globalAlpha = a; c.strokeStyle = SKIN.dark; c.lineWidth = lw + 2; c.stroke(p); const g = c.createLinearGradient(0, 0, w, h); [0, 0.2, 0.45, 0.7, 1].forEach((t, i) => g.addColorStop(t, i % 2 ? mix(metal, SKIN.text, 0.55) : mix(metal, SKIN.dark, 0.18))); c.strokeStyle = g; c.lineWidth = lw; c.stroke(p); c.globalAlpha = 1; };
        line(face, 2.4); line(plate(5, 7), 0.9, 0.9);
        // 唐草：左右の宝石から、文字のほうへ伸びる
        for (const m of [1, -1])
        {
            const X = (x: number): number => m > 0 ? x : w - x, y = h / 2, curl = new Path2D();
            for (const v of [1, -1]) { curl.moveTo(X(23), y); curl.bezierCurveTo(X(30), y - v * 13, X(46), y - v * 13, X(47), y - v * 5); curl.bezierCurveTo(X(47), y - v * 1, X(40), y - v * 2, X(41), y - v * 6); }
            curl.moveTo(X(24), y); curl.lineTo(X(58), y); c.lineCap = "round"; line(curl, 1.3);
            for (const [u, r] of [[58, 1.8], [52, 1.1]] as const) ball(c, X(u), y, r, metal);
            const gx = X(16), r = s.go ? 9.5 : 8, gem = P([[gx, y - r * 1.15], [gx + r * 0.8, y], [gx, y + r * 1.15], [gx - r * 0.8, y]]), col = s.go ? SKIN.fire : SKIN.def;
            c.save(); c.shadowColor = col; c.shadowBlur = (s.go ? 9 : 3) * DENS; c.fillStyle = col; c.fill(gem); c.restore(); c.fillStyle = mix(col, SKIN.text, 0.6); c.fill(P([[gx, y - r * 1.15], [gx - r * 0.8, y], [gx, y - r * 0.15]])); c.fillStyle = mix(col, SKIN.dark, 0.4); c.fill(P([[gx, y + r * 1.15], [gx + r * 0.8, y], [gx, y - r * 0.15]])); line(gem, 1.5);
        }
        for (const y of [0, h]) { const k = P([[w / 2, y - 5], [w / 2 + 8, y], [w / 2, y + 5], [w / 2 - 8, y]]); c.fillStyle = metal; c.fill(k); line(k, 1); }
    } };

const LOOKS: Record<string, Look> = { "1": stone, "2": wood, "3": paper, "4": maw, "5": iron };

let made = 0;
const pending: (() => void)[] = [];
function button(k: string, x: number, y: number, label: string, small: string, icon: string, s: State): string
{
    const look = LOOKS[k] as Look, h = s.go ? look.hGo : look.h, id = "c" + made++, seed = made;
    pending.push(() =>
    {
        const cv = document.getElementById(id) as HTMLCanvasElement, c = cv.getContext("2d") as Ctx;
        c.scale(DENS, DENS); c.translate(PAD, PAD); look.draw(c, W, h, s, seeded(Number(k), seed, 3));
    });
    const tilt = k === "3" ? [-0.9, 0.7, -0.5][made % 3] : 0, note = small ? "<small>" + small + "</small>" : "";
    const pic = k !== "3" ? "" : icon === "rest" ? '<span class="ic">' + markSvg("rest", 30, 1).replaceAll(SKIN.ink, SKIN.dark) + "</span>" : '<svg class="ic" width="' + (icon === "one" ? 24 : 52) + '" height="32" viewBox="-12 -26 ' + (icon === "one" ? 24 : 52) + ' 32">' + (icon === "one" ? pawnMark(SKIN.gold) : [SKIN.gold, SKIN.def, SKIN.enemy, SKIN.atk].map((q, i) => '<g transform="translate(' + (i * 9.5) + " " + (i % 2 ? 2 : 0) + ') scale(.9)">' + pawnMark(q) + "</g>").join("")) + "</svg>";
    return '<div class="abs bt k' + k + '" style="left:' + x + "px;top:" + (y + (s.down ? 3 : 0)) + "px;width:" + W + "px;height:" + h + "px;transform:rotate(" + tilt + 'deg)"><canvas id="' + id + '" width="' + (W + PAD * 2) * DENS + '" height="' + (h + PAD * 2) * DENS + '" style="left:-' + PAD + "px;top:-" + PAD + "px;width:" + (W + PAD * 2) + "px;height:" + (h + PAD * 2) + 'px"></canvas>' + pic + '<div class="tx" style="' + look.text(s) + '"><b>' + label + "</b>" + note + "</div></div>";
}

const scene = '<div class="abs bg" style="background-image:url(' + floor1 + ')"></div><div class="abs veil"></div>';
function title(k: string): string
{
    const l = LOOKS[k] as Look, total = l.hGo + l.h * 2 + l.gap * 2, top = 384 - total, tops = [top, top + l.hGo + l.gap, top + l.hGo + l.h + l.gap * 2], x = 400 - W / 2;
    return '<div class="stage" id="t' + k + '">' + scene + (l.extra?.(tops) ?? "") + logoSvg(364) +
        button(k, x, tops[0] as number, "つづきから", "ひとり・2階・体力31", "rest", { go: true, down: false }) + button(k, x, tops[1] as number, "ひとりで遊ぶ", "", "one", { go: false, down: false }) + button(k, x, tops[2] as number, "みんなで遊ぶ", "", "four", { go: false, down: false }) +
        '<div class="abs links"><span>あそびかた</span><span>クレジット</span></div><div class="abs ver">版 0.0.1</div></div>';
}
/** 大きく見る用：金・ふだん・押したとき */
const zoom = (k: string): string => '<div class="zoom" id="z' + k + '">' + button(k, 30, 24, "つづきから", "ひとり・2階・体力31", "rest", { go: true, down: false }) + button(k, 330, 29, "みんなで遊ぶ", "", "four", { go: false, down: false }) + button(k, 630, 29, "みんなで遊ぶ", "", "four", { go: false, down: true }) + "</div>";

document.body.innerHTML = Object.keys(LOOKS).map(k => title(k) + zoom(k)).join("");
for (const f of pending) f();
