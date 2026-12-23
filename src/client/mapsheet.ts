// 地図の紙と、階ごとの下絵（1階＝口の形の石の門・2階＝あばら骨・3階＝心臓）。戦闘の背景（backdrop.ts）と同じ場所を、上から写した地図に見せる。
// 絵はコードで描く（素材は使わない）。1階分を1回だけ描いて、とっておく。下絵は地図の部屋の並びとは関係なく、いつも同じ（隠れた部屋の場所を漏らさない）。
import { Pt, Rand, closedPath, seeded } from "./mapshape";
import { Pen } from "./mappen";
import { MAP, MAP_TINT, SIZE, SKIN } from "./skin";

export const DENSITY = 2;                                  // 描く細かさ（舞台の何倍か）
/** 地図の窓：左右のパネルの間。下絵と縁取りは、ここに合わせる */
export const WINDOW = { x: 154, y: 66, w: 492, h: 336 } as const;
const CX = WINDOW.x + WINDOW.w / 2, CY = WINDOW.y + WINDOW.h / 2;
const NOISE = 4;                                           // 紙のむらは、4分の1の細かさで作って引き伸ばす（1点ずつ計算するので、細かいとスマホで重い）

export function newCanvas(w: number = SIZE.stageW, h: number = SIZE.stageH, density: number = DENSITY): [HTMLCanvasElement, CanvasRenderingContext2D]
{
    const cv = document.createElement("canvas"); cv.width = w * density; cv.height = h * density;
    const ctx = cv.getContext("2d");
    if (!ctx) throw new Error("この端末では地図を描けない");
    ctx.scale(density, density);
    return [cv, ctx];
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** なめらかなむら（0〜1）。大きなむらに、細かいむらを重ねる */
function cloud(rand: Rand): (x: number, y: number) => number
{
    const N = 64, v = Array.from({ length: N * N }, rand), g = (x: number, y: number): number => v[((y % N + N) % N) * N + ((x % N + N) % N)] as number;
    const one = (x: number, y: number): number =>
    {
        const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
        return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w;
    };
    return (x, y) => one(x, y) * 0.5 + one(x * 2.3 + 9, y * 2.3 + 4) * 0.28 + one(x * 5.7 + 3, y * 5.7 + 8) * 0.22;
}

function paper(ctx: CanvasRenderingContext2D, tint: string, rand: Rand): void
{
    const w = SIZE.stageW * DENSITY / NOISE, h = SIZE.stageH * DENSITY / NOISE, [cv, c2] = newCanvas(w, h, 1), im = c2.createImageData(w, h);
    const lo = rgb(MAP.paper[0]), hi = rgb(MAP.paper[1]), big = cloud(rand), k = NOISE / DENSITY;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    {
        const n = big(x * k / 74, y * k / 74), fiber = big(x * k / 30, y * k / 4), t = Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5 + (fiber - 0.5) * 0.35)), i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) im.data[i + c] = (lo[c] as number) + ((hi[c] as number) - (lo[c] as number)) * t;
        im.data[i + 3] = 255;
    }
    c2.putImageData(im, 0, 0);
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(cv, 0, 0, SIZE.stageW, SIZE.stageH);
    // 階の色を、うすくしみ込ませる
    ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = 0.30; ctx.fillStyle = tint; ctx.fillRect(0, 0, SIZE.stageW, SIZE.stageH);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    // 紙のすじと、しみ
    const pen = new Pen(ctx, MAP.line, rand);
    for (let i = 0; i < 420; i++) { const x = rand() * SIZE.stageW, y = rand() * SIZE.stageH, l = 3 + rand() * 12, a = (rand() - 0.5) * 0.7; pen.line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 0.5, 0.05 + rand() * 0.10, 0); }
    for (let i = 0; i < 6; i++)      // 水のしみ：ふちだけが濃く残る、いびつな輪
    {
        const x = WINDOW.x + rand() * WINDOW.w, y = WINDOW.y + rand() * WINDOW.h, r = 14 + rand() * 30, ring = new Path2D(closedPath(Array.from({ length: 11 }, (_, k) => { const g = k / 11 * Math.PI * 2, d = r * (0.82 + rand() * 0.36); return [x + Math.cos(g) * d, y + Math.sin(g) * d] as const; })));
        ctx.fillStyle = ctx.strokeStyle = SKIN.dark; ctx.globalAlpha = 0.03; ctx.fill(ring);
        ctx.save(); ctx.clip(ring); ctx.globalAlpha = 0.045; for (const lw of [2, 5, 10]) { ctx.lineWidth = lw; ctx.stroke(ring); } ctx.restore();
    }
    ctx.globalAlpha = 1;
    // 窓のふちは、こげたように暗くする
    for (const [x0, y0, x1, y1] of [[WINDOW.x, 0, WINDOW.x + 46, 0], [WINDOW.x + WINDOW.w, 0, WINDOW.x + WINDOW.w - 46, 0], [0, WINDOW.y, 0, WINDOW.y + 46], [0, WINDOW.y + WINDOW.h, 0, WINDOW.y + WINDOW.h - 46]] as const)
    {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, SKIN.dark + "78"); g.addColorStop(0.4, SKIN.dark + "26"); g.addColorStop(1, SKIN.dark + "00");
        ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE.stageW, SIZE.stageH);
    }
    // 折り目：片側が光り、片側がかげる
    for (const [a, b] of [[[CX - 82, 0], [CX - 80, SIZE.stageH]], [[CX + 84, 0], [CX + 81, SIZE.stageH]], [[0, CY + 3], [SIZE.stageW, CY - 2]]] as [Pt, Pt][])
    {
        const v = a[0] !== 0, o = v ? 1.2 : 0, q = v ? 0 : 1.2;
        ctx.lineWidth = 1.6; ctx.globalAlpha = 0.30; ctx.strokeStyle = SKIN.dark; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.lineWidth = 1.0; ctx.globalAlpha = 0.22; ctx.strokeStyle = MAP.paper[1]; ctx.beginPath(); ctx.moveTo(a[0] + o, a[1] + q); ctx.lineTo(b[0] + o, b[1] + q); ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

/** 点を、弧の上に並べる（角度は度。0 が右、時計回り） */
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 14): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const; });

