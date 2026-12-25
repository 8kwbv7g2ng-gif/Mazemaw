// 地図の「形」：部屋（マス）と通路の輪郭を作る。色も描き方も持たず、点の並びだけを返す（押す場所の枠と、絵の両方が同じ形を使うため）。
// 形は、階とマスの場所から決まる乱数で作る。描き直すたびに形が変わると、地図として読めないので、いつも同じ形になるようにする。
import { FloorState, shown, visible } from "../core";

export type Pt = readonly [number, number];
export type Rand = () => number;

/** 点を、弧の上に並べる（角度は度。0 が右、時計回り）。n＝0 なら、始まりの1点だけを返す（0 で割ると場所が数でなくなり、何も描かれない。門の上の牙が、これで消えていた） */
export const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 14): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / Math.max(1, n)) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const; });

/** 部屋1つ。cx・cy は、升目から少しずらした中心（きっちり並ぶと、地図ではなく表に見える） */
export interface Spot { x: number; y: number; cx: number; cy: number; r: number; pts: Pt[]; known: boolean }
/** 通路1本。open は、まだ行っていない先へ続く道（途中で闇に消える） */
export interface Hall { a: Pt; b: Pt; hw: number; pts: Pt[]; open: boolean }
export interface MapShape { ts: number; spots: Spot[]; halls: Hall[] }

/** 場所などの数をいくつか渡すと、いつも同じ並びを返す乱数 */
export function seeded(...keys: number[]): Rand
{
    let h = 2166136261;
    for (const k of keys) h = Math.imul(h ^ (Math.round(k) + 1013), 16777619);
    return () =>
    {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const at = (pts: readonly Pt[], i: number): Pt => pts[(i + pts.length) % pts.length] as Pt;

/** 点の並びを、なめらかに閉じた線（SVG の path）にする */
export function closedPath(pts: readonly Pt[]): string
{
    const mid = (i: number): string => { const [ax, ay] = at(pts, i), [bx, by] = at(pts, i + 1); return ((ax + bx) / 2).toFixed(1) + " " + ((ay + by) / 2).toFixed(1); };
    let d = "M" + mid(-1);
    for (let i = 0; i < pts.length; i++) d += "Q" + at(pts, i)[0].toFixed(1) + " " + at(pts, i)[1].toFixed(1) + " " + mid(i);
    return d + "Z";
}

/** closedPath と同じ形を、細かい点の並びで返す（筆の線でなぞるため） */
export function closedPoints(pts: readonly Pt[], cut = 3): Pt[]
{
    return pts.flatMap((p, i) =>
    {
        const a = at(pts, i - 1), b = at(pts, i + 1), s: Pt = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], e: Pt = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2];
        return Array.from({ length: cut }, (_, k) => { const t = k / cut, u = 1 - t; return [u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]] as const; });
    });
}

/** 階ごとの部屋の輪郭のくせ。corners＝角の数の目安、uneven＝でこぼこの強さ、tight＝角の立ち方（0 で丸い） */
interface Habit { corners: number; uneven: number; tight: number }
const HABITS: readonly Habit[] = [
    { corners: 6, uneven: 0.14, tight: 0.36 },     // 石の回廊：石を切り出した、角のある部屋
    { corners: 7, uneven: 0.19, tight: 0.10 },     // あばらの通路：土を掘った、いびつな穴
    { corners: 8, uneven: 0.18, tight: 0 },        // 心臓の間：ふくらんだ袋
];
const habitOf = (floorIndex: number): Habit => HABITS[Math.min(floorIndex, HABITS.length - 1)] as Habit;

/** いびつな部屋の輪郭。完全な円にならないように、角の間かく・遠さ・縦横の比を、部屋ごとに変える */
export function roomOutline(rand: Rand, cx: number, cy: number, r: number, floorIndex: number): Pt[]
{
    const h = habitOf(floorIndex), n = h.corners + Math.floor(rand() * 3) - 1;
    const turn = rand() * Math.PI * 2, wide = 1 + (rand() - 0.35) * 0.20, tall = 2.02 - wide;
    const base: Pt[] = Array.from({ length: n }, (_, i) =>
    {
        const a = turn + (i + (rand() - 0.5) * 0.7) / n * Math.PI * 2, k = r * (1.09 + (rand() - 0.5) * 2 * h.uneven);
        return [cx + Math.cos(a) * k * wide, cy + Math.sin(a) * k * tall] as const;
    });
    if (h.tight <= 0) return base;
    // 角の両側に点を足すと、なめらかにしたときに角が残る
    const out: Pt[] = [], s = (1 - h.tight) * 0.5;
    base.forEach((p, i) =>
    {
        const q = at(base, i + 1);
        out.push(p, [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s], [q[0] - (q[0] - p[0]) * s, q[1] - (q[1] - p[1]) * s]);
    });
    return out;
}

