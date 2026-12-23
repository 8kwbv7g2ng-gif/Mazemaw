// 待機：高解像度の1枚（idle-art.js）を、Muse の8枚から読み取った「息でどう動くかの地図」どおりに動かす。絵を切りかえないので、どの瞬間もくっきりしたまま、画面が変わるたびに途中の形を計算できる
// つえの宝石だけを少しキラキラさせる（ユーザーが選んだ1番）。ゲームに入れるときは、同じ計算を src/client に移す
// 座標は、見本の1マス（500×562）の画素。y は下が＋
const BREATH = 3.4, N = 2;      // BREATH＝息の1周の秒数、N＝星の数
const VERT = `attribute vec2 p;varying vec2 v;uniform vec4 view;void main(){v=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex,chart;uniform vec2 box,from,gem;uniform float t,d,top,big;uniform vec3 star[${N}];
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.45,1.,length((q-c)/r));}
float wave(float sec,float lag){return sin(t*6.2832/sec-lag);}
float glint(vec2 e,float s){e=abs(e)/s;float r=length(e),w=1.-smoothstep(.7,1.4,r);return exp(-r*r*14.)+.75*w*(exp(-e.x*2.6-e.y*e.y*420.)+exp(-e.y*2.6-e.x*e.x*420.));}      // 十字に光る星
vec2 chartAt(vec2 u,float row){u=clamp(u,.007,.993);return (texture2D(chart,vec2(u.x,(u.y+row)*.5)).rg*255./127.5-1.)*top;}
vec2 breath(vec2 p){vec2 u=(p-from)/box;return chartAt(u,0.)*d+chartAt(u,1.)*d*d;}
vec2 sway(vec2 p){
  float x=0.,low=smoothstep(400.,532.,p.y),rod=smoothstep(272.,280.,p.x)*(1.-smoothstep(467.,497.,p.y));      // つえの棒は曲げない
  x+=2.6*low*sqrt(low)*(1.-rod)*(wave(3.4,p.y*.022+p.x*.013)+.35*wave(1.7,p.y*.037-p.x*.03));                 // すそ
  x+=1.3*blob(p,vec2(248.,389.),vec2(40.,28.))*wave(3.4,.8);                                              // そで
  x+=1.2*blob(p,vec2(203.,253.),vec2(16.,26.))*wave(3.4,1.9);                                             // えり足の髪
  x-=(1.-smoothstep(.72,1.,length((p-gem)/vec2(19.,29.))))*max(0.,p.y-gem.y+20.)*.05*wave(2.2667,.5);         // しずく：上のはしを中心に、ふり子でゆれる
  return vec2(x,0.);
}
void main(){
  vec2 p=v-breath(v);p=v-breath(p);p=v-breath(p);      // 今の場所へ動いてくる、もとの場所をさがす
  vec2 k=p-sway(p),u=(k-from)/box;
  vec4 c=u.x>.002&&u.y>.002&&u.x<.998&&u.y<.998?texture2D(tex,u):vec4(0.);
  vec2 g=k-gem;float beat=.5+.5*wave(2.8,0.),inside=(1.-smoothstep(.8,1.,length(g/vec2(17.,24.))))*smoothstep(.15,.4,c.b-c.g);
  c.rgb+=inside*vec3(.75,.6,1.)*(.16*beat+.75*pow(max(0.,.5+.5*sin(g.x*.23-g.y*.155+t*1.7)),7.));                   // 宝石の中を、光が通る
  vec3 add=vec3(.52,.30,1.)*max(0.,exp(-dot(g,g)/545.)-.06)*(.18+.22*beat);                                // 宝石のまわりの、ぼんやりした光
  for(int i=0;i<${N};i++)if(star[i].z>0.)add+=vec3(.88,.92,1.)*glint(g-star[i].xy,star[i].z*big)*star[i].z/20.;
  gl_FragColor=vec4(c.rgb+add,max(c.a,min(1.,max(add.r,max(add.g,add.b)))));
}`;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Idle {
  static async make(art) { return new Idle(art, await load(art.image), await load(art.chart)); }
  constructor(art, image, chart) {
    this.art = art; this.canvas = document.createElement("canvas");
    const o = { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }, two = this.canvas.getContext("webgl2", o), g = this.gl = two ?? this.canvas.getContext("webgl", o), pr = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); g.attachShader(pr, s); }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(pr, "p"), 2, g.FLOAT, false, 0, 0);
    [image, chart].forEach((im, i) => {
      g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture());
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i === 0); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, i ? g.NONE : g.BROWSER_DEFAULT_WEBGL);      // 地図は色ではなく数なので、変換させない
      for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, two && !i ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); if (two && !i) g.generateMipmap(g.TEXTURE_2D);      // 小さく表示しても、線がちらつかないように
    });
    this.at = Object.fromEntries(["tex", "chart", "box", "from", "gem", "t", "d", "top", "star", "big", "view"].map(n => [n, g.getUniformLocation(pr, n)]));
    g.uniform1i(this.at.chart, 1); g.uniform2f(this.at.box, ...art.box); g.uniform2f(this.at.from, ...art.from); g.uniform2f(this.at.gem, art.gem[0] + art.from[0], art.gem[1] + art.from[1]); g.uniform1f(this.at.top, art.top);
  }
  /** t 秒の姿を、2D の絵 ctx いっぱいに描く。big は星の大きさ（小さく表示するときは大きめにして、見えるようにする） */
  paint(ctx, t, big = 1) {
    const { width: w, height: h } = ctx.canvas, g = this.gl, { box: [W, H], from: [X, Y], way: [lo, hi] } = this.art, wide = Math.max(W, H * w / h), high = wide * h / w;
    if (this.canvas.width < w || this.canvas.height < h) { this.canvas.width = Math.max(w, this.canvas.width); this.canvas.height = Math.max(h, this.canvas.height); }
    // 星：周期の始めの 0.3 の間だけ、ふわっと光って消える [宝石からの x, y, 大きさ]
    const star = new Float32Array([[-4.5, -7.5, 18, 2.9, 0], [5, 8, 13, 3.7, .53]].flatMap(([x, y, s, sec, lag]) => { const n = (t / sec + lag) % 1, v = n < .3 ? Math.sin(n / .3 * Math.PI) : 0; return [x, y, s * v]; }));
    g.viewport(0, 0, w, h); g.uniform4f(this.at.view, X + (W - wide) / 2, Y + H - high, wide, high);
    g.uniform1f(this.at.d, lo + (hi - lo) * (.5 - .5 * Math.cos(t * Math.PI * 2 / BREATH)));
    g.uniform1f(this.at.t, t); g.uniform1f(this.at.big, big); g.uniform3fv(this.at.star, star); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }
}
