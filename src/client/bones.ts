// 絵の部品を、骨の線に沿って曲げる計算（puppet.ts が使う）。画面には頼らない。動きの数字を作る道具（Tools/puppet/bake.mjs）も、同じ計算を使う。
// 座標は、立ち絵と同じ 260×380 の枠（右・下が＋）。角度は度で、＋が時計回り（画面で見た向き。0＝右、90＝下）

export type V = [number, number];
const RAD = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
export const smooth = (v: number): number => { const x = clamp(v); return x * x * (3 - 2 * x); };
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
export const len = (a: V): number => Math.hypot(a[0], a[1]);
export const mix = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const rot = (a: V, deg: number): V => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [a[0] * c - a[1] * s, a[0] * s + a[1] * c]; };
/** 向きの角度 */
export const way = (a: V): number => Math.atan2(a[1], a[0]) / RAD;
/** 角度 a を、b に近い方の数え方に直す（359 と 1 を、隣どうしとして扱うため） */
export const near = (a: number, b: number): number => a + 360 * Math.round((b - a) / 360);

const STEPS = 40;
/** 骨の線。根元から先まで同じ間隔で、場所 p と、もとの絵からの向きの変わり方ではなく、画面での向き a（度）を持つ。size＝もとの絵での長さ */
export interface Line { size: number; p: V[]; a: number[] }
/** 絵の点の、線に対する場所。[根元からの距離, 線の向きへのずれ, 線の右へのずれ] */
export type Spot = [number, number, number];

/** 関節をつなぐ線。sizes＝もとの絵での、関節から関節までの長さ、round＝関節ごとの、角を丸める長さ */
export function limb(joints: readonly V[], sizes: readonly number[], round: readonly number[]): Line
{
    const size = sizes.reduce((n, v) => n + v, 0), starts = sizes.map((_, i) => sizes.slice(0, i).reduce((n, v) => n + v, 0)), dirs: number[] = [];
    sizes.forEach((_, i) =>
    {
        const d = sub(joints[i + 1] as V, joints[i] as V), was = dirs[i - 1];
        dirs.push(len(d) < 0.5 && was !== undefined ? was : was === undefined ? way(d) : near(way(d), was));      // 手前へまっすぐ向けた腕は、点になる。そのときは、付け根の側の向きのまま
    });
    const on = (i: number, s: number): V => mix(joints[i] as V, joints[i + 1] as V, (s - (starts[i] as number)) / (sizes[i] as number));
    const p: V[] = [], a: number[] = [];
    for (let k = 0; k <= STEPS; k++)
    {
        const s = size * k / STEPS;
        let i = sizes.length - 1;
        while (i > 0 && s < (starts[i] as number)) i--;
        let at = on(i, s), turn = dirs[i] as number;
        for (let j = 1; j < sizes.length; j++)
        {
            const c = starts[j] as number, r = Math.min(round[j - 1] ?? 8, (sizes[j - 1] as number) * 0.48, (sizes[j] as number) * 0.48), w = (s - c + r) / (2 * r);
            if (w <= 0 || w >= 1) continue;
            const q = mix(mix(on(j - 1, c - r), joints[j] as V, w), mix(joints[j] as V, on(j, c + r), w), w);
            at = q; turn = (dirs[j - 1] as number) + ((dirs[j] as number) - (dirs[j - 1] as number)) * smooth(w);
        }
        p.push(at); a.push(turn);
    }
    return { size, p, a };
}

/** 背骨。腰の向き（もとの絵から pa 度）から、胸の向き（ca 度）へ、なめらかに曲がる線 */
export function spine(hip: V, neck: V, rest: V, pa: number, ca: number): Line
{
    const size = len(rest), l = len(sub(neck, hip)), base = way(rest), t0 = rot([l, 0], base + pa), t1 = rot([l, 0], base + ca), p: V[] = [], a: number[] = [];
    for (let k = 0; k <= STEPS; k++)
    {
        const u = k / STEPS, u2 = u * u, u3 = u2 * u, h = 2 * u3 - 3 * u2 + 1, m0 = u3 - 2 * u2 + u, m1 = u3 - u2;
        p.push([h * hip[0] + m0 * t0[0] + (1 - h) * neck[0] + m1 * t1[0], h * hip[1] + m0 * t0[1] + (1 - h) * neck[1] + m1 * t1[1]]);
        a.push(base + pa + (ca - pa) * smooth(u));
    }
    return { size, p, a };
}

