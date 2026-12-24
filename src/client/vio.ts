// ヴィオ。待機だけが動く：眼鏡に手をやって息をし、ときどき腰の地図を前に広げて確かめる（ユーザーが決めた。1周20秒）。攻撃などの絵は、まだ無い。
// 絵を部品（体・巻物・両腕・地図）に分け、目印の点に合わせて曲げながら重ねる。1コマずつの絵を持たないので軽く、画面の速さに合わせて、なめらかに動く。
// 部品の絵・目印・時刻は Tools/character-src/vio/idle_export.py が書き出す。動きの元は同じ場所の idle_rig.py の draw() なので、直すときはそちらを直して書き出す
// 座標は、書き出す前の絵の画素。x は右（敵の方）、y は下が＋。foot が後ろ足のかかと

import { add, bendTo, between, carry, clamp01, lerp, mix, smooth, swing, type P } from "./bend";
import { Relight } from "./relight";
import { vioPose, type Marks, type Span, type VioPose, type VioSheet } from "./viopose";

/** 部品を描く網。点ごとに [置く場所 x, y, もとの絵の中の場所 x, y] */
interface Net { v: Float32Array; nx: number; ny: number }
/** hide＝巻物と右腕の下に隠れる強さ、also＝同じ形のもう1枚の絵へ、どれだけ変わったか、bow＝首から上の傾き（度） */
interface Look { hide?: number; also?: [string, number]; bow?: number; fade?: number }

const CELL = 16;                                  // 網の細かさ（もとの絵の画素）
const EDGE = 45;                                  // 目印の外側に、どこまで絵があるか
const FEET: [number, number, number][] = [[52, 2, 0], [158, -12, 0]];      // 足の裏の場所（foot から）と、床からの高さ。足もとの影を置く
const HEAD = -905, SOLE = 0;                      // 頭のてっぺんと足の裏の高さ（光の当て方に使う）
const HAND_ON = 0.54, MAP_ON = 0.02, LIFT_ON = 0.74, HALF = 0.5;      // 次の絵に替える所。動きが速いので、重ねて透けさせず、一瞬で替える
const SHOULDER: P = [372, 322], ARM_WIDE = 20;    // 奥の肩の場所と、二の腕の太さの半分
const TRACE: P = [5, -1], TRACE_BY = [1, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0, 0];      // 読む所を左手がなぞる大きさと、腕の目印ごとの動く割合（ひじは動かさない）
const GLASSES: P = [-3, -5];                      // 眼鏡を上げるとき、指が動く大きさ

const VERT = `attribute vec4 p;uniform vec4 view;uniform vec2 foot;uniform float bow,size,rise;uniform vec4 live;uniform vec3 wave;varying vec2 s,at;
vec2 lean(vec2 q,float y){
  float t=bow*(1.-smoothstep(225.,300.,y)),c=cos(t),n=sin(t);vec2 o=vec2(336.,260.),d=q-o;
  return vec2(d.x*c-d.y*n,d.x*n+d.y*c)+o;
}
vec2 air(vec2 q){
  float x=(q.x-foot.x)/size,h=(foot.y-q.y)/size,c=(h-430.)/50.;
  float up=rise*wave.x*smoothstep(360.,500.,h)+live.y*wave.y*smoothstep(0.,110.,42.-x)*smoothstep(570.,600.,h);
  float side=live.x*wave.x*exp(-c*c)*clamp((x-60.)/50.,-1.,1.)
    +live.z*wave.z*smoothstep(0.,60.,10.-x)*smoothstep(400.,440.,h)*(1.-smoothstep(500.,560.,h))
    +live.w*wave.z*smoothstep(0.,70.,-x)*(1.-smoothstep(90.,330.,h));
  return vec2(side,-up)*size;
}
void main(){
  s=p.zw;at=p.xy;
  vec2 q=lean(p.xy,lean(p.xy,p.y).y);      // 傾きと息は、動いた先の場所で強さが決まるので、2回くり返して合わせる
  q+=air(q+air(q));
  gl_Position=vec4((q.x-foot.x-view.x)/view.z*2.-1.,1.-(q.y-foot.y-view.y)/view.w*2.,0.,1.);
}`;
const FRAG = `precision highp float;varying vec2 s,at;uniform sampler2D tex;uniform vec2 sheet;uniform float k,also,hide,fade;uniform vec4 a0,a1,a2;uniform vec2 w0,w1,w2;
vec4 pick(vec4 a,vec2 w,vec2 q){
  q=(q+.5-a.zw)/k;
  if(q.x<0.||q.y<0.||q.x>w.x||q.y>w.y)return vec4(0.);
  return texture2D(tex,(a.xy+clamp(q,vec2(.5),w-.5))/sheet);
}
void main(){
  vec4 c=pick(a0,w0,s);
  if(also>0.)c=mix(c,pick(a1,w1,s),also);
  if(hide>0.)c*=1.-hide*pick(a2,w2,at).a;
  gl_FragColor=c*fade;
}`;

