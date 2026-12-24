#version 300 es
// 2枚目の工程：shape.glsl の結果に、塗りとペンの線をのせる。まわりは透明。
// 絵柄は、キャラの絵と階の背景（tools/backdrop/paint.glsl）に合わせる：細くゆれるペンの線、影の斜線、使いこんだ傷、角の細い光。
// 小さく出す（カードの中で約60px）ので、背景より線を太く、色の差を大きくして、形で見分けられるようにする。
precision highp float;
#define ITEM 0
uniform vec2 uRes;
uniform vec3 uFit;                     // shape.glsl と同じ
uniform sampler2D uGeo, uMat, uLoc;
out vec4 o;

const float LEATHER = 1.0, SOLE = 2.0, CLOTH = 3.0, BRASS = 4.0, STEEL = 5.0, WOOD = 6.0, PAPER = 7.0, STONE = 8.0, PLUME = 9.0, GLASS = 10.0, CORK = 11.0,
    CORD = 12.0, FLAME = 13.0, POWDER = 14.0, INSIDE = 15.0, BRONZE = 16.0, LEAF = 17.0, TEAL = 18.0, BONE = 19.0, COIN = 20.0, RUNE = 21.0, NAVY = 22.0, MOSS = 23.0, SILVER = 24.0, PLUME2 = 25.0,
    EYE = 26.0, GEM = 27.0, FAWN = 28.0, FAWN2 = 29.0, CERAMIC = 30.0, HERB = 31.0, GAUZE = 32.0;
const vec3 KEY = vec3(-0.50, 0.72, -0.58);
const vec3 INK = vec3(0.055, 0.045, 0.075);        // ペンの色。画面の地（skin.ts の dark #14111a）に寄せる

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
float f3(vec3 p) { return n3(p) * 0.6 + n3(p * 2.2 + 4.0) * 0.4; }

vec2 uvOf(vec2 px) { return vec2(px.x / 256.0, 1.0 - px.y / 256.0); }
vec4 geo(vec2 px) { return texture(uGeo, uvOf(px)); }
float matAt(vec2 px) { return texture(uMat, uvOf(px)).x; }

