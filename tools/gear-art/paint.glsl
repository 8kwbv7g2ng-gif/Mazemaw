#version 300 es
// 2枚目の工程：shape.glsl の結果に、塗りとペンの線をのせる。背景は透明のまま。
// 絵柄はキャラの絵（src/client/art/noa.webp・kiri.webp）に合わせる：深く濃い色、細かい傷とさび、革と真ちゅうの茶、
// 後ろから当たる金色の光のふち。小さく出しても形が分かるように、外の線は太めにする。
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLoc;
uniform float uWear;            // 傷みの強さ（0=新しい、1=古い）
uniform vec3 uCloth, uWrap;     // 布の色、柄に巻いたひもの色（物ごとに変える）
out vec4 o;

const float S = 512.0;          // 線の太さなどは、512×512 の絵での画素数で書く
const vec3 INK = vec3(0.050, 0.040, 0.060), RIM = vec3(1.0, 0.74, 0.38), COOL = vec3(0.50, 0.62, 0.86);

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
float f3(vec3 p) { return n3(p) * 0.55 + n3(p * 2.2 + 4.0) * 0.30 + n3(p * 4.7 + 9.0) * 0.15; }

vec4 geo(vec2 px) { return texture(uGeo, px / S); }
vec4 mat(vec2 px) { return texture(uMat, px / S); }
bool is(float m, float k) { return abs(m - k) < 0.5; }

/** みがいた金属に映る、まわりの景色：上は明るく、水平線は暗く、下は暖かい */
float sky(vec3 r) { return 0.20 + 0.80 * smoothstep(0.02, 0.72, r.y - r.x * 0.45) + 0.30 * smoothstep(-0.10, -0.75, r.y) + 0.55 * exp(-pow((r.x - 0.62) / 0.20, 2.0)); }

