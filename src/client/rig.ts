// 骨組みでキャラを動かす。部品の絵を細かい網に分け、関節に沿ってなめらかに曲げる（WebGL）。
// 体の動きは「決まった姿勢のつなぎ」（motions）、足は地面に置いた位置からひざの曲げを逆算、布と髪は物理で遅れてついてくる

export interface PartImage { n: string; x: number; y: number; w: number; h: number; uv: number[] }

/** 部品の曲がり方。a＝根元、b＝先（絵の座標）。joints＝曲がる所（根元からの距離）、soft＝曲がりのなめらかさ */
export interface Chain { a: [number, number]; b: [number, number]; joints: number[]; soft: number }

/** 1つの姿勢。角度は度。＋は時計回り（体は右へ傾く） */
export interface Pose
{
    hx: number; hy: number; pel: number;               // 腰の位置（右・下が＋）と傾き
    lean: number; twist: number; puff: number;         // 上体の傾き、肩の回し（＋で左の肩が前へ出る）、胸のふくらみ
    head: number;
    af: number; afe: number; afw: number;              // 左に見える腕：肩（0＝真下）・ひじ・手首
    ab: number; abe: number; abw: number;              // 右に見える腕
    kf: number; kb: number;                            // 左・右に見える手の小刀の向き（腕の向きから測る。0＝腕の先へまっすぐ）
    fist: number;                                      // 0.5 より大きいと、左に見える手を、横から見た強いこぶしに替える
    ffx: number; ffy: number; ffa: number;             // 左に見える足：地面での位置と、足首の角度
    bfx: number; bfy: number; bfa: number;             // 右に見える足
}
export const REST: Pose = { hx: 0, hy: 0, pel: 0, lean: 0, twist: 0, puff: 0, head: 0, af: 0, afe: 0, afw: 0, ab: 0, abe: 0, abw: 0, kf: 0, kb: 0, fist: 0, ffx: 0, ffy: 0, ffa: 0, bfx: 0, bfy: 0, bfa: 0 };

export type Ease = "in" | "out" | "both" | "line" | "snap";
export interface Key { t: number; ease: Ease; p: Partial<Pose> }
export interface Motion { len: number; keys: Key[]; hit?: number; ghost?: [number, number]; slash?: { hand: "front" | "back"; t: [number, number] }[] }   // hit＝当たる瞬間、ghost＝残像を出す間、slash＝刃の軌跡を出す間

export interface RigSpec
{
    order: string[];                                   // 奥から手前へ
    chains: Record<string, Chain>;
    hip: [number, number]; knee: { ff: number; bf: number };      // 腰の中心、ひざまでの距離
    cloths: { n: string; from: "body" | "hip"; points: number; stiff: number; drag: number; wind: number; flutter: number }[];
    base: Pose;                                        // 構えの姿勢。どの動きも、ここから始まりここへ戻る
    motions: Record<string, Motion>;
}

type V = [number, number];
const RAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (v: number): number => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
const rot = (x: number, y: number, r: number): V => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
const EASES: Record<Ease, (x: number) => number> = {
    in: x => x * x * x, out: x => 1 - (1 - x) ** 3, both: smooth, line: x => x,
    snap: x => 1 - (1 - x) ** 5 * Math.cos(x * 5),     // 一気に出て、少し行きすぎて止まる
};

const HAND = 13;                  // 手首から、小刀を握る所までの長さ
const ARC_SEC = 0.13;             // 刃の軌跡が消えるまでの秒数
const COLS = 7, ROWS = 24, SAMPLES = 48;

/** 曲げた部品の、根元からの距離ごとの位置と向き */
interface Curve { c: Chain; len: number; u: V; pos: V[]; ang: number[]; wide: number }

function bend(c: Chain, at: V, base: number, deltas: number[], stretch = 1, wide = 1): Curve
{
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], len = Math.hypot(dx, dy), u: V = [dx / len, dy / len];
    const pos: V[] = [at], ang: number[] = [], step = len / SAMPLES;
    for (let i = 0; i <= SAMPLES; i++)
    {
        const s = i * step;
        let a = base;
        c.joints.forEach((j, k) => { a += (deltas[k] ?? 0) * smooth((s - j) / c.soft + 0.5); });
        ang.push(a);
        if (i < SAMPLES) { const d = rot(u[0], u[1], a), p = pos[i] as V; pos.push([p[0] + d[0] * step * stretch, p[1] + d[1] * step * stretch]); }
    }
    return { c, len, u, pos, ang, wide };
}