/** 角を残した多角形。角の間を細かい点で埋めて、なめらかにする処理で角が丸まりすぎないようにする */
const poly = (corners: readonly Pt[]): Pt[] => corners.flatMap((p, i) =>
{
    const q = corners[(i + 1) % corners.length] as Pt, n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4));
    return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n] as const);
});

/** 先に向かって細くなる帯（骨・血管・牙）の輪郭 */
function ribbon(center: readonly Pt[], w0: number, w1: number): Pt[]
{
    const p = Pen.smooth(center, 6), l: Pt[] = [], r: Pt[] = [];
    p.forEach((q, i) =>
    {
        const a = p[Math.max(0, i - 1)] as Pt, b = p[Math.min(p.length - 1, i + 1)] as Pt, k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (w0 + (w1 - w0) * i / Math.max(1, p.length - 1)) / 2;
        const nx = -(b[1] - a[1]) / k * w, ny = (b[0] - a[0]) / k * w;
        l.push([q[0] + nx, q[1] + ny]); r.push([q[0] - nx, q[1] - ny]);
    });
    return [...r, ...l.reverse()];
}

/** 1階：口の形をした石の門を、正面から写した絵 */
function gate(p: Pen, tint: string, a: number): void
{
    const { rand } = p, base = CY + 118, rows = 13, bh = 17;
    // まわりの石積み。全部は描かず、ところどころ消えかけにする
    for (let r = 0; r < rows + 3; r++) for (let x = WINDOW.x - 20 + (r % 2) * 17; x < WINDOW.x + WINDOW.w + 20; x += 34)
    {
        const y = base - (r + 1) * bh, bx = x + 17, by = y + bh / 2, inArch = Math.hypot((bx - CX) / 200, (by - base) / 214) < 1.04;
        if (inArch || rand() < 0.30) continue;
        const j = (): number => (rand() - 0.5) * 2, q: Pt[] = [[x + 1 + j(), y + 1 + j()], [x + 17, y + 1 + j()], [x + 32 + j(), y + 1 + j()], [x + 32 + j(), y + bh - 1 + j()], [x + 16, y + bh - 1 + j()], [x + 1 + j(), y + bh - 1 + j()]];
        p.outline(q, 0.8, a * (0.35 + rand() * 0.35), 0.5);
        if (rand() < 0.4) p.hatch(q, 0.9, 3.2, 0.5, a * 0.4);
    }
    // 門の石（くさび形の石を、弧に並べる）
    const stones = 15;
    for (let i = 0; i < stones; i++)
    {
        const s = 180 + 180 * i / stones + 0.3, e = 180 + 180 * (i + 1) / stones - 0.3, out = 188 + rand() * 9, inn = 147 + rand() * 3;
        const q = poly([...arc(CX, base, out, out * 1.08, s, e, 3), ...arc(CX, base, inn, inn * 1.08, e, s, 3)]);
        p.wash(q, tint, a * 0.10); p.outline(q, 1.5, a * 0.95, 0.12);
        p.hatch(q, 0.7 + rand() * 0.3, 3.6, 0.6, a * 0.55, [i < stones / 2 ? -0.3 : 0.9, 0.5]);
    }
    p.line(arc(CX, base, 142, 153, 180, 360, 30), 0.8, a * 0.7, 0.3);
    // 牙。上あごは弧から下がり、下あごは床から立つ
    for (let i = 0; i < 9; i++)
    {
        const t = 197 + i * 18.2, [x, y] = arc(CX, base, 146, 158, t, t, 0)[0] as Pt, big = i % 2 ? 0.7 : 1, len = (30 + rand() * 12) * big;
        const q = ribbon([[x, y - 2], [x + (CX - x) * 0.03, y + len * 0.5], [x + (CX - x) * 0.08, y + len]], 17 * big, 0.6);
        p.wash(q, tint, a * 0.16); p.outline(q, 1.4, a, 0.08); p.hatch(q, 1.25, 2.6, 0.6, a * 0.7, [1, 0]);
    }
    for (let i = 0; i < 7; i++)
    {
        const x = CX - 114 + i * 38 + (rand() - 0.5) * 8, len = 20 + rand() * 14;
        const q = ribbon([[x, base + 3], [x + 1, base - len * 0.5], [x + (rand() - 0.5) * 5, base - len]], 17, 0.6);
        p.wash(q, tint, a * 0.16); p.outline(q, 1.4, a, 0.08); p.hatch(q, 1.9, 2.6, 0.6, a * 0.7, [1, 0]);
    }
    // 奥へ続く、光る通路
    for (let i = 0; i < 4; i++) p.line(arc(CX, base - 6 * i, 100 - i * 20, 108 - i * 20, 180, 360, 20), 0.8 - i * 0.12, a * (0.55 - i * 0.1), 0.35);
    // 床の石だたみ
    for (let r = 0; r < 4; r++)
    {
        const y = base + 4 + r * 13 + r * r;
        p.line([[WINDOW.x, y + rand() * 3], [CX - 90, y + rand() * 3], [CX + 90, y + rand() * 3], [WINDOW.x + WINDOW.w, y + rand() * 3]], 1, a * 0.7, 0.4);
        for (let i = -9; i <= 9; i++) { const x = CX + (i + (r % 2) * 0.5) * (30 + r * 4); p.line([[x, y + 1], [x + i * 0.9, y + 13 + r]], 0.8, a * 0.6, 0.3); }
    }
}

