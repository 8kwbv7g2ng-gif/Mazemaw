// 骨組みでキャラを動かす。部品の絵を細かい網に分け、関節に沿ってなめらかに曲げる（WebGL）。
// 体の動きは「決まった姿勢のつなぎ」（motions）、足は地面に置いた位置からひざの曲げを逆算、布・毛束・かばんは物理で遅れてついてくる。服のシワは描くときに足す
import { EASES, type Ease } from "./ease";
import { Relight } from "./relight";

export interface PartImage { n: string; x: number; y: number; w: number; h: number; uv: number[] }

/** 部品の曲がり方。a＝根元、b＝先（絵の座標）。joints＝曲がる所（根元からの距離）、soft＝曲がりのなめらかさ。
 *  via＝絵の中で、もう曲がっている所（ひじ）。書くと、a→via→b と折れた線に沿って絵を読み、そこで曲がる（joints は書かない）。
 *  flat＝横の線を回さずに、ずらす（上着のすそのように、幅の広い布。回すと、つけ根の左右がずれて、すき間ができる） */
export interface Chain { a: [number, number]; b: [number, number]; via?: [number, number]; joints?: number[]; soft?: number; flat?: boolean }

/** 1つの姿勢。角度は度。＋は時計回り（体は右へ傾く） */
export interface Pose
{
    hx: number; hy: number; pel: number;               // 腰の位置（右・下が＋）と傾き
    lean: number; twist: number; puff: number;         // 上体の傾き、肩の回し（＋で左の肩が前へ出る）、胸のふくらみ
    head: number;
    af: number; afe: number;                           // 左に見える腕：肩（0＝真下）・ひじ（0＝まっすぐ）
    ab: number; abe: number; abw: number;              // 右に見える腕。abw は、印を結んだ手の手首
    kf: number; kb: number;                            // 左・右に見える手の小刀の向き（腕の向きから測る。0＝腕の先へまっすぐ）。手首ごと回る
    ffx: number; ffy: number; ffa: number;             // 左に見える足：地面での位置と、足首の角度
    bfx: number; bfy: number; bfa: number;             // 右に見える足
    held: number;                                      // 0.5 より大きい間は、右に見える手も小刀を抜いて持っている（show で絵を選ぶのに使う）
}
export const REST: Pose = { hx: 0, hy: 0, pel: 0, lean: 0, twist: 0, puff: 0, head: 0, af: 0, afe: 0, ab: 0, abe: 0, abw: 0, kf: 0, kb: 0, ffx: 0, ffy: 0, ffa: 0, bfx: 0, bfy: 0, bfa: 0, held: 0 };

export interface Key { t: number; ease: Ease; p: Partial<Pose> }
export interface Motion { len: number; keys: Key[]; hit?: number; ghost?: [number, number]; slash?: { hand: "front" | "back"; t: [number, number] }[]; steps?: { foot: "ffy" | "bfy"; t: [number, number]; up: number }[] }   // hit＝当たる瞬間、ghost＝残像を出す間、slash＝刃の軌跡を出す間、steps＝足を運ぶ間（弧をえがいて、up まで持ち上げる。床の上を滑らせない）

export interface RigSpec
{
    order: string[];                                   // 奥から手前へ
    chains: Record<string, Chain>;
    hip: [number, number];                             // 腰の中心
    tall: [number, number];                            // 頭のてっぺんと、足の裏の高さ（光を当てるときに使う）
    soles: { ff: [number, number]; bf: [number, number] };        // 足首から、足の裏のまん中まで（足もとの影を置く）
    turn: { front: [number, number]; back: [number, number] };    // 肩を回した（twist）ときに、左・右に見える腕のつけ根が動く大きさ。＋のとき・−のとき
    // 遅れてついてくる物（布・毛束・かばん）。from＝どこに付くか、points＝曲がる所の数（1 なら曲がらずに振れる）、down＝いつも真下へ垂れる、keep＝体の前へ回り込まない、limit＝1か所で曲がってよい角度（度）
    // push＝足に押されて動く布（足の名前と、ももが上がった角度の何割だけ付いていくか）、late＝風の当たるずれ（秒。書かなければ、並びの順に .7 ずつ。重なった布は、同じ数にそろえる）
    cloths: { n: string; from: "body" | "hip" | "head"; points: number; stiff: number; drag: number; wind: number; flutter?: number; down?: boolean; keep?: boolean; limit?: number; push?: [string, number]; late?: number }[];
    // 服：fabric は、体の速さに遅れてふくらむ大きさ。ここに書いた部品には、曲げた所のシワと、動きで流れるシワも出る
    fabric: Record<string, number>;
    same: Record<string, string>;                      // 別の部品とまったく同じに動く部品（まぶた＝頭）
    show?: Record<string, (p: Pose) => boolean>;       // いつ見せるか。書かなかった部品は、いつも見せる
    base: Pose;                                        // 構えの姿勢。どの動きも、ここから始まりここへ戻る
    sway: Partial<Record<keyof Pose, [number, number, number]>>;  // 待機の揺れの大きさ。3つの波（息・少し遅れた息・左右の足への重心の移り）に掛ける
    motions: Record<string, Motion>;
}

