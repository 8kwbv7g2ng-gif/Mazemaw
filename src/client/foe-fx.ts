// 敵の大技の、光・炎・斬った跡・ほこり（仮。見本の絵が無いので、形は好みを聞いて直す）。
// 絵の素材は使わず、毎こま計算して canvas に描く。何を・いつ・どこに出すかは、foe-moves.ts の fx に書く。
// 同じ秒なら、いつも同じ形になる（乱数の代わりに、番号から決まる数を使う）ので、止めた絵で点検できる。
import type { Fx, FxKind } from "./foes";
import { SIZE, SKIN } from "./skin";

type G = CanvasRenderingContext2D;
type Color = readonly [string, string, string];
/** 舞台の上の場所。self＝敵のまん中、hero＝狙われた人のまん中、floor＝狙われた人の足もと、foot＝敵の足もとの高さ、k＝敵の、画面での大きさ */
export interface FxPlace { self: readonly [number, number]; hero: readonly [number, number]; floor: number; foot: number; k: number }
/** 1つ分の、描くための値。x・y＝出る場所、low＝その足もとの床、s＝大きさ */
interface Spot { x: number; y: number; low: number; s: number; n: number; r: number; sec: number; c: Color; p: FxPlace }

/** 技の光を描く canvas の広さ（舞台の値。手札より上） */
export const FX_AREA = { w: SIZE.stageW, h: 290 } as const;
const TAU = Math.PI * 2;
const lim = (v: number): number => Math.max(0, Math.min(1, v));
const out = (v: number): number => 1 - (1 - lim(v)) ** 3;
const mix = (a: number, b: number, v: number): number => a + (b - a) * v;
/** すっと出て（a まで）、b をすぎたら消えていく濃さ */
const hump = (u: number, a = 0.12, b = 0.55): number => u <= 0 || u >= 1 ? 0 : Math.min(1, u / a) * Math.min(1, (1 - u) / (1 - b));
/** 番号から決まる、0〜1 のばらばらな数 */
const rnd = (i: number, k = 0): number => { const v = Math.sin(i * 127.1 + k * 311.7 + 17) * 43758.5453; return v - Math.floor(v); };

function poly(g: G, pts: readonly (readonly [number, number])[], fill: string, line = "", width = 1.6): void
{
    g.beginPath(); pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fillStyle = fill; g.fill();
    if (line) { g.strokeStyle = line; g.lineWidth = width; g.lineJoin = "round"; g.stroke(); }
}
/** ふちがぼけた丸 */
function puff(g: G, x: number, y: number, r: number, color: string, alpha: number): void
{
    if (alpha <= 0.004 || r <= 0) return;
    const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, color); m.addColorStop(1, color + "00");
    g.globalAlpha *= alpha; g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha /= alpha;
}
/** 三日月。ふくらみが dir の方を向く。a〜b＝弧のどこからどこまで（−1〜1）、flat＝ふくらみのつぶし方 */
function crescent(g: G, x: number, y: number, size: number, dir: number, a: number, b: number, thick: number, c: Color, flat = 1): void
{
    if (b - a < 0.02) return;
    g.save(); g.translate(x, y); g.rotate(dir); g.scale(flat, 1);
    for (const [w, color, alpha] of [[1.9, c[1], 0.35], [1, c[1], 0.95], [0.45, c[0], 1]] as const)
    {
        const over: [number, number][] = [], under: [number, number][] = [];
        for (let i = 0; i <= 20; i++) { const v = i / 20, t = mix(a, b, v) * 1.25, h = thick * w * Math.sin(Math.PI * v) ** 0.7, R = size + thick * w * 0.3; over.push([Math.cos(t) * R - size * 0.75, Math.sin(t) * R]); under.push([Math.cos(t) * (R - h) - size * 0.75, Math.sin(t) * (R - h)]); }
        g.save(); g.globalAlpha *= alpha; poly(g, [...over, ...under.reverse()], color); g.restore();
    }
    g.restore();
}
/** 飛んでいく物の、いまの場所と向き。敵の手もとから、狙われた人へ */
function flight(u: number, o: Spot): { x: number; y: number; a: number }
{
    const x0 = o.p.self[0] - 52 * o.p.k, y0 = o.p.self[1] - 16 * o.p.k, x1 = o.p.hero[0] + 12;
    return { x: mix(x0, x1, u), y: mix(y0, o.y, u), a: Math.atan2(o.y - y0, x1 - x0) };
}
/** 炎のように立つ、とがった形 */
const flame = (x: number, y: number, w: number, h: number, lean: number): [number, number][] => [[x - w, y], [x - w * 0.8, y - h * 0.35], [x - w * 0.25 + lean * 0.5, y - h * 0.62], [x + lean, y - h], [x + w * 0.4 + lean * 0.4, y - h * 0.55], [x + w * 0.85, y - h * 0.3], [x + w, y]];
const glows = (c: Color): boolean => c === SKIN.foeFx.ember || c === SKIN.foeFx.soul || c === SKIN.foeFx.blood;

