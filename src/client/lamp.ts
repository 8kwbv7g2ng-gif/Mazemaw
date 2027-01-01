// 味方の技の光・けむり・星。人形（puppet.ts）と同じ画面（WebGL）に、体のうしろと手前の2回に分けて描く。
// 形と速さは、ユーザーが選んだマネキンの動画（Tools/pose-guides/all20/src/fx.mjs）と同じ。同じ秒なら、いつも同じ形になる（乱数の代わりに、番号から決まる数を使う）。
// 場所はメートルで書く：x＝右が＋（0＝立っている場所のまん中）、y＝床からの高さ、z＝手前が＋（−なら体のうしろ）。1m が、枠の M
// マネキンの動画では、的が目の前（1.4〜2m）にある。本物の敵は遠い（5m ほど）ので、的のまわりに書いた光は、敵の所へ移して描く（go）
import { clamp, type V } from "./bones";
import type { Beast, Gait } from "./pets";
import { SKIN } from "./skin";

const C = SKIN.act;
/** 場所。z を書かなければ、体の手前。4つ目が 1 なら、体や武器に付いた場所なので、敵の所へ移さない */
export type P3 = readonly [number, number, number?, number?];
/** 枠（260×380）の値で、1m の長さ（身長1cm＝1.757。Tools/draw-stand/game.json と同じ） */
export const M = 175.7;
const D = Math.PI / 180, FRONT = 0.3, TAU = Math.PI * 2;
const NEAR = 0.7, ROOM = 0.35, CHEST = 1.05;       // ここより手前は、体のまわり（移さない）／的のまわりとみなす広さ／マネキンの的の、胸の高さ
export const lerp = (a: P3, b: P3, k: number): [number, number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[2] ?? FRONT) + ((b[2] ?? FRONT) - (a[2] ?? FRONT)) * k, (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * k];
/** 場所をずらす */
export const move = (a: P3, x: number, y: number, z = 0): P3 => [a[0] + x, a[1] + y, (a[2] ?? FRONT) + z, a[3]];
/** 色を混ぜる */
export const blend = (a: string, b: string, k: number): string => { const p = rgb(a), q = rgb(b); return "#" + p.map((v, i) => Math.round((v + ((q[i] as number) - v) * clamp(k)) * 255).toString(16).padStart(2, "0")).join(""); };
/** 番号から決まる、0〜1 のばらばらな数 */
export const rnd = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const colors = new Map<string, [number, number, number]>();
const rgb = (c: string): [number, number, number] =>
{
    let v = colors.get(c);
    if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; colors.set(c, v); }
    return v;
};

const VERT = "attribute vec2 p;attribute vec3 q;attribute vec4 c;uniform vec4 view;varying vec3 v;varying vec4 k;void main(){v=q;k=c;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}";
// v.z＝形の種類：0 塗りつぶし、1 ふちがぼけた丸（v.xy は、まん中が 0・ふちが 1）、2 光の柱（v.x は、まん中が 0・左右のはしが 1、v.y は、下が 0・上が 1）
const FRAG = `precision highp float;varying vec3 v;varying vec4 k;
void main(){
  float m=1.;
  if(v.z>1.5){
    float u=min(abs(v.x),1.),side=u<.30?1.:u<.62?.62+.38*pow(cos((u-.30)/.32*1.5708),2.):.62*pow(max(0.,cos((u-.62)/.38*1.5708)),1.4);
    m=side*pow(max(0.,1.-v.y),1.15)*min(1.,v.y*18.+.35);
  }else if(v.z>.5){float d=length(v.xy);m=d<.35?mix(1.,.62,d/.35):d<1.?.62*(1.-(d-.35)/.65):0.;}
  gl_FragColor=k*m;
}`;
const SIZE = 9;                                    // 頂点1つの、数の個数（場所2・形3・色4）
const LAYERS = 10;                                 // 重ね順の数（0〜9。大きいほど上）

export interface Ring { ry?: number; rx?: number; from?: number; to?: number; add?: boolean; tilt?: number; z?: number }
/** 残像・分身。sec＝その動きの何秒の姿か */
export interface Ghost { sec: number; move?: string; dx: number; dy: number; front: boolean; color: string; alpha: number; eye?: string }
/** 部品の絵を、体から離れた所に描く（投げた札・びん・獣など）。p＝まん中、a＝回す角度（度。＋が反時計回り）、s＝大きさ、sx＝横につぶす（回って見せる。−で裏返し）、band＝線にそって曲げる布の帯（p＝通る点、w＝はばの半分。m） */
export interface Prop { n: string; p: V; a: number; s: number; sx: number; alpha: number; front: boolean; band?: { p: V[]; w: number[] } }
/** 呼び出した獣（pets.ts）。x・y＝足もとの場所（鷹は、体のまん中） */
export interface Pet { kind: Beast; x: number; y: number; q: Gait; front: boolean }
/** 番の終わりに来る獣1頭（マリン）。sec＝当たる秒、foes＝当たる敵の番号（敵全体に当たる獣は、敵の数だけ） */
export interface Comer { kind: Beast; sec: number; foes: readonly number[] }
/** 当てる敵。from＝マネキンの的の場所、x・y＝当てる場所、foot＝足もとの高さ、half＝はばの半分 */
export interface Aim { from: number; x: number; y: number; foot: number; half: number }
/** 仲間の行の場所（m）：まん中の横と高さ、幅の半分、高さの半分 */
export type Row = readonly [number, number, number, number];
/** 光をもらう人。x＝立つ場所、h＝背の高さ。row＝画面の左の行にいる仲間、shade＝影を立てて見せる仲間（どちらも無ければ、自分） */
export interface Mate { x: number; h: number; row?: Row; shade?: boolean }

export class Lamp
{
    /** 動きが始まってからの秒数 */
    t = 0;
    ghosts: Ghost[] = [];
    props: Prop[] = [];
    pets: Pet[] = [];
    /** 番の終わりに来る獣と、敵の場所（m。書いた場所を移さずに、じかに使う） */
    herd: readonly Comer[] = [];
    spots: readonly { x: number; foot: number }[] = [];
    /** いま描いている敵。pass＝何体目か（2体目からは、敵のまわりの光だけを描く。体のまわりの光が、何重にもならないように） */
    aim: Aim | null = null;
    pass = 0;
    /** 当てる敵がいないときの、マネキンの的の場所（はずれた運まかせ・獣を呼んだだけのカード）。そのまわりには、当たった光を出さない */
    blank: number | null = null;
    /** 技の光をもらう仲間の、画面の左の行の場所（もらう仲間がいなければ、空）。null＝行が無い所で、動きだけを見るとき（仲間の影を立てる） */
    rows: readonly Row[] | null = null;
    /** 敵に攻撃されている所か（キリの特技「残像」だけが使う。自分の番に出すときは、敵の刃が無い） */
    raid = true;
    /** 倒れたまま、動きを止めてからの秒数。当たりの星やほこりは、体が止まっても、これで消えていく */
    rest = 0;
    /** 倒れて止まっていた秒。それより前に出た星やほこりは、もう消えているので、起き上がったあとに出し直さない */
    past = 0;
    private held: V | null = null;                   // いくつもの形でできた物（星・けむりなど）を描いている間の、ずらす分
    private lists: number[][] = Array.from({ length: LAYERS * 2 }, () => []);
    private prog: WebGLProgram;
    private buf: WebGLBuffer | null;

