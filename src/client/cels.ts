// 全部のこまを絵で持っているキャラ（ユノ）。打撃・魔法・ガード・被ダメージは、1秒に約60枚のこまを順に出す。待機は、1枚の絵を計算で動かす。
// 見本と、こまの作り方は Tools/pose-guides/yuno/。ゲーム用の絵は tools/make-cel-art.py が作る。光は spells.ts。
// 座標は、こまの画素（絵も画面も同じ細かさなので、にじまない）
import { clamp, ease, type Mark, type P, type Scene, Spells, WARD, wardFace } from "./spells";
import type { Quake } from "./frames";
import { Relight } from "./relight";
import { SPELL } from "./skin";

interface Shot { at: number; cut: number[]; gem: number[]; foot: number[]; feet: number[] }
/** hit＝当たる秒、back＝戻り始める秒、end＝全体の長さ、stop＝当たって止まる長さ、stomp＝つえで床を突く秒、wall＝盾が開き始める秒 */
interface Move { hit: number; back: number; end: number; stop?: number; stomp?: number; wall?: number; size: number[]; shots: Shot[] }
export interface CelSheet { idle: { at: number[]; size: number[]; gem: number[] }; moves: Record<string, Move> }

/** 舞台（800×450）の、キャラが立つ所。x＝うしろ足の先、floor＝床。UNIT＝こまの1画素が、舞台で何画素か。立ち絵（身長どおりの大きさ。Tools/draw-stand/game.py）と、同じ大きさ・同じ足もとになる値（変更前 208・214・162/369） */
const HOME = 208.3, FLOOR = 213.3, UNIT = 0.3652;
const ROOT: P = [115, 487.5];                       // こまの中の、うしろ足の先
/** 描く範囲。どのこまも入る（style.css の .hero.rig[data-char="yuno"] と合わせる：左 = HOME-(ROOT.x-x)*UNIT、上 = FLOOR-(ROOT.y-y)*UNIT。枠は整数にする。ブラウザが整数に丸めるので、端数があると大きさと場所がずれる） */
export const CEL_VIEW: [number, number, number, number] = [21, 43, 416, 452];
const FADE = 0.1;                                   // 動きが切りかわるとき、前の姿と重ねる秒数（途中で次の攻撃を押しても、姿が急に飛ばないように）
const LOOP = 3.4, STARS = 2;                        // 待機の、風と息の1周の秒数と、宝石の星の数
const rgb = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const vec3 = (hex: string): string => "vec3(" + rgb(hex).map(x => x.toFixed(3)).join(",") + ")";      // シェーダーの文に書く色
const RED = rgb(SPELL.heat);                        // 体力が減った瞬間の、赤い光
const BACK = { guard: { far: 430, soft: 1.1 }, damage: { far: 110, soft: 0.6 } };      // 受けて下がる長さの限り（見本のこまの画素）と、押されやすさ。被ダメージは、つえにすがるので少しだけ
const FAR = 560;                                    // 敵の場所が分からないときの、打撃で踏みこむ先
const QUAKE: Record<string, { px: number; sec: number }> = { guard: { px: 9, sec: 0.4 }, damage: { px: 5, sec: 0.4 } };      // 当たったときの画面の揺れ
const HOP = [7.5, 4.2] as const;                    // 打撃で踏みこむとき・戻るときに、体が浮く高さ（舞台の座標。変更前 9・5。体の大きさに合わせた）