/** 2階：横たわる大きな獣の骨。背骨から、あばらが上下に伸びる */
function bones(p: Pen, tint: string, a: number): void
{
    const { rand } = p, L = WINDOW.x - 14, spine = Pen.smooth([[L, CY + 40], [L + 120, CY + 6], [L + 250, CY - 6], [L + 350, CY + 2], [L + 412, CY - 2]], 1);
    const n = 15, spot = (i: number): Pt => spine[Math.round(i / n * (spine.length - 1))] as Pt;
    for (const up of [-1, 1]) for (let i = 1; i < n; i++)
    {
        const [x, y] = spot(i), k = Math.sin(Math.min(1, i / n * 1.12) * Math.PI) ** 0.6, len = 136 * k + 14, back = 40 + 14 * k;
        const q = ribbon([[x, y + up * 6], [x + 10, y + up * len * 0.42], [x - back * 0.12, y + up * len * 0.80], [x - back, y + up * len]], 9.5, 3.5);
        p.wash(q, tint, a * 0.14); p.outline(q, 1.4, a, 0.12); p.hatch(q, 0.5 * up, 3.4, 0.6, a * 0.65, [-1, 0]);
    }
    for (let i = 0; i <= n; i++)
    {
        const [x, y] = spot(i), r = 9 - Math.abs(i - 8) * 0.25, q = arc(x, y, r + 1.5, r, 0, 330, 7).map(([u, v]) => [u + (rand() - 0.5) * 2, v + (rand() - 0.5) * 2] as const);
        p.wash(q, tint, a * 0.22); p.outline(q, 1.4, a, 0.05); p.hatch(q, 0.8, 2.8, 0.6, a * 0.7, [0.3, 1]);
        p.line([[x - 4, y], [x + 4, y + 1]], 0.7, a * 0.7, 0);
    }
    // 頭の骨（右はし）
    const sx = L + 440, sy = CY - 4, skull: Pt[] = Pen.smooth([[sx - 26, sy + 4], [sx - 24, sy - 26], [sx + 2, sy - 40], [sx + 30, sy - 30], [sx + 42, sy - 6], [sx + 58, sy + 8], [sx + 54, sy + 22], [sx + 24, sy + 26], [sx - 6, sy + 30], [sx - 26, sy + 4]], 5);
    p.wash(skull, tint, a * 0.20); p.outline(skull, 1.8, a, 0.05); p.hatch(skull, 0.7, 3.4, 0.6, a * 0.7, [-0.2, 1]);
    const eye = Pen.smooth(arc(sx + 18, sy - 4, 13, 10, 0, 360, 10), 4);
    p.hatch(eye, 0.4, 1.5, 1, a); p.outline(eye, 1.4, a, 0);
    for (let i = 0; i < 6; i++) p.line([[sx + 22 + i * 6, sy + 22], [sx + 23 + i * 6, sy + 30 - i * 0.6]], 1, a * 0.8, 0);
    // 散らばった小さな骨と、土のうねり
    for (let i = 0; i < 26; i++)
    {
        const x = WINDOW.x + rand() * WINDOW.w, y = WINDOW.y + rand() * WINDOW.h, l = 18 + rand() * 44;
        p.line([[x, y], [x + l * 0.3, y - 3 - rand() * 3], [x + l * 0.7, y - 1], [x + l, y + 2]], 0.8, a * 0.45, 0.4);
    }
}

