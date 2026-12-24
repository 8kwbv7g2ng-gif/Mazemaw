#version 300 es
// 2枚目の工程：shape.glsl の結果に、色・質感・光をのせる。背景は透明のまま。
// 絵柄は、キャラの絵（src/client/art/noa.webp・kiri.webp）に合わせたリアル寄り：本物の素材の色、角のすれと、すき間のさび、
// 細い暗い線、後ろから当たる弱い金色の光。光は大きくやわらかくして、強い照り返しや濃い影は付けない（CGのような立体感は要らない、とユーザーが決めた）。
// 変更前：太い線・塗りの段・斜線のある、漫画寄りの塗り。
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLoc;
uniform float uWear;            // 傷みの強さ（0=新しい、1=古い）
uniform vec3 uCloth, uWrap;     // 布の色、柄に巻いた革の色（物ごとに変える）
out vec4 o;

const float S = 512.0;          // 線の太さなどは、512×512 の絵での画素数で書く
const vec3 INK = vec3(0.040, 0.032, 0.040);

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float f3(vec3 p) { return n3(p) * 0.52 + n3(p * 2.1 + 4.0) * 0.27 + n3(p * 4.3 + 9.0) * 0.14 + n3(p * 8.7 + 2.0) * 0.07; }

vec4 geo(vec2 px) { return texture(uGeo, px / S); }
vec4 mat(vec2 px) { return texture(uMat, px / S); }
bool is(float m, float k) { return abs(m - k) < 0.5; }

/** まわりの光：左上の大きな窓、右後ろの暖かい灯り、左下の弱い青。b＝ぼけ（ざらつき） */
vec3 env(vec3 r, float b)
{
    vec3 c = mix(vec3(0.050, 0.048, 0.056), vec3(0.36, 0.38, 0.42), smoothstep(-0.7 - b, 0.9 + b, r.y));
    float key = dot(r, normalize(vec3(-0.50, 0.70, 0.55)));
    c += vec3(1.55, 1.50, 1.42) * smoothstep(0.62 - b * 1.3, 0.96, key) * mix(1.0, 0.62, b);
    c += vec3(0.85, 0.52, 0.24) * smoothstep(0.35 - b, 0.95, dot(r, normalize(vec3(0.85, 0.25, -0.35)))) * mix(1.0, 0.6, b);
    c += vec3(0.10, 0.14, 0.21) * smoothstep(0.1 - b, 1.0, dot(r, normalize(vec3(-0.80, -0.35, 0.35))));
    c *= 1.0 - 0.38 * exp(-pow((r.y + 0.02) / (0.14 + b * 0.5), 2.0)) * smoothstep(0.9, 0.2, abs(r.x));      // 遠くの暗い壁
    return c;
}

/** 傷：長さ・向き・細さの違う引っかき傷 */
float scratch(vec3 p, float seed) { float a = n3(p * 1.7 + seed) * 5.0; vec2 d = vec2(cos(a), sin(a)); float u = dot(p.xy, d), v = dot(p.xy, vec2(-d.y, d.x)) + p.z * 0.6; return smoothstep(0.80, 0.93, n3(vec3(u * 7.0, v * 95.0, seed))); }

/** 深い傷：まばらで、太く短い */
float gouge(vec3 p, float seed) { float a = n3(p * 1.1 + seed) * 6.0 + 0.6; vec2 d = vec2(cos(a), sin(a)); float u = dot(p.xy, d), v = dot(p.xy, vec2(-d.y, d.x)) + p.z * 0.5; return smoothstep(0.80, 0.88, n3(vec3(u * 3.2, v * 88.0, seed))) * smoothstep(0.40, 0.55, n3(p * 3.4 + seed * 2.0)); }

