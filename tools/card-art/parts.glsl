#version 300 es
// カードの絵の1枚目の工程：道具の立体を光線で調べて、向き・奥行き・材質・陰を書き出す。色と線と演出は paint.glsl。
// 部品（刀・盾・どくろなど）はここに置き、カードごとの組み合わせは、tools/make-card-art.mjs が cards-*.mjs から作って差し込む。
// 座標：x=右、y=上、z=奥。絵は 98×84（カードの内側の幅×絵の高さ）。1 = 24.5目盛り。見えるのは、だいたい x が±2、y が −1.0〜+1.1。
precision highp float;
uniform vec2 uRes;
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（何も無い所は 99）
layout(location = 1) out vec4 oMat;    // 材質、陰、左上からの光、模様（材質ごとに意味が違う）
// 材質：1=鋼 1.2=刀の刃（模様＝刃文までの高さ） 2=真ちゅう 3=青い塗り 4=赤い革・ひも 5=石 7=火 8=象牙・骨 8.2=巻物の紙 9=穴 10=光る星 11=血 12=花びら 13=黒いうるし 14=さびた鉄 15=木 16=赤いうるし・肉 17=焼けた鉄
const float FOC = 171.5, CAM = 7.0;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float box2(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float cyl(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float cylX(vec3 p, float r, float h) { return cyl(p.yxz, r, h); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xy) - R, p.z)) - r; }
float cap(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float ell(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.0) / max(length(p / (r * r)), 1e-4); }
vec3 U(vec3 a, vec3 b) { return a.x < b.x ? a : b; }