/** 3階：心臓と、紙の端まで伸びる血管 */
function heart(p: Pen, tint: string, a: number): void
{
    const { rand } = p, x = CX + 6, y = CY + 4;
    const vessel = (from: Pt, ang: number, w: number, len: number, deep: number): void =>
    {
        const pts: Pt[] = [from]; let [vx, vy] = from, g = ang;
        for (let i = 0; i < 4; i++) { g += (rand() - 0.5) * 0.7; vx += Math.cos(g) * len / 4; vy += Math.sin(g) * len / 4; pts.push([vx, vy]); }
        const w1 = w * 0.62;
        if (w > 3) { const q = ribbon(pts, w, w1); p.wash(q, tint, a * 0.20); p.outline(q, Math.min(1.5, 0.6 + w * 0.08), a * 0.95, 0.1); p.hatch(q, g + 1.2, 3.2, 0.5, a * 0.5, [0.3, 1]); }
        else p.line(pts, w * 0.55, a * 0.8, 0.15);
        if (deep <= 0) return;
        vessel([vx, vy], g + 0.35 + rand() * 0.45, w1 * 0.9, len * 0.80, deep - 1);
        vessel([vx, vy], g - 0.35 - rand() * 0.45, w1 * 0.75, len * 0.74, deep - 1);
        if (rand() < 0.6) vessel(pts[2] as Pt, g + (rand() < 0.5 ? 0.9 : -0.9), w1 * 0.4, len * 0.55, Math.min(1, deep - 1));
    };
    for (const [dx, dy, g, w] of [[-73, -34, 3.45, 17], [74, -34, -0.35, 18], [-64, 28, 2.75, 13], [62, 30, 0.42, 14], [-22, -78, -1.95, 15], [30, -86, -1.15, 17], [-8, 91, 1.85, 9], [10, 90, 1.25, 8]] as const)
        vessel([x + dx, y + dy], g, w, 74, 3);
    const body = Pen.smooth([[x - 4, y - 70], [x + 34, y - 80], [x + 72, y - 50], [x + 78, y - 6], [x + 52, y + 44], [x + 12, y + 90], [x - 6, y + 92], [x - 44, y + 58], [x - 72, y + 14], [x - 74, y - 34], [x - 44, y - 66], [x - 4, y - 70]], 6);
    p.ctx.save(); p.ctx.globalAlpha = 1; p.wash(body, tint, a * 0.30); p.ctx.restore();
    p.outline(body, 2.2, a, 0.04);
    p.hatch(body, 0.75, 4.2, 0.8, a * 0.65, [0.8, 0.6]); p.hatch(body, -0.5, 5, 0.6, a * 0.45, [0.9, 0.5]);
    // 表面を走る、枝分かれした血管
    const vein = (from: Pt, g: number, len: number, w: number, deep: number): void =>
    {
        const e: Pt = [from[0] + Math.cos(g) * len, from[1] + Math.sin(g) * len];
        p.line([from, [(from[0] + e[0]) / 2 + (rand() - 0.5) * 8, (from[1] + e[1]) / 2 + (rand() - 0.5) * 8], e], w, a, 0.03);
        if (deep > 0) { vein(e, g + 0.5 + rand() * 0.3, len * 0.72, w * 0.7, deep - 1); vein(e, g - 0.4 - rand() * 0.3, len * 0.72, w * 0.7, deep - 1); }
    };
    vein([x + 8, y - 66], 1.75, 42, 2.4, 3); vein([x + 46, y - 60], 1.2, 30, 1.8, 2); vein([x - 50, y - 44], 1.2, 30, 1.8, 2);
    // 太い管の切り口
    for (const [dx, dy, r] of [[-22, -76, 11], [30, -84, 13]] as const) { const q = Pen.smooth(arc(x + dx, y + dy, r, r * 0.6, 0, 360, 9), 3); p.wash(q, tint, a * 0.3); p.outline(q, 1.5, a, 0); }
}

