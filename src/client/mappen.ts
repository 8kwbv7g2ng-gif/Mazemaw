// 地図を描くペン。同じ太さの真っすぐな線は印刷に見えるので、太さがゆれ、少しふるえ、ところどころ途切れる線を引く。
import { Pt, Rand, closedPath } from "./mapshape";

export class Pen
{
    constructor(readonly ctx: CanvasRenderingContext2D, public ink: string | CanvasGradient, readonly rand: Rand) { }

    /** 点の間を、なめらかにつないで細かい点の並びにする */
    static smooth(pts: readonly Pt[], step = 3): Pt[]
    {
        const out: Pt[] = [], n = pts.length;
        for (let i = 0; i < n - 1; i++)
        {
            const p0 = pts[Math.max(0, i - 1)] as Pt, p1 = pts[i] as Pt, p2 = pts[i + 1] as Pt, p3 = pts[Math.min(n - 1, i + 2)] as Pt;
            const k = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
            for (let j = 0; j < k; j++)
            {
                const t = j / k, u = t * t, v = u * t, f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v);
                out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
            }
        }
        if (n) out.push(pts[n - 1] as Pt);
        return out;
    }

    /** ペンの線。w＝太さ、a＝濃さ、gap＝途切れやすさ（0〜1）、taper＝両端を細くするか */
    line(pts: readonly Pt[], w = 1, a = 1, gap = 0.12, taper = true): void
    {
        const { ctx, rand } = this, p = Pen.smooth(pts), n = p.length;
        if (n < 2) return;
        const f1 = 0.10 + rand() * 0.10, f2 = 0.37 + rand() * 0.2, h1 = rand() * 6.3, h2 = rand() * 6.3, shake = Math.min(0.8, 0.25 + w * 0.2);
        ctx.strokeStyle = this.ink; ctx.lineCap = "round";
        let skip = 0, prev: Pt | null = null;
        for (let i = 0; i < n; i++)
        {
            const q = p[i] as Pt, x = q[0] + Math.sin(i * f1 + h1) * shake, y = q[1] + Math.cos(i * f1 * 1.3 + h2) * shake;
            if (skip > 0) { skip--; prev = null; continue; }
            if (prev)
            {
                const end = taper ? Math.min(1, 0.35 + Math.min(i, n - 1 - i) / Math.min(8, n / 2) * 0.65) : 1;
                ctx.globalAlpha = a * (0.80 + 0.20 * Math.sin(i * f2 + h1));
                ctx.lineWidth = Math.max(0.35, w * end * (0.85 + 0.35 * Math.sin(i * f2 + h2)));
                ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(x, y); ctx.stroke();
            }
            prev = [x, y];
            if (rand() < gap * 0.12) skip = 1 + Math.floor(rand() * 2);
        }
        ctx.globalAlpha = 1;
    }

    /** さっと払った短い線。1本ずつ太さと濃さは変えるが、途中では変えない（影の斜線のように何百本も引くものを、line で引くと重い） */
    flick(a: Pt, b: Pt, w: number, al: number, bend = 0): void
    {
        const { ctx, rand } = this, k = 0.75 + rand() * 0.5;
        ctx.strokeStyle = this.ink; ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.35, w * k); ctx.globalAlpha = al * (0.75 + rand() * 0.25);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        if (bend) ctx.quadraticCurveTo((a[0] + b[0]) / 2 + (rand() - 0.5) * bend, (a[1] + b[1]) / 2 + (rand() - 0.5) * bend, b[0], b[1]); else ctx.lineTo(b[0], b[1]);
        ctx.stroke(); ctx.globalAlpha = 1;
    }

    /** 閉じた形の輪郭 */
    outline(pts: readonly Pt[], w = 1, a = 1, gap = 0.1): void { this.line([...pts, pts[0] as Pt], w, a, gap, false); }

    /** 形の中を塗る（うすい絵の具。縁に絵の具がたまって、少し濃くなる） */
    wash(pts: readonly Pt[], color: string, a: number): void
    {
        const { ctx } = this, path = new Path2D(closedPath(pts));
        ctx.save();
        ctx.globalAlpha = a; ctx.fillStyle = color; ctx.fill(path);
        ctx.clip(path); ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.globalAlpha = a * 0.55; ctx.stroke(path);
        ctx.restore();
    }

    /** 形の中に、影の斜線を引く。side を渡すと、その向きの側だけに引く（光の反対側だけを暗くする） */
    hatch(pts: readonly Pt[], angle: number, gap: number, w: number, a: number, side?: Pt): void
    {
        const { ctx, rand } = this;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2, dx = Math.cos(angle), dy = Math.sin(angle);
        ctx.save(); ctx.clip(new Path2D(closedPath(pts)));
        for (let o = -half; o < half; o += gap * (0.75 + rand() * 0.5))
        {
            const mx = cx - dy * o, my = cy + dx * o;
            if (side && (mx - cx) * side[0] + (my - cy) * side[1] < half * (rand() * 0.25)) continue;
            const s = half * (0.55 + rand() * 0.6), e = half * (0.55 + rand() * 0.6);
            const cut = rand() < 0.3 ? (rand() - 0.5) * half : null, al = a * (0.6 + rand() * 0.4), p: Pt = [mx - dx * s, my - dy * s], q: Pt = [mx + dx * e, my + dy * e];      // ときどき、途中で途切れる
            if (cut === null) this.flick(p, q, w, al, 3);
            else { this.flick(p, [mx + dx * (cut - 1.5), my + dy * (cut - 1.5)], w, al); this.flick([mx + dx * (cut + 1.5), my + dy * (cut + 1.5)], q, w, al); }
        }
        ctx.restore();
    }
}