    /** origin＝メートルの原点（枠の値） */
    constructor(private gl: WebGLRenderingContext, link: (vert: string, frag: string) => WebGLProgram, private origin: V)
    {
        this.prog = link(VERT, FRAG); this.buf = gl.createBuffer();
    }
    dispose(): void { this.gl.deleteBuffer(this.buf); }
    clear(): void { for (const l of this.lists) l.length = 0; this.ghosts = []; this.props = []; this.pets = []; }
    get empty(): boolean { return this.lists.every(l => !l.length); }

    /** 集めた光を描く。front＝体の手前の分か、うしろの分か */
    draw(front: boolean, view: readonly number[]): void
    {
        const g = this.gl, all = this.lists.slice(front ? LAYERS : 0, front ? LAYERS * 2 : LAYERS).flat();
        if (!all.length) return;
        g.useProgram(this.prog); g.uniform4f(g.getUniformLocation(this.prog, "view"), view[0] ?? 0, view[1] ?? 0, view[2] ?? 1, view[3] ?? 1);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array(all), g.STREAM_DRAW);
        for (const [name, size, from] of [["p", 2, 0], ["q", 3, 2], ["c", 4, 5]] as const)
        {
            const l = g.getAttribLocation(this.prog, name);
            g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, SIZE * 4, from * 4);
        }
        g.drawArrays(g.TRIANGLES, 0, all.length / SIZE);
    }

    // ---- 時間 ----
    /** t0〜t1 の間に 0→1 */
    k(t0: number, t1: number): number { return clamp((this.t - t0) / (t1 - t0)); }
    /** t0〜t1 の間だけ、山形に 0→1→0。r＝立ち上がり・消えるのにかける割合 */
    on(t0: number, t1: number, r = 0.25): number { if (this.t < t0 || this.t > t1) return 0; const k = (this.t - t0) / (t1 - t0); return clamp(Math.min(k / r, (1 - k) / r)); }

    /** t0 に出た星やほこりの、出てからの秒数。もう消えていたら、ずっと先の数字 */
    private age(t0: number): number { return t0 < this.past && this.t >= this.past ? Infinity : this.t + this.rest - t0; }

    /** 書いた場所 → 描く場所。体のまわりはそのまま、的の所は本物の敵の所へ、その間は、のばしてつなぐ。描かなくてよいときは null */
    private go(p: P3): readonly [number, number] | null
    {
        const a = this.aim, stuck = p[3] ?? 0;
        if (this.held) return [p[0] + this.held[0], p[1] + this.held[1]];
        if (!a) return this.blank !== null && !stuck && p[0] > this.blank - ROOM ? null : [p[0], p[1]];
        const w = clamp(a.half / 0.2, 0.9, 1.8), edge = a.from - ROOM, k = clamp((p[0] - NEAR) / (edge - NEAR));
        if (this.pass > 0 && (k < 0.04 || stuck > 0.5)) return null;
        const x = p[0] <= NEAR ? p[0] : p[0] < edge ? NEAR + (a.x - ROOM * w - NEAR) * k : a.x + (p[0] - a.from) * w, y = p[1] + k * (a.foot + (a.y - CHEST - a.foot) * clamp(p[1] / CHEST));
        return [x + (p[0] - x) * stuck, y + (p[1] - y) * stuck];
    }

    /** いくつもの形でできた物を、形をくずさずに、まるごと敵の所へ移す（1つずつ移すと、体と敵の間で引きのばされる）。p＝その物のまん中 */
    private whole(p: P3, draw: () => void, e?: number): void
    {
        if (this.held) { draw(); return; }
        if (e !== undefined && this.pass > 0) return;
        const a = this.aim, o = e === undefined ? this.go(p) : a ? [p[0] + e * (a.x - a.from), p[1] + e * a.foot] as const : p;
        if (!o) return;
        this.held = [o[0] - p[0], o[1] - p[1]]; draw(); this.held = null;
    }

    // ---- 形（Tools/pose-guides/all20/src/pen.mjs と同じ） ----
    /** 頂点を足す。add＝足し算の光（すけ具合 0 の色で出すと、うしろの絵に足される） */
    private put(list: number[], x: number, y: number, u: number, v: number, kind: number, c: string, a: number, add: boolean): void
    {
        const [r, g, b] = rgb(c);
        list.push(this.origin[0] + x * M, this.origin[1] - y * M, u, v, kind, r * a, g * a, b * a, add ? 0 : a);
    }
    private list(z: number, layer: number): number[] { return this.lists[(z < 0 ? 0 : LAYERS) + clamp(Math.round(layer), 0, LAYERS - 1)] as number[]; }
    private quad(z: number, layer: number, x0: number, y0: number, x1: number, y1: number, kind: number, c: string, a: number, add: boolean): void
    {
        const l = this.list(z, layer), v0 = kind === 2 ? 0 : -1;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]] as const) this.put(l, i ? x1 : x0, j ? y1 : y0, i ? 1 : -1, j ? 1 : v0, kind, c, a, add);
    }
    /** ぼけた丸い光。add を切ると、けむりや影。sy＝縦のつぶし */
    glow(p: P3, r: number, c: string, a = 1, add = true, sy = 1, layer = 5): void
    {
        const o = a > 0.02 && r > 0 ? this.go(p) : null;
        if (o) this.quad(p[2] ?? FRONT, layer, o[0] - r, o[1] - r * sy, o[0] + r, o[1] + r * sy, 1, c, Math.min(1, a), add);
    }
    /** 光の柱。x＝まん中、y＝下のはし */
    shaft(x: number, y: number, w: number, h: number, c: string, a: number, z = -0.1): void
    {
        const o = a > 0.02 ? this.go([x, y, z]) : null;
        if (o) this.quad(z, 3, o[0] - w / 2, o[1], o[0] + w / 2, o[1] + h, 2, c, Math.min(1, a), true);
    }
    /** 三角形の並び。pts＝点、idx＝点の番号を3つずつ */
    private flat(pts: readonly (readonly [number, number])[], idx: readonly number[], z: number, layer: number, c: string, a: number, add: boolean): void
    {
        if (a <= 0.02) return;
        const l = this.list(z, layer);
        for (const i of idx) { const q = pts[i] as readonly [number, number]; this.put(l, q[0], q[1], 0, 0, 0, c, Math.min(1, a), add); }
    }
    /** 2本の線の間を塗る（輪・三日月・帯） */
    private band(a: readonly V[], b: readonly V[], z: number, layer: number, c: string, al: number, add: boolean): void
    {
        const idx: number[] = [];
        for (let i = 0; i < a.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
        this.flat(a.flatMap((p, i) => [p, b[i] as V]), idx, z, layer, c, al, add);
    }
    /** 輪。w＝太さ、ry・rx＝つぶし（床の輪は ry .22）、from〜to＝かく範囲（度） */
    ring(p: P3, R: number, w: number, c: string, a = 1, { ry = 1, rx = 1, from = 0, to = 360, add = true, tilt = 0, z = 6 }: Ring = {}): void
    {
        const o = a > 0.02 && R > 0 ? this.go(p) : null, N = 56, ct = Math.cos(tilt * D), st = Math.sin(tilt * D);
        if (!o) return;
        const at = (r: number): V[] => Array.from({ length: N + 1 }, (_, i) =>
        {
            const t = (from + (to - from) * i / N) * D, x = Math.cos(t) * r * rx, y = Math.sin(t) * r * ry;
            return [o[0] + x * ct - y * st, o[1] + x * st + y * ct];
        });
        this.band(at(R), at(Math.max(0, R - w)), p[2] ?? FRONT, z, c, a, add);
    }
    /** 三日月（斬撃）。ang＝まん中の向き、spread＝広がり（度）、w＝まん中の太さ */
    moon(p: P3, R: number, ang: number, spread: number, w: number, c: string, a = 1, { ry = 1, add = true, z = 6 }: { ry?: number; add?: boolean; z?: number } = {}): void
    {
        const o = a > 0.02 ? this.go(p) : null, N = 40;
        if (!o) return;
        const at = (thin: boolean): V[] => Array.from({ length: N + 1 }, (_, i) =>
        {
            const k = i / N, t = (ang - spread / 2 + spread * k) * D, r = R - (thin ? Math.sin(k * Math.PI) ** 0.8 * w : 0);
            return [o[0] + Math.cos(t) * r, o[1] + Math.sin(t) * r * ry];
        });
        this.band(at(false), at(true), p[2] ?? FRONT, z, c, a, add);
    }
    /** 太さのある線。w0・w1＝始まりと終わりの太さ（半分） */
    dash(a: P3, b: P3, w0: number, w1: number, c: string, al = 1, add = true, z = 6): void
    {
        const p = al > 0.02 ? this.go(a) : null, q = p && this.go(b);
        if (!p || !q) return;
        const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, n: V = [-dy / l, dx / l];
        this.flat([[p[0] + n[0] * w0, p[1] + n[1] * w0], [p[0] - n[0] * w0, p[1] - n[1] * w0], [q[0] + n[0] * w1, q[1] + n[1] * w1], [q[0] - n[0] * w1, q[1] - n[1] * w1]], [0, 1, 2, 2, 1, 3], a[2] ?? FRONT, z, c, al, add);
    }
    /** 多角形。pts＝まん中からの場所、rot＝回す角度（度）、s＝大きさ */
    poly(p: P3, pts: readonly (readonly [number, number])[], c: string, a = 1, add = false, z = 6, rot = 0, s = 1): void
    {
        const o = a > 0.02 ? this.go(p) : null, cs = Math.cos(rot * D) * s, sn = Math.sin(rot * D) * s, idx: number[] = [];
        if (!o) return;
        pts.forEach((_, i) => idx.push(0, i + 1, (i + 1) % pts.length + 1));
        this.flat([[o[0], o[1]], ...pts.map(([x, y]): V => [o[0] + x * cs - y * sn, o[1] + x * sn + y * cs])], idx, p[2] ?? FRONT, z, c, a, add);
    }
    /** 点の並びにそった帯（布・尾）。w＝太さ（半分。0〜1 の関数でもよい）。up＝太さをいつも縦に取る（体にぐるぐる巻いた布は、横へ回りこむ所で細く見える） */
    ribbon(path: readonly P3[], w: number | ((k: number) => number), c: string, a = 1, add = false, z = 6, up = false): void
    {
        const pts = path.map(p => this.go(p)).filter(p => p !== null), n = pts.length;
        if (n < 2) return;
        const sides = pts.map((q, i): [V, V] =>
        {
            const u = pts[Math.max(0, i - 1)] as readonly [number, number], v = pts[Math.min(n - 1, i + 1)] as readonly [number, number], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, m: V = up ? [0, 1] : [-(v[1] - u[1]) / l, (v[0] - u[0]) / l], h = typeof w === "number" ? w : w(i / (n - 1));
            return [[q[0] + m[0] * h, q[1] + m[1] * h], [q[0] - m[0] * h, q[1] - m[1] * h]];
        });
        this.band(sides.map(s => s[0]), sides.map(s => s[1]), path[0]?.[2] ?? FRONT, z, c, a, add);
    }

    // ---- 技の部品（Tools/pose-guides/all20/src/fx.mjs と同じ） ----
    /** 武器の軌跡。pairs＝[根元の側, 先の側] を、新しい順に。古い所と、根元の側ほど、なめらかに消える（同じ濃さで塗ると、板を振っているように見える） */
    strip(pairs: readonly (readonly [V, V])[], c: string, a: number): void
    {
        const l = this.list(FRONT, 4), n = pairs.length - 1, fade = (i: number): number => a * (1 - i / n) ** 1.2;
        for (let i = 0; i < n; i++) for (const [j, s] of [[i, 0], [i, 1], [i + 1, 0], [i + 1, 0], [i, 1], [i + 1, 1]] as const) { const q = (pairs[j] as readonly [V, V])[s]; this.put(l, q[0], q[1], 0, 0, 0, c, fade(j) * (s ? 1 : 0.12), false); }
    }
    /** 当たった印の星。t0＝当たる秒、n＝大きさ */
    star(t0: number, p: P3, n = 1, c: string = C.gold, core: string = C.core): void
    {
        const k = this.age(t0) / 0.26;
        if (k < 0 || k > 1) return;
        const a = 1 - k * k, e = 1 - (1 - k) ** 3, r = 0.16 * n * (0.55 + e), pts: V[] = [];
        for (let i = 0; i < 16; i++) { const q = i / 8 * Math.PI, l = i % 2 ? 0.38 : 1 + 0.35 * rnd(i + t0 * 9); pts.push([Math.cos(q) * l, Math.sin(q) * l]); }
        this.whole(p, () =>
        {
            this.glow(p, 0.34 * n * (1 - k * 0.4), c, 0.85 * a);
            this.poly(p, pts, c, 0.92 * a, false, 7, t0 * 90, r); this.poly(p, pts, core, a, false, 8, t0 * 90, r * 0.58);
            for (let i = 0; i < 7; i++)
            {
                const q = i / 7 * TAU + t0, r0 = (0.16 + 0.34 * e) * n, r1 = r0 + 0.13 * n * a, at = (l: number): P3 => move(p, Math.cos(q) * l, Math.sin(q) * l);
                this.dash(at(r0), at(r1), 0.014 * n, 0.002, c, a, false, 7);
            }
        });
    }
    /** 床のほこり。x＝場所、n＝大きさ。e＝獣と同じ移し方にするとき（pet と同じ数字） */
    dust(t0: number, x: number, n = 1, c: string = C.dust, e?: number): void
    {
        const k = clamp(this.age(t0) / 0.55);
        if (k <= 0 || k >= 1) return;
        this.whole([x, 0], () =>
        {
            for (let i = 0; i < 10; i++)
            {
                const u = (0.12 + 0.5 * rnd(i + t0 * 7)) * n * (1 - (1 - k) ** 2) * (i % 2 ? 1 : -1);
                this.glow([x + u, 0.05 + 0.16 * n * k * rnd(i + 5)], (0.07 + 0.10 * k) * n, c, (1 - k) * 0.65, false);
            }
        }, e);
    }
    /** けむり。3つに1つは、少し明るくする */
    smoke(p: P3, r: number, c: string, a: number, seed = 0, n = 7): void
    {
        if (a <= 0.02) return;
        const light = blend(c, C.white, 0.25);
        this.whole(p, () =>
        {
            for (let i = 0; i < n; i++)
            {
                const q = rnd(seed + i) * TAU, d = rnd(seed + i + 40) * r * 0.8;
                this.glow(move(p, Math.cos(q) * d, Math.sin(q) * d * 0.7 + Math.sin(this.t * 2 + i) * 0.02), r * (0.55 + 0.5 * rnd(seed + i + 9)), i % 3 ? c : light, a, false);
            }
        });
    }
    /** 広がる輪（衝撃波）。t0＝出る秒、d＝消えるまで、ry＝つぶし（床なら .22） */
    shock(t0: number, d: number, p: P3, R: number, c: string, ry = 1, rx = 1): void
    {
        const k = clamp(this.age(t0) / d);
        if (k <= 0 || k >= 1) return;
        const e = 1 - (1 - k) ** 2.2;
        this.ring(p, R * e, R * 0.20 * (1 - k) + 0.015, c, (1 - k) * 0.9, { ry, rx, add: false });
        this.ring(p, R * e * 0.97, R * 0.06 * (1 - k) + 0.006, C.white, (1 - k) * 0.8, { ry, rx, add: false });
    }
    /** 上へのぼる光の粒。w＝はば、n＝数、h＝高さ、sp＝速さ */
    rise(x: number, w: number, n: number, h: number, c: string, a = 1, seed = 0, sp = 0.8): void
    {
        this.whole([x, 0], () => { for (let i = 0; i < n; i++) { const k = (this.t * sp * (0.6 + 0.7 * rnd(seed + i)) + rnd(seed + i + 3)) % 1; this.glow([x + (rnd(seed + i + 11) - 0.5) * w, 0.05 + k * h], 0.045, c, a * Math.sin(k * Math.PI)); } });
    }
    /** 光の柱と、足もとの光 */
    beam(x: number, w: number, h: number, c: string, a: number, y = 0): void { if (a <= 0.02) return; this.shaft(x, y, w * 1.7, h * 1.12, c, Math.min(1, a * 0.8)); this.glow([x, y + 0.03, 0.1], w * 1.1, c, a * 0.7, true, 0.22); }
    /** 床の魔法陣 */
    circle(x: number, r: number, c: string, a: number, spin = 0, y = 0.03): void
    {
        if (a <= 0.02) return;
        this.ring([x, y, -0.1], r, 0.022, c, a, { ry: 0.22 }); this.ring([x, y, -0.1], r * 0.8, 0.012, c, a * 0.8, { ry: 0.22 });
        this.whole([x, y], () => { for (let i = 0; i < 10; i++) { const q = i / 5 * Math.PI + spin, at = (l: number): P3 => [x + Math.cos(q) * r * l, y + Math.sin(q) * r * l * 0.22, -0.1]; this.dash(at(0.82), at(0.97), 0.010, 0.010, c, a); } });
    }
    /** 小さな星 */
    twinkle(p: P3, s: number, c: string, a: number, rot = 0): void
    {
        if (a <= 0.02) return;
        this.glow(p, s * 1.7, c, a * 0.6);
        this.poly(p, Array.from({ length: 10 }, (_, i): V => { const u = i / 5 * Math.PI + Math.PI / 2, l = i % 2 ? 0.42 : 1; return [Math.cos(u) * l, Math.sin(u) * l]; }), c, a, false, 7, rot, s);
    }
    /** 飛んでくる刃（赤い光）。t0 に from から出て、t1 に p へ届く。敵の攻撃を受け流す特技にだけ使う（ふだんの敵の攻撃は、敵の側で描く） */
    blade(t0: number, t1: number, p: P3, from: P3 = [2.1, 1.35], c: string = C.ember): void
    {
        const k = this.k(t0, t1), a = clamp(k * 6);
        if (this.t < t0 || this.t > t1) return;
        const q = lerp(from, p, k * k * (3 - 2 * k) * 0.4 + k * 0.6);
        this.glow(q, 0.26, c, 0.8 * a); this.moon(move(q, 0.2, 0), 0.3, 180, 130, 0.11, c, a, { add: false }); this.moon(move(q, 0.2, 0), 0.27, 180, 100, 0.05, C.cream, a, { add: false, z: 7 }); this.dash(move(q, 0.1, 0), move(q, 0.62, 0.04), 0.05, 0.002, c, 0.45 * a);
    }
    /** 粒が集まる（r0 から r1 へ）・散る。k＝進み（0〜1） */
    motes(p: P3, n: number, r0: number, r1: number, k: number, c: string, size = 0.03, seed = 0, a = 1): void
    {
        this.whole(p, () => { for (let i = 0; i < n; i++)
        {
            const d = clamp(k * 1.5 - rnd(seed + i) * 0.5), q = rnd(seed + i + 20) * Math.PI * 2 + d * 0.8, r = (r0 + (r1 - r0) * d) * (0.6 + 0.6 * rnd(seed + i + 7));
            if (d > 0 && d < 1) this.glow(move(p, Math.cos(q) * r, Math.sin(q) * r), size * (1.2 - 0.5 * d) * 2.2, c, a * Math.sin(d * Math.PI));
        } });
    }
    /** 斬った線。a→b に、すっと光って消える */
    cut(t0: number, a: P3, b: P3, w = 0.05, c: string = C.white, d = 0.30): void
    {
        const k = this.k(t0, t0 + d);
        if (k <= 0 || k >= 1) return;
        const p0 = lerp(a, b, clamp((k - 0.2) * 1.25) * 0.9), p1 = lerp(a, b, clamp(k * 5)), m = lerp(p0, p1, 0.5);
        this.dash(m, p0, w * (1 - k), 0, c, 0.98, false, 8); this.dash(m, p1, w * (1 - k), 0, c, 0.98, false, 8);
    }
    /** 床に広がる影の池。奥の半分は体のうしろ、手前の半分は体の手前に描くので、体が中から出てくるように見える */
    pool(x: number, r: number, a = 1, edge: string = C.sky, c: string = C.pool, deep: string = C.abyss): void
    {
        if (a <= 0.02 || r <= 0.01) return;
        const N = 26, at = (u: number): V => { const q = r * (1 + 0.030 * Math.sin(u * 5 + this.t * 5) + 0.022 * Math.sin(u * 3 - this.t * 7)); return [Math.cos(u) * q, Math.sin(u) * q * 0.20]; };
        for (const [z, s] of [[-0.6, 1], [0.7, -1]] as const)
        {
            const p = Array.from({ length: N + 1 }, (_, i) => at(i / N * Math.PI * s)), o: P3 = [x, 0.002, z], low = z < 0 ? 1 : 7;
            this.poly(o, p, c, 0.96 * a, false, low); this.poly(o, p, deep, 0.75 * a, false, low, 0, 0.62);
            this.whole(o, () => { for (let i = 0; i < N; i++) { const u = p[i] as V, v = p[i + 1] as V; this.dash([x + u[0], u[1], z], [x + v[0], v[1], z], 0.008, 0.008, edge, 0.7 * a, true, low + 1); } });
        }
    }
    /** よみがえる光：床の輪・光の柱・のぼる粒 */
    revive(t0: number, t1: number, c: string, x = 0): void { const a = this.on(t0, t1, 0.3); if (a <= 0) return; this.circle(x, 0.62, c, a * 0.8, this.t * 1.5); this.beam(x, 0.95, 2.4, c, a * 0.5); this.rise(x, 1.0, 16, 1.7, c, a, 3, 1.1); }
    /** 残像・分身を出す。sec＝その動き（move。書かなければ、いまの動き）の何秒の姿か、dx・dy＝ずらす（m）、eye＝光る目の色、reach＝影がとどく長さ（敵の所で斬る分身だけ。影の先が、敵の所へ来るように移す） */
    ghost(sec: number, c: string, a: number, { move: name, dx = 0, dy = 0, front = false, eye, reach }: { move?: string; dx?: number; dy?: number; front?: boolean; eye?: string; reach?: number } = {}): void
    {
        if (a <= 0.02 || sec < 0) return;
        const o = reach === undefined ? [dx, dy] as const : this.go([dx + reach, CHEST]);
        if (o) this.ghosts.push({ sec, move: name, dx: reach === undefined ? dx : o[0] - reach, dy, front, color: c, alpha: a, eye });
    }
    /** 部品の絵を、その場所に描く。ang＝回す角度（度。＋が反時計回り）、s＝大きさ、sx＝横につぶす割合（コインや札が回って見えるように。−で裏返し） */
    prop(n: string, p: P3, ang = 0, s = 1, { sx = 1, a = 1 }: { sx?: number; a?: number } = {}): void
    {
        const o = a > 0.02 ? this.go(p) : null;
        if (o) this.props.push({ n, p: [o[0], o[1]], a: ang, s, sx, alpha: Math.min(1, a), front: (p[2] ?? FRONT) >= 0 });
    }
    /** 布の帯：部品の絵（たて長の1枚。上が根元）を、線にそって曲げて描く。線の方が長いときは、絵を行って戻って、くり返す（つなぎ目が出ない）。w＝はばの半分（m） */
    cloth(n: string, path: readonly P3[], w: number | ((k: number) => number), a = 1): void
    {
        const p = a > 0.02 ? path.map(q => this.go(q)).filter(q => q !== null).map((q): V => [q[0], q[1]]) : [];
        if (p.length > 1) this.props.push({ n, p: p[0] as V, a: 0, s: 1, sx: 1, alpha: Math.min(1, a), front: (path[0]?.[2] ?? FRONT) >= 0, band: { p, w: p.map((_, i) => typeof w === "number" ? w : w(i / (p.length - 1))) } });
    }

    /** 呼び出した獣を描く。e＝敵の所へ移す割合（0＝書いた場所のまま、1＝的の所。かけて行くときは、0 から 1 へ増やす）。敵が何体いても、1頭だけ。返す値＝移したあとの場所 */
    pet(kind: Beast, x: number, y: number, q: Gait, e = 0, z = FRONT): readonly [number, number]
    {
        const a = this.aim, px = x + (a ? e * (a.x - a.from) : 0), py = y + (a ? e * (a.foot + (a.y - CHEST - a.foot) * clamp(y / 0.5)) : 0), low = a ? e * a.foot : 0, w = kind === "wolf" ? 0.62 : kind === "bear" ? 0.76 : 0.30;
        if (this.pass > 0) return [px, py];
        this.quad(-0.1, 0, px - w, low - w * 0.13, px + w, low + w * 0.13, 1, C.shade, 0.5 * clamp(1 - (py - low) * 0.6), false);
        this.pets.push({ kind, x: px, y: py, q, front: z >= 0 });
        return [px, py];
    }

    /** 体のまわりの気。下から上へゆらめく */
    aura(c: string, a: number, w = 0.62, h = 1.75, x = 0): void
    {
        if (a <= 0.02) return;
        for (let i = 0; i < 9; i++) { const k = (this.t * 1.7 + rnd(i)) % 1; this.glow([x + (rnd(i + 5) - 0.5) * w * (1 - k * 0.5) + Math.sin(this.t * 7 + i) * 0.03, 0.1 + k * h, -0.25], 0.28 * (1 - k * 0.55), c, a * 0.6 * Math.sin(k * Math.PI), false); }
        this.glow([x, h * 0.5, -0.3], h * 0.58, c, a * 0.42, false, 1.1);
    }
    /** 床のひび割れ */
    crack(t0: number, x: number, n = 1, c: string = C.crack): void
    {
        const k = this.k(t0, t0 + 0.1), a = 1 - this.k(t0 + 0.7, t0 + 1.2);
        if (k <= 0 || a <= 0) return;
        this.whole([x, 0], () => { for (let i = 0; i < 7; i++)
        {
            const d = (i / 7 * 2 - 1) + (rnd(i + 3) - 0.5) * 0.2;
            let p: P3 = [x, 0.012, 0.2];
            for (let j = 0; j < 3; j++) { const q = move(p, d * 0.17 * n * k + (rnd(i * 3 + j) - 0.5) * 0.07, -(0.018 + 0.03 * rnd(i + j * 5)) * k * (j % 2 ? 0.3 : 1)); this.dash(p, q, 0.012 * n * (1 - j * 0.28), 0.01 * n * (1 - (j + 1) * 0.3), c, a * 0.9, false, 2); p = q; }
        } });
    }
    /**
     * 光をもらう人たち。ゲームの画面では、左の行にいる仲間。もらう仲間がいなければ、me（自分の背の高さ）を書いた技は、自分がもらう。
     * 動きだけを見るときは、at（[場所, 背の高さ]）に影を立てる（ゲームの画面では、左の行に重なって、名前と体力が読めなくなった）
     */
    crew(at: readonly (readonly [number, number])[], me = 0): readonly Mate[]
    {
        if (!this.rows) return at.map(([x, h]) => ({ x, h, shade: true }));
        return this.rows.length ? this.rows.map(row => ({ x: row[0] + row[2], h: row[1], row })) : me ? [{ x: 0, h: me }] : [];
    }
    /** その人の、光が当たる場所。k＝背の高さの何割か。行にいる仲間なら、行の右のはし */
    spot(m: Mate, k: number, z = FRONT): P3 { return [m.x, m.row ? m.h : m.h * k, z]; }
    /** 仲間の行が光る（行にいない人には、何もしない）。行の絵は、この光より手前にあるので、ふちの外だけが見える */
    row(m: Mate, c: string, a: number): void
    {
        if (!m.row || a <= 0.02) return;
        const [x, y, w, h] = m.row, r = 0.08, l = this.list(-1, 2);
        const box = (o: number): V[] => ([[w - r, h - r, 0], [r - w, h - r, 90], [r - w, r - h, 180], [w - r, r - h, 270], [w - r, h - r, 360]] as const).flatMap(([cx, cy, from]) => Array.from({ length: from === 360 ? 1 : 7 }, (_, i): V => { const u = (from + i * 15) * D; return [x + cx + Math.cos(u) * (r + o), y + cy + Math.sin(u) * (r + o)]; }));
        // ふちから外へ、なめらかに消える光
        for (const [o0, a0, o1, a1] of [[0, 0.75, 0.08, 0.34], [0.08, 0.34, 0.22, 0]] as const)
        {
            const p = box(o0), q = box(o1);
            for (let i = 0; i < p.length - 1; i++) for (const [s, j, k] of [[p, i, a0], [p, i + 1, a0], [q, i, a1], [q, i, a1], [p, i + 1, a0], [q, i + 1, a1]] as const) { const v = s[j] as V; this.put(l, v[0], v[1], 0, 0, 0, c, a * k, true); }
        }
        this.band(box(0.028), box(-0.02), -1, 3, c, a, false);
    }
    /** 光がともる。行にいる仲間は、行が光る。ほかの人は、体のうしろが光って、粒がのぼる */
    bless(m: Mate, c: string, a: number): void
    {
        if (m.row) { this.row(m, c, a); return; }
        this.glow([m.x, 0.9, -0.1], 0.75, c, a * 0.72, false, 1.2); this.rise(m.x, 0.5, 8, 1.6, c, a, m.x * 10, 1.2);
    }
    /** 光をもらう仲間の影（影を立てて見せるときだけ） */
    friend(m: Mate, a = 0.5, c: string = C.dust): void { if (m.shade) this.figure(m.x, m.h, a, c); }
    /** 人の形をした光・影。x＝場所、h＝背の高さ */
    figure(x: number, h: number, a = 0.5, c: string = C.dust): void
    {
        const arc = (y: number, r: number, from: number, to: number): V[] => Array.from({ length: 25 }, (_, i): V => { const u = (from + (to - from) * i / 24) * D; return [Math.cos(u) * r, y + Math.sin(u) * r]; });
        this.poly([x, h * 0.36, -0.3], [...arc(h * 0.26, h * 0.12, 0, 180), ...arc(0.1 - h * 0.36, h * 0.085, 180, 360)], c, a, false, 1); this.poly([x, h * 0.86, -0.3], arc(0, h * 0.085, 0, 360), c, a, false, 1);
    }
    /** 風のうず。r＝大きさ */
    swirl(p: P3, r: number, c: string, a: number, sp = 9, n = 5): void
    {
        if (a <= 0.02) return;
        this.glow(p, r * 1.25, c, a * 0.35);
        for (let i = 0; i < n; i++) { const s = (this.t * sp * (i % 2 ? 1 : 0.8) + i * 1.7) / D; this.ring(p, r * (0.35 + 0.65 * (i + 1) / n), 0.03 * (1 - i / n * 0.5), c, a * 0.9, { from: -s, to: -s + 150 + 40 * rnd(i), add: false, ry: 0.82 + 0.18 * rnd(i + 3), tilt: i * 36 }); }
    }
    /** 大きな光の盾。pts＝形（上が＋y）、s＝大きさ、rx＝横につぶす */
    wall(p: P3, pts: readonly (readonly [number, number])[], s: number, c: string, a: number, rx = 0.45): void
    {
        if (a <= 0.02) return;
        const q = pts.map(([x, y]): V => [x * rx, y]);
        this.glow(p, s * 1.25, c, a * 0.3, false, 1.1); this.poly(p, q, c, a * 0.42, false, 3, 0, s); this.poly(p, q.map(([x, y]): V => [x * 0.78, y * 0.84]), C.white, a * 0.22, false, 3, 0, s);
        this.whole(p, () => { for (const [k, w] of [[1, 0.03], [0.86, 0.012]] as const) q.forEach((u, i) => { const v = q[(i + 1) % q.length] as V; this.dash(move(p, u[0] * s * k, u[1] * s * k), move(p, v[0] * s * k, v[1] * s * k), w, w, C.white, a * 0.95, false); }); });
    }
    /** 飛んでいく弧（衝撃・斬撃）。from→to、t0→t1 */
    wave(t0: number, t1: number, from: P3, to: P3, R: number, c: string, w = 0.14, n = 1): void
    {
        for (let i = 0; i < n; i++)
        {
            const k = this.k(t0 + i * 0.05, t1 + i * 0.05);
            if (k <= 0 || k >= 1) continue;
            const p = lerp(from, to, k), a = clamp((1 - k) * 5) * (1 - i * 0.28);
            this.whole(p, () => { this.moon(move(p, -R * 0.7, 0), R * (0.7 + 0.3 * k), 0, 130, w, c, a, { add: false }); this.moon(move(p, -R * 0.72, 0), R * (0.66 + 0.3 * k), 0, 105, w * 0.45, C.white, a * 0.9, { add: false, z: 7 }); this.glow(p, R * 0.8, c, a * 0.5); });
        }
    }
    /** 飛んでいく物の通り道。h＝山の高さ */
    arc(a: P3, b: P3, h: number, k: number): P3 { const m: P3 = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h, ((a[2] ?? FRONT) + (b[2] ?? FRONT)) / 2, ((a[3] ?? 0) + (b[3] ?? 0)) / 2]; return lerp(lerp(a, m, k), lerp(m, b, k), k); }
    /** 口からひびく、ほえ声の輪（前へ広がる弧） */
    roar(t0: number, p: P3, c: string, n = 3, R = 1.1, ang = 20): void
    {
        for (let i = 0; i < n; i++)
        {
            const k = this.k(t0 + i * 0.11, t0 + i * 0.11 + 0.42), r = 0.28 + (R - 0.12) * (1 - (1 - k) ** 1.8);      // 0.28＝出はじめの大きさ（変更前 0.16。はじめの2こまが、顔に重なった）
            if (k > 0 && k < 1) { this.moon(p, r, ang, 100, 0.09 * (1 - k * 0.5), c, (1 - k) * 0.95, { add: false }); this.moon(p, r * 0.985, ang, 86, 0.03 * (1 - k * 0.5), C.white, (1 - k) * 0.9, { add: false, z: 7 }); }
        }
    }
    /** 通り道 at(u) を走る光の玉と、その尾。u＝いまの場所、size＝尾の長さ（u の幅） */
    comet(at: (u: number) => P3, u: number, size: number, r: number, c: string, a = 1, n = 18, core: string = C.white): void
    {
        if (a <= 0.02) return;
        const q = (i: number): P3 => at(Math.max(0, u - size * i / n));
        let p = q(0);
        this.glow(p, r * 2.8, c, a * 0.85);
        for (let i = 0; i < n; i++)
        {
            const b = q(i + 1), k = 1 - i / n, k2 = 1 - (i + 1) / n;
            if (Math.hypot(p[0] - b[0], p[1] - b[1]) > 1e-4) { this.dash(p, b, r * k ** 0.8, r * k2 ** 0.8, c, a * (0.3 + 0.7 * k), false); this.dash(p, b, r * 0.46 * k, r * 0.46 * k2, core, a * k, false, 7); }
            p = b;
        }
    }
    /** しずくの形（火の玉）。g＝先ののび、lean＝かたむき */
    private tear(s: number, g: number, lean: number): V[] { return Array.from({ length: 15 }, (_, i): V => { const u = i / 14 * TAU, y = -Math.cos(u), x = Math.sin(u) * (y > 0 ? (1 - y) ** 0.9 * 0.95 + 0.06 : 1); return [(x + (y > 0 ? lean * y * 2 : 0)) * s, (y > 0 ? y * g : y) * s]; }); }
    /** 火の玉（たましい・灯火） */
    flame(p: P3, r: number, c: string = C.azure, a = 1, seed = 0): void
    {
        const g = 1.9 * (1 + 0.1 * Math.sin(this.t * 19 + seed * 5) + 0.06 * Math.sin(this.t * 31 + seed)), lean = 0.1 * Math.sin(this.t * 9 + seed * 3);
        this.whole(p, () => { this.glow(p, r * 3, c, 0.55 * a); this.poly(p, this.tear(1, g, lean), c, 0.95 * a, false, 7, 0, r); this.poly(move(p, 0, -r * 0.15), this.tear(0.55, g, lean), C.mist, a, false, 8, 0, r); });
    }
    /** 邪悪な火。黒い火の中に、むらさきの火 */
    hell(p: P3, r: number, a = 1, seed = 0): void
    {
        if (a <= 0.02 || r <= 0) return;
        const f = 1 + 0.16 * Math.sin(this.t * 17 + seed * 5) + 0.08 * Math.sin(this.t * 29 + seed), lean = 0.22 * Math.sin(this.t * 8 + seed * 3);
        this.glow(p, r * 2.4, C.iris, 0.5 * a);
        ([[0, 1, 2.6, C.abyss], [0.1, 0.7, 2.3, C.iris], [0.26, 0.36, 1.9, C.lilac]] as const).forEach(([y, s, g, c], i) => this.poly(move(p, 0, -r * y), this.tear(s, g * f, lean), c, 0.95 * a, false, 6 + i, 0, r));
    }
    /** いなずま。1/30秒ごとに形が変わる */
    bolt(a: P3, b: P3, seed = 0, c: string = C.amethyst, w = 0.016, al = 1, n = 7): void
    {
        if (al <= 0.02) return;
        const q = Math.floor(this.t * 30) * 7.3 + seed, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        let p: P3 = a;
        for (let i = 1; i <= n; i++) { const k = i / n, z = i < n ? (rnd(q + i * 1.7) - 0.5) * l * 0.3 : 0, e = move(lerp(a, b, k), -dy / l * z, dx / l * z), W = w * (1 - 0.55 * k); this.dash(p, e, W * 2.4, W * 2.2, c, 0.55 * al, true, 6); this.dash(p, e, W, W * 0.9, C.white, al, false, 8); p = e; }
    }
    /** 立てた魔法陣（体の前など） */
    seal(p: P3, r: number, c: string, a: number, spin = 0, rx = 0.42): void
    {
        if (a <= 0.02) return;
        const at = (u: number, l: number): P3 => move(p, Math.cos(u) * r * l * rx, Math.sin(u) * r * l);
        this.glow(p, r * 1.5, c, a * 0.35);
        for (const [q, w] of [[1, 0.03], [0.8, 0.014], [0.42, 0.014]] as const) this.ring(p, r * q, w, c, a, { rx });
        this.whole(p, () =>
        {
            for (let i = 0; i < 12; i++) { const u = i / 12 * TAU + spin; this.dash(at(u, 0.82), at(u, 0.96), 0.012, 0.012, c, a); }
            for (let i = 0; i < 3; i++) { const u = i / 3 * TAU - spin * 0.6; this.dash(at(u, 0.78), at(u + TAU / 3, 0.78), 0.01, 0.01, c, a * 0.9); }
        });
    }
    /** 時計。hour・minute＝針の角度（12時から時計回り） */
    clock(p: P3, r: number, c: string, a: number, hour: number, minute: number, rx = 1): void
    {
        if (a <= 0.02) return;
        const o = { rx, add: false }, at = (u: number, l: number): P3 => move(p, Math.cos(u) * r * l * rx, Math.sin(u) * r * l);
        this.glow(p, r * 1.35, c, a * 0.35, false); this.ring(p, r, 0.035, c, a, o); this.ring(p, r * 0.99, 0.01, C.white, a, o); this.ring(p, r * 0.84, 0.012, c, a * 0.9, o);
        this.whole(p, () =>
        {
            for (let i = 0; i < 12; i++) this.dash(at(i / 12 * TAU, i % 3 ? 0.74 : 0.62), at(i / 12 * TAU, 0.82), 0.014, 0.014, i % 3 ? c : C.white, a, false);
            for (const [q, l, w] of [[hour, 0.45, 0.026], [minute, 0.68, 0.018]] as const) this.dash(p, at((90 - q) * D, l), w, w * 0.5, C.white, a, false, 7);
        });
    }
    /** 音符。暗い部屋でも形が分かるように、明るめの色でぬって、墨のふちを付ける（変更前は、もとの色だけ。ぼんやりした光に見えた） */
    note(p: P3, s: number, c: string, a: number, tilt = 0): void
    {
        if (a <= 0.02) return;
        const t = move(p, s * 0.3, s * 0.05), u = move(t, s * 0.05, s * 1.05), v = move(t, s * 0.42, s * 0.7), lite = blend(c, C.white, 0.3), edge = 0.009;
        this.glow(p, s * 1.6, c, a * 0.5);
        for (const [e, color, z] of [[edge, C.ink, 7], [0, lite, 8]] as const)
        {
            this.poly(p, Array.from({ length: 12 }, (_, i): V => [Math.cos(i / 12 * TAU) * (0.34 + e / s), Math.sin(i / 12 * TAU) * (0.24 + e / s)]), color, a, false, z, 12 * Math.sin(tilt) + 20, s);
            this.whole(p, () => { this.dash(t, u, s * 0.05 + e, s * 0.05 + e, color, a, false, z); this.dash(u, v, s * 0.12 + e, s * 0.04 + e, color, a, false, z); });
        }
    }
    /** コイン（spin＝回った角度。回って見える） */
    coin(p: P3, r: number, spin: number, a = 1): void
    {
        const sx = Math.max(0.14, Math.abs(Math.cos(spin))), n = r > 0.2 ? 40 : 18, disc = (k: number, c: string, z: number): void => this.poly(p, Array.from({ length: n }, (_, i): V => [Math.cos(i / n * TAU) * (sx * k + (k > 1 ? 0 : -0.02)), Math.sin(i / n * TAU) * k]), c, a, false, z, 0, r);
        // ふちの線は、大きな金貨でも太くしすぎない
        disc(1 + Math.min(0.18, 0.009 / r + 0.02), C.ink, 7); disc(1, C.brass, 7); disc(0.74, C.sun, 8);      // 金貨。ふちを濃く、面を明るく（変更前は gold と cream。小さく描くと、白い玉に見えた）
        this.whole(p, () => this.ring(move(p, 0, 0), r * 0.5, r * 0.16, C.cream, a * 0.95, { rx: sx, from: 100, to: 200, add: false, z: 8 }));
    }
    /** 札1枚。ang＝向き（度）、flip＝裏返り（ラジアン）、c＝面の色、mark＝印の色（なければ、裏の模様） */
    card(p: P3, s: number, ang: number, flip = 0, c: string = C.cream, mark: string = C.blood): void
    {
        const k = Math.cos(flip), f = Math.max(0.12, Math.abs(k)), box = (w: number, h: number): V[] => [[-w, -h * f], [w, -h * f], [w, h * f], [-w, h * f]];
        this.poly(p, box(0.74, 0.54), C.ink, 1, false, 7, ang, s); this.poly(p, box(0.68, 0.48), k < 0 ? mark : c, 1, false, 7, ang, s);
        this.poly(p, k < 0 ? box(0.52, 0.32) : [[-0.2, 0], [0, -0.2 * f], [0.2, 0], [0, 0.2 * f]], k < 0 ? c : mark, 0.9, false, 8, ang, s);
    }
    /** 紙ふぶき。広がって、ひらひら落ちる */
    confetti(t0: number, d: number, p: P3, R: number, n = 26, fall = 0.6, seed = 0): void
    {
        const k = this.k(t0, t0 + d), q = 0.024;
        if (k <= 0 || k >= 1) return;
        this.whole(p, () => { for (let i = 0; i < n; i++)
        {
            const a = rnd(seed + i) * TAU, r = R * (0.3 + 0.8 * rnd(seed + i + 7)) * (1 - (1 - k) ** 2.4), sx = Math.cos(this.t * 11 + i * 2), o = move(p, Math.cos(a) * r + Math.sin(this.t * 6 + i) * 0.03, Math.sin(a) * r * 0.8 - fall * k * k * (0.6 + 0.7 * rnd(i + 3)));
            if (o[1] > 0.02) this.poly(o, [[-q * sx, -q * 0.7], [q * sx, -q * 0.7], [q * sx, q * 0.7], [-q * sx, q * 0.7]], C.paper[i % C.paper.length] as string, clamp((1 - k) * 3), false, 7, i * 37 + this.t * 200);
        } });
    }
    /** 四つ葉（幸運の印） */
    clover(p: P3, s: number, a: number, rot = 0): void
    {
        if (a <= 0.02) return;
        const q = Array.from({ length: 48 }, (_, i): V => { const u = i / 48 * TAU, r = 0.3 + 0.72 * Math.abs(Math.sin(u * 2)) ** 0.55; return [Math.cos(u) * r, Math.sin(u) * r]; });
        this.glow(p, s * 1.6, C.gold, a * 0.7, false); this.whole(p, () => this.dash(p, move(p, s * 0.35, -s * 1.35), s * 0.09, s * 0.05, C.leaf, a, false, 6)); this.poly(p, q, C.leaf, a, false, 7, rot, s); this.poly(p, q, C.sprout, a * 0.7, false, 8, rot, s * 0.52);
    }
    /** 床からつき出る、力の結晶。h＝高さ、w＝根もとの太さ、tilt＝かたむき（＋で左）、hold＝残る秒 */
    thorn(t0: number, x: number, h: number, w: number, tilt = 0, hold = 0.3): void
    {
        const k = this.k(t0, t0 + 0.08), b = this.k(t0 + 0.08 + hold, t0 + 0.3 + hold), H = h * (1 - (1 - k) ** 2.4), W = w * (1 - b * 0.45), at: P3 = [x, 0, 0.4];
        if (k <= 0 || b >= 1) return;
        this.glow([x, H * 0.35, 0.35], h * 0.42 + 0.05, C.blood, (1 - b) * 0.55);
        this.poly(at, [[-W * 1.22, -0.01], [-W * 0.9, H * 0.6], [0, H * 1.03], [W * 0.82, H * 0.52], [W * 1.22, -0.01]], C.wine, 1 - b, false, 6, tilt); this.poly(at, [[-W, 0], [-W * 0.72, H * 0.58], [0, H * 0.98], [W * 0.62, H * 0.5], [W, 0]], C.blood, 1 - b, false, 7, tilt);
        this.poly(at, [[-W * 0.92, 0], [-W * 0.66, H * 0.56], [0, H * 0.96], [-W * 0.12, H * 0.46], [-W * 0.2, 0]], C.coral, 1 - b, false, 8, tilt); this.poly(at, [[-W * 0.7, 0], [-W * 0.56, H * 0.52], [-W * 0.06, H * 0.88], [-W * 0.4, H * 0.42], [-W * 0.48, 0]], C.blush, (1 - b) * 0.9, false, 9, tilt);
    }
    /** 玉（黒い魔法の玉など）。c＝地の色、light＝光る所の色 */
    ball(p: P3, r: number, c: string, light: string, a = 1): void
    {
        const round = Array.from({ length: 24 }, (_, i): V => [Math.cos(i / 24 * TAU), Math.sin(i / 24 * TAU)]);
        this.poly(p, round, C.ink, a, false, 7, 0, r * 1.1); this.poly(p, round, c, a, false, 7, 0, r); this.whole(p, () => this.glow(move(p, -r * 0.28, r * 0.32), r * 0.6, light, a * 0.9, true, 1, 8));
    }
    /** 紙ふぶきの玉：赤い玉に、黄と白の帯が回る。spin＝回った角度（ラジアン）。帯は、玉の丸みにそって、はしへ行くほど細く見せる */
    party(p: P3, r: number, spin: number, a = 1): void
    {
        const round = Array.from({ length: 28 }, (_, i): V => [Math.cos(i / 28 * TAU), Math.sin(i / 28 * TAU)]), quarter = Math.PI / 2;
        this.whole(p, () =>
        {
            this.poly(p, round, C.ink, a, false, 7, 0, r * 1.1); this.poly(p, round, C.paper[0] as string, a, false, 7, 0, r);
            for (let i = 0; i < 4; i++)
            {
                const from = ((spin + i * quarter) % TAU + TAU) % TAU - Math.PI, lo = Math.sin(Math.max(-quarter, from)), hi = Math.sin(Math.min(quarter, from + 0.75));
                if (from > quarter || from + 0.75 < -quarter) continue;
                const path = Array.from({ length: 13 }, (_, j): P3 => { const u = (j / 6 - 1) * quarter; return move(p, Math.cos(u) * r * (lo + hi) / 2, Math.sin(u) * r); });
                this.ribbon(path, k => Math.sin(k * Math.PI) * r * (hi - lo) / 2, C.paper[i % 2 ? 4 : 1] as string, a, false, 7);
            }
            this.moon(p, r * 1.02, -35, 200, r * 0.34, C.ink, a * 0.28, { add: false, z: 7 }); this.glow(move(p, -r * 0.34, r * 0.4), r * 0.42, C.core, a * 0.75, true, 1, 8);
        });
    }
}
