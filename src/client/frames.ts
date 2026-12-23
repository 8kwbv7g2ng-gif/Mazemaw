// 姿勢ごとに描いた絵で動くキャラ。絵は「剣の腕・盾・体」に分けてあり、姿勢と姿勢の間は、関節の位置から計算して毎こま描く。
// 前半は前の絵を次の姿勢へ向けて曲げ、後半は次の絵を前の姿勢から戻す。まん中で入れかえるので、少ない絵でもなめらかにつながる。
// 座標は、絵の画素。原点は後ろ足の接地した所、x は右（敵の方）、y は下が＋

type P = [number, number];
type PartName = "body" | "shield" | "arm";
export type Joints = Record<string, P>;
/** goal：絵の関節を、ここへ動かして使う（踏み込んでいる間の前足を、どの絵でも同じ所にそろえる） */
export interface PoseArt { joints: Record<string, number | number[]>; goal?: Record<string, number[]>; behind: boolean; parts: Record<string, number[]> }
export interface FrameSheet { size: number[]; poses: Record<string, PoseArt> }

/** t 秒に、f 番の姿勢になる。ease はそこへ向かう速さ（in＝だんだん速く、out＝だんだん遅く）。hx・hy で腰をずらし、lean で上半身を傾ける（ラジアン。＋で敵の方）。lift は途中で前足を持ち上げる高さ */
export interface FrameKey { t: number; f: number; ease: "in" | "out" | "io" | "lin"; hx?: number; hy?: number; lean?: number; lift?: number }
/** 盾の衝撃。中心 c のまわりの、角度 a から a までの弧 */
export interface Shock { t: number; grow: number; fade: number; c: P; a: P; r: P; thin: number; color: [number, number, number] }
export interface FrameMotion { len: number; hit: number; keys: FrameKey[]; trail: P; shocks: Shock[] }      // trail＝剣の軌跡を引く時間 [始まり, 終わり]
/** idle：待機の動き。構えの関節と経った秒数から、いまの関節を返す */
export interface FrameSpec { stance: number; glow: [number, number, number]; idle(js: Joints, t: number): Joints; motions: Record<string, FrameMotion> }

interface Mesh { frame: string; part: PartName; rest: Float32Array; uv: Float32Array; cloth: Float32Array; weights: Float32Array; index: WebGLBuffer; count: number; bones: Bone[] }
/** 関節 a から b への1本の骨。wide は、幅も伸び縮みする（盾の向きが変わるため）。a と b が同じものは、その点について動き、体と一緒に回る（肩当て。reach はその大きさ） */
interface Bone { a: string; b: string; wide?: boolean; reach?: number }

const BONES: Record<PartName, Bone[]> = {
    body: [{ a: "hip", b: "neck" }, { a: "neck", b: "top" }, { a: "sh", b: "sh", reach: 30 }, { a: "h1", b: "k1" }, { a: "k1", b: "a1" }, { a: "a1", b: "t1" }, { a: "h2", b: "k2" }, { a: "k2", b: "a2" }, { a: "a2", b: "t2" }],
    shield: [{ a: "s0", b: "s1", wide: true }],
    arm: [{ a: "sh", b: "el" }, { a: "el", b: "wr" }, { a: "po", b: "ti" }],
};
const CELL = 15;                                  // 絵を曲げる網の目の大きさ
const SHARP = { body: 5, shield: 1, arm: 7 };     // 大きいほど、骨の境目でくっきり曲がる
const SWAP = 0.16, TRAIL_SEC = 0.1, GLOW_PX = 3.2;

const VERT = `attribute vec2 p;attribute vec2 uv;attribute vec4 c;uniform vec4 view;uniform vec2 off;varying vec2 u;varying vec4 col;
void main(){u=uv;col=c;gl_Position=vec4((p.x+off.x-view.x)/view.z*2.-1.,1.-(p.y+off.y-view.y)/view.w*2.,0.,1.);}`;
const FRAG = `precision mediump float;varying vec2 u;varying vec4 col;uniform sampler2D tex;uniform vec4 tint;uniform float fade;
void main(){
  if(u.x<0.){gl_FragColor=vec4(col.rgb*col.a,col.a*.35);return;}
  vec4 t=texture2D(tex,u);gl_FragColor=mix(t,vec4(tint.rgb*t.a,t.a),step(.001,tint.a))*(tint.a>0.?tint.a:1.)*fade;
}`;

