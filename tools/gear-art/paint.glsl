#version 300 es
// 2枚目の工程：shape.glsl の結果に、塗りとペンの線をのせる。まわりは透明。
// 絵柄は、アイテムとレリックの絵（tools/item-art/paint.glsl）に合わせる（ユーザーが決めた）。色の表・ふちの線の太さ・影の斜線・塗りの段・傷の入れ方は、
// あちらと同じ式と数値にしてある。片方を直したら、もう片方も直す（ばらばらになると、店や持ち物で並べたときに浮く）。
// 変更前：写真寄りの暗い塗りで、線が細かった。
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLoc;
uniform float uWear;                   // 傷みの強さ（0=新しい、1=古い）
out vec4 o;

const float LEATHER = 1.0, SOLE = 2.0, CLOTH = 3.0, BRASS = 4.0, STEEL = 5.0, WOOD = 6.0, PAPER = 7.0, CORD = 12.0, INSIDE = 15.0, NAVY = 22.0, SILVER = 24.0,      // 番号も、アイテムと同じ
    POWDER = 14.0, LEAF = 17.0, TEAL = 18.0, BONE = 19.0, COIN = 20.0, FAWN = 28.0, GAUZE = 32.0;
// ここから先は、武器・防具だけの色。持ち主の服の色に合わせてある
const float BLACK = 41.0, ASH = 42.0, VIOLET = 43.0, PLUM = 44.0, ORANGE = 45.0, VERMILION = 46.0, TRIM = 47.0, RED = 48.0, PINK = 49.0, FELT = 50.0, FELT2 = 51.0, RUSSET = 52.0, BIRCH = 53.0, GEMV = 54.0, INKWET = 55.0, TEARS = 56.0,
    CRYSTAL = 57.0, GLOW = 58.0, POISON = 59.0, SEA = 60.0, SLATE = 61.0, STAIN = 62.0, CHAR = 63.0, DIRT = 64.0;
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
    if (m == STEEL)   { a = vec3(0.12, 0.12, 0.17); b = vec3(0.43, 0.46, 0.53); c = vec3(0.86, 0.89, 0.94); gloss = 0.80; }
    if (m == SILVER)  { a = vec3(0.16, 0.17, 0.23); b = vec3(0.56, 0.61, 0.66); c = vec3(0.95, 0.97, 0.97); gloss = 1.00; }
    if (m == WOOD)    { a = vec3(0.17, 0.09, 0.07); b = vec3(0.50, 0.29, 0.16); c = vec3(0.80, 0.55, 0.32); gloss = 0.20; }
    if (m == PAPER)   { a = vec3(0.32, 0.25, 0.25); b = vec3(0.77, 0.68, 0.53); c = vec3(0.98, 0.93, 0.80); }
    if (m == CORD)    { a = vec3(0.23, 0.06, 0.08); b = vec3(0.68, 0.22, 0.19); c = vec3(0.94, 0.51, 0.39); }
    if (m == NAVY)    { a = vec3(0.07, 0.09, 0.20); b = vec3(0.20, 0.33, 0.56); c = vec3(0.52, 0.70, 0.88); gloss = 0.15; }
    if (m == POWDER)  { a = vec3(0.50, 0.26, 0.12); b = vec3(0.93, 0.68, 0.26); c = vec3(1.00, 0.93, 0.62); }
    if (m == LEAF)    { a = vec3(0.08, 0.16, 0.12); b = vec3(0.28, 0.52, 0.28); c = vec3(0.66, 0.83, 0.45); gloss = 0.10; }
    if (m == TEAL)    { a = vec3(0.06, 0.12, 0.18); b = vec3(0.16, 0.41, 0.47); c = vec3(0.48, 0.77, 0.77); gloss = 0.35; }
    if (m == BONE)    { a = vec3(0.32, 0.22, 0.18); b = vec3(0.80, 0.71, 0.55); c = vec3(0.99, 0.95, 0.83); gloss = 0.35; }
    if (m == COIN)    { a = vec3(0.24, 0.13, 0.06); b = vec3(0.78, 0.54, 0.18); c = vec3(1.00, 0.88, 0.52); gloss = 0.85; }
    if (m == FAWN)    { a = vec3(0.26, 0.13, 0.09); b = vec3(0.78, 0.50, 0.22); c = vec3(0.99, 0.82, 0.50); }
    if (m == GAUZE)   { a = vec3(0.33, 0.30, 0.33); b = vec3(0.84, 0.80, 0.72); c = vec3(1.00, 0.98, 0.92); }
    if (m == BIRCH)   { a = vec3(0.31, 0.29, 0.33); b = vec3(0.80, 0.78, 0.73); c = vec3(1.00, 0.99, 0.95); gloss = 0.15; }
    if (m == BLACK)   { a = vec3(0.07, 0.07, 0.11); b = vec3(0.21, 0.21, 0.28); c = vec3(0.50, 0.51, 0.60); gloss = 0.15; }
    if (m == ASH)     { a = vec3(0.13, 0.12, 0.17); b = vec3(0.42, 0.42, 0.48); c = vec3(0.75, 0.75, 0.78); }
    if (m == VIOLET)  { a = vec3(0.13, 0.07, 0.22); b = vec3(0.41, 0.25, 0.58); c = vec3(0.76, 0.61, 0.90); }
    if (m == PLUM)    { a = vec3(0.19, 0.05, 0.13); b = vec3(0.57, 0.16, 0.33); c = vec3(0.90, 0.48, 0.60); }
    if (m == ORANGE)  { a = vec3(0.29, 0.11, 0.07); b = vec3(0.84, 0.43, 0.17); c = vec3(1.00, 0.76, 0.45); }
    if (m == VERMILION) { a = vec3(0.21, 0.05, 0.06); b = vec3(0.71, 0.20, 0.14); c = vec3(0.98, 0.54, 0.38); gloss = 0.25; }
    if (m == TRIM) { a = vec3(0.24, 0.13, 0.08); b = vec3(0.74, 0.53, 0.24); c = vec3(0.98, 0.84, 0.52); }
    if (m == RED)     { a = vec3(0.24, 0.05, 0.07); b = vec3(0.77, 0.19, 0.15); c = vec3(1.00, 0.54, 0.38); }
    if (m == PINK)    { a = vec3(0.27, 0.08, 0.14); b = vec3(0.78, 0.31, 0.39); c = vec3(1.00, 0.67, 0.66); }
    if (m == FELT)    { a = vec3(0.05, 0.13, 0.10); b = vec3(0.17, 0.40, 0.21); c = vec3(0.50, 0.71, 0.38); }
    if (m == FELT2)   { a = vec3(0.04, 0.10, 0.09); b = vec3(0.12, 0.29, 0.18); c = vec3(0.38, 0.58, 0.34); }
    if (m == RUSSET)  { a = vec3(0.20, 0.08, 0.07); b = vec3(0.56, 0.25, 0.17); c = vec3(0.86, 0.54, 0.37); }
    if (m == GEMV)    { a = vec3(0.14, 0.05, 0.26); b = vec3(0.49, 0.22, 0.78); c = vec3(0.88, 0.70, 1.00); gloss = 1.00; }
    if (m == INKWET)  { a = vec3(0.04, 0.04, 0.09); b = vec3(0.11, 0.10, 0.22); c = vec3(0.45, 0.45, 0.65); gloss = 0.45; }
    if (m == TEARS)   { a = vec3(0.24, 0.29, 0.42); b = vec3(0.60, 0.71, 0.84); c = vec3(0.88, 0.95, 1.00); }
    if (m == CRYSTAL) { a = vec3(0.13, 0.09, 0.30); b = vec3(0.40, 0.36, 0.74); c = vec3(0.82, 0.86, 1.00); gloss = 1.00; }
    if (m == GLOW)    { a = vec3(0.86, 0.50, 0.20); b = vec3(1.00, 0.78, 0.36); c = vec3(1.00, 0.96, 0.74); }
    if (m == POISON)  { a = vec3(0.08, 0.20, 0.10); b = vec3(0.36, 0.66, 0.20); c = vec3(0.82, 0.98, 0.46); gloss = 0.45; }
    if (m == SEA)     { a = vec3(0.06, 0.16, 0.19); b = vec3(0.20, 0.51, 0.49); c = vec3(0.56, 0.86, 0.77); }
    if (m == SLATE)   { a = vec3(0.10, 0.12, 0.19); b = vec3(0.35, 0.44, 0.55); c = vec3(0.68, 0.77, 0.84); }
    if (m == STAIN)   { a = vec3(0.32, 0.15, 0.15); b = vec3(0.80, 0.47, 0.40); c = vec3(0.97, 0.76, 0.66); }
    if (m == CHAR)    { a = vec3(0.05, 0.05, 0.07); b = vec3(0.15, 0.15, 0.18); c = vec3(0.40, 0.39, 0.45); }
    if (m == DIRT)    { a = vec3(0.12, 0.07, 0.06); b = vec3(0.35, 0.23, 0.15); c = vec3(0.60, 0.44, 0.29); }
    if (m == INSIDE)  { a = vec3(0.05, 0.04, 0.06); b = vec3(0.16, 0.12, 0.13); c = vec3(0.30, 0.23, 0.21); }
}