/** 2つの部屋をつなぐ、少し曲がった通路の輪郭。部屋と同じ向きに点を並べる（逆だと、重ねて塗ったときに穴があく） */
function hallOutline(rand: Rand, a: Pt, b: Pt, hw: number, bend: number): Pt[]
{
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, off = (rand() - 0.5) * 2 * bend;
    const left: Pt[] = [], right: Pt[] = [], steps = 6;
    for (let i = 0; i <= steps; i++)
    {
        const t = i / steps, c = Math.sin(t * Math.PI) * off, x = a[0] + dx * t + nx * c, y = a[1] + dy * t + ny * c;
        const l = hw * (0.88 + rand() * 0.34), r = hw * (0.88 + rand() * 0.34);
        left.push([x + nx * l, y + ny * l]); right.push([x - nx * r, y - ny * r]);
    }
    return [...right, ...left.reverse()];
}

/** 1マスの大きさに対する、部屋と通路の寸法。room＝部屋の半径（隣との間に、通路と壁の線が見える大きさ）、fog＝未知の部屋（少し小さくして、まだの部屋と分かるように）、
 *  hall＝通路の幅の半分、stub＝行っていない隣への、途中までの道の長さ（隣の部屋の手前で消える） */
const PLAN = { room: 0.36, fog: 0.33, hall: 0.13, stub: 0.74 };

/**
 * 階の状態から、描く部屋と通路を作る。(gx, gy) は升目 (0,0) の左上、ts は1マスの大きさ。
 * 描くのは shown のマスだけ。まだ見えない部屋を、通路や形で漏らさない。
 * 入ったことのある部屋からは、行っていない隣へも途中までの道を描く（隣があることは、その部屋に立ったときに画面に出ている。壁で閉じると、行き止まりに見えてしまう）。
 */
export function mapShape(fs: FloorState, floorIndex: number, gx: number, gy: number, ts: number): MapShape
{
    const { w, h, tiles } = fs.map, spots: Spot[] = [], halls: Hall[] = [], drift = ts * 0.07;
    const center = (x: number, y: number): Pt => { const r = seeded(floorIndex, x, y, 1); return [gx + (x + 0.5) * ts + (r() - 0.5) * 2 * drift, gy + (y + 0.5) * ts + (r() - 0.5) * 2 * drift]; };
    const open = (x: number, y: number): boolean => { const t = tiles[y]?.[x]; return t !== undefined && t.type !== "wall"; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    {
        if (!shown(fs, x, y)) continue;
        const rand = seeded(floorIndex, x, y, 2), c = center(x, y), known = visible(fs, x, y) !== "fog", r = ts * (known ? PLAN.room : PLAN.fog);
        spots.push({ x, y, cx: c[0], cy: c[1], r, pts: roomOutline(rand, c[0], c[1], r, floorIndex), known });
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const)
        {
            const X = x + dx, Y = y + dy;
            if (!open(X, Y)) continue;
            const there = shown(fs, X, Y), hw = ts * PLAN.hall, turn = seeded(floorIndex, x + X, y + Y, 3);
            if (there && dx + dy > 0) halls.push({ a: c, b: center(X, Y), hw, pts: hallOutline(turn, c, center(X, Y), hw, ts * 0.07), open: false });
            else if (!there && tiles[y]?.[x]?.seen)
            {
                const e: Pt = [c[0] + dx * ts * PLAN.stub, c[1] + dy * ts * PLAN.stub];
                halls.push({ a: c, b: e, hw, pts: hallOutline(turn, c, e, hw, ts * 0.05), open: true });
            }
        }
    }
    return { ts, spots, halls };
}

/** いちばん近い部屋か通路の、壁までの距離（中はマイナス）。まわりの線を、壁に沿って描くために使う */
export function wallDistance(s: MapShape, x: number, y: number): number
{
    let d = Infinity;
    for (const p of s.spots) d = Math.min(d, Math.hypot(x - p.cx, y - p.cy) - p.r);
    for (const { a, b, hw } of s.halls)
    {
        const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        d = Math.min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - hw);
    }
    return d;
}

/** マスの囲み線の種類。near＝押せる（金）、boss＝見つかったボス（赤）、bossnear＝隣にいて押せるボス（赤と金）、cur＝自分のいる所 */
export type RingKind = "near" | "far" | "cur" | "boss" | "bossnear" | "";

/** どの囲み線を付けるか。far＝離れた、踏んだことのあるマス（押せるが、隣より控えめにする。全部が同じに光ると、次に調べる所が埋もれる）。ボスは、押せるときも赤を残す（金だけにすると、下の帯の「赤い印は、ここから」がどこにも無くなる） */
export const ringKind = (near: boolean, boss: boolean, here: boolean, far = false): RingKind => boss ? (near ? "bossnear" : "boss") : near ? (far ? "far" : "near") : here ? "cur" : "";
