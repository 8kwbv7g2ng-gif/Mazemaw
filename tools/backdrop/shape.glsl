#version 300 es
// 1枚目の工程：迷宮の立体を光線で調べて、向き・奥行き・材質・陰を書き出す（色と線は paint.glsl）。
// 座標：x=右、y=上、z=奥。床は y=0。単位はだいたい1メートル。
precision highp float;
uniform int uFloor;      // 0=石の回廊 1=あばらの通路 2=心臓の間
uniform vec2 uRes;
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（光線の長さ）
layout(location = 1) out vec4 oMat;    // 材質（1=床 2=壁 3=柱 4=門 5=土 6=骨 7=肉 8=血管 9=心臓 10=火 11=鉄 12=革・木）、陰（0〜1）、（あき）、溝や筋の強さ
layout(location = 2) out vec4 oLit;    // 奥の光からの明るさ（影つき）。x=光が弱いとき、y=光が強いとき（光の場所も少しずれる）。z=灯り（たいまつ・ランタン）からの明るさ

// ---- 目の位置。キャラ（足もと y=215、背の高さ約150px＝1.7m）が、約6m 先の床に立って見えるように合わせた。
//      目の高さはキャラの胸のあたり（変更前 EYE 0.75・HORIZON 150。低すぎて、キャラだけ別の目線に見えた） ----
const float EYE = 1.10, FOCAL = 520.0, HORIZON = 118.0;

float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.29 + noise(p * 4.1 + 3.7) * 0.16; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float ellipse(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }

float gGroove;     // いま調べている所の、目地や筋の強さ（色づけに使う）

/** 石積み：段ごとに半分ずらした石。目地はへこみ、石ごとに出っぱりが違う */
float blocks(vec2 uv, vec2 size, float seed)
{
    float row = floor(uv.y / size.y);
    float jit = h1(row + seed) * 0.7;
    vec2 c = vec2(uv.x / size.x + mod(row, 2.0) * 0.5 + jit, uv.y / size.y);
    vec2 id = floor(c), f = (fract(c) - 0.5) * size;
    vec2 e = size * 0.5 - abs(f);
    float g = smin(e.x, e.y, 0.12);
    gGroove = max(gGroove, 1.0 - smoothstep(0.02, 0.07, g));
    return 0.10 * smoothstep(0.0, 0.11, g) + 0.09 * h2(id + seed) - 0.05;
}

