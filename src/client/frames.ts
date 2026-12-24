// コマ送りで動くキャラ。姿勢ごとに描いた絵を切りかえ、間は、体の傾き・沈み・残像・刃の軌跡でつなぐ。
// 座標は、絵の画素。原点は後ろ足の接地した所、x は右（敵の方）、y は下が＋。傾きと沈みは床の高さを動かさないので、足がすべらない

/** [まとめ画像の中の x, y, 幅, 高さ, 後ろ足の x, y] */
export type FrameBox = [number, number, number, number, number, number];
/** idle は、体を止めたまま、腕の絵だけを切りかえる待機（無いキャラは、息と布だけで動かす） */
export interface FrameSheet { size: number[]; frames: Record<string, number[]>; idle?: ArmIdle }

/** 1つの姿勢を見せる間。k＝傾き（＋で頭が敵の方へ）、s＝縦の伸び。[始まり, 終わり]。快く見えるよう、始めの move 秒で動ききる。
 *  ghost＝この姿勢に変わるときの残像の濃さ（0〜1。書かなければ1）。コマの間が細かい所は、薄くしないと残像が重なって見づらい */
export interface Shot { t: number; f: number; k: [number, number]; s: [number, number]; move: number; ghost?: number }
/** 刃や盾の軌跡。中心 c のまわりを、角度 a（度。0＝右、＋で時計回り）から a へ。r は外の半径 */
export interface Arc { t: number; grow: number; fade: number; c: [number, number]; a: [number, number]; r: [number, number]; thin: number; color: [number, number, number] }
/** 手を離れて飛ぶ物（コイン）。a から b へ、山なりに飛ぶ。up＝まっすぐ結んだ線から上がる高さ、turns＝その間に回る数。JSON から読むので、組の長さは決めない */
export interface Toss { t: number[]; a: number[]; b: number[]; up: number; turns: number }
/** 腕だけが動く待機。shots は [始まる秒, 腕の絵の名前]。腕の絵の最後の2つの数は、構えの絵の中の場所 */
export interface ArmIdle { len: number; shots: (string | number)[][]; toss: Toss }
/** 攻撃で飛ばす物。hand＝手の場所。way が go なら手から敵へ、back なら敵から手へ飛ぶ。r＝絵に対する大きさ、tail＝後ろに引く光の長さ（0〜1。飛んだ道のりに対する割合）、core＝光のまん中に重ねる白い筋の強さ（0〜1） */
export interface Fly { t: [number, number]; hand: [number, number]; way: "go" | "back"; up: number; turns: number; r: number; tail: number; core?: number; color: [number, number, number] }
/** 星形の光。c＝場所（書かなければ、敵に当たった所）、r＝とがった先までの長さ、glow＝まん中の丸い光の半径、ring＝広がる輪の、最後の半径 */
export interface Spark { t: number; fade: number; c?: [number, number]; r: number; glow?: number; ring?: number; color: [number, number, number] }
/** 体から離れて飛ぶ物（帽子）。sprite＝絵の名前、a から b へ、bow だけふくらんで飛ぶ、turn＝向き（度。＋で時計回り）の始めと終わり */
export interface Prop { t: [number, number]; sprite: string; a: [number, number]; b: [number, number]; bow: [number, number]; turn: [number, number] }
/** aim＝敵に当たる場所。戦闘画面からねらった敵の場所が渡されたら、そちらを使う */
export interface FrameMotion { len: number; hit: number; shots: Shot[]; arcs: Arc[]; flies?: Fly[]; sparks?: Spark[]; props?: Prop[]; aim?: [number, number] }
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
    private aim: [number, number] = [0, 0];
    private frame: number;
    private k = 0;
    private s = 1;
    private calmness = 1;                 // 1＝待機（息と布が動く）、0＝攻撃中
    private ghosts: { f: number; k: number; s: number; left: number; power: number }[] = [];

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

    play(name: string, aim?: [number, number]): void
    {
        const m = this.spec.motions[name];
        if (!m) return;
        this.motion = m; this.aim = aim ?? m.aim ?? [0, 0]; this.now = 0; this.idleAt = 0; this.busy = true;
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
        if (shot.f !== this.frame) { this.ghosts.push({ f: this.frame, k: this.k, s: this.s, left: GHOST_SEC, power: shot.ghost ?? 1 }); this.frame = shot.f; }
        this.k = shot.k[0] + (shot.k[1] - shot.k[0]) * e;
        this.s = shot.s[0] + (shot.s[1] - shot.s[0]) * e;
        if (this.now >= m.len) { this.motion = null; this.busy = false; this.k = 0; this.s = 1; this.frame = this.spec.stance; }
    }

    draw(): void
    {
        const g = this.gl;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        for (const h of this.ghosts) this.pose(h.f, h.k, h.s, h.left / GHOST_SEC * GHOST_MAX * h.power, true);
        this.pose(this.frame, this.k, this.s, 1, false);
        if (!this.motion && this.sheet.idle) this.toss(this.sheet.idle.toss, this.idleAt);
        for (const a of this.motion?.arcs ?? []) this.arc(a, this.now - a.t);
        for (const f of this.motion?.flies ?? []) { const o = { ...f, a: f.way === "go" ? f.hand : this.aim, b: f.way === "go" ? this.aim : f.hand }; this.tail(o, this.now); this.toss(o, this.now, f.r); }
        for (const p of this.motion?.props ?? []) this.prop(p, this.now);
        for (const p of this.motion?.sparks ?? []) this.spark(p, this.now - p.t);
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

    private toss(o: Toss, t: number, size = 1): void
    {
        const box = this.sheet.frames.coin as FrameBox | undefined;
        const [t0, t1] = o.t as [number, number], [ax, ay] = o.a as [number, number], [bx, by] = o.b as [number, number];
        if (!box || t < t0 || t >= t1) return;
        const u = (t - t0) / (t1 - t0), [x, y, w, h] = box;
        const px = ax + (bx - ax) * u, py = ay + (by - ay) * u - 4 * o.up * u * (1 - u) + this.spec.breath * this.calmness * this.exhale();     // 手が息で上下する分、コインも合わせる
        const thin = Math.max(0.16, Math.abs(Math.cos(u * o.turns * Math.PI * 2)));      // 回って見えるよう、横幅を変える。真横を向いても消えないだけ残す
        this.still(x, y, w, h);
        const v: number[] = [];
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) v.push(px + (a - 0.5) * w * thin * size, py + (b - 0.5) * h * size, a, b, 0, 0, 0, 0);
        this.strip(v);
    }

    private prop(p: Prop, t: number): void
    {
        const box = this.sheet.frames[p.sprite] as FrameBox | undefined;
        if (!box || t < p.t[0] || t >= p.t[1]) return;
        const u = (t - p.t[0]) / (p.t[1] - p.t[0]), [x, y, w, h, ox, oy] = box, arch = 4 * u * (1 - u), q = (p.turn[0] + (p.turn[1] - p.turn[0]) * u) * Math.PI / 180, c = Math.cos(q), s = Math.sin(q);
        const px = p.a[0] + (p.b[0] - p.a[0]) * u + p.bow[0] * arch, py = p.a[1] + (p.b[1] - p.a[1]) * u + p.bow[1] * arch;
        this.still(x, y, w, h);
        const v: number[] = [];
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const X = a * w - ox, Y = b * h - oy; v.push(px + X * c - Y * s, py + X * s + Y * c, a, b, 0, 0, 0, 0); }
        this.strip(v);
    }

    /** 息や布で動かさずに、絵をそのまま描く用意 */
    private still(x: number, y: number, w: number, h: number): void
    {
        const g = this.gl;
        g.uniform4f(this.at.box ?? null, x, y, w, h);
        g.uniform4f(this.at.cloth ?? null, 0, 0, 0, 0); g.uniform4f(this.at.live ?? null, 0, 0, 0, 0); g.uniform4f(this.at.tint ?? null, 0, 0, 0, 0); g.uniform1f(this.at.fade ?? null, 1);
    }

    /** 飛ぶ物の後ろの光。速い物は1こまで大きく進むので、光が無いと、どこから来たか分からない */
    private tail(o: Fly & Toss, t: number): void
    {
        const [t0, t1] = o.t as [number, number], [ax, ay] = o.a as [number, number], [bx, by] = o.b as [number, number], n = 24;
        if (t < t0 || t > t1 + 0.08) return;                  // 当たったあとも、すぐには消さない
        const beam = (wide: number, color: [number, number, number], bright: number): void =>
        {
            const v: number[] = [];
            for (let i = 0; i <= n; i++)
            {
                const q = i / n, u = u0 + (u1 - u0) * q, [x, y] = at(u), [x2, y2] = at(u + 0.01), l = Math.hypot(x2 - x, y2 - y) || 1, w = wide * o.r * q, nx = -(y2 - y) / l * w, ny = (x2 - x) / l * w;
                v.push(x + nx, y + ny, -1, 0, ...color, q * q * power * bright, x - nx, y - ny, -1, 0, ...color, q * q * power * bright);
            }
            const [x, y] = at(u1), [x0, y0] = at(u1 - 0.01), l = Math.hypot(x - x0, y - y0) || 1, dx = (x - x0) / l * wide * o.r, dy = (y - y0) / l * wide * o.r;
            for (let i = 1; i <= 6; i++)                     // 先を丸くする（四角く切れて見えるため）
            {
                const c = Math.cos(i / 6 * Math.PI / 2), f = Math.sin(i / 6 * Math.PI / 2);
                v.push(x + dx * f - dy * c, y + dy * f + dx * c, -1, 0, ...color, power * bright, x + dx * f + dy * c, y + dy * f - dx * c, -1, 0, ...color, power * bright);
            }
            this.strip(v);
        };
        const u1 = Math.min(1, (t - t0) / (t1 - t0)), u0 = Math.max(0, u1 - o.tail), power = 1 - Math.max(0, t - t1) / 0.08, at = (u: number): [number, number] => [ax + (bx - ax) * u, ay + (by - ay) * u - 4 * o.up * u * (1 - u)];
        beam(9, o.color, 1);
        if (o.core) beam(3.5, [1, 1, 1], o.core);
    }

    private spark(p: Spark, t: number): void
    {
        if (t < 0 || t > p.fade) return;
        const u = t / p.fade, power = (1 - u) ** 2, grow = 0.55 + 0.45 * (1 - (1 - u) ** 4), [x, y] = p.c ?? this.aim, steps = 32;
        const disc = (r0: number, r1: number, a0: number, a1: number): void =>      // 輪。内がわの半径 r0・明るさ a0 から、外がわの r1・a1 へ
        {
            const v: number[] = [];
            for (let i = 0; i <= steps; i++) { const q = i / steps * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); v.push(x + c * r0, y + s * r0, -1, 0, ...p.color, a0, x + c * r1, y + s * r1, -1, 0, ...p.color, a1); }
            this.strip(v);
        };
        if (p.glow) disc(0, p.glow * grow, power * 0.9, 0);
        if (p.ring) { const r = p.ring * (1 - (1 - u) ** 3), w = p.ring * 0.16 * (1 - u); disc(Math.max(0, r - w), r, 0, power * 0.9); disc(r, r + w * 0.4, power * 0.9, 0); }
        for (let i = 0; i < 8; i++)                          // とがった光を8本。1本おきに短くする
        {
            const q = (i * 45 + 12) * Math.PI / 180, r = p.r * grow * (i % 2 ? 0.55 : 1), c = Math.cos(q), s = Math.sin(q), w = p.r * 0.09 * power;
            this.strip([x - s * w, y + c * w, -1, 0, ...p.color, power, x + s * w, y - c * w, -1, 0, ...p.color, power, x + c * r, y + s * r, -1, 0, ...p.color, 0]);
        }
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