const EASE = { in: (k: number) => k * k, out: (k: number) => 1 - (1 - k) ** 2.4, io: (k: number) => k * k * (3 - 2 * k), lin: (k: number) => k };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const clamp01 = (k: number): number => Math.min(1, Math.max(0, k));
const mixP = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const angle = (a: P, b: P): number => Math.atan2(b[1] - a[1], b[0] - a[0]);
const dist = (a: P, b: P): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const turn = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;      // 近い方へ回す
const polar = (o: P, q: number, r: number): P => [o[0] + Math.cos(q) * r, o[1] + Math.sin(q) * r];

/** 2つの姿勢の間の関節の位置。腕と剣は角度で回し（弧をえがく）、ほかはまっすぐ動かす */
function between(A: Joints, B: Joints, k: number, cross: boolean): Joints
{
    const o: Joints = {}, j = (s: Joints, n: string): P => s[n] as P;
    // 盾が体の前と後ろで入れかわるときは、まん中で素早く通す（顔の前に長く残さない）
    const quick = cross ? EASE.io(Math.min(1, Math.max(0, (k - 0.36) / 0.28))) : k;
    for (const n in A) o[n] = mixP(j(A, n), j(B, n), n[0] === "s" && n !== "sh" ? quick : k);
    const limb = (a: string, b: string): void => { o[b] = polar(j(o, a), turn(angle(j(A, a), j(A, b)), angle(j(B, a), j(B, b)), k), mix(dist(j(A, a), j(A, b)), dist(j(B, a), j(B, b)), k)); };
    limb("sh", "el"); limb("el", "wr");
    // 剣：手首から見た柄の位置を、剣の向きに合わせて回す
    const local = (s: Joints): [number, number, number, number] => { const q = angle(j(s, "po"), j(s, "ti")), x = j(s, "po")[0] - j(s, "wr")[0], y = j(s, "po")[1] - j(s, "wr")[1]; return [q, x * Math.cos(q) + y * Math.sin(q), y * Math.cos(q) - x * Math.sin(q), dist(j(s, "po"), j(s, "ti"))]; };
    const a = local(A), b = local(B), q = turn(a[0], b[0], k), x = mix(a[1], b[1], k), y = mix(a[2], b[2], k), w = j(o, "wr");
    o.po = [w[0] + x * Math.cos(q) - y * Math.sin(q), w[1] + x * Math.sin(q) + y * Math.cos(q)];
    o.ti = polar(o.po, q, mix(a[3], b[3], k));
    return o;
}

const UPPER = ["neck", "top", "sh", "el", "wr", "po", "ti", "s0", "s1"], HIPS = ["hip", "h1", "h2", "cl"];

export class FrameHero
{
    busy = false;
    private readonly gl: WebGLRenderingContext;
    private readonly at: Record<string, WebGLUniformLocation | null> = {};
    private readonly loc: Record<string, number> = {};
    private readonly art: Record<string, Joints> = {};       // 絵に描かれた関節の位置
    private readonly pose: Record<string, Joints> = {};      // その姿勢で使う位置（goal で直したもの）
    private readonly meshes: Record<string, Record<PartName, Mesh>> = {};
    private readonly buf: WebGLBuffer;
    private time = 0;
    private rest = 0;                     // 待機を始めてからの秒数
    private now = 0;
    private motion: FrameMotion | null = null;
    private calmness = 1;                 // 1＝待機（息をする）、0＝攻撃中
    private from: string;
    private to: string;
    private k = 1;
    private joints: Joints;
    private lag: P = [0, 0];              // 腰の布の遅れ
    private lagV: P = [0, 0];
    private trail: { a: P; b: P; age: number }[] = [];