void main()
{
    vec2 px = gl_FragCoord.xy * (S / uRes.x);
    vec2 jig = (vec2(n2(px * 0.075), n2(px * 0.075 + 40.0)) - 0.5) * 2.2;                 // 線を、手描きのように少しゆらす
    vec4 g = geo(px), m = mat(px), l = texture(uLoc, px / S);
    // 外の線：形の外側に、太さが少し変わる線を引く
    float wd = mix(2.8, 4.6, n2(px * 0.022 + 7.0)), near = 0.0;
    for (int i = 0; i < 20; i++) { float a = float(i) * 0.314159; near = max(near, step(-5.0, geo(px + jig * 0.5 + vec2(cos(a), sin(a)) * wd).w)); near = max(near, step(-5.0, geo(px + jig * 0.5 + vec2(cos(a), sin(a)) * wd * 0.5).w)); }
    if (g.w < -5.0) { o = vec4(INK * near, near); return; }

    vec3 n = g.xyz, P = l.xyz; float mt = floor(m.x + 0.5), ao = m.y, sh = m.z, gr = m.w, mk = l.w;
    bool metal = mt <= 4.0;
    float fine = f2(px * 0.55) - 0.5, brush = f2(px * vec2(0.055, 0.085) + n.xy * 3.0) - 0.5, big = f3(P * 3.1 + 2.0), tone = f3(P * 9.0 + 6.0);

    // 材質ごとの色（暗い所・中間・明るい所）と、表面のでこぼこ
    vec3 dk = vec3(0.10, 0.09, 0.13), md = vec3(0.5), lt = vec3(0.9); float rough = 0.05, gloss = 0.0, freq = 16.0; vec3 stretch = vec3(1.0);
    float rust = smoothstep(0.62 - 0.26 * uWear, 0.82 - 0.24 * uWear, f3(P * 5.0 + 11.0) * 0.75 + (1.0 - ao) * 0.35 + 0.10 * tone) * smoothstep(0.10, 0.35, uWear);
    vec3 rustC = mix(vec3(0.21, 0.115, 0.080), vec3(0.47, 0.265, 0.155), tone);
    if (is(mt, 1.0)) { dk = vec3(0.065, 0.065, 0.090); md = vec3(0.235, 0.240, 0.285); lt = vec3(0.62, 0.62, 0.67); rough = 0.13; gloss = 0.42; freq = 12.0; }
    if (is(mt, 2.0)) { dk = vec3(0.085, 0.10, 0.17); md = vec3(0.36, 0.43, 0.54); lt = vec3(0.93, 0.96, 1.0); rough = 0.02; gloss = 0.92; }
    if (is(mt, 3.0)) { dk = vec3(0.09, 0.07, 0.08); md = vec3(0.30, 0.26, 0.25); lt = vec3(0.68, 0.62, 0.57); rough = 0.22; gloss = 0.26; freq = 15.0; }
    if (is(mt, 4.0)) { dk = vec3(0.15, 0.075, 0.045); md = vec3(0.56, 0.36, 0.14); lt = vec3(1.0, 0.82, 0.47); rough = 0.05; gloss = 0.75; }
    if (is(mt, 5.0)) { dk = vec3(0.095, 0.050, 0.050); md = vec3(0.355, 0.195, 0.115); lt = vec3(0.72, 0.47, 0.30); rough = 0.12; gloss = 0.14; freq = 22.0; }
    if (is(mt, 12.0)) { dk = vec3(0.070, 0.040, 0.045); md = vec3(0.24, 0.130, 0.085); lt = vec3(0.60, 0.37, 0.24); rough = 0.10; gloss = 0.20; freq = 22.0; }
    if (is(mt, 6.0)) { dk = vec3(0.095, 0.060, 0.055); md = vec3(0.43, 0.275, 0.155); lt = vec3(0.83, 0.62, 0.40); rough = 0.16; gloss = 0.05; freq = 20.0; stretch = vec3(2.2, 0.16, 1.0); }
    if (is(mt, 7.0)) { dk = uCloth * 0.20; md = uCloth * 0.72; lt = mix(uCloth * 1.55, vec3(1.0, 0.95, 0.86), 0.22); rough = 0.07; freq = 34.0; }
    if (is(mt, 8.0)) { dk = uWrap * 0.24; md = uWrap; lt = mix(uWrap * 2.0, vec3(0.9), 0.20); rough = 0.05; gloss = 0.10; freq = 30.0; }
    if (is(mt, 9.0)) { dk = vec3(0.14, 0.085, 0.060); md = vec3(0.53, 0.37, 0.20); lt = vec3(0.93, 0.76, 0.50); rough = 0.10; freq = 40.0; }
    if (is(mt, 10.0)) { dk = vec3(0.045, 0.036, 0.052); md = vec3(0.13, 0.095, 0.095); lt = vec3(0.24, 0.18, 0.16); rough = 0.05; }
    if (is(mt, 11.0)) { dk = vec3(0.24, 0.18, 0.15); md = vec3(0.66, 0.56, 0.42); lt = vec3(0.95, 0.88, 0.72); rough = 0.04; freq = 26.0; }

    vec3 q = P * freq * stretch, e = vec3(0.30, 0.0, 0.0); float k0 = f3(q);
    vec3 nb = normalize(n - vec3(f3(q + e.xyy) - k0, f3(q + e.yxy) - k0, f3(q + e.yyx) - k0) * rough * 4.0);

    // 明るさ：左上の手前からの光。右の後ろから、金色の光がふちに当たる
    vec3 L = normalize(vec3(-0.55, 0.75, 0.62)), V = vec3(0, 0, 1);
    float dif = max(dot(nb, L), 0.0) * mix(0.25, 1.0, sh), hemi = 0.5 + 0.5 * nb.y;
    float v = ao * (0.10 + 0.17 * hemi + 0.66 * dif) + 0.05 * nb.z * ao;
    if (gloss > 0.0)
    {
        vec3 r = reflect(-V, nb); float refl = sky(r) * mix(0.72, 1.0, sh) * (0.55 + 0.45 * ao);
        v = mix(v, refl * 0.78, gloss * 0.62);
        v += gloss * 0.55 * pow(max(dot(nb, normalize(L + V)), 0.0), mix(14.0, 60.0, gloss)) * sh;
    }
    v += brush * 0.13 + fine * 0.07 - 0.16 * gr;
    float st = 6.0, qv = v * st + brush * 0.7, band = (floor(qv) + smoothstep(0.28, 0.72, fract(qv))) / st;       // 塗りの段を、うっすら残す
    v = clamp(mix(v, band, 0.50), 0.0, 1.0);

    // もよう
    if (is(mt, 6.0))
    {
        float id = floor(P.x / 0.262 + 0.5), gn = n3(vec3(P.x * 40.0 + 3.5 * n3(vec3(P.xy * vec2(3.0, 2.0), id)), P.y * 2.2, id * 5.0));
        md *= 0.80 + 0.36 * h2(vec2(id, 3.0)); md = mix(md, md * vec3(0.92, 1.0, 1.02), big);
        v -= 0.17 * smoothstep(0.56, 0.80, gn); v += 0.07 * smoothstep(0.40, 0.16, gn);
        float knot = length((P.xy - vec2(-0.27, 0.50)) * vec2(1.0, 0.55)); knot = min(knot, length((P.xy - vec2(0.53, -0.44)) * vec2(1.0, 0.55)));      // 節
        v -= 0.26 * smoothstep(0.048, 0.022, knot) + 0.10 * smoothstep(0.55, 0.90, sin(knot * 130.0)) * smoothstep(0.12, 0.05, knot);
    }
    if (is(mt, 5.0) || is(mt, 12.0))
    {
        md = mix(md, md * vec3(0.66, 0.60, 0.66), smoothstep(0.45, 0.72, big)); lt = mix(lt, lt * vec3(1.0, 0.92, 0.84), tone);
        v += 0.10 * smoothstep(0.60, 0.80, f3(P * 7.0 + 30.0)) * (0.3 + uWear);                                       // こすれて明るい所
    }
    if (is(mt, 7.0)) { v += 0.035 * (step(0.5, fract((P.x + P.y) * 52.0)) - 0.5); md = mix(md, md * vec3(0.80, 0.72, 0.68), smoothstep(0.52, 0.78, big) * 0.8); }
    if (is(mt, 11.0)) md = mix(md, vec3(0.45, 0.33, 0.22), smoothstep(0.55, 0.80, big) * 0.6);
    if (metal && !is(mt, 4.0))
    {
        md = mix(md, rustC * 0.95, rust * 0.92); lt = mix(lt, rustC * 1.45, rust * 0.80); v = mix(v, v * 0.80 + 0.05, rust);
        if (is(mt, 1.0)) v += 0.10 * (n3(P * vec3(11.0, 9.0, 11.0) + 3.0) - 0.5);                                   // たたいて延ばした、むら
    }
    if (is(mt, 4.0)) { float p = smoothstep(0.52, 0.76, f3(P * 6.0 + 3.0)) * (0.35 + 0.5 * uWear); md = mix(md, vec3(0.30, 0.25, 0.14), p); lt = mix(lt, vec3(0.70, 0.58, 0.36), p); }
    v = clamp(v, 0.0, 1.0);
    vec3 col = v < 0.42 ? mix(dk, md, v / 0.42) : mix(md, lt, (v - 0.42) / 0.58);

    // 傷：短い線を、暗い線と明るい線で入れる
    if (metal || is(mt, 5.0) || is(mt, 6.0) || is(mt, 12.0))
    {
        float am = metal ? (is(mt, 2.0) ? 0.35 : is(mt, 4.0) ? 0.4 : 0.9) : 0.6; am *= 0.45 + 0.75 * uWear;
        float s1 = n3(vec3(P.x * 8.0 + P.y * 5.0, P.y * 40.0 - P.x * 16.0, 1.0)), s2 = n3(vec3(P.x * 34.0 + P.y * 22.0, P.y * 7.0 - P.x * 4.0, 7.0)), s3 = n3(vec3(P.x * 9.0 - P.y * 7.0, P.y * 42.0 + P.x * 20.0, 3.0));
        col *= 1.0 - (smoothstep(0.74, 0.88, s1) * 0.50 + smoothstep(0.78, 0.92, s2) * 0.35) * am;
        col += lt * 0.42 * smoothstep(0.80, 0.93, s3) * smoothstep(0.15, 0.5, v) * am;
    }
    // 布のほつれ・縫い目
    col = mix(col, vec3(0.86, 0.70, 0.47) * (0.35 + 0.80 * v), clamp(mk, 0.0, 1.0) * 0.68);

    // 溝は、ペンで濃くなぞる
    col = mix(col, INK, smoothstep(0.35, 0.95, gr) * 0.72);
    // 影の所に、ペンの斜線を重ねる
    float wob = f2(px * 0.03) * 12.0, hs = abs(fract((px.x * 0.70 + px.y + wob) / 6.4) - 0.5) * 2.0;
    float hatch = smoothstep(0.50, 0.86, hs) * smoothstep(0.34, 0.10, v) * smoothstep(0.30, 0.52, n2(px * 0.05));
    col = mix(col, INK, hatch * 0.50);

    // 中の線：物の切れ目・材質の境目・へこんだ角は暗く、出っぱった角は明るい線
    float w = mix(0.9, 1.7, n2(px * 0.03 + 3.0)); vec2 c = px + jig;
    if (geo(c).w < -5.0) c = px;
    vec4 a = geo(c + vec2(w, 0)), b = geo(c - vec2(w, 0)), d = geo(c + vec2(0, w)), u = geo(c - vec2(0, w)), k = geo(c);
    float dz = max(abs(a.w + b.w - 2.0 * k.w), abs(d.w + u.w - 2.0 * k.w));
    float dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), conv = (a.x - b.x) + (d.y - u.y);
    float m0 = mat(c).x, dm = max(max(abs(mat(c + vec2(w, 0)).x - m0), abs(mat(c - vec2(w, 0)).x - m0)), max(abs(mat(c + vec2(0, w)).x - m0), abs(mat(c - vec2(0, w)).x - m0)));
    float cut = max(smoothstep(0.022, 0.055, dz), step(0.5, dm)), dent = smoothstep(0.22, 0.60, dn) * smoothstep(0.20, -0.20, conv);
    float edge = smoothstep(0.22, 0.80, conv) * (1.0 - cut) * smoothstep(0.24, 0.50, n2(px * 0.06 + 3.0));
    col = mix(col, lt * 1.06, clamp(edge, 0.0, 1.0) * (metal ? 0.80 : 0.45) * (0.45 + 0.55 * sh));
    col = mix(col, INK, max(cut, dent * 0.75) * (0.72 + 0.28 * smoothstep(0.15, 0.45, n2(px * 0.05 + 13.0))) * 0.94);

    // 後ろからの金色の光：右と上のふちに、細く入れる。左下のふちには、弱い青の照り返し
    float rw = 0.0, cw = 0.0;
    for (int i = 1; i <= 5; i++)
    {
        float fi = float(i) * 1.5;
        rw += step(geo(px + normalize(vec2(1.0, 0.42)) * fi).w, -5.0); rw += 0.7 * step(geo(px + normalize(vec2(0.35, 1.0)) * fi).w, -5.0);
        cw += step(geo(px - normalize(vec2(0.9, 0.8)) * fi).w, -5.0);
    }
    float gapR = 0.55 + 0.45 * smoothstep(0.25, 0.5, n2(px * 0.04 + 21.0));
    float back = pow(1.0 - max(n.z, 0.0), 2.2) * smoothstep(-0.1, 0.7, n.x * 0.8 + n.y * 0.45);
    if (!is(mt, 10.0)) { col += RIM * (clamp(rw / 5.0, 0.0, 1.0) * 0.62 * gapR + back * 0.30 * ao); col += COOL * clamp(cw / 5.0, 0.0, 1.0) * 0.17; }

    col *= 1.0 + fine * 0.12 + brush * 0.05;                    // 紙のむら
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
