// 筆で描く絵の道具と、金貨。商人・宝箱・カードの剣などを、地図のマークと同じ筆の線に、淡い色と影の斜線をのせて描く（絵は素材を使わず、コードで描く）。
// 武器・防具・アイテム・レリックの絵は、ここではなく gearart.ts・itemart.ts（画像）。
// 絵は 64×64 の升目で書く。形は SVG の path と同じ書き方（大文字の M L Q C Z と、だ円の O cx cy rx ry だけ）。
// 光は左上から当たる。どの絵も同じ向きから照らすと、並べたときに、そろって見える。
import { Pt, Rand, seeded } from "./mapshape";
import { brush } from "./marks";
import { SKIN, WARES as W } from "./skin";

/** 形1つ。c＝塗り（省くと線だけ）、w＝線の太さ（0 で線なし）、ink＝線の色、a＝塗りの濃さ、flat＝影を付けない（光る物・液体のつや） */
export interface Shape { d: string; c?: string; w?: number; ink?: string; a?: number; flat?: boolean }

/** path の書き方を、線のひと筆ごとの点の並びにする。角で筆を止めて、次の線を引き直す（角まで丸くなると、やわらかい物に見える） */
export function strokes(d: string): Pt[][]
{
    const out: Pt[][] = [], tok = d.match(/[MLQCZO]|-?[\d.]+/g) ?? [];
    let i = 0, cmd = "", cur: Pt = [0, 0], from: Pt = [0, 0], run: Pt[] = [];
    const num = (): number => Number(tok[i++]), pt = (): Pt => { const x = num(); return [x, num()]; };
    const add = (seg: Pt[]): void =>
    {
        const a = run[run.length - 2], b = run[run.length - 1], c = seg[1];
        if (a && b && c)
        {
            const t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
            if (Math.cos(t) > 0.82) { run.push(...seg.slice(1)); return; }
        }
        if (run.length > 1) out.push(run);
        run = [...seg];
    };
    const curve = (f: (t: number) => Pt, n: number): Pt[] => Array.from({ length: n + 1 }, (_, k) => f(k / n));
    while (i < tok.length)
    {
        if (/[A-Z]/.test(tok[i] as string)) cmd = tok[i++] as string;
        const p = cur;
        if (cmd === "M") { if (run.length > 1) out.push(run); run = []; cur = from = pt(); cmd = "L"; }
        else if (cmd === "L") { cur = pt(); const q = cur; add(curve(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], 4)); }
        else if (cmd === "Q") { const a = pt(); cur = pt(); const q = cur; add(curve(t => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * a[0] + t * t * q[0], u * u * p[1] + 2 * u * t * a[1] + t * t * q[1]]; }, 8)); }
        else if (cmd === "C") { const a = pt(), b = pt(); cur = pt(); const q = cur; add(curve(t => { const u = 1 - t; return [u * u * u * p[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * q[0], u * u * u * p[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * q[1]]; }, 10)); }
        else if (cmd === "O") { const [x, y] = pt(), [rx, ry] = pt(); if (run.length > 1) out.push(run); run = []; out.push(curve(t => { const g = -2.2 + t * Math.PI * 2.08; return [x + Math.cos(g) * rx, y + Math.sin(g) * ry]; }, 22)); }
        else { if (Math.hypot(p[0] - from[0], p[1] - from[1]) > 0.3) { const q = from; add(curve(t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], 4)); } cur = from; cmd = "L"; }
    }
    if (run.length > 1) out.push(run);
    return out;
}

/** だ円（O）を、Path2D で読める書き方に直す */
const toPath = (d: string): Path2D => new Path2D(d.replace(/O\s*(-?[\d.]+)\s+(-?[\d.]+)\s+([\d.]+)\s+([\d.]+)/g, (_, x: string, y: string, rx: string, ry: string) => "M" + (Number(x) - Number(rx)) + " " + y + "a" + rx + " " + ry + " 0 1 0 " + 2 * Number(rx) + " 0a" + rx + " " + ry + " 0 1 0 " + -2 * Number(rx) + " 0Z"));

