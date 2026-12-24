// 絵を1枚ずつ切りかえて動くキャラ（ジャック）。コマの間は、体の傾き・沈み・残像でつなぎ、待機は、体の絵の後ろで、腕の絵だけを動かす。絵を部品に分けて間を計算するキャラ（ノア）は frames.ts
// 座標は、絵の画素。原点は後ろ足の接地した所、x は右（敵の方）、y は下が＋。傾きと沈みは床の高さを動かさないので、足がすべらない

import { Relight } from "./relight";

/** [まとめ画像の中の x, y, 幅, 高さ, 後ろ足の x, y] */
export type FrameBox = [number, number, number, number, number, number];
/** idle は、体を止めたまま、腕の絵だけを切りかえる待機。feet は、絵ごとの足の裏の場所 [後ろ足の x, 前の足の x, 前の足の y] */
export interface FlipSheet { size: number[]; frames: Record<string, number[]>; feet: Record<string, number[]>; idle: ArmIdle }

/** 1つの姿勢を見せる間。k＝傾き（＋で頭が敵の方へ）、s＝縦の伸び。[始まり, 終わり]。快く見えるよう、始めの move 秒で動ききる。
 *  ghost＝この姿勢に変わるときの残像の濃さ（0〜1。書かなければ1）。コマの間が細かい所は、薄くしないと残像が重なって見づらい */
export interface Shot { t: number; f: number; k: [number, number]; s: [number, number]; move: number; ghost?: number }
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
export interface FlipMotion { len: number; hit: number; shots: Shot[]; flies?: Fly[]; sparks?: Spark[]; props?: Prop[]; aim?: [number, number] }
export interface FlipSpec
{
    stance: number;                       // 構えの絵の番号
    ghost: [number, number, number];      // 残像の色
    breath: number;                       // 息で頭が動く大きさ
    chest: { k: number; x: number };      // 息をはいたとき、胸が細くなる割合と、体のまん中の x（構えの絵の中の座標）
    motions: Record<string, FlipMotion>;
}

const BREATH_SEC = 3.4, GHOST_SEC = 0.14, GHOST_MAX = 0.42;
const HOLD_BREATH = 12, BREATHE = 2;              // 動き始めに息を止める速さと、終わって息に戻る速さ（1秒あたり）
const COIN_THIN = 0.16;                           // 回るコインが真横を向いたときの幅。0にすると、一瞬消えて見える
const TAIL_FADE = 0.08, TAIL_WIDE = 9, CORE_WIDE = 3.5;      // 飛ぶコインの光：当たってから消えるまでの秒数、太さ、まん中の白い筋の太さ
const TRIM = 0.35;                                // 絵に焼きこんだ、うすい光のふち。背景の光を当てるときは落とす（hero.ts の1枚絵と同じ値）
const HEAD = -390, SOLE = 0, FRONT = -9;          // 頭のてっぺんと足の裏の高さ（光の当て方に使う）と、床に着いている前の足の高さ（奥にあるので、少し上）

const VERT = `attribute vec4 p;attribute vec4 c;uniform vec4 view;varying vec2 u;varying vec4 col;
void main(){u=p.zw;col=c;gl_Position=vec4((p.x-view.x)/view.z*2.-1.,1.-(p.y-view.y)/view.w*2.,0.,1.);}`;
// box＝今の絵の範囲。live＝息（縦）・息（胸の幅）の強さと、体のまん中の x。残像は、絵の形を1色で塗る（tint.a）
const FRAG = `precision highp float;varying vec2 u;varying vec4 col;
uniform sampler2D tex;uniform vec2 size;uniform vec4 box;uniform vec3 live;uniform vec4 tint;uniform float fade;
void main(){
  if(u.x<0.){gl_FragColor=vec4(col.rgb*col.a,col.a*.35);return;}
  vec2 q=u*box.zw;
  q.y+=live.x*(1.-smoothstep(.12,.85,u.y));
  q.x+=live.y*(q.x-live.z)*exp(-60.*(u.y-.33)*(u.y-.33));
  if(q.x<0.||q.y<0.||q.x>box.z||q.y>box.w)discard;
  vec4 t=texture2D(tex,(box.xy+q)/size);
  gl_FragColor=mix(t,vec4(tint.rgb*t.a,t.a),tint.a)*fade;
}`;

