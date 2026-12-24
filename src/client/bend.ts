// 絵を曲げるための計算。1枚の絵に付けた目印の点が、決めた場所へ動くように、まわりの絵をなめらかに引っぱる（ヴィオの腕と地図）。
// 画面には頼らない計算だけを置く。もとの式は Tools/character-src/vio/idle_rig.py の bend・between・polar で、同じ答えになる

export type P = readonly [number, number];

const LOOSE = 60;                                 // 目印のわずかなずれを許して、しわを防ぐ

export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
export const lerp = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
/** 0→1 へ、なめらかに。a から b の間で変わる（a の方が大きければ、逆向き） */
export const smooth = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 点 p を、o のまわりに deg 度（＋で時計回り）回し、o を to へ移す */
export function carry(p: P, o: P, to: P, deg: number): P
{
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), x = p[0] - o[0], y = p[1] - o[1];
    return [x * c - y * s + to[0], x * s + y * c + to[1]];
}

/** 薄い板を曲げる式。動いた先の点を渡すと、もとの絵のどこを見ればよいかを返す（from[i] が to[i] へ来る） */
export function bendTo(from: readonly P[], to: readonly P[]): (x: number, y: number) => P
{
    const n = to.length, size = n + 3, pull = (dx: number, dy: number): number => { const r = dx * dx + dy * dy; return r * Math.log(r + 1e-9); };
    // 連立の式を、はき出し法で解く。右の2列が答え（もとの絵の x と y）
    const m: Float64Array[] = Array.from({ length: size }, (_, i) =>
    {
        const row = new Float64Array(size + 2), a = to[i];
        if (a)
        {
            to.forEach((b, j) => { row[j] = pull(a[0] - b[0], a[1] - b[1]) + (i === j ? LOOSE : 0); });
            row.set([1, a[0], a[1], ...from[i] as P], n);
        }
        else to.forEach((b, j) => { row[j] = i === n ? 1 : b[i - n - 1] as number; });
        return row;
    });
    for (let c = 0; c < size; c++)
    {
        let best = c;
        for (let r = c + 1; r < size; r++) if (Math.abs(m[r]?.[c] ?? 0) > Math.abs(m[best]?.[c] ?? 0)) best = r;
        const top = m[best] as Float64Array;
        m[best] = m[c] as Float64Array; m[c] = top;
        for (let r = 0; r < size; r++)
        {
            const row = m[r] as Float64Array, k = (row[c] as number) / (top[c] as number);
            if (r !== c && k) for (let j = c; j < size + 2; j++) row[j] = (row[j] as number) - k * (top[j] as number);
        }
    }
    const w = m.map((row, i) => [(row[size] as number) / (row[i] as number), (row[size + 1] as number) / (row[i] as number)] as const);
    const [o, px, py] = w.slice(n) as [P, P, P];
    return (x, y) =>
    {
        let u = o[0] + px[0] * x + py[0] * y, v = o[1] + px[1] * x + py[1] * y;
        for (let i = 0; i < n; i++) { const t = to[i] as P, k = pull(x - t[0], y - t[1]), q = w[i] as P; u += k * q[0]; v += k * q[1]; }
        return [u, v];
    };
}

const middle = (a: readonly P[]): P => [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length];

/** 2組の目印の間の形。まっすぐ動かすと腕が縮むので、回転と大きさを分けて混ぜる */
export function between(a: readonly P[], b: readonly P[], k: number): P[]
{
    const ca = middle(a), cb = middle(b);
    let dot = 0, cross = 0, la = 0, lb = 0;
    a.forEach((p, i) =>
    {
        const q = b[i] as P, x = p[0] - ca[0], y = p[1] - ca[1], u = q[0] - cb[0], v = q[1] - cb[1];
        dot += x * u + y * v; cross += x * v - y * u; la += x * x + y * y; lb += u * u + v * v;
    });
    const turn = Math.atan2(cross, dot) * 180 / Math.PI, big = Math.sqrt(lb / la), zero: P = [0, 0];
    return a.map((p, i) =>
    {
        const x = carry(p, ca, zero, turn * k), y = carry(b[i] as P, cb, zero, -turn * (1 - k)), sx = big ** k * (1 - k), sy = big ** (k - 1) * k;
        return [mix(ca[0], cb[0], k) + x[0] * sx + y[0] * sy, mix(ca[1], cb[1], k) + x[1] * sx + y[1] * sy];
    });
}

/** 地図の目印の間の形。手（0番）を中心に、角度と長さで混ぜる。返すのは、手からのずれ。
 *  紙の先（4番）の回る向きに、ほかの点もそろえる（点ごとに近い方へ回すと、紙がねじれる） */
export function swing(a: readonly P[], b: readonly P[], k: number): P[]
{
    const polar = (s: readonly P[]): P[] => { const o = s[0] as P; return s.map(p => [Math.hypot(p[0] - o[0], p[1] - o[1]) + 1e-6, Math.atan2(p[1] - o[1], p[0] - o[0])]); };
    const pa = polar(a), pb = polar(b), way = ((pb[4] as P)[1] - (pa[4] as P)[1]) * 0.6, full = 2 * Math.PI;
    return pa.map(([r, t], i) =>
    {
        const [r2, t2] = pb[i] as P, d = (((t2 - t - way + Math.PI) % full) + full) % full - Math.PI + way, q = t + d * k, l = r ** (1 - k) * r2 ** k;
        return [l * Math.cos(q), l * Math.sin(q)];
    });
}
