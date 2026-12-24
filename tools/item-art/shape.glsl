#version 300 es
// 1枚目の工程：アイテムの立体を光線で調べて、向き・奥行き・材質・陰を書き出す（色と線は paint.glsl）。
// 座標：x=右、y=上、z=奥。1つのアイテムは、だいたい半径1の中に置く（絵の中での大きさは make-item-art.mjs が自動で合わせる）。
precision highp float;
#define ITEM 0
uniform vec2 uRes;
uniform vec3 uFit;                     // 絵の中心 x・y と、半分の幅（自動で決まる）
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（何も無い所は 99）
layout(location = 1) out vec4 oMat;    // 材質、陰、影（主な光が当たるか）、ガラスの中の液体の厚み
layout(location = 2) out vec4 oLoc;    // もよう用の、部品ごとの座標 xyz、ガラスの見え方（0=液体 1=空 2=液面）

// ---- 材質の番号（paint.glsl と同じにする） ----
const float LEATHER = 1.0, SOLE = 2.0, CLOTH = 3.0, BRASS = 4.0, STEEL = 5.0, WOOD = 6.0, PAPER = 7.0, STONE = 8.0, PLUME = 9.0, GLASS = 10.0, CORK = 11.0,
    CORD = 12.0, FLAME = 13.0, POWDER = 14.0, INSIDE = 15.0, BRONZE = 16.0, LEAF = 17.0, TEAL = 18.0, BONE = 19.0, COIN = 20.0, RUNE = 21.0, NAVY = 22.0, MOSS = 23.0, SILVER = 24.0, PLUME2 = 25.0,
    EYE = 26.0, GEM = 27.0, FAWN = 28.0, FAWN2 = 29.0, CERAMIC = 30.0, HERB = 31.0, GAUZE = 32.0;

const vec3 KEY = vec3(-0.50, 0.72, -0.58);        // 主な光：左上の手前から（背景と同じ向き）

vec3 gLoc;                                         // もよう用の座標
float gLevel = -9.0;                               // 液面の高さ（薬のびんと、砂時計の砂だけ使う）
/** その場所の、中身の表面の高さ。砂は、まん中が山になる */
float levelAt(vec3 p)
{
#if ITEM == 26
    return gLevel + 0.30 * exp(-dot(p.xz, p.xz) * 11.0) - 0.05;
#else
    return gLevel;
#endif
}

float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.6 + noise(p * 2.1 + 7.1) * 0.4; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float cyl(vec3 p, float r, float h, float e) { vec2 q = vec2(length(p.xz) - r + e, abs(p.y) - h + e); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - e; }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
float ell(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4); }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
/** 曲がったひも：3点を通る、なめらかな線（ベジェ）を、短い線分でたどる */
float rope(vec3 p, vec3 a, vec3 b, vec3 c, float r)
{
    float d = 9.0; vec3 q = a;
    for (int i = 1; i <= 10; i++) { float t = float(i) / 10.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t); d = min(d, capsule(p, q, n, r, r)); q = n; }
    return d;
}

/** 羽根を1枚ずつ重ねた翼。付け根が原点で、後ろ（−x）の上へ広がる。n=枚数、len=いちばん長い羽根の長さ */
vec2 wing(vec3 p, int n, float len)
{
    vec2 res = vec2(9.0, PLUME);
    for (int k = 0; k < 2; k++)                    // 0=長い羽根、1=付け根に重なる短い羽根
        for (int i = 0; i < n; i++)
        {
            float t = float(i) / float(n - 1), L = len * mix(1.0, 0.56, t) * (k == 0 ? 1.0 : 0.56), a = mix(3.02, 2.05, t) + (k == 0 ? 0.0 : 0.05);
            vec3 q = p - vec3(0.02 * float(i), 0.03 * float(i), -0.024 * float(i) - (k == 0 ? 0.0 : 0.07));
            q.xy = rot(a) * q.xy;                  // q.x が羽根の長さの向き
            q.y += 0.24 * q.x * q.x / len;         // 先を少しそらせる
            float w = len * (k == 0 ? 0.125 : 0.115), d = ell(q - vec3(L * 0.52, 0.0, 0.0), vec3(L * 0.52, w, 0.036));
            d += 0.006 * smoothstep(0.02, 0.0, abs(q.y));
            res = U(res, vec2(d, k == 0 ? PLUME : PLUME2));
        }
    return res;
}

/** ブーツ。つま先が +x、底が y=0。main=革の材質、cuff=折り返しの材質 */
vec2 boot(vec3 p, float main_, float cuff, float tall)
{
    vec3 q = p - vec3(-0.30 - 0.07 * smoothstep(0.3, 1.2, p.y), 0.0, 0.0);
    float top = 0.62 + 0.62 * tall, r = mix(0.195, 0.285, smoothstep(0.38, top, q.y));
    float fold = 0.016 * sin(q.y * 30.0 + q.x * 7.0 + 2.0 * noise(p * 4.0)) * smoothstep(0.28, 0.42, q.y) * smoothstep(0.86, 0.55, q.y);
    float rad = length(q.xz * vec2(0.88, 1.10)), shaft = max(rad - r - fold, abs(q.y - top * 0.5 - 0.1) - top * 0.5 + 0.1);
    vec3 f = p * vec3(1.0, 1.0, 0.94);
    float foot = smin(capsule(f, vec3(-0.30, 0.24, 0), vec3(0.02, 0.29, 0), 0.215, 0.20), capsule(f, vec3(0.0, 0.25, 0), vec3(0.47, 0.18, 0), 0.215, 0.175), 0.12);
    float body = smin(shaft, foot, 0.20) - 0.012 * (fbm(p * 5.0) - 0.5);
    // つま先の当て革の段
    body -= 0.014 * smoothstep(0.02, -0.02, 0.40 - p.x - 0.5 * p.z * p.z);
    body = max(body, 0.07 - p.y);
    body = max(body, -max(rad - r + 0.05, 0.5 - q.y));
    vec2 res = vec2(body, rad < r - 0.035 && q.y > 0.45 ? INSIDE : main_);
    // 底とかかと
    float o = smin(length(p.xz - vec2(-0.31, 0)) - 0.225, length((p.xz - vec2(0.40, 0)) * vec2(0.90, 1.0)) - 0.235, 0.42);
    float sole = max(o, abs(p.y - 0.045) - 0.045), heel = max(max(o + 0.012, p.x + 0.12), abs(p.y + 0.045) - 0.055);
    res = U(res, vec2(min(sole, heel) - 0.012, SOLE));
    // 折り返し
    float c = max(abs(rad - r - 0.012) - 0.030, abs(q.y - top + 0.03) - 0.10 - 0.02 * sin(atan(q.z, q.x) * 3.0));
    res = U(res, vec2(c - 0.012, cuff));
    // 足首のベルトと、留め金
    float s = p.y - 0.50 - 0.24 * (p.x + 0.3), belt = max(max(rad - r - 0.040, body - 0.05), abs(s) - 0.042);
    res = U(res, vec2(belt - 0.006, SOLE));
    vec3 b = p - vec3(-0.25, 0.51, -0.225); float bk = max(box(b, vec3(0.070, 0.075, 0.022), 0.02), -box(b, vec3(0.038, 0.042, 0.06), 0.01));
    return U(res, vec2(bk, BRASS));
}

/** 半径が高さで変わる、ろくろの形 */
float lathe(vec3 p, float r) { return (length(p.xz) - r) * 0.72; }

/** びんの口とコルク。y=口の高さ */
vec2 neck(vec3 p, float y, float r, float stopper)
{
    vec2 res = vec2(torus(p - vec3(0, y, 0), r + 0.012, 0.042), GLASS);
    if (stopper > 0.0) res = U(res, vec2(cyl(p - vec3(0, y + 0.09, 0), r * mix(0.90, 1.06, smoothstep(-0.02, 0.16, p.y - y)), 0.13, 0.03) - 0.010 * fbm(p * 14.0), stopper));
    return res;
}

/** 矢じり。+x を向く。平たい形（xy の面） */
float arrow2(vec2 p, float s) { p.y = abs(p.y); return max(dot(p - vec2(s, 0.0), normalize(vec2(1.0, 1.0))), -p.x); }

vec2 map(vec3 p)
{
    vec2 res = vec2(9.0, 0.0); gLoc = p;

#if ITEM == 0      // 回復薬：丸いびんに、緑の薬と、葉の飾り
    gLevel = 0.10;
    p.xy = rot(-0.14) * p.xy; gLoc = p;
    float g = max(length((p - vec3(0, -0.18, 0)) * vec3(1.0, 1.06, 1.0)) - 0.62, -0.72 - p.y);
    g = smin(g, cyl(p - vec3(0, 0.52, 0), 0.17, 0.26, 0.02), 0.16);
    res = vec2(g, GLASS);
    res = U(res, neck(p, 0.78, 0.16, CORK));
    res = U(res, vec2(min(torus(p - vec3(0, 0.50, 0), 0.185, 0.030), torus(p - vec3(0, 0.555, 0), 0.182, 0.028)), CORD));
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? 1.0 : -1.0; vec3 q = p - vec3(0.10 * s + 0.04, 0.42 - 0.03 * s, -0.27); q.xy = rot(s > 0.0 ? 0.55 : 2.35) * q.xy; q.z += q.x * 0.25;
        float w = 0.115 * sqrt(max(sin(clamp((q.x + 0.02) / 0.36, 0.0, 1.0) * 3.14159), 0.0));
        float lf = max(max(abs(q.y) - w, abs(q.z + 0.25 * abs(q.y)) - 0.014), abs(q.x - 0.16) - 0.18) * 0.7;
        res = U(res, vec2(lf + 0.004 * smoothstep(0.014, 0.0, abs(q.y)), LEAF));
    }