    constructor(readonly canvas: HTMLCanvasElement, private readonly spec: FrameSpec, private readonly sheet: FrameSheet, image: HTMLImageElement, view: [number, number, number, number])
    {
        const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false }), pr = g?.createProgram() ?? null;
        if (!g || !pr) throw new Error("WebGL が使えない");
        this.gl = g;
        for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const)
        {
            const sh = g.createShader(type) as WebGLShader;
            g.shaderSource(sh, src); g.compileShader(sh); g.attachShader(pr, sh);
        }
        g.linkProgram(pr);
        if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr) ?? "シェーダーを作れない");
        g.useProgram(pr);
        this.buf = g.createBuffer() as WebGLBuffer;
        for (const n of ["p", "uv", "c"]) { this.loc[n] = g.getAttribLocation(pr, n); g.enableVertexAttribArray(this.loc[n] as number); }
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        g.bindTexture(g.TEXTURE_2D, g.createTexture());
        for (const [key, val] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, key, val);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        for (const n of ["view", "off", "tint", "fade"]) this.at[n] = g.getUniformLocation(pr, n);
        g.uniform4f(this.at.view ?? null, ...view);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        for (const [f, a] of Object.entries(sheet.poses))
        {
            const js: Joints = {};
            for (const [n, v] of Object.entries(a.joints)) js[n] = typeof v === "number" ? [v, 0] : [v[0] as number, v[1] as number];
            this.art[f] = js;
            this.pose[f] = { ...js, ...a.goal as Joints | undefined };
            this.meshes[f] = { body: this.mesh(f, "body"), shield: this.mesh(f, "shield"), arm: this.mesh(f, "arm") };
        }
        this.from = this.to = String(spec.stance);
        this.joints = this.pose[this.to] as Joints;
        this.step(0);
    }

    /** 絵の1部品を、曲げられる網にする。網の点ごとに、近い骨ほど強く引っぱられるよう、重みを決めておく */
    private mesh(frame: string, part: PartName): Mesh
    {
        const g = this.gl, [ax, ay, w, h, ox, oy] = (this.sheet.poses[frame] as PoseArt).parts[part] as [number, number, number, number, number, number];
        const nx = Math.max(1, Math.ceil(w / CELL)), ny = Math.max(1, Math.ceil(h / CELL)), js = this.art[frame] as Joints, bones = BONES[part], n = (nx + 1) * (ny + 1), cl = js.cl as P;
        const rest = new Float32Array(n * 2), uv = new Float32Array(n * 2), cloth = new Float32Array(n), weights = new Float32Array(n * bones.length), idx: number[] = [];
        for (let j = 0, v = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, v++)
        {
            const x = ox + w * i / nx, y = oy + h * j / ny;
            rest.set([x, y], v * 2);
            uv.set([(ax + w * i / nx) / (this.sheet.size[0] as number), (ay + h * j / ny) / (this.sheet.size[1] as number)], v * 2);
            if (part === "body") cloth[v] = Math.max(0, 1 - Math.hypot((x - cl[0]) / 42, (y - cl[1] - 12) / 62)) * 1.6;
            let sum = 0;
            bones.forEach((b, q) =>
            {
                const A = js[b.a] as P, B = js[b.b] as P, dx = B[0] - A[0], dy = B[1] - A[1], s = Math.min(1, Math.max(0, ((x - A[0]) * dx + (y - A[1]) * dy) / Math.max(1, dx * dx + dy * dy)));
                const e = 1 / (Math.max(0, Math.hypot(x - A[0] - dx * s, y - A[1] - dy * s) - (b.reach ?? 0)) + 4) ** SHARP[part];
                weights[v * bones.length + q] = e; sum += e;
            });
            for (let q = 0; q < bones.length; q++) weights[v * bones.length + q] = (weights[v * bones.length + q] as number) / sum;
            if (part === "arm")      // つばから先は、剣の骨だけで動かす（刃は曲がらない）
            {
                const o = js.po as P, e = js.ti as P, l = dist(o, e), dx = (e[0] - o[0]) / l, dy = (e[1] - o[1]) / l, s = ((x - o[0]) * dx + (y - o[1]) * dy) / l, d = Math.abs((x - o[0]) * dy - (y - o[1]) * dx) / l;
                const hard = clamp01((s - 0.18) / 0.045) * clamp01((0.16 - d) / 0.025);
                for (let q = 0; q < bones.length; q++) weights[v * bones.length + q] = mix(weights[v * bones.length + q] as number, q === 2 ? 1 : 0, hard);
            }
            if (i < nx && j < ny) idx.push(v, v + 1, v + nx + 1, v + 1, v + nx + 2, v + nx + 1);
        }
        const index = g.createBuffer() as WebGLBuffer;
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
        g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
        return { frame, part, rest, uv, cloth, weights, index, count: idx.length, bones };
    }

    play(name: string): void
    {
        const m = this.spec.motions[name];
        if (!m) return;
        this.motion = m; this.now = 0; this.busy = true; this.trail = [];
    }

    /** ある瞬間の姿勢に、腰のずれと上半身の傾きを足す。足は動かさない */
    private bend(js: Joints, hx: number, hy: number, lean: number): Joints
    {
        const o = { ...js }, h = js.hip as P, c = Math.cos(lean), s = Math.sin(lean);
        for (const n of UPPER) { const p = js[n] as P, x = p[0] - h[0], y = p[1] - h[1]; o[n] = [h[0] + x * c - y * s + hx, h[1] + x * s + y * c + hy]; }
        for (const n of HIPS) { const p = js[n] as P; o[n] = [p[0] + hx, p[1] + hy]; }
        for (const n of ["k1", "k2"]) { const p = js[n] as P; o[n] = [p[0] + hx * 0.6, p[1] + hy * 0.4]; }
        return o;
    }

    step(dt: number): void
    {
        this.time += dt;
        const m = this.motion, stance = String(this.spec.stance), before = this.joints.hip as P;
        this.calmness = m ? Math.max(0, this.calmness - dt * 10) : Math.min(1, this.calmness + dt * 1.5);
        let js = this.pose[stance] as Joints;
        this.from = this.to = stance; this.k = 1;
        if (m)
        {
            this.now += dt;
            const first: FrameKey = { t: 0, f: this.spec.stance, ease: "lin" }, i = m.keys.findIndex(q => q.t > this.now), b = m.keys[i] ?? first, a = m.keys[i - 1] ?? first;
            if (i < 0) { this.motion = null; this.busy = false; }
            else
            {
                const u = EASE[b.ease](Math.min(1, (this.now - a.t) / (b.t - a.t))), v = (k: "hx" | "hy" | "lean"): number => mix(a[k] ?? 0, b[k] ?? 0, u);
                this.from = String(a.f); this.to = String(b.f); this.k = u;
                js = between(this.pose[this.from] as Joints, this.pose[this.to] as Joints, u, this.sheet.poses[this.from]?.behind !== this.sheet.poses[this.to]?.behind);
                const up = (b.lift ?? 0) * Math.sin(Math.PI * u);
                for (const n of ["a2", "t2"]) { const p = js[n] as P; js[n] = [p[0], p[1] - up]; }
                js = this.bend(js, v("hx"), v("hy"), v("lean"));
            }
        }
        // 待機：息をして、ときどき剣をかつぎ直す。攻撃の始まりと終わりでは、だんだん弱く・強くする
        if (!m) this.rest += dt; else this.rest = 0;
        if (this.calmness > 0)
        {
            const base = this.pose[stance] as Joints, id = this.spec.idle(base, this.rest);
            js = { ...js };
            for (const n in id) { const p = js[n] as P, q = id[n] as P, o = base[n] as P; js[n] = [p[0] + (q[0] - o[0]) * this.calmness, p[1] + (q[1] - o[1]) * this.calmness]; }
        }
        // 腰の布：腰の動きに遅れてついてくる（ばね）
        if (dt > 0)
        {
            const h = js.hip as P, wind = Math.sin(this.time * 1.9) * 26 + Math.sin(this.time * 3.1) * 12;
            for (const q of [0, 1] as const)
            {
                const v = (h[q] - before[q]) / dt, acc = -90 * this.lag[q] - 9 * this.lagV[q] - v * (q ? 2 : 7) + (q ? 0 : wind * 6 * this.calmness);
                this.lagV[q] += acc * dt; this.lag[q] = Math.max(-26, Math.min(26, this.lag[q] + this.lagV[q] * dt));
            }
        }
        this.joints = js;
        for (const t of this.trail) t.age += dt;
        this.trail = this.trail.filter(t => t.age < TRAIL_SEC * 2);
        if (m && this.now >= m.trail[0] && this.now <= m.trail[1]) { const a = js.po as P, b = js.ti as P; this.trail.push({ a: mixP(a, b, 0.42), b: mixP(a, b, 1.02), age: 0 }); }
    }

    draw(): void
    {
        const g = this.gl;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        // まん中の少しの間だけ、次の絵を重ねて濃くしていく
        const mixIn = this.from === this.to ? 1 : Math.min(1, Math.max(0, (this.k - 0.5 + SWAP / 2) / SWAP)), show: [Mesh, Float32Array, number][] = [];
        const behind = (this.sheet.poses[mixIn < 0.5 ? this.from : this.to] as PoseArt).behind;
        for (const part of (behind ? ["shield", "body", "arm"] : ["body", "shield", "arm"]) as PartName[])
            for (const [f, a] of [[this.from, mixIn < 1 ? 1 : 0], [this.to, mixIn]] as const)
                if (a > 0) { const q = (this.meshes[f] as Record<PartName, Mesh>)[part]; show.push([q, this.skin(q), a]); }
        g.uniform4f(this.at.tint ?? null, ...this.spec.glow, 0.13);
        for (let i = 0; i < 6; i++)
        {
            const q = i * Math.PI / 3;
            g.uniform2f(this.at.off ?? null, Math.cos(q) * GLOW_PX, Math.sin(q) * GLOW_PX);
            for (const [s, v, a] of show) this.put(s, v, a);
        }
        g.uniform2f(this.at.off ?? null, 0, 0); g.uniform4f(this.at.tint ?? null, 0, 0, 0, 0);
        for (const [s, v, a] of show) this.put(s, v, a);
        this.sweep();
        for (const a of this.motion?.shocks ?? []) this.shock(a, this.now - a.t);
    }

    /** 網の点を、いまの骨の位置へ動かす */
    private skin(s: Mesh): Float32Array
    {
        const A = this.art[s.frame] as Joints, B = this.joints, n = s.bones.length, out = new Float32Array(s.rest.length);
        const T = s.bones.map(b =>
        {
            const a0 = A[b.a] as P, b0 = B[b.a] as P, point = b.a === b.b, a1 = A[point ? "neck" : b.b] as P, b1 = B[point ? "neck" : b.b] as P, qa = point ? A.hip as P : a0, qb = point ? B.hip as P : b0;
            const q = angle(qa, a1), r = angle(qb, b1), l = point ? 1 : dist(b0, b1) / dist(a0, a1), w = b.wide ? (B.sw as P)[0] / (A.sw as P)[0] : 1;
            const c = Math.cos(q), d = Math.sin(q), e = Math.cos(r), f = Math.sin(r);
            return [e * l * c + f * w * d, e * l * d - f * w * c, f * l * c - e * w * d, f * l * d + e * w * c, a0[0], a0[1], b0[0], b0[1]];
        });
        for (let v = 0; v < out.length / 2; v++)
        {
            const x = s.rest[v * 2] as number, y = s.rest[v * 2 + 1] as number, c = s.cloth[v] as number;
            let X = 0, Y = 0;
            for (let q = 0; q < n; q++)
            {
                const w = s.weights[v * n + q] as number, t = T[q] as number[];
                if (w < 0.002) continue;
                const dx = x - (t[4] as number), dy = y - (t[5] as number);
                X += w * ((t[0] as number) * dx + (t[1] as number) * dy + (t[6] as number)); Y += w * ((t[2] as number) * dx + (t[3] as number) * dy + (t[7] as number));
            }
            out[v * 2] = X + c * this.lag[0]; out[v * 2 + 1] = Y + c * this.lag[1];
        }
        return out;
    }

    private put(s: Mesh, v: Float32Array, fade: number): void
    {
        const g = this.gl, p = this.loc.p as number, uv = this.loc.uv as number, c = this.loc.c as number;
        g.bindBuffer(g.ARRAY_BUFFER, this.buf);
        g.bufferData(g.ARRAY_BUFFER, v.byteLength * 2, g.DYNAMIC_DRAW); g.bufferSubData(g.ARRAY_BUFFER, 0, v); g.bufferSubData(g.ARRAY_BUFFER, v.byteLength, s.uv);
        g.vertexAttribPointer(p, 2, g.FLOAT, false, 0, 0); g.vertexAttribPointer(uv, 2, g.FLOAT, false, 0, v.byteLength);
        g.disableVertexAttribArray(c); g.vertexAttrib4f(c, 0, 0, 0, 0);
        g.uniform1f(this.at.fade ?? null, fade);
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, s.index);
        g.drawElements(g.TRIANGLES, s.count, g.UNSIGNED_SHORT, 0);
    }

    /** 剣が通った跡。実際の剣の位置をつないで帯にする */
    private sweep(): void
    {
        const v: number[] = [], n = this.trail.length;
        this.trail.forEach((t, i) => { const p = Math.max(0, 1 - t.age / (TRAIL_SEC * 2)) ** 1.5, e = Math.min(1, i / 6) * p; v.push(...t.b, -1, 0, 0.84, 0.93, 1, e * 0.95, ...mixP(t.b, t.a, 0.25 + 0.75 * p), -1, 0, 0.84, 0.93, 1, 0); });
        if (n > 1) this.strip(v);
    }

    private shock(a: Shock, t: number): void
    {
        if (t < 0 || t > a.grow + a.fade) return;
        const grow = Math.min(1, t / a.grow), power = 1 - Math.max(0, t - a.grow) / a.fade, v: number[] = [], r = mix(a.r[0], a.r[1], Math.min(1, t / (a.grow + a.fade)));
        for (let i = 0; i <= 40; i++)
        {
            const n = i / 40, q = mix(a.a[0], a.a[1], n) * Math.PI / 180, w = Math.sin(Math.PI * n), c = Math.cos(q), s = Math.sin(q);
            v.push(a.c[0] + c * r, a.c[1] + s * r, -1, 0, ...a.color, w * power * grow, a.c[0] + c * r * (1 - a.thin * w), a.c[1] + s * r * (1 - a.thin * w), -1, 0, ...a.color, 0);
        }
        this.strip(v);
    }

    private strip(v: number[]): void
    {
        const g = this.gl;
        g.bindBuffer(g.ARRAY_BUFFER, this.buf);
        g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW);
        g.enableVertexAttribArray(this.loc.c as number);
        for (const [n, size, at] of [["p", 2, 0], ["uv", 2, 8], ["c", 4, 16]] as const) g.vertexAttribPointer(this.loc[n] as number, size, g.FLOAT, false, 32, at);
        g.uniform1f(this.at.fade ?? null, 1);
        g.drawArrays(g.TRIANGLE_STRIP, 0, v.length / 8);
    }
}

