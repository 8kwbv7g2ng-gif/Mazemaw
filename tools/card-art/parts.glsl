#version 300 es
// カードの絵の1枚目の工程：道具の立体を光線で調べて、向き・奥行き・材質・陰を書き出す。色と線と演出は paint.glsl。
// 部品（刀・盾・どくろなど）はここに置き、カードごとの組み合わせは、tools/make-card-art.mjs が cards-*.mjs から作って差し込む。
// 座標：x=右、y=上、z=奥。絵は 98×84（カードの内側の幅×絵の高さ）。1 = 24.5目盛り。見えるのは、だいたい x が±2、y が −1.0〜+1.1。
precision highp float;
uniform vec2 uRes;
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（何も無い所は 99）
layout(location = 1) out vec4 oMat;    // 材質、陰、左上からの光、模様（材質ごとに意味が違う）
// 材質：1=鋼 1.2=刀の刃（模様＝刃文までの高さ） 2=真ちゅう 3=青い塗り 4=赤い革・ひも 5=石 5.2=城の石（少し明るい） 7=火 8=象牙・骨 8.2=巻物の紙 9=穴 10=光る星 11=血 12=花びら 13=黒いうるし 14=さびた鉄 15=木 16=赤いうるし・肉 17=焼けた鉄 18=羽織の布 19=鏡 8.3=地図の紙 18.2=白い羽織の布 18.5=おうぎの紙 20=ガラス 21=緑の毒 22=紫の塗り・布 23=力の結晶 24=星・砂 25=紫の薬 26=手 27=命の水 28=青緑の塗り・布 29=白い布・羽 30=呪いの黒い水 31=葉 32=灰色の毛 33=茶色の毛・羽 34=緑の塗り・布 35=桃色の焼き物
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
float band(vec3 p, float R, float w, float t) { return box2(vec2(length(p.xz) - R, p.y), vec2(t, w)) - 0.006; }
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

/** 両刃の戦斧。柄が左（−x）、頭が右（x=1.55 のまわり）。刃先が血でぬれている */
vec3 axe(vec3 q)
{
    vec3 h = q - vec3(1.55, 0.0, 0.0); float y = abs(h.y), t = clamp((y - 0.10) / 0.78, 0.0, 1.0);
    float w = 0.15 + 0.56 * t * t, edge = length(vec2(h.x * 0.62, y)) - 0.88, th = mix(0.085, 0.006, smoothstep(0.35, 1.0, t + 0.18 * h.x * h.x));
    vec3 r = vec3(max(max(abs(h.x) - w, edge) * 0.75, abs(h.z) - th) * 0.75, 1.0, 0.0);
    if (y > 0.60 + 0.30 * n3(q * vec3(5.0, 3.0, 1.0)) - 0.10 * h.x) r.y = 11.0;
    r = U(r, vec3(max(box(h, vec3(0.13, 0.20, 0.13)) - 0.04, -1.0), 2.0, 0.0));
    r = U(r, vec3(cap(h, vec3(0.15, 0.0, 0.0), vec3(0.42, 0.0, 0.0), 0.10, 0.01), 1.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(0.42, 0.0, 0.0), 0.075 + 0.008 * n3(q * vec3(2.0, 20.0, 20.0)), 1.05), 15.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(-0.22, 0.0, 0.0), 0.095 + 0.012 * sin(q.x * 44.0 + q.y * 9.0), 0.34) * 0.8, 4.0, 0.0));
    return U(r, vec3(length(q - vec3(-0.66, 0.0, 0.0)) - 0.13, 2.0, 0.0));
}
/** 折れた大剣。side＝−1 で手もと側、＋1 で折れて飛んだ先 */
vec3 snapped(vec3 q, float side) { vec3 r = greatsword(q); float j = 1.42 + 0.16 * abs(fract(q.y * 4.2 + 0.3) - 0.5) * 4.0 - 0.45 * q.y; r.x = max(r.x, side * (j - q.x) * 0.55); return r; }
/** 飛びちる刃のかけら */
vec3 shard(vec3 q) { vec2 p = abs(q.xy); return vec3(max(max(dot(q.xy, vec2(0.80, 0.60)), max(dot(q.xy, vec2(-0.95, 0.31)), dot(q.xy, vec2(0.25, -0.97)))) - 0.16, abs(q.z) - 0.03) * 0.8, 1.0, 0.0); }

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
/** 包帯を巻いたこぶし。指だけ素手で、手の甲と腕は、少しずつ重ねて巻いた布 */
vec3 wrapfist(vec3 q)
{
    vec3 r = fist(q); if (r.y == 1.0) r = vec3(r.x + 0.06, 26.0, 0.0);
    if (q.x < 0.20) r = vec3(min(r.x, max(max(length(q.yz) - 0.255, abs(q.x + 0.72) - 0.42), -1.0) * 0.8) - 0.030 * fract(q.x * 4.4 + q.y * 1.1), 29.0, 0.0); else r.y = 26.0;
    return r;
}
/** 素手のこぶしと腕。形は fist と同じで、びょう・腕輪が無く、ひじの側だけそで（16） */
vec3 barefist(vec3 q)
{
    float d = box(q, vec3(0.20, 0.23, 0.17)) - 0.08;
    for (int i = 0; i < 4; i++) { float y = 0.235 - 0.155 * float(i), o = i == 0 || i == 3 ? 0.03 : 0.0; d = smin(d, box(q - vec3(0.33 - o, y, -0.02), vec3(0.085, 0.028, 0.17)) - 0.052, 0.025); }
    d = smin(d, cap(q, vec3(-0.04, -0.10, -0.27), vec3(0.24, 0.03, -0.31), 0.085, 0.072), 0.03); d = smin(d, cap(q, vec3(-0.30, 0.0, 0.0), vec3(-1.60, 0.0, 0.0), 0.165, 0.24), 0.12);
    return U(vec3(d * 0.85, 26.0, 0.0), vec3(max(length(q.yz) - 0.33 - 0.02 * sin(atan(q.y, q.z) * 7.0), max(q.x + 1.12, -2.2 - q.x)) * 0.8, 16.0, 0.0));
}
/** 布の結び目。輪が左右に1つずつ、はしが下へ2本 */
vec3 clothknot(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz), l = p - vec3(0.36, 0.13, 0.0), t = p - vec3(0.24, -0.38, 0.02); l.xy = rot(0.38) * l.xy; t.xy = rot(0.48) * t.xy; t.z += 0.05 * sin(t.y * 7.0);
    float d = max(ell(l, vec3(0.32, 0.18, 0.13)), -ell(l - vec3(0.06, 0.0, 0.0), vec3(0.17, 0.075, 0.40))); d = min(d, box(t, vec3(0.085, 0.36, 0.012)) - 0.012); return vec3(min(d, box(q, vec3(0.08, 0.09, 0.09)) - 0.05) * 0.7, 29.0, 0.0);
}
/** 鉄の爪を付けたこぶし。爪は +x へ3本 */
vec3 claws(vec3 q)
{
    vec3 r = fist(q);
    r = U(r, vec3(box(q - vec3(0.30, 0.0, -0.20), vec3(0.09, 0.34, 0.05)) - 0.03, 2.0, 0.0));
    for (int i = 0; i < 3; i++)
    {
        float k = float(i) - 1.0, u = clamp((q.x - 0.30) / 1.55, 0.0, 1.0); vec3 c = q - vec3(0.0, k * (0.26 + 0.10 * u) + 0.20 * u - 0.42 * u * u, -0.20);
        float hw = 0.105 * (1.0 - u * u) + 0.004, th = mix(0.006, 0.045, smoothstep(-hw, hw * 0.6, c.y));
        vec3 b = vec3(max(max(abs(c.y) - hw, abs(c.z) - th), max(0.30 - q.x, q.x - 1.85)) * 0.7, 1.0, 0.0); if (q.x > 1.15 + 0.5 * n3(q * vec3(4.0, 7.0, 1.0))) b.y = 11.0;
        r = U(r, b);
    }
    return r;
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

/** 材質の差しかえ：盾などの青い塗り（3）を、別の材質にする（16＝赤いうるし） */
vec3 dyed(vec3 r, float m) { if (r.y == 3.0) r.y = m; return r; }
/** 丸い小盾 */
vec3 buckler(vec3 q)
{
    float R = length(q.xy), a = atan(q.y, q.x) / 0.7854, k = (floor(a) + 0.5) * 0.7854; vec2 u = rot(k) * q.xy;
    vec3 r = vec3(max(R - 0.78, abs(q.z + 0.26 * (1.0 - R * R)) - 0.045) * 0.75, 3.0, 0.0);
    r = U(r, vec3(max(R - 0.77, max(min(abs(q.x), abs(q.y)) - 0.055, abs(q.z + 0.26 * (1.0 - R * R) + 0.03) - 0.05)) * 0.75, 2.0, 0.0));
    r = U(r, vec3(torus(q - vec3(0.0, 0.0, -0.03), 0.78, 0.065), 1.0, 0.0));
    r = U(r, vec3(length(vec3(u, q.z) - vec3(0.60, 0.0, -0.21)) - 0.045, 1.0, 0.0));
    r = U(r, vec3(length(q - vec3(0.0, 0.0, -0.20)) - 0.22, 2.0, 0.0));
    return U(r, vec3(length(q - vec3(0.0, 0.0, -0.40)) - 0.075, 1.0, 0.0));
}
/** とげの付いた丸盾 */
vec3 spiked(vec3 q)
{
    vec3 r = buckler(q); float a = atan(q.y, q.x) / 0.62832, k = floor(a + 0.5) * 0.62832; vec2 u = rot(k) * q.xy;
    r = U(r, vec3(cap(vec3(u, q.z), vec3(0.76, 0.0, -0.03), vec3(1.16, 0.0, -0.10), 0.095, 0.004) * 0.9, 1.0, 0.0));
    float b = atan(q.y, q.x) / 1.25664, l = (floor(b) + 0.5) * 1.25664; vec2 v = rot(l) * q.xy;
    return U(r, vec3(cap(vec3(v, q.z), vec3(0.42, 0.0, -0.20), vec3(0.56, 0.0, -0.62), 0.085, 0.004) * 0.9, 1.0, 0.0));
}
float brick(vec2 c) { c.x += 0.5 * mod(floor(c.y), 2.0); vec2 f = abs(fract(c) - 0.5); return smoothstep(0.40, 0.48, max(f.x, f.y * 0.93)); }
/** 石の壁。上に歯の形の出っぱり。w＝半分の幅。cut＝0 で1枚、±1 で割れた右・左 */
vec3 wall(vec3 q, float w, float cut)
{
    float g = brick(q.xy / vec2(0.46, 0.25)), m = abs(fract(q.x / 0.52 + 0.5) - 0.5) * 0.52 - 0.155, top = m < 0.0 ? 0.52 : 0.26;
    float d = max(max(abs(q.x) - w, abs(q.z) - 0.22), max(-1.4 - q.y, min(q.y - 0.26, max(q.y - 0.52, m)))) + 0.025 * g + 0.03 * (n3(q * 4.0) - 0.5);
    if (cut != 0.0) d = max(d, cut * (0.16 * sin(q.y * 6.0) + 0.07 * sin(q.y * 17.0) - q.x) * 0.7);
    return vec3(d * 0.6, 5.2, g);
}
/** 石の塔 */
vec3 tower(vec3 q)
{
    float R = length(q.xz), a = atan(q.x, q.z), g = brick(vec2(a * 2.2, q.y / 0.24)), fl = 0.42 + 0.13 * smoothstep(0.30, 0.46, q.y);
    float m = abs(fract(a / 6.28318 * 8.0 + 0.5) - 0.5) * 0.42 - 0.11, d = max(R - fl, max(-1.0 - q.y, min(q.y - 0.62, max(q.y - 0.84, max(m, 0.36 - R)))));
    vec3 r = vec3((d + 0.02 * g) * 0.6, 5.2, g);
    float win = box(q - vec3(0.0, 0.02, -0.42), vec3(0.055, 0.17, 0.2)); if (-win > r.x - 0.01) r.y = 9.0; r.x = max(r.x, -win); return r;
}
/** 大砲。筒が +x を向く */
vec3 cannon(vec3 q)
{
    float R = length(q.yz), t = clamp((q.x + 0.75) / 1.7, 0.0, 1.0), rr = mix(0.31, 0.21, t) + 0.05 * smoothstep(0.80, 0.88, q.x);
    float d = max(R - rr, max(-0.75 - q.x, q.x - 0.98)), h = max(R - 0.14, 0.55 - q.x);
    vec3 r = vec3(max(d, -h) * 0.8, -h > d - 0.01 ? 9.0 : 14.0, 0.0);
    r = U(r, vec3(length(q - vec3(-0.80, 0.0, 0.0)) - 0.24, 14.0, 0.0)); r = U(r, vec3(length(q - vec3(-1.08, 0.0, 0.0)) - 0.09, 2.0, 0.0));
    for (int i = 0; i < 3; i++) { float x = -0.62 + 0.55 * float(i); r = U(r, vec3(max(abs(R - mix(0.31, 0.21, (x + 0.75) / 1.7) - 0.02) - 0.03, abs(q.x - x) - 0.05), 2.0, 0.0)); }
    vec3 w = q - vec3(-0.22, -0.36, -0.34); float a = atan(w.y, w.x) / 0.7854, k = floor(a + 0.5) * 0.7854; vec2 u = rot(k) * w.xy;
    r = U(r, vec3(torus(w, 0.42, 0.062), 15.0, 0.0)); r = U(r, vec3(cap(vec3(u, w.z), vec3(0.0), vec3(0.42, 0.0, 0.0), 0.04, 0.035), 15.0, 0.0));
    return U(r, vec3(length(w) - 0.11, 2.0, 0.0));
}
/** 大きな戦槌。頭が原点、柄が −x へ */
vec3 maul(vec3 q)
{
    vec3 r = vec3(box(q, vec3(0.27, 0.52, 0.25)) - 0.04, 14.0, 0.0);
    r = U(r, vec3(box(vec3(q.x, abs(q.y) - 0.44, q.z), vec3(0.31, 0.055, 0.29)) - 0.03, 2.0, 0.0));
    r = U(r, vec3(box(vec3(q.x, abs(q.y) - 0.60, q.z), vec3(0.25, 0.06, 0.23)) - 0.04, 1.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(-1.15, 0.0, 0.0), 0.078, 1.05), 15.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(-1.75, 0.0, 0.0), 0.098 + 0.012 * sin(q.x * 44.0 + q.y * 9.0), 0.36) * 0.8, 4.0, 0.0));
    return U(r, vec3(length(q - vec3(-2.22, 0.0, 0.0)) - 0.13, 2.0, 0.0));
}
/** 柄だけ。+x の先が原点 */
vec3 haft(vec3 q) { vec3 r = vec3(cylX(q - vec3(-1.1, 0.0, 0.0), 0.095, 1.1), 15.0, 0.0); r = U(r, vec3(cylX(q - vec3(-1.75, 0.0, 0.0), 0.115 + 0.012 * sin(q.x * 44.0 + q.y * 9.0), 0.36) * 0.8, 4.0, 0.0)); return U(r, vec3(length(q - vec3(-2.22, 0.0, 0.0)) - 0.15, 2.0, 0.0)); }
/** 鉄のとげ1本。先が +x */
vec3 stake(vec3 q) { return vec3(max(cap(q, vec3(-1.0, 0.0, 0.0), vec3(1.0, 0.0, 0.0), 0.15, 0.004), -0.95 - q.x) * 0.9, 1.0, 0.0); }
/** 槍。穂先が +x（先が 1.65） */
vec3 spear(vec3 q)
{
    float u = clamp((q.x - 0.85) / 0.80, 0.0, 1.0), hw = 0.19 * min(u * 4.0, 1.0) * (1.0 - u) * 1.3 + 0.004, e = abs(q.y);
    vec3 r = vec3(max(max(e - hw, abs(q.z) - 0.05 * clamp(1.0 - e / 0.2, 0.05, 1.0)), max(0.85 - q.x, q.x - 1.65)) * 0.6, 1.0, 0.0);
    r = U(r, vec3(cylX(q - vec3(-0.65, 0.0, 0.0), 0.05, 1.50), 15.0, 0.0));
    r = U(r, vec3(cylX(q - vec3(0.80, 0.0, 0.0), 0.085, 0.09), 2.0, 0.0));
    return U(r, vec3(cap(q, vec3(0.68, 0.0, 0.0), vec3(0.46, -0.05, 0.0), 0.06, 0.12) - 0.02 * sin(q.y * 40.0), 4.0, 0.0));
}
/** 鉄のこぶし */
vec3 ironfist(vec3 q) { vec3 r = fist(q); if (r.y == 4.0) r.y = 1.0; else if (r.y == 13.0) r.y = 3.0; else if (r.y == 1.0) r.y = 2.0; return r; }
/** 羽織。そでを広げた形。上が橙、すそとそで口が白（模様＝白い所までの近さ） */
vec3 haori(vec3 q)
{
    float x = abs(q.x), wv = 0.09 * sin(q.x * 5.0 + q.y * 1.6 + 0.6) + 0.06 * sin(q.y * 5.0 - q.x * 2.0), z = q.z + wv + 0.16 * x * x, sh = 0.72 - 0.30 * x;
    float hem = -1.02 + 0.06 * sin(q.x * 6.0 + 1.0), body = max(x - (0.40 - 0.12 * q.y), max(q.y - sh, hem - q.y));
    float slv = max(max(x - 1.22 - 0.03 * sin(q.y * 9.0), 0.25 - x), max(q.y - sh, -0.22 - 0.14 * x + 0.04 * sin(x * 9.0 + q.x) - q.y)), open_ = max(0.115 * clamp((q.y + 0.15) / 0.85, 0.0, 1.0), 0.012);
    float s = max(min(body, slv), open_ - x), w = min(q.y - hem, x > 0.52 ? min(1.22 - x, q.y + 0.22 + 0.14 * x) : 9.0);
    vec3 r = vec3(max(s, abs(z) - 0.035) * 0.55, 18.0, w);
    r = U(r, vec3(max(max(abs(x - open_ - 0.05) - 0.05, max(q.y - sh - 0.03, hem - q.y)), abs(z + 0.03) - 0.045) * 0.55, 13.0, 0.0));
    vec3 k = vec3(x, q.y - 0.10, z + 0.10); r = U(r, vec3(cap(k, vec3(0.0), vec3(0.15, 0.04, 0.0), 0.035, 0.03) * 0.6, 8.0, 0.0)); r = U(r, vec3((length(k) - 0.065) * 0.6, 8.0, 0.0));
    return U(r, vec3(cap(k, vec3(0.0, -0.05, 0.0), vec3(0.07, -0.26, 0.0), 0.028, 0.045) * 0.6, 8.0, 0.0));
}
/** 丸い騎士のかぶと */
vec3 visor(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float d = max(ell(q, vec3(0.50, 0.60, 0.54)), -0.52 - q.y);
    float slit = box(p - vec3(0.21, 0.02, -0.45), vec3(0.16, 0.035, 0.30)); for (int i = 0; i < 3; i++) slit = min(slit, length(p.xy - vec2(0.09 + 0.10 * float(i), -0.20 - 0.03 * float(i))) - 0.026);
    vec3 r = vec3(max(d, -max(slit, q.z)) * 0.8, -max(slit, q.z) > d - 0.01 ? 9.0 : 1.0, 0.0);
    r = U(r, vec3(max(abs(ell(q, vec3(0.53, 0.63, 0.57))) - 0.02, max(abs(q.x) - 0.045, 0.10 - q.y)) * 0.8, 2.0, 0.0));
    r = U(r, vec3(max(abs(ell(q, vec3(0.53, 0.63, 0.57))) - 0.02, abs(q.y + 0.46) - 0.05) * 0.8, 2.0, 0.0));
    float c = length(vec2(length(q.yz - vec2(0.10, 0.05)) - 0.66, q.x)) - 0.085 - 0.02 * sin(atan(q.y, q.z) * 30.0); return U(r, vec3(max(c, 0.25 - q.y - 0.5 * q.z) * 0.7, 4.0, 0.0));
}
/** 針の玉 */
vec3 urchin(vec3 q)
{
    vec3 p = abs(q); if (p.y > p.x) p.xy = p.yx; if (p.z > p.y) p.yz = p.zy; if (p.y > p.x) p.xy = p.yx;
    vec3 r = vec3(length(q) - 0.42 + 0.02 * sin(q.x * 20.0) * sin(q.y * 20.0), 13.0, 0.0); float d = 9.0;
    d = min(d, cap(p, vec3(0.38, 0.0, 0.0), vec3(1.10, 0.0, 0.0), 0.10, 0.004)); d = min(d, cap(p, vec3(0.28, 0.28, 0.0), vec3(0.78, 0.78, 0.0), 0.10, 0.004));
    d = min(d, cap(p, vec3(0.23), vec3(0.64), 0.10, 0.004)); d = min(d, cap(p, vec3(0.34, 0.17, 0.10), vec3(0.94, 0.47, 0.28), 0.085, 0.004));
    return U(r, vec3(d * 0.8, 1.0, 0.0));
}
/** とげの冠 */
vec3 crown(vec3 q)
{
    float R = length(q.xz), a = atan(q.x, q.z) / 0.7854, k = floor(a + 0.5) * 0.7854; vec2 u = rot(k) * q.zx; vec3 p = vec3(u.x, q.y, u.y);
    vec3 r = vec3(max(abs(R - 0.62 - 0.06 * q.y) - 0.03, abs(q.y) - 0.17), 2.0, 0.0);
    r = U(r, vec3(max(abs(R - 0.64) - 0.05, abs(abs(q.y) - 0.15) - 0.035), 2.0, 0.0));
    r = U(r, vec3(cap(p, vec3(0.62, 0.14, 0.0), vec3(0.80, 0.86, 0.0), 0.10, 0.004) * 0.9, 1.0, 0.0));
    return U(r, vec3(length(p - vec3(0.66, 0.0, 0.0)) - 0.075, 11.0, 0.0));
}
/** なべ。おたまがささっている */
vec3 pot(vec3 q)
{
    float R = length(q.xz), b = max(abs(length(vec2(R, (q.y + 0.02) * 1.12)) - 0.66) - 0.035, q.y - 0.24);
    vec3 r = vec3(b * 0.8, 14.0, 0.0); r = U(r, vec3(length(vec2(R - 0.65, q.y - 0.24)) - 0.06, 14.0, 0.0));
    r = U(r, vec3(max(R - 0.62, abs(q.y - 0.13 - 0.02 * n3(q * 7.0)) - 0.02), 2.0, 0.0)); for (int i = 0; i < 4; i++) { float t = float(i) * 1.9 + 0.5; r = U(r, vec3(length(q - vec3(0.34 * cos(t), 0.15, 0.32 * sin(t) - 0.08)) - 0.10, i == 1 ? 11.0 : 8.0, 0.0)); }
    vec3 p = vec3(abs(q.x) - 0.74, q.y - 0.10, q.z); r = U(r, vec3(length(vec2(length(p.xy) - 0.12, p.z)) - 0.035, 2.0, 0.0));
    return U(r, vec3(cap(q, vec3(0.10, 0.15, 0.10), vec3(0.62, 0.98, 0.16), 0.045, 0.055), 15.0, 0.0));
}
/** ブーツ。つま先が +x */
vec3 boot(vec3 q)
{
    float d = cap(q, vec3(-0.02, 0.62, 0.0), vec3(0.0, -0.20, 0.0), 0.27, 0.21); d = max(d, q.y - 0.62); d = smin(d, cap(q, vec3(0.02, -0.36, 0.0), vec3(0.50, -0.42, 0.0), 0.21, 0.15), 0.14);
    vec3 r = vec3(max(d, -0.54 - q.y) * 0.9, 15.0, 0.0);
    r = U(r, vec3(box(q - vec3(0.24, -0.56, 0.0), vec3(0.42, 0.03, 0.17)) - 0.03, 13.0, 0.0)); r = U(r, vec3(box(q - vec3(-0.08, -0.62, 0.0), vec3(0.11, 0.05, 0.13)) - 0.03, 13.0, 0.0));
    r = U(r, vec3(max(length(q.xz + vec2(0.02, 0.0)) - 0.32, abs(q.y - 0.56) - 0.09), 8.0, 0.0));
    return U(r, vec3(max(abs(length(q.xz) - 0.245) - 0.03, abs(q.y + 0.02) - 0.045), 2.0, 0.0));
}
/** 胸の鎧 */
vec3 cuirass(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float b = ell(q - vec3(0.0, 0.05, 0.0), vec3(0.64 - 0.10 * smoothstep(0.1, -0.5, q.y), 0.80, 0.42)); b = smin(b, ell(p - vec3(0.24, 0.20, -0.20), vec3(0.27, 0.24, 0.24)), 0.10);
    float cutN = length(q.xy - vec2(0.0, 0.78)) - 0.27, s = max(max(b, -cutN), max(-0.62 - q.y, q.y - 0.62));
    vec3 r = vec3(s * 0.85, 3.0, 0.0);
    r = U(r, vec3(max(max(b - 0.03, abs(cutN - 0.03) - 0.04), q.y - 0.64) * 0.85, 2.0, 0.0)); r = U(r, vec3(max(b - 0.03, abs(q.x) - 0.028) * 0.85 + step(0.46, q.y) * 0.1 + step(q.y, -0.4) * 0.1, 2.0, 0.0));
    r = U(r, vec3(max(b - 0.045, abs(q.y + 0.46) - 0.075) * 0.85, 4.0, 0.0)); r = U(r, vec3(box(q - vec3(0.0, -0.46, -0.45), vec3(0.10, 0.09, 0.05)) - 0.02, 2.0, 0.0));
    r = U(r, vec3(max(ell(p - vec3(0.70, 0.42, 0.0), vec3(0.30, 0.28, 0.32)), 0.28 - p.y) * 0.8, 3.0, 0.0)); return U(r, vec3(max(ell(p - vec3(0.70, 0.42, 0.0), vec3(0.33, 0.31, 0.35)), abs(p.y - 0.30) - 0.035) * 0.8, 2.0, 0.0));
}
/** とげを生やした鎧 */
vec3 thornmail(vec3 q)
{
    vec3 r = cuirass(q), p = vec3(abs(q.x), q.yz); float d = cap(p, vec3(0.74, 0.62, -0.05), vec3(0.98, 1.10, -0.10), 0.10, 0.004);
    d = min(d, cap(p, vec3(0.90, 0.48, -0.05), vec3(1.36, 0.66, -0.10), 0.09, 0.004)); d = min(d, cap(p, vec3(0.24, 0.24, -0.38), vec3(0.34, 0.34, -0.86), 0.09, 0.004)); d = min(d, cap(p, vec3(0.50, -0.10, -0.12), vec3(0.98, -0.12, -0.30), 0.08, 0.004)); d = min(d, cap(p, vec3(0.17, -0.18, -0.36), vec3(0.26, -0.22, -0.80), 0.075, 0.004));
    return U(r, vec3(d * 0.9, 1.0, 0.0));
}
/** 角笛。口（広いほう）が +x */
vec3 warhorn(vec3 q)
{
    vec3 r = vec3(99.0, 8.0, 0.0), a = vec3(-1.10, 0.42, 0.0); float ra = 0.055;
    for (int i = 0; i < 7; i++) { float t = float(i + 1) / 7.0; vec3 b = vec3(-1.10 + 2.0 * t, 0.42 - 0.95 * sin(t * 2.45) + 0.50 * t, 0.0); float rb = 0.055 + 0.30 * t * t; r = U(r, vec3(cap(q, a, b, ra, rb) * 0.9, i == 0 || i == 4 ? 2.0 : 8.0, 0.0)); a = b; ra = rb; }
    vec3 m = q - a; m.xy = rot(0.60) * m.xy; r.x = max(r.x, m.x - 0.10); r = U(r, vec3(length(vec2(length(m.yz) - 0.36, m.x - 0.10)) - 0.055, 2.0, 0.0));
    return U(r, vec3(max(length(m.yz) - 0.33, abs(m.x - 0.09) - 0.02), 9.0, 0.0));
}
/** 鏡。模様は使わない */
vec3 mirror(vec3 q)
{
    float R = length(q.xy), a = atan(q.y, q.x) / 0.5236, k = floor(a + 0.5) * 0.5236; vec2 u = rot(k) * q.xy;
    vec3 r = vec3(max(R - 0.72, abs(q.z) - 0.05), 19.0, q.x + q.y); r = U(r, vec3(torus(q, 0.76, 0.085), 2.0, 0.0));
    return U(r, vec3(length(vec3(u, q.z) - vec3(0.76, 0.0, -0.08)) - 0.055, 2.0, 0.0));
}
/** 天びん。t＝かたむき */
vec3 scales(vec3 q, float t)
{
    vec3 r = vec3(cyl(q - vec3(0.0, -0.10, 0.0), 0.05, 0.95), 2.0, 0.0); r = U(r, vec3(cyl(q - vec3(0.0, -1.02, 0.0), 0.34 - 0.10 * smoothstep(-1.05, -0.95, q.y), 0.06), 2.0, 0.0)); r = U(r, vec3(length(q - vec3(0.0, 0.90, 0.0)) - 0.11, 2.0, 0.0));
    vec3 b = q - vec3(0.0, 0.70, 0.0); b.xy = rot(t) * b.xy; r = U(r, vec3(cylX(b, 0.045, 0.98), 2.0, 0.0));
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? -1.0 : 1.0; vec3 e = vec3(s * 0.96 * cos(t), 0.70 + s * 0.96 * sin(t), 0.0), c = q - e; vec3 d = c - vec3(0.0, -0.78, 0.0); float R = length(d.xz);
        r = U(r, vec3(max(abs(length(vec3(d.x, d.y - 0.30, d.z)) - 0.46) - 0.025, d.y - 0.03), 2.0, 0.0)); vec3 f = vec3(abs(c.x), c.y, c.z); r = U(r, vec3(cap(f, vec3(0.0), vec3(0.36, -0.75, 0.0), 0.014, 0.014), 1.0, 0.0));
    }
    return r;
}
/** 矢。先が原点、羽が −x */
vec3 arrow(vec3 q)
{
    vec3 r = vec3(cylX(q - vec3(-0.75, 0.0, 0.0), 0.032, 0.70), 15.0, 0.0); r = U(r, vec3(cap(q, vec3(-0.22, 0.0, 0.0), vec3(0.0), 0.085, 0.004), 1.0, 0.0));
    float f = max(abs(q.x + 1.24) - 0.20, abs(q.y) - 0.15 + 0.25 * (q.x + 1.24)); return U(r, vec3(max(f, abs(q.z) - 0.014) * 0.7, 8.0, 0.0));
}
/** 旗。さおが縦、布が +x へなびく */
vec3 banner(vec3 q)
{
    float z = q.z + 0.12 * sin(q.x * 5.0 - q.y * 1.4) * clamp(q.x, 0.0, 1.0), y = q.y - 0.52 + 0.05 * sin(q.x * 4.0), tail = 1.30 - 0.32 * (1.0 - min(abs(y) / 0.40, 1.0));
    vec3 r = vec3(cyl(q - vec3(0.0, -0.1, 0.0), 0.05, 1.20), 15.0, 0.0); r = U(r, vec3(length(q - vec3(0.0, 1.16, 0.0)) - 0.10, 2.0, 0.0));
    float c = max(max(-q.x, q.x - tail), abs(y) - 0.40); r = U(r, vec3(max(c, abs(z) - 0.022) * 0.6, 3.0, 0.0));
    r = U(r, vec3(max(max(c, 0.055 - min(0.40 - abs(y), 9.0) - 0.055 + 0.0), abs(z) - 0.034) * 0.6 + step(abs(y), 0.33) * 0.2, 2.0, 0.0));
    return U(r, vec3(max(abs(length(vec2(q.x - 0.50, y)) - 0.17) - 0.045, abs(z) - 0.045) * 0.6, 2.0, 0.0));
}
/** そろばん */
vec3 abacus(vec3 q)
{
    vec3 r = vec3(max(box(q, vec3(1.12, 0.52, 0.07)) - 0.02, -box2(q.xy, vec2(1.02, 0.42))), 15.0, 0.0); r = U(r, vec3(box(q - vec3(0.0, 0.17, 0.0), vec3(1.05, 0.025, 0.06)), 15.0, 0.0));
    float k = clamp(floor(q.x / 0.38 + 0.5), -2.0, 2.0), x = q.x - k * 0.38; r = U(r, vec3(cyl(vec3(x, q.y, q.z), 0.016, 0.44), 1.0, 0.0));
    float up = h1(k + 9.0) > 0.5 ? 0.26 : 0.33, n = floor(h1(k + 3.0) * 3.99);
    for (int i = 0; i < 4; i++) { float y = i == 3 ? up : (float(i) < 3.0 - n ? -0.35 + 0.13 * float(i) : 0.07 - 0.13 * (2.0 - float(i))); vec2 e = vec2(length(vec2(x, q.z)), abs(q.y - y)); r = U(r, vec3((e.x * 0.36 + e.y - 0.068) * 0.85, i == 3 ? 2.0 : 16.0, 0.0)); }
    return r;
}
/** いばらの輪 */
vec3 thorns(vec3 q)
{
    float a = atan(q.y, q.x), R = length(q.xy), w = 0.05 * sin(a * 5.0); vec3 r = vec3((length(vec2(R - 0.74 - w, q.z - 0.06 * sin(a * 7.0))) - 0.062) * 0.8, 15.0, 0.0);
    r = U(r, vec3((length(vec2(R - 0.74 + w, q.z + 0.06 * sin(a * 7.0))) - 0.055) * 0.8, 15.0, 0.0));
    float b = a / 0.41888, k = floor(b + 0.5), t = k * 0.41888; vec2 u = rot(t) * q.xy; float s = mod(k, 2.0) < 0.5 ? 1.0 : -1.0; return U(r, vec3(cap(vec3(u, q.z), vec3(0.74, 0.0, -0.02), vec3(0.74 + s * 0.25, 0.09, -0.12), 0.060, 0.004) * 0.85, 8.0, 0.0));
}
/** 赤いひもの結び */
vec3 knot(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz), l = p - vec3(0.40, 0.14, 0.0); l.xy = rot(0.45) * l.xy; float d = length(vec2(length(l.xy * vec2(0.72, 1.15)) - 0.24, l.z)) - 0.060; d = min(d, length(vec2(length(l.xy * vec2(0.72, 1.15)) - 0.11, l.z + 0.02)) - 0.045);
    d = min(d, cap(p, vec3(0.04, -0.04, -0.03), vec3(0.34, -0.72, -0.03), 0.065, 0.060)); vec3 r = vec3(d * 0.75, 4.0, 0.0); r = U(r, vec3(box(q, vec3(0.12, 0.11, 0.09)) - 0.05, 4.0, 0.0)); return U(r, vec3(cap(p, vec3(0.32, -0.68, -0.03), vec3(0.40, -0.88, -0.03), 0.075, 0.11), 2.0, 0.0));
}
/** 城門を破る丸太。鉄の頭が +x */
vec3 ram(vec3 q)
{
    float R = length(q.yz); vec3 r = vec3(max(R - 0.31 - 0.015 * sin(atan(q.y, q.z) * 9.0) - 0.02 * n3(q * vec3(2.0, 8.0, 8.0)), max(-2.2 - q.x, q.x - 0.30)) * 0.85, 15.0, 0.0);
    r = U(r, vec3(cap(q, vec3(0.22, 0.0, 0.0), vec3(0.62, 0.0, 0.0), 0.37, 0.20), 14.0, 0.0)); r = U(r, vec3(cap(q, vec3(0.70, 0.0, 0.0), vec3(0.96, 0.0, 0.0), 0.16, 0.02), 1.0, 0.0));
    float x = q.x + 0.85; x -= clamp(floor(x / 0.75 + 0.5), -1.0, 1.0) * 0.75; return U(r, vec3(max(abs(R - 0.34) - 0.03, abs(x) - 0.07), 14.0, 0.0));
}
/** お札。文字の筆あと入り */
vec3 ofuda(vec3 q, float top) { float z = q.z + 0.05 * sin(q.y * 4.0); vec3 r = vec3(max(max(abs(q.x) - 0.30, max(-0.75 - q.y, q.y - top - 0.35 * q.x)), abs(z) - 0.014) * 0.7, 8.2, abs(q.x) > 0.22 ? 99.0 : q.x * 9.0 + 20.0); return r; }