const VERT = "attribute vec2 p;varying vec2 v;uniform vec4 at,cut,view;void main(){v=cut.xy+p*cut.zw;vec2 q=(at.xy+p*at.zw-view.xy)/view.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}";
const CEL = "precision highp float;varying vec2 v;uniform sampler2D tex;uniform float fade;uniform vec4 tint;void main(){vec4 c=texture2D(tex,v);gl_FragColor=vec4(mix(c.rgb,tint.rgb*c.a,tint.a),c.a)*fade;}";
// 待機の動き。すそ・髪・そでが風でなびき、宝石がふり子でゆれてキラッと光り、ごく浅く息をする。どの動きも sin の式なので、急に変わる所が無い。
// v の座標は、見本を作ったときの物差し（1こまの画素＝1.333）。amp＝動きの大きさ（0 で、どの動きも始まる構えのこまと同じ姿になる）
const IDLE = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 box,from,gem;uniform float t,amp,swing,fade;uniform vec3 star[${STARS}];
const float TAU=6.2832;
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.35,1.,length((q-c)/r));}
float wave(float times,float lag){return sin(t*TAU/${LOOP.toFixed(1)}*times-lag);}
float glint(vec2 e,float s){e=abs(e)/s;float r=length(e),w=1.-smoothstep(.7,1.4,r);return exp(-r*r*14.)+.75*w*(exp(-e.x*2.6-e.y*e.y*420.)+exp(-e.y*2.6-e.x*e.x*420.));}
vec4 pic(vec2 p){vec2 u=(p-from)/box;return texture2D(tex,u)*step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.);}
vec2 body(vec2 p){float b=wave(1.,.6);return vec2((p.x-172.)*.012*b*blob(p,vec2(172.,245.),vec2(62.,75.)),-1.7*b*(1.-smoothstep(225.,410.,p.y)));}
vec2 sway(vec2 p){
  float x=0.,y=0.,rod=smoothstep(202.,209.,p.x)*(1.-smoothstep(415.,445.,p.y));
  float low=smoothstep(405.,505.,p.y),right=smoothstep(144.,237.,p.x),left=1.-smoothstep(79.,167.,p.x),still=smoothstep(498.,510.,p.y);
  float r=right*low*(13.+17.*wave(1.,.5+right*.7)),l=left*low*(-15.+19.*wave(1.,.5+left*.7));
  x+=(r+l+(1.-right-left)*(1.-still)*low*4.5*wave(1.,.3))*(1.-rod);y+=(-.30*max(r,0.)+.42*min(l,0.))*(1.-rod);
  x+=2.4*smoothstep(395.,490.,p.y)*(1.-still)*(1.-rod)*wave(2.,p.y*.03+p.x*.035);
  x+=3.2*blob(p,vec2(170.,328.),vec2(41.,38.))*(wave(1.,1.1)+.25*wave(2.,.3));
  x+=2.4*blob(p,vec2(176.,388.),vec2(42.,26.))*(1.-rod)*wave(1.,1.9);
  vec2 c=p-vec2(150.,141.);float far=length(c/vec2(45.,40.)),tip=smoothstep(.80,1.04,far)*step(c.x,0.)*smoothstep(113.,126.,p.y)*(1.-smoothstep(167.,174.,p.y)),lag=(p.y-120.)*.028+far;
  return vec2(x,y)+tip*(3.4*wave(1.,lag)+.9*wave(2.,lag*1.6))*normalize(vec2(-c.y,c.x));
}
float drop(vec2 p){return smoothstep(-19.,-17.,p.x-gem.x)*(1.-smoothstep(17.,19.,p.x-gem.x))*smoothstep(-27.5,-25.,p.y-gem.y)*(1.-smoothstep(25.,28.,p.y-gem.y));}
void main(){
  vec2 p=v;for(int i=0;i<9;i++)p=v-(body(p)+sway(p))*amp;
  vec4 c=pic(p)*(1.-drop(p));
  vec2 hook=gem+vec2(0.,-27.),d=p-hook,k=hook+vec2(cos(swing)*d.x+sin(swing)*d.y,-sin(swing)*d.x+cos(swing)*d.y);
  vec4 j=pic(k)*drop(k);
  vec2 g=k-gem;float beat=.5+.5*sin(t*TAU/2.8),in_=(1.-smoothstep(.8,1.,length(g/vec2(17.,26.))))*smoothstep(.15,.4,j.b-j.g);
  j.rgb+=amp*in_*${vec3(SPELL.gem)}*(.16*beat+.75*pow(max(0.,.5+.5*sin(g.x*.23-g.y*.155+t*1.7)),7.));
  c=j+c*(1.-j.a);
  vec3 add=${vec3(SPELL.glow)}*max(0.,exp(-dot(g,g)/545.)-.06)*(.18+.22*beat);
  for(int i=0;i<${STARS};i++)if(star[i].z>0.)add+=${vec3(SPELL.star)}*glint(g-star[i].xy,star[i].z*1.7)*star[i].z/20.;
  add*=amp;gl_FragColor=vec4(c.rgb+add,max(c.a,min(1.,max(add.r,max(add.g,add.b)))))*fade;
}`;
const RULER = 0.75, ZERO: P = [30.5, 106];          // 待機の物差しを、こまの画素へ直す（画素 = 物差し×RULER + ZERO）

const waiting = new Map<string, Promise<Blob>>();
/** 動きの絵を先に読んでおく（最初の戦闘で、すぐ使えるように） */
export function preloadCels(urls: readonly string[]): void
{
    for (const u of urls) if (!waiting.has(u)) { const p = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.blob(); }); p.catch(() => {}); waiting.set(u, p); }
}
/** 絵を開く。画面の動きを止めないように、なるべく裏で開く */
async function open(url: string): Promise<TexImageSource>
{
    try { preloadCels([url]); return await createImageBitmap(await waiting.get(url) as Blob, { premultiplyAlpha: "premultiply" }); }
    catch { const im = new Image(); im.src = url; await im.decode(); return im; }
}

/** 動きの始めの、構えたまま待つ所の長さ。ゲームでは待たずに、その先から始める */
const skipOf = (m: Move): number => { const at = m.shots[1]?.at ?? 0; return at > 0.1 ? at : 0; };
/** 動きを始めてから、当たるまでの秒数（動きの名前ごと） */
export const celHits = (sheet: CelSheet): Record<string, number> => Object.fromEntries(Object.entries(sheet.moves).map(([n, m]) => [n, m.hit - skipOf(m)]));

/** 盾の表（敵の攻撃が当たる所）の、画面の中の位置。絵や盾の形を直しても合うように、宝石の場所と盾の形から出す */
export function celShield(sheet: CelSheet): [number, number]
{
    const m = sheet.moves.guard as Move, [x] = (m.shots.find(s => s.at >= m.hit - 0.001) as Shot).gem as [number, number], half = UNIT / 2;
    return [HOME + (x - ROOT[0]) * UNIT + (WARD.ahead - WARD.push + wardFace) * half, FLOOR - WARD.up * half];
}

/** 出す姿：動きの名前と、こまの番号。move が無ければ待機 */
interface Pose { move?: string; n: number }
interface Program { p: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }

export class CelHero
{
    busy = false;
    feet: [number, number, number][] = [];
    quake: Quake[] = [];
    private readonly gl: WebGLRenderingContext;
    private readonly cel: Program;
    private readonly idle: Program;
    private readonly quad: WebGLBuffer | null;
    private readonly art: WebGLTexture | null;
    private readonly sheets: Record<string, WebGLTexture | null> = {};
    private readonly relight: Relight;
    private readonly fx = new Spells();
    private time = 0;                               // 待機の時計
    private amp = 1;                                // 待機の動きの大きさ。動きのあとは 0 から始めて、だんだん大きくする
    private now = 0;                                // 動きの中の秒
    private from = 0;                               // 動きを始めた所（now の始めの値）
    private scene: Scene | null = null;
    private pose: Pose = { n: 0 };
    private old: Pose | null = null;                // 切りかわる前の姿
    private mixed = 1;                              // 新しい姿の濃さ
    private x = 0;                                  // 体ごと動いた長さ（舞台の座標）
    private up = 0;
    private carry = 0;                              // 途中で次の動きを始めたとき、前へ出ていた長さ
    private lunge = 0;                              // 打撃で、敵へ踏みこむ長さ

    constructor(readonly canvas: HTMLCanvasElement, private readonly sheet: CelSheet, image: HTMLImageElement, private readonly urls: Record<string, string>)
    {
        const g = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
        if (!g) throw new Error("WebGL が使えない");
        this.gl = g;
        this.cel = this.program(CEL, ["at", "cut", "view", "fade", "tint"]);
        this.idle = this.program(IDLE, ["at", "cut", "view", "fade", "box", "from", "gem", "t", "amp", "swing", "star"]);
        this.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.quad);
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
        this.relight = new Relight(g, () => canvas.offsetWidth, [(175 - CEL_VIEW[1]) / CEL_VIEW[3], (487 - CEL_VIEW[1]) / CEL_VIEW[3]]);
        this.art = this.texture(image);
        this.step(0);
    }

    private program(frag: string, names: string[]): Program
    {
        const g = this.gl, p = g.createProgram();
        if (!p) throw new Error("描く準備ができない");
        for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, frag]] as const) { const s = g.createShader(type) as WebGLShader; g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); }
        g.bindAttribLocation(p, 0, "p"); g.linkProgram(p);
        if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? "シェーダーを作れない");
        return { p, at: Object.fromEntries(names.map(n => [n, g.getUniformLocation(p, n)])) };
    }

    private texture(source: TexImageSource): WebGLTexture | null
    {
        const g = this.gl, tex = g.createTexture();
        g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, k, v);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, source);
        return tex;
    }

    private asked = false;
    /** 動きの絵を、1つずつ読みこむ。大きいので、このキャラで遊ぶときだけ呼ぶ。まだの動きは、出さないだけ（待機と文字は出る） */
    async prepare(): Promise<void>
    {
        if (this.asked) return;
        this.asked = true;
        const max = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
        for (const [name, url] of Object.entries(this.urls))
        {
            if (Math.max(...(this.sheet.moves[name] as Move).size) > max) continue;
            try { const im = await open(url); if (this.gl.isContextLost()) return; this.sheets[name] = this.texture(im); if (im instanceof ImageBitmap) im.close(); }
            catch { /* 読めなかった動きは、出さない */ }
        }
    }

    has(name: string): boolean { return !!this.sheets[name]; }
    mounted(box: HTMLElement): void { this.fx.mount(box); this.moveBody(); }

    /** 待機へ戻す（前の戦いの動きが、次の戦いで続かないように） */
    reset(): void
    {
        this.fx.off(); this.busy = false; this.scene = null; this.old = null; this.mixed = 1; this.pose = { n: 0 }; this.x = this.up = 0; this.amp = 0;
        this.step(0);
    }

    /** 動きを始める。foes＝攻撃が当たる敵の場所（狙った敵が先） */
    play(name: string, _aim?: [number, number], foes: readonly Mark[] = []): void
    {
        const m = this.sheet.moves[name];
        if (!m || !this.has(name)) return;
        const { hit, back, end } = m, stop = m.stop ?? 0, half = UNIT / 2, big = name === "damage" ? BACK.damage : BACK.guard;      // half＝見本のこまの1画素（ゲームの絵は、その半分の細かさ）
        this.carry = this.x; this.up = 0;
        const struck = this.spot((m.shots.find(s => s.at >= hit - 0.001) as Shot).gem, 0), mid = struck[0] + WARD.ahead * half;
        this.scene = {
            kind: name as Scene["kind"], t: 0, hit, back, end, stop, stomp: m.stomp ?? hit, wall: m.wall ?? 0, foes,
            x: HOME, floor: FLOOR, home: HOME, gem: struck, foot: struck, struck, mid, face: name === "damage" ? struck[0] - 14 * half : mid + wardFace * half, s: half,
            // 当たると、うしろへ滑る。盾で受けたときは、じわじわ押し返す。被ダメージは、つえを床についているので押し返さず、少ししか下がらない
            slide: t => { const u = t - hit - stop; return u <= 0 || t >= end ? 0 : -big.far * (1 - Math.exp(-big.soft * (1 - Math.exp(-u * 10)) * (name === "damage" ? 1 : Math.exp(-u / 1.1)))) * half * (1 - ease(back, end - 0.06, t)); },
        };
        this.lunge = name === "attack" ? (foes[0]?.edge ?? FAR) - struck[0] : 0;
        const q = QUAKE[name];
        this.quake = q ? [{ t: hit - skipOf(m), ...q }] : [];
        this.now = this.from = skipOf(m); this.busy = true;
        this.show({ move: name, n: 0 });
    }

    private show(p: Pose): void { this.old = this.pose; this.mixed = 0; this.pose = p; }

    /** こまの中の場所を、舞台の場所へ直す */
    private spot(p: readonly number[], x = this.x): P { return [HOME + x + ((p[0] as number) - ROOT[0]) * UNIT, FLOOR - this.up + ((p[1] as number) - ROOT[1]) * UNIT]; }

    step(dt: number): void
    {
        this.time += dt; this.mixed = Math.min(1, this.mixed + dt / FADE);
        if (this.mixed >= 1) this.old = null;
        const m = this.scene;
        if (!m) { this.amp = Math.min(1, this.amp + dt / 1.6); }
        else
        {
            const t = this.now += dt;
            if (t >= m.end) { this.scene = null; this.busy = false; this.x = this.up = 0; this.amp = 0; this.show({ n: 0 }); }
            else
            {
                const { shots } = this.sheet.moves[m.kind] as Move;
                let n = this.pose.move === m.kind ? this.pose.n : 0;
                while ((shots[n + 1]?.at ?? Infinity) <= t) n++;
                this.pose = { move: m.kind, n };
                const rest = this.carry * (1 - ease(0, 0.3, t - this.from));
                if (m.kind === "attack")      // つえの先が敵に届く所まで踏みこんで、戻る
                {
                    const out = ease(0.02, m.hit - 0.06, t), home = ease(m.back, m.end - 0.08, t);
                    this.x = this.lunge * (out - home) + this.carry * (1 - out);
                    this.up = HOP[0] * Math.sin(out * Math.PI) + HOP[1] * Math.abs(Math.sin(home * Math.PI * 2));
                }
                else { this.x = m.slide(t) + rest; this.up = 0; }
                const s = this.shot();
                m.t = t; m.x = HOME + this.x; m.gem = this.spot(s.gem); m.foot = [this.spot(s.foot)[0], FLOOR];
            }
        }
        const { feet: [l, r] } = this.shot(), y = ROOT[1] - 3, off = this.x / UNIT;
        this.feet = [[(l as number) + 24 + off, y, this.up / UNIT], [(r as number) - 24 + off, y, this.up / UNIT]];
    }

    /** いまのこま。待機は、どの動きも始まる構えのこま */
    private shot(p: Pose = this.pose): Shot { return (this.sheet.moves[p.move ?? "attack"] as Move).shots[p.move ? p.n : 0] as Shot; }

    private paint(p: Pose, fade: number): void
    {
        const g = this.gl, { p: prog, at } = p.move ? this.cel : this.idle, four = (n: string, v: readonly number[]): void => g.uniform4f(at[n] ?? null, v[0] as number, v[1] as number, v[2] as number, v[3] as number);
        g.useProgram(prog); four("view", CEL_VIEW); g.uniform1f(at.fade ?? null, fade);
        if (p.move)
        {
            const [x, y, w, h, l, t] = this.shot(p).cut as [number, number, number, number, number, number], [W, H] = (this.sheet.moves[p.move] as Move).size as P, m = this.scene;
            const since = m?.kind === "damage" && p === this.pose ? m.t - m.hit : -1;
            four("at", [l, t, w, h]); four("cut", [x / W, y / H, w / W, h / H]); four("tint", [...RED, since >= 0 ? 0.6 * (1 - clamp(since / 0.16)) : 0]);
            g.bindTexture(g.TEXTURE_2D, this.sheets[p.move] ?? null);
        }
        else
        {
            const { at: from, size, gem } = this.sheet.idle, ruler = (q: readonly number[]): P => [((q[0] as number) - ZERO[0]) / RULER, ((q[1] as number) - ZERO[1]) / RULER], t = this.time, a = t * Math.PI * 2 / LOOP, two = (n: string, v: P): void => g.uniform2f(at[n] ?? null, ...v);
            four("at", CEL_VIEW); four("cut", [...ruler(CEL_VIEW), CEL_VIEW[2] / RULER, CEL_VIEW[3] / RULER]);
            two("box", [(size[0] as number) / RULER, (size[1] as number) / RULER]); two("from", ruler(from)); two("gem", ruler(gem));
            const amp = this.amp * this.amp * (3 - 2 * this.amp);
            g.uniform1f(at.t ?? null, t); g.uniform1f(at.amp ?? null, amp); g.uniform1f(at.swing ?? null, amp * (-0.17 * Math.sin(a - 0.7) - 0.045 * Math.sin(a * 2)));      // ふり子は、左右へ約10度
            // 星：周期の始めの 0.3 の間だけ、ふわっと光って消える [宝石からの x・y、大きさ、周期の秒、ずれ]
            g.uniform3fv(at.star ?? null, [[-4.5, -7.5, 18, 2.9, 0], [5, 8, 13, 3.7, 0.53]].flatMap(([sx, sy, big, sec, lag]) => { const n = (t / (sec as number) + (lag as number)) % 1; return [sx as number, sy as number, n < 0.3 ? (big as number) * Math.sin(n / 0.3 * Math.PI) : 0]; }));
            g.bindTexture(g.TEXTURE_2D, this.art);
        }
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }

    private moveBody(): void { this.canvas.style.transform = this.x || this.up ? "translate(" + this.x.toFixed(2) + "px," + (-this.up).toFixed(2) + "px)" : ""; }

    draw(): void
    {
        const g = this.gl;
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.canvas.width, this.canvas.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        const lit = this.relight.begin();
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);      // 2つの姿を、濃さの合計が1になるように足し合わせる
        g.bindBuffer(g.ARRAY_BUFFER, this.quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
        if (this.old) this.paint(this.old, 1 - this.mixed);
        this.paint(this.pose, this.old ? this.mixed : 1);
        g.disable(g.BLEND);
        if (lit) this.relight.end();
        this.moveBody();
        if (this.canvas.dataset.small) this.fx.coarse();
        if (this.scene) this.fx.draw(this.scene); else this.fx.off();
    }
}