/** もとの絵の点が、曲げたあとどこへ行くか */
function warp(k: Curve, x: number, y: number): V
{
    const rx = x - k.c.a[0], ry = y - k.c.a[1];
    const s = rx * k.u[0] + ry * k.u[1], n = (-rx * k.u[1] + ry * k.u[0]) * k.wide;
    const q = clamp(s / k.len, 0, 1) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(q)), f = q - i;
    const p0 = k.pos[i] as V, p1 = k.pos[i + 1] as V, a = (k.ang[i] as number) * (1 - f) + (k.ang[i + 1] as number) * f;
    const over = s < 0 ? s : s > k.len ? s - k.len : 0;
    const d = rot(over * k.u[0] - n * k.u[1], over * k.u[1] + n * k.u[0], a);
    return [p0[0] + (p1[0] - p0[0]) * f + d[0], p0[1] + (p1[1] - p0[1]) * f + d[1]];
}

/** 布：つながった点を、元の形へ戻る力・空気の抵抗・風で動かす */
class Cloth
{
    private pts: { p: V; v: V }[] = [];
    private was: V | null = null;
    constructor(private c: Chain, private n: number, private stiff: number, private drag: number, private wind: number, private back: number) { }
    step(dt: number, at: V, base: number, t: number): void
    {
        const c = this.c, seg = (i: number): V => rot((c.b[0] - c.a[0]) * i / this.n, (c.b[1] - c.a[1]) * i / this.n, base);
        if (!this.pts.length) for (let i = 0; i <= this.n; i++) { const o = seg(i); this.pts.push({ p: [at[0] + o[0], at[1] + o[1]], v: [0, 0] }); }
        const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) / this.n;
        const own: V = this.was ? [(at[0] - this.was[0]) / dt, (at[1] - this.was[1]) / dt] : [0, 0];      // 根元の速さ。布は体にある程度ついていく
        this.was = [at[0], at[1]];
        (this.pts[0] as { p: V }).p = [at[0], at[1]];
        for (let i = 1; i <= this.n; i++)
        {
            const q = this.pts[i] as { p: V; v: V }, prev = this.pts[i - 1] as { p: V }, o = seg(1), k = this.stiff * (1 - 0.55 * i / this.n);
            const gust = this.wind * (0.6 + 0.4 * Math.sin(t * 0.9)) * Math.sin(t * 3.1 - i * 0.95);
            for (const a of [0, 1] as const)
            {
                const want = prev.p[a] + o[a];
                q.v[a] += ((want - q.p[a]) * k - (q.v[a] - own[a] * (a === 0 && own[0] < 0 ? 1 : 0.35)) * this.drag + gust * (a ? 1 : 0.45)) * dt;
                q.p[a] += q.v[a] * dt;
            }
            const dx = q.p[0] - prev.p[0], dy = q.p[1] - prev.p[1], d = Math.hypot(dx, dy) || 1;   // 布は伸びない
            q.p = [prev.p[0] + dx / d * L, prev.p[1] + dy / d * L];
            const edge = at[0] - i * L * this.back;                                         // 背中の布は、体の前へ回り込まない
            if (this.back > 0 && q.p[0] > edge) { q.p[0] += (edge - q.p[0]) * Math.min(1, dt * 24); q.v[0] = Math.min(0, q.v[0]); }
        }
    }
    curve(): Curve
    {
        const c = this.c, rest = Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]), angs: number[] = [];
        for (let i = 0; i < this.n; i++)
        {
            const a = this.pts[i]?.p as V, b = this.pts[i + 1]?.p as V;
            let d = Math.atan2(b[1] - a[1], b[0] - a[0]) - rest;
            const before = i ? angs[i - 1] as number : 0;
            while (d - before > Math.PI) d -= Math.PI * 2;
            while (d - before < -Math.PI) d += Math.PI * 2;
            angs.push(d);
        }
        const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
        const ch: Chain = { ...c, joints: angs.slice(1).map((_, i) => (i + 1) * len / this.n), soft: len / this.n * 1.6 };
        return bend(ch, this.pts[0]?.p as V, angs[0] as number, angs.slice(1).map((a, i) => a - (angs[i] as number)));
    }
}