type V = [number, number];
const RAD = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (v: number): number => { const x = clamp(v, 0, 1); return x * x * (3 - 2 * x); };
const rot = (x: number, y: number, r: number): V => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];

const ARC_SEC = 0.13;             // 刃の軌跡が消えるまでの秒数
const CELL = 6;                   // 網の目の大きさ（絵の座標）
const BLINK_SEC = 0.15;
const SAMPLES = 48;
const BLADE = 0.45;               // 手首から刃先までのうち、刃の軌跡が始まる所

/** 曲げた部品の、根元からの距離ごとの位置と向き。across＝横の線の向き（flat の布だけ。ほかは、その場所の ang で回る） */
interface Curve { c: Chain; len: number; u: V; pos: V[]; ang: number[]; wide: number; across?: number }

/** 服のたるみ。体の速さに遅れてついてくる、ばね1つ分の状態 */
interface Slack { o: V; v: V; was: V | null }

const dist = (a: V, b: V): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** a から b への向き。真下が 0、＋は左（絵の奥の方）へ振れた角度 */
const tilt = (a: V, b: V): number => Math.atan2(a[0] - b[0], b[1] - a[1]);
/** 絵の中での、部品の先の方（ひじから先）の向き */
const lower = (c: Chain): number => tilt(c.via ?? c.a, c.b);
/** 絵の中での、部品の根元の方（二の腕）の向き */
const upper = (c: Chain): number => tilt(c.a, c.via ?? c.b);

/** 絵に描かれたとおりの腕の角度。構えを、立ち絵とまったく同じ形にするときに使う */
export function asDrawn(c: Record<string, Chain>): Pose
{
    const way = (n: string): number => lower(c[n] as Chain) / RAD, turn = (a: number): number => ((a + 540) % 360) - 180, front = c["arm-front"] as Chain, up = upper(front) / RAD;
    const kf = turn(way("hand-front") - way("arm-front"));
    return { ...REST, af: up, afe: turn(way("arm-front") - up), kf, kb: kf, ab: way("sign-upper"), abe: turn(way("sign-fore") - way("sign-upper")), abw: turn(way("sign-hand") - way("sign-fore")) };
}

function bend(c: Chain, at: V, base: number, deltas: number[], stretch = 1, wide = 1): Curve
{
    const mid = c.via ?? c.b, l1 = dist(c.a, mid), len = l1 + dist(mid, c.b), u: V = [(mid[0] - c.a[0]) / l1, (mid[1] - c.a[1]) / l1], soft = c.soft ?? 8;
    const joints = c.via ? [l1] : c.joints ?? [], turn = joints.map((_, i) => (deltas[i] ?? 0) + (c.via ? lower(c) - upper(c) : 0));
    const pos: V[] = [at], ang: number[] = [], step = len / SAMPLES;
    for (let i = 0; i <= SAMPLES; i++)
    {
        const s = i * step;
        let a = base;
        joints.forEach((j, k) => { a += (turn[k] as number) * smooth((s - j) / soft + 0.5); });
        ang.push(a);
        if (i < SAMPLES) { const d = rot(u[0], u[1], a), p = pos[i] as V; pos.push([p[0] + d[0] * step * stretch, p[1] + d[1] * step * stretch]); }
    }
    return { c, len, u, pos, ang, wide };
}

