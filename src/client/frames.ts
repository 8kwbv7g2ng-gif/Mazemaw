// コマ送りで動くキャラ。姿勢ごとに描いた絵を切りかえ、間は、体の傾き・沈み・残像・刃の軌跡でつなぐ。
// 座標は、絵の画素。原点は後ろ足の接地した所、x は右（敵の方）、y は下が＋。傾きと沈みは床の高さを動かさないので、足がすべらない

/** [まとめ画像の中の x, y, 幅, 高さ, 後ろ足の x, y] */
export type FrameBox = [number, number, number, number, number, number];
/** idle は、体を止めたまま、腕の絵だけを切りかえる待機（無いキャラは、息と布だけで動かす） */
export interface FrameSheet { size: number[]; frames: Record<string, number[]>; idle?: ArmIdle }

/** 1つの姿勢を見せる間。k＝傾き（＋で頭が敵の方へ）、s＝縦の伸び。[始まり, 終わり]。快く見えるよう、始めの move 秒で動ききる */
export interface Shot { t: number; f: number; k: [number, number]; s: [number, number]; move: number }
/** 刃や盾の軌跡。中心 c のまわりを、角度 a（度。0＝右、＋で時計回り）から a へ。r は外の半径 */
export interface Arc { t: number; grow: number; fade: number; c: [number, number]; a: [number, number]; r: [number, number]; thin: number; color: [number, number, number] }
/** 手を離れて飛ぶ物（コイン）。a から b へ、山なりに飛ぶ。up＝まっすぐ結んだ線から上がる高さ、turns＝その間に回る数。JSON から読むので、組の長さは決めない */
export interface Toss { t: number[]; a: number[]; b: number[]; up: number; turns: number }
/** 腕だけが動く待機。shots は [始まる秒, 腕の絵の名前]。腕の絵の最後の2つの数は、構えの絵の中の場所 */
export interface ArmIdle { len: number; shots: (string | number)[][]; toss: Toss }
export interface FrameMotion { len: number; hit: number; shots: Shot[]; arcs: Arc[] }
export interface FrameSpec
{
    stance: number;                       // 構えの絵の番号
    ghost: [number, number, number];      // 残像の色
    breath: number;                       // 息で頭が動く大きさ
    chest?: { k: number; x: number };     // 息をはいたとき、胸が細くなる割合と、体のまん中の x（構えの絵の中の座標）
    sway: { c: [number, number]; r: [number, number]; m: number } | null;   // 構えのとき揺れる布（構えの絵の中の座標）
    motions: Record<string, FrameMotion>;
}

const BREATH_SEC = 3.4, GHOST_SEC = 0.14, GHOST_MAX = 0.42, ARC_STEPS = 56;

const VERT = `attribute vec4 p;attribute vec4 c;uniform vec4 view;varying vec2 u;varying vec4 col;
void main(){u=p.zw;col=c;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}`;
// box＝今の絵の範囲。live＝息（縦）・布・息（胸の幅）の強さと、体のまん中の x。残像は、絵の形を1色で塗る（tint.a）
const FRAG = `precision highp float;varying vec2 u;varying vec4 col;
uniform sampler2D tex;uniform vec2 size;uniform vec4 box;uniform vec4 cloth;uniform vec4 live;uniform vec4 tint;uniform float fade;
void main(){
  if(u.x<0.){gl_FragColor=vec4(col.rgb*col.a,col.a*.35);return;}
  vec2 q=u*box.zw;
  q.y+=live.x*(1.-smoothstep(.12,.85,u.y));
  q.x+=live.z*(q.x-live.w)*exp(-60.*(u.y-.33)*(u.y-.33));
  if(cloth.z>0.){vec2 e=(q-cloth.xy)/cloth.zw;q.x-=live.y*(1.-smoothstep(.5,1.,length(e)))*clamp(e.y*.5+.5,0.,1.);}
  if(q.x<0.||q.y<0.||q.x>box.z||q.y>box.w)discard;
  vec4 t=texture2D(tex,(box.xy+q)/size);
  gl_FragColor=mix(t,vec4(tint.rgb*t.a,t.a),tint.a)*fade;
}`;

export class FrameHero
{
    busy = false;
    private readonly gl: WebGLRenderingContext;
    private readonly at: Record<string, WebGLUniformLocation | null> = {};
    private time = 0;
    private now = 0;
    private idleAt = 0;                   // 待機のくり返しの中の秒
    private motion: FrameMotion | null = null;
    private frame: number;
    private k = 0;
    private s = 1;
    private calmness = 1;                 // 1＝待機（息と布が動く）、0＝攻撃中
    private ghosts: { f: number; k: number; s: number; left: number }[] = [];