/** 足：地面での位置から、ももとすねの角度を逆算する（ひざは右＝前へ曲がる） */
function leg(c: Chain, knee: number, hip: V, foot: V, footAngle: number): Curve
{
    const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]), l1 = knee, l2 = len - knee;
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1], real = Math.hypot(dx, dy), stretch = Math.max(1, Math.min(1.06, real / len));
    const d = clamp(real / stretch, Math.abs(l1 - l2) + 1, len - 0.01);
    const rest = Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]), dir = Math.atan2(dy, dx);
    const h = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    const thigh = dir - h - rest;
    return bend(c, hip, thigh, [k, footAngle * RAD - (thigh + k)], stretch);
}

const VERT = "attribute vec2 p;attribute vec2 q;uniform vec4 view;varying vec2 v;void main(){v=q;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}";
const FRAG = "precision mediump float;varying vec2 v;uniform sampler2D tex;uniform float alpha;void main(){gl_FragColor=texture2D(tex,v)*alpha;}";

/** 4つの点を通る、なめらかな曲線（p1 と p2 の間） */
const curve = (p0: V, p1: V, p2: V, p3: V, f: number): V =>
{
    const one = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
    return [one(p0[0], p1[0], p2[0], p3[0]), one(p0[1], p1[1], p2[1], p3[1])];
};

const ARC_VERT = "attribute vec2 p;attribute vec2 e;uniform vec4 view;varying vec2 v;void main(){v=e;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}";
const ARC_FRAG = "precision mediump float;varying vec2 v;void main(){float a=v.y*smoothstep(0.,.75,v.x);vec3 c=mix(vec3(1.,.66,.27),vec3(1.,.97,.88),smoothstep(.35,.95,v.x));gl_FragColor=vec4(c*a,a)*.95;}";

export class Rig
{
    private gl: WebGLRenderingContext;
    private prog: WebGLProgram;
    private tex: WebGLTexture[];
    private grid: { x: number; y: number }[][] = [];
    private verts: Float32Array;
    private index: number;
    private cloths: Record<string, Cloth>;
    private hair = { a: 0, v: 0 };
    private lastHead: V | null = null;
    private time = 0;
    private motion: Motion | null = null;
    private mt = 0;
    private now: Partial<Pose> = {};                 // いまの、待機からのずれ
    private start: Partial<Pose> = {};               // 動きの途中で次の動きに入ったときの、始まりのずれ
    private trail: Float32Array[] = [];
    private arc: { a: V; b: V; t: number; id: number }[] = [];
    private arcProg: WebGLProgram | null = null;
    private buf: Record<"q" | "p" | "arc", WebGLBuffer | null> = { q: null, p: null, arc: null };
    onHit: (() => void) | null = null;