vec2 opU(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

// ---- 1階：石の回廊。奥の門は、開いた口の形（石の歯がぶら下がる） ----
vec2 stoneHall(vec3 p)
{
    gGroove = 0.0;
    float rough = (fbm(p * 2.6) - 0.5) * 0.10;
    // 床の敷石
    float fl = p.y - blocks(p.xz + vec2(0.4, 0.0), vec2(1.05, 0.78), 3.0) * 0.40 - rough * 0.6;
    float gFloor = gGroove; gGroove = 0.0;
    vec2 res = vec2(fl, 1.0);
    // 左右の壁と、上のアーチ
    float wall = 5.7 - abs(p.x) - (abs(p.x) > 4.6 ? blocks(p.zy, vec2(1.05, 0.46), sign(p.x) * 5.0) : 0.0) - rough;
    float vault = -ellipse(vec2(p.x, p.y - 1.2), vec2(6.3, 3.9)) - rough;
    float w = min(wall, vault);
    float gWall = gGroove; gGroove = 0.0;
    res = opU(res, vec2(w, 2.0));
    // 柱（手前と奥に2本ずつ）
    for (int i = 0; i < 2; i++)
    {
        vec3 q = vec3(abs(p.x) - 4.75, p.y, p.z - (i == 0 ? 7.6 : 11.6));
        float drum = abs(fract(q.y / 0.52) - 0.5) * 0.52;                    // 輪切りの石を積んだ柱
        float col = length(q.xz) - 0.47 - 0.05 * smoothstep(0.0, 0.05, 0.26 - drum) - rough;
        col = min(col, box(q - vec3(0, 0.16, 0), vec3(0.68, 0.2, 0.68)) - 0.05 - rough);
        col = min(col, box(q - vec3(0, 0.50, 0), vec3(0.56, 0.1, 0.56)) - 0.05 - rough);
        col = min(col, box(q - vec3(0, 3.15, 0), vec3(0.66, 0.16, 0.66)) - 0.05 - rough);
        // 柱どうしをつなぐ、天井の太い梁（アーチ）
        float arch = length(vec2(max(abs(ellipse(vec2(p.x, p.y - 2.4), vec2(4.75, 2.1))) - 0.25, 0.0), max(abs(q.z) - 0.34, 0.0))) - 0.06 - rough;
        arch = max(arch, 2.9 - p.y);
        res = opU(res, vec2(min(col, arch), 3.0));
    }
    // 奥の門：平たい口の形にくり抜いた壁
    vec2 m = vec2(p.x, p.y - 0.25);
    float hole = ellipse(m, vec2(4.35, 2.35));
    float a = atan(m.y / 2.35, m.x / 4.35);
    float slab = max(abs(p.z - 15.0) - 0.7 - blocks(p.xy, vec2(0.95, 0.42), 9.0), -hole) - rough;
    float vs = abs(fract(a * 5.0) - 0.5) / 5.0 * 3.0;                         // 口のふちの石（くさび形に並ぶ）
    float lip = length(vec2(max(abs(hole - 0.22) - 0.26, 0.0), max(abs(p.z - 14.5) - 0.62, 0.0))) - 0.07 - 0.05 * smoothstep(0.0, 0.06, 0.29 - vs) - rough;
    float gate = min(slab, lip);
    // 上の歯と下の歯。長さはばらばら。1本おきに欠けている
    for (int i = -5; i <= 5; i++)
    {
        float fi = float(i), x = fi * 0.74 + 0.12 * (h1(fi + 2.0) - 0.5);
        float ye = 0.25 + 2.35 * sqrt(max(0.0, 1.0 - x * x / (4.35 * 4.35)));
        float len = mix(0.62, 1.12, h1(fi * 3.1 + 5.0)) * (abs(fi) > 4.0 ? 0.7 : 1.0);
        gate = smin(gate, capsule(p, vec3(x, ye + 0.12, 14.25), vec3(x * 0.96, ye - len, 14.05), 0.31, 0.03) - rough * 0.5, 0.10);
        if (abs(fi) > 2.0) gate = min(gate, capsule(p, vec3(x * 1.02, -0.1, 14.1), vec3(x, mix(0.45, 0.9, h1(fi + 9.0)), 14.0), 0.33, 0.05) - rough * 0.5);
    }
    res = opU(res, vec2(gate, 4.0));
    // 門の向こうの柱の影
    vec3 q = vec3(abs(p.x) - 2.7, p.y, mod(p.z - 19.0, 5.0) - 2.5);
    if (p.z > 17.5 && p.z < 36.0) res = opU(res, vec2(length(q.xz) - 0.42, 3.0));
    // くずれた石
    for (int i = 0; i < 9; i++)
    {
        float fi = float(i), s = mix(0.09, 0.30, h1(fi + 0.5));
        vec3 c = vec3((mod(fi, 2.0) < 0.5 ? -1.0 : 1.0) * mix(3.3, 5.1, h1(fi + 11.0)), s * 0.45, mix(6.2, 13.0, h1(fi + 21.0)));
        vec3 r = p - c; float an = h1(fi + 31.0) * 3.0; r.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * r.xz; r.xy = mat2(0.94, -0.34, 0.34, 0.94) * r.xy;
        res = opU(res, vec2(box(r, vec3(s, s * 0.6, s * 0.8)) - 0.04 - rough, 3.0));
    }
    gGroove = res.y == 1.0 ? gFloor : res.y == 2.0 ? gWall : 0.0;
    return res;
}

/** 2階の通路は、奥で左へ曲がる */
float bend(float z) { float t = max(z - 7.0, 0.0); return -0.017 * t * t; }

// ---- 2階：あばらの通路。大きな骨が天井をささえ、壁は土と根 ----
vec2 ribHall(vec3 p)
{
    vec3 q = vec3(p.x - bend(p.z), p.y, p.z);
    float n = fbm(p * 1.1), fine = fbm(p * 4.0) - 0.5;
    // 壁：土に、太い根がはい回る
    float root = abs(noise(vec3(q.z * 0.55, q.y * 0.9 + 4.0, sign(q.x) * 3.0)) - 0.5);
    float root2 = abs(noise(vec3(q.z * 0.9 + 9.0, q.y * 0.7, sign(q.x) * 8.0)) - 0.5);
    float rr = max(1.0 - root * 9.0, 0.0) + max(1.0 - root2 * 11.0, 0.0) * 0.8;
    float wall = -ellipse(vec2(q.x, q.y), vec2(5.9, 4.7)) - (n - 0.5) * 0.7 - rr * 0.22 - fine * 0.08;
    vec2 res = vec2(wall * 0.8, 5.0 + (rr > 0.35 ? 0.5 : 0.0));
    // 床：でこぼこの土。壁ぎわは盛り上がる
    float fl = p.y + 0.10 - (n - 0.5) * 0.42 - 0.05 * max(abs(q.x) - 2.6, 0.0) * max(abs(q.x) - 2.6, 0.0) - fine * 0.06;
    float mer = smin(res.x, fl * 0.9, 0.5);
    res = vec2(mer, fl < wall ? 1.0 : res.y);
    // あばら骨。下へ行くほど細く、先はとがって床に刺さる
    float per = 2.55, id = clamp(round((q.z - 0.9) / per), 2.0, 16.0);
    for (int k = -1; k <= 1; k++)
    {
        float i = clamp(id + float(k), 2.0, 16.0), sd = sign(q.x);
        float lean = (h1(i + sd * 0.3) - 0.5) * 0.7;
        float lz = q.z - 0.9 - i * per - lean * 0.5 - (3.4 - q.y) * 0.16;
        vec2 r = vec2(4.75 + 0.35 * (h1(i * 2.0 + sd) - 0.5), 3.75);
        float e = ellipse(vec2(q.x, q.y + 0.05), r);
        float ang = atan(q.y, abs(q.x));
        float th = mix(0.17, 0.33, smoothstep(0.0, 0.75, ang)) + 0.05 * sin(ang * 7.0 + i);
        float rib = length(vec2(e, lz * 0.85)) - th - fine * 0.05;
        res = opU(res, vec2(rib * 0.6, 6.0));
        // 背骨のふし
        vec3 v = vec3(q.x, q.y - 3.95, lz);
        res = opU(res, vec2(min(length(v * vec3(0.8, 1.0, 0.9)) - 0.55, capsule(v, vec3(0), vec3(0, -0.75, 0.25), 0.22, 0.05)) * 0.7, 6.0));
    }
    // 床に散らばる骨と、大きな頭の骨（右の手前）
    for (int i = 0; i < 8; i++)
    {
        float fi = float(i), an = h1(fi + 3.0) * 6.28, L = mix(0.16, 0.34, h1(fi + 8.0));
        vec3 c = vec3((mod(fi, 2.0) < 0.5 ? -1.0 : 1.0) * mix(2.5, 4.3, h1(fi + 13.0)) + bend(6.0 + fi), 0.03, 6.0 + fi * 0.8), d = vec3(cos(an) * L, 0.04, sin(an) * L);
        float b = capsule(p, c - d, c + d, 0.032, 0.032);
        b = smin(b, min(length(p - c - d - vec3(0.02, 0.01, 0.02)), length(p - c + d - vec3(-0.02, 0.01, 0.02))) - 0.058, 0.035);
        res = opU(res, vec2(b, 6.0));
    }
    vec3 s = p - vec3(4.35, 0.62, 8.3); s.xz = mat2(0.86, -0.5, 0.5, 0.86) * s.xz;
    float sk = length(s * vec3(1.0, 1.05, 0.85)) - 0.78;
    sk = smin(sk, box(s - vec3(0, -0.42, -0.62), vec3(0.34, 0.22, 0.42)) - 0.12, 0.3);
    sk = smax(sk, -(length((vec3(abs(s.x), s.y, s.z) - vec3(0.36, 0.02, -0.78)) * vec3(1.0, 1.1, 0.7)) - 0.25), 0.06);
    sk = smax(sk, -(length((vec3(abs(s.x), s.y, s.z) - vec3(0.09, -0.33, -1.15)) * vec3(1.6, 1.0, 0.7)) - 0.13), 0.04);
    res = opU(res, vec2(sk * 0.8 - fine * 0.03, 6.0));
    gGroove = rr;
    return res;
}

/** なめらかに曲がる管（心臓から壁へのびる血管） */
float tube(vec3 p, vec3 a, vec3 b, vec3 c, float ra, float rb)
{
    float d = 1e5; vec3 o = a;
    for (int i = 1; i <= 5; i++)
    {
        float t = float(i) / 5.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t);
        d = min(d, capsule(p, o, n, mix(ra, rb, t - 0.2), mix(ra, rb, t))); o = n;
    }
    return d;
}