const DRAW: Record<FxKind, (g: G, u: number, o: Spot) => void> = {
    /** 斬った跡。n が 1 なら、まっすぐな突きの線 */
    slash(g, u, o) { const turn = o.n === 1 ? Math.PI / 2 : 0; g.globalAlpha = 1 - lim((u - 0.6) / 0.4); crescent(g, o.x, o.y, 78 * o.s, o.r + turn, -1 + 2 * lim((u - 0.3) / 0.6) ** 1.6, -1 + 2 * out(u / 0.45), 17 * o.s, o.c, o.n === 1 ? 0.16 : 0.8); },
    /** 飛んでいく斬撃 */
    wave(g, u, o)
    {
        for (let i = 4; i >= 0; i--) { const v = u / 0.92 - i * 0.05; if (v < 0 || v > 1) continue; const q = flight(v, o); g.globalAlpha = (i ? 0.26 - i * 0.05 : 1) * lim(v * 6); crescent(g, q.x, q.y, 58 * o.s, Math.PI, -1, 1, (i ? 10 : 18) * o.s, o.c, 0.7); }
        const q = flight(lim(u / 0.92), o); g.globalAlpha = 0.5; puff(g, q.x + 20, q.y, 60 * o.s, o.c[1], 0.5);
    },
    /** 当たった瞬間の、火花の星と輪 */
    impact(g, u, o)
    {
        const e = out(u * 1.8), fade = (1 - u) ** 1.4, n = 10, star: [number, number][] = [];
        g.globalCompositeOperation = "lighter"; g.globalAlpha = 1; puff(g, o.x, o.y, 62 * o.s, o.c[1], 0.7 * fade); g.globalCompositeOperation = "source-over";
        for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + 0.3, R = (i % 2 ? 9 * (1 - u) : (24 + 34 * rnd(i, 3)) * e) * o.s; star.push([o.x + Math.cos(a) * R, o.y + Math.sin(a) * R]); }
        g.globalAlpha = fade; poly(g, star, o.c[0], o.c[1], 2.4 * o.s);
        g.globalAlpha = fade * 0.9; g.strokeStyle = o.c[1]; g.lineWidth = Math.max(0.5, 5 * (1 - u)) * o.s; g.beginPath(); g.arc(o.x, o.y, (12 + 46 * e) * o.s, 0, TAU); g.stroke();
    },
    /** 敵の足もとから、床を走ってくる割れ目 */
    shock(g, u, o)
    {
        const x0 = o.p.self[0] - 62 * o.p.k, x1 = o.p.hero[0] - 14, n = 12, ground = (v: number): number => mix(o.p.foot, o.p.floor, v) + 2, glow = glows(o.c), reach = lim(u / 0.5);
        g.globalAlpha = 1 - lim((u - 0.6) / 0.4); g.lineJoin = "round";
        for (const [w, color] of [[6, o.c[2]], [2.2, glow ? o.c[0] : SKIN.dark]] as const) { g.strokeStyle = color; g.lineWidth = w * o.s; g.beginPath(); for (let i = 0; i <= 24; i++) { const v = i / 24; if (v > reach) break; g.lineTo(mix(x0, x1, v), ground(v) + (rnd(i, 5) - 0.5) * 9); } g.stroke(); }
        for (let i = 0; i < n; i++)
        {
            const q = i / (n - 1), v = (u - q * 0.5) / 0.42; if (v <= 0 || v >= 1) continue;
            const x = mix(x0, x1, q) + (rnd(i, 1) - 0.5) * 14, y = ground(q), h = (18 + 22 * rnd(i)) * o.s * (0.7 + 0.6 * q) * Math.sin(Math.PI * v) ** 0.6, w = (7 + 5 * rnd(i, 2)) * o.s, lean = -8 * o.s;
            g.globalAlpha = 1 - v * v * 0.6;
            if (glow) { poly(g, flame(x, y + 4, w * 1.3, h * 1.5, lean), o.c[1]); poly(g, flame(x, y + 4, w * 0.6, h * 0.9, lean), o.c[0]); }
            else { poly(g, [[x - w, y + 4], [x - w * 0.5 + lean, y - h], [x + w * 0.3 + lean, y - h * 0.8], [x + w, y + 4]], o.c[1], SKIN.dark); poly(g, [[x - w * 0.7, y + 3], [x - w * 0.45 + lean, y - h * 0.94], [x - w * 0.1, y + 3]], o.c[0]); }
        }
    },
    /** 狙われた人のまわりから、つき出るとげ */
    spikes(g, u, o)
    {
        const mid = (o.n - 1) / 2, list = Array.from({ length: o.n }, (_, i) => i).sort((a, b) => rnd(a, 9) - rnd(b, 9));
        for (const i of list)
        {
            const late = Math.abs(i - mid) * 0.022, v = (u - late) / (1 - late); if (v <= 0) continue;
            const up = out(v / 0.16) * (1 - lim((v - 0.72) / 0.28) ** 2), h = (52 + 44 * rnd(i, 4)) * o.s * up, w = (7 + 3 * rnd(i, 6)) * o.s, x = o.p.hero[0] + (i - mid) * 17 * Math.sqrt(o.s) + (rnd(i, 2) - 0.5) * 8, y = o.p.floor + 6 + 5 * rnd(i, 7), lean = (mid - i) * 5 * o.s + (rnd(i, 8) - 0.5) * 16;
            g.globalAlpha = 1; poly(g, [[x - w, y], [x - w * 0.55 + lean * 0.25, y - h * 0.55], [x + lean, y - h], [x + w * 0.65 + lean * 0.3, y - h * 0.5], [x + w, y]], o.c[1], SKIN.dark, 2); poly(g, [[x - w * 0.6, y - 1], [x - w * 0.4 + lean * 0.25, y - h * 0.5], [x + lean, y - h * 0.94], [x - w * 0.1 + lean * 0.2, y - h * 0.4], [x - w * 0.1, y - 1]], o.c[0]);
        }
    },
    /** 敵からただよってくる、胞子や泥 */
    cloud(g, u, o)
    {
        for (let i = 0; i < o.n; i++)
        {
            const a = i / o.n * 0.35, v = (u - a) / 0.65; if (v <= 0 || v >= 1) continue;
            const e = out(v), x = mix(o.p.self[0] - 20 * o.p.k, o.p.hero[0] + (rnd(i) - 0.5) * 100, e), y = mix(o.p.self[1] - 26 * o.p.k, o.y + (rnd(i, 1) - 0.5) * 84, e) - Math.sin(Math.PI * v) * 18;
            g.globalAlpha = 1; puff(g, x, y, (14 + 30 * v + 12 * rnd(i, 2)) * o.s, o.c[1], 0.6 * hump(v, 0.15, 0.5));
            g.globalAlpha = hump(v); g.fillStyle = o.c[0]; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + (rnd(i, j + 4) - 0.5) * 50 * v, y + (rnd(i, j + 8) - 0.5) * 50 * v, 1.2 + rnd(i, j), 0, TAU); g.fill(); }
        }
    },
    arrow(g, u, o)
    {
        const q = flight(u, o), L = 30 * o.s, m = g.createLinearGradient(L, 0, 150, 0); m.addColorStop(0, o.c[1]); m.addColorStop(1, o.c[1] + "00");
        g.globalAlpha = 1; g.translate(q.x, q.y); g.rotate(q.a + Math.PI); g.fillStyle = m; g.fillRect(L * 0.4, -3.5 * o.s, 150, 7 * o.s);
        g.strokeStyle = SKIN.dark; g.lineWidth = 5.4 * o.s; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 1.6, 0); g.stroke(); g.strokeStyle = o.c[1]; g.lineWidth = 2.8 * o.s; g.stroke();
        poly(g, [[-14 * o.s, 0], [2 * o.s, -6 * o.s], [-1 * o.s, 0], [2 * o.s, 6 * o.s]], o.c[0], SKIN.dark);
    },
    orb(g, u, o)
    {
        const q = flight(u, o); g.globalCompositeOperation = "lighter"; g.globalAlpha = 1;
        for (let i = 12; i > 0; i--) { const v = u - i * 0.03; if (v < 0) continue; const w = flight(v, o); puff(g, w.x, w.y + Math.sin(i * 2 + u * 30) * 5, (24 - i * 1.4) * o.s, o.c[1], 0.5 - i * 0.035); }
        puff(g, q.x, q.y, 44 * o.s, o.c[1], 0.8); g.globalCompositeOperation = "source-over"; puff(g, q.x, q.y, 24 * o.s, o.c[1], 1); puff(g, q.x, q.y, 18 * o.s, o.c[0], 1); puff(g, q.x, q.y, 11 * o.s, o.c[0], 1);
    },
    /** 敵の目や刃先から、まっすぐのびる光 */
    beam(g, u, o)
    {
        const x0 = o.p.self[0] - 30 * o.p.k + (o.x - o.p.hero[0]) * o.p.k, y0 = o.p.self[1] + (o.y - o.p.hero[1]) * o.p.k, x1 = o.p.hero[0] - 20, y1 = o.p.hero[1], e = out(u / 0.12), x = mix(x0, x1, e), y = mix(y0, y1, e), w = 15 * o.s * hump(u, 0.08, 0.72) * (1 + 0.14 * Math.sin(u * 90));
        const a = Math.atan2(y - y0, x - x0) + Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), band = (k: number): [number, number][] => [[x0 + dx * w * k * 0.35, y0 + dy * w * k * 0.35], [x + dx * w * k, y + dy * w * k], [x - 34 * o.s * k ** 0.5, y + (y - y0) * 0.08], [x - dx * w * k, y - dy * w * k], [x0 - dx * w * k * 0.35, y0 - dy * w * k * 0.35]];
        g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.3; poly(g, band(2.1), o.c[1]); g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.95; poly(g, band(1), o.c[1]); g.globalAlpha = 1; poly(g, band(0.5), o.c[0]);
        g.globalCompositeOperation = "lighter"; puff(g, x0, y0, w * 2.2, o.c[1], 0.8); puff(g, x, y, w * 3, o.c[1], 0.7);
    },
    /** 上と下からとじる歯。0.3 で、かみ合う */
    jaws(g, u, o)
    {
        const S = 54 * o.s, shut = u < 0.3 ? (u / 0.3) ** 3 : 1, gap = mix(46 * o.s * out(u / 0.15 + 0.4), 3, shut) + (shut === 1 ? Math.abs(Math.sin((u - 0.3) * 26)) * 7 * o.s * (1 - u) : 0), n = 8;
        g.globalAlpha = lim(u / 0.12) * (1 - lim((u - 0.68) / 0.32));
        for (const d of [-1, 1])
        {
            const rim = (v: number): number => o.y + d * (gap + 26 * o.s - 20 * o.s * (1 - (v * 2 - 1) ** 2) + 10 * o.s), gum: [number, number][] = [];
            for (let i = 0; i <= 12; i++) gum.push([o.x + (i / 12 * 2 - 1) * S, rim(i / 12)]); for (let i = 12; i >= 0; i--) gum.push([o.x + (i / 12 * 2 - 1) * S * 1.04, rim(i / 12) + d * 13 * o.s * Math.sin(Math.PI * (i / 12 * 0.8 + 0.1))]);
            poly(g, gum, o.c[2], SKIN.dark, 2);
            for (let i = 0; i < n; i++) { const v = (i + 0.5) / n, x = o.x + (v * 2 - 1) * S * 0.96, y = rim(v), w = S / n * 0.86, h = (i % 7 === 0 || i === 3 ? 25 : 18) * o.s; poly(g, [[x - w, y + d * 2], [x, y - d * h], [x + w, y + d * 2]], SKIN.foeFx.bone[0], SKIN.dark); }
        }
    },
    fire(g, u, o)
    {
        const x0 = o.p.self[0] + (o.x - o.p.hero[0]) * o.p.k, y0 = o.p.self[1] + (o.y - o.p.hero[1]) * o.p.k, n = o.n * 2; g.globalCompositeOperation = "lighter";
        for (let i = 0; i < n; i++)
        {
            const v = (u - i / n * 0.6) / 0.4; if (v <= 0 || v >= 1) continue;
            const x = mix(x0, o.p.hero[0] + (rnd(i, 2) - 0.5) * 50, v ** 0.8), y = mix(y0, o.p.hero[1] + (rnd(i) - 0.5) * 60, v) + Math.sin(v * 9 + i) * 4, r = (8 + 34 * v) * o.s;
            g.globalAlpha = 1; puff(g, x, y, r, v < 0.65 ? o.c[1] : o.c[2], 0.75 * hump(v, 0.08, 0.6)); puff(g, x, y, r * 0.5, o.c[0], 0.6 * (1 - v));
        }
    },
    /** 足もとから立つ、火の柱 */
    pillar(g, u, o)
    {
        const H = 190 * o.s * out(u / 0.18), x = o.p.hero[0], y = o.p.floor + 6, on = hump(u, 0.08, 0.62); g.globalCompositeOperation = "lighter"; g.globalAlpha = on;
        const m = g.createLinearGradient(0, y, 0, y - H); m.addColorStop(0, o.c[1]); m.addColorStop(0.6, o.c[2]); m.addColorStop(1, o.c[2] + "00"); g.save(); g.globalAlpha = on * 0.55; g.fillStyle = m; g.beginPath(); flame(x, y, 27 * o.s, H * 1.1, Math.sin(u * 20) * 8).forEach(([X, Y]) => g.lineTo(X, Y)); g.fill(); g.restore();
        for (let i = 0; i < 34; i++) { const v = (u * 2.4 + rnd(i)) % 1, w = (34 * (1 - v * 0.55)) * o.s; g.globalAlpha = on; puff(g, x + (rnd(i, 1) - 0.5) * 2 * w + Math.sin(v * 8 + i) * 4, y - v * H, (22 * (1 - v) + 9) * o.s, v < 0.3 && i % 3 === 0 ? o.c[0] : v < 0.7 ? o.c[1] : o.c[2], 0.42 * (1 - v * 0.6)); }
    },
    /** 広がる輪（ほえ声・鼓動）。s が−なら、外から集まる輪（ため） */
    rings(g, u, o)
    {
        const R = 74 * Math.abs(o.s), n = Math.max(1, o.n);
        for (let i = 0; i < n; i++) { const v = (u - i / n * 0.5) / (n > 1 ? 0.55 : 1); if (v <= 0 || v >= 1) continue; g.globalAlpha = Math.sin(Math.PI * Math.sqrt(v)) * 0.9; g.strokeStyle = i % 2 ? o.c[0] : o.c[1]; g.lineWidth = 1.2 + 3.6 * (o.s < 0 ? v : 1 - v); g.beginPath(); g.arc(o.x, o.y, R * (o.s < 0 ? 1 - v : out(v)), 0, TAU); g.stroke(); }
        if (o.s < 0) for (let i = 0; i < 14; i++) { const v = lim(u * 1.3 - rnd(i) * 0.3), a = rnd(i, 1) * TAU; g.globalAlpha = Math.sin(Math.PI * v); g.fillStyle = o.c[0]; g.beginPath(); g.arc(o.x + Math.cos(a) * R * (1 - v), o.y + Math.sin(a) * R * (1 - v), 2, 0, TAU); g.fill(); }
    },
    claws(g, u, o) { for (let i = 0; i < 3; i++) { const v = (u - i * 0.07) / 0.8; if (v <= 0 || v >= 1) continue; g.globalAlpha = 1 - lim((v - 0.6) / 0.4); crescent(g, o.x + (i - 1) * 27 * o.s, o.y + (i - 1) * 8 * o.s, 66 * o.s, Math.PI * 1.14, -1 + 2 * lim((v - 0.35) / 0.6) ** 1.6, -1 + 2 * out(v / 0.35), 11 * o.s, o.c, 0.45); } },
    /** 飛び散るかけら */
    chips(g, u, o)
    {
        const t = u * o.sec; g.globalAlpha = 1 - u ** 3;
        for (let i = 0; i < o.n; i++)
        {
            const a = -Math.PI * (0.08 + 0.84 * rnd(i)), v = 90 + 130 * rnd(i, 1), x = o.x + Math.cos(a) * v * t, y = Math.min(o.low + 8, o.y + Math.sin(a) * v * t + 260 * t * t), r = (2.6 + 4 * rnd(i, 2)) * Math.max(0.8, o.s), turn = rnd(i, 3) * 6 + t * 9 * (rnd(i, 4) - 0.5);
            poly(g, [0, 1, 2, 3].map(j => { const b = turn + j * TAU / 4, R = r * (0.6 + 0.6 * rnd(i, 5 + j)); return [x + Math.cos(b) * R, y + Math.sin(b) * R] as const; }), o.c[i % 3 ? 1 : 0], SKIN.dark, 1.2);
        }
    },
    /** 上から落ちてくる、石の扉。0.28 で床に着く */
    slab(g, u, o)
    {
        const w = 54 * o.s, h = 150 * o.s, y = o.p.floor + 6 - (u < 0.28 ? (1 - (u / 0.28) ** 2) * 230 : 0), x = o.x + (u > 0.28 ? Math.sin(u * 130) * 3 * Math.max(0, 1 - (u - 0.28) * 5) : 0), lit = SKIN.foeFx.soul;
        g.globalAlpha = lim(u / 0.06) * (1 - lim((u - 0.7) / 0.3));
        poly(g, [[x - w, y], [x - w, y - h * 0.86], [x - w * 0.72, y - h], [x + w * 0.72, y - h], [x + w, y - h * 0.86], [x + w, y]], o.c[1], SKIN.dark, 3); poly(g, [[x - w * 0.86, y - 6], [x - w * 0.86, y - h * 0.83], [x - w * 0.64, y - h * 0.94], [x + w * 0.64, y - h * 0.94], [x + w * 0.86, y - h * 0.83], [x + w * 0.86, y - 6]], o.c[1], o.c[0], 1.6);
        g.strokeStyle = lit[1]; g.lineWidth = 4; g.beginPath(); g.arc(x, y - h * 0.52, w * 0.45, 0, TAU); g.moveTo(x, y - h * 0.52 - w * 0.45); g.lineTo(x, y - h * 0.52 + w * 0.45); g.moveTo(x - w * 0.45, y - h * 0.52); g.lineTo(x + w * 0.45, y - h * 0.52); g.stroke(); g.strokeStyle = lit[0]; g.lineWidth = 1.5; g.stroke();
        if (u > 0.28) { g.strokeStyle = SKIN.dark; g.lineWidth = 2.4; for (let i = 0; i < 3; i++) { g.beginPath(); for (let j = 0; j <= 5; j++) g.lineTo(x + (i - 1) * w * 0.55 + (rnd(i * 6 + j, 3) - 0.5) * 18, y - j / 5 * h * (0.4 + 0.3 * rnd(i))); g.stroke(); } }
    },
    /** 上から落ちてくる、大きな刃。0.23 で当たる */
    blade(g, u, o)
    {
        const w = 60 * o.s, h = 74 * o.s, y = o.y + 34 - (u < 0.23 ? (1 - (u / 0.23) ** 2) * 220 : 0);
        g.globalAlpha = lim(u / 0.05) * (1 - lim((u - 0.42) / 0.45));
        const m = g.createLinearGradient(0, y - h - 110, 0, y - h); m.addColorStop(0, o.c[1] + "00"); m.addColorStop(1, o.c[1] + "80"); g.fillStyle = m; g.fillRect(o.x - w, y - h - 110, w * 2, 110);      // 落ちた跡
        poly(g, [[o.x - w, y - h], [o.x + w, y - h], [o.x + w, y - 34 * o.s], [o.x - w, y]], SKIN.foeFx.steel[2], SKIN.dark, 3); poly(g, [[o.x - w, y - 22 * o.s], [o.x + w, y - 56 * o.s], [o.x + w, y - 34 * o.s], [o.x - w, y]], o.c[1]); poly(g, [[o.x - w, y - 8 * o.s], [o.x + w, y - 42 * o.s], [o.x + w, y - 34 * o.s], [o.x - w, y]], o.c[0]);
    },
    /** あたりが暗くなる */
    veil(g, u, o) { const m = g.createLinearGradient(0, 0, 0, FX_AREA.h); m.addColorStop(0, o.c[1] + "00"); m.addColorStop(0.16, o.c[1]); m.addColorStop(0.8, o.c[1]); m.addColorStop(1, o.c[1] + "00"); g.globalAlpha = 0.6 * hump(u, 0.25, 0.65); g.fillStyle = m; g.fillRect(0, 0, FX_AREA.w, FX_AREA.h); },
    /** 一気に近づく、速さの線。r＝上から来る角度 */
    streak(g, u, o)
    {
        for (let i = 0; i < 9; i++)
        {
            const v = (u - rnd(i) * 0.25) / 0.75; if (v <= 0 || v >= 1) continue;
            const off = (i - 4) * 9 * o.s, x = mix(o.p.self[0] + 10, o.p.hero[0] + 24, out(v)), L = (70 + 90 * rnd(i, 1)) * o.s * (1 - v * 0.5), slope = Math.tan(o.r), at = (X: number): number => mix(o.p.self[1], o.p.hero[1], lim((o.p.self[0] - X) / (o.p.self[0] - o.p.hero[0]))) + off - slope * Math.max(0, X - o.p.hero[0]) * 0.5;
            const w = (1 + 1.6 * rnd(i, 2)) * o.s; g.globalAlpha = 0.85 * hump(v, 0.1, 0.4); poly(g, [[x, at(x)], [x + L * 0.25, at(x + L * 0.25) - w], [x + L, at(x + L)], [x + L * 0.25, at(x + L * 0.25) + w]], i % 2 ? o.c[1] : o.c[0]);
        }
    },
    /** 上から落ちて立つ、光の墓標。0.23 で当たる */
    cross(g, u, o)
    {
        const y = o.p.floor + 6 - (u < 0.23 ? (1 - (u / 0.23) ** 2) * 170 : 0), H = 138 * o.s, arm = 42 * o.s, on = lim(u / 0.06) * (1 - lim((u - 0.5) / 0.5));
        const shape = (w: number): [number, number][] => { const t = y - H, a = y - H * 0.68; return [[o.x - w, y], [o.x - w, a + w], [o.x - arm, a + w], [o.x - arm, a - w], [o.x - w, a - w], [o.x - w, t], [o.x + w, t], [o.x + w, a - w], [o.x + arm, a - w], [o.x + arm, a + w], [o.x + w, a + w], [o.x + w, y]]; };
        g.globalAlpha = on; g.globalCompositeOperation = "lighter"; puff(g, o.x, y - H * 0.6, H * 0.8, o.c[1], 0.45); g.globalCompositeOperation = "source-over"; poly(g, shape(12 * o.s), o.c[1], o.c[2], 3); poly(g, shape(5 * o.s), o.c[0]);
    },
    /** 鎖でのびる鉄球。0.24 で当たって、引きもどす */
    chain(g, u, o)
    {
        const e = u < 0.24 ? (u / 0.24) ** 1.5 : 1 - out((u - 0.5) / 0.5), x0 = o.p.self[0] - 66 * o.p.k, y0 = o.p.self[1] + 20 * o.p.k, x = mix(x0, o.x + 14, e), y = mix(y0, o.y, e) - Math.sin(Math.PI * e) * 26, n = Math.max(1, Math.floor((x0 - x) / 11)), at = (v: number): [number, number] => [mix(x0, x, v), mix(y0, y, v) - Math.sin(Math.PI * v) * 14];
        g.globalAlpha = 1 - lim((u - 0.75) / 0.25);
        for (let i = 0; i < n; i++) { const [cx, cy] = at((i + 0.5) / n); g.beginPath(); g.ellipse(cx, cy, 7, i % 2 ? 1.6 : 4.4, 0, 0, TAU); g.strokeStyle = SKIN.dark; g.lineWidth = 5; g.stroke(); g.strokeStyle = o.c[1]; g.lineWidth = 2.4; g.stroke(); }
        const R = 17 * o.s; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + u * 12, b = 0.26; poly(g, [[x + Math.cos(a - b) * R, y + Math.sin(a - b) * R], [x + Math.cos(a) * R * 1.55, y + Math.sin(a) * R * 1.55], [x + Math.cos(a + b) * R, y + Math.sin(a + b) * R]], o.c[1], SKIN.dark); }
        g.beginPath(); g.arc(x, y, R, 0, TAU); g.fillStyle = o.c[2]; g.fill(); g.strokeStyle = SKIN.dark; g.lineWidth = 2; g.stroke(); puff(g, x - R * 0.35, y - R * 0.4, R * 0.8, o.c[1], 0.8);
    },
    /** 床のほこり */
    dust(g, u, o)
    {
        for (let i = 0; i < o.n * 2; i++) { const v = (u - rnd(i) * 0.12) / 0.88, e = out(v), side = i % 2 ? 1 : -1; g.globalAlpha = 1; puff(g, o.x + side * (8 + 74 * rnd(i, 1)) * e * o.s, o.low + 4 - (4 + 26 * rnd(i, 2)) * e * o.s, (9 + 17 * v) * o.s, o.c[i % 3 ? 1 : 0], 0.5 * hump(v, 0.1, 0.25)); }
    },
    /** 天井から降ってくる、がれき。0.34 で、さいしょの1つが当たる */
    rocks(g, u, o)
    {
        for (let i = 0; i < o.n; i++)
        {
            const late = i / o.n * 0.36, v = (u - late) / 0.34; if (v <= 0) continue;
            const R = (9 + 9 * rnd(i, 2)) * o.s, x = o.x + (i ? (rnd(i) - 0.5) * 140 * o.s : 0), low = o.p.floor + 4 + 9 * rnd(i, 1) - R * 0.7, after = lim((u - late - 0.34) / 0.3), y = v < 1 ? low - (1 - v * v) * (low + 60) : low - 12 * after * (1 - after) * 4, turned = rnd(i, 3) * 6 + (v < 1 ? v * 2.4 : 2.4 + after * 0.8) * (i % 2 ? 1 : -1);
            const rim = (k: number, from: number, to: number): [number, number][] => Array.from({ length: to - from + 1 }, (_, j) => { const b = turned + (from + j) / 7 * TAU, q = R * k * (0.78 + 0.34 * rnd(i, 5 + (from + j) % 7)); return [x + Math.cos(b) * q, y + Math.sin(b) * q]; });
            g.globalAlpha = 1 - lim((u - 0.8) / 0.2); poly(g, rim(1, 0, 6), o.c[1], SKIN.dark, 2); poly(g, [...rim(0.86, 3, 6), [x, y]], o.c[0]);
        }
    },
    /** 巻きついて、しめ上げる縄。0.4 で、いちばんきつくなる */
    bind(g, u, o)
    {
        const n = Math.max(2, o.n), pulse = u > 0.4 ? Math.abs(Math.sin((u - 0.4) * 17)) * 4 * (1 - u) : 0; g.lineCap = "round";
        for (let i = 0; i < n; i++)
        {
            const e = out((u - i * 0.03) / 0.36), R = (mix(84, 31, e) - pulse) * o.s, y = o.y + ((i + 0.5) / n - 0.5) * 92 * o.s, tilt = i % 2 ? 0.2 : -0.14, spin = e * 5 + i;
            g.globalAlpha = lim(u / 0.1) * (1 - lim((u - 0.76) / 0.24));
            for (const [w, color] of [[10, SKIN.dark], [6.6, o.c[1]]] as const) { g.strokeStyle = color; g.lineWidth = w * o.s; g.beginPath(); g.ellipse(o.x, y, R, R * 0.3, tilt, -0.25, Math.PI + 0.25); g.stroke(); }      // 手前の半分だけを描く。奥は、体に隠れる
            g.strokeStyle = o.c[0]; g.lineWidth = 1.6 * o.s;
            for (let j = 0; j < 9; j++) { const a = (j / 9 * Math.PI + spin) % Math.PI, c = Math.cos(tilt), s = Math.sin(tilt), X = Math.cos(a) * R, Y = Math.sin(a) * R * 0.3; g.beginPath(); g.moveTo(o.x + X * c - Y * s - 2.4 * o.s, y + X * s + Y * c - 2.6 * o.s); g.lineTo(o.x + X * c - Y * s + 2.4 * o.s, y + X * s + Y * c + 2.6 * o.s); g.stroke(); }      // より合わせた筋
        }
    },
};

/** 全部出し終わるまでの秒数 */
export const fxLength = (list: readonly Fx[]): number => Math.max(0, ...list.map(f => f.t + f.d));

/** 始まってから t 秒の、技の光を描く。g は、舞台の値で描けるようにしておく */
export function drawFx(g: G, list: readonly Fx[], t: number, p: FxPlace): void
{
    for (const f of list)
    {
        const u = (t - f.t) / f.d; if (u < 0 || u >= 1) continue;
        const own = f.on === "self", k = own ? p.k : 1, [x, y] = own ? p.self : p.hero;
        g.save(); DRAW[f.k](g, u, { x: x + (f.x ?? 0) * k, y: y + (f.y ?? 0) * k, low: own ? p.foot : p.floor, s: (f.s ?? 1) * k, n: f.n ?? 6, r: (f.r ?? 0) * Math.PI / 180, sec: f.d, c: SKIN.foeFx[f.c], p }); g.restore();
    }
}
