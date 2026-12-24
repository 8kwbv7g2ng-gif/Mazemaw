// キャラに、階の背景と同じ光を当てる（ユーザーが選んだ「光だけ合わせる」。見本は Tools/style-samples/noa-look/ の1番）。
// 絵は描き変えない。キャラをいったん別の画面へ描き、全体の色・奥からの逆光・左の灯り・足もとの暗さを足して、本番の画面へ写す。
// 背景の光がゆれると（backdrop.ts の「強い光の絵」の濃さ）、キャラの光も同じだけゆれる。背景が無い画面では何もしない。

type C = readonly [number, number, number];
/** amb＝まわりの色、back＝奥の光、torch＝左の灯り、ground＝床の照り返し、dark＝一番暗い所の色 */
interface Look { amb: C; back: C; torch: C; ground: C; dark: C }
const LOOKS: readonly Look[] = [
    { amb: [0.80, 0.80, 0.84], back: [0.62, 0.74, 0.78], torch: [1, 0.62, 0.30], ground: [0.30, 0.31, 0.25], dark: [0.045, 0.045, 0.055] },    // 石の回廊：青白い霧とたいまつ
    { amb: [0.88, 0.80, 0.66], back: [0.45, 0.80, 0.70], torch: [1, 0.66, 0.34], ground: [0.30, 0.22, 0.15], dark: [0.05, 0.04, 0.035] },       // あばらの通路：緑の光と土の色
    { amb: [0.84, 0.66, 0.88], back: [0.95, 0.42, 0.66], torch: [1, 0.66, 0.40], ground: [0.34, 0.18, 0.38], dark: [0.06, 0.035, 0.075] },      // 心臓の間：心臓の赤い光と紫
];
const DIM = 0.84, RIM_DIM = 0.35;                 // 光が一番弱いときの、全体の明るさと逆光の強さ（一番強いときが1）
const READ_MS = 60;                               // 背景の光の強さを読み直す間隔