    constructor(readonly canvas: HTMLCanvasElement, private spec: RigSpec, private parts: PartImage[], images: [TexImageSource, TexImageSource], private view: [number, number, number, number])
    {
        const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true });
        if (!g) throw new Error("WebGL が使えない");
        this.gl = g; this.prog = this.link(VERT, FRAG);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        this.tex = images.map(im =>
        {
            const t = g.createTexture() as WebGLTexture;
            g.bindTexture(g.TEXTURE_2D, t);
            g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im);
            for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, k, v);
            return t;
        });
        this.parts = spec.order.map(n => parts.find(p => p.n === n) as PartImage);
        const uv: number[] = [], idx: number[] = [];
        this.parts.forEach((p, k) =>
        {
            const pts: { x: number; y: number }[] = [], base = k * (COLS + 1) * (ROWS + 1);
            for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++)
            {
                pts.push({ x: p.x + p.w * c / COLS, y: p.y + p.h * r / ROWS });
                uv.push((p.uv[0] as number) + (p.uv[2] as number) * c / COLS, (p.uv[1] as number) + (p.uv[3] as number) * r / ROWS);
                if (r < ROWS && c < COLS) { const i = base + r * (COLS + 1) + c; idx.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1); }
            }
            this.grid.push(pts);
        });
        this.index = idx.length;
        this.verts = new Float32Array(uv.length);
        this.buf = { q: g.createBuffer(), p: g.createBuffer(), arc: g.createBuffer() };
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.q); g.bufferData(g.ARRAY_BUFFER, new Float32Array(uv), g.STATIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.p); g.bufferData(g.ARRAY_BUFFER, this.verts, g.DYNAMIC_DRAW);
        this.arcProg = this.link(ARC_VERT, ARC_FRAG);
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
        const ch = spec.chains;
        this.cloths = Object.fromEntries(spec.cloths.map(c => [c.n, new Cloth(ch[c.n] as Chain, c.points, c.stiff, c.drag, c.wind, c.from === "body" ? 0.22 : 0)]));
        for (let i = 0; i < 240; i++) this.step(1 / 60);          // 布が落ち着いた所から始める
    }

    private link(vert: string, frag: string): WebGLProgram
    {
        const g = this.gl, pr = g.createProgram() as WebGLProgram;
        for (const [type, src] of [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]] as const)
        {
            const s = g.createShader(type) as WebGLShader;
            g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s);
        }
        g.linkProgram(pr);
        if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error("描画の準備に失敗した");
        return pr;
    }

    private attr(prog: WebGLProgram, name: string, buf: WebGLBuffer | null, size: number, stride = 0, from = 0): void
    {
        const g = this.gl, l = g.getAttribLocation(prog, name);
        g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, stride, from);
    }

    /** 刃が通った所に、三日月形の光を描く。新しいほど、刃先に近いほど明るい */
    private drawArcs(): void
    {
        const g = this.gl, pr = this.arcProg;
        if (!pr || this.arc.length < 2) return;
        g.useProgram(pr);
        g.uniform4fv(g.getUniformLocation(pr, "view"), this.view);
        for (const id of new Set(this.arc.map(q => q.id)))
        {
            const raw = this.arc.filter(q => q.id === id), v: number[] = [], pts: { a: V; b: V; t: number }[] = [];
            raw.forEach((q, i) =>                                       // 点と点の間を、なめらかな曲線で埋める
            {
                const n = raw[i + 1], p0 = raw[i - 1] ?? q;
                if (!n) { pts.push(q); return; }
                const n2 = raw[i + 2] ?? n;
                for (let k = 0; k < 6; k++) { const f = k / 6; pts.push({ a: curve(p0.a, q.a, n.a, n2.a, f), b: curve(p0.b, q.b, n.b, n2.b, f), t: q.t + (n.t - q.t) * f }); }
            });
            pts.forEach((q, i) =>
            {
                const tail = i / Math.max(1, pts.length - 1), life = tail * Math.max(0, 1 - (this.time - q.t) / ARC_SEC), w = 0.15 + 0.85 * tail;      // 古い所ほど、細く薄く
                v.push(q.b[0] + (q.a[0] - q.b[0]) * w, q.b[1] + (q.a[1] - q.b[1]) * w, 0, life, q.b[0], q.b[1], 1, life);
            });
            g.bindBuffer(g.ARRAY_BUFFER, this.buf.arc); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW);
            this.attr(pr, "p", this.buf.arc, 2, 16, 0); this.attr(pr, "e", this.buf.arc, 2, 16, 8);
            g.drawArrays(g.TRIANGLE_STRIP, 0, v.length / 4);
        }
    }

    play(name: string): void { const m = this.spec.motions[name]; if (m) { this.start = this.motion ? this.now : {}; this.motion = m; this.mt = 0; } }
    get busy(): boolean { return this.motion !== null; }

    private pose(): Pose
    {
        const t = this.time, b = this.spec.base, br = Math.sin(t * 2.1), br2 = Math.sin(t * 2.1 - 0.7), sw = Math.sin(t * 1.05);
        // 待機：息を吸うと胸が上がり、肩→腕→頭の順に少し遅れて動く。重心は左右の足へゆっくり移る
        const idle: Pose = { ...b, hx: b.hx + sw * 4.5, hy: b.hy - br * 2.8, pel: b.pel + sw * 1.6, lean: b.lean - br * 2 + sw * 1.1, puff: b.puff + br * 0.035, twist: b.twist + br2 * 0.08,
            head: b.head + br2 * 2.2 - sw * 1.6, af: b.af + br2 * 3.6, afe: b.afe - br2 * 6, ab: b.ab + br2 * 3.2, abe: b.abe - br2 * 5.5, afw: b.afw + sw * 3, abw: b.abw - sw * 3 };
        const m = this.motion;
        if (!m) return idle;
        const out = { ...idle }, keys = m.keys, now: Partial<Pose> = {};
        for (const k of Object.keys(out) as (keyof Pose)[])
        {
            let from = this.start[k] ?? 0, t0 = 0, val = from;     // idle からの差で持つ。どの動きも、待機から始まり待機へ戻る
            for (const key of keys)
            {
                const to = (key.p[k] ?? 0);
                if (this.mt >= key.t) { from = to; t0 = key.t; val = to; continue; }
                val = from + (to - from) * EASES[key.ease]((this.mt - t0) / (key.t - t0));
                break;
            }
            out[k] += val;
            now[k] = val;
        }
        this.now = now;
        return out;
    }

    step(dt: number): void
    {
        this.time += dt;
        if (this.motion)
        {
            const before = this.mt, hit = this.motion.hit ?? -1;
            this.mt += dt;
            if (before < hit && this.mt >= hit) this.onHit?.();
            if (this.mt >= this.motion.len) this.motion = null;
        }
        const p = this.pose(), sp = this.spec, ch = (n: string): Chain => sp.chains[n] as Chain;
        const hip: V = [sp.hip[0] + p.hx, sp.hip[1] + p.hy], pel = p.pel * RAD, lean = p.lean * RAD;
        const onHip = (q: V): V => { const d = rot(q[0] - sp.hip[0], q[1] - sp.hip[1], pel); return [hip[0] + d[0], hip[1] + d[1]]; };
        const torso = bend(ch("torso"), onHip(ch("torso").a), pel, [lean * 0.55, lean * 0.45], 1 + p.puff * 0.5, (1 + p.puff) * (1 - Math.abs(p.twist) * 0.07));
        const onBody = (q: V): V => warp(torso, q[0], q[1]);
        const top = torso.ang[SAMPLES] as number;
        const side = (q: V, d: number): V => { const a = onBody(q), o = rot(d, 0, top); return [a[0] + o[0], a[1] + o[1]]; };
        const headAng = top * 0.35 + p.head * RAD, neck = side(ch("head").a, p.twist * 4);
        const headTip: V = [neck[0], neck[1]];
        // 髪：頭の動きに遅れてなびく
        const hv = this.lastHead ? (headTip[0] - this.lastHead[0]) / dt : 0;
        this.lastHead = headTip;
        this.hair.v += ((-clamp(hv, -500, 500) * 0.0011 + Math.sin(this.time * 2.7) * 0.02 - this.hair.a) * 190 - this.hair.v * 13) * dt;
        this.hair.a = clamp(this.hair.a + this.hair.v * dt, -0.5, 0.5);
        const cl = this.cloths;
        sp.cloths.forEach((c, i) => cl[c.n]?.step(dt, c.from === "hip" ? onHip(ch(c.n).a) : side(ch(c.n).a, p.twist * 6), c.from === "hip" ? pel * 0.4 : top * 0.5, this.time + i * 0.7));
        // 腕の角度は、真下を 0 として数える（もとの絵で腕が開いていても、同じ数値で同じ姿勢になる）
        const tilt = (c: Chain): number => Math.atan2(c.a[0] - c.b[0], c.b[1] - c.a[1]);
        const curves: Record<string, Curve> = {
            torso,
            "head": bend(ch("head"), neck, headAng, [this.hair.a * 0.35]),
            "arm-front": bend(ch("arm-front"), side(ch("arm-front").a, p.twist * (p.twist > 0 ? 24 : 7)), top * 0.5 + p.af * RAD - tilt(ch("arm-front")), [p.afe * RAD]),
            "arm-back": bend(ch("arm-back"), side(ch("arm-back").a, -p.twist * (p.twist > 0 ? 15 : 3)), top * 0.5 + p.ab * RAD - tilt(ch("arm-back")), [p.abe * RAD]),
            "leg-front": leg(ch("leg-front"), sp.knee.ff, onHip(ch("leg-front").a), [ch("leg-front").b[0] + p.ffx, ch("leg-front").b[1] + p.ffy], p.ffa),
            "leg-back": leg(ch("leg-back"), sp.knee.bf, onHip(ch("leg-back").a), [ch("leg-back").b[0] + p.bfx, ch("leg-back").b[1] + p.bfy], p.bfa),
        };
        for (const n of Object.keys(cl)) curves[n] = (cl[n] as Cloth).curve();
        curves.pelvis = bend(ch("pelvis"), onHip(ch("pelvis").a), pel * 0.6, []);
        // 手は腕の先（手首）につく
        for (const [hand, arm, w] of [["hand-front", "arm-front", p.afw], ["hand-back", "arm-back", p.abw]] as const)
        {
            const a = curves[arm] as Curve, at = warp(a, ch(hand).a[0], ch(hand).a[1]);
            curves[hand] = bend(ch(hand), at, (a.ang[SAMPLES] as number) + w * RAD, []);
        }
        const arm = curves["arm-front"] as Curve, u = ch("arm-front");                      // こぶしの絵は右向き。腕の向きに合わせて回す
        curves.fist = bend(ch("fist"), warp(arm, u.b[0], u.b[1]), (arm.ang[SAMPLES] as number) + Math.atan2(u.b[1] - u.a[1], u.b[0] - u.a[0]) + p.afw * RAD, []);
        for (const [n, arm, k] of [["knife-front", "arm-front", p.kf], ["knife-back", "arm-back", p.kb]] as const)
        {
            const a = curves[arm] as Curve, c = ch(arm), dir = (a.ang[SAMPLES] as number) + Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]), end = warp(a, c.b[0], c.b[1]);
            const grip: V = [end[0] + Math.cos(dir) * HAND, end[1] + Math.sin(dir) * HAND], r = dir + k * RAD;
            curves[n] = bend(ch(n), grip, r, []);
            const cut = this.motion?.slash?.find(s => n === "knife-" + s.hand && this.mt >= s.t[0] && this.mt <= s.t[1]);
            if (cut) this.arc.push({ a: [grip[0] + Math.cos(r) * 14, grip[1] + Math.sin(r) * 14], b: [grip[0] + Math.cos(r) * 48, grip[1] + Math.sin(r) * 48], t: this.time, id: cut.t[0] });
        }
        this.arc = this.arc.filter(q => this.time - q.t < ARC_SEC);
        const hide = p.fist > 0.5 ? "hand-front" : "fist";
        let i = 0;
        this.parts.forEach((part, k) =>
        {
            const cv = curves[part.n] as Curve, flutter = sp.cloths.find(c => c.n === part.n)?.flutter ?? 0;
            for (const q of this.grid[k] as { x: number; y: number }[])
            {
                const r: V = part.n === hide ? [-999, -999] : warp(cv, q.x, q.y);
                if (flutter)
                {
                    const far = clamp((q.y - cv.c.a[1]) / (cv.c.b[1] - cv.c.a[1]), 0, 1.1), w = Math.sin(this.time * 6.2 - far * 5 + k * 1.7) * flutter * far;   // 布の先ほど細かくはためく
                    r[0] += w; r[1] += w * 0.5;
                }
                this.verts[i++] = r[0]; this.verts[i++] = r[1];
            }
        });
    }

    draw(): void
    {
        const g = this.gl, m = this.motion;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        g.useProgram(this.prog);
        this.attr(this.prog, "q", this.buf.q, 2); this.attr(this.prog, "p", this.buf.p, 2);
        g.uniform4fv(g.getUniformLocation(this.prog, "view"), this.view);
        const pass = (verts: Float32Array, tex: number, alpha: number): void =>
        {
            g.bufferSubData(g.ARRAY_BUFFER, 0, verts);
            g.bindTexture(g.TEXTURE_2D, this.tex[tex] as WebGLTexture);
            g.uniform1f(g.getUniformLocation(this.prog, "alpha"), alpha);
            g.drawElements(g.TRIANGLES, this.index, g.UNSIGNED_SHORT, 0);
        };
        if (m?.ghost && this.mt >= m.ghost[0] && this.mt <= m.ghost[1]) this.trail.forEach((v, i) => pass(v, 1, 0.13 * (i + 1) / this.trail.length));
        pass(this.verts, 1, 0.8);
        pass(this.verts, 0, 1);
        this.drawArcs();
        this.trail.push(this.verts.slice());
        if (this.trail.length > 4) this.trail.shift();
    }
}