const drawn = new Map<Chain, Curve>();            // 絵のままの線（via のある部品だけ）
/** もとの絵の点が、部品の線に沿ってどこにあるか（根元からの距離と、線からの離れ方） */
function locate(c: Chain, x: number, y: number): V
{
    const k = drawn.get(c) ?? bend(c, c.a, 0, []), step = k.len / SAMPLES;
    if (!c.via) { const rx = x - c.a[0], ry = y - c.a[1]; return [rx * k.u[0] + ry * k.u[1], ry * k.u[0] - rx * k.u[1]]; }
    drawn.set(c, k);
    let best: V = [0, 0], least = Infinity;
    for (let i = 0; i < SAMPLES; i++)             // 折れた線は、いちばん近い所を探す
    {
        const p = k.pos[i] as V, d = rot(k.u[0], k.u[1], k.ang[i] as number), rx = x - p[0], ry = y - p[1], n = ry * d[0] - rx * d[1];
        const along = rx * d[0] + ry * d[1], s = clamp(along, i ? 0 : -Infinity, i < SAMPLES - 1 ? step : Infinity), off = Math.hypot(n, along - s);
        if (off < least) { least = off; best = [i * step + s, n < 0 ? -off : off]; }
    }
    return best;
}

/** 線に沿った場所（locate の答え）が、曲げたあとどこへ行くか */
function follow(k: Curve, s: number, side: number): V
{
    const n = side * k.wide, q = clamp(s / k.len, 0, 1) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(q)), f = q - i;
    const p0 = k.pos[i] as V, p1 = k.pos[i + 1] as V, a = (k.ang[i] as number) * (1 - f) + (k.ang[i + 1] as number) * f;
    const over = s < 0 ? s : s > k.len ? s - k.len : 0, l = rot(over * k.u[0], over * k.u[1], a), w = rot(-n * k.u[1], n * k.u[0], k.across ?? a);
    return [p0[0] + (p1[0] - p0[0]) * f + l[0] + w[0], p0[1] + (p1[1] - p0[1]) * f + l[1] + w[1]];
}
const warp = (k: Curve, x: number, y: number): V => { const [s, n] = locate(k.c, x, y); return follow(k, s, n); };

/** 布：つながった点を、元の形へ戻る力・空気の抵抗・風で動かす */
class Cloth
{
    private pts: { p: V; v: V }[] = [];
    private was: V | null = null;
    private base = 0;
    constructor(private c: Chain, private n: number, private stiff: number, private drag: number, private wind: number, private back: number, private down: boolean, private limit: number) { }
    step(dt: number, at: V, base: number, t: number, push = 0): void
    {
        this.base = base; base += push;
        const c = this.c, seg = (i: number): V => rot((c.b[0] - c.a[0]) * i / this.n, (c.b[1] - c.a[1]) * i / this.n, this.down ? 0 : base);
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
            if (this.limit < 3)                                                             // 曲がりすぎたら、限度の角度で止める
            {
                const a = Math.atan2(q.p[1] - prev.p[1], q.p[0] - prev.p[0]), was = i > 1 ? this.pts[i - 2] as { p: V } : null;
                const from = was ? Math.atan2(prev.p[1] - was.p[1], prev.p[0] - was.p[0]) : Math.atan2(o[1], o[0]);
                const off = Math.atan2(Math.sin(a - from), Math.cos(a - from)), ok = this.limit * Math.tanh(off / this.limit);
                q.p = [prev.p[0] + Math.cos(from + ok) * L, prev.p[1] + Math.sin(from + ok) * L];
                if (Math.abs(off) > this.limit) q.v = [q.v[0] * 0.8, q.v[1] * 0.8];
            }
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
        return { ...bend(ch, this.pts[0]?.p as V, angs[0] as number, angs.slice(1).map((a, i) => a - (angs[i] as number))), c, across: c.flat ? this.base : undefined };
    }
}

