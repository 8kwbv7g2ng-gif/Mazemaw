// 待機：1枚の絵（idle-art.js）の形を、画面が変わるたびに計算して動かす。すそ・髪・そでが風でなびき、宝石がふり子でゆれ、ごく浅く息をする
// 絵は切りかえない：切りかえると、毛先やすその角の形が急に変わって「跳ねて」見えた（ユーザーの指摘）。どの動きも sin の式なので、急に変わる所が無い
// 宝石だけを少しキラキラさせる（ユーザーが選んだ1番）。ゲームに入れるときは、同じ計算を src/client に移す。座標は、切り出した1人（340×562。宝石の中心をそろえてある）。y は下が＋
const LOOP = 3.4, N = 2;      // LOOP＝風と息の1周の秒数、N＝星の数
const VERT = `attribute vec2 p;varying vec2 v;uniform vec4 view;void main(){v=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D tex;uniform vec2 box,from,gem,hem,flare;uniform float t,big,swing,staff;uniform vec3 star[${N}];
const float TAU=6.2832;
float blob(vec2 q,vec2 c,vec2 r){return 1.-smoothstep(.35,1.,length((q-c)/r));}
float wave(float times,float lag){return sin(t*TAU/${LOOP.toFixed(1)}*times-lag);}
float glint(vec2 e,float s){e=abs(e)/s;float r=length(e),w=1.-smoothstep(.7,1.4,r);return exp(-r*r*14.)+.75*w*(exp(-e.x*2.6-e.y*e.y*420.)+exp(-e.y*2.6-e.x*e.x*420.));}      // 十字に光る星
vec4 pic(vec2 p){vec2 u=(p-from)/box;return texture2D(tex,u)*step(.002,u.x)*step(.002,u.y)*step(u.x,.998)*step(u.y,.998);}
vec2 body(vec2 p){      // ごく浅い息：肩から上が、そろって少しだけ上下する。頭は傾けない
  float b=wave(1.,.6);
  return vec2((p.x-172.)*.012*b*blob(p,vec2(172.,245.),vec2(62.,75.)),-1.7*b*(1.-smoothstep(225.,410.,p.y)));
}
vec2 sway(vec2 p){
  float x=0.,y=0.,rod=smoothstep(staff-10.,staff-3.,p.x)*(1.-smoothstep(415.,445.,p.y));      // つえの棒は動かさない
  // すそ：右の端は右へ、左の端は左へ、代わるがわる大きくなびく。先ほど、おくれて動く
  float low=smoothstep(405.,505.,p.y),right=smoothstep(hem.y-90.,hem.y+3.,p.x),left=1.-smoothstep(hem.x-4.,hem.x+84.,p.x),still=smoothstep(498.,510.,p.y);
  float r=right*low*(flare.y+17.*wave(1.,.5+right*.7)),l=left*low*(flare.x+19.*wave(1.,.5+left*.7));
  x+=(r+l+(1.-right-left)*(1.-still)*low*4.5*wave(1.,.3))*(1.-rod);y+=(-.30*max(r,0.)+.42*min(l,0.))*(1.-rod);
  x+=2.4*smoothstep(395.,490.,p.y)*(1.-still)*(1.-rod)*wave(2.,p.y*.03+p.x*.035);      // 布の上を通る、小さなさざ波
  x+=3.2*blob(p,vec2(170.,328.),vec2(41.,38.))*(wave(1.,1.1)+.25*wave(2.,.3));       // そで
  x+=2.4*blob(p,vec2(176.,388.),vec2(42.,26.))*(1.-rod)*wave(1.,1.9);                 // 前かけの先
  // 髪：うしろの、とがった毛先（外がわの約11）だけが、根もとを軸に上下へしなる。頭の丸みと前髪は動かさない（ユーザーの指摘）
  vec2 c=p-vec2(150.,141.);float far=length(c/vec2(45.,40.)),tip=smoothstep(.80,1.04,far)*step(c.x,0.)*smoothstep(113.,126.,p.y)*(1.-smoothstep(167.,174.,p.y)),lag=(p.y-120.)*.028+far;
  vec2 hair=tip*(3.4*wave(1.,lag)+.9*wave(2.,lag*1.6))*normalize(vec2(-c.y,c.x));
  return vec2(x,y)+hair;
}
float drop(vec2 p){return smoothstep(-19.,-17.,p.x-gem.x)*(1.-smoothstep(17.,19.,p.x-gem.x))*smoothstep(-27.5,-25.,p.y-gem.y)*(1.-smoothstep(25.,28.,p.y-gem.y));}      // 宝石の絵がある所
void main(){
  vec2 p=v;for(int i=0;i<9;i++)p=v-body(p)-sway(p);      // 今の場所へ動いてくる、もとの場所をさがす
  vec4 c=pic(p)*(1.-drop(p));
  vec2 hook=gem+vec2(0.,-27.),d=p-hook,k=hook+vec2(cos(swing)*d.x+sin(swing)*d.y,-sin(swing)*d.x+cos(swing)*d.y);      // 宝石：つえの先を中心に、ふり子でゆれる
  vec4 j=pic(k)*drop(k);
  vec2 g=k-gem;float beat=.5+.5*sin(t*TAU/2.8),inside=(1.-smoothstep(.8,1.,length(g/vec2(17.,26.))))*smoothstep(.15,.4,j.b-j.g);
  j.rgb+=inside*vec3(.75,.6,1.)*(.16*beat+.75*pow(max(0.,.5+.5*sin(g.x*.23-g.y*.155+t*1.7)),7.));                   // 宝石の中を、光が通る
  c=j+c*(1.-j.a);
  vec3 add=vec3(.52,.30,1.)*max(0.,exp(-dot(g,g)/545.)-.06)*(.18+.22*beat);                                // 宝石のまわりの、ぼんやりした光
  for(int i=0;i<${N};i++)if(star[i].z>0.)add+=vec3(.88,.92,1.)*glint(g-star[i].xy,star[i].z*big)*star[i].z/20.;
  gl_FragColor=vec4(c.rgb+add,max(c.a,min(1.,max(add.r,max(add.g,add.b)))));
}`;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Idle {
  static async make(art) { return new Idle(art, await load(art.image)); }
  constructor(art, image) {
    this.art = art; this.canvas = document.createElement("canvas");
    const o = { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }, two = this.canvas.getContext("webgl2", o), g = this.gl = two ?? this.canvas.getContext("webgl", o), pr = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); g.attachShader(pr, s); }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(pr, "p"), 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, two ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image); if (two) g.generateMipmap(g.TEXTURE_2D);      // 小さく表示しても、線がちらつかないように
    this.at = Object.fromEntries(["box", "from", "gem", "hem", "flare", "staff", "t", "big", "swing", "star", "view"].map(n => [n, g.getUniformLocation(pr, n)]));
  }
  /** t 秒の姿を、2D の絵 ctx いっぱいに描く。big は星の大きさ（小さく表示するときは大きめにして、見えるようにする） */
  paint(ctx, t, big = 1) {
    const { width: w, height: h } = ctx.canvas, g = this.gl, A = this.art, { box: [W, H], from: [X, Y] } = A, wide = Math.max(W, H * w / h), high = wide * h / w, a = t * Math.PI * 2 / LOOP;
    for (const k of ["box", "from", "gem", "hem", "flare"]) g.uniform2f(this.at[k], ...A[k]); g.uniform1f(this.at.staff, A.staff);
    if (this.canvas.width < w || this.canvas.height < h) { this.canvas.width = Math.max(w, this.canvas.width); this.canvas.height = Math.max(h, this.canvas.height); }
    // 星：周期の始めの 0.3 の間だけ、ふわっと光って消える [宝石からの x, y, 大きさ]
    const star = new Float32Array([[-4.5, -7.5, 18, 2.9, 0], [5, 8, 13, 3.7, .53]].flatMap(([x, y, s, sec, lag]) => { const n = (t / sec + lag) % 1, v = n < .3 ? Math.sin(n / .3 * Math.PI) : 0; return [x, y, s * v]; }));
    g.viewport(0, 0, w, h); g.uniform4f(this.at.view, X + (W - wide) / 2, Y + H - high, wide, high);
    g.uniform1f(this.at.swing, -.17 * Math.sin(a - .7) - .045 * Math.sin(a * 2));      // ふり子は、左右へ約10度
    g.uniform1f(this.at.t, t); g.uniform1f(this.at.big, big); g.uniform3fv(this.at.star, star); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    ctx.clearRect(0, 0, w, h); ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }
}