#elif ITEM == 1    // 力の薬：肩の張った、いかついびんに赤い薬。牙の栓
    gLevel = 0.16;
    p.xy = rot(0.12) * p.xy; vec3 w = p; p.xz = rot(0.42) * p.xz; gLoc = p;
    float wd = mix(0.34, 0.60, smoothstep(-0.80, 0.18, p.y)), a = atan(p.z, p.x), seg = 6.28318 / 6.0; a = mod(a + seg * 0.5, seg) - seg * 0.5;
    float rad = length(p.xz) * cos(a), g = smax((rad - wd) * 0.88, p.y - 0.30, 0.06);
    g = smax(g, dot(vec2(rad, p.y), normalize(vec2(0.62, 1.0))) - 0.42, 0.05);
    g = smax(g, -0.80 - p.y, 0.05);
    g = smin(g, cyl(p - vec3(0, 0.40, 0), 0.19, 0.20, 0.02), 0.07);
    res = vec2(g, GLASS);
    res = U(res, vec2(max(abs(rad - wd) - 0.030, abs(p.y + 0.70) - 0.075) - 0.008, BRASS));
    res = U(res, vec2(cyl(p - vec3(0, 0.56, 0), 0.235, 0.060, 0.02), BRASS));
    for (int i = 0; i < 6; i++) { float t = float(i) * seg; res = U(res, vec2(length(p - vec3(cos(t) * 0.40, -0.70, sin(t) * 0.40)) - 0.036, BRASS)); }
    // 牙：根もとが太く、先が曲がる
    vec3 q = w - vec3(0, 0.60, 0); float t = clamp(q.y / 0.62, 0.0, 1.0); q.x += 0.26 * t * t - 0.05 * t; q.x -= 0.02;
    res = U(res, vec2(max(length(q.xz) - 0.165 * sqrt(max(1.0 - t, 0.0)) * (1.0 - 0.15 * t), max(-q.y, q.y - 0.61)) * 0.62, BONE));

#elif ITEM == 2    // 鉄の薬：鉄の帯と鋲で固めたびんに、青い薬。正面に盾
    gLevel = 0.22;
    p.xy = rot(-0.08) * p.xy; gLoc = p;
    float r = 0.52 - 0.33 * smoothstep(0.26, 0.52, p.y), g = max(lathe(p, r), abs(p.y - 0.02) - 0.74);
    res = vec2(g, GLASS);
    res = U(res, vec2(cyl(p - vec3(0, -0.70, 0), 0.575, 0.11, 0.04), STEEL));
    res = U(res, vec2(cyl(p - vec3(0, 0.24, 0), 0.565, 0.065, 0.03), STEEL));
    float an = atan(p.z, p.x) + 0.36, sg = 6.28318 / 6.0; an = mod(an, sg) - sg * 0.5; vec3 q = vec3(length(p.xz) * cos(an), p.y, length(p.xz) * sin(an));
    res = U(res, vec2(box(q - vec3(0.535, -0.22, 0), vec3(0.032, 0.46, 0.055), 0.015), STEEL));
    res = U(res, vec2(min(length(q - vec3(0.585, 0.24, 0)) - 0.034, length(q - vec3(0.592, -0.68, 0)) - 0.036), STEEL));
    // 盾の飾り
    vec3 s = p - vec3(0.0, -0.20, -0.60); s.z += s.x * s.x * 0.8; vec2 u = vec2(abs(s.x), s.y);
    float sh = max(max(u.x - 0.27, u.y - 0.27 + 0.10 * u.x), dot(u - vec2(0.27, -0.02), normalize(vec2(1.0, -0.78))));
    res = U(res, vec2(max(sh, abs(s.z) - 0.035) - 0.012, STEEL));
    res = U(res, vec2(max(sh + 0.055, abs(s.z) - 0.060) - 0.008, NAVY));
    res = U(res, vec2(box(s - vec3(0, 0.02, -0.05), vec3(0.022, 0.20, 0.03), 0.01), STEEL)); res = U(res, vec2(ell(s - vec3(0, 0.05, -0.06), vec3(0.095, 0.095, 0.05)), STEEL));
    res = U(res, vec2(cyl(p - vec3(0, 0.78, 0), 0.235, 0.070, 0.025), STEEL));
    res = U(res, vec2(length((p - vec3(0, 0.88, 0)) * vec3(1.0, 1.25, 1.0)) - 0.135, STEEL));

#elif ITEM == 3    // 火炎びん：細長いびんに、油と、燃える布の芯
    gLevel = -0.02;
    p.xy = rot(0.20) * p.xy; gLoc = p;
    float r = 0.47 - 0.335 * smoothstep(0.00, 0.40, p.y); float g = max(lathe(p, r), abs(p.y + 0.10) - 0.68);
    g = smax(g, -0.74 - p.y, 0.07);
    res = vec2(g, GLASS);
    res = U(res, neck(p, 0.58, 0.125, 0.0));
    // 口からたれた布
    float a = atan(p.z, p.x), len = 0.20 + 0.13 * sin(a * 2.0 + 0.6) + 0.05 * sin(a * 5.0), ry = 0.185 + 0.10 * smoothstep(0.62, 0.30, p.y) + 0.018 * sin(a * 7.0);
    float cl = max(abs(length(p.xz) - ry) - 0.016, abs(p.y - 0.64 + len * 0.5) - len * 0.5 - 0.02); cl = smin(cl, ell(p - vec3(0, 0.68, 0), vec3(0.19, 0.12, 0.19)) + 0.012 * sin(a * 7.0), 0.05);
    res = U(res, vec2(cl * 0.7, CLOTH));
    res = U(res, vec2(torus(p - vec3(0, 0.485, 0), 0.215, 0.026), CORD));
    // 炎：まっすぐ上へのぼる
    vec3 f = p; f.xy = rot(-0.20) * f.xy; f -= vec3(-0.15, 0.80, 0.0); f.x += 0.07 * sin(f.y * 6.0) * smoothstep(0.0, 0.5, f.y);
    float fl = ell(f - vec3(0, 0.16, 0), vec3(0.23, 0.27, 0.22)); fl = smin(fl, capsule(f, vec3(0.02, 0.24, 0), vec3(0.05, 0.74, 0), 0.15, 0.008), 0.12);
    fl = smin(fl, capsule(f, vec3(-0.12, 0.16, 0), vec3(-0.21, 0.46, 0), 0.09, 0.006), 0.07); fl = smin(fl, capsule(f, vec3(0.14, 0.14, 0), vec3(0.26, 0.38, 0), 0.08, 0.006), 0.07);
    res = U(res, vec2(fl * 0.8, FLAME));

#elif ITEM == 4    // ひらめきの粉：開いた紙の包みに、光る粉の山
    p.y += 0.25; vec3 q = p; q.xz = rot(0.785 + 0.12) * q.xz; gLoc = q;
    float m = max(abs(q.x), abs(q.z)), cr = abs(q.x) * abs(q.z), y = 0.20 * smoothstep(0.25, 0.95, m) + mix(0.42, 0.02, smoothstep(0.10, -0.55, p.z)) * smoothstep(0.18, 0.72, cr) + 0.02 * sin(q.x * 9.0) * m;
    float cre = min(abs(q.x), abs(q.z)); y -= 0.022 * smoothstep(0.035, 0.0, cre);
    float sh = max(abs(q.y - y) - 0.014, m - 0.86 + 0.015 * sin(q.x * 13.0 + q.z * 9.0));
    res = vec2(sh * 0.50, PAPER);
    float rr = length(p.xz - vec2(0.02, 0.0)), hp = p.y - 0.66 * exp(-rr * rr * 6.5) + 0.03 - 0.035 * (noise(p * 11.0) - 0.5) - 0.03 * (noise(p * 26.0) - 0.5);
    res = U(res, vec2(max(max(hp, y - q.y) * 0.50, rr - 0.62), POWDER));

