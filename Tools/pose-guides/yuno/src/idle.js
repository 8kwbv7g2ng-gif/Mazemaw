// 待機：Muse の絵（idle-art.js）を、息に合わせて行ったり来たりさせ、つえの宝石だけを少しキラキラさせる（ユーザーが選んだ1番）。ゲームに入れるときは、同じ計算を src/client に移す
// 座標は1枚の絵の画素。y は下が＋
const BREATH = 3.4, N = 2;      // BREATH＝息の1周の秒数、N＝星の数
const VERT = `attribute vec2 p;varying vec2 v;uniform vec4 view;void main(){v=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 size,box,from,gem,lean;uniform vec4 cell;uniform float t,mixing;uniform vec3 star[${N}];uniform float big;
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.45,1.,length((q-c)/r));}
float wave(float sec,float lag){return sin(t*6.2832/sec-lag);}
float glint(vec2 d,float s){vec2 e=abs(d)/s;float r=length(e),w=1.-smoothstep(.7,1.4,r);return exp(-r*r*14.)+.75*w*(exp(-e.x*2.6-e.y*e.y*420.)+exp(-e.y*2.6-e.x*e.x*420.));}      // 十字に光る星
void main(){
  vec2 q=v,d=vec2(0.);
  float low=smoothstep(.62,.97,q.y/box.y),rod=smoothstep(272.,280.,q.x+from.x)*(1.-smoothstep(467.,497.,q.y+from.y));      // つえの棒は曲げない
  d.x+=2.6*low*sqrt(low)*(1.-rod)*(wave(3.6,q.y*.022+q.x*.013)+.35*wave(1.9,q.y*.037-q.x*.03));            // すそ
  d.x+=1.3*blob(q+from,vec2(248.,389.),vec2(40.,28.))*wave(3.1,.8);                                            // そで
  d.x+=1.2*blob(q+from,vec2(215.,257.)+lean,vec2(16.,26.))*wave(2.7,.4);                                         // えり足の髪
  d.x-=(1.-smoothstep(.72,1.,length((q-gem)/vec2(19.,29.))))*max(0.,q.y-gem.y+20.)*.05*wave(2.2,.5);         // しずく：上のはしを中心に、ふり子でゆれる
  vec2 k=q-d;vec4 c=vec4(0.);
  if(k.x>1.&&k.y>1.&&k.x<box.x-1.&&k.y<box.y-1.)c=mix(texture2D(tex,(cell.xy*box+k)/size),texture2D(tex,(cell.zw*box+k)/size),mixing);
  vec2 g=k-gem;float beat=.5+.5*wave(2.8,0.),in_=(1.-smoothstep(.8,1.,length(g/vec2(17.,24.))))*smoothstep(.15,.4,c.b-c.g);
  c.rgb+=in_*vec3(.75,.6,1.)*(.16*beat+.75*pow(max(0.,.5+.5*sin(g.x*.23-g.y*.155+t*1.7)),7.));                 // 宝石の中を、光が通る
  vec3 add=vec3(.52,.30,1.)*max(0.,exp(-dot(g,g)/545.)-.06)*(.18+.22*beat);                                // 宝石のまわりの、ぼんやりした光
  for(int i=0;i<${N};i++)add+=vec3(.88,.92,1.)*glint(g-star[i].xy,max(.01,abs(star[i].z))*big)*star[i].z/20.;
  gl_FragColor=vec4(c.rgb+add,max(c.a,min(1.,max(add.r,max(add.g,add.b)))));
}`;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const mix = (a, b, k) => a + (b - a) * k;

export class Idle {
  static async make(art) { return new Idle(art, await load(art.image)); }
  constructor(art, image) {
    this.art = art; this.canvas = document.createElement("canvas");
    const g = this.gl = this.canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true }), pr = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); g.attachShader(pr, s); }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(pr, "p"), 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
    this.at = Object.fromEntries(["size", "box", "from", "gem", "lean", "cell", "t", "mixing", "star", "big", "view"].map(n => [n, g.getUniformLocation(pr, n)]));
    g.uniform2f(this.at.size, ...art.size); g.uniform2f(this.at.box, ...art.box); g.uniform2f(this.at.from, ...art.from);
  }
  /** t 秒の姿を、2D の絵 ctx いっぱいに描く。big は星の大きさ（小さく表示するときは大きめにして、見えるようにする） */
  paint(ctx, t, big = 1) {
    const { width: w, height: h } = ctx.canvas, g = this.gl, { box: [W, H], gems, cols, head } = this.art, last = gems.length - 1, wide = Math.max(W, H * w / h), high = wide * h / w;
    const u = .5 - .5 * Math.cos(t * Math.PI * 2 / BREATH), at = u * last, i = Math.min(last - 1, Math.floor(at)), k = at - i;      // u：0＝はいた、1＝吸った
    if (this.canvas.width < w || this.canvas.height < h) { this.canvas.width = Math.max(w, this.canvas.width); this.canvas.height = Math.max(h, this.canvas.height); }
    // 星：周期の始めの 0.3 の間だけ、ふわっと光って消える [宝石からの x, y, 大きさ]
    const star = new Float32Array([[-4.5, -7.5, 18, 2.9, 0], [5, 8, 13, 3.7, .53]].flatMap(([x, y, s, sec, lag]) => { const n = (t / sec + lag) % 1, v = n < .3 ? Math.sin(n / .3 * Math.PI) : 0; return [x, y, s * v]; }));
    g.viewport(0, 0, w, h); g.uniform4f(this.at.view, (W - wide) / 2, H - high, wide, high);
    g.uniform4f(this.at.cell, i % cols, Math.floor(i / cols), (i + 1) % cols, Math.floor((i + 1) / cols)); g.uniform1f(this.at.mixing, k);
    g.uniform2f(this.at.gem, mix(gems[i][0], gems[i + 1][0], k), mix(gems[i][1], gems[i + 1][1], k)); g.uniform2f(this.at.lean, -head[0] * u, -head[1] * u);
    g.uniform1f(this.at.t, t); g.uniform1f(this.at.big, big); g.uniform3fv(this.at.star, star); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }
}