/** 点の並び [秒, 値] を、なめらかにつなぐ */
const curve = (t: number, k: P[]): number => { let i = 1; while (i < k.length - 1 && (k[i] as P)[0] < t) i++; const a = k[i - 1] as P, b = k[i] as P; return mix(a[1], b[1], EASE.io(clamp01((t - a[0]) / (b[0] - a[0])))); };

const IDLE_SEC = 4.8;                             // 1呼吸。剣をはねるのは2呼吸に1回＝約10秒に1回（ユーザーが決めた）
/** ノアの待機：剣を肩にかつぎ、静かに息をする。ときどき剣を軽くはねて、のせ直す。足は動かさない */
function noaIdle(js: Joints, time: number): Joints
{
    const o: Joints = {}, second = time % (IDLE_SEC * 2) >= IDLE_SEC, u = time % IDLE_SEC / IDLE_SEC * 3.8;
    const b = 0.6 * (0.5 - 0.5 * Math.cos(6.2832 * u / 3.8));
    const up = second ? 0.33 * curve(u, [[0, 0], [1.75, 0], [2.05, 1], [2.32, -0.32], [2.55, 0.12], [2.8, 0], [3.8, 0]]) : 0;
    const dip = second ? 0.4 * curve(u, [[0, 0], [1.6, 0], [1.85, 1], [2.05, -0.3], [2.32, 0.7], [2.7, 0], [3.8, 0]]) : 0;
    const move = (names: string[], x: number, y: number): void => { for (const n of names) { const p = js[n] as P; o[n] = [p[0] + x * 0.45, p[1] + y * 0.45]; } };
    move(["hip", "h1", "h2", "cl"], -b, -4 * b + 4 * dip);
    move(["k1", "k2"], 2 * dip, 1.5 * dip);
    move(["neck"], -3 * b, -11 * b + 5 * dip); move(["top"], -5 * b + 2 * dip, -12 * b + 6 * dip);
    move(["sh"], -4 * b, -13 * b + 4 * dip); move(["el"], -5 * b + 3 * up, -11 * b + 3 * dip - 6 * up);
    move(["wr", "po", "ti"], -4 * b + 3 * up, -13 * b + 3 * dip - 22 * up);
    move(["s0", "s1"], 2 * b, -5 * b + 3 * dip);
    const w = o.wr as P, q = 0.012 * b + 0.14 * up;
    for (const n of ["po", "ti"]) { const p = o[n] as P; o[n] = polar(w, angle(w, p) + q, dist(w, p)); }
    return o;
}