#elif ITEM == 5 || ITEM == 6 || ITEM == 11    // 靴
    #if ITEM == 5  // 風の靴：茶色の革に、小さな翼
    p.y += 0.6; p.xz = rot(0.50) * p.xz; p.xy = rot(-0.10) * p.xy; gLoc = p;
    res = boot(p, LEATHER, CLOTH, 0.72);
    res = U(res, wing(p - vec3(-0.30, 0.58, -0.30), 4, 0.86));
    #elif ITEM == 6 // 疾風の靴：青緑の革に金具、大きな翼
    p.y += 0.6; p.xz = rot(0.50) * p.xz; p.xy = rot(-0.24) * p.xy; gLoc = p;
    res = boot(p, TEAL, BRASS, 0.95);
    res = U(res, vec2(max(abs(length((p - vec3(0.44, 0.185, 0)) * vec3(1.0, 1.0, 0.94)) - 0.215) - 0.022, 0.50 - p.x + 0.4 * p.z * p.z), BRASS));
    res = U(res, wing(p - vec3(-0.26, 0.60, -0.31), 6, 1.30));
    #else          // 道連れの靴：大きい靴と小さい靴を、赤いひもで結ぶ
    p.y += 0.6; vec3 a = p - vec3(-0.40, 0.10, 0.34), b = p - vec3(0.52, -0.02, -0.40); a.xz = rot(0.42) * a.xz; b.xz = rot(0.62) * b.xz;
    res = boot(a, SOLE, LEATHER, 0.80); vec2 r2 = boot(b / 0.80, LEATHER, CLOTH, 0.50); r2.x *= 0.80; res = U(res, r2);
    gLoc = p;
    vec3 k = vec3(-0.17, 0.74, -0.40);
    float c = rope(p, vec3(-0.62, 0.98, 0.10), vec3(-0.38, 0.86, -0.36), k, 0.034); c = min(c, rope(p, k, vec3(0.00, 0.60, -0.50), vec3(0.18, 0.68, -0.42), 0.034));
    // ちょう結び
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? 1.0 : -1.0; vec3 q = p - k - vec3(0.12 * s, 0.03, -0.05); q.xy = rot(0.5 * s) * q.xy;
        c = min(c, length(vec2(length(q.xy * vec2(1.0, 1.75)) - 0.115, q.z)) - 0.030);
        c = min(c, rope(p, k, k + vec3(0.05 * s, -0.12, -0.06), k + vec3(0.13 * s, -0.30, -0.04), 0.026));
    }
    c = min(c, length(p - k - vec3(0, 0.01, -0.04)) - 0.062);
    res = U(res, vec2(c, CORD));
    #endif

#elif ITEM == 7    // 跳躍の羽：1本の大きな羽根。軸の先は金
    p.xy = rot(-0.52) * p.xy; float bend = 0.20 * p.y * p.y; p.x += bend - 0.08; p.z += 0.10 * p.y; gLoc = p;
    float t = clamp((p.y + 0.52) / 1.72, 0.0, 1.0), sd = sign(p.x), wv = 0.37 * pow(sin(pow(t, 0.72) * 3.14159), 0.62) * (sd > 0.0 ? 0.82 : 1.0);
    // ところどころ、羽枝が割れている
    float v = p.y - abs(p.x) * 0.95, nt = 0.0; nt = max(nt, smoothstep(0.045, 0.0, abs(v - 0.22)) * step(p.x, 0.0)); nt = max(nt, smoothstep(0.040, 0.0, abs(v + 0.20)) * step(0.0, p.x)); nt = max(nt, smoothstep(0.035, 0.0, abs(v - 0.62)) * step(0.0, p.x)); nt = max(nt, smoothstep(0.03, 0.0, abs(v + 0.34)) * step(p.x, 0.0));
    wv -= nt * 0.15 + 0.012 * sin(v * 46.0);
    float z = p.z + 0.35 * abs(p.x) - 0.03 * sin(p.y * 2.0), vane = max(max(abs(p.x) - wv, abs(z) - 0.018 - 0.0028 * sin(v * 62.0)), abs(p.y - 0.34) - 0.88);
    res = vec2(vane * 0.55, v + 0.10 * sin(v * 31.0) * step(0.03, abs(p.x)) > 0.52 ? TEAL : PLUME);
    res = U(res, vec2(capsule(p, vec3(0, -0.98, 0), vec3(0, 1.08, 0), 0.036, 0.008) , BONE));
    res = U(res, vec2(max(capsule(p, vec3(0, -1.10, 0), vec3(0, -0.72, 0), 0.030, 0.062), p.y + 0.70), BRASS));
    res = U(res, vec2(cyl(p - vec3(0, -0.69, 0), 0.075, 0.032, 0.015), BRASS));
    // 付け根の綿毛
    for (int i = 0; i < 6; i++) { float s = mod(float(i), 2.0) * 2.0 - 1.0, h = -0.60 + 0.045 * float(i); res = U(res, vec2(rope(p, vec3(0, h, 0), vec3(0.12 * s, h + 0.02, -0.03), vec3((0.20 + 0.03 * float(i)) * s, h + 0.13, 0.02), 0.017), PLUME)); }

#elif ITEM == 8    // 道しるべの石：矢印の彫られた立ち石。根もとに小石とこけ
    p.y += 0.02; vec3 q = p; q.xz = rot(-0.36) * q.xz; q.xy = rot(0.05) * q.xy; gLoc = q;
    float tw = 0.46 - 0.13 * smoothstep(-0.6, 0.95, q.y) - 0.10 * smoothstep(0.55, 1.0, q.y), st = box(q - vec3(0, 0.05, 0), vec3(tw, 0.92, 0.25), 0.12);
    st = smax(st, dot(q - vec3(0.20, 0.80, 0), normalize(vec3(0.75, 1.0, -0.2))), 0.05); st = smax(st, dot(q - vec3(-0.34, 0.62, 0), normalize(vec3(-1.0, 0.55, -0.3))), 0.04);
    st = smax(st, dot(q - vec3(0.42, -0.28, -0.2), normalize(vec3(1.0, 0.1, -0.9))), 0.04);
    st += 0.050 * (fbm(q * 3.6) - 0.5) + 0.020 * (noise(q * 13.0) - 0.5);
    // 彫り：右を指す矢印と、その下のうずまき
    vec2 u = q.xy - vec2(0.01, 0.36); float ar = min(max(arrow2(u - vec2(0.03, 0.0), 0.20), -arrow2(u + vec2(0.055, 0.0), 0.20)), max(abs(u.y) - 0.032, abs(u.x + 0.03) - 0.18));
    vec2 w = q.xy - vec2(0.0, -0.18); float rr = length(w), th = atan(w.y, w.x), sp = abs(mod(rr - th / 6.28318 * 0.115, 0.115) - 0.0575) - 0.024; sp = max(sp, rr - 0.245);
    float cv = min(ar, sp); float cut = max(cv, abs(q.z + 0.26) - 0.10);
    float body = max(st, -cut);
    res = vec2(body * 0.8, cv < 0.012 && q.z < -0.10 && q.z > -0.235 ? RUNE : (fbm(q * 4.0) + 0.55 * smoothstep(-0.35, -0.85, q.y) + 0.35 * smoothstep(0.75, 1.0, q.y) > 0.86 ? MOSS : STONE));
    for (int i = 0; i < 4; i++)
    {
        vec3 c = i == 0 ? vec3(-0.50, -0.84, -0.22) : i == 1 ? vec3(0.42, -0.86, -0.34) : i == 2 ? vec3(0.62, -0.88, -0.02) : vec3(-0.18, -0.90, -0.42); float s = i == 0 ? 0.20 : i == 1 ? 0.17 : i == 2 ? 0.12 : 0.11;
        res = U(res, vec2((ell(p - c, vec3(s * 1.2, s * 0.8, s)) + 0.05 * (fbm(p * 6.0 + float(i)) - 0.5)) * 0.8, i == 0 || i == 2 ? STONE : MOSS));
    }

#elif ITEM == 9    // 集いの笛：木の横笛。金の輪と、赤いひもの房
    vec3 q = p; q.xy = rot(0.62) * q.xy; gLoc = q;                       // q.x が笛の長さの向き
    float r = 0.135 + 0.018 * smoothstep(0.75, 1.10, abs(q.x)), body = max(length(q.yz) - r, abs(q.x) - 1.10);
    body = max(body, -max(length(q.yz) - 0.085, 1.0 - q.x));
    float mt = length(q.yz) < 0.10 ? INSIDE : WOOD;
    for (int i = 0; i < 6; i++) { float x = -0.16 + 0.19 * float(i); float d = length((q.xy - vec2(x, 0.045)) * vec2(1.0, 1.05)) - 0.044; if (q.z < 0.0) { body = max(body, -max(d, abs(q.z + 0.12) - 0.09)); if (d < 0.006) mt = INSIDE; } }
    float mo = length((q.xy - vec2(-0.68, 0.045)) * vec2(0.62, 1.0)) - 0.062; if (q.z < 0.0) { body = max(body, -max(mo, abs(q.z + 0.12) - 0.09)); if (mo < 0.006) mt = INSIDE; }
    res = vec2(body - 0.006, mt);
    vec3 e = vec3(q.y, q.x, q.z);
    for (int i = 0; i < 4; i++) { float x = i == 0 ? -1.06 : i == 1 ? -0.40 : i == 2 ? 1.05 : -0.92; res = U(res, vec2(cyl(e - vec3(0, x, 0), 0.170, i == 3 ? 0.018 : 0.045, 0.015), BRASS)); }
    for (int i = 0; i < 3; i++) res = U(res, vec2(torus(e - vec3(0, -0.30 + 0.052 * float(i), 0), 0.148, 0.028), CORD));
    // ひもと房（まっすぐ下にたれる）
    vec3 k = vec3(-0.18, -0.24, -0.16); res = U(res, vec2(min(rope(p, k, k + vec3(0.02, -0.16, -0.05), k + vec3(0.12, -0.30, 0.0), 0.024), rope(p, k, k + vec3(0.14, -0.10, -0.05), k + vec3(0.40, -0.16, 0.0), 0.024)), CORD));
    for (int i = 0; i < 2; i++)
    {
        vec3 c = p - k - (i == 0 ? vec3(0.12, -0.32, 0.0) : vec3(0.40, -0.18, 0.0)); float a = atan(c.z, c.x);
        res = U(res, vec2(length(c) - 0.055, BRASS)); float rr = 0.055 + 0.07 * smoothstep(-0.04, -0.34, c.y);
        res = U(res, vec2(max(length(c.xz) - rr - 0.010 * sin(a * 9.0), abs(c.y + 0.19) - 0.16 - 0.012 * sin(a * 5.0)) * 0.7, CORD));
    }