const pt = (a: number[] | undefined): P => a as [number, number];
const pts = (m: Marks, k: string): P[] => m[k] as [number, number][];
export class VioHero
{
    /** 地図を出し入れする間は、画面の速さで描く（待機のふだんの速さでは、速い手の動きがカクカクする） */
    busy = false;
    readonly feet = FEET;
    private readonly gl: WebGLRenderingContext;
    private readonly at: Record<string, WebGLUniformLocation | null> = {};
    private readonly prog: WebGLProgram;
    private readonly tex: WebGLTexture | null;
    private readonly buf: WebGLBuffer | null;
    private readonly loc: number;
    private readonly relight: Relight;            // 背景の光を当てる
    private readonly faces: Record<string, { buf: WebGLBuffer | null; n: number }> = {};      // 網の点の結び方。大きさが同じ網で使い回す
    private readonly stills: Record<string, Net> = {};
    private time = 0;

    constructor(readonly canvas: HTMLCanvasElement, private readonly d: VioSheet, image: HTMLImageElement, view: [number, number, number, number])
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
        this.prog = pr; this.buf = g.createBuffer(); this.tex = g.createTexture(); this.loc = g.getAttribLocation(pr, "p");
        this.relight = new Relight(g, () => canvas.offsetWidth, [(HEAD - view[1]) / view[3], (SOLE - view[1]) / view[3]]);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        this.ready();
        for (const [key, val] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, key, val);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
        for (const n of ["view", "foot", "bow", "size", "rise", "live", "wave", "sheet", "k", "also", "hide", "fade", "a0", "a1", "a2", "w0", "w1", "w2"]) this.at[n] = g.getUniformLocation(pr, n);
        const [rise, chest, feather, hair, hem] = d.live as [number, number, number, number, number];
        g.uniform4f(this.at.view ?? null, ...view);
        g.uniform2f(this.at.foot ?? null, ...pt(d.foot)); g.uniform2f(this.at.sheet ?? null, ...pt(d.sheet));
        g.uniform1f(this.at.k ?? null, d.k); g.uniform1f(this.at.size ?? null, d.size); g.uniform1f(this.at.rise ?? null, rise);
        g.uniform4f(this.at.live ?? null, chest, feather, hair, hem);
        this.spot("under", "a2", "w2");
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    }

    /** この絵を描く用意。光を当てたあとは、設定が変わっているので、もう一度呼ぶ */
    private ready(): void
    {
        const g = this.gl;
        g.useProgram(this.prog); g.bindTexture(g.TEXTURE_2D, this.tex); g.bindBuffer(g.ARRAY_BUFFER, this.buf);
        g.enableVertexAttribArray(this.loc); g.vertexAttribPointer(this.loc, 4, g.FLOAT, false, 0, 0);
    }

    /** 攻撃などの絵ができるまでは、待機のまま */
    play(): void { /* 何もしない */ }

    step(dt: number): void
    {
        const d = this.d, t = this.time = (this.time + dt) % d.loop, during = (a: Span, b: Span, i: number): boolean => t >= (d.t[a][0] as number) && t <= (d.t[b][i] as number);
        this.busy = during("down", "both", 1) || during("apart", "push", 3);
    }

    draw(): void
    {
        const g = this.gl, d = this.d, t = this.time, turn = 2 * Math.PI, p = t / d.breath % 1;
        g.viewport(0, 0, this.canvas.width, this.canvas.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        const lit = this.relight.begin();
        // 息は、吸うのを速め、吐くのをゆっくりにする。風は、髪とすそが少し遅れる
        g.uniform3f(this.at.wave ?? null, p < 0.4 ? smooth(0, 0.4, p) : 1 - smooth(0.4, 1, p), Math.sin(t / d.wind * turn), Math.sin(t / d.wind * turn - 1.1));
        this.paint(vioPose(d, t));
        if (lit) { this.relight.end(); this.ready(); }
    }

    /** 奥から順に：左腕 → 体 → 巻物 → 右腕 → 地図 → 左手 */
    private paint(p: VioPose): void
    {
        const d = this.d, s = p.reach, q = p.pull, k = p.lift, sway = Math.sin(p.wave);
        const bow = 6.5 * p.look * (1 - 0.35 * k) + (2 + 0.8 * sway) * p.both - 2 * p.push;
        const body = (): void =>
        {
            this.put("body", this.still("body"), { bow });
            if (p.eyes < 1) this.put("eyes", this.still("eyes"), { bow, fade: 1 - p.eyes });
            if (p.right <= 0) { this.put("rolls", this.still("rolls"), { bow }); this.put("right_b", this.still("right_b"), { bow }); return; }
            const from = pts(d.rolls, "b"), arm = this.limb(d.right, "b", "c", p.right, HALF);      // 右手を、地図の下へ出す。抱えた巻物も、いっしょに動く
            this.put("rolls", this.bent(from, between(from, pts(d.rolls, "c"), p.right)), { bow });
            this.put("right_" + arm.name, arm.net, { bow });
        };

        if (s <= 0)                               // 眼鏡 → あごの前
        {
            const i = Math.min(Math.floor(p.low), 1), a = String(i + 1);
            const arm = this.limb(d.up, a, String(i + 2), p.low - i, HALF, m => { const w = clamp01((330 - m[1]) / 60) * p.push; return [GLASSES[0] * w, GLASSES[1] * w]; });
            this.put("arm_" + arm.name, arm.net);
            body();
            this.put("map_r", this.still("map_r"), { hide: 1 });
            this.put("front_" + arm.name, arm.net);
        }
        else if (k <= 0) this.fetch(s, q, body);
        else this.read(p, sway, body);
    }

    /** ひじを中心に、手を腰へ下ろし、地図をつまんで、前へ引き出す（s＝腰へのばした割合、q＝引き出した割合） */
    private fetch(s: number, q: number, body: () => void): void
    {
        const d = this.d, e3 = pt(d.elbow3), ea = pt(d.elbowA), hip = pt(d.hip), down = d.aimA + d.hipTurn;
        const aim = s < 1 ? mix(d.aim3, down, s) : down - d.hipTurn * q, elbow = s < 1 ? lerp(e3, hip, s) : lerp(hip, ea, q);
        const full = smooth(0.75, 1, q), grab = s >= HAND_ON;                                  // full＝引き終わりに、ひじから上が体のうしろへ回る
        const arm = grab ? this.turned(["turned", "arm_a"], ea, elbow, aim - d.aimA) : this.turned(["arm_3"], e3, elbow, aim - d.aim3);
        this.put("upper", this.upperArm(add(elbow, [-40 * smooth(0.35, 0.95, q) - 26 * (1 - smooth(0, 0.3, s)), 0])));
        this.put(grab ? "turned" : "arm_3", arm, grab ? { also: ["arm_a", full] } : {});
        body();
        const front = (): void => this.put(grab ? "turned" : "swing", arm, grab ? { also: ["bare", full] } : {});
        if (s < 1) { this.put("map_r", this.still("map_r"), { hide: 1 }); front(); return; }
        front();
        const hand = pt(d.low.a?.[0]), r = pts(d.map, "r"), a = pts(d.map, "a"), at = (m: P): P => carry(m, ea, elbow, aim - d.aimA);
        const held = carry(hand, ea, hip, d.hipTurn), slip = 1 - smooth(0, 0.5, q);            // つかんだ瞬間の、指と紙のわずかなずれ。引く間に消す
        const hold = add(lerp(at(hand), at(a[0] as P), q), [((r[0] as P)[0] - held[0]) * slip, ((r[0] as P)[1] - held[1]) * slip]);
        const name = q >= MAP_ON ? "a" : "r";
        this.put("map_" + name, this.bent(pts(d.map, name), swing(r, a, q).map(m => add(m, hold))), { hide: 1 });
        this.put("front_a", arm);
    }

    /** 持ち上げて、敵の方へ寝かせる → 右手をそえて、読む。左手は、読む所を少しなぞる */
    private read(p: VioPose, sway: number, body: () => void): void
    {
        const d = this.d, two = p.both > 0, [a, b] = two ? ["b", "c"] as const : ["a", "b"] as const, f = two ? p.both : p.lift, on = two ? HALF : LIFT_ON, trace = Math.sin(p.wave + 0.6) * p.both;
        const arm = this.limb(d.low, a, b, f, on, (_, i) => { const w = trace * (TRACE_BY[i] ?? 0); return [TRACE[0] * w, TRACE[1] * w]; });
        const ma = pts(d.map, a), mb = pts(d.map, b), la = pts(d.low, a), lb = pts(d.low, b);
        const gap = (m: P[], l: P[]): P => [(m[0] as P)[0] - (l[0] as P)[0], (m[0] as P)[1] - (l[0] as P)[1]];      // 手と紙の、もとの絵でのずれ
        const hold = add(between(la, lb, f)[0] as P, lerp(gap(ma, la), gap(mb, lb), f)), tilt = 1.2 * sway * p.both;      // 紙の先が、ゆっくり上下する
        this.put("arm_" + arm.name, arm.net);
        body();
        const free = two ? 1 : Math.max(smooth(0.8, 1, p.lift), smooth(0, 0.1, p.right));      // 右手が前へ出るときは、地図が右手の上になる
        this.put("map_" + arm.name, this.bent(pts(d.map, arm.name), swing(ma, mb, f).map(m => carry(m, [0, 0], hold, tilt))), { hide: 1 - free });
        this.put("front_" + arm.name, arm.net);
    }

    /** 腕の絵 a から b への、間の形。on で、使う絵を替える */
    private limb(marks: Marks, a: string, b: string, k: number, on: number, move?: (m: P, i: number) => P): { name: string; net: Net }
    {
        const from = pts(marks, a), name = k >= on ? b : a, to = between(from, pts(marks, b), k);
        return { name, net: this.bent(pts(marks, name), move ? to.map((m, i) => add(m, move(from[i] as P, i))) : to) };
    }

    private bent(from: P[], to: P[]): Net
    {
        const f = bendTo(from, to), xs = to.map(p => p[0]), ys = to.map(p => p[1]);
        return this.net(Math.min(...xs) - EDGE, Math.min(...ys) - EDGE, Math.max(...xs) + EDGE, Math.max(...ys) + EDGE, (x, y) => [x, y, ...f(x, y)]);
    }

    private still(name: string): Net { return this.stills[name] ??= this.sheetNet([name], p => p); }

    /** 形を変えずに、pivot を to へ移して deg 度回す。names＝この網で描く絵（全部が入る大きさにする） */
    private turned(names: string[], pivot: P, to: P, deg: number): Net { return this.sheetNet(names, p => carry(p, pivot, to, deg)); }

    private sheetNet(names: string[], move: (p: P) => P): Net
    {
        const at = names.map(n => this.d.parts[n] as [number, number, number, number, number, number]), k = this.d.k;
        const x = Math.min(...at.map(a => a[4])), y = Math.min(...at.map(a => a[5])), x1 = Math.max(...at.map(a => a[4] + a[2] * k)), y1 = Math.max(...at.map(a => a[5] + a[3] * k));
        return this.net(x - 0.5, y - 0.5, x1 - 0.5, y1 - 0.5, (u, v) => [...move([u, v]), u, v]);      // 0.5＝画素のまん中とふちの差
    }

    /** 体のうしろの、二の腕。1枚の絵を、肩とひじに合わせて伸び縮みさせる（両はしの丸みは伸ばさない） */
    private upperArm(elbow: P): Net
    {
        const [a, b] = this.d.upper.map(pt) as [P, P], place = (o: P, e: P, l: number, w: number): P =>
        {
            const dx = e[0] - o[0], dy = e[1] - o[1], n = Math.hypot(dx, dy), t = clamp01(l) * n + (l < 0 ? l : l > 1 ? l - 1 : 0) * ARM_WIDE;
            return [o[0] + (dx * t - dy * w) / n, o[1] + (dy * t + dx * w) / n];
        };
        return this.net(-1, -ARM_WIDE, 2, ARM_WIDE, (l, w) => [...place(SHOULDER, elbow, l, w), ...place(a, b, l, w)], 6, 2);
    }

    private net(x0: number, y0: number, x1: number, y1: number, at: (x: number, y: number) => [number, number, number, number], nx = Math.ceil((x1 - x0) / CELL), ny = Math.ceil((y1 - y0) / CELL)): Net
    {
        const v = new Float32Array((nx + 1) * (ny + 1) * 4);
        for (let j = 0, i = 0; j <= ny; j++) for (let c = 0; c <= nx; c++, i += 4) v.set(at(mix(x0, x1, c / nx), mix(y0, y1, j / ny)), i);
        return { v, nx, ny };
    }

    private spot(name: string, place: string, size: string): void
    {
        const [ax, ay, w, h, x, y] = this.d.parts[name] as [number, number, number, number, number, number];
        this.gl.uniform4f(this.at[place] ?? null, ax, ay, x, y); this.gl.uniform2f(this.at[size] ?? null, w, h);
    }

    private put(name: string, net: Net, look: Look = {}): void
    {
        const g = this.gl, key = net.nx + "x" + net.ny, face = this.faces[key] ??= this.face(net.nx, net.ny);
        this.spot(name, "a0", "w0");
        if (look.also) this.spot(look.also[0], "a1", "w1");
        g.uniform1f(this.at.also ?? null, look.also?.[1] ?? 0); g.uniform1f(this.at.hide ?? null, look.hide ?? 0); g.uniform1f(this.at.fade ?? null, look.fade ?? 1); g.uniform1f(this.at.bow ?? null, (look.bow ?? 0) * Math.PI / 180);
        g.bufferData(g.ARRAY_BUFFER, net.v, g.DYNAMIC_DRAW);
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, face.buf);
        g.drawElements(g.TRIANGLES, face.n, g.UNSIGNED_SHORT, 0);
    }

    private face(nx: number, ny: number): { buf: WebGLBuffer | null; n: number }
    {
        const g = this.gl, idx: number[] = [], buf = g.createBuffer();
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = j * (nx + 1) + i; idx.push(v, v + 1, v + nx + 1, v + 1, v + nx + 2, v + nx + 1); }
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, buf); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW);
        return { buf, n: idx.length };
    }
}