const vec3 HEART = vec3(0.0, 2.0, 13.6);

// ---- 3階：心臓の間。壁も床も肉で、奥で大きな心臓が光る ----
vec2 heartHall(vec3 p)
{
    float n = fbm(p * 0.9 + 3.0), fine = fbm(p * 3.4) - 0.5;
    vec3 c = p - vec3(0.0, 0.8, 11.0);
    // 壁：縦のひだ。上へ行くほど寄り集まる
    float an = atan(c.x, c.z), fold = abs(sin(an * 9.0 + n * 3.2 + p.y * 0.18));
    float vein = max(1.0 - abs(noise(vec3(an * 5.0, p.y * 0.75, 2.0)) - 0.5) * 10.0, 0.0);
    float wall = -(length(c / vec3(8.6, 5.0, 12.5)) - 1.0) * 5.0 - (1.0 - fold) * 0.10 - pow(fold, 0.6) * 0.42 - (n - 0.5) * 0.9 - vein * 0.13;
    vec2 res = vec2(wall * 0.62, 7.0 + (vein > 0.4 ? 0.5 : 0.0));
    // 床：ぬれた肉のもり上がり
    float ridge = max(1.0 - abs(noise(vec3(p.xz * 0.62, 5.0)) - 0.5) * 8.0, 0.0);
    float fl = p.y + 0.12 - (n - 0.5) * 0.45 - ridge * 0.10 - fine * 0.05;
    float mer = smin(res.x, fl * 0.85, 0.7);
    res = vec2(mer, fl < wall ? 1.0 : res.y); float gg = fl < wall ? ridge : vein;
    // 床と天井をつなぐ、ねじれた肉の柱
    for (int i = 0; i < 2; i++)
    {
        float side = i == 0 ? -1.0 : 1.0;
        vec3 q = p - vec3(side * (i == 0 ? 5.0 : 4.8) + 0.25 * sin(p.y * 1.1 + side), 0.0, i == 0 ? 8.4 : 7.9);
        float tw = p.y * 1.3 * side, wide = 0.34 + 0.30 * pow(abs(p.y - 1.7) / 1.7, 2.0), d = 1e5;
        for (int k = 0; k < 4; k++) { float a = tw + float(k) * 1.571; d = smin(d, length(q.xz - vec2(cos(a), sin(a)) * wide * 0.62) - wide * 0.52, 0.10); }
        float m = smin(res.x, d * 0.7 - fine * 0.03, 0.35);
        if (d * 0.7 < res.x) { res.y = 8.5; gg = 0.0; }
        res.x = m;
    }
    // 心臓：太い胴（下は左へとがる）と、上の左右のふくらみ。表面に、枝分かれした筋
    vec3 h = p - HEART;
    float he = capsule(h, vec3(0.30, 0.25, 0.0), vec3(-0.75, -1.55, -0.35), 1.95, 0.62);
    he = smin(he, length((h - vec3(-1.95, 0.95, 0.15)) / vec3(1.15, 0.85, 1.0)) - 1.05, 0.35);
    he = smin(he, length((h - vec3(2.05, 0.85, 0.05)) / vec3(1.05, 1.0, 1.0)) - 1.15, 0.35);
    // 筋は、正面から見た形（xy）で決める。こうすると、ふくらみに沿って表面をはう
    vec3 f = vec3(h.xy + (vec2(noise(h * 2.2), noise(h * 2.2 + 20.0)) - 0.5) * 0.34, 0.0);
    float seam = tube(f, vec3(-0.95, 1.75, 0), vec3(0.75, 0.35, 0), vec3(-0.85, -2.0, 0), 0.10, 0.03);
    seam = min(seam, tube(f, vec3(-0.18, 0.72, 0), vec3(1.05, 0.55, 0), vec3(1.75, -0.35, 0), 0.07, 0.015));
    seam = min(seam, tube(f, vec3(0.05, 0.15, 0), vec3(0.70, -0.15, 0), vec3(0.95, -1.05, 0), 0.06, 0.015));
    seam = min(seam, tube(f, vec3(-0.02, 0.25, 0), vec3(-0.85, 0.25, 0), vec3(-1.45, -0.55, 0), 0.06, 0.015));
    seam = min(seam, tube(f, vec3(-0.25, -0.75, 0), vec3(-0.75, -0.75, 0), vec3(-1.25, -1.25, 0), 0.05, 0.012));
    seam = min(seam, tube(f, vec3(1.15, 1.85, 0), vec3(1.35, 0.95, 0), vec3(2.65, 0.55, 0), 0.07, 0.015));
    seam = min(seam, tube(f, vec3(-1.35, 1.55, 0), vec3(-1.75, 0.75, 0), vec3(-2.55, 0.65, 0), 0.06, 0.015));
    seam = max(seam, 0.0) + (h.z > 0.3 ? 1.0 : 0.0);
    float crack = max(1.0 - abs(noise(h * 1.25 + 11.0) - 0.5) * 11.0, 0.0);
    float hv = max(1.0 - smoothstep(0.0, 0.07, seam), 0.42 * exp(-seam * 4.5));      // 筋そのものと、まわりににじむ光
    he += crack * 0.05 - fine * 0.08 - 0.09 * exp(-seam * seam * 90.0);
    // 血管：上へ太く2本、左右の壁へ垂れて4本、床へ根のように4本
    vec3 H = HEART; float v = 1e5;
    v = min(v, tube(p, H + vec3(-0.5, 1.6, 0.1), vec3(-1.3, 5.6, 13.2), vec3(-3.4, 5.9, 11.6), 0.62, 0.50));
    v = min(v, tube(p, H + vec3(0.8, 1.5, 0.1), vec3(1.5, 5.8, 13.4), vec3(4.6, 5.0, 11.4), 0.55, 0.40));
    v = min(v, tube(p, H + vec3(-2.7, 1.1, 0.2), vec3(-4.6, 4.6, 13.2), vec3(-7.0, 1.5, 11.4), 0.46, 0.24));
    v = min(v, tube(p, H + vec3(2.8, 1.0, 0.2), vec3(4.4, 4.9, 13.4), vec3(7.1, 2.3, 11.0), 0.44, 0.22));
    v = min(v, tube(p, H + vec3(-2.3, 0.2, 0.3), vec3(-4.4, 0.2, 13.6), vec3(-7.2, 1.0, 12.4), 0.28, 0.13));
    v = min(v, tube(p, H + vec3(2.5, 0.0, 0.3), vec3(4.2, -0.4, 13.4), vec3(7.2, 1.2, 12.0), 0.27, 0.12));
    v = min(v, tube(p, H + vec3(-0.9, -1.7, -0.3), vec3(-1.6, -0.1, 12.6), vec3(-3.9, -0.12, 10.6), 0.34, 0.10));
    v = min(v, tube(p, H + vec3(-0.6, -1.8, -0.3), vec3(0.4, -0.2, 12.4), vec3(2.2, -0.12, 9.8), 0.30, 0.09));
    v = min(v, tube(p, H + vec3(-0.8, -1.8, -0.4), vec3(-0.9, -0.2, 11.6), vec3(-1.8, -0.12, 9.0), 0.26, 0.08));
    float body = smin(he, v - fine * 0.06, 0.45) * 0.8;
    if (body < res.x) { res = vec2(smin(res.x, body, 0.25), he < v ? 9.0 : 8.0); gg = he < v ? hv : 0.0; }
    gGroove = gg;
    return res;
}

