// 待機の見本：ユノの絵1枚を、息・髪・そで・すそ・しずくに分けてゆらし、布と宝石を少しだけキラキラさせる。決まったのは1番（しずくだけ光る）。同じ計算を src/client に移す
// 座標は絵の画素（780×1140）。y は下が＋
const N = 16, M = 9, JEWEL = [614, 240];      // N＝同時に光る星の上限、M＝こぼれる粒の数
export const KINDS = [
  { gem: 1, trim: 0, all: 0, flow: 0, motes: 0 }, { gem: 1, trim: 1, all: 0, flow: 0, motes: 0 }, { gem: 1, trim: 0, all: 1, flow: 0, motes: 0 },
  { gem: 1, trim: 0, all: 0, flow: 1, motes: 0 }, { gem: 1, trim: .6, all: 0, flow: 0, motes: 1 },
];
const VERT = `attribute vec2 p;varying vec2 v;uniform vec4 view;void main(){v=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex,map;uniform vec2 size;uniform float t,gem,flow,big;uniform vec4 star[${N}];uniform vec3 mote[${M}];
const vec2 HOOK=vec2(618.,178.);
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.45,1.,length((q-c)/r));}
float wave(float sec,float lag){return sin(t*6.2832/sec-lag);}
// 十字に光る星。s は大きさ
float glint(vec2 d,float s){vec2 e=abs(d)/s;float r=length(e);return exp(-r*r*14.)+.75*exp(-e.x*2.6-e.y*e.y*420.)*(1.-smoothstep(.7,1.4,r))+.75*exp(-e.y*2.6-e.x*e.x*420.)*(1.-smoothstep(.7,1.4,r));}
void main(){
  vec2 q=v,d=vec2(0.);
  d.y-=5.*(.5-.5*cos(t*6.2832/3.4))*(1.-smoothstep(420.,960.,q.y));                                   // 息：胸から上が、ゆっくり上がる
  float low=smoothstep(740.,1070.,q.y),rod=smoothstep(470.,520.,q.x)*(1.-smoothstep(880.,960.,q.y));      // つえの棒は曲げない
  d.x+=11.*low*sqrt(low)*(1.-rod)*(wave(3.6,q.y*.007+q.x*.004)+.35*wave(1.9,q.y*.012-q.x*.01));              // すそ
  d.x+=6.*blob(q,vec2(405.,640.),vec2(110.,90.))*smoothstep(540.,690.,q.y)*wave(3.1,.8);                   // そで
  d.x+=5.*blob(q,vec2(285.,285.),vec2(46.,70.))*wave(2.7,.4)+4.*blob(q,vec2(462.,270.),vec2(34.,70.))*wave(2.7,1.1);  // 髪の先
  d.x+=4.*blob(q,vec2(532.,680.),vec2(44.,64.))*smoothstep(620.,715.,q.y)*wave(2.3,1.6);                   // 手首の布
  float hang=smoothstep(180.,190.,q.y)*step(562.,q.x)*(1.-smoothstep(330.,350.,q.y));d.x-=hang*(q.y-HOOK.y)*.075*wave(2.2,.5);   // しずく：かぎを中心に、ふり子でゆれる
  vec2 k=q-d,u=k/size;bool on=u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.;
  vec4 c=on?texture2D(tex,u):vec4(0.);vec3 m=on?texture2D(map,u).rgb:vec3(0.);
  float beat=.5+.5*wave(2.8,0.);
  c.rgb+=m.g*gem*vec3(.75,.6,1.)*(.16*beat+.75*pow(max(0.,.5+.5*sin(k.x*.075-k.y*.05+t*1.7)),7.));                     // 宝石の中を、光が通る
  float band=pow(max(0.,sin((k.x*.55+k.y)*.0062-t*1.15)),26.),lum=dot(c.rgb,vec3(.33));
  c.rgb+=m.r*flow*band*vec3(.62,.78,1.)*(.07+.26*lum);                                                            // 布の上を、光の帯が流れる
  vec3 add=vec3(0.);
  vec2 jewel=vec2(614.,240.);
  add+=gem*vec3(.52,.30,1.)*max(0.,exp(-dot(k-jewel,k-jewel)/5200.)-.06)*(.18+.22*beat);                                       // 宝石のまわりの、ぼんやりした光
  // 星と粒は、今光っている物だけが JS から来る（明るさは w・z）。どの点も近くだけを計算する
  for(int i=0;i<${N};i++){vec4 s=star[i];if(s.w<=0.)break;vec2 e=k-s.xy;if(abs(e.x)+abs(e.y)<s.z*2.2)add+=vec3(.88,.92,1.)*glint(e,s.z)*s.w;}
  for(int i=0;i<${M};i++){vec3 o=mote[i];if(o.z<=0.)break;vec2 e=q-o.xy;float n=dot(e,e)/(big*big);if(n<2400.)add+=vec3(.72,.52,1.)*o.z*(exp(-n/46.)+.35*exp(-n/420.));}
  gl_FragColor=vec4(c.rgb+add,max(c.a,min(1.,max(add.r,max(add.g,add.b)))));
}`;