/** ジャック：体は息だけ、手はコインを軽くはじいて受ける（ユーザーが決めた。絵と時刻は Tools/pose-guides/jack-moves/src/build-hand.py が作る）。
 *  攻撃は、コインを指ではじいて撃ち、帽子に手をやり、戻ってきたコインを受ける（ユーザーが選んだ動き）。24コマ（Muse の絵3枚。切り抜きと直しは Tools/pose-guides/jack-attack/src/attack_art.py）。絵の番号は、100＋時間の順の番号（1〜24）。
 *  コインは、ねらった敵へ飛ぶ（場所は app.ts の foeSpot）。敵の並びを変えたら、枠の広さ（hero.ts の view・style.css）もいっしょに直す */
export const JACK: FrameSpec = {
    stance: 1, ghost: [0.62, 0.78, 0.4], breath: 6, chest: { k: 0.025, x: 110 }, sway: null,     // 息は（変更前 2。小さくて見えなかった）。すそは別に揺らさない
    motions: {
        attack: {
            len: 1.4, hit: 0.33, aim: [1130, -240],
            shots: [
                { t: 0, f: 1, k: [0, -0.01], s: [1, 1], move: 0.03, ghost: 0 },
                { t: 0.033, f: 101, k: [-0.01, -0.02], s: [1, 0.997], move: 0.04, ghost: 0.2 },
                { t: 0.075, f: 102, k: [-0.02, -0.025], s: [1, 0.993], move: 0.04, ghost: 0.2 },      // 引き：足を上げ、手を引く
                { t: 0.115, f: 103, k: [-0.02, -0.015], s: [1, 0.997], move: 0.035, ghost: 0.2 },
                { t: 0.15, f: 104, k: [-0.015, 0], s: [1, 1], move: 0.035, ghost: 0.3 },      // 踏み出す
                { t: 0.185, f: 105, k: [-0.02, 0.01], s: [1.01, 0.995], move: 0.05, ghost: 0.6 },      // ねらい：大きく踏み込む
                { t: 0.232, f: 106, k: [0, 0.02], s: [1, 0.99], move: 0.04, ghost: 0.4 },      // 手を伸ばしきって、指ではじく
                { t: 0.27, f: 107, k: [0.03, 0], s: [0.985, 1], move: 0.06, ghost: 1 },      // はじいた直後
                { t: 0.33, f: 108, k: [0.01, -0.02], s: [0.99, 1.005], move: 0.1, ghost: 0.6 },      // 反動。手が上まで流れる
                { t: 0.433, f: 109, k: [-0.018, -0.015], s: [1.002, 1], move: 0.04, ghost: 0.2 },
                { t: 0.475, f: 110, k: [-0.015, -0.013], s: [1, 1], move: 0.03, ghost: 0.2 },      // 右手が帽子へ
                { t: 0.508, f: 111, k: [-0.013, -0.011], s: [1, 1], move: 0.03, ghost: 0.2 },
                { t: 0.542, f: 112, k: [-0.011, -0.008], s: [1, 1], move: 0.04, ghost: 0.2 },
                { t: 0.583, f: 113, k: [-0.008, -0.005], s: [1, 1], move: 0.05, ghost: 0.2 },
                { t: 0.64, f: 114, k: [-0.005, 0], s: [0.997, 1], move: 0.08, ghost: 0.2 },      // 帽子に手。少し止める
                { t: 0.735, f: 115, k: [0, 0], s: [1, 1], move: 0.03, ghost: 0.2 },      // 手を下ろす
                { t: 0.77, f: 116, k: [0, 0], s: [1, 1], move: 0.03, ghost: 0.3 },
                { t: 0.805, f: 117, k: [0, 0.002], s: [1, 1], move: 0.03, ghost: 0.2 },
                { t: 0.84, f: 118, k: [0.002, 0.005], s: [1, 1], move: 0.03, ghost: 0.2 },
                { t: 0.88, f: 119, k: [0.005, 0.005], s: [1, 1], move: 0.03, ghost: 0.2 },      // 足を引く
                { t: 0.92, f: 120, k: [0.005, 0.003], s: [1, 1], move: 0.03, ghost: 0.2 },      // 手のひらで待つ
                { t: 0.955, f: 121, k: [0.003, 0], s: [1, 1], move: 0.04, ghost: 0.2 },
                { t: 1, f: 122, k: [0, 0], s: [1.012, 0.995], move: 0.14, ghost: 0.4 },      // 受け止めて、少し沈む
                { t: 1.16, f: 123, k: [0, 0], s: [0.996, 1], move: 0.06, ghost: 0.3 },
                { t: 1.235, f: 124, k: [0, 0], s: [1, 1], move: 0.06, ghost: 0.2 },
                { t: 1.31, f: 1, k: [0, 0], s: [1, 1], move: 0.08, ghost: 0.2 },
            ],
            arcs: [],
            flies: [
                { t: [0.27, 0.33], hand: [243, -299], way: "go", up: 0, turns: 1, r: 2.6, tail: 0.9, core: 0.9, color: [1, 0.78, 0.28] },
                { t: [0.33, 1.0], hand: [161, -279], way: "back", up: 155, turns: 7, r: 1.2, tail: 0.10, color: [1, 0.82, 0.35] },
            ],
            sparks: [
                { t: 0.27, fade: 0.14, c: [243, -299], r: 95, glow: 45, color: [1, 0.86, 0.45] },          // はじいた指先
                { t: 0.33, fade: 0.36, r: 250, glow: 120, ring: 170, color: [1, 0.86, 0.45] },             // 当たった所
            ],
        },
        // 攻撃を受けて帽子が飛び、あわてて受け止める（ユーザーが選んだ動き）。今は、Muse の絵3枚のうち1枚目の8コマ。残りが届いたら、間を埋めて24コマにする。
        // 絵の番号は、200＋時間の順の番号（切り抜きは Tools/pose-guides/jack-moves/src/damage_art.py）。時刻は、同じ所の frames.json から 0.083 を引いたもの（敵の攻撃と同時に、のけぞり始めるため）
        damage: {
            len: 1.3, hit: 0.034,
            shots: [
                { t: 0, f: 1, k: [0, -0.02], s: [1, 1], move: 0.03, ghost: 0 },
                { t: 0.034, f: 202, k: [-0.02, -0.05], s: [1, 0.995], move: 0.06, ghost: 0.8 },      // 当たって、帽子が飛ぶ
                { t: 0.107, f: 204, k: [-0.03, -0.045], s: [0.995, 1], move: 0.1, ghost: 0.7 },      // のけぞる
                { t: 0.225, f: 207, k: [-0.03, -0.01], s: [1, 1], move: 0.08, ghost: 0.4 },          // 帽子が無いと気づく
                { t: 0.317, f: 209, k: [-0.01, 0.01], s: [0.995, 1.012], move: 0.26, ghost: 0.4 },   // 見上げて待つ
                { t: 0.597, f: 213, k: [0, 0], s: [1.015, 1], move: 0.12, ghost: 0.4 },              // 受け止める
                { t: 0.759, f: 215, k: [0, 0], s: [1.01, 1], move: 0.07, ghost: 0.3 },
                { t: 0.837, f: 217, k: [0.01, 0], s: [1.01, 0.99], move: 0.12, ghost: 0.3 },         // 深くかぶって、少し沈む
                { t: 1.0, f: 221, k: [0, 0], s: [0.99, 1], move: 0.12, ghost: 0.3 },
                { t: 1.2, f: 1, k: [0, 0], s: [0.995, 1], move: 0.1, ghost: 0.3 },
            ],
            arcs: [],
            props: [{ t: [0.034, 0.597], sprite: "hat", a: [24, -362], b: [11, -420], bow: [-62, -68], turn: [18, -360] }],
            sparks: [{ t: 0.02, fade: 0.22, c: [72, -352], r: 130, glow: 60, color: [1, 0.72, 0.5] }],
        },
    },
};