#elif ITEM == 10   // 呼び鈴：木の柄が付いた、真ちゅうの手持ちの鈴
    p.xy = rot(-0.38) * p.xy; p.y += 0.05; gLoc = p;
    float y = p.y + 0.62, R = 0.55 - 0.23 * smoothstep(0.02, 0.24, y) - 0.10 * smoothstep(0.24, 0.62, y); R = R * sqrt(max(1.0 - pow(clamp((y - 0.40) / 0.36, 0.0, 1.0), 2.4), 0.0));
    float s = max(lathe(p, R), max(-y, y - 0.755)); s = max(s, -max(lathe(p, R - 0.045), y - 0.66));
    res = vec2(s * 0.85, length(p.xz) < R - 0.022 && y < 0.6 ? INSIDE : BRASS);
    res = U(res, vec2(torus(p - vec3(0, -0.60, 0), 0.535, 0.036), BRASS)); res = U(res, vec2(torus(p - vec3(0, -0.33, 0), 0.325, 0.020), BRASS));
    res = U(res, vec2(min(capsule(p, vec3(0, 0, 0), vec3(0.10, -0.62, 0), 0.022, 0.022), length(p - vec3(0.11, -0.70, -0.02)) - 0.105), STEEL));
    res = U(res, vec2(cyl(p - vec3(0, 0.16, 0), 0.125, 0.040, 0.02), BRASS));
    float hr = 0.080 + 0.050 * sin(clamp((p.y - 0.20) / 0.66, 0.0, 1.0) * 3.14159); hr -= 0.022 * smoothstep(0.03, 0.0, abs(p.y - 0.70));
    res = U(res, vec2(max(length(p.xz) - hr, abs(p.y - 0.49) - 0.31) * 0.8, WOOD)); res = U(res, vec2(length(p - vec3(0, 0.86, 0)) - 0.115, WOOD)); res = U(res, vec2(torus(p - vec3(0, 0.765, 0), 0.075, 0.026), BRASS));

#elif ITEM == 12   // 癒しの鈴：丸い銀の鈴。緑のリボン
    p.y += 0.24; p.xy = rot(0.10) * p.xy; gLoc = p;
    float s = abs(length(p) - 0.62) - 0.030; vec3 q = p;
    // 下の割れ目と、両はしの丸い穴
    float slit = max(abs(q.x) - 0.40, abs(q.y + 0.17) - 0.034); slit = min(slit, length(vec2(abs(q.x) - 0.40, q.y + 0.17)) - 0.085); slit = max(slit, q.z);
    s = smax(s, -slit, 0.02);
    res = vec2(s, length(p) < 0.60 ? INSIDE : SILVER);
    res = U(res, vec2(torus(p - vec3(0, 0.11, 0), 0.632, 0.038), SILVER)); res = U(res, vec2(torus(p - vec3(0, 0.20, 0), 0.605, 0.014), SILVER)); res = U(res, vec2(torus(p - vec3(0, 0.02, 0), 0.638, 0.014), SILVER));
    vec3 l = p - vec3(0, 0.72, 0); res = U(res, vec2(length(vec2(length(l.xy) - 0.105, l.z)) - 0.032, SILVER));
    // リボン：輪が2つと、たれが2本
    vec3 b = p - vec3(0, 0.66, -0.16);
    for (int i = 0; i < 2; i++)
    {
        float sg = i == 0 ? 1.0 : -1.0; vec3 c = b; c.x *= sg; c.xy = rot(0.36) * c.xy; float t = clamp(c.x / 0.56, 0.0, 1.0), hh = 0.045 + 0.19 * sin(pow(t, 0.8) * 2.6);
        float lp = max(abs(length(vec2((c.x - 0.30) / 0.30, c.y / max(hh, 0.03))) - 1.0) * 0.10 - 0.014, abs(c.z) - 0.095 - 0.05 * t); lp = max(lp, -c.x);
        float fillr = max(max(length(vec2((c.x - 0.30) / 0.30, c.y / max(hh, 0.03))) * 0.10 - 0.10, abs(c.z - 0.03) - 0.05), -c.x);
        res = U(res, vec2(min(lp, fillr) * 0.7, LEAF));
        // たれは、鈴の丸みに沿わせる（まっすぐ下ろすと、鈴に刺さる）
        float dy = clamp((0.60 - p.y) / 0.62, 0.0, 1.0), dx = p.x * sg - 0.09 - 0.30 * dy - 0.025 * sin(p.y * 12.0);
        float tl = max(max(abs(length(p) - 0.685) - 0.016, abs(dx) - 0.070 - 0.035 * dy), max(p.y - 0.62, 0.09 - p.y + 0.8 * (0.10 - abs(dx)))); if (p.z < 0.1) res = U(res, vec2(tl * 0.6, LEAF));
    }
    res = U(res, vec2(ell(b - vec3(0, 0, -0.06), vec3(0.105, 0.092, 0.11)), LEAF));

#elif ITEM == 13   // 癒しの鐘：木のはりにつるした、緑青の大きな鐘
    p.y += 0.12; gLoc = p; p.xz = rot(-0.38) * p.xz;
    float y = p.y + 0.80, R = 0.74 - 0.21 * smoothstep(0.0, 0.34, y) - 0.10 * smoothstep(0.30, 0.95, y); R *= sqrt(max(1.0 - pow(clamp((y - 0.72) / 0.52, 0.0, 1.0), 2.6), 0.0));
    float s = max(lathe(p, R), max(-y, y - 1.235)); s = max(s, -max(lathe(p, R - 0.06), y - 1.05));
    res = vec2(s * 0.85, length(p.xz) < R - 0.03 && y < 1.0 ? INSIDE : BRONZE);
    res = U(res, vec2(torus(p - vec3(0, -0.775, 0), 0.725, 0.042), BRONZE)); res = U(res, vec2(torus(p - vec3(0, -0.50, 0), 0.565, 0.024), BRONZE)); res = U(res, vec2(torus(p - vec3(0, 0.12, 0), 0.440, 0.022), BRONZE)); res = U(res, vec2(torus(p - vec3(0, 0.18, 0), 0.425, 0.016), BRONZE));
    res = U(res, vec2(min(capsule(p, vec3(0, 0, 0), vec3(0.06, -0.80, 0), 0.03, 0.03), length(p - vec3(0.07, -0.88, -0.05)) - 0.135), STEEL));
    // 正面の、葉の浮き彫り（gLoc と同じ向き＝こちらを向く）
    vec3 e = gLoc; e.y += 0.17; e.z += 0.50; e.z += 0.16 * e.y;
    for (int i = 0; i < 3; i++) { vec3 q = e; q.xy = rot(i == 0 ? 1.571 : i == 1 ? 0.52 : 2.62) * q.xy; q.x -= 0.15; q.z += q.x * q.x * 0.2; res = U(res, vec2(ell(q, vec3(0.155, 0.070, 0.055)) + 0.010 * smoothstep(0.016, 0.0, abs(q.y)), BRASS)); }
    res = U(res, vec2(capsule(e, vec3(0, 0.02, 0.0), vec3(0, -0.16, -0.02), 0.022, 0.018), BRASS));
    // はりと、鉄の留め具
    vec3 b = p - vec3(0, 0.72, 0); b.y -= 0.03 * cos(b.x * 2.0); float bm = box(b, vec3(0.98, 0.13, 0.13), 0.04) + 0.02 * (fbm(vec3(b.x * 2.0, b.y * 11.0, b.z * 11.0)) - 0.5); res = U(res, vec2(bm, WOOD));
    for (int i = 0; i < 2; i++) { vec3 q = b; q.x -= (i == 0 ? 1.0 : -1.0) * 0.72; res = U(res, vec2(box(q, vec3(0.055, 0.150, 0.150), 0.02), STEEL)); }
    res = U(res, vec2(max(box(b - vec3(0, -0.04, 0), vec3(0.11, 0.215, 0.165), 0.03), -box(b - vec3(0, -0.02, 0), vec3(0.20, 0.12, 0.12), 0.02)), STEEL)); res = U(res, vec2(cyl(p - vec3(0, 0.44, 0), 0.13, 0.08, 0.03), BRONZE));

#elif ITEM == 14   // 入れ替えの札：2枚の札が重なる。手前に、入れ替わる2つの矢印
    vec3 a = p - vec3(0.24, 0.10, 0.10), b = p - vec3(-0.17, -0.07, -0.10); a.xz = rot(0.18) * a.xz; b.xz = rot(-0.22) * b.xz; a.xy = rot(0.30) * a.xy; b.xy = rot(-0.16) * b.xy;
    a.z += 0.10 * a.x * a.x; b.z += 0.13 * b.x * b.x - 0.04 * b.y * b.y;
    vec2 r1 = vec2(box(a, vec3(0.50, 0.80, 0.030), 0.028), NAVY), r2 = vec2(box(b, vec3(0.50, 0.80, 0.030), 0.028), PAPER);
    res = U(r1, r2) * vec2(0.85, 1.0); gLoc = res.y == NAVY ? a : b;