export class FlipHero
{
    busy = false;
    private readonly gl: WebGLRenderingContext;
    private readonly at: Record<string, WebGLUniformLocation | null> = {};
    private readonly prog: WebGLProgram;
    private readonly tex: WebGLTexture | null;
    private readonly buf: WebGLBuffer | null;
    private readonly loc: [number, number];
    private readonly relight: Relight;    // 背景の光を当てる
    /** 足の裏の場所（右・下が＋）と、床からの高さ。足もとの影を付けるために使う */
    feet: [number, number, number][] = [];
    private time = 0;
    private now = 0;
    private idleAt = 0;                   // 待機のくり返しの中の秒
    private motion: FlipMotion | null = null;
    private aim: [number, number] = [0, 0];
    private frame: number;
    private k = 0;
    private s = 1;
    private calmness = 1;                 // 1＝待機（息をする）、0＝攻撃中
    private ghosts: { f: number; k: number; s: number; left: number; power: number }[] = [];

    constructor(readonly canvas: HTMLCanvasElement, private readonly spec: FlipSpec, private readonly sheet: FlipSheet, image: HTMLImageElement, view: [number, number, number, number])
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
        this.prog = pr; this.buf = g.createBuffer(); this.tex = g.createTexture();
        this.loc = [g.getAttribLocation(pr, "p"), g.getAttribLocation(pr, "c")];
        this.relight = new Relight(g, () => canvas.offsetWidth, [(HEAD - view[1]) / view[3], (SOLE - view[1]) / view[3]], TRIM);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        this.ready();
        for (const [key, val] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, key, val);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        for (const n of ["view", "size", "box", "live", "tint", "fade"]) this.at[n] = g.getUniformLocation(pr, n);
        g.uniform4f(this.at.view ?? null, ...view);
        g.uniform2f(this.at.size ?? null, sheet.size[0] as number, sheet.size[1] as number);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        this.stand();
    }

    /** この絵を描く用意。光を当てたあとは、設定が変わっているので、もう一度呼ぶ */
    private ready(): void
    {
        const g = this.gl;
        g.useProgram(this.prog); g.bindTexture(g.TEXTURE_2D, this.tex); g.bindBuffer(g.ARRAY_BUFFER, this.buf);
        this.loc.forEach((n, i) => { g.enableVertexAttribArray(n); g.vertexAttribPointer(n, 4, g.FLOAT, false, 32, i * 16); });
    }

    private stand(): void
    {
        const [back, front, y] = this.sheet.feet[this.frame] as [number, number, number];
        this.feet = [[back, SOLE, 0], [front, Math.max(FRONT, y), Math.max(0, FRONT - y)]];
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
        this.calmness = m ? Math.max(0, this.calmness - dt * HOLD_BREATH) : Math.min(1, this.calmness + dt * BREATHE);
        if (!m) { this.idleAt = (this.idleAt + dt) % this.sheet.idle.len; return; }
        this.now += dt;
        const shot = m.shots.reduce((a, b) => b.t <= this.now ? b : a), e = 1 - (1 - Math.min(1, (this.now - shot.t) / shot.move)) ** 3;
        if (shot.f !== this.frame) { this.ghosts.push({ f: this.frame, k: this.k, s: this.s, left: GHOST_SEC, power: shot.ghost ?? 1 }); this.frame = shot.f; }
        this.k = shot.k[0] + (shot.k[1] - shot.k[0]) * e;
        this.s = shot.s[0] + (shot.s[1] - shot.s[0]) * e;
        if (this.now >= m.len) { this.motion = null; this.busy = false; this.k = 0; this.s = 1; this.frame = this.spec.stance; }
        this.stand();
    }

    draw(): void
    {
        const g = this.gl;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        for (const h of this.ghosts) this.pose(h.f, h.k, h.s, h.left / GHOST_SEC * GHOST_MAX * h.power, true);
        const lit = this.relight.begin();                    // 光を当てるのは、体と、手や頭から離れた物だけ。残像と、飛ばすコインの光は、もとの明るさで見せる
        this.pose(this.frame, this.k, this.s, 1, false);
        if (!this.motion) this.toss(this.sheet.idle.toss, this.idleAt);
        for (const p of this.motion?.props ?? []) this.prop(p, this.now);
        if (lit) { this.relight.end(); this.ready(); }
        for (const f of this.motion?.flies ?? []) { const o = { ...f, a: f.way === "go" ? f.hand : this.aim, b: f.way === "go" ? this.aim : f.hand }; this.tail(o, this.now); this.toss(o, this.now, f.r); }
        for (const p of this.motion?.sparks ?? []) this.spark(p, this.now - p.t);
    }

    /** 息。0＝吸いきった（絵のまま）、1＝はききった */
    private exhale(): number { return 0.5 - 0.5 * Math.cos(this.time * 6.2832 / BREATH_SEC); }

    private pose(f: number, k: number, s: number, fade: number, ghost: boolean): void
    {
        const g = this.gl, [x, y, w, h, ox, oy] = this.sheet.frames[f] as FrameBox, idle = f === this.spec.stance && !ghost ? this.calmness : 0;
        g.uniform4f(this.at.box ?? null, x, y, w, h);
        const out = idle * this.exhale(), c = this.spec.chest;
        g.uniform3f(this.at.live ?? null, -this.spec.breath * out, c.k * out, c.x);
        g.uniform4f(this.at.tint ?? null, ...this.spec.ghost, ghost ? 0.7 : 0);
        g.uniform1f(this.at.fade ?? null, fade);
        if (f === this.spec.stance) { this.arm(this.sheet.idle, [x, y, w, h, ox, oy], k, s); g.uniform4f(this.at.box ?? null, x, y, w, h); }
        const v: number[] = [];
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const py = (b * h - oy) * s; v.push(a * w - ox - py * k, py, a, b, 0, 0, 0, 0); }
        this.strip(v);
    }

    /** 今の腕を、体の後ろに描く（ひじは、えりまきに少しかくれる）。息の計算を体と合わせるため、体と同じ大きさの枠の一部分として描く */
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
        const thin = Math.max(COIN_THIN, Math.abs(Math.cos(u * o.turns * Math.PI * 2)));      // 回って見えるよう、横幅を変える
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

    /** 息で動かさずに、絵をそのまま描く用意 */
    private still(x: number, y: number, w: number, h: number): void
    {
        const g = this.gl;
        g.uniform4f(this.at.box ?? null, x, y, w, h);
        g.uniform3f(this.at.live ?? null, 0, 0, 0); g.uniform4f(this.at.tint ?? null, 0, 0, 0, 0); g.uniform1f(this.at.fade ?? null, 1);
    }

    /** 飛ぶ物の後ろの光。速い物は1こまで大きく進むので、光が無いと、どこから来たか分からない */
    private tail(o: Fly & Toss, t: number): void
    {
        const [t0, t1] = o.t as [number, number], [ax, ay] = o.a as [number, number], [bx, by] = o.b as [number, number], n = 24;
        if (t < t0 || t > t1 + TAIL_FADE) return;                  // 当たったあとも、すぐには消さない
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
        const u1 = Math.min(1, (t - t0) / (t1 - t0)), u0 = Math.max(0, u1 - o.tail), power = 1 - Math.max(0, t - t1) / TAIL_FADE, at = (u: number): [number, number] => [ax + (bx - ax) * u, ay + (by - ay) * u - 4 * o.up * u * (1 - u)];
        beam(TAIL_WIDE, o.color, 1);
        if (o.core) beam(CORE_WIDE, [1, 1, 1], o.core);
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

    private strip(v: number[]): void
    {
        const g = this.gl;
        g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW);
        g.drawArrays(g.TRIANGLE_STRIP, 0, v.length / 8);
    }
}