const SHORT = 0.985, LONG = 1.06;    // 足の絵を、縮めて・のばしてよい割合。立っているときの小さな揺れでは、ひざを曲げずに、これで合わせる
/** 足：地面での位置から、ももとすねの角度を逆算する（ひざは右＝前へ曲がる） */
function leg(c: Chain, hip: V, foot: V, footAngle: number): Curve
{
    const len = dist(c.a, c.b), l1 = c.joints?.[0] ?? len / 2, l2 = len - l1;
    const solve = (to: V): Curve =>
    {
        const real = dist(hip, to), stretch = clamp(real / len, SHORT, LONG), d = clamp(real / stretch, Math.abs(l1 - l2) + 1, len);
        const h = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
        const thigh = tilt(hip, to) - h - tilt(c.a, c.b);
        return bend(c, hip, thigh, [k, footAngle * RAD - (thigh + k)], stretch);
    };
    let to = foot, k = solve(to);
    for (let i = 0; i < 2; i++)                   // ひざを丸く曲げると、角ばった計算より足先が少しずれる。その分をねらい直して、床の同じ所に置く
    {
        const end = k.pos[SAMPLES] as V;
        to = [to[0] + foot[0] - end[0], to[1] + foot[1] - end[1]];
        k = solve(to);
    }
    return k;
}