    constructor(readonly canvas: HTMLCanvasElement, private readonly spec: FrameSpec, private readonly sheet: FrameSheet, image: HTMLImageElement, view: [number, number, number, number])
    {
        this.frame = spec.stance;
        const g = canvas.getContext("webgl", { premultipliedAlpha: true }), pr = g?.createProgram() ?? null;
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
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
        for (const [i, name] of ["p", "c"].entries()) { const loc = g.getAttribLocation(pr, name); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 4, g.FLOAT, false, 32, i * 16); }
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        g.bindTexture(g.TEXTURE_2D, g.createTexture());
        for (const [key, val] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, key, val);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        for (const n of ["view", "size", "box", "cloth", "live", "tint", "fade"]) this.at[n] = g.getUniformLocation(pr, n);
        g.uniform4f(this.at.view ?? null, ...view);
        g.uniform2f(this.at.size ?? null, sheet.size[0] as number, sheet.size[1] as number);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    }

    play(name: string): void
    {
        const m = this.spec.motions[name];
        if (!m) return;
        this.motion = m; this.now = 0; this.idleAt = 0; this.busy = true;
    }

    step(dt: number): void
    {
        this.time += dt;
        for (const h of this.ghosts) h.left -= dt;
        this.ghosts = this.ghosts.filter(h => h.left > 0);
        const m = this.motion;
        this.calmness = m ? Math.max(0, this.calmness - dt * 12) : Math.min(1, this.calmness + dt * 2);
        if (!m) { this.idleAt = (this.idleAt + dt) % (this.sheet.idle?.len ?? 1); return; }
        this.now += dt;
        const shot = m.shots.reduce((a, b) => b.t <= this.now ? b : a), e = 1 - (1 - Math.min(1, (this.now - shot.t) / shot.move)) ** 3;
        if (shot.f !== this.frame) { this.ghosts.push({ f: this.frame, k: this.k, s: this.s, left: GHOST_SEC }); this.frame = shot.f; }
        this.k = shot.k[0] + (shot.k[1] - shot.k[0]) * e;
        this.s = shot.s[0] + (shot.s[1] - shot.s[0]) * e;
        if (this.now >= m.len) { this.motion = null; this.busy = false; this.k = 0; this.s = 1; this.frame = this.spec.stance; }
    }

    draw(): void
    {
        const g = this.gl;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        for (const h of this.ghosts) this.pose(h.f, h.k, h.s, h.left / GHOST_SEC * GHOST_MAX, true);
        this.pose(this.frame, this.k, this.s, 1, false);
        if (!this.motion && this.sheet.idle) this.toss(this.sheet.idle.toss, this.idleAt);
        for (const a of this.motion?.arcs ?? []) this.arc(a, this.now - a.t);
    }

    /** 息。0＝吸いきった（絵のまま）、1＝はききった */
    private exhale(): number { return 0.5 - 0.5 * Math.cos(this.time * 6.2832 / BREATH_SEC); }

    private pose(f: number, k: number, s: number, fade: number, ghost: boolean): void
    {
        const g = this.gl, [x, y, w, h, ox, oy] = this.sheet.frames[f] as FrameBox, z = this.spec.sway, idle = f === this.spec.stance && !ghost ? this.calmness : 0;
        g.uniform4f(this.at.box ?? null, x, y, w, h);
        if (z && idle) g.uniform4f(this.at.cloth ?? null, ...z.c, ...z.r); else g.uniform4f(this.at.cloth ?? null, 0, 0, 0, 0);
        const out = idle * this.exhale(), c = this.spec.chest;
        g.uniform4f(this.at.live ?? null, -this.spec.breath * out, (z?.m ?? 0) * idle * Math.sin(this.time * 2.2), (c?.k ?? 0) * out, c?.x ?? 0);
        g.uniform4f(this.at.tint ?? null, ...this.spec.ghost, ghost ? 0.7 : 0);
        g.uniform1f(this.at.fade ?? null, fade);
        const v: number[] = [];
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const py = (b * h - oy) * s; v.push(a * w - ox - py * k, py, a, b, 0, 0, 0, 0); }
        this.strip(v);
        if (f === this.spec.stance && this.sheet.idle) this.arm(this.sheet.idle, [x, y, w, h, ox, oy], k, s);
    }

    /** 構えの体に、今の腕を重ねる。息の計算を体と合わせるため、体と同じ大きさの枠の一部分として描く */
    private arm(d: ArmIdle, [, , w, h, ox, oy]: FrameBox, k: number, s: number): void
    {
        const shot = d.shots.reduce((a, b) => (b[0] as number) <= this.idleAt ? b : a), [x, y, aw, ah, ax, ay] = this.sheet.frames[shot[1] as string] as FrameBox, g = this.gl;
        g.uniform4f(this.at.box ?? null, x - ax, y - ay, w, h);
        const v: number[] = [];
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const px = ax + i * aw, py = (ay + j * ah - oy) * s; v.push(px - ox - py * k, py, px / w, (ay + j * ah) / h, 0, 0, 0, 0); }
        this.strip(v);
    }

    private toss(o: Toss, t: number): void
    {
        const box = this.sheet.frames.coin as FrameBox | undefined;
        const [t0, t1] = o.t as [number, number], [ax, ay] = o.a as [number, number], [bx, by] = o.b as [number, number];
        if (!box || t < t0 || t >= t1) return;
        const g = this.gl, u = (t - t0) / (t1 - t0), [x, y, w, h] = box;
        const px = ax + (bx - ax) * u, py = ay + (by - ay) * u - 4 * o.up * u * (1 - u) + this.spec.breath * this.calmness * this.exhale();     // 手が息で上下する分、コインも合わせる
        const thin = Math.max(0.16, Math.abs(Math.cos(u * o.turns * Math.PI * 2)));      // 回って見えるよう、横幅を変える。真横を向いても消えないだけ残す
        g.uniform4f(this.at.box ?? null, x, y, w, h);
        g.uniform4f(this.at.cloth ?? null, 0, 0, 0, 0); g.uniform4f(this.at.live ?? null, 0, 0, 0, 0); g.uniform4f(this.at.tint ?? null, 0, 0, 0, 0); g.uniform1f(this.at.fade ?? null, 1);
        const v: number[] = [];
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) v.push(px + (a - 0.5) * w * thin, py + (b - 0.5) * h, a, b, 0, 0, 0, 0);
        this.strip(v);
    }

    private arc(a: Arc, t: number): void
    {
        if (t < 0 || t > a.grow + a.fade) return;
        const grow = Math.min(1, t / a.grow), power = 1 - Math.max(0, t - a.grow) / a.fade, v: number[] = [];
        for (let i = 0; i <= ARC_STEPS; i++)
        {
            const n = i / ARC_STEPS, q = (a.a[0] + (a.a[1] - a.a[0]) * grow * n) * Math.PI / 180, r = a.r[0] + (a.r[1] - a.r[0]) * grow * n;
            const thick = a.thin * r * Math.sin(Math.PI * Math.min(1, n * 0.92 + 0.04)) * power, c = Math.cos(q), s = Math.sin(q), glow = power * n * 0.95;      // 先（新しい方）ほど明るい
            v.push(a.c[0] + c * r, a.c[1] + s * r, -1, 0, ...a.color, glow, a.c[0] + c * (r - thick), a.c[1] + s * (r - thick), -1, 0, ...a.color, 0);
        }
        this.strip(v);
    }

    private strip(v: number[]): void
    {
        const g = this.gl;
        g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW);
        g.drawArrays(g.TRIANGLE_STRIP, 0, v.length / 8);
    }
}