/** 旅のかばん。口が開いて、ふたが後ろへ垂れている */
vec3 pack(vec3 q)
{
    vec3 p = q - vec3(0.0, -0.30, 0.0); p.x *= 1.0 + 0.10 * p.y; float o = box(p, vec3(0.62, 0.40, 0.26)) - 0.13 + 0.012 * sin(p.x * 9.0 + p.y * 5.0), in_ = box(p - vec3(0.0, 0.52, 0.0), vec3(0.54, 0.34, 0.20)) - 0.10;
    vec3 r = vec3(max(o, -in_) * 0.85, in_ < 0.02 ? 9.0 : 15.0, 0.0); vec3 a = vec3(abs(p.x) - 0.32, p.yz);
    r = U(r, vec3(max(max(o - 0.028, abs(a.x) - 0.070), p.y - 0.40) * 0.85, 4.0, 0.0)); r = U(r, vec3(max(box(a - vec3(0.0, 0.10, -0.42), vec3(0.105, 0.085, 0.030)) - 0.015, -box(a - vec3(0.0, 0.10, -0.42), vec3(0.050, 0.035, 0.10))), 2.0, 0.0));
    r = U(r, vec3(max(length(vec2(length(p.xy * vec2(1.0, 1.35) + vec2(0.0, 0.42)) - 0.28, p.z + 0.40)) - 0.030, -0.24 - p.y - 0.18), 4.0, 0.0));
    vec3 f = p - vec3(0.0, 0.52, 0.34); f.yz = rot(-0.45) * f.yz; f.z += 0.12 * f.x * f.x; return U(r, vec3((box(f - vec3(0.0, 0.16, 0.0), vec3(0.58, 0.26, 0.015)) - 0.045) * 0.85, 15.0, 0.0));
}
/** 木の根。上のまん中から、下と左右へ枝分かれして、石をつかむ */
vec3 roots(vec3 q)
{
    vec3 p = q; p.x += 0.07 * sin(q.y * 6.0 + 1.0) + 0.03 * n3(q * 5.0); p.y += 0.06 * sin(q.x * 5.0); p.z += 0.05 * sin(q.x * 7.0 + q.y * 4.0); float d = cap(p, vec3(0.0, 0.42, 0.0), vec3(0.03, -0.62, -0.20), 0.13, 0.05), s = p.x < 0.0 ? 1.0 : 0.86; vec3 a = vec3(abs(p.x) * s, p.yz);
    d = smin(d, cap(a, vec3(0.05, 0.22, 0.0), vec3(0.62, -0.30, -0.16), 0.115, 0.070), 0.10); d = smin(d, cap(a, vec3(0.62, -0.30, -0.16), vec3(1.42, -0.52, -0.30), 0.070, 0.022), 0.06); d = smin(d, cap(a, vec3(0.50, -0.20, -0.14), vec3(0.84, -0.72, -0.42), 0.060, 0.020), 0.06);
    d = smin(d, cap(a, vec3(0.08, 0.36, 0.0), vec3(0.86, 0.10, -0.02), 0.085, 0.045), 0.08); d = smin(d, cap(a, vec3(0.86, 0.10, -0.02), vec3(1.36, -0.26, -0.10), 0.045, 0.018), 0.05); d = smin(d, cap(a, vec3(0.10, -0.10, -0.08), vec3(0.34, -0.72, -0.36), 0.070, 0.022), 0.06);
    return vec3((d + 0.018 * sin(atan(p.y, p.x) * 23.0 + length(p.xy) * 3.0)) * 0.62, 15.0, 0.0);
}
// ---- 指揮・占い・薬・連携の道具（Tactician） ----
/** 材質の差しかえ（a を b に） */
vec3 tint(vec3 r, float a, float b) { if (abs(r.y - a) < 0.05) r.y = b; return r; }
/** チェスの駒。k＝0 で兵、1 で王。m＝材質（8＝白、13＝黒） */
vec3 piece(vec3 q, float k, float m)
{
    float R = length(q.xz), hi = mix(0.10, 0.34, k), d = max(R - mix(0.27, 0.115, smoothstep(-0.62, hi - 0.10, q.y)), max(-0.66 - q.y, q.y - hi));
    d = min(d, cyl(q - vec3(0.0, -0.72, 0.0), 0.36, 0.07) - 0.03); d = smin(d, length(vec2(R - 0.27, q.y + 0.58)) - 0.055, 0.04); d = min(d, length(vec2(max(R - 0.13, 0.0), q.y - hi)) - 0.050);
    if (k < 0.5) d = smin(d, length(q - vec3(0.0, 0.32, 0.0)) - 0.215, 0.03);
    else { float t = clamp((q.y - 0.38) / 0.34, 0.0, 1.0); d = min(d, max(R - mix(0.12, 0.24, t), max(0.36 - q.y, q.y - 0.72)) * 0.9); d = min(d, ell(q - vec3(0.0, 0.72, 0.0), vec3(0.21, 0.09, 0.21))); }
    vec3 r = vec3(d * 0.85, m, 0.0);
    if (k > 0.5) r = U(r, vec3(min(box(q - vec3(0.0, 0.94, 0.0), vec3(0.035, 0.15, 0.03)), box(q - vec3(0.0, 0.97, 0.0), vec3(0.11, 0.035, 0.03))) - 0.015, 2.0, 0.0));
    return r;
}
/** 広げた地図。等高線は塗りで描く。赤い道すじと×印つき */
vec3 chart(vec3 q)
{
    float z = q.z + 0.07 * sin(q.x * 3.2 + 0.8) + 0.16 * smoothstep(0.85, 1.25, abs(q.x)) * -1.0, e = 0.02 * sin(q.x * 23.0) + 0.015 * sin(q.x * 51.0), f = 0.02 * sin(q.y * 27.0);
    vec3 r = vec3(max(max(abs(q.x + f) - 1.18, abs(q.y + e) - 0.72), abs(z) - 0.018) * 0.65, 8.3, 3.2 * n3(vec3(q.xy * 1.5, 2.0)) + 0.8 * n3(vec3(q.xy * 4.0, 5.0)));
    if (max(abs(q.x) - 1.08, abs(q.y) - 0.62) > 0.0) r.z = 99.0;
    vec3 k = vec3(q.xy, z + 0.02); float u = q.x, y = -0.18 + 0.28 * sin(u * 2.6 + 0.4), dash = abs(fract(u * 4.5) - 0.5) - 0.32;
    r = U(r, vec3(max(max(abs(q.y - y) * 0.75 - 0.028, abs(k.z) - 0.012), max(abs(u + 0.10) - 0.72, dash * 0.2)) * 0.7, 16.0, 0.0));
    vec2 x = rot(0.785) * (q.xy - vec2(0.80, 0.18)); return U(r, vec3(max(min(box2(x, vec2(0.17, 0.035)), box2(x, vec2(0.035, 0.17))), abs(k.z) - 0.02) * 0.7, 16.0, 0.0));
}
/** 指揮棒。先が +x */
vec3 baton(vec3 q) { vec3 r = vec3(cap(q, vec3(-0.80, 0.0, 0.0), vec3(1.15, 0.0, 0.0), 0.072, 0.036), 8.0, 0.0); r = U(r, vec3(ell(q - vec3(-0.98, 0.0, 0.0), vec3(0.27, 0.125, 0.125)), 15.0, 0.0)); return U(r, vec3(cylX(q - vec3(-0.71, 0.0, 0.0), 0.085, 0.045), 2.0, 0.0)); }
/** 羽根ペン。ペン先が原点、羽根が +x */
vec3 quill(vec3 q)
{
    q.y -= 0.10 * q.x * q.x - 0.06 * q.x; float u = clamp((q.x - 0.50) / 1.35, 0.0, 1.0), hw = 0.25 * pow(sin(3.14159 * pow(u, 0.62)), 0.8) + 0.004, nt = 0.06 * smoothstep(0.35, 0.5, abs(fract(q.x * 4.1 - abs(q.y) * 1.6) - 0.5));
    vec3 r = vec3(max(max(abs(q.y) - hw + nt, abs(q.z + 0.12 * q.y) - 0.022), max(0.50 - q.x, q.x - 1.85)) * 0.55, 22.0, 0.0); if (q.y < 0.0) r.y = 8.0;
    r = U(r, vec3(cap(q, vec3(0.16, 0.0, -0.01), vec3(1.75, 0.0, -0.02), 0.034, 0.012), 8.0, 0.0)); return U(r, vec3(cap(q, vec3(0.0), vec3(0.20, 0.0, 0.0), 0.004, 0.036), 13.0, 0.0));
}
/** 軍配。柄が下 */
vec3 gunbai(vec3 q)
{
    vec2 p = vec2(abs(q.x), q.y - 0.36); float d = smin(length(p - vec2(0.13, 0.27)) - 0.42, length(p - vec2(0.09, -0.29)) - 0.37, 0.05); d = min(d, box2(p, vec2(0.27, 0.34)));
    vec3 r = vec3(max(d, abs(q.z) - 0.045) * 0.85, 22.0, 0.0); r = U(r, vec3(max(abs(d + 0.035) - 0.040, abs(q.z) - 0.075) * 0.85, 2.0, 0.0));
    r = U(r, vec3(max(abs(length(p) - 0.17) - 0.040, abs(q.z) - 0.065) * 0.85, 2.0, 0.0)); r = U(r, vec3(cyl(q - vec3(0.0, -0.32, 0.0), 0.055, 0.98), 13.0, 0.0)); r = U(r, vec3(cyl(q - vec3(0.0, -0.80, 0.0), 0.085 + 0.012 * sin(q.y * 46.0 + q.x * 9.0), 0.28) * 0.8, 4.0, 0.0));
    r = U(r, vec3(length(q - vec3(0.0, -1.14, 0.0)) - 0.10, 2.0, 0.0)); return U(r, vec3(cap(q, vec3(0.05, -1.14, -0.02), vec3(0.24, -1.42, -0.02), 0.035, 0.085), 4.0, 0.0));
}
/** 采配。柄の先に白い紙のふさ。柄が −x */
vec3 saihai(vec3 q)
{
    vec3 r = vec3(cylX(q - vec3(-0.80, 0.0, 0.0), 0.062, 0.85), 13.0, 0.0); r = U(r, vec3(length(q - vec3(-1.68, 0.0, 0.0)) - 0.11, 2.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-1.25, 0.0, 0.0), 0.085 + 0.012 * sin(q.x * 46.0 + q.y * 9.0), 0.28) * 0.8, 4.0, 0.0)); r = U(r, vec3(length(q - vec3(0.06, 0.0, 0.0)) - 0.13, 2.0, 0.0));
    vec2 p = q.xy - vec2(0.08, 0.0); float R = length(p), a = atan(p.y, p.x), d = 9.0;
    for (float k = 0.0; k < 2.0; k++) { float t = a / 0.40 + 0.5 * k, id = floor(t), L = 0.68 + 0.42 * h1(id + 7.0 * k), z = q.z + 0.10 * k - 0.05 + 0.10 * (h1(id + 3.0) - 0.5) + 0.22 * (R - 0.4) * (R - 0.4); d = min(d, max(max(abs(fract(t) - 0.5) * 0.40 * R - 0.140 * R, max(R - L, abs(a) - 2.0)), abs(z) - 0.022)); }
    return U(r, vec3(d * 0.6, 18.2, 9.0));
}
/** 太鼓。皮が手前 */
vec3 drum(vec3 q)
{
    float R = length(q.xy), a = atan(q.y, q.x) / 0.3927, k = (floor(a) + 0.5) * 0.3927; vec2 u = rot(k) * q.xy;
    vec3 r = vec3(max(R - 0.76 - 0.12 * (1.0 - q.z * q.z / 0.25), abs(q.z) - 0.50) * 0.8, 16.0, 0.0); r = U(r, vec3(max(R - 0.78, abs(q.z) - 0.53), 8.0, 0.0));
    r = U(r, vec3(length(vec3(u, abs(q.z)) - vec3(0.80, 0.0, 0.42)) - 0.048, 2.0, 0.0)); float t = atan(q.y, q.x) / 2.0944, m = (floor(t) + 0.5) * 2.0944; vec2 v = rot(m) * q.xy;
    float sw = min(length(v - vec2(0.24, 0.0)) - 0.135, max(abs(length(v - vec2(0.03, -0.09)) - 0.34) - 0.055 * clamp(1.0 - (v.y - 0.0) / 0.42, 0.0, 1.0), max(-v.y, 0.04 - v.x))); r = U(r, vec3(max(sw, abs(q.z + 0.53) - 0.012) * 0.8, 22.0, 0.0));
    vec3 h = q - vec3(sign(q.x) * 0.92, 0.0, 0.0); return U(r, vec3(length(vec2(length(h.xy) - 0.13, h.z)) - 0.032, 2.0, 0.0));
}
/** 羅針盤。t＝針の向き */
vec3 compassp(vec3 q, float t)
{
    float R = length(q.xy), a = atan(q.y, q.x) / 0.7854, k = floor(a + 0.5) * 0.7854; vec2 u = rot(k) * q.xy, n = rot(t) * q.xy;
    vec3 r = vec3(max(R - 0.70, abs(q.z) - 0.06), 8.0, 0.0); r = U(r, vec3(torus(q, 0.74, 0.090), 2.0, 0.0)); r = U(r, vec3(box(vec3(u, q.z) - vec3(0.56, 0.0, -0.06), vec3(0.075, 0.018, 0.015)), 13.0, 0.0));
    float w = 0.12 * (1.0 - abs(n.x) / 0.50); r = U(r, vec3(max(abs(n.y) - w, max(abs(n.x) - 0.50, abs(q.z + 0.12) - 0.025)) * 0.7, n.x > 0.0 ? 16.0 : 1.0, 0.0)); r = U(r, vec3(length(q - vec3(0.0, 0.0, -0.14)) - 0.065, 2.0, 0.0));
    r = U(r, vec3(cyl(q - vec3(0.0, 0.88, 0.0), 0.07, 0.08), 2.0, 0.0)); return U(r, vec3(torus(q - vec3(0.0, 1.06, 0.0), 0.13, 0.035), 2.0, 0.0));
}
/** 望遠鏡。大きいレンズが +x */
vec3 spyglass(vec3 q)
{
    float R = length(q.yz); vec3 r = vec3(max(R - 0.27, abs(q.x - 0.62) - 0.52), 22.0, 0.0); r = U(r, vec3(max(R - 0.215, abs(q.x + 0.20) - 0.34), 2.0, 0.0)); r = U(r, vec3(max(R - 0.165, abs(q.x + 0.85) - 0.34), 22.0, 0.0));
    r = U(r, vec3(max(R - 0.33, abs(q.x - 1.12) - 0.07) - 0.015, 2.0, 0.0)); r = U(r, vec3(max(R - 0.30, abs(q.x - 0.12) - 0.05) - 0.015, 2.0, 0.0)); r = U(r, vec3(max(R - 0.25, abs(q.x + 0.53) - 0.045) - 0.015, 2.0, 0.0)); r = U(r, vec3(max(R - 0.21, abs(q.x + 1.20) - 0.05) - 0.015, 2.0, 0.0));
    return U(r, vec3(max(R - 0.26, abs(q.x - 1.17) - 0.04), 20.0, q.y));
}
/** 砂時計。t＝上に残った砂（0〜1） */
vec3 hourglass(vec3 q, float t)
{
    float R = length(q.xz), y = abs(q.y), a = atan(q.x, q.z) / 1.5708, k = (floor(a) + 0.5) * 1.5708; vec2 u = rot(k) * q.zx;
    float g = R - (0.045 + 0.36 * sqrt(smoothstep(0.02, 0.62, y))); vec3 r = vec3(max(g, y - 0.76) * 0.7, 20.0, q.y); if ((q.y > 0.0 && q.y < 0.06 + 0.52 * t) || q.y < -0.70 + 0.52 * (1.0 - t) - 0.35 * R) r.y = 24.0;
    r = U(r, vec3(cyl(vec3(q.x, y - 0.84, q.z), 0.52, 0.055) - 0.02, 15.0, 0.0)); r = U(r, vec3(cyl(vec3(q.x, y - 0.77, q.z), 0.44, 0.03), 2.0, 0.0)); return U(r, vec3(length(vec3(u.x - 0.45, max(y - 0.80, 0.0), u.y)) - 0.042 - 0.016 * smoothstep(0.12, 0.0, y), 2.0, 0.0));
}
/** 丸い薬びん（ふたの無いもの）。m＝中の薬の材質 */
vec3 oflask(vec3 q, float m)
{
    float R = length(q.xz), b = length(q - vec3(0.0, -0.26, 0.0)) - 0.54, n = max(R - 0.16, max(-0.1 - q.y, q.y - 0.66)); vec3 r = vec3(max(smin(b, n, 0.14), -0.76 - q.y) * 0.9, 20.0, q.y); if (q.y < -0.10 + 0.03 * sin(q.x * 9.0)) r.y = m;
    r = U(r, vec3(length(vec2(R - 0.17, q.y - 0.64)) - 0.055, 20.0, q.y)); return U(r, vec3(length(vec2(R - 0.175, q.y - 0.36)) - 0.038, 2.0, 0.0));
}
/** 丸い薬びん。コルクのふたつき */
vec3 flask(vec3 q, float m) { return U(oflask(q, m), vec3(cyl(q - vec3(0.0, 0.78, 0.0), 0.125 + 0.03 * (q.y - 0.7), 0.12) - 0.02, 15.0, 0.0)); }
/** 細い薬びん */
vec3 vial(vec3 q, float m)
{
    float R = length(q.xz); vec3 r = vec3(max(cap(q, vec3(0.0, -0.60, 0.0), vec3(0.0, 0.60, 0.0), 0.20, 0.20), q.y - 0.56), 20.0, q.y); if (q.y < 0.14 + 0.03 * sin(q.x * 14.0)) r.y = m;
    r = U(r, vec3(length(vec2(R - 0.20, q.y - 0.56)) - 0.045, 20.0, q.y)); return U(r, vec3(cyl(q - vec3(0.0, 0.70, 0.0), 0.155, 0.12) - 0.02, 15.0, 0.0));
}
/** 水晶玉と台 */
vec3 crystal(vec3 q)
{
    vec3 c = q - vec3(0.0, 0.18, 0.0); float R = length(q.xz), a = atan(q.x, q.z) / 1.0472, k = floor(a + 0.5) * 1.0472; vec2 u = rot(k) * q.zx; vec3 r = vec3(length(c) - 0.66, 20.0, 0.6 * sin(c.x * 4.0 + 3.0 * n3(c * 2.2)) + c.y);
    r = U(r, vec3(length(vec2(R - 0.44, q.y + 0.36)) - 0.075, 2.0, 0.0)); r = U(r, vec3(cap(vec3(u.x, q.y, u.y), vec3(0.46, -0.36, 0.0), vec3(0.62, 0.02, 0.0), 0.075, 0.03), 2.0, 0.0));
    r = U(r, vec3(cyl(q - vec3(0.0, -0.58, 0.0), 0.30 + 0.14 * smoothstep(-0.50, -0.70, q.y), 0.18), 13.0, 0.0)); return U(r, vec3(cyl(q - vec3(0.0, -0.78, 0.0), 0.48, 0.04) - 0.02, 2.0, 0.0));
}
/** 力の結晶。六角の柱 */
vec3 gem(vec3 q) { float a = atan(q.x, q.z) / 1.0472, k = floor(a + 0.5) * 1.0472; vec2 u = rot(k) * q.zx; return vec3(max(u.x - 0.32, dot(vec2(u.x, abs(q.y)), vec2(0.86, 0.51)) - 0.52) * 0.95, 23.0, abs(q.y)); }
/** 立体の星 */
vec3 star5(vec3 q)
{
    vec2 p = vec2(abs(q.x), q.y), k1 = vec2(0.809017, -0.587785), k2 = vec2(-0.809017, -0.587785); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= 0.86;
    vec2 ba = 0.50 * vec2(-k1.y, k1.x) - vec2(0.0, 1.0); float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, 0.86), d = length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
    return vec3(max(d + abs(q.z) * 1.15, abs(q.z) - 0.24) * 0.55, 24.0, 0.0);
}
/** 天球儀。真ちゅうの輪が重なり、まん中に星 */
vec3 armillary(vec3 q)
{
    vec3 p = q - vec3(0.0, 0.10, 0.0);
    vec3 r = vec3(99.0, 0.0, 0.0);
    vec3 a = p; a.xy = rot(0.42) * a.xy; a.yz = rot(0.30) * a.yz; r = U(r, vec3(band(a, 1.00, 0.095, 0.022), 2.0, 0.0));
    vec3 b = p; b.xy = rot(1.45) * b.xy; b.yz = rot(-0.55) * b.yz; r = U(r, vec3(band(b, 0.90, 0.055, 0.020), 2.0, 0.0));
    vec3 c = p; c.yz = rot(1.25) * c.yz; c.xy = rot(0.0) * c.xy; r = U(r, vec3(band(c, 1.10, 0.075, 0.030), 2.0, 0.0));
    vec3 e = p; e.xy = rot(-0.75) * e.xy; e.yz = rot(0.75) * e.yz; r = U(r, vec3(torus(e, 0.70, 0.020), 2.0, 0.0));
    // 輪にのる小さな星の玉
    r = U(r, vec3(length(e - vec3(0.70, 0.0, 0.0)) - 0.085, 3.0, 0.0));
    r = U(r, vec3(length(b - vec3(0.0, 0.0, -0.90)) - 0.075, 1.0, 0.0));
    r = U(r, vec3(length(a - vec3(-0.80, 0.0, -0.60)) - 0.07, 1.0, 0.0));
    // まん中の星（とがった玉）
    vec3 s = p; s.xy = rot(0.25) * s.xy; s.xz = rot(0.5) * s.xz; vec3 k = abs(s);
    float st = min(min(length(k.yz) - 0.085 * (1.0 - k.x / 0.42), length(k.xz) - 0.085 * (1.0 - k.y / 0.42)), length(k.xy) - 0.085 * (1.0 - k.z / 0.42));
    r = U(r, vec3(min(max(st, length(s) - 0.42), length(s) - 0.125) * 0.6, 10.0, 0.0));
    // 台
    r = U(r, vec3(cyl(p - vec3(0.0, -1.24, 0.0), 0.05, 0.16) - 0.01, 2.0, 0.0));
    r = U(r, vec3(length((p - vec3(0.0, -1.16, 0.0)) * vec3(1.0, 1.4, 1.0)) - 0.11, 2.0, 0.0));
    r = U(r, vec3(cyl(p - vec3(0.0, -1.44, 0.0), 0.46 - 0.18 * smoothstep(-1.46, -1.34, p.y), 0.06) - 0.02, 2.0, 0.0));
    return r;
}
/** 上に向けて開いた手。そでつき */
vec3 palm(vec3 q)
{
    float d = max(length(q - vec3(0.0, 0.10, 0.0)) - 0.50, 0.37 - length(q - vec3(0.0, 0.22, 0.0))); d = max(d, q.y + 0.02);
    for (int i = 0; i < 5; i++) { float a = i == 4 ? 0.10 : 1.15 + 0.62 * float(i); vec3 u = vec3(cos(a), 0.0, sin(a) * (i == 4 ? -1.0 : 1.0)); if (i == 4) u = normalize(vec3(0.80, 0.0, -0.60)); vec3 m = u * 0.60 + vec3(0.0, 0.20, 0.0), e = u * 0.60 + vec3(0.0, i == 4 ? 0.38 : 0.58, 0.0); d = smin(d, cap(q, u * 0.42 - vec3(0.0, 0.12, 0.0), m, 0.115, 0.095), 0.05); d = smin(d, cap(q, m, e, 0.095, 0.070), 0.02); }
    d = smin(d, cap(q, vec3(0.0, -0.35, 0.0), vec3(0.0, -0.75, 0.0), 0.19, 0.17), 0.10); vec3 r = vec3(d * 0.85, 26.0, 0.0); float R = length(q.xz), sl = 0.24 + 0.34 * smoothstep(-0.62, -1.3, q.y) + 0.02 * sin(atan(q.x, q.z) * 7.0);
    r = U(r, vec3(max(R - sl, q.y + 0.62) * 0.7, 22.0, 0.0)); return U(r, vec3(length(vec2(R - 0.25, q.y + 0.64)) - 0.045, 2.0, 0.0));
}
/** 占いの札。k＝0 星、1 月、2 目 */
vec3 tarot(vec3 q, float k)
{
    float b = box2(q.xy, vec2(0.48, 0.78)) - 0.04, z = q.z + 0.05 * q.y * q.y; vec3 r = vec3(max(b, abs(z) - 0.022) * 0.8, 22.0, 0.0); r = U(r, vec3(max(abs(b + 0.075) - 0.028, abs(z) - 0.036) * 0.8, 2.0, 0.0));
    vec2 p = q.xy; float s; if (k < 0.5) { float a = atan(p.x, p.y), t = abs(fract(a / 0.7854 + 0.5) - 0.5) * 2.0; s = length(p) - mix(0.40, 0.12, pow(t, 0.6)); } else if (k < 1.5) s = max(length(p) - 0.32, 0.27 - length(p - vec2(0.15, 0.06))); else { s = max(length(p - vec2(0.0, 0.25)) - 0.42, length(p + vec2(0.0, 0.25)) - 0.42); s = max(s, -max(length(p) - 0.13, 0.055 - length(p))); }
    r = U(r, vec3(max(s, abs(z) - 0.045) * 0.6, 24.0, 0.0)); vec2 c = abs(q.xy) - vec2(0.33, 0.60); return U(r, vec3(max(length(c) - 0.05, abs(z) - 0.040) * 0.8, 24.0, 0.0));
}
/** 湯のみと皿 */
vec3 teacup(vec3 q)
{
    float R = length(q.xz), w = 0.30 + 0.24 * sqrt(clamp((q.y + 0.40) / 0.75, 0.0, 1.0)); vec3 r = vec3(max(max(R - w, -(max(R - w + 0.06, -0.25 - q.y))), max(-0.42 - q.y, q.y - 0.34)) * 0.7, 8.0, 0.0); if (abs(q.y - 0.16) < 0.045 || abs(q.y - 0.02) < 0.018) r.y = 22.0;
    r = U(r, vec3(max(R - 0.49, abs(q.y - 0.22) - 0.01), 15.0, 0.0)); r = U(r, vec3(cyl(q - vec3(0.0, -0.46, 0.0), 0.24, 0.05), 8.0, 0.0)); r = U(r, vec3(max(R - 0.82, abs(q.y + 0.56 - 0.16 * R * R) - 0.03) * 0.8, 8.0, 0.0)); vec3 h = q - vec3(0.60, 0.0, 0.0); return U(r, vec3(length(vec2(length(h.xy * vec2(1.0, 0.85)) - 0.17, h.z)) - 0.045, 8.0, 0.0));
}
/** ろうそくと皿。火は flame を別に置く（芯の先は y=0.26） */
vec3 candle(vec3 q)
{
    float R = length(q.xz), a = atan(q.x, q.z); vec3 r = vec3(max(R - 0.24 - 0.03 * smoothstep(0.1, 0.5, sin(a * 5.0)) * smoothstep(-0.55 + 0.3 * sin(a * 3.0), 0.1, q.y), max(-0.80 - q.y, q.y - 0.10 - 0.06 * sin(a * 2.0))) * 0.8, 8.0, 0.0);
    r = U(r, vec3(cap(q, vec3(0.0, 0.08, 0.0), vec3(0.02, 0.26, 0.0), 0.022, 0.018), 9.0, 0.0)); r = U(r, vec3(max(R - 0.62, abs(q.y + 0.86 - 0.22 * R * R) - 0.035) * 0.8, 2.0, 0.0)); vec3 h = q - vec3(0.74, -0.74, 0.0); return U(r, vec3(length(vec2(length(h.xy) - 0.15, h.z)) - 0.04, 2.0, 0.0));
}
/** 鉄の玉（足かせ用） */
vec3 ironball(vec3 q) { vec3 r = vec3(length(q) - 0.56, 14.0, 0.0); r = U(r, vec3(max(abs(length(q) - 0.57) - 0.02, abs(q.y) - 0.05), 14.0, 0.0)); vec3 h = q - vec3(-0.36, 0.52, 0.0); h.xy = rot(0.6) * h.xy; return U(r, vec3(torus(h, 0.14, 0.05), 14.0, 0.0)); }
/** 足かせの輪 */
vec3 cuff(vec3 q) { float R = length(q.xz); vec3 r = vec3(max(abs(R - 0.42) - 0.045, abs(q.y) - 0.16) - 0.015, 14.0, 0.0); r = U(r, vec3(max(abs(R - 0.44) - 0.055, abs(abs(q.y) - 0.13) - 0.035), 1.0, 0.0)); return U(r, vec3(box(q - vec3(0.48, 0.0, 0.0), vec3(0.09, 0.12, 0.12)) - 0.02, 2.0, 0.0)); }
/** 薬をすりつぶす鉢と棒 */
vec3 mortar(vec3 q)
{
    float R = length(q.xz), w = 0.40 + 0.22 * smoothstep(-0.45, 0.25, q.y); vec3 r = vec3(max(max(R - w, -(max(R - w + 0.09, -0.15 - q.y))), max(-0.52 - q.y, q.y - 0.26)) * 0.75, 5.2, 0.0); r = U(r, vec3(length(vec2(R - 0.57, q.y - 0.25)) - 0.075, 5.2, 0.0)); r = U(r, vec3(cyl(q - vec3(0.0, -0.60, 0.0), 0.46, 0.07) - 0.02, 5.2, 0.0));
    r = U(r, vec3(max(R - 0.52, abs(q.y - 0.12 - 0.05 * n3(q * 6.0)) - 0.02), 21.0, 0.0)); return U(r, vec3(min(cap(q, vec3(0.05, 0.12, 0.05), vec3(0.62, 0.95, 0.10), 0.13, 0.075), length(q - vec3(0.64, 0.98, 0.10)) - 0.12), 15.0, 0.0));
}
/** 毒きのこ */
vec3 mushroom(vec3 q)
{
    vec3 r = vec3(cap(q, vec3(0.04, -0.70, 0.0), vec3(0.0, 0.05, 0.0), 0.19, 0.12), 8.0, 0.0); float c = max(ell(q - vec3(0.0, 0.02, 0.0), vec3(0.62, 0.56, 0.62)), -0.02 - q.y - 0.10 * length(q.xz)); r = U(r, vec3(c * 0.85, 22.0, 0.0));
    float d = 9.0; for (int i = 0; i < 7; i++) { float a = float(i) * 2.4, h = 0.18 + 0.11 * float(i); vec3 u = normalize(vec3(cos(a) * sqrt(1.0 - h * h * 0.9), h, -abs(sin(a)) * sqrt(1.0 - h * h * 0.9))); d = min(d, length(q - vec3(0.0, 0.02, 0.0) - u * vec3(0.60, 0.54, 0.60)) - 0.085); } return U(r, vec3(d, 21.0, 0.0));
}
/** 引きしぼった弓。矢の向きが +x。矢は arrow を別に置く */
vec3 bow(vec3 q)
{
    float y = abs(q.y), x = 0.42 - 0.62 * y * y + 0.34 * smoothstep(0.85, 1.15, y) * (y - 0.85); vec3 r = vec3(max(length(vec2((q.x - x) * 0.72, q.z)) - 0.075 + 0.035 * y, y - 1.14) * 0.8, 15.0, 0.0);
    r = U(r, vec3(max(length(vec2((q.x - x) * 0.8, q.z)) - 0.10, y - 0.19), 4.0, 0.0)); r = U(r, vec3(max(length(vec2((q.x - x) * 0.72, q.z)) - 0.075, abs(y - 0.72) - 0.05), 2.0, 0.0)); return U(r, vec3(cap(vec3(q.x, y, q.z), vec3(-0.72, 0.0, 0.0), vec3(-0.30, 1.10, 0.0), 0.024, 0.024), 8.0, 0.0));
}
/** めがね */
vec3 glasses(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz), l = p - vec3(0.52, 0.0, 0.0); vec3 r = vec3(max(length(l.xy) - 0.40, abs(l.z) - 0.015), 20.0, q.x * sign(q.x) + q.y); r = U(r, vec3(torus(l, 0.41, 0.050), 2.0, 0.0));
    r = U(r, vec3(length(vec2(length(q.xy - vec2(0.0, -0.02)) - 0.13, q.z)) - 0.036 + step(q.y, -0.02) * 0.2, 2.0, 0.0)); return U(r, vec3(cap(p, vec3(0.93, 0.08, 0.0), vec3(1.12, 0.14, 0.75), 0.038, 0.030), 2.0, 0.0));
}
/** 開いたおうぎ。かなめが下 */
vec3 sensu(vec3 q)
{
    vec2 p = q.xy + vec2(0.0, 0.72); float R = length(p), a = atan(p.x, p.y), f = a / 0.29, z = q.z + 0.035 * (abs(fract(f) - 0.5) * 4.0 - 1.0) * smoothstep(0.3, 1.2, R), s = (abs(a) - 1.16) * R;
    vec3 r = vec3(max(max(s, max(R - 1.58, 0.72 - R)), abs(z) - 0.018) * 0.5, 18.5, 1.58 - R); float g = (abs(fract(f + 0.5) - 0.5) * 0.29) * R; r = U(r, vec3(max(max(g - 0.050, max(s - 0.02, R - 0.80)), abs(q.z) - 0.025) * 0.6, 15.0, 0.0));
    r = U(r, vec3(length(vec3(p, q.z)) - 0.085, 2.0, 0.0)); return U(r, vec3(cap(vec3(p, q.z), vec3(0.0, -0.05, 0.0), vec3(0.10, -0.42, 0.0), 0.025, 0.070), 4.0, 0.0));
}
/** 組み合わさった3つの輪 */
vec3 links(vec3 q)
{
    vec3 r = vec3(99.0, 2.0, 0.0); for (int i = 0; i < 3; i++) { float a = 1.5708 + 2.0944 * float(i); vec3 c = q - vec3(0.34 * cos(a), 0.34 * sin(a), 0.0); c.xz = rot(0.32 * cos(a + 1.5708)) * c.xz; c.yz = rot(0.32 * sin(a + 1.5708)) * c.yz; r = U(r, vec3(torus(c, 0.50, 0.075), i == 0 ? 2.0 : i == 1 ? 1.0 : 22.0, 0.0)); } return r;
}
/** 長い針。先が +x。m＝先に塗った薬の材質 */
vec3 needle(vec3 q, float m)
{
    vec3 r = vec3(cap(q, vec3(-0.95, 0.0, 0.0), vec3(1.25, 0.0, 0.0), 0.105, 0.006), 1.0, 0.0); if (q.x > 0.15 + 0.20 * n3(q * 7.0)) r.y = m;
    r = U(r, vec3(torus(q - vec3(-1.08, 0.0, 0.0), 0.15, 0.052), 2.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-0.86, 0.0, 0.0), 0.125, 0.07), 2.0, 0.0)); return U(r, vec3(min(cap(q, vec3(-1.18, 0.0, 0.0), vec3(-1.62, -0.20, 0.02), 0.03, 0.09), cap(q, vec3(-1.18, 0.0, 0.0), vec3(-1.66, 0.06, -0.02), 0.03, 0.075)), 22.0, 0.0));
}