/** 材質ごとの色（暗い所・中間・明るい所）と、てかり */
void pal(float m, out vec3 a, out vec3 b, out vec3 c, out float gloss)
{
    a = vec3(0.12, 0.09, 0.12); b = vec3(0.5); c = vec3(0.9); gloss = 0.0;
    if (m == LEATHER) { a = vec3(0.17, 0.09, 0.08); b = vec3(0.52, 0.31, 0.18); c = vec3(0.83, 0.59, 0.37); gloss = 0.25; }
    if (m == SOLE)    { a = vec3(0.10, 0.06, 0.07); b = vec3(0.30, 0.18, 0.14); c = vec3(0.56, 0.38, 0.27); gloss = 0.20; }
    if (m == CLOTH)   { a = vec3(0.24, 0.17, 0.16); b = vec3(0.65, 0.53, 0.40); c = vec3(0.93, 0.85, 0.69); }
    if (m == BRASS)   { a = vec3(0.20, 0.11, 0.07); b = vec3(0.68, 0.45, 0.18); c = vec3(0.97, 0.82, 0.48); gloss = 0.85; }
    if (m == COIN)    { a = vec3(0.24, 0.13, 0.06); b = vec3(0.78, 0.54, 0.18); c = vec3(1.00, 0.88, 0.52); gloss = 0.85; }
    if (m == STEEL)   { a = vec3(0.12, 0.12, 0.17); b = vec3(0.43, 0.46, 0.53); c = vec3(0.86, 0.89, 0.94); gloss = 0.80; }
    if (m == SILVER)  { a = vec3(0.16, 0.17, 0.23); b = vec3(0.56, 0.61, 0.66); c = vec3(0.95, 0.97, 0.97); gloss = 1.00; }
    if (m == WOOD)    { a = vec3(0.17, 0.09, 0.07); b = vec3(0.50, 0.29, 0.16); c = vec3(0.80, 0.55, 0.32); gloss = 0.20; }
    if (m == PAPER)   { a = vec3(0.32, 0.25, 0.25); b = vec3(0.77, 0.68, 0.53); c = vec3(0.98, 0.93, 0.80); }
    if (m == STONE)   { a = vec3(0.13, 0.12, 0.17); b = vec3(0.41, 0.41, 0.46); c = vec3(0.74, 0.73, 0.72); }
    if (m == MOSS)    { a = vec3(0.10, 0.13, 0.11); b = vec3(0.31, 0.41, 0.22); c = vec3(0.60, 0.68, 0.38); }
    if (m == PLUME)   { a = vec3(0.32, 0.36, 0.46); b = vec3(0.76, 0.81, 0.85); c = vec3(1.00, 0.99, 0.95); }
    if (m == PLUME2)  { a = vec3(0.36, 0.33, 0.38); b = vec3(0.85, 0.81, 0.74); c = vec3(1.00, 0.98, 0.91); }
    if (m == CORK)    { a = vec3(0.24, 0.14, 0.10); b = vec3(0.64, 0.44, 0.27); c = vec3(0.88, 0.69, 0.46); }
    if (m == CORD)    { a = vec3(0.23, 0.06, 0.08); b = vec3(0.68, 0.22, 0.19); c = vec3(0.94, 0.51, 0.39); }
    if (m == BRONZE)  { a = vec3(0.08, 0.13, 0.14); b = vec3(0.26, 0.45, 0.40); c = vec3(0.62, 0.80, 0.66); gloss = 0.55; }
    if (m == LEAF)    { a = vec3(0.08, 0.16, 0.12); b = vec3(0.28, 0.52, 0.28); c = vec3(0.66, 0.83, 0.45); gloss = 0.10; }
    if (m == TEAL)    { a = vec3(0.06, 0.12, 0.18); b = vec3(0.16, 0.41, 0.47); c = vec3(0.48, 0.77, 0.77); gloss = 0.35; }
    if (m == BONE)    { a = vec3(0.32, 0.22, 0.18); b = vec3(0.80, 0.71, 0.55); c = vec3(0.99, 0.95, 0.83); gloss = 0.35; }
    if (m == NAVY)    { a = vec3(0.07, 0.09, 0.20); b = vec3(0.20, 0.33, 0.56); c = vec3(0.52, 0.70, 0.88); gloss = 0.15; }
    if (m == POWDER)  { a = vec3(0.62, 0.34, 0.16); b = vec3(0.98, 0.76, 0.34); c = vec3(1.00, 0.97, 0.78); }
    if (m == EYE)     { a = vec3(0.34, 0.20, 0.18); b = vec3(0.82, 0.74, 0.60); c = vec3(1.00, 0.97, 0.88); gloss = 0.45; }
    if (m == GEM)     { a = vec3(0.04, 0.09, 0.26); b = vec3(0.16, 0.42, 0.78); c = vec3(0.66, 0.90, 1.00); gloss = 1.00; }
    if (m == FAWN)    { a = vec3(0.26, 0.13, 0.09); b = vec3(0.78, 0.50, 0.22); c = vec3(0.99, 0.82, 0.50); }
    if (m == CERAMIC) { a = vec3(0.24, 0.24, 0.27); b = vec3(0.72, 0.72, 0.66); c = vec3(0.99, 0.98, 0.91); gloss = 0.45; }
    if (m == HERB)    { a = vec3(0.13, 0.17, 0.13); b = vec3(0.40, 0.50, 0.31); c = vec3(0.72, 0.78, 0.53); }
    if (m == GAUZE)   { a = vec3(0.33, 0.30, 0.33); b = vec3(0.84, 0.80, 0.72); c = vec3(1.00, 0.98, 0.92); }
    if (m == INSIDE)  { a = vec3(0.05, 0.04, 0.06); b = vec3(0.16, 0.12, 0.13); c = vec3(0.30, 0.23, 0.21); }
}