// ---- 刃物。にぎりが左（−x）、刃先が右（+x）。原点はつばの近く ----
vec3 swordGrip(vec3 r, vec3 q, float w)
{
    r = U(r, vec3(box(q - vec3(0.46, 0.0, 0.0), vec3(0.07, 0.14, 0.06)) - 0.01, 2.0, 0.0));
    vec3 g = (q - vec3(0.35, 0.0, 0.0)).yxz;
    r = U(r, vec3(cyl(g * vec3(0.92, 1.0, 1.0), 0.27, 0.035) - 0.012, 2.0, 0.0));
    vec3 h = q - vec3(-0.12, 0.0, 0.0); float s = h.z < 0.0 ? 1.0 : -1.0;
    float wrap = abs(fract(h.x * 5.0 + s * h.y * 2.4) - 0.5) + abs(fract(h.x * 5.0 - s * h.y * 2.4) - 0.5);
    r = U(r, vec3(max(length(h.yz * vec2(1.0, 1.35)) - 0.135 + 0.028 * smoothstep(0.55, 0.25, abs(wrap - 0.5)), abs(h.x) - 0.42) * 0.7, 4.0, 0.0));
    return U(r, vec3(box(q - vec3(-0.56, 0.0, 0.0), vec3(0.05, 0.13, 0.10)) - 0.03, 2.0, 0.0));
}
/** 刀の刃だけ。m＝材質 */
vec3 bladeOnly(vec3 q, float m)
{
    float hw = 0.125, th = mix(0.004, 0.045, smoothstep(-hw, hw * 0.55, q.y));
    float d = max(max(abs(q.y) - hw, abs(q.z) - th), 0.42 - q.x);
    d = max(d, dot(q.xy - vec2(2.60, hw), normalize(vec2(0.62, -0.78))));
    return vec3(max(d, q.x - 2.62) * 0.7, m, q.y + 0.012 * sin(q.x * 21.0) + 0.008 * sin(q.x * 47.0));
}
vec3 katana(vec3 p) { vec3 q = p; q.y -= 0.045 * (p.x - 0.4) * (p.x - 0.4); return swordGrip(bladeOnly(q, 1.2), q, 1.0); }
/** 刃が血でぬれた刀。模様が＋の所が血 */
vec3 katanaBlood(vec3 p) { vec3 q = p; q.y -= 0.045 * (p.x - 0.4) * (p.x - 0.4); vec3 r = bladeOnly(q, 1.2); if (q.x > 1.0 + 0.5 * n3(q * vec3(3.0, 9.0, 1.0)) + 1.4 * q.y) r.y = 11.0; return swordGrip(r, q, 1.0); }
/** さびて曇った刀 */
vec3 katanaRust(vec3 p) { vec3 q = p; q.y -= 0.045 * (p.x - 0.4) * (p.x - 0.4); vec3 r = bladeOnly(q, 14.0); r.x += 0.02 * step(0.72, n3(q * vec3(6.0, 14.0, 2.0))); return swordGrip(r, q, 1.0); }
/** さやに納まった刀（t＝どれだけ抜いたか） */
vec3 sheathed(vec3 p, float t)
{
    vec3 q = p; q.y -= 0.045 * (p.x - 0.4) * (p.x - 0.4);
    vec3 s = p; s.x -= t; s.y -= 0.045 * (s.x - 0.4) * (s.x - 0.4);
    vec3 r = katana(p);
    float d = max(length(max(abs(s.yz) - vec2(0.11, 0.05), 0.0)) - 0.06, max(0.50 - s.x, s.x - 2.75));
    r = U(r, vec3(d, 13.0, 0.0));
    r = U(r, vec3(max(length(max(abs(s.yz) - vec2(0.12, 0.06), 0.0)) - 0.075, max(0.48 - s.x, s.x - 0.62)), 2.0, 0.0));
    r = U(r, vec3(max(length(max(abs(s.yz) - vec2(0.12, 0.06), 0.0)) - 0.075, max(1.10 - s.x, s.x - 1.18)), 4.0, 0.0));
    return U(r, vec3(max(length(max(abs(s.yz) - vec2(0.12, 0.06), 0.0)) - 0.075, max(2.60 - s.x, s.x - 2.80)), 2.0, 0.0));
}
/** 小刀（くない）。長さ約2 */
vec3 kunai(vec3 q)
{
    float w = q.x < 0.32 ? mix(0.05, 0.21, clamp(q.x / 0.32, 0.0, 1.0)) : mix(0.21, 0.0, clamp((q.x - 0.32) / 0.95, 0.0, 1.0));
    float d = max((abs(q.y) + abs(q.z) * 2.6 - w) * 0.36, max(-q.x, q.x - 1.27));
    vec3 r = vec3(d, 1.0, 0.0);
    float wr = 0.012 * smoothstep(0.2, 0.5, abs(fract(q.x * 9.0 + q.y * 2.0) - 0.5));
    r = U(r, vec3(cylX(q - vec3(-0.25, 0.0, 0.0), 0.068 + wr, 0.28), 4.0, 0.0));
    return U(r, vec3(torus(q - vec3(-0.65, 0.0, 0.0), 0.12, 0.035), 14.0, 0.0));
}
/** 大剣。両刃で、まん中に溝 */
vec3 greatsword(vec3 q)
{
    float w = 0.21 * smoothstep(2.75, 2.30, q.x) + 0.02 * step(q.x, 2.75), e = abs(q.y);
    float th = 0.055 * clamp(1.0 - e / 0.24, 0.0, 1.0) + 0.004 - 0.022 * smoothstep(0.05, 0.03, e) * step(q.x, 2.0);
    vec3 r = vec3(max(max(e - w, abs(q.z) - th) * 0.6, max(0.30 - q.x, q.x - 2.72)), 1.0, 0.0);
    r = U(r, vec3(box(q - vec3(0.28, 0.0, 0.0), vec3(0.06, 0.50 - 0.0, 0.07)) - 0.02, 2.0, 0.0));
    r = U(r, vec3(length(vec3(q.x - 0.28, abs(q.y) - 0.54, q.z)) - 0.10, 2.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(-0.10, 0.0, 0.0), 0.075 + 0.012 * sin(q.x * 50.0 + q.y * 9.0), 0.33) * 0.8, 4.0, 0.0));
    return U(r, vec3(length(q - vec3(-0.52, 0.0, 0.0)) - 0.14, 2.0, 0.0));
}