/** 銀の皿（真上から見た向き）。毒にふれた所の色が変わっている */
vec3 plate(vec3 q)
{
    float R = length(q.xy), z = q.z + 0.20 * smoothstep(0.50, 0.95, R); vec3 r = vec3(max(R - 0.93, abs(z) - 0.030) * 0.8, 29.0, 0.0); r = U(r, vec3(length(vec2(R - 0.94, z)) - 0.050, 1.0, 0.0)); r = U(r, vec3(max(abs(R - 0.54) - 0.022, abs(z + 0.02) - 0.035) * 0.8, 1.0, 0.0));
    if (length(q.xy - vec2(0.12, -0.06)) < 0.36 + 0.34 * n3(vec3(q.xy * 3.6, 4.0))) r.y = 21.0; return r;
}
/** さじ。すくう所が +x。中に毒が残っている */
vec3 spoon(vec3 q)
{
    vec3 b = q - vec3(0.74, 0.0, 0.0); vec3 r = vec3(max(ell(b, vec3(0.36, 0.25, 0.13)), -ell(b + vec3(0.0, 0.0, 0.08), vec3(0.30, 0.19, 0.11))), 2.0, 0.0); r = U(r, vec3(ell(b - vec3(0.0, 0.0, 0.03), vec3(0.27, 0.17, 0.06)), 21.0, 0.0));
    r = U(r, vec3(cap(q, vec3(-0.95, 0.0, -0.06), vec3(0.42, 0.0, 0.02), 0.060, 0.040), 2.0, 0.0)); return U(r, vec3(ell(q - vec3(-1.05, 0.0, -0.07), vec3(0.20, 0.11, 0.05)), 2.0, 0.0));
}
/** 書きこみだらけの地図。丸・矢じるし・ばつ・文字の行が、余白まで入っている */
vec3 notedmap(vec3 q)
{
    vec3 r = chart(q); vec2 p = q.xy; float z = q.z + 0.07 * sin(q.x * 3.2 + 0.8) - 0.16 * smoothstep(0.85, 1.25, abs(q.x)) + 0.02, d = abs(length((p - vec2(0.80, 0.18)) * vec2(1.0, 1.12)) - 0.31) - 0.026;
    d = min(d, abs(length((p - vec2(-0.62, -0.26)) * vec2(1.0, 1.25)) - 0.23) - 0.024); d = min(d, cap(vec3(p, 0.0), vec3(-0.36, 0.42, 0.0), vec3(0.34, 0.46, 0.0), 0.024, 0.024)); d = min(d, min(cap(vec3(p, 0.0), vec3(0.34, 0.46, 0.0), vec3(0.18, 0.58, 0.0), 0.024, 0.024), cap(vec3(p, 0.0), vec3(0.34, 0.46, 0.0), vec3(0.20, 0.33, 0.0), 0.024, 0.024)));
    r = U(r, vec3(max(d, abs(z) - 0.014) * 0.7, 16.0, 0.0));
    vec2 g = vec2(fract(p.x * 5.5) - 0.5, fract(p.y * 9.0) - 0.5); bool in_ = (p.x < -0.42 && p.x > -1.06 && p.y > 0.16 && p.y < 0.60) || (p.x > 0.02 && p.x < 1.04 && p.y < -0.27 && p.y > -0.62);
    if (in_) r = U(r, vec3(max(max(abs(g.y + 0.16 * sin(p.x * 60.0)) / 9.0 - 0.017, (abs(g.x) - 0.36) / 5.5), abs(z) - 0.014) * 0.6, 13.0, 0.0)); return r;
}
/** 刃先に毒をぬった剣。切っ先が +x */
vec3 dipped(vec3 q) { vec3 r = greatsword(q); if (r.y == 1.0 && q.x > 1.55 - 0.75 * n3(vec3(q.y * 9.0, 2.0, 5.0))) { r.y = 21.0; r.x -= 0.014; } return r; }
/** 2人の足首を結ぶ布。はば広の輪と、手前の結び目 */
vec3 tie(vec3 q)
{
    float R = length(q.xz * vec2(0.50, 1.0)); vec3 r = vec3(max(abs(R - 0.36) - 0.040, abs(q.y + 0.04 * sin(q.x * 6.0)) - 0.12) * 0.6, 16.0, 0.0); vec3 k = clothknot((q - vec3(0.0, 0.0, -0.44)) / 0.62); return U(r, vec3(k.x * 0.62, 16.0, 0.0));
}