#elif ITEM == 15   // 分け合いの袋：口をしばった布袋。手前に、差し出すコイン
    p.y += 0.10; gLoc = p; float a = atan(p.z, p.x);
    float fold = 0.030 * sin(a * 9.0 + 1.5 * sin(a * 2.0)) * smoothstep(-0.35, 0.42, p.y);
    float s = ell(p - vec3(0, -0.24, 0), vec3(0.70, 0.60, 0.60)); s = smin(s, ell(p - vec3(0, 0.12, 0), vec3(0.46, 0.44, 0.42)), 0.25); s = smax(s, -0.74 - p.y, 0.12);
    float nk = 0.165 + 0.26 * smoothstep(0.50, 0.92, p.y) + 0.10 * smoothstep(0.50, 0.40, p.y); float fr = max(abs(length(p.xz) - nk - 0.035 * sin(a * 7.0 + 0.6)) - 0.022, abs(p.y - 0.66) - 0.20 - 0.035 * sin(a * 4.0 + 1.0));
    s = smin(s, max(length(p.xz) - nk, abs(p.y - 0.46) - 0.09), 0.10) - fold; s = smin(s, fr, 0.04);
    s -= 0.02 * (fbm(p * 4.0) - 0.5);
    res = vec2(s * 0.62, p.y > 0.60 && length(p.xz) < nk ? INSIDE : CLOTH);
    // つぎあて
    vec3 q = p - vec3(-0.27, -0.20, -0.60); q.xy = rot(0.3) * q.xy; res = U(res, vec2(max(s - 0.022, box(q, vec3(0.155, 0.145, 0.4), 0.02)) * 0.62, LEATHER));
    res = U(res, vec2(min(torus(p - vec3(0, 0.475, 0), 0.215, 0.036), torus(p - vec3(0, 0.535, 0), 0.212, 0.032)), CORD));
    res = U(res, vec2(min(rope(p, vec3(0.05, 0.50, -0.22), vec3(0.16, 0.46, -0.42), vec3(0.24, 0.20, -0.47), 0.026), rope(p, vec3(0.05, 0.50, -0.22), vec3(0.22, 0.54, -0.36), vec3(0.40, 0.36, -0.36), 0.026)), CORD));
    // コイン：3枚は寝かせて積み、1枚は袋に立てかける
    for (int i = 0; i < 4; i++)
    {
        vec3 c = i == 0 ? vec3(0.50, -0.70, -0.52) : i == 1 ? vec3(0.53, -0.615, -0.50) : i == 2 ? vec3(0.10, -0.70, -0.78) : vec3(0.74, -0.46, -0.30), k = p - c;
        if (i == 3) { k.xy = rot(-0.30) * k.xy; k.yz = rot(1.25) * k.yz; } else k.xy = rot(0.05 * float(i) - 0.04) * k.xy;
        float d = cyl(k, 0.215, 0.040, 0.014); d = max(d, -max(length(k.xz) - 0.160, 0.028 - abs(k.y))); d = min(d, cyl(k, 0.062, 0.040, 0.010));
        res = U(res, vec2(d, COIN));
    }

// ======== ここから下は、レリック（持っているだけで効く物） ========
#elif ITEM == 16   // 古い護符：ふちの欠けた八角の青銅の札。まん中に青い石（守り）
    p.y += 0.22; vec3 q = p; q.xz = rot(-0.30) * q.xz; q.xy = rot(0.07) * q.xy; gLoc = q; vec2 u = abs(q.xy);
    float oc = max(max(u.x, u.y), (u.x + u.y) * 0.7071) - 0.62; oc = max(oc, dot(q.xy - vec2(0.50, -0.40), normalize(vec2(1.0, -0.75))) + 0.03 * sin(q.x * 40.0)); oc += 0.018 * (noise(q * 9.0) - 0.5);
    float pl = max(oc, abs(q.z) - 0.075) - 0.012; float an = atan(q.y, q.x), rr = length(q.xy), sg = 6.28318 / 8.0, k = mod(an + sg * 0.5, sg) - sg * 0.5;
    // 彫り：まわりに8つの刻み。1つおきに形を変えて、文字らしく見せる
    vec2 g = vec2(cos(k), sin(k)) * rr; float odd = mod(floor((an + sg * 0.5) / sg), 2.0); float gv = max(abs(g.y) - 0.020, abs(g.x - 0.42) - 0.075); gv = min(gv, odd > 0.5 ? max(abs(g.x - 0.42) - 0.018, abs(g.y) - 0.070) : max(abs(abs(g.y) - 0.055) - 0.016, abs(g.x - 0.45) - 0.045));
    pl = max(pl, -max(gv, 0.045 - abs(q.z)));
    res = vec2(pl, BRONZE);
    res = U(res, vec2(max(abs(oc + 0.050) - 0.038, abs(q.z) - 0.115) - 0.010, BRASS));
    res = U(res, vec2(length(vec2(rr - 0.265, q.z + 0.075)) - 0.042, BRASS));
    float a6 = mod(an + 0.5236, 1.0472) - 0.5236; res = U(res, vec2(max(max(rr * cos(a6) - 0.225, dot(vec2(rr * cos(a6), -q.z), normalize(vec2(0.62, 1.0))) - 0.255), abs(q.z + 0.10) - 0.13) * 0.9, GEM));
    res = U(res, vec2(length(vec2(length(q.xy - vec2(0, 0.70)) - 0.085, q.z)) - 0.032, BRASS));
    // ひもと、木の玉
    float c = min(rope(p, vec3(0.03, 0.74, 0), vec3(-0.80, 0.98, 0.10), vec3(-0.14, 1.36, 0.22), 0.030), rope(p, vec3(0.05, 0.74, 0), vec3(0.86, 0.92, 0.10), vec3(-0.14, 1.36, 0.22), 0.030)); res = U(res, vec2(c, CORD));
    res = U(res, vec2(min(length(p - vec3(-0.26, 0.86, 0.02)) - 0.080, length(p - vec3(0.32, 0.86, 0.02)) - 0.080), WOOD));

#elif ITEM == 17   // 鋭い目：つり上がった金のまぶたの中に、縦に細いひとみ（攻撃）
    p.xy = rot(0.10) * p.xy; vec3 q = p; q.xz = rot(-0.16) * q.xz; gLoc = q - vec3(0, -0.02, 0);
    vec2 u = vec2(abs(q.x), q.y); float ves = max(length(u - vec2(0.0, -0.70)) - 1.22, length(u - vec2(0.0, 0.66)) - 1.16);      // 目の形（2つの円の重なり）
    res = vec2(length(gLoc) - 0.49, EYE);
    res = U(res, vec2(max(ves + 0.02, abs(q.z - 0.06) - 0.05), SOLE));
    res = U(res, vec2(length(vec2(max(abs(ves) - 0.045, 0.0), max(abs(q.z) - 0.10, 0.0))) - 0.028, BRASS));
    // 上まぶた：目玉にかぶさり、内側へ下がる（にらむ形）
    float ld = max(abs(length(gLoc) - 0.525) - 0.028, 0.18 - q.y + 0.30 * (q.x + 0.05)); ld = max(ld, ves); res = U(res, vec2(ld * 0.8, BRASS));
    float lw = max(max(abs(length(gLoc) - 0.515) - 0.022, q.y + 0.37 - 0.10 * abs(q.x)), ves); res = U(res, vec2(lw * 0.8, BRASS));
    // まつげの刃：上に3本、下に1本
    for (int i = 0; i < 4; i++)
    {
        float s = float(i) - 1.0; vec2 b = i == 3 ? vec2(0.0, -0.50) : vec2(0.40 * s, 0.50 - 0.12 * s * s), d = i == 3 ? vec2(0.0, -1.0) : normalize(vec2(0.62 * s, 1.0)); vec2 w = q.xy - b; float x = dot(w, d), y = dot(w, vec2(-d.y, d.x)), L = i == 1 ? 0.52 : i == 3 ? 0.36 : 0.44;
        float h = clamp(x / L, 0.0, 1.0); res = U(res, vec2(max(max((abs(y) + abs(q.z) * 1.3) * 0.72 - 0.085 * (1.0 - h), -x - 0.02), x - L) * 0.85, STEEL));
    }
    res = U(res, vec2(min(length(q - vec3(-1.03, -0.02, 0)), length(q - vec3(1.03, -0.02, 0))) - 0.075, BRASS));

#elif ITEM == 18   // 金の指輪：コインの形の飾りが付いた、太い金の輪
    p.y += 0.12; p.xz = rot(0.38) * p.xz; p.yz = rot(-0.62) * p.yz; gLoc = p;
    float rr = length(p.xy), wd = 0.135 + 0.090 * smoothstep(0.05, 0.60, p.y), band = length(vec2(max(abs(rr - 0.60) - 0.030, 0.0), max(abs(p.z) - wd, 0.0))) - 0.040;
    float an = atan(p.y, p.x), nt = abs(fract(an * 7.0 / 3.14159) - 0.5); band = max(band, -(length(vec2(rr - 0.685, max(abs(p.z) - 0.055, 0.0))) - 0.030 + 0.030 * smoothstep(0.10, 0.22, nt)));
    res = vec2(band, COIN);
    vec3 c = p - vec3(0, 0.72, 0); float sig = cyl(c, 0.345, 0.075, 0.025); sig = max(sig, -max(length(c.xz) - 0.265, 0.045 - c.y)); res = U(res, vec2(sig, COIN));
    float a = atan(c.z, c.x) + 0.3, s5 = 6.28318 / 5.0; a = mod(a, s5) - s5 * 0.5; vec2 st = length(c.xz) * vec2(cos(a), abs(sin(a))); float star = dot(st - vec2(0.225, 0.0), normalize(vec2(0.62, 1.0)));
    res = U(res, vec2(max(star, abs(c.y - 0.04) - 0.040) - 0.006, BRASS));
    res = U(res, vec2(min(length(p - vec3(0.36, 0.60, 0)) - 0.10, length(p - vec3(-0.36, 0.60, 0)) - 0.10), COIN));