// ---- 血・心臓・どくろ・口・面 ----
/** しずく。上がとがる。高さ約1 */
vec3 drop(vec3 q) { float h = clamp(q.y / 0.72, 0.0, 1.0); return vec3((length(vec3(q.x, q.y - 0.72 * h, q.z)) - 0.30 * pow(1.0 - h, 0.85) - 0.012) * 0.7, 11.0, 0.0); }
/** 血だまり。y=0 の丸い水面 */
vec3 pool(vec3 q) { float r = length(q.xz * vec2(1.0, 1.0)), e = 1.15 + 0.16 * sin(atan(q.x, q.z) * 5.0) + 0.10 * sin(atan(q.x, q.z) * 9.0 + 1.0); return vec3(max(abs(q.y - 0.016 * sin(r * 24.0) * exp(-r * 1.6)) - 0.03, r - e) * 0.6, 11.0, 0.0); }
vec3 heart(vec3 q)
{
    vec3 p = q; p.x = abs(p.x);
    float d = smin(length(p - vec3(0.24, 0.20, 0.0)) - 0.31, cap(p, vec3(0.10, 0.12, 0.0), vec3(0.0, -0.52, 0.0), 0.32, 0.05), 0.12);
    d += 0.012 * sin(q.x * 17.0 + q.y * 11.0) * sin(q.y * 15.0 - q.x * 6.0);
    vec3 r = vec3(d * 0.8, 11.0, 0.0);
    r = U(r, vec3(cap(q, vec3(-0.06, 0.32, 0.02), vec3(-0.14, 0.66, 0.02), 0.10, 0.085), 16.0, 0.0));
    return U(r, vec3(cap(q, vec3(0.14, 0.36, 0.05), vec3(0.24, 0.60, 0.05), 0.075, 0.06), 16.0, 0.0));
}
vec3 skull(vec3 q)
{
    float d = smin(ell(q - vec3(0.0, 0.14, 0.05), vec3(0.50, 0.47, 0.52)), box(q - vec3(0.0, -0.32, -0.16), vec3(0.20, 0.13, 0.18)) - 0.08, 0.16);
    d = smin(d, cap(vec3(abs(q.x), q.yz), vec3(0.34, -0.08, -0.26), vec3(0.18, -0.16, -0.40), 0.07, 0.06), 0.08);
    vec3 a = vec3(abs(q.x), q.yz); float eye = ell(a - vec3(0.195, 0.02, -0.46), vec3(0.135, 0.125, 0.20)), nose = ell(q - vec3(0.0, -0.16, -0.50), vec3(0.055, 0.085, 0.14));
    float pit = min(eye, nose), teeth = max(abs(fract(q.x * 9.0) - 0.5) - 0.07, max(abs(q.y + 0.38) - 0.11, q.z + 0.25)) * 0.10;
    pit = min(pit, max(max(abs(q.y + 0.375) - 0.012, abs(q.x) - 0.22), q.z + 0.2));
    pit = min(pit, max(abs(fract(q.x * 8.0) - 0.5) / 8.0 - 0.010, max(abs(q.y + 0.38) - 0.10, max(q.z + 0.25, abs(q.x) - 0.24))));
    return vec3(max(d, -pit) * 0.8, -pit > d - 0.01 ? 9.0 : 8.0, 0.0);
}
/** 開いた口（迷宮の口）。輪の内側に歯が並ぶ */
vec3 maw(vec3 q)
{
    vec3 p = q; p.y *= 1.22; float a = atan(p.y, p.x), R = length(p.xy);
    vec3 r = vec3((length(vec2(R - 1.02, p.z)) - 0.20 - 0.035 * sin(a * 9.0) - 0.02 * sin(a * 23.0)) * 0.7, 16.0, 0.0);
    float N = 15.0, k = floor(a / 6.28318 * N + 0.5), b = k * 6.28318 / N, L = 0.40 + 0.22 * h1(k + 3.0); vec2 u = rot(b) * p.xy;
    r = U(r, vec3(cap(vec3(u, p.z), vec3(0.98, 0.0, -0.02), vec3(0.98 - L, 0.0, -0.20), 0.115, 0.008) * 0.8, 8.0, 0.0));
    return U(r, vec3(max(R - 1.0, abs(p.z - 0.42) - 0.05), 9.0, 0.0));
}
/** 牙2本 */
vec3 fangs(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); vec3 r = vec3(99.0, 0.0, 0.0); vec3 a = vec3(0.40, 0.42, 0.0); float rr = 0.17;
    for (int i = 0; i < 5; i++) { float t = float(i + 1) / 5.0; vec3 b = vec3(0.40 + 0.06 * sin(t * 3.0) - 0.05 * t, 0.42 - 1.18 * t, 0.16 * t * t - 0.10 * sin(t * 3.1)); float rb = 0.17 * (1.0 - t * t * 0.97); r.x = min(r.x, cap(p, a, b, rr, rb)); a = b; rr = rb; }
    r = vec3(r.x * 0.8, q.y < -0.36 - 0.10 * n3(q * 9.0) ? 11.0 : 8.0, 0.0);
    float gum = ell(q - vec3(0.0, 0.56, 0.04), vec3(0.88, 0.24, 0.26)) + 0.02 * sin(q.x * 14.0);
    r = U(r, vec3(gum * 0.7, 16.0, 0.0));
    for (int i = 0; i < 2; i++) r = U(r, vec3(cap(p, vec3(0.08 + 0.16 * float(i) * 0.0, 0.42, -0.06), vec3(0.09, 0.14, -0.07), 0.085, 0.045), 8.0, 0.0));
    return U(r, vec3(cap(p, vec3(0.68, 0.46, 0.04), vec3(0.66, 0.16, 0.05), 0.095, 0.03), 8.0, 0.0));
}
/** 角のある鬼の面 */
vec3 mask(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz);
    float f = max(ell(q, vec3(0.56, 0.70, 0.42)), q.z - 0.05);
    f = smin(f, cap(p, vec3(0.06, 0.13, -0.40), vec3(0.44, 0.34, -0.24), 0.075, 0.06), 0.06);
    f = smin(f, cap(p, vec3(0.0, 0.10, -0.42), vec3(0.0, -0.10, -0.52), 0.06, 0.095), 0.07);
    f = smin(f, ell(p - vec3(0.30, -0.14, -0.30), vec3(0.15, 0.12, 0.13)), 0.08);
    float eye = ell(vec3(rot(-0.35) * (p.xy - vec2(0.235, 0.07)), p.z + 0.40), vec3(0.135, 0.055, 0.20)), mouth = ell(q - vec3(0.0, -0.37, -0.36), vec3(0.30, 0.115, 0.24)), pit = min(eye, mouth);
    vec3 r = vec3(max(f, -pit) * 0.75, -pit > f - 0.008 ? 9.0 : 16.0, 0.0);
    r = U(r, vec3(length(p - vec3(0.225, 0.065, -0.33)) - 0.048, 10.0, 0.0));
    r = U(r, vec3(cap(p, vec3(0.20, -0.44, -0.38), vec3(0.225, -0.20, -0.46), 0.052, 0.008), 8.0, 0.0));
    r = U(r, vec3(cap(p, vec3(0.085, -0.29, -0.40), vec3(0.09, -0.40, -0.43), 0.040, 0.010), 8.0, 0.0));
    vec3 a = vec3(0.27, 0.50, -0.14); float ra = 0.115;
    for (int i = 0; i < 5; i++) { float t = float(i + 1) / 5.0; vec3 b = vec3(0.27 + 0.30 * sin(t * 2.3), 0.50 + 0.62 * t, -0.14 - 0.16 * t); float rb = 0.115 * (1.0 - t * 0.95); r = U(r, vec3(cap(p, a, b, ra, rb) * 0.9, 8.0, 0.0)); a = b; ra = rb; }
    return r;
}
/** 角つきのかぶと（狂戦士） */
vec3 helm(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float d = max(ell(q, vec3(0.50, 0.58, 0.54)), -0.50 - q.y);
    float slit = min(box(p - vec3(0.20, -0.02, -0.45), vec3(0.15, 0.045, 0.30)), box(q - vec3(0.0, -0.30, -0.45), vec3(0.035, 0.26, 0.30)));
    vec3 r = vec3(max(d, -slit) * 0.8, -slit > d - 0.01 ? 9.0 : 14.0, 0.0);
    r = U(r, vec3(max(abs(ell(q, vec3(0.53, 0.61, 0.57))) - 0.02, abs(q.y - 0.12) - 0.055) * 0.8, 2.0, 0.0));
    r = U(r, vec3(max(abs(ell(q, vec3(0.53, 0.61, 0.57))) - 0.02, max(abs(q.x) - 0.055, 0.1 - q.y)) * 0.8, 2.0, 0.0));
    r = U(r, vec3(length(p - vec3(0.19, -0.02, -0.40)) - 0.045, 10.0, 0.0));
    vec3 a = vec3(0.42, 0.20, 0.0); float ra = 0.145;
    for (int i = 0; i < 6; i++) { float t = float(i + 1) / 6.0; vec3 b = vec3(0.42 + 0.62 * sin(t * 1.75), 0.20 + 0.95 * t * t - 0.10 * sin(t * 3.1), -0.10 * t); float rb = 0.145 * (1.0 - t * 0.95); r = U(r, vec3(cap(p, a, b, ra, rb) * 0.9, 8.0, 0.0)); a = b; ra = rb; }
    return r;
}