// ---- 癒し・弔い・獣・呪いの道具（Cleric） ----
/** ランタン。中に火 */
vec3 lantern(vec3 q)
{
    vec3 p = q;
    vec3 o = p; p.xz = rot(0.42) * p.xz;
    vec3 r = vec3(99.0, 0.0, 0.0);
    r = U(r, vec3(torus(o - vec3(0.0, 1.19, 0.0), 0.17, 0.040), 1.0, 0.0));
    r = U(r, vec3(cyl(p - vec3(0.0, 0.98, 0.0), 0.075, 0.06) - 0.015, 2.0, 0.0));
    // 屋根：六角ぎみの円すい
    float ang = atan(p.x, p.z), hexa = cos(mod(ang + 0.5236, 1.0472) - 0.5236);
    float rr = length(p.xz) * hexa;
    float roof = max(max(rr - mix(0.60, 0.10, smoothstep(0.55, 0.94, p.y)), 0.55 - p.y), p.y - 0.94);
    r = U(r, vec3(roof * 0.55, 2.0, 0.0));
    r = U(r, vec3(max(rr - 0.62, abs(p.y - 0.53) - 0.035) * 0.7 - 0.01, 1.0, 0.0));
    r = U(r, vec3(max(rr - 0.58, abs(p.y + 0.62) - 0.07) * 0.7 - 0.01, 2.0, 0.0));
    r = U(r, vec3(max(rr - 0.44, abs(p.y + 0.76) - 0.06) * 0.7 - 0.01, 1.0, 0.0));
    // 柱6本
    float sa = mod(ang, 1.0472) - 0.5236; vec2 c = length(p.xz) * vec2(sin(sa), cos(sa));
    r = U(r, vec3(max(box2(c - vec2(0.0, 0.565), vec2(0.028, 0.028)), abs(p.y + 0.02) - 0.55) * 0.8, 1.0, 0.0));
    // 火と、ろうそく
    r = U(r, vec3(cyl(p - vec3(0.0, -0.46, 0.0), 0.17, 0.12) - 0.02, 8.0, 0.0));
    vec3 f = o - vec3(0.0, -0.06, 0.0); f.x += 0.05 * sin(f.y * 5.0 + 0.6);
    float fh = clamp((f.y + 0.24) / 0.62, 0.0, 1.0);
    r = U(r, vec3((length(vec3(f.x, max(abs(f.y - 0.06) - 0.20, 0.0) * 0.8, f.z)) - 0.20 * (1.0 - fh * fh * 0.95) * smoothstep(-0.10, 0.25, fh + 0.05)) * 0.55, 7.0, fh * 0.8));
    return r;
}
/** シャベル。先が +x */
vec3 shovel(vec3 q)
{
    vec3 r = vec3(cylX(q - vec3(-0.55, 0.0, 0.0), 0.070, 1.0), 15.0, 0.0); r = U(r, vec3(cap(q, vec3(-1.56, -0.22, 0.0), vec3(-1.56, 0.22, 0.0), 0.085, 0.085), 15.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-1.42, 0.0, 0.0), 0.095, 0.07), 14.0, 0.0));
    float w = 0.40 * sqrt(clamp((1.52 - q.x) / 0.62, 0.0, 1.0)), z = q.z - 0.55 * q.y * q.y - 0.10 * (q.x - 0.5); r = U(r, vec3(max(max(abs(q.y) - w, 0.52 - q.x), abs(z) - 0.030) * 0.65, q.x > 1.22 - 0.8 * q.y * q.y ? 1.0 : 14.0, 0.0));
    return U(r, vec3(cap(q, vec3(0.36, 0.0, -0.01), vec3(0.95, 0.0, 0.02), 0.105, 0.035), 14.0, 0.0));
}
/** 大がま。柄がたて、刃が左へ */
vec3 scythe(vec3 q)
{
    vec3 r = vec3(cap(q, vec3(0.62, -1.75, 0.0), vec3(0.78, 0.30, 0.0), 0.070, 0.060), 13.0, 0.0); vec2 p = q.xy; float a = length(p - vec2(0.10, -0.83)) - 1.03, b = 1.07 - length(p - vec2(-0.02, -1.14)), d = max(max(a, b), p.x - 0.92);
    r = U(r, vec3(max(d, abs(q.z) - 0.035 - 0.02 * clamp(-a * 6.0, 0.0, 1.0)) * 0.7, b > -0.07 ? 1.0 : 14.0, 0.0)); r = U(r, vec3(cap(q, vec3(0.70, -0.14, 0.0), vec3(0.79, 0.12, 0.0), 0.125, 0.115), 2.0, 0.0));
    return U(r, vec3(max(cap(q, vec3(0.665, -1.15, 0.0), vec3(0.69, -0.80, 0.0), 0.095, 0.095), -0.01 * sin(q.y * 50.0)), 4.0, 0.0));
}
/** つり鐘 */
vec3 bell(vec3 q)
{
    float R = length(q.xz), w = 0.34 + 0.32 * smoothstep(0.05, -0.62, q.y) * smoothstep(0.05, -0.62, q.y), d = max(max(R - w, -(max(R - w + 0.07, -0.50 - q.y))), -0.60 - q.y); d = max(d, length(vec3(q.x, max(q.y - 0.22, 0.0) * 1.15, q.z)) - 0.36 - 0.4 * smoothstep(0.22, -0.2, q.y));
    vec3 r = vec3(d * 0.7, 2.0, 0.0); r = U(r, vec3(length(vec2(R - 0.655, q.y + 0.58)) - 0.060, 2.0, 0.0)); r = U(r, vec3(max(abs(R - w) - 0.022, abs(q.y + 0.14) - 0.045) * 0.8, 28.0, 0.0));
    r = U(r, vec3(torus(q - vec3(0.0, 0.64, 0.0), 0.13, 0.045), 14.0, 0.0)); r = U(r, vec3(length(q - vec3(0.10, -0.72, 0.0)) - 0.13, 14.0, 0.0)); return U(r, vec3(cap(q, vec3(0.0, -0.3, 0.0), vec3(0.10, -0.72, 0.0), 0.035, 0.035), 14.0, 0.0));
}
/** 墓石。しずくの形の彫りこみ */
vec3 tomb(vec3 q)
{
    vec2 p = q.xy; float a = p.y > 0.22 ? length(p - vec2(0.0, 0.22)) - 0.52 : abs(p.x) - 0.52, d = max(max(a, -0.72 - p.y), abs(q.z) - 0.15) - 0.02 + 0.03 * n3(q * 5.0); float e = abs(a + 0.10) - 0.018; if (q.z < 0.0) d += 0.025 * smoothstep(0.02, -0.01, e);
    vec3 r = vec3(d * 0.75, 5.2, 0.35 * n3(q * 3.0)); vec2 k = p - vec2(0.0, 0.10); float s = k.y < 0.0 ? length(k) - 0.17 : abs(k.x) - 0.17 * (1.0 - k.y / 0.36); s = max(s, k.y - 0.36); r = U(r, vec3(max(s, abs(q.z + 0.16) - 0.022) * 0.8, 9.0, 0.0));
    r = U(r, vec3(box(q - vec3(0.0, -0.80, 0.0), vec3(0.70, 0.10, 0.28)) - 0.02 + 0.03 * n3(q * 5.0), 5.2, 0.2)); return U(r, vec3(max(d - 0.018, 0.42 - n3(q * 4.0 + 7.0) + 0.75 * (q.y + 0.75)) * 0.5, 31.0, 0.0));
}
/** 癒しの杖。飾りが +x の先 */
vec3 staff(vec3 q)
{
    vec3 r = vec3(cap(q, vec3(-2.1, 0.0, 0.0), vec3(0.52, 0.0, 0.0), 0.060, 0.075), 29.0, 0.0); r = U(r, vec3(cylX(q - vec3(0.44, 0.0, 0.0), 0.115, 0.05), 2.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-0.35, 0.0, 0.0), 0.085 + 0.010 * sin(q.x * 46.0 + q.y * 9.0), 0.26) * 0.8, 28.0, 0.0));
    vec3 h = q - vec3(0.98, 0.0, 0.0); float a = atan(h.y, h.x), w = 0.075 * smoothstep(0.25, 1.2, abs(a)); r = U(r, vec3(max(length(vec2(length(h.xy) - 0.42, h.z)) - w, 0.30 - abs(a)) * 0.8, 2.0, 0.0)); r = U(r, vec3(length(h) - 0.225, 27.0, 0.0));
    vec3 k = vec3(h.x, abs(h.y), h.z); r = U(r, vec3(length(k - vec3(0.41, 0.17, 0.0)) - 0.065, 2.0, 0.0)); return U(r, vec3(cap(k, vec3(-0.10, 0.44, 0.0), vec3(-0.24, 0.66, 0.0), 0.05, 0.012), 2.0, 0.0));
}
/** 巻いた包帯。はしが右へのびる */
vec3 bandage(vec3 q)
{
    float R = length(q.xy), sp = abs(fract(R * 8.5 - atan(q.y, q.x) / 6.28318) - 0.5); vec3 r = vec3(max(R - 0.52 - 0.012 * sin(q.z * 40.0), abs(q.z) - 0.34 + 0.035 * smoothstep(0.30, 0.45, sp)) * 0.8, 29.0, 0.0);
    float y = q.y + 0.50 + 0.13 * sin(max(q.x, 0.0) * 3.4) * smoothstep(0.0, 0.5, q.x) - 0.05 * q.x; return U(r, vec3(max(max(abs(y) - 0.028, abs(q.z) - 0.34), max(-0.05 - q.x, q.x - 1.60 - 0.04 * sin(q.z * 30.0))) * 0.7, 29.0, 0.0));
}
/** たて琴 */
vec3 lyre(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float d = cap(p, vec3(0.20, -0.62, 0.0), vec3(0.60, -0.18, 0.0), 0.13, 0.10); d = smin(d, cap(p, vec3(0.60, -0.18, 0.0), vec3(0.50, 0.42, 0.0), 0.10, 0.075), 0.08); d = smin(d, cap(p, vec3(0.50, 0.42, 0.0), vec3(0.74, 0.86, 0.0), 0.075, 0.055), 0.06); d = min(d, length(p - vec3(0.80, 0.84, 0.0)) - 0.10);
    vec3 r = vec3(d, 2.0, 0.0); r = U(r, vec3(cap(p, vec3(0.0, 0.56, -0.02), vec3(0.66, 0.56, -0.02), 0.060, 0.060), 15.0, 0.0)); r = U(r, vec3(ell(q - vec3(0.0, -0.66, 0.0), vec3(0.42, 0.26, 0.19)), 28.0, 0.0)); r = U(r, vec3(max(abs(length(q.xy - vec2(0.0, -0.66)) - 0.12) - 0.03, abs(q.z + 0.18) - 0.03), 2.0, 0.0));
    float x = clamp(floor(q.x / 0.15 + 0.5), -2.0, 2.0) * 0.15; return U(r, vec3(cap(q, vec3(x * 0.7, -0.55, -0.20), vec3(x, 0.56, -0.08), 0.019, 0.019), 29.0, 0.0));
}
/** 葉。つけ根が原点、先が +x（長さ約1.05） */
vec3 leaf(vec3 q)
{
    float z = q.z + 0.20 * q.y * q.y * 3.0 - 0.10 * sin(q.x * 3.0), y = abs(q.y), d = length(vec2(q.x - 0.54, y + 0.34)) - 0.62, v = min(y, abs(fract(q.x * 5.0 - y * 3.4) - 0.5) * 0.18);
    vec3 r = vec3(max(d, abs(z) - 0.022) * 0.6, 31.0, smoothstep(0.035, 0.01, v)); return U(r, vec3(cap(q, vec3(-0.22, -0.04, 0.0), vec3(0.10, 0.0, 0.0), 0.028, 0.030), 31.0, 0.0));
}
/** ふた葉の芽と、土 */
vec3 sprout(vec3 q)
{
    vec3 r = vec3(min(cap(q, vec3(0.05, -0.72, 0.0), vec3(-0.03, -0.25, 0.0), 0.050, 0.045), cap(q, vec3(-0.03, -0.25, 0.0), vec3(0.02, 0.10, 0.0), 0.045, 0.040)), 31.0, 0.0); vec3 a = q - vec3(0.02, 0.10, 0.0); vec3 b = vec3(-a.x, a.yz); a.xy = rot(0.62) * a.xy; b.xy = rot(0.42) * b.xy; r = U(r, leaf(a * 1.05) / vec3(1.05, 1.0, 1.0)); r = U(r, leaf(b * 1.25) / vec3(1.25, 1.0, 1.0));
    return U(r, vec3((ell(q - vec3(0.0, -0.86, 0.0), vec3(0.68, 0.24, 0.42)) + 0.05 * n3(q * 7.0)) * 0.8, 15.0, 0.0));
}
/** じゅず。大きい玉とふさが下 */
vec3 beads(vec3 q)
{
    vec2 p = q.xy * vec2(1.0, 0.86); float n = 18.0, a = atan(p.x, p.y) / 6.28318 * n, k = (floor(a) + 0.5) / n * 6.28318, f = mod(floor(a), 3.0); vec3 c = vec3(sin(k), cos(k), 0.0) * 0.76; c.y /= 0.86; vec3 r = vec3((length(q - c) - 0.128) * 0.9, f < 0.5 ? 28.0 : 15.0, 0.0);
    r = U(r, vec3(length(q - vec3(0.0, -0.94, -0.06)) - 0.19, 27.0, 0.0)); r = U(r, vec3(cyl(q - vec3(0.0, -1.16, -0.06), 0.09, 0.05), 2.0, 0.0)); vec3 t = q; t.x = abs(t.x); return U(r, vec3(min(cap(t, vec3(0.0, -1.2, -0.06), vec3(0.0, -1.62, -0.06), 0.05, 0.065), cap(t, vec3(0.03, -1.2, -0.06), vec3(0.13, -1.58, -0.06), 0.045, 0.06)), 28.0, 0.0));
}
/** 光の輪。上から見たかたむき */
vec3 halo(vec3 q) { return vec3(length(vec2(length(q.xz) - 0.78, q.y)) - 0.050, 10.0, 0.0); }
/** 閉じた本。m＝表紙の材質 */
vec3 tome(vec3 q, float m)
{
    vec3 r = vec3(max(box(q, vec3(0.60, 0.80, 0.15)), -(box(q - vec3(0.06, 0.0, 0.0), vec3(0.62, 0.84, 0.105)))) - 0.02, m, 0.0); r = U(r, vec3(box(q - vec3(-0.02, 0.0, 0.0), vec3(0.57, 0.75, 0.10)), 8.0, 0.0)); vec2 c = abs(q.xy) - vec2(0.60, 0.80);
    r = U(r, vec3(max(max(-0.24 - (c.x + c.y), max(c.x, c.y) - 0.03), abs(abs(q.z) - 0.16) - 0.035) * 0.8, 2.0, 0.0)); r = U(r, vec3(max(abs(length(q.xy * vec2(0.72, 1.0)) - 0.31) - 0.035, abs(q.z + 0.18) - 0.03) * 0.8, 2.0, 0.0)); r = U(r, vec3(box(q - vec3(0.60, 0.0, 0.0), vec3(0.06, 0.10, 0.20)) - 0.01, 2.0, 0.0));
    return U(r, vec3(max(cylX((q - vec3(-0.60, 0.0, 0.0)).yxz, 0.17, 0.80), abs(fract(q.y * 2.4) - 0.5) < 0.08 ? 0.03 : 0.0), m, 0.0));
}
/** 開いた本。m＝表紙の材質 */
vec3 openbook(vec3 q, float m)
{
    float x = abs(q.x), z = q.z + 0.20 * sqrt(clamp(x, 0.0, 1.0)) - 0.24 * x + 0.06 * x * x; vec3 r = vec3(max(max(x - 1.06, abs(q.y) - 0.74), abs(z - 0.12) - 0.035) * 0.7, m, 0.0); r = U(r, vec3(max(max(x - 0.97, abs(q.y) - 0.66), abs(z - 0.02) - 0.075) * 0.7, 8.2, 99.0));
    if (r.y > 8.1 && r.y < 8.3 && x > 0.12 && x < 0.86 && abs(q.y) < 0.52) r.z = q.x * 9.0 + 20.0; return U(r, vec3(cap(q, vec3(0.05, 0.60, -0.10), vec3(0.14, -0.98, -0.16), 0.045, 0.050), 28.0, 0.0));
}
/** 注射器。針が +x。m＝中の薬 */
vec3 syringe(vec3 q, float m)
{
    float R = length(q.yz); vec3 r = vec3(max(R - 0.235, abs(q.x - 0.05) - 0.55), q.x < 0.40 + 0.03 * sin(q.y * 20.0) && q.x > -0.16 ? m : 20.0, q.x + q.y); r = U(r, vec3(cap(q, vec3(0.62, 0.0, 0.0), vec3(0.80, 0.0, 0.0), 0.15, 0.07), 2.0, 0.0)); r = U(r, vec3(cap(q, vec3(0.78, 0.0, 0.0), vec3(1.62, 0.0, 0.0), 0.052, 0.012), 1.0, 0.0));
    r = U(r, vec3(max(R - 0.27, abs(q.x - 0.60) - 0.05), 2.0, 0.0)); r = U(r, vec3(box(q - vec3(-0.52, 0.0, 0.0), vec3(0.045, 0.42, 0.12)) - 0.02, 2.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-0.85, 0.0, 0.0), 0.065, 0.42), 14.0, 0.0)); r = U(r, vec3(cylX(q - vec3(-1.28, 0.0, 0.0), 0.26, 0.045) - 0.015, 2.0, 0.0));
    return U(r, vec3(max(R - 0.243, abs(abs(q.x - 0.12) - 0.13) - 0.012), 13.0, 0.0));
}
/** 木の笛。吹き口が −x。青緑の布つき */
vec3 flute(vec3 q)
{
    float R = length(q.yz); vec3 r = vec3(max(R - 0.115 - 0.02 * smoothstep(1.1, 1.4, abs(q.x)), abs(q.x) - 1.42), 15.0, 0.0); float k = clamp(floor((q.x - 0.10) / 0.24 + 0.5), 0.0, 4.0) * 0.24 + 0.10; r = U(r, vec3(length((q - vec3(k, 0.0, -0.10)) * vec3(1.0, 1.0, 1.4)) - 0.052, 9.0, 0.0)); r = U(r, vec3(length((q - vec3(-1.05, 0.0, -0.10)) * vec3(0.8, 1.0, 1.4)) - 0.062, 9.0, 0.0));
    r = U(r, vec3(max(R - 0.140, min(abs(q.x + 0.62) - 0.05, abs(abs(q.x) - 1.34) - 0.045)), 2.0, 0.0)); float t = clamp((-0.10 - q.y) / 0.95, 0.0, 1.0), x = q.x + 0.38 + 0.16 * sin(t * 5.0) - 0.35 * t; r = U(r, vec3(max(R - 0.150 - 0.01 * sin(q.x * 60.0), abs(q.x + 0.38) - 0.10), 28.0, 0.0));
    return U(r, vec3(max(max(abs(x) - 0.07 - 0.12 * t, abs(q.z + 0.10 + 0.05 * sin(x * 22.0)) - 0.020), max(q.y + 0.08, -1.05 - q.y + 0.3 * x)) * 0.55, 28.0, 0.0));
}
/** 骨の笛。ひもつき */
vec3 whistle(vec3 q)
{
    vec3 p = q; p.y += 0.16 * p.x * p.x; vec3 r = vec3(smin(cap(p, vec3(-0.72, 0.0, 0.0), vec3(0.70, 0.0, 0.0), 0.15, 0.21), length(vec3(p.x - 0.78, abs(p.y) - 0.12, p.z)) - 0.17, 0.08), 8.0, 0.0); r = U(r, vec3(box(p - vec3(-0.34, 0.12, -0.12), vec3(0.10, 0.06, 0.07)), 9.0, 0.0)); r = U(r, vec3(length((p - vec3(0.10, 0.03, -0.17)) * vec3(1.0, 1.0, 1.3)) - 0.055, 9.0, 0.0)); r = U(r, vec3(length((p - vec3(0.36, 0.03, -0.18)) * vec3(1.0, 1.0, 1.3)) - 0.055, 9.0, 0.0));
    r = U(r, vec3(max(length(p.yz) - 0.195, abs(p.x + 0.62) - 0.06), 28.0, 0.0)); vec3 c = q - vec3(0.10, 0.50, 0.12); return U(r, vec3(length(vec2(length(c.xy * vec2(0.72, 1.0)) - 0.52, c.z)) - 0.038, 4.0, 0.0));
}
/** 狼の顔。k＝0 で子狼、1 で口を開けてほえる大人 */
vec3 wolf(vec3 q, float k)
{
    vec3 p = vec3(abs(q.x), q.yz); float fur = 0.045 * (n3(q * vec3(9.0, 5.0, 9.0)) - 0.5), d = ell(q - vec3(0.0, 0.05, 0.0), vec3(0.50, 0.46, 0.42)); d = smin(d, cap(p, vec3(0.28, -0.10, 0.05), vec3(0.66, -0.34 + 0.06 * sin(p.x * 30.0), 0.12), 0.24, 0.03), 0.12); d = smin(d, cap(p, vec3(0.20, -0.25, 0.05), vec3(0.40, -0.62, 0.10), 0.22, 0.03), 0.10);
    float ear = max(cap(p, vec3(0.31, 0.32, 0.02), vec3(0.47, 0.88, 0.05), 0.20, 0.015), -(cap(p, vec3(0.32, 0.36, -0.16), vec3(0.455, 0.76, -0.10), 0.12, 0.01))); vec3 r = vec3((min(d, ear) + fur) * 0.75, 32.0, 0.0); r = U(r, vec3(cap(p, vec3(0.31, 0.34, -0.02), vec3(0.45, 0.72, 0.0), 0.12, 0.01) * 0.8, 12.0, 0.2));
    float L = mix(0.60, 0.74, k), up = mix(-0.13, -0.02, k); float m = cap(q, vec3(0.0, up, -0.28), vec3(0.0, up - 0.06, -L), 0.215, 0.135); m = smin(m, length(p - vec3(0.27, -0.12, -0.24)) - 0.17, 0.08); r = U(r, vec3((m + fur * 0.5) * 0.8, 8.0, 0.0)); r = U(r, vec3(ell(q - vec3(0.0, up + 0.05, -L - 0.10), vec3(0.095, 0.070, 0.07)), 13.0, 0.0));
    if (k > 0.5) { r = U(r, vec3(cap(q, vec3(0.0, -0.34, -0.20), vec3(0.0, -0.56, -0.54), 0.17, 0.085) * 0.8, 32.0, 0.0)); r = U(r, vec3(ell(q - vec3(0.0, -0.28, -0.42), vec3(0.165, 0.17, 0.25)), 9.0, 0.0)); r = U(r, vec3(cap(q, vec3(0.0, -0.36, -0.42), vec3(0.0, -0.44, -0.68), 0.080, 0.060), 16.0, 0.0)); r = U(r, vec3(min(cap(p, vec3(0.105, -0.13, -0.70), vec3(0.11, -0.34, -0.74), 0.045, 0.004), cap(p, vec3(0.080, -0.50, -0.58), vec3(0.09, -0.33, -0.64), 0.036, 0.004)), 29.0, 0.0)); }
    else r = U(r, vec3(cap(p, vec3(0.0, -0.26, -0.70), vec3(0.09, -0.30, -0.64), 0.016, 0.012), 9.0, 0.0));
    vec3 e = p - vec3(0.215, 0.13, -0.345); if (k > 0.3) { e.xy = rot(0.42) * e.xy; r = U(r, vec3((ell(e - vec3(0.02, 0.075, 0.0), vec3(0.17, 0.055, 0.09)) + fur) * 0.8, r.y == 13.0 ? 13.0 : 32.0, 0.0)); } r = U(r, vec3(ell(e, k > 0.3 ? vec3(0.110, 0.052, 0.075) : vec3(0.085, 0.105, 0.07)), k > 0.3 ? 10.0 : 13.0, 0.0)); if (k > 0.3) r = U(r, vec3(ell(e - vec3(-0.02, 0.0, -0.05), vec3(0.028, 0.045, 0.035)), 9.0, 0.0)); if (k < 0.3) r = U(r, vec3(length(q - vec3(sign(q.x) * 0.215 - 0.03, 0.165, -0.415)) - 0.030, 10.0, 0.0)); return r;
}
/** 羽を広げた鷲（正面） */
vec3 eagle(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); p.z += 0.10 * p.x; float w = 9.0; for (int i = 0; i < 9; i++) { float t = float(i) / 8.0, a = mix(-1.75, 0.22, t * t * 0.55 + t * 0.45), L = mix(0.62, 0.98, t); vec3 s = vec3(mix(0.14, 0.90, t), mix(0.12, 0.44, t) + 0.10 * sin(3.14 * t), 0.02 * float(i)); vec3 e = p - s; e.xy = rot(a) * e.xy; float f = max(length(vec2(max(abs(e.x - L * 0.5) - L * 0.42, 0.0), e.y)) - 0.112 + 0.045 * smoothstep(L * 0.6, L, e.x), abs(e.z) - 0.022); w = min(w, f); }
    vec3 r = vec3(w * 0.75, 33.0, 0.0); r = U(r, vec3((min(cap(p, vec3(0.10, 0.12, -0.03), vec3(0.50, 0.42, -0.04), 0.19, 0.17), cap(p, vec3(0.50, 0.42, -0.04), vec3(0.98, 0.48, 0.0), 0.17, 0.10)) + 0.03 * n3(q * 9.0)) * 0.7, 33.0, 0.0)); float tl = 9.0; for (int i = 0; i < 3; i++) tl = min(tl, max(cap(p, vec3(0.03, -0.35, 0.05), vec3(0.03 + 0.14 * float(i), -0.98 + 0.05 * float(i), 0.05 + 0.02 * float(i)), 0.06, 0.095), abs(p.z - 0.05 - 0.02 * float(i)) - 0.03)); r = U(r, vec3(tl * 0.8, 8.0, 0.0));
    r = U(r, vec3((ell(q - vec3(0.0, -0.02, -0.02), vec3(0.235, 0.46, 0.21)) + 0.03 * n3(q * 10.0)) * 0.8, 33.0, 0.0)); r = U(r, vec3((smin(length(q - vec3(0.0, 0.50, -0.08)) - 0.185, ell(q - vec3(0.0, 0.33, -0.05), vec3(0.19, 0.16, 0.17)), 0.08) + 0.02 * n3(q * 12.0)) * 0.8, 8.0, 0.0)); r = U(r, vec3(min(cap(q, vec3(0.0, 0.50, -0.22), vec3(0.0, 0.45, -0.38), 0.075, 0.055), cap(q, vec3(0.0, 0.45, -0.38), vec3(0.0, 0.33, -0.39), 0.055, 0.005)), 2.0, 0.0));
    vec3 e = p - vec3(0.095, 0.545, -0.225); e.xy = rot(0.5) * e.xy; r = U(r, vec3(ell(e, vec3(0.050, 0.024, 0.03)), 9.0, 0.0)); float t = cap(p, vec3(0.13, -0.36, -0.05), vec3(0.17, -0.58, -0.12), 0.075, 0.045); for (int i = 0; i < 3; i++) t = min(t, cap(p, vec3(0.17, -0.58, -0.12), vec3(0.07 + 0.10 * float(i), -0.76, -0.20), 0.040, 0.008)); return U(r, vec3(t, 2.0, 0.0));
}
/** 亀。頭が右 */
vec3 turtle(vec3 q)
{
    vec3 c = q - vec3(-0.06, -0.10, 0.0); float s = max(ell(c, vec3(0.80, 0.66, 0.66)), -c.y - 0.02); vec2 h = vec2(atan(c.x, -c.z) * 1.25, c.y * 2.6); h.x += 0.5 * mod(floor(h.y), 2.0); vec2 f = abs(fract(h) - 0.5); float g = smoothstep(0.40, 0.47, max(f.x, f.y)); vec3 r = vec3((s + 0.030 * g) * 0.75, 28.0, g); r = U(r, vec3(max(abs(length(c.xz * vec2(1.0, 1.21)) - 0.80) - 0.075, abs(c.y + 0.01) - 0.055) * 0.8 - 0.02, 2.0, 0.0));
    float b = smin(cap(q, vec3(0.62, -0.18, -0.05), vec3(0.98, 0.12, -0.12), 0.16, 0.14), ell(q - vec3(1.08, 0.18, -0.14), vec3(0.235, 0.185, 0.185)), 0.08); vec3 l = q; l.x = abs(q.x + 0.06); l.z = abs(q.z) - 0.30; b = min(b, cap(l, vec3(0.45, -0.16, 0.0), vec3(0.60, -0.56, 0.05), 0.19, 0.15)); b = min(b, cap(q, vec3(-0.78, -0.16, 0.0), vec3(-1.10, -0.26, 0.0), 0.10, 0.015)); r = U(r, vec3((b + 0.015 * n3(q * 13.0)) * 0.85, 31.0, 0.0));
    r = U(r, vec3(length(q - vec3(1.13, 0.23, -0.305)) - 0.045, 13.0, 0.0)); return U(r, vec3(cap(q, vec3(1.16, 0.09, -0.29), vec3(1.29, 0.12, -0.19), 0.012, 0.010), 9.0, 0.0));
}
/** 小鳥。くちばしが右 */
vec3 chick(vec3 q)
{
    float n = 0.03 * n3(q * 9.0), b = smin(ell(q - vec3(-0.08, -0.10, 0.0), vec3(0.50, 0.42, 0.40)), length(q - vec3(0.30, 0.32, 0.0)) - 0.30, 0.16); vec3 r = vec3((b + n) * 0.8, 29.0, 0.0); float t = 9.0; for (int i = 0; i < 3; i++) t = min(t, max(cap(q, vec3(-0.45, -0.08, 0.0), vec3(-1.05, 0.12 - 0.13 * float(i), 0.0), 0.08, 0.055), abs(q.z - 0.03 * float(i)) - 0.035)); r = U(r, vec3(t * 0.8, 28.0, 0.0));
    vec3 w = q - vec3(-0.10, -0.06, -0.36); w.xy = rot(-0.30) * w.xy; float g = 9.0; for (int i = 0; i < 4; i++) g = min(g, ell(w - vec3(-0.10 - 0.09 * float(i), 0.10 - 0.10 * float(i), -0.02 * float(i)), vec3(0.34, 0.10, 0.07))); r = U(r, vec3(g * 0.8, 28.0, 0.0)); r = U(r, vec3(length(q - vec3(0.38, 0.36, -0.27)) - 0.055, 13.0, 0.0)); r = U(r, vec3(length(q - vec3(0.365, 0.385, -0.325)) - 0.018, 10.0, 0.0));
    r = U(r, vec3(cap(q, vec3(0.55, 0.30, -0.05), vec3(0.78, 0.26, -0.07), 0.085, 0.010), 2.0, 0.0)); vec3 f = vec3(abs(q.x + 0.05) - 0.12, q.yz); return U(r, vec3(cap(f, vec3(0.0, -0.45, -0.05), vec3(0.02, -0.68, -0.08), 0.030, 0.030), 2.0, 0.0));
}
/** 蛇。頭が左（−x）。とぐろから、首をもたげる。t＝待っている動き（−1〜1）、go＝かみつく姿（0〜1）。カードの絵と、召喚獣の霊（tools/summon-art）の両方で使う */
vec3 snake(vec3 q, float t, float go)
{
    float y = 0.03 * t, sc = 0.011 * sin(q.x * 38.0 + q.y * 20.0) * sin(q.y * 42.0 - q.z * 34.0); vec3 c = q - vec3(0.20, -0.64, 0.0);
    float d = length(vec2(length(c.xz * vec2(1.0, 1.2)) - 0.54, c.y)) - 0.19; c -= vec3(0.02, 0.29, 0.0); d = min(d, length(vec2(length(c.xz * vec2(1.0, 1.2)) - 0.36, c.y)) - 0.165);      // とぐろ2段
    vec2 h = mix(vec2(-0.42 - 0.04 * t, 0.62 + y * 1.6), vec2(-1.02, 0.36), go), a = vec2(0.36, -0.22), b = mix(vec2(0.40 + 0.06 * t, 0.18 + y * 0.5), vec2(0.02, 0.24), go), e = mix(vec2(0.10, 0.54 + y), vec2(-0.52, 0.40), go);
    float k = smin(cap(q, vec3(a, -0.10), vec3(b, 0.0), 0.175, 0.16), cap(q, vec3(b, 0.0), vec3(e, 0.0), 0.16, 0.145), 0.12); k = smin(k, cap(q, vec3(e, 0.0), vec3(h + vec2(0.14, 0.0), 0.0), 0.145, 0.125), 0.10); d = smin(d, k, 0.07);
    vec3 r = vec3((d + sc) * 0.7, 33.0, 0.0);
    float bl = smin(cap(q, vec3(a - vec2(0.09, 0.0), -0.17), vec3(b - vec2(0.09, 0.02), -0.05), 0.13, 0.12), cap(q, vec3(b - vec2(0.09, 0.02), -0.05), vec3(e - vec2(0.05, 0.08), -0.04), 0.12, 0.11), 0.10); r = U(r, vec3((bl + 0.012 * sin(q.y * 52.0 + q.x * 12.0)) * 0.7, 8.0, 0.0));      // 腹
    r = U(r, vec3((smin(cap(q, vec3(0.66, -0.72, -0.10), vec3(1.06, -0.66, -0.12), 0.14, 0.085), cap(q, vec3(1.06, -0.66, -0.12), vec3(1.26 + 0.05 * t, -0.26 + 0.04 * t, -0.10), 0.085, 0.012), 0.08) + sc) * 0.7, 33.0, 0.0));      // しっぽ
    vec3 g = q - vec3(h, 0.0); g.xz = rot(0.50) * g.xz; g.xy = rot(0.10 - 0.05 * t + 0.18 * go) * g.xy; g /= 1.35; vec3 r0 = r; r = vec3(99.0, 0.0, 0.0); vec3 p = vec3(g.xy, abs(g.z));
    r = U(r, vec3((smin(ell(g, vec3(0.27, 0.175, 0.225)), ell(g - vec3(-0.25, -0.02, 0.0), vec3(0.215, 0.105, 0.155)), 0.08) + sc * 0.5) * 0.8, 33.0, 0.0));
    vec3 j = g - vec3(0.02, -0.10, 0.0); j.xy = rot(-0.10 - 0.55 * go) * j.xy; r = U(r, vec3(ell(j - vec3(-0.20, -0.03, 0.0), vec3(0.235, 0.060, 0.145)) * 0.8, 8.0, 0.0)); r = U(r, vec3(ell(j - vec3(-0.19, 0.012, 0.0), vec3(0.20, 0.035, 0.115)), 12.0, 0.0));
    r = U(r, vec3(ell(p - vec3(-0.150, 0.075, 0.170), vec3(0.070, 0.058, 0.045)), 10.0, 0.0)); r = U(r, vec3(ell(p - vec3(-0.170, 0.075, 0.208), vec3(0.016, 0.046, 0.018)), 13.0, 0.0));
    r = U(r, vec3(cap(p, vec3(-0.36, -0.06, 0.085), vec3(-0.385, -0.13 - 0.12 * go, 0.080), 0.030, 0.006), 8.0, 0.0));                                          // きば
    vec3 u = g - vec3(-0.42, -0.095 - 0.03 * go, 0.0); r = U(r, vec3(cap(u, vec3(0.10, 0.0, 0.0), vec3(-0.17, -0.01, 0.0), 0.017, 0.013), 16.0, 0.0)); r = U(r, vec3(min(cap(u, vec3(-0.17, -0.01, 0.0), vec3(-0.27, 0.045, 0.0), 0.013, 0.005), cap(u, vec3(-0.17, -0.01, 0.0), vec3(-0.27, -0.06, 0.0), 0.013, 0.005)), 16.0, 0.0)); r.x *= 1.35; return U(r0, r);
}
/** 右を向いた蛇（カードの絵は、右の敵へ向ける） */
vec3 snakeR(vec3 q, float t, float go) { return snake(vec3(-q.x, q.yz), t, go); }
/** 枝 */
vec3 branch(vec3 q) { q.y += 0.06 * sin(q.x * 3.0) + 0.02 * n3(q * 6.0); vec3 r = vec3(cap(q, vec3(-1.9, 0.0, 0.0), vec3(1.5, 0.10, 0.0), 0.10, 0.045) * 0.8, 15.0, 0.0); r = U(r, vec3(cap(q, vec3(0.55, 0.05, 0.0), vec3(1.05, 0.42, 0.0), 0.05, 0.02), 15.0, 0.0)); vec3 a = q - vec3(1.05, 0.42, 0.0); a.xy = rot(0.5) * a.xy; r = U(r, leaf(a * 2.0) / vec3(2.0, 1.0, 1.0)); a = q - vec3(1.45, 0.08, 0.0); a.xy = rot(-0.35) * a.xy; r = U(r, leaf(a * 2.0) / vec3(2.0, 1.0, 1.0)); a = q - vec3(-1.15, -0.05, 0.0); a.xy = rot(-1.1) * a.xy; return U(r, leaf(a * 2.0) / vec3(2.0, 1.0, 1.0)); }
/** 森の主。角に葉のしげる鹿の顔（正面） */
vec3 stag(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float n = 0.03 * n3(q * vec3(9.0, 5.0, 9.0)), d = smin(ell(q - vec3(0.0, 0.08, 0.0), vec3(0.32, 0.34, 0.32)), cap(q, vec3(0.0, -0.05, -0.14), vec3(0.0, -0.56, -0.36), 0.23, 0.145), 0.14); vec3 r = vec3((d + n) * 0.8, 33.0, 0.0); r = U(r, vec3((ell(q - vec3(0.0, -0.60, -0.36), vec3(0.165, 0.14, 0.16)) + n) * 0.8, 8.0, 0.0)); r = U(r, vec3(ell(q - vec3(0.0, -0.55, -0.50), vec3(0.095, 0.065, 0.06)), 13.0, 0.0));
    vec3 e = p - vec3(0.30, 0.16, 0.05); e.xy = rot(0.10) * e.xy; r = U(r, vec3(ell(e - vec3(0.24, 0.0, 0.0), vec3(0.27, 0.105, 0.07)), 33.0, 0.0)); r = U(r, vec3(ell(e - vec3(0.24, 0.0, -0.05), vec3(0.17, 0.055, 0.05)), 12.0, 0.2)); r = U(r, vec3(ell(p - vec3(0.215, 0.05, -0.235), vec3(0.055, 0.070, 0.05)), 10.0, 0.0)); r = U(r, vec3((ell(q - vec3(0.0, -0.34, 0.20), vec3(0.42, 0.46, 0.22)) + 0.10 * n3(q * vec3(8.0, 4.0, 8.0))) * 0.7, 8.0, 0.0));
    float a = cap(p, vec3(0.13, 0.34, 0.0), vec3(0.36, 0.66, 0.05), 0.075, 0.065); a = smin(a, cap(p, vec3(0.36, 0.66, 0.05), vec3(0.80, 0.86, 0.05), 0.065, 0.055), 0.04); a = smin(a, cap(p, vec3(0.80, 0.86, 0.05), vec3(1.02, 1.28, 0.0), 0.055, 0.012), 0.04); a = smin(a, cap(p, vec3(0.36, 0.66, 0.05), vec3(0.34, 1.12, -0.05), 0.055, 0.012), 0.04); a = smin(a, cap(p, vec3(0.62, 0.78, 0.05), vec3(0.66, 1.26, -0.03), 0.050, 0.012), 0.04); a = smin(a, cap(p, vec3(0.80, 0.86, 0.05), vec3(1.26, 0.92, 0.0), 0.050, 0.012), 0.04); a = smin(a, cap(p, vec3(0.24, 0.48, 0.0), vec3(0.16, 0.80, -0.14), 0.045, 0.010), 0.04); r = U(r, vec3(a * 0.9, 15.0, 0.0));
    float g = 9.0; for (int i = 0; i < 6; i++) { float t = float(i); vec3 c = p - vec3(i < 3 ? 0.38 + 0.22 * t : 0.52 + 0.26 * (t - 3.0), i < 3 ? 0.70 + 0.07 * t : 0.96 + 0.06 * sin(t * 3.0), -0.06); c.xy = rot(0.6 * t + 0.8) * c.xy; g = min(g, ell(c, vec3(0.15, 0.065, 0.04))); } return U(r, vec3(g * 0.8, 31.0, 0.0));
}
/** 獣の前足。肉球が手前、指が上 */
vec3 paw(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float n = 0.03 * n3(q * 9.0), d = smin(ell(q - vec3(0.0, -0.08, 0.0), vec3(0.48, 0.44, 0.24)), cap(q, vec3(0.0, -0.35, 0.08), vec3(0.0, -1.35, 0.15), 0.30, 0.34), 0.14); d = smin(d, ell(p - vec3(0.17, 0.38, 0.0), vec3(0.165, 0.24, 0.19)), 0.05); d = smin(d, ell(p - vec3(0.45, 0.16, 0.02), vec3(0.155, 0.22, 0.18)), 0.05); vec3 r = vec3((d + n) * 0.8, 32.0, 0.0);
    float b = smin(ell(p - vec3(0.13, -0.17, -0.20), vec3(0.17, 0.14, 0.09)), ell(q - vec3(0.0, -0.05, -0.21), vec3(0.17, 0.14, 0.09)), 0.08); b = min(b, ell(p - vec3(0.17, 0.38, -0.155), vec3(0.085, 0.120, 0.07))); b = min(b, ell(p - vec3(0.45, 0.16, -0.135), vec3(0.080, 0.110, 0.07))); r = U(r, vec3(b * 0.85, 12.0, 0.3)); return U(r, vec3(min(cap(p, vec3(0.17, 0.58, -0.05), vec3(0.175, 0.76, -0.10), 0.045, 0.006), cap(p, vec3(0.50, 0.33, -0.03), vec3(0.545, 0.50, -0.08), 0.040, 0.006)), 8.0, 0.0));
}

