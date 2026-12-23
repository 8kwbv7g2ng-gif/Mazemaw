// 待機：Muse の絵11枚（idle-art.js）を順に見せて、すそと髪を風でゆらす。となりの絵との間は「動きの地図」で形を少しずつ変えて補うので、画面が変わるたびに新しい形になる
// 顔・体・つえは、どの絵も同じ（ちらつかない）。その上に、ごく浅い息・そでのゆれ・宝石のふり子を計算で足す。宝石だけを少しキラキラさせる（ユーザーが選んだ1番）
// ゲームに入れるときは、同じ計算を src/client に移す。座標は、切り出した1人（340×562）の画素。y は下が＋
const LOOP = 3.4, N = 2;      // LOOP＝風と息の1周の秒数、N＝星の数
const VERT = `attribute vec2 p;varying vec2 v;uniform vec4 view;void main(){v=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex,chart;uniform vec2 box,from,gem,grid;uniform vec3 pair;uniform float count,t,top,big,swing;uniform vec3 star[${N}];
const float TAU=6.2832;
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.35,1.,length((q-c)/r));}
float wave(float times,float lag){return sin(t*TAU/${LOOP.toFixed(1)}*times-lag);}
float glint(vec2 e,float s){e=abs(e)/s;float r=length(e),w=1.-smoothstep(.7,1.4,r);return exp(-r*r*14.)+.75*w*(exp(-e.x*2.6-e.y*e.y*420.)+exp(-e.y*2.6-e.x*e.x*420.));}      // 十字に光る星
vec4 pic(float n,vec2 p){      // n 枚目の絵の、p の色
  vec2 u=(p-from)/box;float in_=step(.004,u.x)*step(.002,u.y)*step(u.x,.996)*step(u.y,.998);
  return texture2D(tex,(vec2(mod(n,grid.x),floor(n/grid.x))+clamp(u,.004,.996))/grid)*in_;
}
vec2 way(float row,vec2 p){      // となりの絵への動き
  vec2 u=clamp((p-from)/box,.007,.993);
  return (texture2D(chart,vec2((pair.x+u.x)/count,(row+u.y)*.5)).rg*255.-128.)/127.*top;
}
vec2 body(vec2 p){      // ごく浅い息：肩から上が、そろって少しだけ上下する。頭は傾けない
  float b=wave(1.,.6);
  return vec2((p.x-165.)*.012*b*blob(p,vec2(165.,245.),vec2(70.,75.)),-1.7*b*(1.-smoothstep(225.,410.,p.y)));
}
vec2 sway(vec2 p){
  float x=0.,rod=smoothstep(203.,211.,p.x)*(1.-smoothstep(425.,455.,p.y)),low=smoothstep(395.,500.,p.y)*(1.-.75*smoothstep(500.,513.,p.y));      // つえの棒と、くつは動かさない
  x+=2.6*low*(1.-rod)*(wave(1.,p.y*.022+p.x*.013)+.35*wave(2.,p.y*.037-p.x*.03));      // すそ：絵の動きの上に足す、小さなさざ波
  x+=3.2*blob(p,vec2(160.,326.),vec2(48.,38.))*(wave(1.,1.1)+.25*wave(2.,.3));       // そで
  x+=2.4*blob(p,vec2(160.,384.),vec2(46.,26.))*(1.-rod)*wave(1.,1.9);                 // 前かけの先
  x+=1.5*blob(p,vec2(113.,160.),vec2(20.,28.))*wave(2.,.4);                        // えり足の髪
  return vec2(x,0.);
}
float drop(vec2 p){return smoothstep(-19.,-17.,p.x-gem.x)*(1.-smoothstep(17.,19.,p.x-gem.x))*smoothstep(-25.,-22.5,p.y-gem.y)*(1.-smoothstep(26.,29.,p.y-gem.y));}      // 宝石の絵がある所
void main(){
  vec2 p=v-body(v);p=v-body(p);p-=sway(p);
  float u=pair.z,m=smoothstep(.36,.64,u);      // 形は少しずつ動かし、絵のまざりは真ん中だけで切りかえる。長くまぜると、二重にぼやける
  vec2 a=p-way(0.,p)*u,b=p-way(1.,p)*(1.-u);a=p-way(0.,a)*u;b=p-way(1.,b)*(1.-u);
  vec4 c=mix(pic(pair.x,a),pic(pair.y,b),m)*(1.-drop(p));
  vec2 hook=gem+vec2(0.,-26.),d=p-hook,k=hook+vec2(cos(swing)*d.x+sin(swing)*d.y,-sin(swing)*d.x+cos(swing)*d.y);      // 宝石：つえの先を中心に、ふり子でゆれる
  vec4 j=pic(0.,k)*drop(k);
  vec2 g=k-gem;float beat=.5+.5*sin(t*TAU/2.8),inside=(1.-smoothstep(.8,1.,length(g/vec2(17.,26.))))*smoothstep(.15,.4,j.b-j.g);
  j.rgb+=inside*vec3(.75,.6,1.)*(.16*beat+.75*pow(max(0.,.5+.5*sin(g.x*.23-g.y*.155+t*1.7)),7.));                   // 宝石の中を、光が通る
  c=j+c*(1.-j.a);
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
    this.at = Object.fromEntries(["chart", "box", "from", "gem", "grid", "pair", "count", "t", "top", "big", "swing", "star", "view"].map(n => [n, g.getUniformLocation(pr, n)]));
    g.uniform1i(this.at.chart, 1); g.uniform2f(this.at.box, ...art.box); g.uniform2f(this.at.from, ...art.from); g.uniform2f(this.at.gem, ...art.gem); g.uniform1f(this.at.top, art.top);
    g.uniform2f(this.at.grid, art.cols, Math.ceil(art.count / art.cols)); g.uniform1f(this.at.count, art.count);
  }
  /** t 秒に見せる絵 [何枚目, 次は何枚目, その間のどこか 0〜1]。すその先が、止まらずになめらかに行き来するように決める */
  pair(t) {
    const { when, grow, count } = this.art, w = (t / LOOP % 1 + 1) % 1, i = when.findLastIndex(v => v <= w), j = (i + 1) % count, end = when[j] || 1;
    const now = .5 - .5 * Math.cos(w * Math.PI * 4), far = grow[j] - grow[i];
    return [i, j, Math.min(1, Math.max(0, Math.abs(far) > .08 ? (now - grow[i]) / far : (w - when[i]) / (end - when[i])))];
  }
  /** t 秒の姿を、2D の絵 ctx いっぱいに描く。big は星の大きさ（小さく表示するときは大きめにして、見えるようにする） */
  paint(ctx, t, big = 1) {
    const { width: w, height: h } = ctx.canvas, g = this.gl, { box: [W, H], from: [X, Y] } = this.art, wide = Math.max(W, H * w / h), high = wide * h / w, a = t * Math.PI * 2 / LOOP;
    if (this.canvas.width < w || this.canvas.height < h) { this.canvas.width = Math.max(w, this.canvas.width); this.canvas.height = Math.max(h, this.canvas.height); }
    // 星：周期の始めの 0.3 の間だけ、ふわっと光って消える [宝石からの x, y, 大きさ]
    const star = new Float32Array([[-4.5, -7.5, 18, 2.9, 0], [5, 8, 13, 3.7, .53]].flatMap(([x, y, s, sec, lag]) => { const n = (t / sec + lag) % 1, v = n < .3 ? Math.sin(n / .3 * Math.PI) : 0; return [x, y, s * v]; }));
    g.viewport(0, 0, w, h); g.uniform4f(this.at.view, X + (W - wide) / 2, Y + H - high, wide, high);
    g.uniform3f(this.at.pair, ...this.pair(t)); g.uniform1f(this.at.swing, -.17 * Math.sin(a - .7) - .045 * Math.sin(a * 2));      // ふり子は、左右へ約10度
    g.uniform1f(this.at.t, t); g.uniform1f(this.at.big, big); g.uniform3fv(this.at.star, star); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }
}