#elif ITEM == 19 || ITEM == 24 || ITEM == 20
    #if ITEM == 19 // 薬草の袋：緑の小袋から、葉と白い花があふれる（休憩の回復）
    p.y += 0.22; gLoc = p; float a = atan(p.z, p.x);
    float fold = 0.028 * sin(a * 8.0 + 1.2 * sin(a * 3.0)) * smoothstep(-0.30, 0.35, p.y);
    float s = ell(p - vec3(0, -0.22, 0), vec3(0.62, 0.50, 0.52)); s = smin(s, ell(p - vec3(0, 0.08, 0), vec3(0.46, 0.36, 0.40)), 0.22); s = smax(s, -0.62 - p.y, 0.10);
    float nk = 0.235 + 0.16 * smoothstep(0.36, 0.62, p.y); s = smin(s, max(abs(length(p.xz) - nk - 0.028 * sin(a * 7.0)) - 0.026, abs(p.y - 0.45) - 0.17 - 0.03 * sin(a * 4.0)), 0.08) - fold;
    res = vec2(s * 0.62, HERB);
    res = U(res, vec2(min(torus(p - vec3(0, 0.335, 0), 0.268, 0.034), torus(p - vec3(0, 0.385, 0), 0.268, 0.030)), BONE));
    res = U(res, vec2(min(rope(p, vec3(-0.04, 0.35, -0.28), vec3(-0.18, 0.30, -0.44), vec3(-0.25, 0.06, -0.49), 0.024), rope(p, vec3(-0.04, 0.35, -0.28), vec3(0.08, 0.28, -0.46), vec3(0.10, 0.02, -0.52), 0.024)), BONE));
    // 袋に縫い付けた葉のしるし
    vec3 e = p - vec3(0.02, -0.24, -0.53); e.xy = rot(0.9) * e.xy; e.z -= 0.35 * dot(e.xy, e.xy); float lw = 0.13 * sqrt(max(sin(clamp((e.x + 0.24) / 0.48, 0.0, 1.0) * 3.14159), 0.0)); res = U(res, vec2(max(max(abs(e.y) - lw, abs(e.z) - 0.035), abs(e.x) - 0.24) * 0.6 + 0.004 * smoothstep(0.018, 0.0, abs(e.y)), PAPER));
    // 薬草：くきに、葉を左右に付ける
    for (int i = 0; i < 5; i++)
    {
        float f = float(i) - 2.0, L = 0.98 - 0.13 * abs(f) - (i == 3 ? 0.14 : 0.0); vec3 q = p - vec3(0.055 * f, 0.36, 0.05 * abs(f) - 0.05); q.xy = rot(-0.30 * f) * q.xy; q.x += 0.10 * f * q.y * q.y * 0.5;
        float d = capsule(q, vec3(0), vec3(0, L * 0.86, 0), 0.022, 0.014);
        if (i == 1 || i == 3) { d = min(d, 9.0); vec3 h = q - vec3(0, L * 0.90, 0); float ha = atan(h.y, h.x), hs = 6.28318 / 5.0; ha = mod(ha, hs) - hs * 0.5; vec3 k = vec3(length(h.xy) * cos(ha), length(h.xy) * sin(ha), h.z); res = U(res, vec2(ell(k - vec3(0.105, 0, 0), vec3(0.090, 0.068, 0.035)), PLUME)); res = U(res, vec2(length(h - vec3(0, 0, -0.02)) - 0.052, BRASS)); }
        else for (int j = 0; j < 7; j++) { float y = L * (0.28 + 0.115 * float(j)), sd = mod(float(j), 2.0) * 2.0 - 1.0; if (j == 6) sd = 0.0; vec3 k = q - vec3(0, y, 0); k.xy = rot(sd == 0.0 ? 1.571 : sd > 0.0 ? 0.62 : 2.52) * k.xy; float w = 0.18 - 0.010 * float(j); d = min(d, ell(k - vec3(w * 0.95, 0, -0.02), vec3(w, 0.078, 0.030)) + 0.006 * smoothstep(0.014, 0.0, abs(k.y))); }
        res = U(res, vec2(d * 0.8, LEAF));
    }
    #elif ITEM == 24 // 傷薬の瓶：ずんぐりした焼き物の瓶に、布のふた。横に、巻いた包帯（勝つたび回復）
    p.x += 0.16; p.y += 0.10; gLoc = p; float a = atan(p.z, p.x);
    float R = 0.60 * sqrt(max(1.0 - pow(abs((p.y + 0.16) / 0.72), 2.6), 0.0)); float jar = max(lathe(p, max(R, 0.02)), abs(p.y + 0.12) - 0.56); jar = smin(jar, cyl(p - vec3(0, 0.42, 0), 0.37, 0.12, 0.03), 0.06);
    res = vec2(jar * 0.85, CERAMIC);
    float sk = 0.43 + 0.10 * smoothstep(0.44, 0.20, p.y) + 0.026 * sin(a * 11.0) * smoothstep(0.50, 0.24, p.y); float lid = max(abs(length(p.xz) - sk) - 0.018, abs(p.y - 0.40) - 0.17 - 0.03 * sin(a * 5.0)); lid = smin(lid, cyl(p - vec3(0, 0.60, 0), 0.42, 0.045, 0.04), 0.08);
    res = U(res, vec2(lid * 0.7, HERB)); res = U(res, vec2(min(torus(p - vec3(0, 0.445, 0), 0.440, 0.030), torus(p - vec3(0, 0.395, 0), 0.448, 0.028)), CORD));
    // 正面の葉のしるし
    for (int i = 0; i < 2; i++) { vec3 e = p - vec3(0.0, -0.20, -0.585); e.z -= 0.7 * dot(e.xy, e.xy); e.xy = rot(i == 0 ? 0.95 : 2.20) * e.xy; float lw = 0.105 * sqrt(max(sin(clamp(e.x / 0.36, 0.0, 1.0) * 3.14159), 0.0)); res = U(res, vec2(max(max(abs(e.y) - lw, abs(e.z) - 0.030), abs(e.x - 0.18) - 0.18) * 0.6 + 0.004 * smoothstep(0.014, 0.0, abs(e.y)), LEAF)); }
    // 包帯：うず巻きが、こちらを向く
    vec3 b = p - vec3(0.74, -0.44, -0.44); b.xz = rot(-0.35) * b.xz; float br = length(b.xy), sp = abs(fract((br - atan(b.y, b.x) / 6.28318 * 0.066) / 0.066) - 0.5) * 0.066; float roll = max(br - 0.265, abs(b.z) - 0.19 + 0.022 * smoothstep(0.016, 0.004, sp)) - 0.010; roll = max(roll, 0.045 - br);
    res = U(res, vec2(roll * 0.8, GAUZE)); res = U(res, vec2(max(max(abs(b.y + 0.255 + 0.05 * sin((b.x - 0.02) * 6.0) * step(0.0, b.x)) - 0.016, abs(b.x - 0.22) - 0.24), abs(b.z) - 0.185) * 0.7, GAUZE));
    #else          // 拾い屋の袋：革の肩かけかばん。巻物・剣の柄・かぎが顔を出す（宝箱のコイン）
    p.y += 0.10; vec3 q = p; q.xz = rot(-0.36) * q.xz; gLoc = q;
    float bul = 0.05 * smoothstep(0.6, 0.0, abs(q.x)) * smoothstep(0.55, -0.2, abs(q.y + 0.25)), bag = box(q - vec3(0, -0.24, 0), vec3(0.66 - 0.05 * q.y, 0.48, 0.25 + bul), 0.13) - 0.012 * (fbm(q * 4.0) - 0.5);
    res = vec2(bag * 0.85, LEATHER);
    // ふた：下のふちが丸い
    float fe = max(abs(q.x) - 0.665, -(q.y + 0.24 - 0.20 * q.x * q.x * 1.6 + 0.0)), fl = max(max(bag - 0.045, -bag + 0.0), fe); fl = max(fl, q.z - 0.12); res = U(res, vec2(fl * 0.8, SOLE));
    res = U(res, vec2(max(max(bag - 0.062, -bag), abs(fe + 0.045) - 0.010) * 0.7, CLOTH));      // ぬい目
    // 帯と留め金
    float st = max(max(bag - 0.082, -bag), max(abs(q.x) - 0.075, max(q.y - 0.10, -0.50 - q.y))); res = U(res, vec2(max(st, q.z) * 0.8, LEATHER)); vec3 k = q - vec3(0, -0.30, -0.40); res = U(res, vec2(max(box(k, vec3(0.125, 0.105, 0.035), 0.03), -box(k, vec3(0.070, 0.052, 0.09), 0.01)), BRASS));
    // 肩ひも
    res = U(res, vec2(rope(q * vec3(1, 1, 0.55), vec3(-0.62, 0.12, 0.02), vec3(-0.40, 1.30, 0.06), vec3(0.22, 0.98, 0.06), 0.042), SOLE)); res = U(res, vec2(rope(q * vec3(1, 1, 0.55), vec3(0.22, 0.98, 0.06), vec3(0.72, 0.72, 0.06), vec3(0.62, 0.12, 0.02), 0.042), SOLE));
    res = U(res, vec2(min(length(vec2(length(q.xy - vec2(-0.64, 0.10)) - 0.075, q.z)), length(vec2(length(q.xy - vec2(0.64, 0.10)) - 0.075, q.z))) - 0.026, BRASS));
    // 巻物と、古い剣の柄
    vec3 s = q - vec3(-0.26, 0.40, 0.06); s.xy = rot(0.22) * s.xy; float sr = length(s.xz); res = U(res, vec2(max(max(sr - 0.105, abs(s.y) - 0.36), -max(sr - 0.040, 0.32 - s.y)) - 0.012, PAPER)); res = U(res, vec2(torus(s - vec3(0, 0.12, 0), 0.115, 0.024), CORD));
    vec3 h = q - vec3(0.24, 0.34, 0.06); h.xy = rot(-0.28) * h.xy; res = U(res, vec2(capsule(h, vec3(0), vec3(0, 0.36, 0), 0.052, 0.052) - 0.010 * sin(h.y * 60.0) * 0.5, WOOD)); res = U(res, vec2(min(length(h - vec3(0, 0.42, 0)) - 0.085, box(h - vec3(0, 0.03, 0), vec3(0.21, 0.042, 0.050), 0.03)), STEEL));
    // かぎ：右の輪からぶら下がる
    vec3 y = q - vec3(0.47, -0.10, -0.36); y.xy = rot(0.16) * y.xy; float ky = length(vec2(length(y.xy) - 0.085, y.z)) - 0.027; ky = min(ky, capsule(y, vec3(0, -0.09, 0), vec3(0, -0.40, 0), 0.028, 0.028)); ky = min(ky, min(box(y - vec3(0.065, -0.37, 0), vec3(0.065, 0.028, 0.022), 0.008), box(y - vec3(0.055, -0.285, 0), vec3(0.050, 0.026, 0.022), 0.008))); res = U(res, vec2(ky, BRASS));
    res = U(res, vec2(rope(q, vec3(0.62, 0.05, -0.05), vec3(0.58, 0.02, -0.40), vec3(0.47, -0.04, -0.37), 0.020), CORD));
    #endif