const VERT = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 px;uniform vec2 body;uniform vec3 amb,back,torch,ground,dark;uniform float k,trim;
float al(vec2 q){float a=texture2D(tex,v+q*px).a;return trim>0.?smoothstep(trim,.9,a):a;}
float rim(vec2 d,float s,float a){
  float m=al(d)*.3+al(d+vec2(s,0.))*.175+al(d-vec2(s,0.))*.175+al(d+vec2(0.,s))*.175+al(d-vec2(0.,s))*.175;
  return max(0.,a-m)*a;
}
void main(){
  vec4 t=texture2D(tex,v);
  if(t.a<.004){gl_FragColor=vec4(0.);return;}
  vec3 c=t.rgb/t.a;float a=trim>0.?al(vec2(0.)):t.a,l=dot(c,vec3(.3,.59,.11)),y=clamp((1.-v.y-body.x)/(body.y-body.x),0.,1.);
  vec3 o=mix(vec3(l),c,.8)*amb*(1.06-.28*smoothstep(.45,1.,y))*mix(${DIM},1.,k);
  o+=dark*(1.-o)*.7;
  float r=mix(${RIM_DIM},1.,k);
  o+=back*rim(vec2(1.55,1.1),1.3,a)*.55*r*(.35+l)*smoothstep(1.,.8,y);
  o+=torch*rim(vec2(-1.75,-.2),1.5,a)*.55*(1.-.5*y)*(.3+l)*mix(.7,1.,k);
  o+=ground*smoothstep(.75,1.,y)*.05;
  float eye=smoothstep(.80,.95,c.b)*smoothstep(.62,.8,c.g)*smoothstep(.08,.2,c.b-c.r);
  gl_FragColor=vec4(clamp(mix(o,c,eye),0.,1.)*a,a);
}`;

let read = 0, power = 1;
/** いまの階の光。背景が無ければ null */
function now(): { look: Look; k: number } | null
{
    const stage = document.getElementById("stage"), n = Number(stage?.dataset.backdrop ?? 0), look = LOOKS[Math.min(n, LOOKS.length) - 1];
    if (!stage || !look) return null;
    const t = performance.now();
    if (t - read > READ_MS) { const lit = stage.querySelector(".backdrop>.lit"); read = t; power = lit ? Number(getComputedStyle(lit).opacity) : 1; }
    return { look, k: power };
}

/** 1つの画面（WebGL）につき1つ。begin() と end() の間に描いたキャラに、光が当たる */
export class Relight
{
    private prog: WebGLProgram | null = null;
    private readonly at: Record<string, WebGLUniformLocation | null> = {};
    private tex: WebGLTexture | null = null;
    private buf: WebGLBuffer | null = null;
    private frame: WebGLFramebuffer | null = null;
    private size = "";
    private light: { look: Look; k: number } | null = null;
    private broken = false;

    /** stageW＝この画面が舞台（800×450）で占める幅。body＝頭のてっぺんと足の裏の高さ（画面の上が0、下が1）。trim＝絵に焼きこまれた、うすい光のふちを落とす濃さ */
    constructor(private readonly gl: WebGLRenderingContext, private readonly stageW: () => number, private readonly body: readonly [number, number], private readonly trim = 0) { }

    /** 光を当てるなら true。このあと描いたものは、end() まで本番の画面に出ない */
    begin(): boolean
    {
        this.light = this.broken ? null : now();
        if (!this.light) return false;
        const g = this.gl, w = g.canvas.width, h = g.canvas.height, unit = g.TEXTURE0;
        if (!this.prog && !this.build()) { this.broken = true; this.light = null; return false; }
        g.bindFramebuffer(g.FRAMEBUFFER, this.frame);
        if (this.size !== w + "x" + h)      // 遅い端末では、途中で画面を粗くすることがある
        {
            const before = g.getParameter(g.TEXTURE_BINDING_2D) as WebGLTexture | null;
            g.activeTexture(unit); g.bindTexture(g.TEXTURE_2D, this.tex);
            g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
            for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]] as const) g.texParameteri(g.TEXTURE_2D, k, v);
            g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.tex, 0);
            g.bindTexture(g.TEXTURE_2D, before);
            if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) { g.bindFramebuffer(g.FRAMEBUFFER, null); this.broken = true; this.light = null; return false; }
            this.size = w + "x" + h;
        }
        g.viewport(0, 0, w, h);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
        return true;
    }

    /** 光を当てて本番の画面へ写す。プログラム・絵・頂点の設定は変わるので、呼んだ側で戻す */
    end(): void
    {
        const g = this.gl, s = this.light;
        if (!s) return;
        const u = g.canvas.width / (this.stageW() || g.canvas.width);      // 舞台の1px が、この画面の何画素か。ふちの光の太さを、どのキャラでもそろえる
        g.bindFramebuffer(g.FRAMEBUFFER, null);
        g.useProgram(this.prog); g.bindTexture(g.TEXTURE_2D, this.tex);
        g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
        g.uniform2f(this.at.px ?? null, u / g.canvas.width, u / g.canvas.height); g.uniform2f(this.at.body ?? null, ...this.body);
        for (const n of ["amb", "back", "torch", "ground", "dark"] as const) g.uniform3f(this.at[n] ?? null, ...s.look[n]);
        g.uniform1f(this.at.k ?? null, s.k); g.uniform1f(this.at.trim ?? null, this.trim);
        g.drawArrays(g.TRIANGLES, 0, 3);
    }

    private build(): boolean
    {
        const g = this.gl, pr = g.createProgram();
        if (!pr) return false;
        for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const)
        {
            const s = g.createShader(type) as WebGLShader;
            g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s);
        }
        g.bindAttribLocation(pr, 0, "p"); g.linkProgram(pr);
        if (!g.getProgramParameter(pr, g.LINK_STATUS)) return false;
        for (const n of ["px", "body", "amb", "back", "torch", "ground", "dark", "k", "trim"]) this.at[n] = g.getUniformLocation(pr, n);
        const before = g.getParameter(g.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
        this.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, before);
        this.tex = g.createTexture(); this.frame = g.createFramebuffer(); this.prog = pr;
        return true;
    }
}