void main()
{
    vec2 px = gl_FragCoord.xy * (S / uRes.x);
    vec4 g = geo(px), m = mat(px), l = texture(uLoc, px / S);
    // 外の線：形の外側に、細い暗い線（キャラの絵のふちと同じくらい）
    float wd = mix(1.3, 2.2, n2(px * 0.03 + 7.0)), near = 0.0;
    for (int i = 0; i < 16; i++) { float a = float(i) * 0.3927; near = max(near, step(-5.0, geo(px + vec2(cos(a), sin(a)) * wd).w)); near = max(near, step(-5.0, geo(px + vec2(cos(a), sin(a)) * wd * 0.5).w)); }
    if (g.w < -5.0) { o = vec4(INK * near, near); return; }

    vec3 n = g.xyz, P = l.xyz; float mt = floor(m.x + 0.5), ao = m.y, sh = m.z, gr = m.w, mk = l.w;
    bool metal = mt <= 4.0;
    // 角とすき間：近くの向きの変わり方を見る（＋＝出っぱった角、－＝すき間）
    float cv = 0.0, cs = 0.0;
    for (int i = 0; i < 3; i++)
    {
        float w = i == 0 ? 0.8 : i == 1 ? 1.8 : 3.6; vec4 a = geo(px + vec2(w, 0)), b = geo(px - vec2(w, 0)), d = geo(px + vec2(0, w)), u = geo(px - vec2(0, w));
        float c = (a.w < -5.0 ? 0.0 : a.x) - (b.w < -5.0 ? 0.0 : b.x) + (d.w < -5.0 ? 0.0 : d.y) - (u.w < -5.0 ? 0.0 : u.y);
        if (min(min(a.w, b.w), min(d.w, u.w)) < -5.0) c = 0.25;
        if (i < 2) cs = max(cs, c); cv += c * 0.33;
    }
    float big = f3(P * 2.6 + 2.0), tone = f3(P * 8.0 + 6.0), grit = f3(P * 30.0 + 1.0), micro = n3(P * 85.0);
    float edge = smoothstep(0.16, 0.75, cs) * smoothstep(0.30, 0.62, f3(P * 14.0 + 20.0) + 0.15), dirt = clamp((1.0 - ao) * 1.1 + smoothstep(0.02, -0.5, cv) * 0.8, 0.0, 1.0);

    // 素材ごとの色（光の計算用の明るさ）、ざらつき、でこぼこ
    vec3 al = vec3(0.2); float ro = 0.6, me = 0.0, bump = 0.05, freq = 30.0; vec3 st = vec3(1.0);
    vec3 rustA = mix(vec3(0.060, 0.027, 0.017), vec3(0.235, 0.092, 0.036), smoothstep(0.30, 0.72, f3(P * 17.0 + 8.0))); rustA = mix(rustA, vec3(0.36, 0.17, 0.065), smoothstep(0.58, 0.74, grit) * 0.6);
    float rust = smoothstep(0.65 - 0.36 * uWear, 0.79 - 0.26 * uWear, f3(P * vec3(5.0, 3.6, 5.0) + 11.0) * 0.85 + dirt * 0.42 + (grit - 0.5) * 0.24) * smoothstep(0.08, 0.35, uWear);
    if (is(mt, 1.0)) { al = mix(vec3(0.215, 0.212, 0.215), vec3(0.335, 0.330, 0.330), tone); al = mix(al, vec3(0.085, 0.080, 0.082), smoothstep(0.50, 0.70, big + (grit - 0.5) * 0.25) * 0.62); ro = 0.42 + 0.20 * tone; me = 1.0; bump = 0.055; freq = 13.0; }
    if (is(mt, 2.0)) { al = vec3(0.440, 0.448, 0.465) * (0.93 + 0.10 * tone); al = mix(al, vec3(0.150, 0.138, 0.130), smoothstep(0.50, 0.74, big * 0.75 + dirt * 0.30 + (grit - 0.5) * 0.22) * 0.70); ro = 0.25 + 0.14 * big; me = 1.0; bump = 0.010; freq = 9.0; }
    if (is(mt, 3.0)) { al = vec3(0.250, 0.232, 0.220) * (0.65 + 0.7 * tone); ro = 0.55; me = 1.0; bump = 0.13; freq = 26.0; }
    if (is(mt, 4.0)) { al = mix(vec3(0.470, 0.290, 0.110), vec3(0.115, 0.080, 0.042), clamp(dirt * 1.3 + smoothstep(0.46, 0.72, big) * 0.65, 0.0, 0.94)); ro = 0.28 + 0.22 * tone; me = 1.0; bump = 0.025; freq = 16.0; }
    if (is(mt, 5.0) || is(mt, 12.0))
    {
        al = is(mt, 5.0) ? vec3(0.165, 0.068, 0.029) : vec3(0.080, 0.035, 0.019); al *= 0.62 + 0.75 * big; al = mix(al, al * vec3(0.50, 0.42, 0.42), smoothstep(0.48, 0.70, tone) * 0.55);
        al = mix(al, vec3(0.330, 0.185, 0.095), clamp(edge * 0.75 + smoothstep(0.64, 0.78, f3(P * 6.0 + 30.0)) * 0.30 * uWear, 0.0, 0.85)); ro = 0.50 + 0.18 * tone; bump = 0.085; freq = 42.0;
    }
    if (is(mt, 6.0))
    {
        float id = floor(P.x / 0.262 + 0.5), wob = 2.2 * n3(vec3(P.xy * vec2(3.0, 1.2), id)), gn = n3(vec3(P.x * 62.0 + wob * 2.0, P.y * 2.4, id * 5.0)), ring = 0.5 + 0.5 * sin(P.x * 46.0 + wob * 6.0 + h2(vec2(id, 1.0)) * 6.0);
        float kn = min(length((P.xy - vec2(-0.27, 0.50)) * vec2(1.0, 0.50)), length((P.xy - vec2(0.53, -0.44)) * vec2(1.0, 0.50)));
        al = mix(vec3(0.200, 0.110, 0.055), vec3(0.105, 0.054, 0.028), ring * 0.55 + 0.2) * (0.70 + 0.55 * h2(vec2(id, 3.0))); al = mix(al, vec3(0.150, 0.128, 0.105), smoothstep(0.42, 0.72, big) * 0.50);      // 日に焼けた灰色
        al *= 1.0 - 0.60 * smoothstep(0.58, 0.80, gn); al *= 1.0 - 0.75 * smoothstep(0.050, 0.020, kn); al = mix(al, vec3(0.30, 0.20, 0.12), edge * 0.5);
        ro = 0.78; bump = 0.10; freq = 24.0; st = vec3(2.2, 0.12, 1.0);
    }
    if (is(mt, 7.0)) { float wv = sin((P.x + P.y * 0.12) * 210.0) * sin((P.y - P.x * 0.12) * 210.0); al = uCloth * uCloth * (0.72 + 0.42 * big) * (1.0 + 0.10 * wv); al = mix(al, al * vec3(0.52, 0.42, 0.34), smoothstep(0.42, 0.68, tone * 0.5 + big * 0.5 + dirt * 0.25) * 0.88); ro = 0.92; bump = 0.045; freq = 50.0; }
    if (is(mt, 8.0)) { al = uWrap * uWrap * (0.70 + 0.55 * big); al = mix(al, uWrap * 0.75, edge * 0.45); ro = 0.46; bump = 0.06; freq = 46.0; }
    if (is(mt, 9.0)) { al = vec3(0.300, 0.190, 0.092) * (0.62 + 0.70 * tone) * (0.80 + 0.35 * micro); ro = 0.90; bump = 0.10; freq = 60.0; }
    if (is(mt, 10.0)) { al = vec3(0.030, 0.022, 0.019) * (0.7 + 0.6 * tone); ro = 0.85; }
    if (is(mt, 11.0)) { al = mix(vec3(0.47, 0.37, 0.235), vec3(0.23, 0.145, 0.075), smoothstep(0.46, 0.78, big + (1.0 - ao) * 0.5)); ro = 0.88; bump = 0.03; freq = 40.0; }

    // さび：すき間から広がる。さびた所は金属の光り方をしない
    if (metal && !is(mt, 4.0)) { al = mix(al, rustA, rust * 0.94); me = mix(me, 0.0, rust); ro = mix(ro, 0.90, rust); bump = mix(bump, 0.16, rust); }
    if (metal) { al = mix(al, al * 0.30, dirt * 0.45); al = mix(al, is(mt, 4.0) ? vec3(0.80, 0.56, 0.26) : vec3(0.60, 0.60, 0.62), edge * (1.0 - rust * 0.7) * 0.70); ro = mix(ro, 0.30, edge * 0.5); }
    else al *= 1.0 - 0.72 * dirt;

    vec3 q = P * freq * st, e = vec3(0.35, 0.0, 0.0); float k0 = f3(q);
    vec3 nb = normalize(n - vec3(f3(q + e.xyy) - k0, f3(q + e.yxy) - k0, f3(q + e.yyx) - k0) * bump * 3.6);

    // 傷
    float sc = 0.0;
    if (metal || is(mt, 5.0) || is(mt, 12.0) || is(mt, 6.0))
    {
        float am = (is(mt, 2.0) ? 0.95 : is(mt, 4.0) ? 0.70 : metal ? 1.1 : 0.85) * (0.45 + 0.7 * uWear);
        sc = max(scratch(P, 3.0), scratch(P * 1.3, 11.0) * 0.8) * am; float ds = scratch(P * 0.9, 23.0) * am;
        al = mix(al, metal ? vec3(0.60) : al * 2.1 + 0.02, sc * (1.0 - rust) * 0.55); al *= 1.0 - min(ds, 1.0) * 0.65;
        float gx = gouge(P, 5.0) * am, gy = gouge(P + vec3(0.004, -0.006, 0.0), 5.0) * am;                                         // 深い傷。右下のふちが光る
        al = mix(al, metal ? vec3(0.62) : al * 2.4 + 0.03, clamp(gy - gx, 0.0, 1.0) * (1.0 - rust) * 0.7); al *= 1.0 - clamp(gx, 0.0, 1.0) * 0.78; ro = mix(ro, 0.9, clamp(gx, 0.0, 1.0));
    }

    // 光
    vec3 V = vec3(0, 0, 1), R = reflect(-V, nb); float occ = mix(0.35, 1.0, ao), soft = mix(0.58, 1.0, sh);
    if (is(mt, 2.0) || is(mt, 1.0)) R = normalize(R + vec3(0.0, 1.0, 0.0) * 0.05 * (n3(vec3(P.x * 140.0, P.y * 5.0, 2.0)) - 0.5));      // みがいた筋
    float fr = pow(1.0 - max(nb.z, 0.0), 4.0);
    vec3 dif = env(nb, 0.95) * al, spec = env(R, ro) * mix(vec3(0.045), al, me) * (1.0 + 1.2 * fr);
    vec3 col = (dif * (1.0 - me) * 2.35 + spec * mix(1.0, 1.75, me)) * occ * soft;
    if (is(mt, 7.0) || is(mt, 9.0)) col += al * vec3(0.55, 0.52, 0.50) * pow(1.0 - max(n.z, 0.0), 3.0) * ao;                      // 布の毛羽
    col *= 1.0 - 0.72 * smoothstep(0.25, 0.95, gr);                                                                                  // 溝
    vec3 thread = vec3(0.42, 0.30, 0.17) * env(nb, 0.95) * 2.2 * occ; col = mix(col, thread, clamp(mk, 0.0, 1.0) * 0.62);            // 縫い目
    col *= 1.0 - 0.45 * smoothstep(0.0, 1.0, clamp(mk, 0.0, 1.0) * (1.0 - mk) * 4.0);

    // 明るさを画面の色へ
    col = 1.0 - exp(-col * (me > 0.5 ? 0.185 : 0.30)); col = pow(col, vec3(1.0 / 2.2)); col = mix(col, smoothstep(0.0, 1.0, col), 0.60);
    col = mix(vec3(dot(col, vec3(0.30, 0.59, 0.11))), col, 0.80) * vec3(1.0, 0.985, 0.955);                                         // 渋く：あざやかさを落とし、少しくすませる（ユーザーが決めた）
    float br = f2(px * vec2(0.10, 0.16) + n.xy * 4.0) - 0.5; col *= 1.0 + br * (is(mt, 2.0) ? 0.05 : 0.13);                                                 // 筆のむら（キャラの絵と同じ、手描きの感じ）

    // 物の切れ目に、細い暗い線
    float w = mix(0.55, 1.0, n2(px * 0.04 + 3.0)); vec2 c = px + (vec2(n2(px * 0.10), n2(px * 0.10 + 40.0)) - 0.5) * 0.8; if (geo(c).w < -5.0) c = px;
    vec4 a = geo(c + vec2(w, 0)), b = geo(c - vec2(w, 0)), d = geo(c + vec2(0, w)), u = geo(c - vec2(0, w)), k = geo(c);
    float dz = max(abs(a.w + b.w - 2.0 * k.w), abs(d.w + u.w - 2.0 * k.w)), m0 = mat(c).x;
    float dm = max(max(abs(mat(c + vec2(w, 0)).x - m0), abs(mat(c - vec2(w, 0)).x - m0)), max(abs(mat(c + vec2(0, w)).x - m0), abs(mat(c - vec2(0, w)).x - m0)));
    float cut = max(smoothstep(0.016, 0.050, dz), step(0.5, dm) * 0.85); if (k.w < -5.0 || min(min(a.w, b.w), min(d.w, u.w)) < -5.0) cut = 0.0;
    col = mix(col, INK, cut * 0.86);

    // 後ろからの、弱い金色の光（右と上のふちだけ）
    float rw = 0.0; for (int i = 1; i <= 4; i++) { float fi = float(i) * 0.9; rw += step(geo(px + normalize(vec2(1.0, 0.35)) * fi).w, -5.0) + 0.6 * step(geo(px + normalize(vec2(0.3, 1.0)) * fi).w, -5.0); }
    if (!is(mt, 10.0)) col += vec3(1.0, 0.70, 0.36) * clamp(rw / 4.0, 0.0, 1.0) * 0.46 * (0.5 + 0.5 * smoothstep(0.25, 0.55, n2(px * 0.05 + 21.0)));
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