// ---- こぶし・杯・くさり・金床・槌・巻物・花・つばめ ----
/** にぎりこぶし。右（+x）へ突く */
vec3 fist(vec3 q)
{
    float d = box(q, vec3(0.20, 0.23, 0.17)) - 0.08;
    for (int i = 0; i < 4; i++) { float y = 0.235 - 0.155 * float(i), o = i == 0 || i == 3 ? 0.03 : 0.0; d = smin(d, box(q - vec3(0.33 - o, y, -0.02), vec3(0.085, 0.028, 0.17)) - 0.052, 0.025); }
    d = smin(d, cap(q, vec3(-0.04, -0.10, -0.27), vec3(0.24, 0.03, -0.31), 0.085, 0.072), 0.03);
    vec3 r = vec3(d * 0.85, 4.0, 0.0);
    for (int i = 0; i < 4; i++) r = U(r, vec3(length(q - vec3(0.45 - (i == 0 || i == 3 ? 0.03 : 0.0), 0.235 - 0.155 * float(i), -0.10)) - 0.052, 1.0, 0.0));
    r = U(r, vec3(cap(q, vec3(-0.30, 0.0, 0.0), vec3(-1.15, 0.0, 0.05), 0.19, 0.23) - 0.006 * sin(q.x * 16.0 + q.y * 9.0), 13.0, 0.0));
    r = U(r, vec3(max(abs(length(q.yz) - 0.26) - 0.03, abs(q.x + 0.40) - 0.06), 2.0, 0.0));
    return U(r, vec3(max(abs(length(q.yz) - 0.29) - 0.03, abs(q.x + 0.78) - 0.045), 2.0, 0.0));
}
vec3 goblet(vec3 q)
{
    float a = atan(q.x, q.z), R = length(q.xz);
    float bowl = max(abs(length(vec2(R, (q.y - 0.42) * 0.86)) - 0.50) - 0.03, q.y - 0.62);
    vec3 r = vec3(bowl * 0.8, 2.0, 0.0);
    r = U(r, vec3(max(R - 0.46, abs(q.y - 0.47) - 0.02), 11.0, 0.0));
    r = U(r, vec3(cyl(q - vec3(0.0, -0.32, 0.0), 0.065 + 0.05 * exp(-pow((q.y + 0.30) * 9.0, 2.0)), 0.30) * 0.8, 2.0, 0.0));
    r = U(r, vec3(cyl(q - vec3(0.0, -0.66, 0.0), 0.36 - 0.25 * smoothstep(-0.68, -0.52, q.y), 0.07) * 0.7 - 0.012, 2.0, 0.0));
    float s = mod(a, 1.0472) - 0.5236; return U(r, vec3(length(vec3(R * sin(s), q.y - 0.40, R * cos(s) - 0.53)) - 0.06, 4.0, 0.0));
}
/** くさり。x の−L〜+L に輪をつなぐ */
vec3 chain(vec3 q, float L)
{
    vec3 r = vec3(99.0, 14.0, 0.0);
    for (int j = 0; j < 2; j++)
    {
        float k = clamp(floor((q.x - 0.30 * float(j)) / 0.60 + 0.5), -floor(L / 0.60), floor(L / 0.60)); vec3 p = q; p.x -= k * 0.60 + 0.30 * float(j);
        if (j == 1) p.yz = p.zy; p.x -= clamp(p.x, -0.12, 0.12);
        r.x = min(r.x, torus(p, 0.135, 0.052));
    }
    return r;
}
vec3 anvil(vec3 q)
{
    float d = box(q - vec3(-0.08, 0.30, 0.0), vec3(0.62, 0.13, 0.26)) - 0.02;
    d = smin(d, cap(q, vec3(0.50, 0.32, 0.0), vec3(1.12, 0.38, 0.0), 0.14, 0.03), 0.06);
    d = smin(d, box(q - vec3(0.0, -0.04, 0.0), vec3(0.27, 0.26, 0.19)) - 0.02, 0.14);
    d = smin(d, box(q - vec3(0.0, -0.40, 0.0), vec3(0.50, 0.10, 0.28)) - 0.02, 0.14);
    return vec3(d * 0.85, 14.0, 0.0);
}
/** 槌。頭が原点、柄が左下へ（−x） */
vec3 hammer(vec3 q)
{
    vec3 r = vec3(box(q, vec3(0.17, 0.34, 0.17)) - 0.03, 1.0, 0.0);
    r = U(r, vec3(box(vec3(q.x, abs(q.y) - 0.30, q.z), vec3(0.20, 0.05, 0.20)) - 0.02, 2.0, 0.0));
    return U(r, vec3(cylX(q - vec3(-0.85, 0.0, 0.0), 0.065, 0.95), 15.0, 0.0));
}
vec3 scroll(vec3 q)
{
    float w = 0.05 * sin(q.x * 3.4 + 0.5);
    vec3 r = vec3(max(box(q - vec3(0.0, 0.0, w), vec3(0.86, 0.48, 0.012)), 0.0) * 0.7, 8.2, 0.0); r.x = box(q - vec3(0.0, 0.0, w), vec3(0.86, 0.48, 0.012)) * 0.7;
    r.z = q.x * 10.0; if (abs(q.y) > 0.40) r.z = 99.0;
    vec3 p = vec3(abs(q.x) - 0.92, q.y, q.z - 0.02);
    r = U(r, vec3(cyl(p, 0.135 + 0.012 * sin(atan(p.x, p.z) * 3.0), 0.48), 8.2, 99.0));
    r = U(r, vec3(cyl(p, 0.055, 0.66), 13.0, 0.0));
    return U(r, vec3(length(vec3(p.x, abs(p.y) - 0.66, p.z)) - 0.085, 2.0, 0.0));
}
/** 花。5枚の花びら */
vec3 blossom(vec3 q)
{
    float a = atan(q.y, q.x), k = floor(a / 1.25664 + 0.5) * 1.25664; vec3 p = vec3(rot(k) * q.xy, q.z);
    p.z += 0.22 * p.x; vec3 e = p - vec3(0.46, 0.0, 0.0);
    float d = ell(e, vec3(0.40, 0.31, 0.055)); d = max(d, 0.10 - length(p.xy - vec2(0.92, 0.0)));
    vec3 r = vec3(d * 0.65, 12.0, p.x);
    r = U(r, vec3(length(q - vec3(0.0, 0.0, -0.05)) - 0.10, 2.0, 0.0));
    float b = atan(q.y, q.x) / 0.62832, kb = floor(b + 0.5) * 0.62832; vec2 u = rot(kb) * q.xy;
    r = U(r, vec3(cap(vec3(u, q.z), vec3(0.08, 0.0, -0.08), vec3(0.27, 0.0, -0.16), 0.010, 0.010), 2.0, 0.0));
    return U(r, vec3(length(vec3(u, q.z) - vec3(0.28, 0.0, -0.165)) - 0.028, 2.0, 0.0));
}
/** つばめ。上（+y）へ飛ぶ */
vec3 bird(vec3 q)
{
    vec2 p = vec2(abs(q.x), q.y); float bend = 0.20 * p.x * p.x;
    float wing = max(max(length(p - vec2(0.42, -0.60)) - 1.00, 0.98 - length(p - vec2(0.74, -0.94))), -p.x);
    wing = max(wing, abs(q.z + bend) - 0.03);
    float tail = max(cap(vec3(p, q.z), vec3(0.03, -0.42, 0.0), vec3(0.26, -1.10, 0.0), 0.075, 0.012), abs(q.z) - 0.03);
    float body = ell(q - vec3(0.0, -0.02, 0.0), vec3(0.15, 0.50, 0.14)), head = length(q - vec3(0.0, 0.46, -0.01)) - 0.125, beak = cap(q, vec3(0.0, 0.54, 0.0), vec3(0.0, 0.70, 0.0), 0.05, 0.008);
    vec3 r = vec3(min(wing, tail) * 0.7, 13.0, 0.0); float bd = smin(body, head, 0.10);
    r = U(r, vec3(bd * 0.85, q.y > 0.36 && q.y < 0.50 && abs(q.x) < 0.10 ? 4.0 : q.y < 0.30 && abs(q.x) < 0.09 ? 8.0 : 13.0, 0.0));
    return U(r, vec3(beak, 2.0, 0.0));
}