/** ジャック：体は息だけ、手はコインを軽くはじいて受ける（ユーザーが決めた。絵と時刻は Tools/pose-guides/jack-moves/src/build-hand.py が作る）。
 *  攻撃は、コインを指ではじいて撃ち、帽子に手をやり、戻ってきたコインを受ける（ユーザーが選んだ動き）。24コマ（Muse の絵3枚。切り抜きと直しは Tools/pose-guides/jack-attack/src/attack_art.py）。絵の番号は、100＋時間の順の番号（1〜24）。
 *  コインは、ねらった敵へ飛ぶ（場所は app.ts の foeSpot）。敵の並びを変えたら、枠の広さ（hero.ts の view・style.css）もいっしょに直す */
export const JACK: FlipSpec = {
    stance: 1, ghost: [0.62, 0.78, 0.4], breath: 6, chest: { k: 0.025, x: 120 },     // 息は（変更前 2。小さくて見えなかった）。すそは別に揺らさない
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
            flies: [
                { t: [0.27, 0.33], hand: [222, -299], way: "go", up: 0, turns: 1, r: 2.6, tail: 0.9, core: 0.9, color: [1, 0.78, 0.28] },      // 大きく、光を強く（ユーザーが決めた。変更前 r 1.5、tail 0.75、白い筋なし）
                { t: [0.33, 1.0], hand: [140, -279], way: "back", up: 155, turns: 7, r: 1.2, tail: 0.10, color: [1, 0.82, 0.35] },
            ],
            sparks: [
                { t: 0.27, fade: 0.14, c: [222, -299], r: 95, glow: 45, color: [1, 0.86, 0.45] },          // はじいた指先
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
            props: [{ t: [0.034, 0.597], sprite: "hat", a: [28, -362], b: [15, -420], bow: [-62, -68], turn: [18, -360] }],
            sparks: [{ t: 0.02, fade: 0.22, c: [72, -352], r: 130, glow: 60, color: [1, 0.72, 0.5] }],
        },
    },
};