/** 布と同じ塗り方をする材質か */
bool soft(float m) { return m == CLOTH || m == PAPER || m == GAUZE || m == BIRCH || m == FAWN || m == POWDER || (m > 40.5 && m < 52.5 && m != VERMILION) || m == TEARS || m > 57.5 && m != POISON; }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (256.0 / uRes.x);         // 256×256 の座標（アイテムの1マスと同じ）
    vec4 g = geo(px), m = texture(uMat, uvOf(px)), l = texture(uLoc, uvOf(px));
    float mt = m.x, groove = m.w, mark = l.w, fine = f2(px * 1.1) - 0.5, brush = f2(px * vec2(0.055, 0.085) + g.xy * 2.0) - 0.5;
    vec3 fwd = vec3(0.0, 0.0, 1.0), P = l.xyz, n = g.xyz, L = normalize(KEY);
    bool on = g.w < 90.0;
    vec3 col = vec3(0.0); float alpha = 0.0;

    if (on)
    {
        // 表面の細かいでこぼこ（材質ごとに粗さを変える）
        float rough = mt == LEATHER || mt == SOLE ? 0.75 : mt == WOOD || (soft(mt) && mt != PAPER) ? 0.6 : 0.30;
        vec3 e = vec3(0.012, 0, 0), S = mt == WOOD ? P * vec3(22.0, 4.0, 22.0) : P * 15.0; float k0 = f3(S);
        vec3 nb = normalize(n - rough * 0.55 * (vec3(f3(S + e.xyy * 15.0), f3(S + e.yxy * 15.0), f3(S + e.yyx * 15.0)) - k0) * 2.0);
        vec3 a, b, c; float gloss; pal(mt, a, b, c, gloss);
        float key = max(dot(nb, L), 0.0), hemi = nb.y * 0.5 + 0.5, face = max(dot(nb, -fwd), 0.0);
        float v = m.y * (0.14 + 0.20 * hemi + 0.12 * face) + 0.60 * key * mix(0.22, 1.0, m.z);
        v += pow(1.0 - face, 3.0) * 0.22 * smoothstep(-0.1, 0.8, nb.x) * m.y;            // 右うしろからの弱い照り返し（暗い地でも形が分かるように）
        v += brush * 0.10 + fine * 0.05;
        // 金属は、映りこみのしまで明暗を付ける
        vec3 r = reflect(fwd, nb);
        if (gloss > 0.5) { float bandv = smoothstep(-0.15, 0.25, r.y) * smoothstep(0.75, 0.35, r.y); v = v * 0.72 + bandv * 0.16 * m.y + 0.30 * smoothstep(0.55, 0.9, dot(r, L)) * m.z - 0.10 * smoothstep(0.1, -0.4, r.y); }
        // 使いこんだ跡。さびは、傷みの強い物ほど広がり、すき間にもたまる（ここだけ、アイテムより強い）
        float worn = smoothstep(0.50, 0.74, f3(P * vec3(3.2, 2.2, 3.2) + 9.0));
        if (mt == BRASS) b = mix(b, vec3(0.36, 0.22, 0.15), worn * 0.35);
        if (mt == STEEL || mt == SILVER)
        {
            float ru = smoothstep(0.84 - 0.36 * uWear, 0.94 - 0.30 * uWear, f3(P * vec3(4.2, 3.2, 4.2) + 11.0) + 0.34 * (1.0 - m.y) + 0.24 * (n3(P * 26.0) - 0.5)) * smoothstep(0.06, 0.20, uWear);
            b = mix(b, vec3(0.36, 0.22, 0.15), worn * 0.55 * smoothstep(0.1, 0.5, uWear)); b = mix(b, vec3(0.41, 0.235, 0.145), ru * 0.90); c = mix(c, vec3(0.70, 0.46, 0.29), ru * 0.85); a = mix(a, vec3(0.16, 0.085, 0.08), ru); gloss *= 1.0 - 0.75 * ru;
        }
        if (mt == LEATHER || mt == SOLE || soft(mt)) { b *= 1.0 - 0.22 * worn; c *= 1.0 - 0.10 * worn; }
        if (mt == WOOD) { float gr = n3(S * vec3(0.8, 0.5, 0.8)), id = h2(vec2(floor(P.x / 0.262 + 0.5), 3.0)); b *= (0.80 + 0.40 * gr) * (0.86 + 0.28 * id); }      // 板ごとに、少し色を変える

        v = soft(mt) ? v * 0.93 : mt == SILVER ? v * 0.80 - 0.02 : mt == LEATHER ? v * 0.76 : mt == BRASS ? v * 0.96 : v * 0.86;      // 広い平らな面が多く、同じ式のままだとアイテムより明るくなるので、下げてそろえる
        v = clamp(v, 0.0, 1.0); float st = 6.0, q = v * st + brush * 0.8, bandq = (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st; v = clamp(mix(v, bandq, 0.45), 0.0, 1.0);
        col = v < 0.5 ? mix(a, b, v * 2.0) : mix(b, c, (v - 0.5) * 2.0);
        col += c * gloss * 0.75 * pow(max(dot(r, L), 0.0), gloss > 0.5 ? 26.0 : 9.0) * m.z;
        // 細かい傷：短い線を、暗い線と明るい線で入れる
        if (mt != INSIDE && mt != PAPER)
        {
            float s1 = n3(vec3(P.x * 8.0 + P.y * 5.0, P.y * 34.0 - P.x * 12.0, P.z * 8.0)), s2 = n3(vec3(P.x * 40.0 - P.y * 9.0, P.y * 7.0, P.z * 9.0 + 5.0));
            col *= 1.0 - 0.34 * smoothstep(0.72, 0.88, s1) - 0.24 * smoothstep(0.76, 0.90, s2); col += c * 0.30 * smoothstep(0.80, 0.92, n3(vec3(P.x * 10.0 - P.y * 6.0, P.y * 38.0 + P.x * 9.0, 3.0))) * smoothstep(0.25, 0.6, v);
        }
        // 溝（板の継ぎ目・切り傷）は暗く、縫い目は明るい糸で
        col = mix(col, a * 0.45, smoothstep(0.25, 0.85, groove) * 0.85); vec3 yarn = mt == CRYSTAL || mt == GLOW || mt == INKWET ? vec3(0.93, 0.97, 1.0) : mt == BLACK && mark < 0.0 ? vec3(0.74, 0.76, 0.84) : mt == BONE ? (mark < 0.0 ? vec3(0.40, 0.17, 0.58) : vec3(0.10, 0.11, 0.24)) : mark < 0.0 ? vec3(0.72, 0.17, 0.16) : mt == GAUZE ? vec3(0.13, 0.22, 0.46) : vec3(0.90, 0.78, 0.56) * (0.55 + 0.6 * v); col = mix(col, yarn, smoothstep(0.35, 0.75, abs(mark)));      // 白い布の縫い目は、青い糸と赤い糸（−）。骨の軸は、紺のインクと紫のインク（−）。水晶は、白いひび。黒い表紙は、銀の字（−）
        // 影の所の、ペンの斜線
        float wob = f2(px * 0.05) * 9.0, hs = abs(fract((px.x * 0.70 + px.y + wob) / 4.6) - 0.5) * 2.0;
        col = mix(col, a * 0.55, smoothstep(0.50, 0.85, hs) * smoothstep(0.44, 0.18, v) * smoothstep(0.30, 0.52, n2(px * 0.11)) * 0.62);
        alpha = 1.0;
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
        line *= smoothstep(0.02, 0.30, n2(px * 0.075 + 13.0) + 0.12);
        float edge = smoothstep(0.25, 0.85, conv) * (1.0 - line) * smoothstep(0.30, 0.55, n2(px * 0.13 + 3.0)); col = mix(col, min(col * 1.6 + 0.10, vec3(1.0)), edge * 0.55);
        col = mix(col, INK, line * 0.92); alpha = max(alpha, line);
        col *= 1.0 + fine * 0.10;
    }
    col = mix(INK, col, alpha); alpha = max(alpha, outer);
    o = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