/** 両はしの細い、弧の線（風の流れ）。c=中心、r=半径、a0→a1=角度 */
float arc(vec2 p, vec2 c, float r, float a0, float a1, float w)
{
    p -= c; float a = atan(p.y, p.x), m = (a0 + a1) * 0.5, h = abs(a1 - a0) * 0.5; a = mod(a - m + 3.14159, 6.28318) - 3.14159;
    float t = clamp(abs(a) / h, 0.0, 1.0); return smoothstep(w * (1.0 - t * t) + 0.004, w * (1.0 - t * t) - 0.004, abs(length(p) - r)) * step(abs(a), h);
}
/** きらめき：4本の光の先が細い星 */
float star(vec2 p, vec2 c, float s) { p = abs(p - c) / s; return smoothstep(1.0, 0.82, pow(p.x, 0.52) + pow(p.y, 0.52)); }
/** 札の、入れ替わる矢印（弧と矢じり）。向かい合わせに2つ。x=形までの距離、y=どちらの矢印か */
vec2 swapMark(vec2 u)
{
    vec2 res = vec2(9.0, 0.0);
    for (int i = 0; i < 2; i++)
    {
        vec2 p = i == 0 ? u : -u; float a = atan(p.y, p.x), E = 0.55;                    // 弧は、左（2.75）から右（E）へ、時計回りに進む
        float d = max(abs(length(p) - 0.235) - 0.038, max(E - a, a - 2.75));
        vec2 t = vec2(sin(E), -cos(E)), q = p - 0.235 * vec2(cos(E), sin(E)); q = vec2(dot(q, t), dot(q, vec2(-t.y, t.x)));      // q.x=進む向き
        d = min(d, max(-q.x - 0.01, q.x + abs(q.y) * 1.15 - 0.135));
        if (d < res.x) res = vec2(d, float(i));
    }
    return res;
}

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (256.0 / uRes.x);         // 1マス 256×256 の座標
    vec2 s = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uFit.z + uFit.xy;                    // 立体と同じ大きさの座標（飾りの位置決め用）
    vec4 g = geo(px), m = texture(uMat, uvOf(px)), l = texture(uLoc, uvOf(px));
    float mt = m.x, fine = f2(px * 1.1) - 0.5, brush = f2(px * vec2(0.055, 0.085) + g.xy * 2.0) - 0.5;
    vec3 fwd = normalize(vec3(0.0, -0.34, 1.0)), P = l.xyz, n = g.xyz, L = normalize(KEY);
    bool on = g.w < 90.0;
    vec3 col = vec3(0.0); float alpha = 0.0;

    if (on)
    {
        // 表面の細かいでこぼこ（材質ごとに粗さを変える）
        float rough = mt == STONE || mt == MOSS ? 1.3 : mt == LEATHER || mt == TEAL || mt == SOLE || mt == CORK ? 0.75 : mt == WOOD || mt == BRONZE || mt == CLOTH || mt == HERB || mt == GAUZE ? 0.6 : mt == GLASS || mt == FLAME || mt == GEM || mt == EYE ? 0.0 : mt == POWDER ? 1.6 : 0.30;
        vec3 e = vec3(0.012, 0, 0), S = mt == WOOD ? P * vec3(4.0, 22.0, 22.0) : P * 15.0; float k0 = f3(S);
        #if ITEM == 10
        if (mt == WOOD) { S = P * vec3(22.0, 4.0, 22.0); k0 = f3(S); }
        #endif
        vec3 nb = normalize(n - rough * 0.55 * (vec3(f3(S + e.xyy * 15.0), f3(S + e.yxy * 15.0), f3(S + e.yyx * 15.0)) - k0) * 2.0);
        vec3 a, b, c; float gloss; pal(mt, a, b, c, gloss);
        float key = max(dot(nb, L), 0.0), hemi = nb.y * 0.5 + 0.5, face = max(dot(nb, -fwd), 0.0);
        float v = m.y * (0.14 + 0.20 * hemi + 0.12 * face) + 0.60 * key * mix(0.22, 1.0, m.z);
        v += pow(1.0 - face, 3.0) * 0.22 * smoothstep(-0.1, 0.8, nb.x) * m.y;            // 右うしろからの弱い照り返し（暗い地でも形が分かるように）
        v += brush * 0.10 + fine * 0.05;
        // 金属は、映りこみのしまで明暗を付ける
        vec3 r = reflect(fwd, nb);
        if (gloss > 0.5) { float bandv = smoothstep(-0.15, 0.25, r.y) * smoothstep(0.75, 0.35, r.y); v = v * 0.72 + bandv * 0.16 * m.y + 0.30 * smoothstep(0.55, 0.9, dot(r, L)) * m.z - 0.10 * smoothstep(0.1, -0.4, r.y); }
        // 使いこんだ跡：汚れ・さび・緑青
        float worn = smoothstep(0.50, 0.74, f3(P * vec3(3.2, 2.2, 3.2) + 9.0));
        if (mt == BRASS || mt == STEEL || mt == COIN) b = mix(b, vec3(0.36, 0.22, 0.15), worn * (mt == STEEL ? 0.55 : 0.35));
        if (mt == BRONZE) { b = mix(b, vec3(0.42, 0.29, 0.16), worn * 0.9); c = mix(c, vec3(0.86, 0.68, 0.40), worn * 0.8); }
        if (mt == LEATHER || mt == TEAL || mt == SOLE || mt == CLOTH || mt == PAPER) { b *= 1.0 - 0.22 * worn; c *= 1.0 - 0.10 * worn; }
        if (mt == STONE) { b = mix(b, vec3(0.42, 0.33, 0.28), worn * 0.5); }
        if (mt == WOOD) { float gr = n3(S * vec3(0.5, 0.8, 0.8)); b *= 0.80 + 0.40 * gr; }
        if (mt == PLUME) { b = mix(b, vec3(0.55, 0.74, 0.80), 0.35 * worn); }

        if (mt == GLASS)
        {
            vec3 liq = vec3(0.30, 0.66, 0.30), deep = vec3(0.05, 0.22, 0.16), hot = vec3(0.80, 0.97, 0.52);
            #if ITEM == 1
            liq = vec3(0.74, 0.12, 0.13); deep = vec3(0.27, 0.03, 0.09); hot = vec3(0.98, 0.46, 0.34);
            #elif ITEM == 2
            liq = vec3(0.22, 0.46, 0.78); deep = vec3(0.05, 0.11, 0.30); hot = vec3(0.64, 0.88, 0.98);
            #elif ITEM == 3
            liq = vec3(0.78, 0.43, 0.12); deep = vec3(0.26, 0.10, 0.06); hot = vec3(1.00, 0.80, 0.38);
            #elif ITEM == 26
            liq = vec3(0.62, 0.46, 0.74); deep = vec3(0.24, 0.14, 0.36); hot = vec3(0.96, 0.84, 0.94);
            #endif
            float see = l.w, rim = 1.0 - face;
            if (see < 0.5)
            {
                // 光は左上から入り、反対の右下に集まって明るくなる
                float cau = smoothstep(-0.2, 1.0, dot(n, normalize(vec3(0.55, -0.55, -0.62)))), th = clamp(m.w, 0.0, 1.2);
                col = mix(deep, liq, clamp(0.35 + 0.55 * th + brush * 0.5, 0.0, 1.0)); float sw = smoothstep(0.52, 0.70, n3(vec3(P.x * 3.0 + n3(P * 3.0) * 1.6, P.y * 5.5, P.z * 2.0))); col = mix(col, deep, 0.55 * smoothstep(0.15, 1.0, dot(n, normalize(vec3(-0.75, 0.30, -0.45)))) + 0.22 * sw);
                col = mix(col, hot, cau * cau * 0.80); col = mix(col, deep, smoothstep(0.45, 0.92, rim) * 0.85);
                // 泡：ます目ごとに、丸をときどき1つ置く（むらだけで描くと、文字のような形になった）
                vec2 bq = P.xy * 7.5, bi = floor(bq); float bh = h2(bi + 3.0), bd = length(fract(bq) - 0.32 - 0.36 * vec2(h2(bi + 11.0), h2(bi + 23.0))), br = 0.09 + 0.12 * h2(bi + 31.0);
                col = mix(col, hot, step(0.70, bh) * (smoothstep(0.07, 0.02, abs(bd - br)) * 0.60 + smoothstep(br, br - 0.05, bd) * 0.18));
                alpha = 1.0;
            }
            else if (see > 1.5) { col = mix(liq, hot, 0.62 + brush * 0.4); alpha = 1.0; }
            else { col = mix(vec3(0.34, 0.42, 0.46), vec3(0.72, 0.80, 0.82), smoothstep(0.35, 0.95, rim)) * (0.75 + 0.4 * hemi); alpha = 0.62 + 0.38 * smoothstep(0.35, 0.8, rim);
                #if ITEM == 3
                col = mix(col, vec3(0.42, 0.34, 0.22), 0.55); alpha = 0.85;
                #endif
            }
            #if ITEM == 26
            if (see < 0.5 || see > 1.5)
            {
                // 砂：つぶのざらざら。山の左上が明るい（液体に見えないように、つやと泡は付けない）
                float gr = n2(px * 1.25), gr2 = n2(px * 0.55 + 7.0), lt = see > 1.5 ? 0.62 - 0.9 * P.x : 0.30 + 0.55 * max(dot(n, L), 0.0) + 0.22 * smoothstep(0.2, 0.9, n.x);
                lt += 0.34 * (gr - 0.5) + 0.20 * (gr2 - 0.5); lt = clamp(lt, 0.0, 1.0); col = lt < 0.5 ? mix(deep, liq, lt * 2.0) : mix(liq, hot, lt * 2.0 - 1.0); col = mix(col, deep, smoothstep(0.55, 0.95, rim) * 0.7); alpha = 1.0;
            }
            #endif
            // ガラスのてかり：左上に窓のような光、右のふちに細い照り返し
            vec3 rf = reflect(fwd, n); vec2 wq = vec2(rf.x + 0.50, rf.y - 0.58); wq = vec2(wq.x * 0.94 + wq.y * 0.34, wq.y * 0.94 - wq.x * 0.34);
            float sp = smoothstep(0.03, -0.02, max(abs(wq.x) - 0.16, abs(wq.y) - 0.26)) * smoothstep(0.012, 0.030, abs(wq.y + 0.06)) * step(rf.z, 0.35); col = mix(col, vec3(1.0, 0.99, 0.95), sp * 0.80);
            float ed = smoothstep(0.55, 0.75, rim) * smoothstep(0.93, 0.80, rim) * smoothstep(0.2, 0.7, n.x); col = mix(col, vec3(0.92, 0.96, 0.95), ed * 0.55);
        }
        else if (mt == FLAME)
        {
            float f = pow(face, 1.3), h = smoothstep(0.75, 1.55, s.y + 0.0);
            col = mix(vec3(0.86, 0.22, 0.08), vec3(1.0, 0.58, 0.14), smoothstep(0.10, 0.55, f)); col = mix(col, vec3(1.0, 0.90, 0.48), smoothstep(0.50, 0.92, f) * (1.0 - 0.45 * h)); col = mix(col, vec3(1.0, 0.99, 0.84), smoothstep(0.88, 0.99, f) * (1.0 - h)); alpha = 1.0;
        }
        else
        {
            #if ITEM == 14
            // 札の模様：ふち取りと、手前は入れ替わる矢印、奥は波の模様
            vec2 u = P.xy; float bx = max(abs(u.x) - 0.42, abs(u.y) - 0.72), ln = 1.0 - smoothstep(0.010, 0.022, abs(bx));
            if (n.z < -0.3)
            {
                if (mt == PAPER)
                {
                    vec2 mk = swapMark(u); float up = smoothstep(0.012, -0.004, mk.x); vec3 ic = mk.y < 0.5 ? vec3(0.66, 0.20, 0.17) : vec3(0.16, 0.30, 0.52);
                    float dots = min(length(vec2(abs(u.x), abs(u.y) - 0.50)) - 0.045, max(abs(abs(u.y) - 0.50) - 0.012, abs(abs(u.x) - 0.19) - 0.09));
                    b = mix(b, vec3(0.40, 0.24, 0.17), max(ln, smoothstep(0.010, -0.004, dots)) * 0.85); c = mix(c, vec3(0.55, 0.35, 0.24), max(ln, smoothstep(0.010, -0.004, dots)) * 0.85); b = mix(b, ic * 0.85, up); c = mix(c, ic * 1.35, up);
                }
                else { float wv = smoothstep(0.35, 0.10, abs(fract(length(fract(u * vec2(3.2, 3.2) + vec2(floor(u.y * 3.2) * 0.5, 0.0)) - vec2(0.5, 0.0)) * 3.6) - 0.5)) * step(bx, -0.05); vec3 gd = vec3(0.86, 0.68, 0.36); b = mix(b, gd * 0.8, max(ln, wv * 0.45)); c = mix(c, gd * 1.1, max(ln, wv * 0.45)); }
            }
            #endif
            if (mt == POWDER) v = 0.50 + 0.42 * v + 0.10 * (n2(px * 0.9) - 0.5);
            v = clamp(v, 0.0, 1.0); float st = 6.0, q = v * st + brush * 0.8, bandq = (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st; v = clamp(mix(v, bandq, 0.45), 0.0, 1.0);
            col = v < 0.5 ? mix(a, b, v * 2.0) : mix(b, c, (v - 0.5) * 2.0);
            col += c * gloss * 0.75 * pow(max(dot(r, L), 0.0), gloss > 0.5 ? 26.0 : 9.0) * m.z;
            if (mt == RUNE) col = mix(vec3(0.30, 0.78, 0.80), vec3(0.88, 1.0, 0.95), 0.45 + brush);
            #if ITEM == 17
            if (mt == EYE)
            {
                // ひとみ：赤と金の虹彩に、縦に細い黒。左上に光の点
                vec2 e = P.xy - vec2(0.02, -0.05); e *= 0.88; float er = length(e), ea = atan(e.y, e.x), fib = n2(vec2(ea * 9.0, er * 9.0)); vec3 ir = mix(vec3(0.98, 0.72, 0.24), vec3(0.74, 0.15, 0.11), smoothstep(0.08, 0.25, er + 0.05 * (fib - 0.5))) * (0.55 + 0.65 * v) * (0.80 + 0.40 * fib);
                col = mix(col, vec3(0.62, 0.20, 0.17), 0.45 * smoothstep(0.26, 0.40, er) * smoothstep(0.62, 0.78, n2(vec2(ea * 7.0, er * 5.0 + 3.0)))); col = mix(col, ir, smoothstep(0.272, 0.258, er)); col = mix(col, INK, smoothstep(0.030, 0.012, abs(er - 0.265)) * 0.85);
                col = mix(col, INK, smoothstep(0.012, -0.008, abs(e.x) - 0.060 * sqrt(max(1.0 - pow(e.y / 0.235, 2.0), 0.0))) * step(abs(e.y), 0.235)); col = mix(col, vec3(1.0), smoothstep(0.055, 0.035, length((e - vec2(-0.105, 0.075)) * vec2(1.0, 0.8))));
            }
            #endif
            if (mt == GEM) { float cau = smoothstep(-0.1, 1.0, dot(n, normalize(vec3(0.55, -0.55, -0.62)))); col = mix(col, c, cau * cau * 0.55); }
            // 細かい傷：短い線を、暗い線と明るい線で入れる
            if (mt != EYE && mt != GEM && mt != GAUZE && mt != INSIDE && mt != POWDER && mt != RUNE && mt != PAPER)
            {
                float s1 = n3(vec3(P.x * 8.0 + P.y * 5.0, P.y * 34.0 - P.x * 12.0, P.z * 8.0)), s2 = n3(vec3(P.x * 40.0 - P.y * 9.0, P.y * 7.0, P.z * 9.0 + 5.0));
                col *= 1.0 - 0.34 * smoothstep(0.72, 0.88, s1) - 0.24 * smoothstep(0.76, 0.90, s2); col += c * 0.30 * smoothstep(0.80, 0.92, n3(vec3(P.x * 10.0 - P.y * 6.0, P.y * 38.0 + P.x * 9.0, 3.0))) * smoothstep(0.25, 0.6, v);
            }
            // 影の所の、ペンの斜線
            float wob = f2(px * 0.05) * 9.0, hs = abs(fract((px.x * 0.70 + px.y + wob) / 4.6) - 0.5) * 2.0;
            if (mt != RUNE && mt != POWDER) col = mix(col, a * 0.55, smoothstep(0.50, 0.85, hs) * smoothstep(0.44, 0.18, v) * smoothstep(0.30, 0.52, n2(px * 0.11)) * 0.62);
            alpha = 1.0;
        }
        #if ITEM == 3
        // 炎の色が、びんと布にうつる
        if (mt != FLAME) col += vec3(0.62, 0.24, 0.05) * smoothstep(0.95, 0.15, length(s - vec2(-0.02, 0.86))) * (0.35 + 0.65 * max(n.y, 0.0)) * 0.8;
        #elif ITEM == 4
        if (mt == PAPER) col += vec3(0.50, 0.32, 0.08) * smoothstep(0.80, 0.25, length(P.xz)) * 0.55;
        #elif ITEM == 8
        if (mt != RUNE) { float gl = 0.0; for (int i = 0; i < 12; i++) { float an = float(i) * 0.5236; gl += step(20.5, matAt(px + vec2(cos(an), sin(an)) * 5.0)) * step(matAt(px + vec2(cos(an), sin(an)) * 5.0), 21.5); } col += vec3(0.10, 0.42, 0.42) * gl / 12.0; }
        #endif
    }

    // ペンの線：外のふちは太く、中の線は細く。筆圧のゆれで、太さと濃さを変える
    float press = n2(px * 0.045 + 3.0); vec2 jig = (vec2(n2(px * 0.10), n2(px * 0.10 + 40.0)) - 0.5) * 1.5, c0 = px + jig; float outer = 0.0;
    for (int i = 0; i < 16; i++) { float an = float(i) * 0.3927; vec2 d = vec2(cos(an), sin(an)); float w = mix(1.7, 3.3, press); outer = max(outer, geo(c0 + d * w).w < 90.0 ? 1.0 : 0.0); }
    if (on)
    {
        float wd = mix(0.55, 1.10, press); vec4 a = geo(c0 + vec2(wd, 0)), b = geo(c0 - vec2(wd, 0)), d = geo(c0 + vec2(0, wd)), u = geo(c0 - vec2(0, wd)), k = geo(c0);
        float dz = abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w), dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), conv = (a.x - b.x) + (u.y - d.y);
        float mk = matAt(c0), dm = matAt(c0 + vec2(wd, 0)) != mk || matAt(c0 - vec2(wd, 0)) != mk || matAt(c0 + vec2(0, wd)) != mk || matAt(c0 - vec2(0, wd)) != mk ? 1.0 : 0.0;
        float line = max(max(smoothstep(0.030, 0.075, dz) , dm * 0.80), smoothstep(0.22, 0.60, dn) * smoothstep(0.25, -0.15, conv) * 0.85);
        if (mt == FLAME || mt == POWDER) line *= 0.35; if (mt == RUNE) line *= 0.15;
        line *= smoothstep(0.02, 0.30, n2(px * 0.075 + 13.0) + 0.12);
        float edge = smoothstep(0.25, 0.85, conv) * (1.0 - line) * smoothstep(0.30, 0.55, n2(px * 0.13 + 3.0)); if (mt != GLASS && mt != FLAME) col = mix(col, min(col * 1.6 + 0.10, vec3(1.0)), edge * 0.55);
        col = mix(col, INK, line * 0.92); alpha = max(alpha, line);
        col *= 1.0 + fine * 0.10;
    }
    vec3 inkc = INK;
    #if ITEM == 3
    if (s.y > 0.62) inkc = mix(INK, vec3(0.42, 0.10, 0.05), 0.75);                       // 炎のふちは、黒でなく焦げた赤で囲む
    #endif
    col = mix(inkc, col, alpha); alpha = max(alpha, outer); if (!on && outer > 0.0) col = inkc;

    // 飾り：物のうしろに置く（物に重ならない）
    float deco = 0.0; vec3 dc = vec3(0.91, 0.94, 0.90);
    #if ITEM == 5
    deco = max(arc(s, vec2(-0.72, -0.30), 0.26, 1.7, 5.3, 0.026), arc(s, vec2(-0.66, -0.29), 0.13, 0.4, 3.9, 0.020)); dc = vec3(0.70, 0.88, 0.86);
    #elif ITEM == 6
    for (int i = 0; i < 3; i++) { float y = -0.18 - 0.20 * float(i), x0 = -1.18 + 0.10 * float(i), x1 = -0.50 + 0.03 * float(i), t = clamp((s.x - x0) / (x1 - x0), 0.0, 1.0); float w = 0.030 * t; deco = max(deco, smoothstep(w + 0.004, w - 0.004, abs(s.y - y + 0.05 * (1.0 - t))) * step(x0, s.x) * step(s.x, x1)); } dc = vec3(0.55, 0.86, 0.86);
    #elif ITEM == 23
    deco = max(arc(s, vec2(-0.72, -0.44), 0.30, 1.6, 5.2, 0.028), arc(s, vec2(-0.66, -0.43), 0.15, 0.3, 3.8, 0.022)); dc = vec3(0.70, 0.88, 0.86);
    #elif ITEM == 25
    dc = vec3(1.0, 0.95, 0.74); deco = max(star(s, vec2(-0.80, 0.82), 0.24), max(star(s, vec2(0.86, -0.72), 0.17), star(s, vec2(-0.98, 0.50), 0.11)));
    #elif ITEM == 4
    dc = vec3(1.0, 0.93, 0.62); deco = max(max(star(s, vec2(0.05, 0.92), 0.27), star(s, vec2(-0.48, 0.66), 0.17)), max(star(s, vec2(0.52, 0.62), 0.15), max(star(s, vec2(-0.20, 1.14), 0.10), star(s, vec2(0.36, 1.06), 0.10))));
    #endif
    col = mix(mix(col, dc, deco * (1.0 - alpha)), col, step(0.999, alpha)); if (deco > 0.0 && alpha < 0.999) { col = mix(dc, col, alpha); alpha = max(alpha, deco * 0.95); }

    // 光のにじみ：炎・光る粉・石の文字だけ。形の判定に入らないよう、うすくする
    vec3 gc = vec3(0.0); float ga = 0.0;
    #if ITEM == 3
    gc = vec3(1.0, 0.48, 0.14); ga = 0.42 * exp(-pow(length((s - vec2(-0.13, 1.00)) * vec2(1.25, 0.95)) / 0.50, 2.0));
    #elif ITEM == 4
    gc = vec3(1.0, 0.76, 0.34); ga = 0.40 * exp(-pow(length((s - vec2(0.0, 0.36)) * vec2(0.85, 0.85)) / 0.55, 2.0));
    #endif
    ga *= 1.0 - alpha; float A = alpha + ga; col = A > 0.0 ? (col * alpha + gc * ga) / A : vec3(0.0);
    o = vec4(clamp(col, 0.0, 1.0) * A, A);
}