#elif ITEM == 21   // 商人の友：天びん。左の皿にコイン、右の皿に小袋
    p.y += 0.02; vec3 q = p; q.xz = rot(-0.30) * q.xz; gLoc = q;
    res = vec2(cyl(q - vec3(0, -0.86, 0), 0.44, 0.065, 0.03), WOOD); res = U(res, vec2(cyl(q - vec3(0, -0.76, 0), 0.31, 0.055, 0.03), WOOD)); res = U(res, vec2(cyl(q - vec3(0, -0.68, 0), 0.16, 0.05, 0.03), BRASS));
    float pr = 0.050 + 0.030 * smoothstep(0.10, 0.0, abs(q.y + 0.42)) + 0.022 * smoothstep(0.08, 0.0, abs(q.y - 0.10)); res = U(res, vec2(max(length(q.xz) - pr, abs(q.y - 0.05) - 0.76) * 0.8, BRASS)); res = U(res, vec2(length(q - vec3(0, 0.90, 0)) - 0.105, BRASS));
    vec3 b = q - vec3(0, 0.66, -0.03); b.xy = rot(0.09) * b.xy; float by = b.y + 0.11 * b.x * b.x - 0.02; res = U(res, vec2(max(box(vec3(b.x, by, b.z), vec3(0.84, 0.050 - 0.018 * abs(b.x), 0.040), 0.02), -9.0) * 0.9, BRASS)); res = U(res, vec2(length(b.xy) > 0.0 ? cyl(b.xzy, 0.105, 0.070, 0.02) : 9.0, BRASS));
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? -1.0 : 1.0; vec3 e = vec3(0.82 * s, 0.60 + 0.075 * s, -0.03), c = q - e; float drop = 0.72;
        res = U(res, vec2(length(vec2(length(c.xy) - 0.050, c.z)) - 0.020, BRASS));
        for (int j = 0; j < 3; j++) { float an = 0.5 + 2.0944 * float(j); res = U(res, vec2(capsule(c, vec3(0, -0.05, 0), vec3(0.33 * cos(an), -drop, 0.33 * sin(an)), 0.015, 0.015), BONE)); }
        vec3 d = c - vec3(0, -drop + 0.20, 0); float dish = max(abs(length(d) - 0.40) - 0.020, d.y + 0.185); res = U(res, vec2(dish * 0.9, d.y > -0.32 - 0.0 && length(d) < 0.395 ? INSIDE : BRASS)); res = U(res, vec2(torus(d - vec3(0, -0.19, 0), 0.352, 0.026), BRASS));
        if (i == 0) for (int j = 0; j < 5; j++) { vec3 k = d - (j < 3 ? vec3(-0.06 + 0.012 * float(j), -0.27 + 0.075 * float(j), 0.02) : vec3(0.15, -0.27 + 0.075 * float(j - 3), -0.10)); res = U(res, vec2(cyl(k, 0.150, 0.034, 0.012), COIN)); }
        else { float a = atan(d.z, d.x); vec3 k = d - vec3(0, -0.10, 0); float sk = ell(k, vec3(0.225, 0.20, 0.215)); sk = smin(sk, max(length(k.xz) - 0.065 - 0.32 * max(k.y - 0.20, 0.0) - 0.012 * sin(a * 6.0), abs(k.y - 0.23) - 0.085), 0.07) - 0.010 * sin(a * 8.0) * smoothstep(-0.1, 0.15, k.y); res = U(res, vec2(sk * 0.75, CLOTH)); res = U(res, vec2(torus(k - vec3(0, 0.195, 0), 0.082, 0.022), CORD)); }
    }

#elif ITEM == 22   // 戦士の腕輪：革を鉄の帯ではさんだ太い腕輪。正面に盾の形の板と青い石（守り）
    p.xy = rot(-0.20) * p.xy; p.yz = rot(-0.20) * p.yz; gLoc = p;
    float R = 0.60 + 0.11 * (p.y + 0.1), rr = length(p.xz), a = atan(p.z, p.x);
    res = vec2(max(abs(rr - R) - 0.040, abs(p.y) - 0.27) * 0.9 - 0.008, rr < R - 0.030 ? INSIDE : LEATHER);
    for (int i = 0; i < 2; i++) { float y = i == 0 ? 0.25 : -0.25, r = 0.60 + 0.11 * (y + 0.1); res = U(res, vec2(max(abs(rr - r - 0.010) - 0.062, abs(p.y - y) - 0.050) - 0.014, STEEL)); float s = 6.28318 / 14.0, k = mod(a, s) - s * 0.5; res = U(res, vec2(length(vec3(rr * cos(k) - r - 0.088, p.y - y, rr * sin(k))) - 0.032, BRASS)); }
    // 革に巻いた、2本の細い帯
    res = U(res, vec2(max(abs(rr - R - 0.046) - 0.014, abs(abs(p.y) - 0.075) - 0.022) - 0.006, SOLE));
    vec3 e = p - vec3(0, 0.0, -0.70); e.z -= 0.55 * e.x * e.x; vec2 u = vec2(abs(e.x), e.y); float sh = max(max(u.x - 0.34, u.y - 0.37 + 0.14 * u.x), dot(u - vec2(0.34, 0.02), normalize(vec2(1.0, -0.72))));
    res = U(res, vec2(max(sh, abs(e.z) - 0.055) * 0.85 - 0.014, STEEL)); res = U(res, vec2(max(abs(sh + 0.055) - 0.018, abs(e.z) - 0.085) * 0.85 - 0.008, BRASS));
    vec3 g = e - vec3(0, 0.05, -0.05); float dg = (abs(g.x) * 1.25 + abs(g.y)) * 0.62; res = U(res, vec2(max(dg - 0.125, max(dot(vec2(dg, -g.z), normalize(vec2(0.8, 1.0))) - 0.135, g.z - 0.05)) * 0.8, GEM)); res = U(res, vec2(max(abs(dg - 0.140) - 0.016, abs(g.z) - 0.055) * 0.85 - 0.006, BRASS));