/** ノア：盾で殴って、斬り下ろす（ユーザーが選んだ動き。姿勢の見本と時刻は Tools/muse/noa-motions/） */
export const NOA: FrameSpec = {
    stance: 1, glow: [0.43, 0.61, 1], idle: noaIdle,
    motions: {
        attack: {
            len: 1.62, hit: 0.34, trail: [0.56, 0.74],
            keys: [
                { t: 0, f: 1, ease: "lin" },
                { t: 0.17, f: 2, ease: "out" },                                      // ため
                { t: 0.27, f: 3, ease: "in" },                                       // 踏み出し
                { t: 0.35, f: 4, ease: "lin" },                                      // 盾打ち
                { t: 0.42, f: 4, ease: "out", hx: 5, lean: 0.03 },                   // 押し込む
                { t: 0.56, f: 5, ease: "io" },                                       // 振り上げ
                { t: 0.62, f: 6, ease: "in" },                                       // 振り下ろし
                { t: 0.69, f: 7, ease: "lin" },                                      // 斬り
                { t: 0.92, f: 7, ease: "out", hx: 6, hy: 3, lean: 0.04 },            // 止めて見せる
                { t: 1.05, f: 8, ease: "io" },                                       // 引きはじめ
                { t: 1.13, f: 9, ease: "lin" },                                      // 剣を引く
                { t: 1.22, f: 10, ease: "lin" },                                     // 剣を立てる
                { t: 1.32, f: 11, ease: "lin" },                                     // 盾を前へ
                { t: 1.46, f: 12, ease: "out" },                                     // 戻りぎわ
                { t: 1.62, f: 1, ease: "io" },                                       // 構え
            ],
            shocks: [{ t: 0.34, grow: 0.05, fade: 0.2, c: [285, -235], a: [-52, 58], r: [140, 190], thin: 0.12, color: [1, 0.86, 0.6] }],
        },
    },
};