const VERT = "attribute vec2 p;attribute vec2 q;attribute vec4 m;uniform vec4 view;varying vec2 v;varying vec4 k;void main(){v=q;k=m;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}";
// k＝（根元からの距離, 中心線からの距離, 縮んだ度合い, たるみの向きと強さ）。服でない部品は、根元からの距離が -900 より小さい
// もとの絵のシワ（線）は、絵を読む所を少しずらして流す。曲げて縮んだ所と、たるんだ所には、新しいシワの線を足す
const FRAG = `precision highp float;varying vec2 v;varying vec4 k;uniform sampler2D tex;uniform float t;uniform vec2 px;
float crease(float x,float w){return smoothstep(1.-w,1.,sin(x));}
void main(){
  if(k.x<-900.){gl_FragColor=texture2D(tex,v);return;}
  vec2 w=vec2(sin(k.x*.19+t*1.7+k.w*.8)+.6*sin(k.y*.33-t*1.1),.7*sin(k.y*.27+k.x*.11+t*1.3+k.w*.6))*(.45+.4*min(abs(k.w),2.5));
  vec4 c=texture2D(tex,v+w*px);
  if(c.a<.01){gl_FragColor=vec4(0.);return;}
  float cloth=(1.-smoothstep(.12,.2,(c.r-c.b)/max(c.a,.01)));
  float wob=sin(k.y*.21+k.x*.07)*.9+sin(k.x*.13-k.y*.1)*.6,patch_=smoothstep(-.1,.7,sin(k.x*.17+k.y*.13+k.w*.4)*sin(k.y*.24-k.x*.09+1.7));
  float a=k.x*.85+k.y*.35+wob+k.w*.5,f=smoothstep(.1,.5,k.z);
  float b=k.y*.5-k.x*.27+wob+k.w*.7+sin(t*2.1)*.4,s=patch_*smoothstep(.35,2.6,abs(k.w));
  c.rgb*=1.-cloth*(.72*f*crease(a,.3)+.42*s*crease(b,.09));
  c.rgb+=c.a*cloth*vec3(.10,.085,.075)*(f*crease(a-1.3,.35)+.4*s*crease(b-.7,.12));
  gl_FragColor=c;
}`;
const PLAIN = "precision mediump float;varying vec2 v;varying vec4 k;uniform sampler2D tex;uniform float alpha;void main(){gl_FragColor=texture2D(tex,v)*alpha;}";      // 後ろの光と残像用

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
    private relight: Relight;                        // 背景の光を当てる
    private prog: WebGLProgram;
    private plain: WebGLProgram;
    private tex: WebGLTexture[];
    private grid: V[][] = [];                        // 網の点の、部品の線に沿った場所（locate の答え）
    private curves: Record<string, Curve> = {};
    private slack: Record<string, Slack> = {};
    private hidden = new Set<string>();
    private mat: Float32Array;                       // 頂点ごとの、シワを描くための4つの数値（FRAG の k）
    private verts: Float32Array;
    private index: number;
    private cloths: Record<string, Cloth>;
    private time = 0;
    private motion: Motion | null = null;
    private mt = 0;
    private now: Partial<Pose> = {};                 // いまの、待機からのずれ
    private start: Partial<Pose> = {};               // 動きの途中で次の動きに入ったときの、始まりのずれ
    private trail: Float32Array[] = [];
    private arc: { a: V; b: V; t: number; id: number }[] = [];
    private arcProg: WebGLProgram | null = null;
    private buf: Record<"q" | "p" | "m" | "arc", WebGLBuffer | null> = { q: null, p: null, m: null, arc: null };
    onHit: (() => void) | null = null;
    /** 足の裏の場所（右・下が＋）と、床からの高さ。足もとの影を付けるために使う */
    feet: [number, number, number][] = [];

    constructor(readonly canvas: HTMLCanvasElement, private spec: RigSpec, private parts: PartImage[], images: [TexImageSource, TexImageSource], private view: [number, number, number, number])
    {
        const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true });
        if (!g) throw new Error("WebGL が使えない");
        this.relight = new Relight(g, () => canvas.offsetWidth, [(spec.tall[0] - view[1]) / view[3], (spec.tall[1] - view[1]) / view[3]]);
        this.gl = g; this.prog = this.link(VERT, FRAG); this.plain = this.link(VERT, PLAIN);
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
        this.parts.forEach(p =>
        {
            const pts: V[] = [], base = uv.length / 2, COLS = clamp(Math.round(p.w / CELL), 4, 20), ROWS = clamp(Math.round(p.h / CELL), 4, 36), chain = spec.chains[spec.same[p.n] ?? p.n] as Chain;
            for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++)
            {
                pts.push(locate(chain, p.x + p.w * c / COLS, p.y + p.h * r / ROWS));
                uv.push((p.uv[0] as number) + (p.uv[2] as number) * c / COLS, (p.uv[1] as number) + (p.uv[3] as number) * r / ROWS);
                if (r < ROWS && c < COLS) { const i = base + r * (COLS + 1) + c; idx.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1); }
            }
            this.grid.push(pts);
        });
        this.index = idx.length;
        this.verts = new Float32Array(uv.length); this.mat = new Float32Array(uv.length * 2);
        this.buf = { q: g.createBuffer(), p: g.createBuffer(), m: g.createBuffer(), arc: g.createBuffer() };
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.q); g.bufferData(g.ARRAY_BUFFER, new Float32Array(uv), g.STATIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.p); g.bufferData(g.ARRAY_BUFFER, this.verts, g.DYNAMIC_DRAW);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.m); g.bufferData(g.ARRAY_BUFFER, this.mat, g.DYNAMIC_DRAW);
        this.arcProg = this.link(ARC_VERT, ARC_FRAG);
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
        const ch = spec.chains;
        this.cloths = Object.fromEntries(spec.cloths.map(c => [c.n, new Cloth(ch[c.n] as Chain, c.points, c.stiff, c.drag, c.wind, c.keep ? 0.22 : 0, c.down ?? false, (c.limit ?? 180) * RAD)]));
        for (let i = 0; i < 360; i++) this.step(1 / 90);          // 布が落ち着いた所から始める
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
        const idle = { ...b };
        for (const [k, [now, late, shift]] of Object.entries(this.spec.sway) as [keyof Pose, [number, number, number]][]) idle[k] += now * br + late * br2 + shift * sw;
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
        for (const s of m.steps ?? []) out[s.foot] -= s.up * Math.sin(Math.PI * clamp((this.mt - s.t[0]) / (s.t[1] - s.t[0]), 0, 1));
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
        const head = bend(ch("head"), neck, headAng, []);
        const legs: Record<string, Curve> = {
            "leg-front": leg(ch("leg-front"), onHip(ch("leg-front").a), [ch("leg-front").b[0] + p.ffx, ch("leg-front").b[1] + p.ffy], p.ffa),
            "leg-back": leg(ch("leg-back"), onHip(ch("leg-back").a), [ch("leg-back").b[0] + p.bfx, ch("leg-back").b[1] + p.bfy], p.bfa),
        };
        const cl = this.cloths;
        sp.cloths.forEach((c, i) =>
        {
            const a = ch(c.n).a, t = this.time + (c.late ?? i * 0.7), push = c.push ? (legs[c.push[0]]?.ang[0] ?? 0) * c.push[1] : 0;
            if (c.from === "head") cl[c.n]?.step(dt, warp(head, a[0], a[1]), headAng, t);
            else if (c.from === "hip") cl[c.n]?.step(dt, onHip(a), pel * 0.8, t, push);
            else cl[c.n]?.step(dt, side(a, p.twist * 6), top * 0.5, t);
        });
        // 腕の角度は、真下を 0 として数える（もとの絵で腕が開いていても、同じ数値で同じ姿勢になる）
        const joint = (n: string, [up, down]: [number, number], a: number, e: number): Curve =>
        {
            const c = ch(n);
            return bend(c, side(c.a, p.twist * (p.twist > 0 ? up : down)), top * 0.5 + a * RAD - upper(c), [e * RAD - lower(c) + upper(c)]);
        };
        const [bu, bd] = sp.turn.back, curves: Record<string, Curve> = { ...legs, torso, head, "arm-front": joint("arm-front", sp.turn.front, p.af, p.afe), "arm-back": joint("arm-back", [-bu, -bd], p.ab, p.abe) };
        for (const n of Object.keys(cl)) curves[n] = (cl[n] as Cloth).curve();
        const sole = (n: string, [x, y]: V, dx: number, dy: number): [number, number, number] => [ch(n).b[0] + dx + x, ch(n).b[1] + y, Math.max(0, -dy)];
        this.feet = [sole("leg-front", sp.soles.ff, p.ffx, p.ffy), sole("leg-back", sp.soles.bf, p.bfx, p.bfy)];
        curves.pelvis = bend(ch("pelvis"), onHip(ch("pelvis").a), pel * 0.6, []);
        curves.belt = bend(ch("belt"), onHip(ch("belt").a), pel + lean * 0.12, []);
        /** 部品の先に付く部品。向き（真下が 0）で回す */
        const link = (n: string, on: Curve, dir: number): void => { const c = ch(n); curves[n] = bend(c, warp(on, c.a[0], c.a[1]), dir - upper(c), []); };
        for (const [hand, arm, k] of [["hand-front", "arm-front", p.kf], ["hand-back", "arm-back", p.kb]] as const)
        {
            const a = curves[arm] as Curve;
            link(hand, a, (a.ang[SAMPLES] as number) + upper(a.c) + k * RAD);      // 手は小刀を握っているので、小刀の向きに合わせて、手首ごと回る
            const h = curves[hand] as Curve, cut = this.motion?.slash?.find(s => hand === "hand-" + s.hand && this.mt >= s.t[0] && this.mt <= s.t[1]);
            if (cut) this.arc.push({ a: [...h.pos[Math.round(SAMPLES * BLADE)] as V], b: [...h.pos[SAMPLES] as V], t: this.time, id: cut.t[0] });
        }
        // 印を結んでいる腕は、ひじが深く曲がっているので、二の腕・ひじから先・手を、別の絵にしてつなぐ
        curves["sign-upper"] = joint("sign-upper", [-bu, -bd], p.ab, 0);
        link("sign-fore", curves["sign-upper"], top * 0.5 + (p.ab + p.abe) * RAD);
        link("sign-hand", curves["sign-fore"] as Curve, top * 0.5 + (p.ab + p.abe + p.abw) * RAD);
        this.hidden = new Set(Object.entries(sp.show ?? {}).filter(([, on]) => !on(p)).map(([n]) => n));
        this.arc = this.arc.filter(q => this.time - q.t < ARC_SEC);
        for (const [n, to] of Object.entries(sp.same)) curves[n] = curves[to] as Curve;
        for (const [n, gain] of Object.entries(sp.fabric))
        {
            const mid = curves[n]?.pos[SAMPLES >> 1] as V, q = this.slack[n] ??= { o: [0, 0], v: [0, 0], was: null };
            for (const i of [0, 1] as const)
            {
                const speed = q.was ? clamp((mid[i] - q.was[i]) / dt, -900, 900) : 0, breeze = Math.sin(this.time * (1.9 + i * 0.6) + mid[1] * 0.05) * 0.55 * gain;
                q.v[i] += ((clamp(-speed * 0.014, -6, 6) * gain + breeze - q.o[i]) * 260 - q.v[i] * 15) * dt;
                q.o[i] += q.v[i] * dt;
            }
            q.was = [mid[0], mid[1]];
        }
        this.curves = curves;
    }

    /** いまの骨の形に合わせて、すべての頂点の位置と、シワの数値を決める。描く直前に1回だけ行う */
    private place(): void
    {
        const sp = this.spec, shut = this.time % 3.7 < BLINK_SEC || (this.time + 0.4) % 11.1 < BLINK_SEC;      // まばたき。ときどき2回続ける
        let i = 0, j = 0;
        this.parts.forEach((part, k) =>
        {
            const cv = this.curves[part.n] as Curve, cloth = sp.cloths.find(c => c.n === part.n), flutter = cloth?.flutter ?? 0, slack = this.slack[part.n], wrinkle = slack !== undefined || flutter > 0;
            const half = Math.max(8, Math.min(part.w, part.h) * 0.28), step = cv.len / SAMPLES, hide = this.hidden.has(part.n) || (part.n === "lids" && !shut);
            for (const [s, n] of this.grid[k] as V[])
            {
                const r: V = hide ? [-999, -999] : follow(cv, s, n), far = clamp(s / cv.len, 0, 1.1);
                let squeeze = 0, push = 0;
                if (flutter)
                {
                    const w = Math.sin(this.time * 6.2 - far * 5 + k * 1.7) * flutter * far;   // 布の先ほど細かくはためく
                    r[0] += w; r[1] += w * 0.5;
                    push = w * 0.35;
                }
                if (slack)
                {
                    // 服は、両端（肩・手首など）では体についたまま、間の布だけがふくらむ。中心線より、ふちの方がよく動く
                    const w = Math.sin(clamp(far, 0, 1) * Math.PI) * (0.35 + 0.65 * clamp(Math.abs(n) / half, 0, 1));
                    r[0] += slack.o[0] * w; r[1] += slack.o[1] * w;
                    const a = clamp(Math.round(s / step) - 4, 0, SAMPLES - 8), turn = ((cv.ang[a + 8] as number) - (cv.ang[a] as number)) / (step * 8);
                    squeeze = clamp(turn * n, 0, 1);                                             // 曲げた内側ほど、布が縮んでシワが寄る
                    push = (slack.o[0] + slack.o[1] * 0.6) * w;
                }
                this.verts[i++] = r[0]; this.verts[i++] = r[1];
                this.mat[j++] = wrinkle ? s : -9999; this.mat[j++] = n; this.mat[j++] = squeeze; this.mat[j++] = push;
            }
        });
    }

    draw(): void
    {
        const g = this.gl, m = this.motion, part = this.parts[0] as PartImage;
        this.place();
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf.m); g.bufferSubData(g.ARRAY_BUFFER, 0, this.mat);
        const use = (pr: WebGLProgram): void =>
        {
            g.useProgram(pr);
            this.attr(pr, "q", this.buf.q, 2);
            if (pr === this.prog) this.attr(pr, "m", this.buf.m, 4);
            this.attr(pr, "p", this.buf.p, 2);
            g.uniform4fv(g.getUniformLocation(pr, "view"), this.view);
        };
        const pass = (verts: Float32Array, tex: number): void =>
        {
            g.bindBuffer(g.ARRAY_BUFFER, this.buf.p); g.bufferSubData(g.ARRAY_BUFFER, 0, verts);
            g.bindTexture(g.TEXTURE_2D, this.tex[tex] as WebGLTexture);
            g.drawElements(g.TRIANGLES, this.index, g.UNSIGNED_SHORT, 0);
        };
        const glow = (verts: Float32Array, alpha: number): void => { g.uniform1f(g.getUniformLocation(this.plain, "alpha"), alpha); pass(verts, 1); };
        use(this.plain);
        if (m?.ghost && this.mt >= m.ghost[0] && this.mt <= m.ghost[1]) this.trail.forEach((v, i) => glow(v, 0.13 * (i + 1) / this.trail.length));
        const lit = this.relight.begin();
        if (!lit) glow(this.verts, 0.8);                 // ふちの光は、黒い画面で見えやすくするため。背景の光が当たるときは要らない
        use(this.prog);
        g.uniform1f(g.getUniformLocation(this.prog, "t"), this.time);
        g.uniform2f(g.getUniformLocation(this.prog, "px"), (part.uv[2] as number) / part.w, (part.uv[3] as number) / part.h);      // 絵の座標1あたりの、画像の中での長さ
        pass(this.verts, 0);
        if (lit) this.relight.end();
        this.drawArcs();
        this.trail.push(this.verts.slice());
        if (this.trail.length > 4) this.trail.shift();
    }
}