/** 形を順に描く。size＝升目の大きさ（斜線の間かくと線のふるえを、これに合わせる） */
export function drawShapes(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], rand: Rand, size = 64, line = 1.7): void
{
    const big = size / 64;      // 大きい絵ほど、斜線とふるえを広げる。ただし同じ割合では広げない（線が太く粗くなり、拡大した絵に見える）
    for (const s of shapes)
    {
        if (s.c)
        {
            const path = toPath(s.d), all = strokes(s.d).flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            ctx.save(); ctx.globalAlpha = s.a ?? 1; ctx.fillStyle = s.c; ctx.fill(path); ctx.clip(path);
            if (!s.flat)
            {
                const g = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.75, y1);
                g.addColorStop(0, W.light + "66"); g.addColorStop(0.35, W.light + "10"); g.addColorStop(0.6, SKIN.dark + "20"); g.addColorStop(1, SKIN.dark + "a0");
                ctx.fillStyle = g; ctx.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
                // 影の斜線：光の反対側（右下）だけ
                const len = Math.hypot(x1 - x0, y1 - y0), gap = 2.5 * big ** 0.45;
                ctx.strokeStyle = SKIN.dark; ctx.lineCap = "round";
                for (let o = len * 0.52; o < len * 1.1; o += gap * (0.75 + rand() * 0.5))
                {
                    const k = 0.707, cx = x0 + o * (x1 - x0) / len, cy = y0 + o * (y1 - y0) / len, l = len * (0.2 + rand() * 0.35);
                    ctx.lineWidth = 0.7 * big ** 0.3 * (0.7 + rand() * 0.6); ctx.globalAlpha = 0.30 + rand() * 0.25;
                    ctx.beginPath(); ctx.moveTo(cx - k * l, cy + k * l); ctx.quadraticCurveTo(cx + rand() * 2, cy + rand() * 2, cx + k * l, cy - k * l); ctx.stroke();
                }
            }
            ctx.restore();
        }
        const w = s.w ?? line;
        if (w > 0) { ctx.fillStyle = s.ink ?? SKIN.ink; for (const p of strokes(s.d)) { const b = brush(p, w, rand, 0.22 * big ** 0.5, 1.9 * big ** 0.4); if (b) ctx.fill(new Path2D(b)); } }
    }
}

/** 金貨 */
export const COIN: readonly Shape[] = [{ d: "O 32 32 24 24", c: SKIN.gold, w: 3 }, { d: "O 32 32 17 17", w: 2, ink: W.goldDark }, { d: "M32 22 L32 42 M26 27 L38 27 M26 34 L38 34", w: 3, ink: W.goldDark }];

const kept = new Map<string, string>();
const DENSITY = 3;                       // 絵の細かさ（64 の升目の何倍で描いて、とっておくか）

/** 形を1枚の絵にして、とっておく（画面は操作のたびに作り直すので、毎回は描かない） */
export function artUrl(key: string, shapes: readonly Shape[], w = 64, h = 64, density = DENSITY, line = 1.7): string
{
    const have = kept.get(key);
    if (have !== undefined) return have;
    const cv = document.createElement("canvas"), pad = 4; cv.width = (w + pad * 2) * density; cv.height = (h + pad * 2) * density;
    const ctx = cv.getContext("2d");
    if (!ctx) return "";
    ctx.scale(density, density); ctx.translate(pad, pad);
    drawShapes(ctx, shapes, seeded(...[...key].map(c => c.charCodeAt(0))), Math.max(w, h), line);
    const url = cv.toDataURL(); kept.set(key, url);
    return url;
}

export const coinImg = (size: number): string => '<img alt="" draggable="false" src="' + artUrl("g:coin", COIN) + '" style="width:' + size + "px;height:" + size + 'px;pointer-events:none">';