/** ノア：盾で殴って、斬り下ろす（ユーザーが選んだ動き。姿勢の見本は Tools/pose-guides/noa-attack/）。構えは、足が両方とも床に着いている8番 */
export const NOA: FrameSpec = {
    stance: 8, ghost: [0.43, 0.61, 1], breath: 5, sway: { c: [150, 250], r: [34, 62], m: 5 },
    motions: {
        attack: {
            len: 1.5, hit: 0.29,
            shots: [
                { t: 0, f: 8, k: [0, -0.13], s: [1, 0.94], move: 0.15 },             // ため：後ろへ引いて沈む
                { t: 0.15, f: 3, k: [-0.16, 0.02], s: [0.96, 1], move: 0.12 },       // 踏み出し
                { t: 0.26, f: 4, k: [-0.10, 0.07], s: [0.97, 1], move: 0.09 },       // 盾打ち
                { t: 0.50, f: 5, k: [0.10, -0.05], s: [0.94, 1.02], move: 0.14 },    // 振り上げ
                { t: 0.67, f: 6, k: [-0.05, 0.10], s: [1.03, 1], move: 0.07 },       // 振り下ろし
                { t: 0.74, f: 7, k: [-0.12, 0.04], s: [1.04, 0.98], move: 0.12 },    // 斬り。止めて見せる
                { t: 1.12, f: 8, k: [0.12, 0], s: [0.93, 1], move: 0.36 },           // 引いて構えに戻る
            ],
            arcs: [
                { t: 0.28, grow: 0.08, fade: 0.16, c: [215, -205], a: [-52, 58], r: [150, 175], thin: 0.12, color: [1, 0.86, 0.6] },     // 盾の衝撃
                { t: 0.70, grow: 0.07, fade: 0.24, c: [200, -300], a: [-100, 30], r: [262, 330], thin: 0.34, color: [0.82, 0.92, 1] },   // 剣の軌跡
            ],
        },
    },
};

/** ジャック：体は息だけ、手はコインを軽くはじいて受ける（ユーザーが決めた。絵と時刻は Tools/pose-guides/jack-moves/src/build-hand.py が作る）。攻撃などの絵は、まだ無い */
export const JACK: FrameSpec = {
    stance: 1, ghost: [0.62, 0.78, 0.4], breath: 6, chest: { k: 0.025, x: 105 }, sway: null,     // 息は（変更前 2。小さくて見えなかった）。すそは別に揺らさない
    motions: {},
};