// ---- 盾（ノアの盾と同じ形）。cut＝0 で1枚、−1 で割れた左、＋1 で割れた右 ----
vec3 shield(vec3 p, float seed, float cut)
{
    vec3 o = p; p.z += 0.30 * p.x * p.x;
    float top = 1.02 + 0.10 * cos(p.x * 2.1), bot = -1.12 + 0.34 * p.x * p.x;
    float s2 = max(max(abs(p.x) - 0.70, p.y - top), bot - p.y); s2 = max(s2, 0.10 - length(p.xy - vec2(0.42, 1.12 + seed * 0.1)));
    if (cut != 0.0) { float zig = 0.13 * (abs(fract(p.y * 1.7 + 0.2) - 0.5) * 4.0 - 1.0) + 0.05 * sin(p.y * 13.0); s2 = max(s2, cut * (zig - p.x) * 0.75); }
    vec3 r = vec3(max(s2, abs(p.z) - 0.05) * 0.8, 3.0, 0.0);
    r = U(r, vec3(max(max(s2, -s2 - 0.085), abs(p.z + 0.03) - 0.075) * 0.8, 1.0, 0.0));
    float t = p.y - p.x * 0.30, b = min(abs(t - 0.44), abs(t + 0.50)) - 0.115;
    r = U(r, vec3(max(max(b, s2 + 0.02), abs(p.z + 0.04) - 0.055) * 0.8, 2.0, 0.0));
    float bs = 99.0; for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++) { float x = (float(i) - 1.5) * 0.36, y = (j == 0 ? 0.44 : -0.50) + x * 0.30; bs = min(bs, length(p - vec3(x, y, -0.095)) - 0.042); }
    r = U(r, vec3(max(bs, s2), 1.0, 0.0));
    r = U(r, vec3(max(length(p - vec3(0.0, -0.02, 0.10)) - 0.29, s2), 2.0, 0.0));
    return U(r, vec3(max(length(p - vec3(0.0, -0.02, -0.17)) - 0.085, s2), 1.0, 0.0));
}

