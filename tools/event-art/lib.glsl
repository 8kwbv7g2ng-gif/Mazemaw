#version 300 es
// イベントの背景の1枚目の工程：立体を光線で調べて、向き・奥行き・材質・光を書き出す（色と線は paint.glsl）。
// この部品集のうしろに、scenes/<イベントのid>.glsl（その場面の形）と、main.glsl をつなげて使う。
// 座標：x=右、y=上、z=奥。床は y=0。単位はだいたい1メートル。主役は x=0 に置く（画面では左寄りに出る。右は文章と選択肢が入る）。
// 材質：1=床 2=壁 3=石の物 4=石像 5=土 5.5=根 6=骨 7=肉 7.5=肉の筋 8=血管 10=火 11=鉄 12=木 13=ほこりの無い木 14=真ちゅう 15=白目 16=ひとみ 17=まぶた
precision highp float;
uniform vec2 uRes;
uniform vec4 uCam;       // 目の高さ・拡大・地平線の高さ（px）・主役の横の位置（px）
uniform vec3 uKey;       // 主な光の場所
uniform float uKeyDrop;  // 主な光の弱まり方
uniform vec4 uLamps[3];  // 灯りの場所と、強さ（0なら無し）
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き
layout(location = 1) out vec4 oMat;    // 材質、陰、（あき）、溝や筋の強さ
layout(location = 2) out vec4 oLit;    // x=主な光、z=灯り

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
float ball(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.0) / max(length(p / (r * r)), 1e-4); }      // ゆがんだ球
float disc(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }      // 寝かせた円ばん
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec2 opU(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

float gGroove;     // いま調べている所の、目地や筋の強さ（色づけに使う）

/** 石積み：段ごとに半分ずらした石。目地はへこみ、石ごとに出っぱりが違う */
float blocks(vec2 uv, vec2 size, float seed)
{
    float row = floor(uv.y / size.y), jit = h1(row + seed) * 0.7;
    vec2 c = vec2(uv.x / size.x + mod(row, 2.0) * 0.5 + jit, uv.y / size.y), id = floor(c), f = (fract(c) - 0.5) * size, e = size * 0.5 - abs(f);
    float g = smin(e.x, e.y, 0.12);
    gGroove = max(gGroove, 1.0 - smoothstep(0.02, 0.07, g));
    return 0.10 * smoothstep(0.0, 0.11, g) + 0.09 * h2(id + seed) - 0.05;
}

/** なめらかに曲がる管（血管・根） */
float tube(vec3 p, vec3 a, vec3 b, vec3 c, float ra, float rb)
{
    float d = 1e5; vec3 o = a;
    for (int i = 1; i <= 6; i++) { float t = float(i) / 6.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t); d = min(d, capsule(p, o, n, mix(ra, rb, t - 0.17), mix(ra, rb, t))); o = n; }
    return d;
}

/** 灯火隊のランタン：鉄の枠と、中の火。s は大きさ */
vec2 lantern(vec3 p, vec3 c, float s)
{
    vec3 q = (p - c) / s; float an = atan(q.z, q.x), r = length(q.xz);
    float bars = length(vec2(r - 0.095, mod(an + 0.3, 1.0472) * 0.095 - 0.05)) - 0.010, cage = max(bars, abs(q.y) - 0.13);
    float caps = min(box(vec3(r, abs(q.y) - 0.14, 0.0), vec3(0.11, 0.014, 0.02)) - 0.006, capsule(q, vec3(0, 0.15, 0), vec3(0, 0.23, 0), 0.055, 0.018));
    float ring = length(vec2(length(q.xy - vec2(0.0, 0.29)) - 0.05, q.z)) - 0.009;
    vec2 res = vec2(min(min(cage, caps), ring) * s, 11.0);
    return opU(res, vec2((length(q * vec3(1.25, 0.85, 1.25)) - 0.062) * s, 10.0));
}