// ---- 運（Wildcard）の道具 ----
/** さいころの目までの距離（面の中の位置 u、目の数 n） */
float pips(vec2 u, int n)
{
    float e = 0.30, d = 9.0; if (n == 1 || n == 3 || n == 5) d = length(u);
    if (n >= 2) d = min(d, min(length(u - vec2(e)), length(u + vec2(e)))); if (n >= 4) d = min(d, min(length(u - vec2(e, -e)), length(u - vec2(-e, e)))); if (n == 6) d = min(d, length(vec2(abs(u.x) - e, u.y)));
    return d;
}
/** さいころ。n＝手前の目、m＝地の材質（8＝白、2＝金、13＝黒）。向かい合う目は足して7。1の目だけ赤い */
vec3 die(vec3 q, int n, float m)
{
    vec3 a = abs(q); float d = max(box(q, vec3(0.44)) - 0.14, length(q) - 0.90), f; vec2 u; int k, B = n == 3 || n == 4 ? 5 : 3, C = n == 1 || n == 6 ? 5 : 6;
    if (a.x > a.y && a.x > a.z) { u = q.yz; k = q.x > 0.0 ? C : 7 - C; f = a.x; } else if (a.y > a.z) { u = q.xz; k = q.y > 0.0 ? B : 7 - B; f = a.y; } else { u = q.xy; k = q.z < 0.0 ? n : 7 - n; f = a.z; }
    float pd = length(vec2(pips(u, k), f - 0.60)) - (k == 1 ? 0.19 : 0.115); return vec3(max(d, -pd) * 0.85, -pd > d - 0.004 ? (m == 13.0 ? 8.0 : k == 1 ? 11.0 : 9.0) : m, 0.0);
}
/** 斜めに切れたさいころの片方。side＝1で上、−1で下 */
vec3 hdie(vec3 q, int n, float m, float side) { vec3 r = die(q, n, m); float c = side * (q.x * 0.42 - q.y) * 0.92; return c > r.x ? vec3(c, m == 2.0 ? 24.0 : 8.0, 0.0) : r; }
/** コイン。表に四つの丸い葉の印 */
vec3 coin(vec3 q)
{
    float R = length(q.xy), z = abs(q.z), d = max(R - 0.47, z - 0.045); d = min(d, length(max(vec2(abs(R - 0.455) - 0.035, z - 0.070), 0.0)) - 0.014);
    return vec3(min(d, max(length(abs(q.xy) - vec2(0.115)) - 0.100, z - 0.075)) * 0.85, 2.0, 0.0);
}
/** 積んだコイン（m＝2）や、賭けの札（m＝ふちの色）。n＝枚数（8まで） */
vec3 stack(vec3 q, float n, float m)
{
    vec3 r = vec3(99.0, m, 0.0);
    for (int i = 0; i < 8; i++)
    {
        float k = float(i); if (k >= n) break; vec3 p = q - vec3(0.10 * (h1(k * 1.7 + n) - 0.5), k * 0.140, 0.10 * (h1(k * 2.3 + n + 5.0) - 0.5)); float R = length(p.xz), a = atan(p.x, p.z) + h1(k + n) * 6.0, mt = m;
        if (m != 2.0) { if (R > 0.32 && abs(fract(a * 0.9549) - 0.5) < 0.21) mt = 8.0; if (abs(R - 0.24) < 0.035) mt = 8.0; }
        float d = cyl(p, 0.45, 0.050) - 0.014; if (m == 2.0) d = min(d, max(abs(R - 0.42) - 0.035, abs(p.y) - 0.066)); r = U(r, vec3(d * 0.9, mt, 0.0));
    }
    return r;
}
vec3 clover(vec3 q)
{
    float a = atan(q.y, q.x), k = floor(a / 1.5708 + 0.5) * 1.5708; vec2 u = rot(k) * q.xy; float y = abs(u.y), z = q.z + 0.16 * u.x * u.x - 0.30 * y * u.x + 0.10 * y;
    float d = min(length(vec2(u.x - 0.50, y - 0.17)) - 0.225, cap(vec3(u.x, y, 0.0), vec3(0.03, 0.0, 0.0), vec3(0.44, 0.11, 0.0), 0.015, 0.215)), mark = smoothstep(0.035, 0.015, abs(length(vec2(u.x - 0.12, y * 1.15)) - 0.27)), v = smoothstep(0.022, 0.008, y);
    vec3 r = vec3(max(d, abs(z) - 0.028) * 0.55, 31.0, 0.55 * (1.0 - mark) + 0.45 * v); return U(U(r, vec3(cap(q, vec3(0.0, 0.0, 0.04), vec3(0.20, -0.52, 0.08), 0.040, 0.036), 31.0, 0.5)), vec3(cap(q, vec3(0.20, -0.52, 0.08), vec3(0.46, -0.86, 0.02), 0.036, 0.055), 31.0, 0.5));
}
/** トランプの印。0＝スペード 1＝ハート 2＝ダイヤ 3＝クラブ 5＝四つ葉 */
float suit(vec2 p, int k)
{
    if (k == 2) return (abs(p.x) * 1.35 + abs(p.y) - 0.25) * 0.58; if (k == 5) return min(length(abs(p) - vec2(0.105)) - 0.100, cap(vec3(p, 0.0), vec3(0.0), vec3(0.10, -0.27, 0.0), 0.018, 0.028));
    vec2 q = vec2(abs(p.x), k == 0 ? 0.02 - p.y : p.y); float st = k == 1 ? 9.0 : max(max(q.x - 0.03 - 0.30 * max(-p.y - 0.13, 0.0), p.y), -0.25 - p.y);
    if (k == 3) return min(min(length(p - vec2(0.0, 0.12)) - 0.105, length(q - vec2(0.115, -0.04)) - 0.105), st);
    return min(min(length(q - vec2(0.098, 0.075)) - 0.115, cap(vec3(q, 0.0), vec3(0.055, 0.035, 0.0), vec3(0.0, -0.22, 0.0), 0.135, 0.008)), st);
}
/** トランプ。k＝印（4 は裏） */
vec3 pcard(vec3 q, int k)
{
    float b = box2(q.xy, vec2(0.45, 0.67)) - 0.05, z = abs(q.z + 0.05 * q.y * q.y); vec3 r = vec3(max(b, z - 0.022) * 0.8, 8.0, 0.0);
    if (k == 4) { vec2 u = abs(fract(vec2(q.x + q.y, q.x - q.y) * 2.6) - 0.5) / 3.7; r = U(r, vec3(max(b + 0.075, z - 0.032) * 0.8, 34.0, 0.0)); return U(r, vec3(max(max(min(u.x, u.y) - 0.020, b + 0.095), z - 0.042) * 0.7, 2.0, 0.0)); }
    vec2 p = q.y < 0.0 ? -q.xy : q.xy; float s = min(suit(q.xy / 1.45, k) * 1.45, suit((p - vec2(-0.34, 0.53)) / 0.50, k) * 0.50); return U(r, vec3(max(s, z - 0.036) * 0.7, k == 1 || k == 2 ? 16.0 : k == 5 ? 31.0 : 13.0, 0.0));
}
/** 破れたトランプの片方 */
vec3 torn(vec3 q, int k, float side) { vec3 r = pcard(q, k); float c = side * (0.05 * (abs(fract(q.y * 3.1) - 0.5) * 4.0 - 1.0) + 0.025 * sin(q.y * 23.0) - q.x - 0.25 * q.y) * 0.7; return vec3(max(r.x, c), r.y, 0.0); }
/** つばの広い帽子。上が +y。中は空（ひっくり返すと、手品の帽子になる） */
vec3 hat(vec3 q)
{
    float R = length(q.xz), y = q.y - 0.24 * q.x * q.x + 0.05, w = mix(0.50, 0.43, smoothstep(0.0, 0.65, q.y)), d = max(R - w, max(q.y - 0.66 + 0.14 * exp(-q.z * q.z * 30.0), -0.04 - q.y)) - 0.03; d = min(d, max(R - 0.95, abs(y) - 0.022) - 0.012);
    float in_ = max(R - 0.42, max(q.y - 0.52, -0.40 - q.y)); vec3 r = vec3(max(d, -in_) * 0.75, -in_ > d - 0.01 ? 9.0 : 34.0, 0.0); r = U(r, vec3(max(max(abs(R - 0.53) - 0.025, abs(q.y - 0.13) - 0.075), 0.0 - q.y) * 0.8, 16.0, 0.0));
    return U(r, vec3(max(box(q - vec3(0.0, 0.13, -0.56), vec3(0.11, 0.11, 0.02)), -box2(q.xy - vec2(0.0, 0.13), vec2(0.06))) - 0.012, 2.0, 0.0));
}
/** 道化の帽子。角が2つで、赤と白。先に鈴 */
vec3 jester(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz), a = vec3(0.20, 0.26, 0.0); float d = max(ell(q, vec3(0.55, 0.54, 0.50)), -0.05 - q.y), ra = 0.31, R = length(q.xz * vec2(0.92, 1.0));
    for (int i = 1; i < 7; i++) { float t = float(i) / 6.0; vec3 b = vec3(0.20 + 0.82 * t, 0.26 + 0.66 * sin(t * 2.65), -0.08 * t); float rb = mix(0.31, 0.075, t); d = smin(d, cap(p, a, b, ra, rb), 0.05); a = b; ra = rb; }
    vec3 r = vec3(d * 0.85, q.x < 0.0 ? 16.0 : 29.0, 0.0); vec3 e = p - vec3(1.05, 0.46, -0.08); float s = max(length(e) - 0.145, -max(abs(e.y + 0.04) - 0.018, e.z + 0.02)); r = U(r, vec3(s, 2.0, 0.0));
    float zig = abs(fract(atan(q.x, -q.z) * 1.2732) - 0.5) * 0.26; return U(r, vec3(max(abs(R - 0.535) - 0.035, abs(q.y + 0.05) - 0.055 - zig * 0.7) * 0.7, 2.0, 0.0));
}
/** 笑う道化の面。赤い鼻 */
vec3 clown(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float f = max(ell(q, vec3(0.56, 0.68, 0.42)), q.z - 0.05); f = smin(f, ell(p - vec3(0.32, -0.12, -0.27), vec3(0.17, 0.14, 0.13)), 0.09);
    float eye = max(abs(length(p.xy - vec2(0.225, 0.06)) - 0.115) - 0.036, 0.075 - p.y), mouth = max(length(q.xy - vec2(0.0, -0.13)) - 0.35, 0.395 - length(q.xy - vec2(0.0, 0.10))), pit = max(min(eye, mouth), q.z + 0.02); vec3 r = vec3(max(f, -pit) * 0.75, -pit > f - 0.008 ? 9.0 : 29.0, 0.0);
    r = U(r, vec3(length(q - vec3(0.0, -0.05, -0.47)) - 0.115, 11.0, 0.0)); float k = max((abs(p.x - 0.225) * 1.8 + abs(p.y - 0.33) - 0.10) * 0.45, abs(f) - 0.018); r = U(r, vec3(k, 16.0, 0.0));
    return U(r, vec3(max(max(abs(length(q.xy - vec2(0.0, 0.10)) - 0.415) - 0.030, abs(f) - 0.05), max(q.y + 0.17, abs(q.x) - 0.26)) * 0.7, 16.0, 0.0));
}
vec3 suzu(vec3 q)
{
    float d = length(q) - 0.50, sl = min(max(max(abs(q.y + 0.17) - 0.030, abs(q.x) - 0.25), q.z), length(vec3(abs(q.x) - 0.26, q.y + 0.17, q.z + 0.40)) - 0.085); vec3 r = vec3(max(d, -sl) * 0.85, -sl > d - 0.006 ? 9.0 : 2.0, 0.0); r = U(r, vec3(length(vec2(length(q.xz) - 0.500, q.y)) - 0.042, 2.0, 0.0)); r = U(r, vec3(torus(q - vec3(0.0, 0.58, 0.0), 0.10, 0.040), 2.0, 0.0));
    vec3 p = vec3(abs(q.x), q.y - 0.62, q.z + 0.10), e = p - vec3(0.32, 0.12, 0.0); e.xy = rot(0.35) * e.xy; r = U(r, vec3(max(ell(e, vec3(0.30, 0.17, 0.12)), 0.03 - ell(e, vec3(0.20, 0.08, 0.30))) * 0.8, 16.0, 0.0)); r = U(r, vec3(length(p) - 0.105, 16.0, 0.0));
    vec3 t = p * vec3(1.0, 1.0, 2.4); return U(r, vec3(cap(t, vec3(0.05, -0.04, 0.0), vec3(0.62, -0.36, 0.0), 0.045, 0.10) * 0.45, 16.0, 0.0));
}
vec3 omamori(vec3 q)
{
    vec2 a = vec2(abs(q.x), q.y); float b = max(box2(q.xy + vec2(0.0, 0.14), vec2(0.40, 0.54)) - 0.05, dot(a, vec2(0.7071)) - 0.52), z = abs(q.z) - 0.05 * smoothstep(0.0, -0.25, b); vec3 r = vec3(max(b, z - 0.060) * 0.75, 34.0, 0.0);
    r = U(r, vec3(max(abs(b + 0.065) - 0.016, z - 0.072) * 0.75, 2.0, 0.0)); vec2 c = q.xy + vec2(0.0, 0.20); r = U(r, vec3(max(box2(c, vec2(0.17, 0.27)) - 0.02, z - 0.078) * 0.75, 8.0, 0.0)); r = U(r, vec3(max(suit(c / 0.95, 5) * 0.95, z - 0.095) * 0.7, 31.0, 0.0));
    vec3 k = q - vec3(0.0, 0.40, -0.08); r = U(r, vec3(length(k) - 0.085, 29.0, 0.0)); vec3 e = vec3(abs(k.x), k.yz) - vec3(0.23, 0.16, 0.0); e.xy = rot(0.6) * e.xy; r = U(r, vec3(length(vec2(length(e.xy * vec2(0.72, 1.35)) - 0.155, e.z)) * 0.72 - 0.030, 29.0, 0.0));
    return U(r, vec3(cap(vec3(abs(k.x), k.yz), vec3(0.03, -0.02, 0.0), vec3(0.20, -0.32, -0.06), 0.030, 0.036), 29.0, 0.0));
}
vec3 ema(vec3 q)
{
    float roof = dot(vec2(abs(q.x), q.y), vec2(0.387, 0.922)) - 0.52, d = max(max(abs(q.x) - 0.78, -0.50 - q.y), roof), z = abs(q.z); vec3 r = vec3(max(d, z - 0.045), 15.0, 0.0); r = U(r, vec3(max(max(abs(roof) - 0.048, abs(q.x) - 0.86), z - 0.080), 13.0, 0.0));
    r = U(r, vec3(max(suit((q.xy - vec2(0.0, -0.03)) / 1.45, 5) * 1.45, z - 0.066) * 0.8, 31.0, 0.0)); r = U(r, vec3(length(vec2(length((q.xy - vec2(0.0, 0.76)) * vec2(1.25, 1.0)) - 0.22, q.z)) * 0.8 - 0.032, 16.0, 0.0)); return U(r, vec3(length(q - vec3(0.0, 0.47, -0.07)) - 0.075, 16.0, 0.0));
}
/** 福引きの、回す箱 */
vec3 garapon(vec3 q)
{
    vec2 a = abs(q.xy); float o = max(max(a.x, a.y), (a.x + a.y) * 0.7071) - 0.60, z = abs(q.z); vec3 r = vec3(max(o, z - 0.30), 16.0, 0.0); r = U(r, vec3(max(abs(o + 0.045) - 0.045, z - 0.335), 2.0, 0.0)); r = U(r, vec3(max(length(q.xy) - 0.13, z - 0.42), 2.0, 0.0));
    r = U(r, vec3(cap(q, vec3(0.0, 0.0, -0.44), vec3(0.34, 0.30, -0.44), 0.050, 0.050), 14.0, 0.0)); r = U(r, vec3(cap(q, vec3(0.34, 0.30, -0.44), vec3(0.34, 0.30, -0.70), 0.080, 0.095), 15.0, 0.0));
    r = U(r, vec3(cap(q, vec3(-0.50, -0.30, 0.0), vec3(-0.76, -0.42, 0.0), 0.11, 0.10), 2.0, 0.0)); r = U(r, vec3(cap(vec3(abs(q.x), q.y, z - 0.44), vec3(0.0), vec3(0.44, -0.86, 0.0), 0.058, 0.058), 15.0, 0.0)); return U(r, vec3(box(q - vec3(-0.15, -0.92, 0.0), vec3(0.88, 0.045, 0.52)) - 0.02, 15.0, 0.0));
}
vec3 horseshoe(vec3 q)
{
    vec2 p = vec2(abs(q.x), q.y); float e = p.y < 0.0 ? length(p) - 0.52 : p.x - 0.52 + 0.22 * p.y * p.y, d = max(abs(e) - 0.155 + 0.05 * max(p.y, 0.0), p.y - 0.66), g = max(abs(e) - 0.045, p.y - 0.50), z = abs(q.z);
    float h = 9.0; for (int i = 0; i < 4; i++) { float t = -1.15 + 0.52 * float(i); h = min(h, length(p - (i == 3 ? vec2(0.49, 0.34) : vec2(cos(t), sin(t)) * 0.52)) - 0.034); }
    float c = max(max(d, z - 0.075) - 0.012, -max(g, 0.055 - z)); return vec3(max(c, -h) * 0.8, -h > c - 0.006 ? 9.0 : 1.0, 0.0);
}
vec3 roulette(vec3 q)
{
    float R = length(q.xy), a = atan(q.y, q.x) / 0.392699, k = floor(a + 0.5), y = abs(a - k) * 0.392699 * R, z = q.z; vec3 r = vec3(max(R - 1.0, abs(z) - 0.09), 15.0, 0.0); r = U(r, vec3(length(vec2(R - 0.98, z + 0.06)) - 0.105, 15.0, 0.0));
    float m = k == 0.0 ? 34.0 : mod(k + 16.0, 2.0) < 0.5 ? 11.0 : 13.0; r = U(r, vec3(max(abs(R - 0.70) - 0.145, abs(z) - 0.105), m, 0.0)); r = U(r, vec3(max(max(0.19635 * R - y - 0.012, abs(R - 0.70) - 0.145), abs(z) - 0.140) * 0.8, 2.0, 0.0));
    r = U(r, vec3(min(length(vec2(R - 0.855, z + 0.10)) - 0.036, length(vec2(R - 0.545, z + 0.10)) - 0.036), 2.0, 0.0)); r = U(r, vec3(max(R - 0.54, abs(z) - 0.10 - 0.16 * (1.0 - R / 0.54)) * 0.8, 15.0, 0.0)); r = U(r, vec3(length(q - vec3(0.0, 0.0, -0.30)) - 0.115, 2.0, 0.0));
    vec2 c = abs(rot(0.5) * q.xy); if (c.y > c.x) c = c.yx; r = U(r, vec3(cap(vec3(c, z), vec3(0.0, 0.0, -0.30), vec3(0.34, 0.0, -0.28), 0.032, 0.026), 2.0, 0.0)); r = U(r, vec3(length(vec3(c, z) - vec3(0.35, 0.0, -0.28)) - 0.055, 2.0, 0.0)); return U(r, vec3(length(q - vec3(0.36, 0.60, -0.17)) - 0.080, 8.0, 0.0));
}
/** 豚の貯金箱。鼻が +x */
vec3 pig(vec3 q)
{
    vec3 p = vec3(q.xy, abs(q.z)); float d = ell(q, vec3(0.74, 0.58, 0.56)); d = smin(d, cap(q, vec3(0.58, 0.0, 0.0), vec3(0.86, -0.03, 0.0), 0.24, 0.20), 0.10); d = min(d, max(length(q.yz - vec2(-0.03, 0.0)) - 0.225, abs(q.x - 1.02) - 0.05) - 0.012);
    d = smin(d, cap(p, vec3(0.34, 0.40, 0.26), vec3(0.50, 0.74, 0.36), 0.14, 0.025), 0.05); d = smin(d, cap(vec3(abs(q.x + 0.02), p.yz), vec3(0.38, -0.36, 0.27), vec3(0.42, -0.68, 0.29), 0.15, 0.135), 0.05); vec3 r = vec3(d * 0.85, 35.0, 0.0);
    float pit = min(box(q - vec3(-0.05, 0.60, 0.0), vec3(0.20, 0.10, 0.032)), max(length(vec2(q.y + 0.02, p.z - 0.085)) - 0.045, 0.98 - q.x)); r = vec3(max(r.x, -pit), -pit > r.x - 0.006 ? 9.0 : 35.0, 0.0); r = U(r, vec3(length(p - vec3(0.60, 0.20, 0.32)) - 0.070, 13.0, 0.0));
    vec3 t = q - vec3(-0.80, 0.14, 0.0); return U(r, vec3(length(vec2(length(t.xy) - 0.09, t.z + 0.4 * t.x)) * 0.8 - 0.032, 35.0, 0.0));
}
/** 片手を上げた招き猫。小判は胸の前 */
vec3 maneki(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz), h = p - vec3(0.0, 0.42, -0.04); float d = ell(h, vec3(0.45, 0.37, 0.38)); d = smin(d, cap(h, vec3(0.24, 0.22, 0.02), vec3(0.34, 0.46, 0.04), 0.13, 0.02), 0.04); float b = max(ell(q - vec3(0.0, -0.36, 0.02), vec3(0.50, 0.56, 0.44)), -0.82 - q.y); b = smin(b, ell(p - vec3(0.27, -0.76, -0.30), vec3(0.17, 0.12, 0.18)), 0.04);
    b = smin(b, cap(q, vec3(0.36, -0.16, -0.10), vec3(0.62, 0.34, -0.18), 0.13, 0.12), 0.05); b = smin(b, cap(q, vec3(0.62, 0.34, -0.18), vec3(0.60, 0.52, -0.24), 0.125, 0.13), 0.03); b = smin(b, cap(q, vec3(-0.36, -0.18, -0.20), vec3(-0.16, -0.30, -0.44), 0.12, 0.11), 0.04); d = min(d, b);
    float eye = max(max(abs(length(h.xy - vec2(0.175, 0.0)) - 0.080) - 0.024, 0.02 - h.y), q.z), mo = max(max(abs(length(h.xy - vec2(0.055, -0.115)) - 0.050) - 0.014, h.y + 0.115), q.z), pit = min(eye, mo); vec3 r = vec3(max(d, -pit) * 0.8, -pit > d - 0.008 ? 13.0 : 29.0, 0.0);
    r = U(r, vec3(ell(h - vec3(0.0, -0.075, -0.375), vec3(0.045, 0.032, 0.03)), 16.0, 0.0)); r = U(r, vec3(cap(h, vec3(0.235, 0.20, -0.10), vec3(0.305, 0.36, -0.03), 0.070, 0.014), 35.0, 0.0)); r = U(r, vec3(length(vec2(length(q.xz) - 0.375, q.y - 0.06)) - 0.050, 16.0, 0.0)); r = U(r, vec3(length(q - vec3(0.0, 0.00, -0.44)) - 0.085, 2.0, 0.0));
    vec3 k = q - vec3(0.06, -0.38, -0.53); float e = (length(k.xy * vec2(1.45, 1.0)) - 0.30) * 0.68; r = U(r, vec3(max(e, abs(k.z) - 0.035), 2.0, 0.0)); return U(r, vec3(max(abs(e + 0.035) - 0.018, abs(k.z) - 0.055), 2.0, 0.0));
}
/** がま口の財布 */
vec3 purse(vec3 q)
{
    float a = atan(q.x, q.y + 0.2), d = ell(q - vec3(0.0, -0.24, 0.0), vec3(0.68, 0.50, 0.36)) + 0.014 * sin(a * 16.0) * smoothstep(-0.30, 0.10, q.y), R = length(q.xy - vec2(0.0, 0.02)); d = smin(d, max(R - 0.47, abs(q.z) - 0.16), 0.10); vec3 r = vec3(d * 0.75, 24.0, 0.0);
    r = U(r, vec3(max(length(vec2(R - 0.50, q.z)) - 0.075, -0.02 - q.y), 2.0, 0.0)); r = U(r, vec3(length(vec3(abs(q.x) - 0.52, q.y - 0.0, q.z)) - 0.095, 2.0, 0.0)); r = U(r, vec3(cap(vec3(abs(q.x), q.yz), vec3(0.09, 0.54, 0.0), vec3(0.075, 0.68, 0.0), 0.035, 0.095), 2.0, 0.0));
    return U(r, vec3(max(suit((q.xy + vec2(0.0, 0.26)) / 1.1, 5) * 1.1, abs(d) - 0.030) * 0.7, 31.0, 0.0));
}
vec3 chest(vec3 q)
{
    vec3 p = q - vec3(0.0, -0.32, 0.0); float o = box(p, vec3(0.86, 0.36, 0.50)), b = max(o, -box(p - vec3(0.0, 0.30, 0.0), vec3(0.76, 0.42, 0.40))), z = abs(q.x); vec3 r = vec3(b, 15.0, 0.0); float e = box(p, vec3(0.885, 0.385, 0.525)); r = U(r, vec3(max(max(e, -o), abs(z - 0.56) - 0.075), 2.0, 0.0));
    r = U(r, vec3(max(max(box(p, vec3(0.90, 0.40, 0.54)), 0.27 - p.y), -box(p, vec3(0.78, 0.9, 0.42))), 2.0, 0.0)); r = U(r, vec3(max(box(p - vec3(0.0, 0.16, -0.55), vec3(0.13, 0.16, 0.025)) - 0.012, -min(length(p.xy - vec2(0.0, 0.18)) - 0.040, box2(p.xy - vec2(0.0, 0.11), vec2(0.016, 0.06)))), 2.0, 0.0));
    vec3 l = q - vec3(0.0, 0.06, 0.52); l.yz = rot(-1.25) * l.yz; l.z += 0.50; float R = length(l.yz * vec2(1.05, 1.0)), h = max(max(R - 0.50, -l.y), z - 0.86), hb = max(max(R - 0.525, -l.y - 0.02), abs(z - 0.56) - 0.075); h = max(h, -max(R - 0.42, z - 0.78)); hb = max(hb, 0.43 - R); r = U(r, vec3(h, 15.0, 0.0)); return U(r, vec3(hb, 2.0, 0.0));
}
/** コインの山 */
vec3 heap(vec3 q)
{
    vec3 r = vec3(max(ell(q, vec3(0.86, 0.40, 0.62)), -0.06 - q.y) * 0.8, 2.0, 0.0);
    for (int i = 0; i < 16; i++) { float k = float(i), t = k * 2.39996, R = 0.90 * sqrt((k + 0.3) / 16.0); vec3 c = vec3(R * cos(t), 0.41 * sqrt(max(1.0 - R * R * 1.05, 0.0)) + 0.01, R * sin(t) * 0.72), p = q - c; p.xy = rot(-0.75 * c.x + 0.7 * (h1(k) - 0.5)) * p.xy; p.yz = rot(0.75 * c.z + 0.7 * (h1(k + 40.0) - 0.5)) * p.yz; float d = cyl(p, 0.225, 0.030) - 0.010; d = min(d, max(abs(length(p.xz) - 0.205) - 0.022, abs(p.y) - 0.050)); r = U(r, vec3(d * 0.9, 2.0, 0.0)); }
    return r;
}
/** くじの筒。1本だけ先が赤い */
vec3 lots(vec3 q)
{
    float R = length(q.xz), h = max(max(R - 0.38, -max(R - 0.31, -0.50 - q.y)), max(q.y - 0.12, -0.82 - q.y)); vec3 r = vec3(h * 0.9, 15.0, 0.0); r = U(r, vec3(max(abs(R - 0.385) - 0.025, abs(abs(q.y + 0.35) - 0.38) - 0.050), 16.0, 0.0)); r = U(r, vec3(max(suit((q.xy + vec2(0.0, 0.36)) / 0.95, 5) * 0.95, max(abs(R - 0.38) - 0.022, q.z)) * 0.7, 24.0, 0.0));
    for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472 + 0.35, L = i == 5 ? 0.96 : 0.44 + 0.12 * h1(float(i)); vec3 a = vec3(cos(t) * 0.12, -0.4, sin(t) * 0.12), b = i == 5 ? vec3(0.10, L, -0.16) : vec3(cos(t) * 0.36, L, sin(t) * 0.28); r = U(r, vec3(cap(q, a, b, 0.056, 0.062), 8.0, 0.0)); if (i == 5) r = U(r, vec3(cap(q, mix(a, b, 0.82), b, 0.074, 0.078), 11.0, 0.0)); }
    return r;
}
/** さいころを振る、編んだつぼ。口が下 */
vec3 dcup(vec3 q)
{
    float R = length(q.xz), w = mix(0.62, 0.45, smoothstep(-0.55, 0.55, q.y)), a = atan(q.x, q.z), row = floor(q.y * 8.0), d = max(max(R - w, abs(q.y) - 0.55), -max(R - w + 0.07, q.y - 0.46)) - 0.02 - 0.016 * sin(a * 13.0 + row * 3.14159) * step(R, w + 0.1);
    vec3 r = vec3(d * 0.7, max(R - w + 0.07, q.y - 0.46) < 0.0 ? 9.0 : 15.0, 0.0); return U(r, vec3(min(length(vec2(R - 0.625, q.y + 0.55)), length(vec2(R - 0.45, q.y - 0.55))) - 0.050, 16.0, 0.0));
}
/** ばねの飛び出す箱。頭は別に置く */
vec3 springbox(vec3 q)
{
    vec3 p = q - vec3(0.0, -0.55, 0.0), a = abs(p); float o = box(p, vec3(0.46, 0.40, 0.46)), b = max(o, -box(p - vec3(0.0, 0.2, 0.0), vec3(0.39, 0.5, 0.39))); vec3 r = vec3(b - 0.01, 34.0, 0.0); r = U(r, vec3(max(box(p, vec3(0.49, 0.43, 0.49)), 0.84 - (a.x + a.y + a.z + 0.06 - min(a.x, min(a.y + 0.06, a.z)))) * 0.6, 2.0, 0.0));
    r = U(r, vec3(max((abs(p.x) * 1.3 + abs(p.y) - 0.24) * 0.6, abs(p.z + 0.47) - 0.03), 16.0, 0.0)); vec3 l = q - vec3(0.0, -0.12, 0.48); l.yz = rot(0.35) * l.yz; r = U(r, vec3(box(l - vec3(0.0, 0.44, 0.0), vec3(0.47, 0.44, 0.03)) - 0.012, 34.0, 0.0)); r = U(r, vec3(max(abs(box2(l.xy - vec2(0.0, 0.44), vec2(0.45, 0.42))) - 0.035, abs(l.z) - 0.055), 2.0, 0.0));
    float u = q.y * 5.5 - atan(q.z, q.x) / 6.28318; return U(r, vec3(max(length(vec2(length(q.xz) - 0.21, (fract(u) - 0.5) / 5.5)) - 0.036, max(q.y - 0.62, -0.5 - q.y)) * 0.6, 14.0, 0.0));
}
vec3 wand(vec3 q) { return vec3(cap(q, vec3(-0.95, 0.0, 0.0), vec3(0.95, 0.0, 0.0), 0.070, 0.060), abs(q.x) > 0.70 ? 29.0 : 13.0, 0.0); }
/** お手玉。m＝色 */
vec3 ball(vec3 q, float m) { return vec3(length(q) - 0.50, abs(q.y + 0.35 * q.x) < 0.13 ? (m == 29.0 ? 16.0 : 29.0) : m, 0.0); }
/** 割れた心臓の片方。side＝1で右 */
vec3 hheart(vec3 q, float side) { vec3 r = heart(q); float c = side * (0.075 * (abs(fract(q.y * 2.4) - 0.5) * 4.0 - 1.0) - q.x) * 0.7; return c > r.x ? vec3(c, 16.0, 0.0) : r; }