// ---- 火・床・岩（大きな炎は、paint.glsl の blaze） ----
/** 小さな炎。高さ約1 */
vec3 flame(vec3 q) { vec3 f = q; f.x += 0.07 * sin(f.y * 6.0 + 0.6); float h = clamp(f.y / 0.80, 0.0, 1.0); return vec3((length(vec3(f.x, f.y - 0.80 * h, f.z)) - 0.27 * pow(1.0 - h, 0.9) - 0.008) * 0.6, 7.0, clamp((q.y + 0.2) / 1.0, 0.0, 1.0)); }
/** 石の床。y=0 */
vec3 ground(vec3 q) { vec2 c = q.xz * vec2(0.62, 0.75); c.x += 0.5 * mod(floor(c.y), 2.0) + 0.2; vec2 f = abs(fract(c) - 0.5); float g = smoothstep(0.42, 0.485, max(f.x, f.y)); return vec3((q.y - 0.05 * n3(q * 2.4) + 0.05 * g) * 0.8, 5.0, g); }
/** 石のかたまり。cut＝0 で1つ、−1 で割れた左、＋1 で割れた右 */
vec3 rock(vec3 q, float cut)
{
    float d = box(q, vec3(0.62, 0.52, 0.42)) - 0.08 + 0.14 * (n3(q * 2.3 + 4.0) - 0.5) + 0.05 * (n3(q * 6.0) - 0.5);
    if (cut != 0.0) d = max(d, cut * (0.09 * sin(q.y * 9.0) + 0.05 * sin(q.y * 23.0) - q.x) * 0.8);
    return vec3(d * 0.7, 5.0, 0.0);
}
/** 石の墓標・台（未使用の役割でも使う） */
vec3 stone(vec3 q) { return vec3(max(box(q, vec3(0.42, 0.62, 0.12)) - 0.04, length(q.xy - vec2(0.0, 0.10)) - 0.66) + 0.02 * n3(q * 7.0), 5.0, 0.0); }