#elif ITEM == 23   // 追い風の羽：3枚の羽根を束ねたお守り。金茶の羽根（最初の番のエネルギー）
    p.y -= 0.05; p.xy = rot(-0.16) * p.xy; gLoc = p;
    for (int i = 0; i < 3; i++)
    {
        float f = i == 0 ? 0.0 : i == 1 ? -1.0 : 1.0, L = i == 0 ? 1.0 : 0.84; vec3 q = p - vec3(0.03 * f, -0.40, i == 0 ? -0.09 : 0.05 + 0.03 * f); q.xy = rot(-0.60 * f) * q.xy; q.x += -0.16 * f * q.y * q.y; q /= L;
        float t = clamp((q.y - 0.10) / 1.38, 0.0, 1.0), v = q.y - abs(q.x) * 0.95, w = 0.255 * pow(sin(pow(t, 0.80) * 3.14159), 0.60); w -= 0.11 * smoothstep(0.045, 0.0, abs(v - 0.62 - 0.12 * f)) * step(0.0, q.x * (f == 0.0 ? 1.0 : f)) + 0.09 * smoothstep(0.035, 0.0, abs(v - 0.26)) * step(q.x, 0.0) + 0.010 * sin(v * 50.0);
        float z = q.z + 0.30 * abs(q.x), vane = max(max(abs(q.x) - w, abs(z) - 0.022 - 0.003 * sin(v * 66.0)), abs(q.y - 0.79) - 0.70); vec2 one = vec2(vane * 0.55, v > 0.84 ? SOLE : abs(v - 0.70) < 0.055 ? PLUME : FAWN);
        one = U(one, vec2(capsule(q, vec3(0, -0.34, 0), vec3(0, 1.36, 0), 0.034, 0.010), BONE)); one.x *= L; res = U(res, one);
        if (i == 0) gLoc = p;
    }
    // 束ねる赤いひもと、金の玉、たれるひも
    for (int i = 0; i < 4; i++) res = U(res, vec2(torus((p - vec3(0, -0.44 + 0.055 * float(i), 0.0)) * vec3(1, 1, 0.9), 0.110, 0.032), CORD));
    res = U(res, vec2(min(rope(p, vec3(0, -0.46, -0.10), vec3(-0.16, -0.56, -0.16), vec3(-0.20, -0.80, -0.08), 0.024), rope(p, vec3(0, -0.46, -0.10), vec3(0.14, -0.58, -0.16), vec3(0.16, -0.90, -0.08), 0.024)), CORD)); res = U(res, vec2(min(length(p - vec3(-0.20, -0.84, -0.08)), length(p - vec3(0.16, -0.94, -0.08))) - 0.062, BRASS));

#elif ITEM == 25   // 幸運の硬貨：四つ葉の浮き出た、大きなコイン
    vec3 q = p; q.xz = rot(-0.42) * q.xz; q.xy = rot(0.14) * q.xy; gLoc = q; float rr = length(q.xy), an = atan(q.y, q.x);
    float c = max(rr - 0.86 + 0.010 * smoothstep(-0.2, 0.6, sin(an * 64.0)), abs(q.z) - 0.085) - 0.014; c = max(c, -max(rr - 0.705, 0.052 - abs(q.z))); res = vec2(c, COIN);
    float s = 6.28318 / 20.0, k = mod(an, s) - s * 0.5; res = U(res, vec2(length(vec3(rr * cos(k) - 0.635, rr * sin(k), q.z + 0.050)) - 0.026, BRASS));
    // 四つ葉：ハートの形を4つ
    vec2 u = rot(0.785 + 0.10) * q.xy; float qa = atan(u.y, u.x), hs = 1.5708; qa = mod(qa + hs * 0.5, hs) - hs * 0.5; vec2 h = rr * vec2(cos(qa), abs(sin(qa))); float cl = length(h - vec2(0.345, 0.105)) - 0.140; cl = smin(cl, max(dot(h - vec2(0.03, 0.0), normalize(vec2(-0.62, 1.0))), h.x - 0.36), 0.04);
    float dome = abs(q.z + 0.055) - 0.055 - 0.05 * smoothstep(0.0, -0.12, cl) + 0.012 * smoothstep(0.018, 0.0, h.y); res = U(res, vec2(max(cl, dome) * 0.75, LEAF));
    res = U(res, vec2(rope(q, vec3(0, 0, -0.08), vec3(0.04, -0.28, -0.08), vec3(0.17, -0.52, -0.075), 0.030), LEAF));

#elif ITEM == 26   // 砂時計の欠片：上半分が割れた砂時計。残った砂は、もう落ちない
    gLevel = -0.22; p.y += 0.02; p.xy = rot(-0.07) * p.xy; gLoc = p; float a = atan(p.z, p.x);
    res = vec2(cyl(p - vec3(0, -0.82, 0), 0.62, 0.070, 0.03), WOOD); res = U(res, vec2(cyl(p - vec3(0, -0.72, 0), 0.52, 0.045, 0.02), BRASS));
    float y = p.y + 0.22, R = 0.075 + 0.395 * sqrt(max(1.0 - pow(abs(y) / 0.52, 2.2), 0.0)) + 0.34 * smoothstep(0.52, 0.98, y), low = max(lathe(p, R), max(p.y - 0.30, -0.70 - p.y));
    float jag = 0.62 + 0.13 * abs(fract(a * 1.10 + 0.2) - 0.5) * 2.0 + 0.16 * abs(fract(a * 0.64 + 0.55) - 0.5) * 2.0 - 0.10 * sin(a + 0.6), up = max(abs(length(p.xz) - R) - 0.022, max(0.26 - p.y, p.y - jag)) * 0.62;      // 首から上は、うすいガラスが割れ残る
    res = U(res, vec2(min(low, up), GLASS)); res = U(res, vec2(torus(p - vec3(0, 0.30, 0), 0.098, 0.034), BRASS));
    // 支えの柱：1本は残り、2本は折れている
    for (int i = 0; i < 3; i++) { float an = i == 0 ? 2.75 : i == 1 ? -0.42 : 1.30, tp = i == 0 ? 0.74 : i == 1 ? 0.02 : 0.42; vec3 q = p - vec3(cos(an) * 0.54, 0, sin(an) * 0.54); float w = 0.052 + 0.018 * sin(q.y * 9.0); res = U(res, vec2(max(max(length(q.xz) - w, -0.76 - q.y), q.y - tp - 0.10 * sin(q.x * 34.0) - 0.5 * q.x) * 0.7, WOOD)); }
    // こぼれたガラスのかけら
    for (int i = 0; i < 3; i++) { vec3 q = p - (i == 0 ? vec3(0.66, 0.44, -0.20) : i == 1 ? vec3(0.46, 0.84, -0.05) : vec3(0.82, 0.02, -0.25)); q.xy = rot(1.3 * float(i) + 0.4) * q.xy; q.xz = rot(0.5) * q.xz; float s = i == 0 ? 0.135 : 0.095; res = U(res, vec2(max(max(dot(q.xy, vec2(0.90, 0.43)), dot(q.xy, vec2(-0.80, 0.60))) - s * 0.6, max(dot(q.xy, vec2(-0.10, -0.99)) - s, abs(q.z) - 0.018)) * 0.9, SILVER)); }
#endif
    return res;
}

vec3 normal(vec3 p) { vec2 e = vec2(0.0016, -0.0016); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }

void main()
{
    vec2 s = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uFit.z + uFit.xy;
    vec3 fwd = normalize(vec3(0.0, -0.34, 1.0)), right = vec3(1, 0, 0), up = cross(fwd, right);      // 少し上から見下ろす。平行に見る（どのアイテムも同じ見え方にそろえる）
    vec3 ro = right * s.x + up * s.y - fwd * 4.0; float t = 1.5; vec2 m = vec2(9.0, 0.0); bool hit = false;
    for (int i = 0; i < 260; i++) { m = map(ro + fwd * t); if (m.x < 0.0008) { hit = true; break; } t += m.x * 0.80; if (t > 7.0) break; }
    if (!hit) { oGeo = vec4(0, 0, -1, 99); oMat = vec4(0); oLoc = vec4(0); return; }
    vec3 p = ro + fwd * t, n = normal(p); m = map(p); vec3 loc = gLoc; float mat = m.y;
    float ao = 0.0, w = 1.0; for (int i = 1; i <= 5; i++) { float h = 0.045 * float(i); ao += (h - map(p + n * h).x) * w; w *= 0.72; } ao = clamp(1.0 - 1.9 * ao, 0.0, 1.0);
    vec3 L = normalize(KEY); float sh = 1.0, k = 0.03; for (int i = 0; i < 40; i++) { float d = map(p + n * 0.01 + L * k).x; sh = min(sh, 9.0 * d / k); k += clamp(d, 0.015, 0.12); if (sh < 0.01 || k > 2.2) break; } sh = clamp(sh, 0.0, 1.0);
    float thick = 0.0, see = 0.0;
#if ITEM <= 3 || ITEM == 26
    if (mat == GLASS)
    {
        // びんの中：液体の中を通る長さを測る。液面より上から入った光線は、液面に当たるかを調べる
        float q = 0.03; for (int i = 0; i < 40; i++) { vec3 c = p + fwd * q; vec2 d = map(c); if (d.x > 0.004) break; if (c.y < levelAt(c)) thick += 0.04; q += 0.04; }
        if (p.y > levelAt(p))
        {
            see = 1.0;
    #if ITEM == 26
            for (float d = 0.03; d < 1.1; d += 0.012) { vec3 c = p + fwd * d; if (d > 0.10 && map(c).x > -0.012) break; if (d > 0.05 && c.y < levelAt(c)) { see = 2.0; loc = c; break; } }      // 山は平らでないので、少しずつ進めて探す
    #else
            float d = (gLevel - p.y) / fwd.y; if (map(p + fwd * d).x < -0.035) see = 2.0;
    #endif
        }
    }
#endif
    oGeo = vec4(n, t); oMat = vec4(mat, ao, sh, thick); oLoc = vec4(loc, see);
}