// ---- 先に来た冒険者の灯りと落とし物。キャラと同じ、鉄・革・木でできた物を置いて、人のいる世界につなげる ----
/** 灯りの芯の場所（1階は左右の柱のたいまつ、2階は骨につるしたランタン、3階は床のランタン） */
vec3 lampPos(int i)
{
    if (uFloor == 0) return vec3(i == 0 ? -4.02 : 4.02, 1.60, 6.95);
    if (uFloor == 1) return vec3(-3.95, 1.34, 6.9);
    return vec3(-3.75, 0.22, 6.5);
}

/** 剣：刃・つば・にぎり。base に刺さり、dir へのびる */
vec2 sword(vec3 p, vec3 base, vec3 dir)
{
    vec3 u = normalize(dir), s = normalize(cross(u, vec3(0.0, 0.0, 1.0))), q = p - base;
    float h = dot(q, u), x = dot(q, s), z = dot(q, cross(u, s));
    float blade = box(vec3(x, h - 0.32, z), vec3(0.036 - 0.004 * step(0.86, noise(vec3(h * 40.0, x * 9.0, 1.0))), 0.36, 0.006)) - 0.004;
    float guard = box(vec3(x, h - 0.70, z), vec3(0.13, 0.016, 0.022)) - 0.008;
    float grip = capsule(vec3(x, h, z), vec3(0, 0.70, 0), vec3(0, 0.88, 0), 0.021, 0.021), pom = length(vec3(x, h - 0.91, z)) - 0.034;
    vec2 r = vec2(min(blade, min(guard, pom)), 11.0);
    return opU(r, vec2(grip, 12.0));
}

