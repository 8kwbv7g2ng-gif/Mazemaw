#version 300 es
// カードの絵・案A（道具）の1枚目の工程：道具の立体を光線で調べて、向き・奥行き・材質・陰を書き出す。色とペンの線は paint.glsl。
// 座標：x=右、y=上、z=奥。絵は 98×84（カードの内側の幅×絵の高さ）の座標で、道具の中心を (49, 43) に置く。
precision highp float;
uniform int uScene;      // 0=刀 1=大盾 2=天球儀 3=灯火 4=さいころ
uniform vec2 uRes;
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（何も無い所は 99）
layout(location = 1) out vec4 oMat;    // 材質（1=鋼 1.2=刀の刃 2=真ちゅう 3=青い塗り 4=革・ひも 5=石 7=火 8=象牙 9=目のくぼみ 10=星）、陰、左上からの光、模様
const float FOC = 171.5, CAM = 7.0;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float box2(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float cyl(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
/** 平たい輪（天球儀の輪） */
float band(vec3 p, float R, float w, float t) { return box2(vec2(length(p.xz) - R, p.y), vec2(t, w)) - 0.006; }
vec2 U(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

// ---- 刀：にぎりが左下、刃先が右上。反りのある片刃 ----
vec2 blade(vec3 p)
{
    p.xy -= vec2(-1.02, -0.70); p.xy = rot(0.30) * p.xy; p.yz = rot(-0.42) * p.yz;
    float bend = 0.045 * (p.x - 0.4) * (p.x - 0.4);
    vec3 q = p; q.y -= bend;
    vec2 r = vec2(99.0, 0.0);
    // 刃：上が峰（厚い）、下が刃先（うすい）
    float half_ = 0.125, thick = mix(0.004, 0.045, smoothstep(-half_, half_ * 0.55, q.y));
    float d = max(max(abs(q.y) - half_, abs(q.z) - thick), max(0.42 - q.x, q.x - 2.62));
    d = max(d, dot(q.xy - vec2(2.60, half_), normalize(vec2(0.62, -0.78))));
    r = U(r, vec2(d * 0.7, 1.2));
    // はばき・つば・にぎり
    r = U(r, vec2(box(q - vec3(0.46, 0.0, 0.0), vec3(0.07, 0.14, 0.06)) - 0.01, 2.0));
    vec3 g = q - vec3(0.35, 0.0, 0.0); g.xy = g.yx;
    r = U(r, vec2(cyl(g * vec3(0.92, 1.0, 1.0), 0.27, 0.035) - 0.012, 2.0));
    vec3 h = q - vec3(-0.12, 0.0, 0.0);
    float wrap = abs(fract(h.x * 5.0 + (h.z < 0.0 ? h.y : -h.y) * 2.4) - 0.5) + abs(fract(h.x * 5.0 - (h.z < 0.0 ? h.y : -h.y) * 2.4) - 0.5);
    float hd = max(length(h.yz * vec2(1.0, 1.35)) - 0.135 + 0.028 * smoothstep(0.55, 0.25, abs(wrap - 0.5)), abs(h.x) - 0.42);
    r = U(r, vec2(hd * 0.7, 4.0));
    r = U(r, vec2(box(q - vec3(-0.56, 0.0, 0.0), vec3(0.05, 0.13, 0.10)) - 0.03, 2.0));
    return r;
}

// ---- 大盾：ノアの盾と同じ、青い塗りに真ちゅうの帯。3枚を壁のように並べる ----
vec2 shield(vec3 p, float seed)
{
    p.z += 0.30 * p.x * p.x;
    float top = 1.02 + 0.10 * cos(p.x * 2.1), bot = -1.12 + 0.34 * p.x * p.x;
    // 上のふちの欠け（使いこんだ盾）
    float s2 = max(max(abs(p.x) - 0.70, p.y - top), bot - p.y);
    s2 = max(s2, 0.10 - length(p.xy - vec2(0.42, 1.12 + seed * 0.1)));
    float d = max(s2, abs(p.z) - 0.05);
    vec2 r = vec2(d * 0.8, 3.0);
    float rim = max(max(s2, -s2 - 0.085), abs(p.z + 0.03) - 0.075);
    r = U(r, vec2(rim * 0.8, 1.0));
    // ななめの帯2本
    float t = p.y - p.x * 0.30;
    float b = min(abs(t - 0.44), abs(t + 0.50)) - 0.115;
    r = U(r, vec2(max(max(b, s2 + 0.02), abs(p.z + 0.04) - 0.055) * 0.8, 2.0));
    // びょう
    for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++)
    {
        float x = (float(i) - 1.5) * 0.36, y = (j == 0 ? 0.44 : -0.50) + x * 0.30;
        r = U(r, vec2(length(p - vec3(x, y, -0.095)) - 0.042, 1.0));
    }
    // まん中の丸い飾り
    r = U(r, vec2(length((p - vec3(0.0, -0.02, 0.10)) * vec3(1.0, 1.0, 1.0)) - 0.29, 2.0));
    r = U(r, vec2(length((p - vec3(0.0, -0.02, -0.17)) * vec3(1.0, 1.0, 1.0)) - 0.085, 1.0));
    return r;
}
vec2 wallOfShields(vec3 p)
{
    vec3 a = p - vec3(0.0, 0.04, 0.0); a.xz = rot(0.34) * a.xz; a.xy = rot(-0.03) * a.xy;
    vec2 r = shield(a * 0.92, 0.0); r.x /= 0.92;
    vec3 b = p - vec3(-1.42, 0.10, 0.95); b.xz = rot(0.50) * b.xz; b.xy = rot(0.05) * b.xy; r = U(r, shield(b, 0.6));
    vec3 c = p - vec3(1.50, 0.12, 1.05); c.xz = rot(0.06) * c.xz; c.xy = rot(-0.06) * c.xy; r = U(r, shield(c, 0.3));
    float fl = p.y + 1.10 - 0.05 * n3(p * 2.4) - 0.03 * smoothstep(0.0, 0.08, abs(fract(p.x * 0.7 + 0.3) - 0.5));
    return U(r, vec2(fl * 0.8, 5.0));
}

// ---- 天球儀：真ちゅうの輪が重なり、まん中に星 ----
vec2 armillary(vec3 p)
{
    p -= vec3(0.0, 0.10, 0.0);
    vec2 r = vec2(99.0, 0.0);
    vec3 a = p; a.xy = rot(0.42) * a.xy; a.yz = rot(0.30) * a.yz; r = U(r, vec2(band(a, 1.00, 0.095, 0.022), 2.0));
    float tick = smoothstep(0.35, 0.2, abs(fract(atan(a.x, a.z) * 5.73) - 0.5));
    vec3 b = p; b.xy = rot(1.45) * b.xy; b.yz = rot(-0.55) * b.yz; r = U(r, vec2(band(b, 0.90, 0.055, 0.020), 2.0));
    vec3 c = p; c.yz = rot(1.25) * c.yz; c.xy = rot(0.0) * c.xy; r = U(r, vec2(band(c, 1.10, 0.050, 0.026), 1.0));
    vec3 e = p; e.xy = rot(-0.75) * e.xy; e.yz = rot(0.75) * e.yz; r = U(r, vec2(torus(e, 0.70, 0.020), 2.0));
    // 輪にのる小さな星の玉
    r = U(r, vec2(length(e - vec3(0.70, 0.0, 0.0)) - 0.085, 3.0));
    r = U(r, vec2(length(b - vec3(0.0, 0.0, -0.90)) - 0.075, 1.0));
    r = U(r, vec2(length(a - vec3(-0.80, 0.0, -0.60)) - 0.07, 1.0));
    // まん中の星（とがった玉）
    vec3 s = p; s.xy = rot(0.25) * s.xy; s.xz = rot(0.5) * s.xz; vec3 k = abs(s);
    float st = min(min(length(k.yz) - 0.085 * (1.0 - k.x / 0.42), length(k.xz) - 0.085 * (1.0 - k.y / 0.42)), length(k.xy) - 0.085 * (1.0 - k.z / 0.42));
    r = U(r, vec2(min(max(st, length(s) - 0.42), length(s) - 0.125) * 0.6, 10.0));
    // 台
    r = U(r, vec2(cyl(p - vec3(0.0, -1.24, 0.0), 0.05, 0.16) - 0.01, 2.0));
    r = U(r, vec2(length((p - vec3(0.0, -1.16, 0.0)) * vec3(1.0, 1.4, 1.0)) - 0.11, 2.0));
    r = U(r, vec2(cyl(p - vec3(0.0, -1.44, 0.0), 0.46 - 0.18 * smoothstep(-1.46, -1.34, p.y), 0.06) - 0.02, 2.0));
    return r;
}

// ---- 灯火：つり下げた灯り。中で火が燃える ----
vec2 lantern(vec3 p)
{
    p /= 1.16; p.xy = rot(0.10) * p.xy; p.y -= 0.02;
    vec3 o = p; p.xz = rot(0.42) * p.xz;
    vec2 r = vec2(99.0, 0.0);
    r = U(r, vec2(torus((o - vec3(0.0, 1.20, 0.0)).xzy, 0.17, 0.032), 1.0));
    r = U(r, vec2(cyl(p - vec3(0.0, 0.98, 0.0), 0.075, 0.06) - 0.015, 2.0));
    // 屋根：六角ぎみの円すい
    float ang = atan(p.x, p.z), hexa = cos(mod(ang + 0.5236, 1.0472) - 0.5236);
    float rr = length(p.xz) * hexa;
    float roof = max(max(rr - mix(0.60, 0.10, smoothstep(0.55, 0.94, p.y)), 0.55 - p.y), p.y - 0.94);
    r = U(r, vec2(roof * 0.55, 2.0));
    r = U(r, vec2(max(rr - 0.62, abs(p.y - 0.53) - 0.035) * 0.7 - 0.01, 1.0));
    r = U(r, vec2(max(rr - 0.58, abs(p.y + 0.62) - 0.07) * 0.7 - 0.01, 2.0));
    r = U(r, vec2(max(rr - 0.44, abs(p.y + 0.76) - 0.06) * 0.7 - 0.01, 1.0));
    // 柱6本
    float sa = mod(ang, 1.0472) - 0.5236; vec2 c = length(p.xz) * vec2(sin(sa), cos(sa));
    r = U(r, vec2(max(box2(c - vec2(0.0, 0.565), vec2(0.028, 0.028)), abs(p.y + 0.02) - 0.55) * 0.8, 1.0));
    // 火と、ろうそく
    r = U(r, vec2(cyl(p - vec3(0.0, -0.46, 0.0), 0.17, 0.12) - 0.02, 8.0));
    vec3 f = o - vec3(0.0, -0.06, 0.0); f.x += 0.05 * sin(f.y * 5.0 + 0.6);
    float fh = clamp((f.y + 0.24) / 0.62, 0.0, 1.0);
    r = U(r, vec2((length(vec3(f.x, max(abs(f.y - 0.06) - 0.20, 0.0) * 0.8, f.z)) - 0.20 * (1.0 - fh * fh * 0.95) * smoothstep(-0.10, 0.25, fh + 0.05)) * 0.55, 7.0));
    r.x *= 1.16; return r;
}

// ---- さいころ2つと、舞うコイン ----
float pipDist(vec2 u, int n)
{
    float s = 0.30, d = 9.0;
    if (n == 1 || n == 3 || n == 5) d = min(d, length(u));
    if (n >= 2) { d = min(d, length(u - vec2(s))); d = min(d, length(u + vec2(s))); }
    if (n >= 4) { d = min(d, length(u - vec2(s, -s))); d = min(d, length(u - vec2(-s, s))); }
    if (n == 6) { d = min(d, length(u - vec2(s, 0.0))); d = min(d, length(u + vec2(s, 0.0))); }
    return d;
}
vec2 die(vec3 p, float b)
{
    p /= b; vec3 a = abs(p);
    float d = box(p, vec3(0.44)) - 0.14; d = max(d, length(p) - 0.90);
    vec2 u; int n; float f;
    if (a.x > a.y && a.x > a.z) { u = p.yz; n = p.x > 0.0 ? 3 : 4; f = a.x; }
    else if (a.y > a.z) { u = p.xz; n = p.y > 0.0 ? 6 : 1; f = a.y; }
    else { u = p.xy; n = p.z < 0.0 ? 5 : 2; f = a.z; }
    float pd = length(vec2(pipDist(u, n), f - 0.60)) - (n == 1 ? 0.19 : 0.115);
    float m = 8.0;
    if (-pd > d - 0.004) m = 9.0;
    return vec2(max(d, -pd) * b * 0.85, m);
}
float coinD(vec3 p, float r) { return min(cyl(p, r, 0.028) - 0.012, max(abs(length(p.xz) - r * 0.96) - 0.03, abs(p.y) - 0.055)); }
vec2 dice(vec3 p)
{
    vec3 a = p - vec3(-0.34, -0.04, 0.0); a.xy = rot(-0.30) * a.xy; a.xz = rot(0.66) * a.xz; a.yz = rot(-0.52) * a.yz;
    vec2 r = die(a, 1.18);
    vec3 b = p - vec3(1.02, 0.46, 0.9); b.xy = rot(0.55) * b.xy; b.xz = rot(-0.50) * b.xz; b.yz = rot(-0.70) * b.yz;
    r = U(r, die(b, 0.80));
    vec3 c = p - vec3(1.12, -0.74, -0.2); c.yz = rot(1.05) * c.yz; c.xy = rot(0.5) * c.xy; r = U(r, vec2(coinD(c, 0.27), 2.0));
    vec3 e = p - vec3(-1.42, 0.72, 0.5); e.yz = rot(-1.0) * e.yz; e.xy = rot(-0.6) * e.xy; r = U(r, vec2(coinD(e, 0.25), 2.0));
    vec3 g = p - vec3(0.34, 1.12, 0.8); g.yz = rot(0.5) * g.yz; g.xy = rot(0.9) * g.xy; r = U(r, vec2(coinD(g, 0.20), 2.0));
    return r;
}

vec2 map(vec3 p) { return uScene == 0 ? blade(p) : uScene == 1 ? wallOfShields(p) : uScene == 2 ? armillary(p) : uScene == 3 ? lantern(p) : dice(p); }
vec3 nrm(vec3 p) { vec2 e = vec2(0.0012, -0.0012); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x);
    vec3 ro = vec3(0.0, 0.0, -CAM), rd = normalize(vec3((px.x - 49.0) / FOC, (43.0 - px.y) / FOC, 1.0));
    float t = 4.2; vec2 h = vec2(0.0); bool hit = false;
    for (int i = 0; i < 220; i++) { h = map(ro + rd * t); if (h.x < 0.0008) { hit = true; break; } t += h.x * 0.9; if (t > 14.0) break; }
    if (!hit) { oGeo = vec4(0.0, 0.0, -1.0, 99.0); oMat = vec4(0.0); return; }
    vec3 p = ro + rd * t, n = nrm(p);
    float ao = 0.0, w = 1.0; for (int i = 1; i <= 5; i++) { float s = 0.05 * float(i) * float(i) * 0.6; ao += (s - map(p + n * s).x) * w; w *= 0.62; }
    ao = clamp(1.0 - ao * 1.6, 0.0, 1.0);
    vec3 L = normalize(vec3(-0.55, 0.75, -0.62)); float sh = 1.0, tt = 0.03;
    for (int i = 0; i < 48; i++) { vec2 q = map(p + n * 0.01 + L * tt); if (q.y != 7.0) sh = min(sh, 9.0 * q.x / tt); tt += clamp(q.x, 0.015, 0.2); if (sh < 0.01 || tt > 4.0) break; }
    oGeo = vec4(n, t); float pat = n3(p * 6.0);
    if (uScene == 0) { vec3 q = p; q.xy -= vec2(-1.02, -0.70); q.xy = rot(0.30) * q.xy; q.yz = rot(-0.42) * q.yz; pat = q.y - 0.045 * (q.x - 0.4) * (q.x - 0.4) + 0.012 * sin(q.x * 21.0) + 0.008 * sin(q.x * 47.0); }      // 刃文（刃先の白い波もよう）を描くための高さ
    oMat = vec4(h.y, ao, clamp(sh, 0.0, 1.0), pat);
}