/** 縁取り（目盛りつき）と、方位の印。何の絵が下にあっても、地図だと分かる手がかりになる */
function frame(p: Pen, a: number): void
{
    const { x, y, w, h } = WINDOW, { rand } = p, j = (): number => (rand() - 0.5) * 1.4;
    for (const [o, lw] of [[4, 1.8], [10, 0.8]] as const)
        for (const [s, e] of [[[x + o, y + o], [x + w - o, y + o]], [[x + w - o, y + o], [x + w - o, y + h - o]], [[x + w - o, y + h - o], [x + o, y + h - o]], [[x + o, y + h - o], [x + o, y + o]]] as [Pt, Pt][])
            p.line([[s[0] + j(), s[1] + j()], [(s[0] + e[0]) / 2 + j(), (s[1] + e[1]) / 2 + j()], [e[0] + j(), e[1] + j()]], lw, a, 0.1, false);
    const tick = (n: number, len: number, put: (t: number, s: number) => [Pt, Pt]): void => { for (let i = 0; i < n; i++) if (i % 2) for (let s = 5.4; s < 9.2; s += 1.1) { const [u, v] = put(10 + len * i / n, s); p.line([u, v], 1.1, a * 0.6, 0, false); } };
    tick(24, w - 20, (t, s) => [[x + t, y + s], [x + t + (w - 20) / 24, y + s]]); tick(24, w - 20, (t, s) => [[x + t, y + h - s], [x + t + (w - 20) / 24, y + h - s]]);
    tick(16, h - 20, (t, s) => [[x + s, y + t], [x + s, y + t + (h - 20) / 16]]); tick(16, h - 20, (t, s) => [[x + w - s, y + t], [x + w - s, y + t + (h - 20) / 16]]);
    const cx = x + w - 44, cy = y + h - 44;
    p.outline(Pen.smooth(arc(cx, cy, 20, 20, 0, 360, 14), 4), 1, a, 0.1); p.outline(Pen.smooth(arc(cx, cy, 16.5, 16.5, 0, 360, 14), 4), 0.6, a * 0.8, 0.2);
    for (let i = 0; i < 8; i++)
    {
        const g = i * Math.PI / 4 - Math.PI / 2, len = i % 2 ? 13 : i ? 25 : 31, s = i % 2 ? 2.6 : 4.4, tip: Pt = [cx + Math.cos(g) * len, cy + Math.sin(g) * len];
        const l: Pt = [cx + Math.cos(g + 0.78) * s, cy + Math.sin(g + 0.78) * s], r: Pt = [cx + Math.cos(g - 0.78) * s, cy + Math.sin(g - 0.78) * s];
        p.line([l, tip], 1.1, a, 0, false); p.line([r, tip], 1.1, a, 0, false); p.line([[cx, cy], tip], 0.8, a, 0, false);
        for (let k = 0.15; k < 0.9; k += 0.14) p.line([[l[0] + (tip[0] - l[0]) * k, l[1] + (tip[1] - l[1]) * k], [cx + (tip[0] - cx) * k, cy + (tip[1] - cy) * k]], 0.9, a, 0, false);
    }
}