/** ランタン：鉄の枠と、中の火 */
vec2 lantern(vec3 p, vec3 c)
{
    vec3 q = p - c; float an = atan(q.z, q.x), r = length(q.xz);
    float bars = length(vec2(r - 0.095, mod(an + 0.3, 1.0472) * 0.095 - 0.05)) - 0.010;
    float cage = max(bars, abs(q.y) - 0.13);
    float caps = min(box(vec3(r, abs(q.y) - 0.14, 0.0), vec3(0.11, 0.014, 0.02)) - 0.006, capsule(q, vec3(0, 0.15, 0), vec3(0, 0.23, 0), 0.055, 0.018));
    float ring = length(vec2(length(q.xy - vec2(0.0, 0.29)) - 0.05, q.z)) - 0.009;
    vec2 res = vec2(min(min(cage, caps), ring), 11.0);
    return opU(res, vec2(length(q * vec3(1.25, 0.85, 1.25)) - 0.062, 10.0));
}

vec2 props(vec3 p, vec2 res)
{
    if (uFloor == 0)
    {
        // 柱のたいまつ：鉄の受け金具、木の柄、炎
        vec3 q = vec3(abs(p.x), p.y, p.z), f = lampPos(1);
        if (length(q - f) < 1.4)
        {
            float arm = min(capsule(q, vec3(4.42, 1.26, 7.25), f + vec3(0.02, -0.28, 0.02), 0.022, 0.022), length(vec2(length((q - f - vec3(0, -0.20, 0)).xz) - 0.075, q.y - f.y + 0.20)) - 0.016);
            res = opU(res, vec2(arm, 11.0));
            res = opU(res, vec2(capsule(q, f + vec3(0.05, -0.52, 0.03), f + vec3(0.0, -0.10, 0.0), 0.028, 0.052), 12.0));
            vec3 g = q - f - vec3(0.02 * sin(q.y * 17.0), 0.0, 0.0); g.y -= 0.05;
            float fl = length(vec3(g.x, max(g.y, 0.0) * 0.42 + min(g.y, 0.0), g.z)) - 0.085;
            res = opU(res, vec2(fl * 0.5, 10.0));
        }
        if (length(p - vec3(1.35, 0.2, 7.6)) < 1.6) res = opU(res, sword(p, vec3(1.42, -0.14, 7.5), vec3(0.24, 1.0, 0.15)));
    }
    else if (uFloor == 1)
    {
        vec3 c = lampPos(0);
        if (length(p - c) < 1.8)
        {
            res = opU(res, lantern(p, c));
            res = opU(res, vec2(capsule(p, c + vec3(0.0, 0.33, 0.0), c + vec3(-0.12, 1.5, 0.05), 0.010, 0.010), 11.0));      // つるす鎖
        }
        if (length(p - vec3(1.3, 0.2, 7.4)) < 1.6) res = opU(res, sword(p, vec3(1.30, -0.10, 7.3), vec3(-0.30, 1.0, 0.1)));
    }
    else
    {
        if (length(p - lampPos(0)) < 1.2) res = opU(res, lantern(p, lampPos(0)));
        if (length(p - vec3(1.4, 0.2, 7.4)) < 1.6) res = opU(res, sword(p, vec3(1.38, -0.08, 7.3), vec3(0.34, 1.0, 0.1)));
    }
    return res;
}