/** 道化の体。頭は clown と jester を上に重ねる（原点は腰、首は y=0.62）。k＝腕の上げぐあい（0 で横、1 でばんざい） */
vec3 buffoon(vec3 q, float k)
{
    vec3 p = vec3(abs(q.x), q.yz), el = vec3(0.54, mix(0.36, 0.52, k), -0.10), ha = vec3(0.90, mix(0.52, 1.02, k), -0.16), kn = vec3(0.32, -0.50, -0.18), ft = vec3(0.36, -0.94, 0.0);
    float d = smin(ell(q - vec3(0.0, 0.24, 0.0), vec3(0.30, 0.38, 0.22)), ell(q - vec3(0.0, -0.08, 0.0), vec3(0.28, 0.22, 0.21)), 0.08);
    d = smin(d, cap(p, vec3(0.19, 0.42, 0.0), el, 0.115, 0.105), 0.05); d = smin(d, cap(p, el, ha, 0.105, 0.165), 0.03); d = smin(d, cap(p, vec3(0.13, -0.16, 0.0), kn, 0.150, 0.120), 0.05); d = smin(d, cap(p, kn, ft, 0.120, 0.095), 0.03);
    vec3 r = vec3(d * 0.85, q.x * (q.y + 0.10) < 0.0 ? 29.0 : 16.0, 0.0), v = normalize(ha - el); r = U(r, vec3(length(p - ha - v * 0.20) - 0.105, 29.0, 0.0)); r = U(r, vec3(length(vec2(length(p - ha - v * dot(p - ha, v)) - 0.150, dot(p - ha, v) - 0.10)) - 0.034, 2.0, 0.0));
    float a = atan(q.x, q.z); r = U(r, vec3(max(length(q.xz) - 0.36, abs(q.y - 0.60 - 0.035 * sin(a * 9.0)) - 0.035) * 0.7, 2.0, 0.0)); r = U(r, vec3(min(min(length(q - vec3(0.0, 0.40, -0.225)), length(q - vec3(0.0, 0.20, -0.240))), length(q - vec3(0.0, 0.0, -0.225))) - 0.055, 2.0, 0.0));
    vec3 s = p - ft - vec3(0.10, -0.08, -0.06); r = U(r, vec3(ell(s, vec3(0.215, 0.085, 0.120)), q.x < 0.0 ? 16.0 : 29.0, 0.0)); return U(r, vec3(length(s - vec3(0.22, 0.06, 0.0)) - 0.060, 2.0, 0.0));
}
/** 舞台の幕。左右はひもでしばって開き、上に短い幕。ふちは金 */
vec3 curtain(vec3 q)
{
    float x = abs(q.x), in_ = 1.02 + 0.52 * exp(-pow((q.y + 0.42) / 0.42, 2.0)) - 0.10 * smoothstep(0.2, 1.2, q.y), u = (x - in_) / (2.35 - in_), z = q.z - 0.075 * sin(u * 27.0); vec3 r = vec3(max(in_ - x, abs(z) - 0.05) * 0.45, 16.0, 0.0);
    r = U(r, vec3(max(max(in_ - 0.04 - x, abs(q.y + 0.42) - 0.060), abs(z) - 0.10) * 0.45, 2.0, 0.0)); float low = 1.02 - 0.26 * abs(sin(q.x * 1.9)) - q.y, zz = q.z + 0.24 - 0.055 * sin(q.x * 15.0);
    r = U(r, vec3(max(low, abs(zz) - 0.045) * 0.5, 16.0, 0.0)); return U(r, vec3(max(abs(low) - 0.042, abs(zz) - 0.075) * 0.5, 2.0, 0.0));
}
/** だるまの形のさいころ。片目だけ墨を入れてある。横と上の面は、さいころの目（線で囲まれてつぶれないように、顔の形は大きく取る） */
vec3 daruma(vec3 q)
{
    vec3 a = abs(q); float d = max(box(q, vec3(0.34, 0.40, 0.34)) - 0.28, length(q * vec3(1.0, 0.94, 1.0)) - 0.86), on = max(abs(d) - 0.022, q.z), on2 = max(abs(d) - 0.040, q.z); vec3 r = vec3(d * 0.9, 16.0, 0.0), f = vec3(abs(q.x), q.y - 0.14, 0.0);
    r = U(r, vec3(max(min(length(f.xy - vec2(0.20, 0.0)) - 0.275, box2(f.xy + vec2(0.0, 0.14), vec2(0.25, 0.10)) - 0.10), on) * 0.8, 8.0, 0.0));
    float ink = q.x < 0.0 ? length(f.xy - vec2(0.20, -0.02)) - 0.100 : abs(length(f.xy - vec2(0.20, -0.02)) - 0.090) - 0.024; ink = min(ink, min(cap(f, vec3(0.08, 0.17, 0.0), vec3(0.36, 0.20, 0.0), 0.026, 0.044), cap(f, vec3(0.05, -0.20, 0.0), vec3(0.27, -0.25, 0.0), 0.022, 0.040))); r = U(r, vec3(max(ink, on2) * 0.8, 13.0, 0.0));
    r = U(r, vec3(max(abs(length(vec2(q.x * 0.92, q.y - 0.12)) - 0.600) - 0.030, max(on2, q.y - 0.16)) * 0.8, 2.0, 0.0));
    float pd = 9.0; if (a.x > a.z && a.x > a.y) pd = pips(q.yz / 0.92, 5) * 0.92 - 0.105; else if (a.y > a.z && q.y > 0.0) pd = pips(q.xz / 0.92, 2) * 0.92 - 0.105; return U(r, vec3(max(pd, abs(d) - 0.024) * 0.8, 8.0, 0.0));
}
/** 証文。縦書きの文と、赤い指の印 */
vec3 deed(vec3 q)
{
    float z = q.z + 0.055 * sin(q.y * 3.4 + 0.8) + 0.05 * q.x, b = box2(q.xy, vec2(0.62, 0.80)) - 0.015; vec3 r = vec3(max(b, abs(z) - 0.016) * 0.7, 8.2, abs(q.x) > 0.52 || q.y > 0.66 || q.y < (q.x < 0.10 ? -0.10 : -0.62) ? 99.0 : q.x * 9.2 + 20.0);
    vec2 u = q.xy - vec2(-0.24, -0.38); u = rot(0.30) * u; float w = length((u + vec2(0.0, 0.13)) * vec2(1.0, 0.72)), fp = max(length(u * vec2(1.0, 0.72)) - 0.255, abs(fract(w * 7.4) - 0.5) / 7.4 - 0.040); return U(r, vec3(max(fp, abs(z) - 0.026) * 0.7, 11.0, 0.0));
}
/** 腕を組んだ用心棒。つばの広い帽子で、顔は影の中（目は paint.glsl の eyes を重ねる） */
vec3 bouncer(vec3 q)
{
    vec3 p = vec3(abs(q.x), q.yz); float d = smin(ell(q - vec3(0.0, -0.28, 0.05), vec3(0.74, 0.98, 0.40)), cap(p, vec3(0.0, 0.44, 0.05), vec3(0.66, 0.30, 0.02), 0.24, 0.30), 0.14); vec3 r = vec3(d * 0.85, 13.0, 0.0);
    r = U(r, vec3(max(abs(q.x) - 0.17 - 0.30 * max(q.y, 0.0), abs(d) - 0.028) * 0.7, 29.0, 0.0)); r = U(r, vec3(ell(q - vec3(0.0, 0.84, -0.02), vec3(0.25, 0.31, 0.26)), 9.0, 0.0));
    float s1 = smin(cap(q, vec3(0.80, 0.24, 0.0), vec3(0.90, -0.34, -0.26), 0.235, 0.205), cap(q, vec3(0.90, -0.34, -0.26), vec3(0.02, -0.14, -0.62), 0.205, 0.150), 0.04), s2 = smin(cap(q, vec3(-0.80, 0.24, 0.0), vec3(-0.90, -0.40, -0.24), 0.235, 0.205), cap(q, vec3(-0.90, -0.40, -0.24), vec3(0.10, -0.36, -0.56), 0.205, 0.150), 0.04);
    r = U(r, vec3(min(s1, s2) * 0.85, 13.0, 0.0)); r = U(r, vec3(min(cap(q, vec3(0.02, -0.14, -0.62), vec3(-0.34, -0.04, -0.56), 0.165, 0.110), cap(q, vec3(0.10, -0.36, -0.56), vec3(0.46, -0.30, -0.52), 0.160, 0.110)), 26.0, 0.0));
    vec3 h = q - vec3(0.0, 1.02, -0.04); float R = length(h.xz), y = h.y - 0.10 * h.x * h.x; r = U(r, vec3(max(R - 0.66, abs(y) - 0.030) - 0.014, 13.0, 0.0)); r = U(r, vec3(max(R - mix(0.33, 0.27, smoothstep(0.0, 0.36, h.y)), max(h.y - 0.36, -h.y)) - 0.03, 13.0, 0.0)); return U(r, vec3(max(abs(R - 0.345) - 0.025, abs(h.y - 0.09) - 0.050), 2.0, 0.0));
}
/** 前へ押し出す手。手のひらが +x、指が上。そでつき */
vec3 pushhand(vec3 q)
{
    float d = box(q - vec3(0.0, -0.02, 0.0), vec3(0.040, 0.17, 0.19)) - 0.085; for (int i = 0; i < 4; i++) { float z = -0.225 + 0.150 * float(i), L = i == 0 || i == 3 ? 0.20 : 0.26; vec3 m = vec3(-0.02, 0.20 + L, z * 1.10); d = smin(d, cap(q, vec3(0.0, 0.16, z), m, 0.082, 0.072), 0.02); d = smin(d, cap(q, m, m + vec3(0.09, L * 0.80, 0.0), 0.072, 0.058), 0.015); }
    d = smin(d, cap(q, vec3(0.0, -0.12, -0.20), vec3(0.16, 0.14, -0.42), 0.092, 0.066), 0.04); d = smin(d, cap(q, vec3(-0.04, -0.16, 0.0), vec3(-0.60, -0.28, 0.0), 0.165, 0.180), 0.10); vec3 r = vec3(d * 0.85, 26.0, 0.0), c = q - vec3(-0.46, -0.25, 0.0); c.xy = rot(0.21) * c.xy; float R = length(c.yz);
    r = U(r, vec3(max(R - 0.25 - 0.16 * smoothstep(0.0, -1.2, c.x) - 0.016 * sin(atan(c.y, c.z) * 7.0), max(c.x, -2.2 - c.x)) * 0.8, 34.0, 0.0)); return U(r, vec3(length(vec2(R - 0.265, c.x)) - 0.048, 2.0, 0.0));
}
/** ひっくり返して、うつわにした道化の帽子。口が上、鈴のついた角が左右へたれる */
vec3 jcup(vec3 q)
{
    vec3 p = vec3(q.x, -q.y, q.z), r = jester(p); float R = length(q.xz * vec2(0.92, 1.0)), in_ = max(ell(p, vec3(0.50, 0.48, 0.45)), -0.30 - p.y); return -in_ > r.x ? vec3(-in_, 9.0, 0.0) : r;
}
/** 芽。茎と、左右の葉（土は無い）。根もとが原点 */
vec3 bud(vec3 q)
{
    vec3 r = vec3(cap(q, vec3(0.0, -0.10, 0.0), vec3(0.04, 0.46, 0.0), 0.062, 0.045), 31.0, 0.4), a = q - vec3(0.05, 0.42, 0.0), b = q - vec3(0.02, 0.38, 0.0); a.xy = rot(0.62) * a.xy; a.yz = rot(0.55) * a.yz; b.x = -b.x; b.xy = rot(0.42) * b.xy; b.yz = rot(0.55) * b.yz; vec3 l = leaf(a / 0.72), m = leaf(b / 0.62); l.x *= 0.72; m.x *= 0.62; return U(U(r, l), m);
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
/** 左からのびる崖。上が平らで、右のはしが、下へえぐれて切れ落ちる */
vec3 cliff(vec3 q)
{
    float n = n3(q * 2.1 + 3.0) - 0.5, m = n3(q * 6.5) - 0.5, d = max(q.y + 0.10 * n + 0.05 * m, q.x + 0.42 * n + 0.10 * m - 0.62 * min(q.y, 0.0) - 0.10 * sin(q.y * 11.0));
    return vec3(max(d, abs(q.z) - 0.85) * 0.6, 5.0, 0.0);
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