vec3 map(vec3 p)
{
    vec3 r = vec3(99.0, 0.0, 0.0), h; vec3 q;
/*MAP*/
    return r;
}
vec3 nrm(vec3 p) { vec2 e = vec2(0.0014, -0.0014); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x);
    vec3 ro = vec3(0.0, 0.0, -CAM), rd = normalize(vec3((px.x - 49.0) / FOC, (43.0 - px.y) / FOC, 1.0));
    float t = 4.2; vec3 h = vec3(0.0); bool hit = false;
    for (int i = 0; i < 180; i++) { h = map(ro + rd * t); if (h.x < 0.0012) { hit = true; break; } t += h.x * 0.9; if (t > 13.0) break; }
    if (!hit) { oGeo = vec4(0.0, 0.0, -1.0, 99.0); oMat = vec4(0.0); return; }
    vec3 p = ro + rd * t, n = nrm(p);
    float ao = 0.0, w = 1.0; for (int i = 1; i <= 4; i++) { float s = 0.04 * float(i) * float(i); ao += (s - map(p + n * s).x) * w; w *= 0.6; }
    vec3 L = normalize(vec3(-0.55, 0.75, -0.62)); float sh = 1.0, tt = 0.03;
    for (int i = 0; i < 36; i++) { vec3 q = map(p + n * 0.012 + L * tt); if (q.y != 7.0 && q.y != 10.0) sh = min(sh, 9.0 * q.x / tt); tt += clamp(q.x, 0.02, 0.25); if (sh < 0.01 || tt > 3.5) break; }
    oGeo = vec4(n, t); oMat = vec4(h.y, clamp(1.0 - ao * 1.6, 0.0, 1.0), clamp(sh, 0.0, 1.0), h.z);
}