/** 紙の外側を消して、机に置いた1枚の紙にする。ちぎった縁は、紙の厚みが白っぽく見える。四すみは、紙テープで留める */
function tear(ctx: CanvasRenderingContext2D, edge: CanvasRenderingContext2D, rand: Rand): void
{
    const { x, y, w, h } = WINDOW, rim: Pt[] = [], n = 46, m = 32, lean = (): number => (rand() - 0.5) * 2.4;
    const c: Pt[] = [[x + lean(), y + lean()], [x + w + lean(), y + lean()], [x + w + lean(), y + h + lean()], [x + lean(), y + h + lean()]];      // 四すみも、ぴったりした長方形にしない
    c.forEach((p, i) =>
    {
        const q = c[(i + 1) % 4] as Pt, k = i % 2 ? m : n;
        for (let j = 0; j < k; j++) { const t = j / k, bite = rand() < 0.07 ? 2.6 : 0, o = rand() * 1.8 + bite, dx = i === 1 ? -o : i === 3 ? o : 0, dy = i === 0 ? o : i === 2 ? -o : 0; rim.push([p[0] + (q[0] - p[0]) * t + dx, p[1] + (q[1] - p[1]) * t + dy]); }
    });
    const path = new Path2D("M" + rim.map(([a, b]) => a.toFixed(1) + " " + b.toFixed(1)).join("L") + "Z"), out = new Path2D(); out.rect(0, 0, SIZE.stageW, SIZE.stageH); out.addPath(path);
    for (const g of [ctx, edge]) { g.save(); if (g === edge) g.globalCompositeOperation = "destination-out"; g.fillStyle = SKIN.paper; g.fill(out, "evenodd"); g.restore(); }
    edge.save(); edge.lineJoin = "round"; edge.strokeStyle = MAP.frame; edge.globalAlpha = 0.75; edge.lineWidth = 1.1; edge.stroke(path); edge.restore();
    c.forEach(([cx, cy], i) =>
    {
        const a = (i % 2 ? 1 : -1) * Math.PI / 4 + (rand() - 0.5) * 0.3, len = 21, half = 6.5, ux = Math.cos(a), uy = Math.sin(a), ix = cx + (i === 0 || i === 3 ? 7 : -7), iy = cy + (i < 2 ? 7 : -7);
        const zig = (s: number): Pt[] => Array.from({ length: 6 }, (_, k) => { const v = (k / 5 * 2 - 1) * half * s, u = s * (len + (k % 2 ? 1.8 : -0.6)); return [ix + ux * u - uy * v, iy + uy * u + ux * v] as const; });
        const tape = new Path2D("M" + [...zig(1), ...zig(-1)].map(([p, q]) => p.toFixed(1) + " " + q.toFixed(1)).join("L") + "Z");
        edge.save(); edge.fillStyle = SKIN.dark; edge.globalAlpha = 0.35; edge.translate(0.8, 1.4); edge.fill(tape); edge.translate(-0.8, -1.4);
        edge.globalAlpha = 0.62; edge.fillStyle = MAP.frame; edge.fill(tape); edge.clip(tape);
        const pen = new Pen(edge, SKIN.wood, rand);
        for (let k = 0; k < 9; k++) { const v = (rand() * 2 - 1) * half; pen.line([[ix - ux * len - uy * v, iy - uy * len + ux * v], [ix + ux * len - uy * v, iy + uy * len + ux * v]], 0.7, 0.28, 0.4); }
        edge.restore();
    });
}

const ART: readonly ((p: Pen, tint: string, a: number) => void)[] = [gate, bones, heart];

/** 紙と下絵（1階分）。縁取りは、闇をかぶせたあとに重ねたいので、別の1枚にして返す */
export function drawSheet(floorIndex: number): { sheet: HTMLCanvasElement; border: HTMLCanvasElement }
{
    const n = Math.min(floorIndex, ART.length - 1), tint = MAP_TINT[n] as string, [sheet, ctx] = newCanvas(), [border, c2] = newCanvas();
    paper(ctx, tint, seeded(n, 11));
    (ART[n] as typeof gate)(new Pen(ctx, MAP.line, seeded(n, 12)), tint, MAP.art);
    frame(new Pen(c2, MAP.frame, seeded(n, 13)), 0.8);
    tear(ctx, c2, seeded(n, 14));
    return { sheet, border };
}