vec2 scene(vec3 p)
{
    vec2 r = uFloor == 0 ? stoneHall(p) : uFloor == 1 ? ribHall(p) : heartHall(p); float g = gGroove;
    vec2 q = props(p, r);
    gGroove = q.y >= 10.0 ? 0.0 : g;
    return q;
}

/** 奥の光の場所。弱いときと強いときで少しずらす（ゲームで2枚を行き来させると、影もゆれて見える） */
vec3 glowPos(bool strong)
{
    if (uFloor == 0) return strong ? vec3(0.9, 2.3, 18.4) : vec3(-0.6, 1.7, 19.2);
    if (uFloor == 1) return strong ? vec3(-5.7, 2.7, 23.6) : vec3(-6.7, 1.8, 25.4);
    return HEART + (strong ? vec3(0.3, 0.4, -3.7) : vec3(-0.1, -0.1, -3.2));
}

/** 奥の光が当たる明るさ（やわらかい影つき） */
float litBy(vec3 p, vec3 n, vec3 from)
{
    vec3 L = from - p; float ld = length(L); L /= ld;
    float drop = uFloor == 1 ? 0.0035 : uFloor == 2 ? 0.030 : 0.007;            // 光の弱まり方。心臓の光は近くだけ、2階の光は手前の骨まで届かせる
    float sh = 1.0, s = 0.12;
    for (int i = 0; i < 48; i++) { float d = scene(p + n * 0.03 + L * s).x; sh = min(sh, 9.0 * d / s + 0.05); s += clamp(d, 0.05, 0.6); if (s > ld - 0.5 || sh < 0.02) break; }
    return clamp(sh, 0.0, 1.0) * max(dot(n, L), 0.0) / (1.0 + ld * ld * drop);
}

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);
    vec3 ro = vec3(0.0, EYE, 0.0), rd = normalize(vec3((px.x - 400.0) / FOCAL, (HORIZON - px.y) / FOCAL, 1.0));
    float t = 0.6; vec2 r = vec2(1.0, 0.0);
    for (int i = 0; i < 220; i++)
    {
        r = scene(ro + rd * t);
        if (r.x < 0.0006 * t || t > 42.0) break;
        t += r.x * 0.72;
    }
    if (t > 42.0) { oGeo = vec4(0.0, 0.0, -1.0, 42.0); oMat = vec4(0.0, 1.0, 0.0, 0.0); oLit = vec4(1.0, 1.0, 0.0, 0.0); return; }
    vec3 p = ro + rd * t; r = scene(p); float groove = gGroove;
    vec2 e = vec2(0.0016 * t * 0.6 + 0.001, 0.0);
    vec3 n = normalize(vec3(scene(p + e.xyy).x - scene(p - e.xyy).x, scene(p + e.yxy).x - scene(p - e.yxy).x, scene(p + e.yyx).x - scene(p - e.yyx).x));
    float ao = 0.0, w = 1.0;
    for (int i = 1; i <= 6; i++) { float d = 0.09 * float(i * i) * 0.5; ao += w * max(d - scene(p + n * d).x, 0.0); w *= 0.62; }
    ao = clamp(1.0 - ao * 1.5, 0.0, 1.0);
    // 灯りの明るさ。芯そのものの中へは光線が入らないので、影は手前で打ち切る
    float lamp = 0.0;
    for (int i = 0; i < (uFloor == 0 ? 2 : 1); i++)
    {
        vec3 L = lampPos(i) - p; float ld = length(L); L /= ld;
        float sh = 1.0, s = 0.10;
        for (int k = 0; k < 28; k++) { if (s > ld - 0.32) break; float d = scene(p + n * 0.03 + L * s).x; sh = min(sh, 10.0 * d / s + 0.05); s += clamp(d, 0.05, 0.5); if (sh < 0.02) break; }
        lamp += clamp(sh, 0.0, 1.0) * (max(dot(n, L), 0.0) * 0.85 + 0.15) / (0.35 + ld * ld * 0.55);
    }
    oLit = vec4(litBy(p, n, glowPos(false)), litBy(p, n, glowPos(true)), lamp, 0.0);
    oGeo = vec4(n, t);
    oMat = vec4(r.y, ao, 0.0, groove);
}