const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Idle {
  static async make(art) { return new Idle(art, await load(art.image), await load(art.mask)); }
  constructor(art, image, mask) {
    this.art = art; this.canvas = document.createElement("canvas");
    const g = this.gl = this.canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true }), pr = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); g.attachShader(pr, s); }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(pr, "p"), 2, g.FLOAT, false, 0, 0);
    [image, mask].forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 0); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); });
    this.at = Object.fromEntries(["tex", "map", "size", "t", "gem", "flow", "big", "view", "star", "mote"].map(n => [n, g.getUniformLocation(pr, n)]));
    g.uniform1i(this.at.map, 1); g.uniform2f(this.at.size, ...art.size);
    this.points = KINDS.map(k => [...art.trim.map(p => [p, 40 * k.trim]), ...art.all.map(p => [p, 26 * k.all])].filter(s => s[1] > 0).map(([p, s], i) => ({ p, size: s * (.75 + (i * .37 % .5)), sec: 3.2 + (i * 4.41 % 1) * 3.4, lag: i * .618 % 1 })));
  }
  /** 今光っている星 [x, y, 大きさ, 明るさ]。1つの星は、周期 sec の始めの on の間だけ、ふわっと光って消える */
  glints(kind, t, big) {
    const out = [], lit = ([x, y], size, sec, lag, on, bright) => { const n = (t / sec + lag) % 1, v = n < on ? Math.sin(n / on * Math.PI) : 0; if (v > .02) out.push([x, y, size * big * (.55 + .45 * v), v * v * bright]); };
    if (KINDS[kind].gem) { lit([600, 216], 58, 2.9, 0, .3, .95); lit([630, 266], 42, 3.7, .53, .3, .95); }
    for (const s of this.points[kind]) lit(s.p, s.size, s.sec, s.lag, .24, 1);
    const a = new Float32Array(N * 4); out.slice(0, N).forEach((s, i) => a.set(s, i * 4)); return a;
  }
  /** しずくから、ゆれながら落ちる粒 [x, y, 明るさ] */
  motes(kind, t) {
    const a = new Float32Array(M * 3); if (!KINDS[kind].motes) return a;
    for (let i = 0; i < M; i++) { const n = (t / 5.2 + i / M + (i * .37 % 1) * .05) % 1; a.set([JEWEL[0] + Math.sin(i * 2.4 + n * 5) * 34 - n * 30 * (i * .618 % 1), JEWEL[1] + 40 + n * 430, Math.max(.001, Math.sin(n * Math.PI))], i * 3); }
    return a;
  }
  /** 案 kind（0〜4）の t 秒の姿を、2D の絵 ctx いっぱいに描く。big は光の大きさ（小さく表示するときは大きめにして、見えるようにする） */
  paint(ctx, kind, t, big = 1) {
    const { width: w, height: h } = ctx.canvas, g = this.gl, [W, H] = this.art.size, high = Math.max(H, W * h / w), wide = high * w / h, k = KINDS[kind];
    if (this.canvas.width < w || this.canvas.height < h) { this.canvas.width = Math.max(w, this.canvas.width); this.canvas.height = Math.max(h, this.canvas.height); }
    g.viewport(0, 0, w, h); g.uniform4f(this.at.view, (W - wide) / 2, H - high, wide, high);
    for (const n of ["gem", "flow"]) g.uniform1f(this.at[n], k[n]);
    g.uniform1f(this.at.t, t); g.uniform1f(this.at.big, big); g.uniform4fv(this.at.star, this.glints(kind, t, big)); g.uniform3fv(this.at.mote, this.motes(kind, t)); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }
}