/** もとの絵の点が、線のどこにあるか。from〜to＝線のうち、この部品が付いている所（根元からの距離） */
export function locate(l: Line, q: V, from = 0, to = l.size): Spot
{
    let best = 0, least = Infinity;
    const step = l.size / STEPS;
    for (let i = 0; i < STEPS; i++)
    {
        const a = l.p[i] as V, b = l.p[i + 1] as V, d = sub(b, a), k = clamp(((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / Math.max(1e-6, d[0] * d[0] + d[1] * d[1])), s = clamp((i + k) * step, from, to);
        const o = len(sub(q, point(l, s)));
        if (o < least) { least = o; best = s; }
    }
    const o = rot(sub(q, point(l, best)), -angle(l, best));
    return [best, o[0], o[1]];
}
function point(l: Line, s: number): V { const q = clamp(s / l.size) * STEPS, i = Math.min(STEPS - 1, Math.floor(q)); return mix(l.p[i] as V, l.p[i + 1] as V, q - i); }
export function angle(l: Line, s: number): number { const q = clamp(s / l.size) * STEPS, i = Math.min(STEPS - 1, Math.floor(q)), a = l.a[i] as number; return a + ((l.a[i + 1] as number) - a) * (q - i); }

/** 線に対する場所（locate の答え）が、動かした線の上でどこになるか。flat＝幅の広い布のように、横の線を回さずにずらすときの、横の向き（度） */
export function follow(l: Line, [s, along, side]: Spot, flat?: number): V
{
    const p = point(l, s), a = angle(l, s) * RAD, c = Math.cos(a), n = Math.sin(a);
    if (flat === undefined) return [p[0] + along * c - side * n, p[1] + along * n + side * c];
    const b = flat * RAD;
    return [p[0] + along * c - side * Math.sin(b), p[1] + along * n + side * Math.cos(b)];
}

/** 付け根 a から先 t まで、長さ l1・l2 の2本でつなぐ関節の場所。side＝曲がる側（−1〜1。0 に近いほど、まっすぐ見える）、most＝のばしてよい割合 */
export function joint(a: V, t: V, l1: number, l2: number, side: number, most = 1.16): V
{
    const to = sub(t, a), d = Math.max(0.01, len(to)), k = clamp(d / (l1 + l2), 1, most), n: V = [to[0] / d, to[1] / d];
    let p = l1 * k, q = l2 * k;
    if (Math.abs(p - q) > d * 0.98) { if (p > q) p = q + d * 0.98; else q = p + d * 0.98; }      // 近すぎて三角形にならないときは、長い方を縮める
    const c = clamp((p * p + d * d - q * q) / (2 * d), -p, p), h = Math.sqrt(Math.max(0, p * p - c * c)) * side;
    return [a[0] + n[0] * c - n[1] * h, a[1] + n[1] * c + n[0] * h];
}

/** 動きの数字。[秒, 値, 秒, 値, …] の間を、まっすぐ結ぶ */
export function trackAt(t: readonly number[], sec: number): number
{
    let lo = 0, hi = t.length / 2 - 1;
    if (sec <= (t[0] as number)) return t[1] as number;
    if (sec >= (t[hi * 2] as number)) return t[hi * 2 + 1] as number;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if ((t[m * 2] as number) <= sec) lo = m; else hi = m; }
    const a = t[lo * 2] as number, b = t[hi * 2] as number, x = t[lo * 2 + 1] as number;
    return x + ((t[hi * 2 + 1] as number) - x) * (sec - a) / Math.max(1e-6, b - a);
}
