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
    CORD = 12.0, FLAME = 13.0, POWDER = 14.0, INSIDE = 15.0, BRONZE = 16.0, LEAF = 17.0, TEAL = 18.0, BONE = 19.0, COIN = 20.0, RUNE = 21.0, NAVY = 22.0, MOSS = 23.0, SILVER = 24.0, PLUME2 = 25.0;

const vec3 KEY = vec3(-0.50, 0.72, -0.58);        // 主な光：左上の手前から（背景と同じ向き）

vec3 gLoc;                                         // もよう用の座標
float gLevel = -9.0;                               // 液面の高さ（薬のびんだけ使う）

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
#if ITEM <= 3
    if (mat == GLASS)
    {
        // びんの中：液体の中を通る長さを測る。液面より上から入った光線は、液面に当たるかを調べる
        float q = 0.03; for (int i = 0; i < 40; i++) { vec3 c = p + fwd * q; vec2 d = map(c); if (d.x > 0.004) break; if (c.y < gLevel) thick += 0.04; q += 0.04; }
        if (p.y > gLevel) { float d = (gLevel - p.y) / fwd.y; see = map(p + fwd * d).x < -0.035 ? 2.0 : 1.0; }
    }
#endif
    oGeo = vec4(n, t); oMat = vec4(mat, ao, sh, thick); oLoc = vec4(loc, see);
}
