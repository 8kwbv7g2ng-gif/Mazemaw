#version 300 es
// カードの絵の2枚目の工程：parts.glsl の立体に、塗りとペンの線をのせる。背景（tools/backdrop/paint.glsl）と同じ描き味に合わせる。
// 演出（斬りの跡・しぶき・月など）の関数もここに置き、カードごとの呼び出し（道具の後ろと前の2か所）は make-card-art.mjs が差し込む。
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat;
uniform vec3 uDeep, uRole, uPale;     // その役割の色（暗い地・役割の色・光の色）
uniform vec2 uC;                      // 地の光の中心（98×84 の座標）
uniform float uGlow;                  // 地の光の強さ（1＝ふつう）
uniform vec4 uLamp;                   // 道具を照らす灯り（場所 xyz、強さ）
uniform vec3 uLampCol;
out vec4 o;
const vec3 INK = vec3(0.045, 0.035, 0.065), CREAM = vec3(0.945, 0.885, 0.770), BLOOD = vec3(0.72, 0.10, 0.12);
#define S(a, b, x) smoothstep(a, b, x)

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
/** 立体の座標（x, y）を、絵の座標へ */
vec2 W(float x, float y) { return vec2(49.0 + 24.5 * x, 43.0 - 24.5 * y); }
vec4 geo(vec2 p) { return texture(uGeo, vec2(p.x / 98.0, 1.0 - p.y / 84.0)); }
vec4 mat_(vec2 p) { return texture(uMat, vec2(p.x / 98.0, 1.0 - p.y / 84.0)); }

// ---- 地：役割の色の光と、放射状のペンの線 ----
vec3 ground(vec2 p)
{
    vec2 d = p - uC; float r = length(d), a = atan(d.y, d.x);
    float glow = (exp(-r * r / 900.0) * 0.85 + exp(-r / 40.0) * 0.30) * uGlow;
    vec3 col = mix(uDeep, uRole * 0.80, clamp(glow * (0.80 + 0.40 * f2(p * 0.10)), 0.0, 1.0));
    col += uPale * exp(-r * r / 260.0) * 0.20 * uGlow;
    float k = a * 26.0 / 6.28318 * 6.0 + f2(vec2(a * 6.0, r * 0.05)) * 1.6, id = floor(k), f = abs(fract(k) - 0.5), len = 20.0 + 26.0 * h2(vec2(id, 3.0));
    float ray = S(0.46, 0.30, f + 0.22 * S(60.0, 15.0, r)) * S(len, len + 14.0, r) * step(0.25, h2(vec2(id, 9.0)));
    col = mix(col, uDeep * 0.45, ray * 0.55);
    float hs = abs(fract((p.x * 0.75 + p.y + f2(p * 0.12) * 5.0) / 1.9) - 0.5) * 2.0;
    return col * (1.0 - 0.30 * S(0.55, 0.9, hs) * S(0.30, 0.60, n2(p * 0.22)) * S(10.0, 45.0, r));
}

// ---- 演出 ----
float star4(vec2 d, float s) { d = abs(d) / s; return exp(-(d.x * d.y * 26.0 + (d.x + d.y) * 2.2)); }
void twinkle(inout vec3 c, vec2 p, vec2 at, float s) { c += uPale * star4(p - at, s) * 0.95; }
void aura(inout vec3 c, vec2 p, vec2 at, float r, vec3 col) { float d = length(p - at); c += col * (exp(-d * d / (r * r)) * 0.55 + exp(-d / r) * 0.25); }
/** 斬りの跡：両端のとがった線。a→b、bend＝ふくらみ、w＝太さ */
void slashC(inout vec3 c, vec2 p, vec2 a, vec2 b, float bend, float w, vec3 edge, vec3 core)
{
    vec2 d = b - a; float L = length(d); d /= L; vec2 q = vec2(dot(p - a, d), dot(p - a, vec2(-d.y, d.x))); float u = q.x / L;
    if (u < 0.0 || u > 1.0) return;
    float v = abs(q.y - bend * 4.0 * u * (1.0 - u)), t = w * pow(sin(3.14159 * pow(u, 0.75)), 0.8) * (0.85 + 0.3 * n2(vec2(u * 14.0, w)));
    c = mix(c, INK, S(0.75, 0.35, v - t) * step(0.02, t / w)); c = mix(c, edge, S(0.15, -0.15, v - t)); c = mix(c, core, S(0.15, -0.25, v - t * 0.55));
}
void slash(inout vec3 c, vec2 p, vec2 a, vec2 b, float bend, float w) { slashC(c, p, a, b, bend, w, uRole * 1.30, uPale); }
/** 敵の攻撃の跡。どの役割の絵でも赤い（受け流しや反撃で、どちらの攻撃かが分かるように） */
void hit(inout vec3 c, vec2 p, vec2 a, vec2 b, float bend, float w) { slashC(c, p, a, b, bend, w, vec3(0.78, 0.13, 0.13), vec3(1.0, 0.66, 0.52)); }
/** 守りの光の幕（半円のドーム）。at＝下のまん中、R＝半径 */
void dome(inout vec3 c, vec2 p, vec2 at, float R)
{
    vec2 q = p - at; q.y *= 1.05; float r = length(q), a = atan(-q.y, q.x), d = r - R - 0.5 * (f2(p * 0.4) - 0.5); if (q.y > 1.5) return;
    float in_ = S(0.5, -0.5, d); c = mix(c, mix(uRole, uPale, 0.35), in_ * (0.10 + 0.42 * pow(clamp(r / R, 0.0, 1.0), 5.0)));
    float seam = abs(fract(a * 2.55) - 0.5) * r / 2.55; c = mix(c, uPale, in_ * S(0.55, 0.15, seam) * 0.35 * S(0.25 * R, 0.6 * R, r));
    c = mix(c, INK, S(1.7, 1.0, abs(d)) * 0.7); c = mix(c, uPale, S(0.95, 0.45, abs(d)));
}
/** 水の輪。横に広い、だ円の波 */
void ripple(inout vec3 c, vec2 p, vec2 at, float R, float n)
{
    vec2 q = (p - at) * vec2(1.0, 3.2); float r = length(q);
    for (float i = 0.0; i < n; i++) { float k = R * (i + 1.0) / n, w = 1.5 * (1.0 - 0.5 * i / n), e = abs(r - k - 1.5 * n2(vec2(atan(q.y, q.x) * 3.0, i))) - w; c = mix(c, INK, S(1.6, 0.6, e) * 0.6); c = mix(c, uPale, S(0.5, -0.5, e) * (0.95 - 0.6 * i / n)); }
}
/** しだれる柳の枝 */
void willow(inout vec3 c, vec2 p, float seed, float n)
{
    for (float i = 0.0; i < n; i++)
    {
        float x0 = 98.0 * (i + 0.5 * h2(vec2(i, seed))) / n, L = 40.0 + 30.0 * h2(vec2(i, seed + 1.0)), u = p.y / L; if (u > 1.0) continue;
        float x = x0 + 11.0 * u * u + 2.5 * sin(u * 5.0 + i), d = abs(p.x - x) - 0.28; c = mix(c, INK, S(0.7, 0.3, d)); c = mix(c, vec3(0.42, 0.52, 0.34), S(0.2, 0.0, d));
        float k = p.y / 4.6, id = floor(k), s = mod(id + i, 2.0) < 0.5 ? 1.0 : -1.0; vec2 q = vec2((p.x - x) * s, (fract(k) - 0.35) * 4.6); q = rot(-0.95) * q; q.x -= 2.7; float e = length(q * vec2(0.42, 1.45)) - 1.2;
        c = mix(c, INK, S(0.45, 0.15, e)); c = mix(c, mix(vec3(0.24, 0.42, 0.30), vec3(0.74, 0.86, 0.56), h2(vec2(id, i))), S(0.08, -0.12, e));
    }
}
/** 湯気・吐く息。at から上へ */
void steam(inout vec3 c, vec2 p, vec2 at, float h, float seed) { float u = (at.y - p.y) / h; if (u < 0.0 || u > 1.0) return; float x = p.x - at.x - 3.2 * sin(u * 6.5 + seed) * (0.3 + u), w = 2.3 * sin(3.14159 * pow(u, 0.7)) * (0.7 + 0.6 * n2(vec2(u * 6.0, seed))), d = abs(x) - w; c = mix(c, INK, S(0.8, 0.3, d) * 0.45); c = mix(c, uPale, S(0.3, -0.5, d) * 0.85 * (1.0 - 0.6 * u)); }
/** 弧：c を中心に、a0（しっぽ）から a1（先）へ振った跡。角度は、右が0・上が＋ */
void arcS(inout vec3 c, vec2 p, vec2 at, float R, float a0, float a1, float w)
{
    vec2 d = p - at; float r = length(d), a = atan(-d.y, d.x), m = (a0 + a1) * 0.5; a = m + mod(a - m + 3.14159, 6.28318) - 3.14159;
    float u = (a - a0) / (a1 - a0); if (u < 0.0 || u > 1.0) return;
    float W_ = w * pow(u, 0.7) * S(1.0, 0.93, u), e = R + f2(vec2(a * 9.0, R)) * 1.2, in_ = e - W_;
    float k = S(e + 0.3, e - 0.5, r) * S(in_ - 1.5 - W_ * 0.4, in_ + W_ * 0.6, r), st = 0.45 + 0.55 * S(0.35, 0.65, n2(vec2(r * 1.6, a * 1.4)));
    c = mix(c, INK, S(1.1, 0.3, abs(r - e - 0.35)) * 0.8 * S(0.05, 0.25, u)); c = mix(c, mix(uRole * 1.2, uPale, S(e - W_ * 0.7, e, r)), k * st * S(0.0, 0.3, u));
}
/** 残像：pv を中心に、道具全体を少しずつ回して重ねる */
void ghosts(inout vec3 c, vec2 p, vec2 pv, float stepA, int n)
{
    for (int i = n; i >= 1; i--)
    {
        vec2 q = pv + rot(-stepA * float(i)) * (p - pv); if (q.x < 1.0 || q.y < 1.0 || q.x > 97.0 || q.y > 83.0) continue;
        vec4 g = geo(q); float mt = mat_(q).x, k = 0.95 - 0.55 * float(i) / float(n);
        float e = abs(g.w - geo(q + vec2(0.5, 0.0)).w) + abs(g.w - geo(q + vec2(0.0, 0.5)).w);
        if (g.w < 90.0) c = mix(c, mix(uRole * 1.05, CREAM, 0.30 + 0.50 * max(dot(g.xyz, normalize(vec3(-0.5, 0.7, -0.6))), 0.0) + (mt < 1.5 ? 0.12 : -0.1)), k * 0.85);
        c = mix(c, INK, step(5.0, e) * k * 0.75);
    }
}
/** しぶき：at から外へ飛びちる */
void drops(inout vec3 c, vec2 p, vec2 at, float r0, float r1, float n, float seed, float size, vec3 col)
{
    for (float i = 0.0; i < n; i++)
    {
        float a = 6.28318 * (i + 0.7 * h2(vec2(i, seed))) / n, r = mix(r0, r1, h2(vec2(i, seed + 2.0))), s = size * (0.35 + 1.0 * h2(vec2(i, seed + 5.0)) * h2(vec2(i, seed + 6.0)) * 2.0);
        vec2 t = vec2(cos(a), sin(a)), e = p - at - t * r; e = vec2(dot(e, t) * 0.55, dot(e, vec2(-t.y, t.x))); float d = length(e) - s;
        c = mix(c, INK, S(0.55, 0.25, d)); c = mix(c, col, S(0.1, -0.15, d)); c = mix(c, uPale, S(0.2, 0.0, length(e - vec2(-0.1, -0.35) * s) - s * 0.22) * 0.7);
    }
}
/** 降る血の雨 */
void rainC(inout vec3 c, vec2 p, float seed, float amt, vec3 col)
{
    for (float j = 0.0; j < 3.0; j++)
    {
        float sc = 5.5 + j * 2.2; vec2 q = vec2(p.x + p.y * 0.10, p.y) / vec2(sc, sc * 3.0) + seed + j * 7.3; vec2 id = floor(q); q.y += h2(vec2(id.x, seed)) * 1.0; id = floor(q);
        if (h2(id + seed) > amt) continue; vec2 f = (fract(q) - vec2(0.3 + 0.4 * h2(id + 3.0), 0.5)) * vec2(sc, sc * 3.0);
        float w = (0.55 + 0.15 * j) * S(-sc * 1.15, sc * 0.55, f.y) * step(f.y, sc * 0.75), d = abs(f.x) - w; if (w <= 0.02) continue;
        c = mix(c, INK, S(0.6, 0.2, d) * 0.7); c = mix(c, mix(col, uPale, S(0.0, -w, d) * 0.5), S(0.15, -0.1, d));
    }
}
void rain(inout vec3 c, vec2 p, float seed, float amt) { rainC(c, p, seed, amt, BLOOD * 1.3); }
/** 月 */
void moon(inout vec3 c, vec2 p, vec2 at, float r, vec3 a, vec3 b)
{
    vec2 q = p - at; float d = length(q) - r - (f2(p * 0.5) - 0.5) * 0.8;
    c += b * exp(-max(d, 0.0) / (r * 0.35)) * 0.45 * step(0.0, d);
    float s = S(-r, r, q.x * 0.6 + q.y * 0.8 + (f2(p * 0.25) - 0.5) * r * 0.6), cr = 0.0;
    for (float i = 0.0; i < 7.0; i++) { vec2 k = (vec2(h2(vec2(i, 1.0)), h2(vec2(i, 2.0))) - 0.5) * r * 1.35; float e = length(q - k) - r * (0.06 + 0.13 * h2(vec2(i, 3.0))); cr = max(cr, S(0.4, -0.4, e) * (0.35 + 0.65 * S(0.0, -r * 0.1, length(q - k - vec2(0.8)) - r * (0.05 + 0.12 * h2(vec2(i, 3.0)))))); }
    vec3 m = mix(b, a, s) * (1.0 - cr * 0.28); float hs = abs(fract((p.x * 0.8 + p.y + f2(p * 0.2) * 2.0) / 1.7) - 0.5) * 2.0; m = mix(m, a * 0.35, S(0.55, 0.9, hs) * S(0.55, 0.9, s) * 0.6);
    c = mix(c, INK, S(0.9, 0.4, d) * step(-1.0, d)); c = mix(c, m, S(0.15, -0.25, d));
}
/** 舞う花びら */
void petalsC(inout vec3 c, vec2 p, float seed, float n, float size, vec3 c1, vec3 c2)
{
    for (float i = 0.0; i < n; i++)
    {
        vec2 at = vec2(h2(vec2(i, seed)) * 98.0, 8.0 + h2(vec2(i, seed + 1.0)) * 66.0), q = rot(6.28 * h2(vec2(i, seed + 2.0))) * (p - at); float s = size * (0.6 + 0.8 * h2(vec2(i, seed + 3.0)));
        q /= s; q.y *= 1.35 + 0.8 * h2(vec2(i, seed + 4.0)); float d = (max(length(q - vec2(0.0, 0.45)) - 1.0, length(q + vec2(0.0, 0.45)) - 1.0)); d = max(d, 0.28 - length(q - vec2(0.98, 0.0))) * s;
        c = mix(c, INK, S(0.5, 0.2, d) * 0.85); c = mix(c, mix(c1, c2, S(-0.8, 0.8, q.x)), S(0.12, -0.12, d));
    }
}
void petals(inout vec3 c, vec2 p, float seed, float n, float size) { petalsC(c, p, seed, n, size, vec3(0.86, 0.42, 0.50), vec3(1.0, 0.88, 0.88)); }
/** 当たって飛ぶ火花 */
void spark(inout vec3 c, vec2 p, vec2 at, float len)
{
    vec2 d = p - at; float r = length(d), a = atan(d.y, d.x), k = a * 3.4 + 0.4, id = floor(k), f = abs(fract(k) - 0.5), L = len * (0.5 + 0.8 * h2(vec2(id, 4.0)));
    c = mix(c, uPale, clamp(S(0.10 * (1.0 - r / L) + 0.02, 0.0, (f - 0.02) * 0.9) * S(1.0, 3.0, r) * step(r, L), 0.0, 1.0)); c += uPale * exp(-r * r / (len * 0.8)) * 1.2 + uRole * exp(-r / (len * 0.45)) * 0.45;
}
/** 暗がりで光る目 */
void eyes(inout vec3 c, vec2 p, vec2 at, float s, float gap)
{
    vec2 q = (p - at) / s; q.x = abs(q.x) - gap; q = rot(0.38) * q; float d = max(length(q - vec2(0.0, 1.5)) - 2.0, length(q + vec2(0.0, 1.15)) - 1.75);
    c += uRole * 1.2 * exp(-max(d, 0.0) * 1.5) * 0.75; c = mix(c, mix(uRole * 1.6, uPale, S(-0.02, -0.35, d)), S(0.06, -0.06, d)); c = mix(c, INK, S(0.03, -0.03, length(q * vec2(2.6, 1.0)) - 0.42));
}
/** 目を1つ。open＝1 で開いた目、0 で閉じた目（目配せ） */
void eye(inout vec3 c, vec2 p, vec2 at, float s, float open)
{
    vec2 q = (p - at) / s; float d = max(length(q - vec2(0.0, 1.15)) - 1.75, length(q + vec2(0.0, 1.05)) - 1.70); c += uPale * exp(-dot(q, q) * 0.8) * 0.35;
    if (open < 0.5) { d = max(abs(length(q + vec2(0.0, 1.05)) - 1.62) - 0.13 * (1.2 - abs(q.x)), max(-q.y - 0.1, abs(q.x) - 1.2)); for (float i = -1.0; i < 2.0; i++) d = min(d, seg(q, vec2(i * 0.6, 0.55 - 0.16 * i * i), vec2(i * 0.85, 0.98 - 0.28 * i * i)) - 0.07); c = mix(c, INK, S(0.16, 0.06, d)); c = mix(c, uPale, S(0.03, -0.03, d)); return; }
    c = mix(c, INK, S(0.16, 0.06, d)); c = mix(c, mix(vec3(1.0), uPale, S(-0.6, 0.0, d)), S(0.02, -0.03, d)); float r = length(q), m = S(0.0, -0.04, d); c = mix(c, INK, S(0.56, 0.52, r) * m); c = mix(c, mix(uRole * 1.5, uPale, S(0.5, -0.4, q.y) * 0.6), S(0.48, 0.44, r) * m); c = mix(c, INK, S(0.24, 0.20, r) * m); c = mix(c, vec3(1.0), S(0.13, 0.09, length(q + vec2(0.16, 0.18))) * m);
}
/** 速さの線。a＝向き（右が0、上が＋） */
void speed(inout vec3 c, vec2 p, float a, float seed, float amt)
{
    vec2 t = vec2(cos(a), -sin(a)), q = vec2(dot(p, t), dot(p, vec2(-t.y, t.x))); float y = q.y / 1.7 + f2(vec2(q.x * 0.01, seed)) * 0.6, id = floor(y), f = abs(fract(y) - 0.5);
    float L = 24.0 + 40.0 * h2(vec2(id, seed)), x = q.x + 100.0 * h2(vec2(id, seed + 1.0)), u = fract(x / (L * 1.8)) * 1.8;
    c = mix(c, uPale, S(0.30 * u * S(1.0, 0.9, u) + 0.02, 0.0, f) * step(u, 1.0) * step(h2(vec2(id, seed + 2.0)), amt) * 0.75);
}
/** ひび：at から外へ */
void crack(inout vec3 c, vec2 p, vec2 at, float len, float flat_, float seed)
{
    vec2 d = p - at; d.y /= flat_; float r = length(d), a = atan(d.y, d.x) + (n2(vec2(r * 0.35, seed)) - 0.5) * 0.9 + (n2(vec2(r * 1.1, seed + 3.0)) - 0.5) * 0.25, k = a * 1.6 + seed, id = floor(k), L = len * (0.55 + 0.6 * h2(vec2(id, seed)));
    float w = abs(fract(k) - 0.5) * r / 1.6 - 1.1 * (1.0 - r / L); if (r > L) return; c = mix(c, INK, S(0.35, -0.1, w)); c = mix(c, uRole * 1.4, S(-0.25, -0.7, w) * 0.8);
}
/** うずを巻く風。front＝手前の半分だけ（false なら奥の半分） */
void wind(inout vec3 c, vec2 p, vec2 at, vec2 r, float tilt, float n, bool front)
{
    vec2 q = rot(tilt) * (p - at);
    for (float i = 0.0; i < n; i++)
    {
        float k = n < 1.5 ? 1.0 : 0.55 + 0.45 * i / (n - 1.0); vec2 e = (q - vec2(0.0, n < 1.5 ? 0.0 : (0.5 - i / (n - 1.0)) * r.y * 1.1)) / (r * k); if ((e.y > 0.0) != front) continue;
        float a = atan(e.y, e.x), d = abs(length(e) - 1.0) * r.y * k, u = fract(a / 6.28318 + 0.21 * i + 0.1), w = (0.6 + 1.3 * k) * pow(sin(3.14159 * u), 0.7) * (0.75 + 0.5 * n2(vec2(a * 5.0, i)));
        c = mix(c, INK, S(0.6, 0.25, d - w) * 0.75); c = mix(c, mix(uRole * 1.25, uPale, S(0.0, -w * 0.8, d - w)), S(0.12, -0.12, d - w) * 0.95);
    }
}
/** 筆でひと回しした輪 */
void enso(inout vec3 c, vec2 p, vec2 at, float R)
{
    vec2 d = p - at; float r = length(d), a = fract(atan(d.y, d.x) / 6.28318 + 0.62), w = 3.4 * S(0.0, 0.05, a) * (1.0 - 0.72 * a), e = abs(r - R - 1.5 * a) - w, br = S(0.25, 0.60 + 0.3 * a, n2(vec2(r * 2.4, a * 5.0)) + 0.35);
    c = mix(c, uPale, S(0.3, -0.3, e) * br * 0.92 * step(a, 0.94));
}
/** 広がる波（おたけび・衝撃） */
void shock(inout vec3 c, vec2 p, vec2 at, float r0, float gap, float n, float a0, float a1)
{
    vec2 d = p - at; float r = length(d), a = atan(-d.y, d.x), m = (a0 + a1) * 0.5; a = m + mod(a - m + 3.14159, 6.28318) - 3.14159; float u = (a - a0) / (a1 - a0); if (u < 0.0 || u > 1.0) return;
    for (float i = 0.0; i < n; i++) { float w = (1.5 - 0.9 * i / n) * pow(sin(3.14159 * u), 0.5), e = abs(r - r0 - gap * i - 1.2 * n2(vec2(a * 6.0, i))) - w * (0.6 + 0.6 * n2(vec2(a * 11.0, i + 4.0))); c = mix(c, INK, S(0.6, 0.25, e) * 0.6); c = mix(c, uPale, S(0.15, -0.15, e) * (1.0 - 0.6 * i / n)); }
}
/** はじける血 */
void burstC(inout vec3 c, vec2 p, vec2 at, float R, float seed, vec3 col)
{
    vec2 d = p - at; float r = length(d), a = atan(d.y, d.x), k = a * 17.0 / 6.28318, id = mod(floor(k + 0.5), 17.0), f = abs(fract(k + 0.5) - 0.5) * 2.0, L = R * (0.62 + 0.75 * h2(vec2(id, seed))), e = r - mix(L, R * 0.45, pow(f, 0.55)) - (f2(p * 0.7) - 0.5) * 1.5;
    c = mix(c, INK, S(1.0, 0.4, e)); c = mix(c, mix(col, uPale, S(R * 0.75, 0.0, r) * 0.75), S(0.2, -0.3, e));
}
void burst(inout vec3 c, vec2 p, vec2 at, float R, float seed) { burstC(c, p, at, R, seed, BLOOD * 1.25); }
/** 小さな灯火 */
void ember(inout vec3 c, vec2 p, vec2 at, float s)
{
    vec2 q = (p - at) / s; q.x += 0.35 * sin(q.y * 0.9 + at.x); float w = q.y > 0.0 ? sqrt(max(4.4 - q.y * q.y * 0.9, 0.0)) : 2.1 * pow(max(1.0 + q.y / 6.2, 0.0), 1.25), d = abs(q.x) - w; if (q.y > 2.2 || q.y < -6.1) d = 9.0;
    c = mix(c, INK, S(0.75, 0.45, d) * 0.75); c = mix(c, S(-0.6, -2.2, d) < 0.5 ? vec3(0.98, 0.50, 0.28) : vec3(1.0, 0.93, 0.72), S(0.2, 0.0, d)); c += vec3(1.0, 0.55, 0.30) * exp(-dot(q, q) / 45.0) * 0.42;
}
/** 大きな炎。at＝根もとのまん中、w＝半分の幅、h＝高さ */
void blazeC(inout vec3 c, vec2 p, vec2 at, float w, float h, float seed, float cold)
{
    vec2 q = (p - at) / vec2(w, -h); c += (cold > 0.5 ? vec3(0.20, 0.75, 0.70) : vec3(0.95, 0.35, 0.15)) * exp(-dot(q - vec2(0.0, 0.4), q - vec2(0.0, 0.4)) * 1.6) * 0.40;
    float k = -1.0;
    for (float i = 0.0; i < 7.0; i++)
    {
        // 1本ずつの炎の舌。根もとが太く、先が細くゆれる
        float x = (i - 3.0) / 3.0, H = (1.0 - 0.52 * abs(x)) * (0.78 + 0.34 * h2(vec2(i, seed))), t = q.y / H; if (t < -0.25 || t > 1.0) continue;
        float cx = x * 0.74 * (1.0 - 0.30 * max(t, 0.0)) + 0.13 * sin(t * 5.0 + i * 2.1 + seed) * t + 0.05 * (n2(p * 0.25) - 0.5), W_ = 0.31 * pow(max(1.0 - max(t, 0.0), 0.0), 0.75) * (0.75 + 0.6 * sin(3.14 * clamp(t + 0.25, 0.0, 1.0)));
        k = max(k, (1.0 - abs(q.x - cx) / max(W_, 0.01)) * (1.0 - 0.55 * max(t, 0.0)) * S(-0.25, 0.05, t));
    }
    float e = k + (n2(p * vec2(0.45, 0.22) + seed) - 0.5) * 0.16 * step(0.0, k), hs = abs(fract((p.x * 0.8 + p.y) / 1.6) - 0.5) * 2.0;
    c = mix(c, INK, S(-0.10, 0.0, k) * 0.9); c = mix(c, (cold > 0.5 ? vec3(0.06, 0.28, 0.36) : vec3(0.62, 0.10, 0.10)), S(0.0, 0.05, k)); c = mix(c, (cold > 0.5 ? vec3(0.14, 0.52, 0.56) : vec3(0.90, 0.30, 0.15)), S(0.16, 0.20, e)); c = mix(c, (cold > 0.5 ? vec3(0.42, 0.82, 0.76) : vec3(0.98, 0.58, 0.26)), S(0.40, 0.44, e)); c = mix(c, (cold > 0.5 ? vec3(0.90, 1.0, 0.94) : vec3(1.0, 0.86, 0.56)), S(0.66, 0.70, e));
    c = mix(c, (cold > 0.5 ? vec3(0.04, 0.20, 0.28) : vec3(0.45, 0.05, 0.08)), S(0.6, 0.9, hs) * S(0.0, 0.05, k) * S(0.34, 0.20, e) * 0.6);
}
void blaze(inout vec3 c, vec2 p, vec2 at, float w, float h, float seed) { blazeC(c, p, at, w, h, seed, 0.0); }
/** 舞い上がる火の粉 */
void cinders(inout vec3 c, vec2 p, float seed, float n) { for (float i = 0.0; i < n; i++) { vec2 at = vec2(h2(vec2(i, seed)) * 98.0, 10.0 + h2(vec2(i, seed + 1.0)) * 64.0); float s = 0.3 + 0.7 * h2(vec2(i, seed + 2.0)), d = length((p - at) * vec2(1.0, 0.7)); c = mix(c, vec3(1.0, 0.78, 0.45), S(s, s * 0.4, d)); c += vec3(1.0, 0.45, 0.2) * exp(-d * d / (s * 5.0)) * 0.35; } }
/** 下からはい上がる暗いもや */
void smoke(inout vec3 c, vec2 p, float y, float amt) { float k = S(y + 10.0, y - 12.0, -p.y + 2.0 * y + (f2(p * vec2(0.06, 0.10)) - 0.5) * 34.0); c = mix(c, uDeep * (0.55 + 0.5 * f2(p * 0.12)), k * amt); }

/** 星空：大小の星をちらす。amt＝多さ（0〜1）。下ほど少ない */
void stars(inout vec3 c, vec2 p, float seed, float amt)
{
    for (float j = 0.0; j < 3.0; j++) { float g = 6.5 + 5.5 * j; vec2 q = p / g + seed + j * 5.7, id = floor(q); if (h2(id + seed) > amt * (1.0 - 0.45 * p.y / 84.0)) continue; vec2 e = (fract(q) - 0.25 - 0.5 * vec2(h2(id + 1.0), h2(id + 2.0))) * g; float z = (0.35 + 0.35 * j) * (0.6 + 0.8 * h2(id + 3.0)); c = mix(c, uPale, S(z, z * 0.3, length(e))); if (j > 0.5) c += uPale * star4(e, z * 5.0) * 0.55; }
}
/** 星座の線。a と b を結び、両はしに星 */
void link(inout vec3 c, vec2 p, vec2 a, vec2 b)
{
    float L = length(b - a), u = dot(p - a, b - a) / (L * L), d = seg(p, mix(a, b, 3.0 / L), mix(b, a, 3.0 / L)) - 0.30; c = mix(c, INK, S(0.7, 0.2, d) * 0.5); c = mix(c, mix(uRole * 1.5, uPale, 0.6), S(0.25, -0.1, d) * 0.9);
    c += uPale * (star4(p - a, 6.5) + star4(p - b, 6.5)) * 0.8; c = mix(c, vec3(1.0), S(1.2, 0.7, min(length(p - a), length(p - b))));
}
/** 流れ星の尾。a＝先、b＝しっぽの端、w＝先の太さ */
void meteorC(inout vec3 c, vec2 p, vec2 a, vec2 b, float w, vec3 edge, vec3 core, vec3 hot)
{
    vec2 d = b - a; float L = length(d); d /= L; vec2 q = vec2(dot(p - a, d), dot(p - a, vec2(-d.y, d.x))); float u = clamp(q.x / L, 0.0, 1.0), t = w * pow(1.0 - u, 0.8) * (0.72 + 0.56 * n2(vec2(q.x * 0.10, sign(q.y) * 3.0 + w))), e = (q.x < 0.0 ? length(q) : abs(q.y)) - t; if (q.x > L) return;
    float st = S(0.35, 0.7, n2(vec2(q.y * 1.3 + 9.0, q.x * 0.05))); c += edge * exp(-max(e, 0.0) / (w * 0.7)) * 0.55 * (1.0 - u); c = mix(c, INK, S(1.0, 0.4, e) * 0.8 * S(1.0, 0.85, u)); c = mix(c, mix(mix(edge * 1.35, core, 0.25), core, st), S(0.2, -0.2, e) * S(1.0, 0.75, u)); c = mix(c, hot, S(0.0, -w * 0.5, e + w * 0.25) * (1.0 - u));
}
void meteor(inout vec3 c, vec2 p, vec2 a, vec2 b, float w) { meteorC(c, p, a, b, w, uRole, uPale, vec3(1.0, 0.98, 0.92)); }
/** 三日月。cut＝欠ける円の、ずれ */
void crescent(inout vec3 c, vec2 p, vec2 at, float r, vec2 cut)
{
    float e = length(p - at), d = max(e - r, r * 0.90 - length(p - at - cut)) + (f2(p * 0.6) - 0.5) * 0.5; c += vec3(0.62, 0.55, 0.86) * exp(-max(d, 0.0) / (r * 0.45)) * 0.40;
    c = mix(c, INK, S(1.0, 0.4, d)); c = mix(c, mix(vec3(0.86, 0.74, 0.62), vec3(1.0, 0.97, 0.88), S(-r, r * 0.2, -(p.x - at.x) * 0.5 - (p.y - at.y) * 0.8)), S(0.15, -0.25, d));
}
/** うすい布の幕。at＝上のまん中、w＝すそでの幅（の半分）、h＝長さ。向こうが透け、ひだに沿って光る */
void veil(inout vec3 c, vec2 p, vec2 at, float w, float h, float seed)
{
    float u = (p.y - at.y) / h; if (u < 0.0 || u > 1.0) return; float x = (p.x - at.x) / (w * (0.16 + 0.84 * pow(u, 0.62))) + 0.05 * sin(u * 6.0 + seed), f = x * 4.2 + 0.35 * sin(u * 5.0 + seed), k = 0.5 + 0.5 * cos(f * 6.28318), e = abs(x) - 1.0;
    float a = S(0.0, -0.05, e) * (0.34 + 0.40 * k) * S(1.0, 0.70, u); c = mix(c, mix(uRole * 0.75, uPale, 0.12 + 0.62 * k * k), a); c = mix(c, INK, S(0.10, 0.0, abs(fract(f + 0.5) - 0.0) * step(0.0, -e)) * a * 0.9); c = mix(c, uPale, S(0.030, 0.0, abs(e)) * S(1.0, 0.70, u) * 0.75);
}
/** 上へのぼる金の砂。at＝わき出す所、w＝はば、h＝高さ */
void sandup(inout vec3 c, vec2 p, vec2 at, float w, float h, float seed)
{
    float u = (at.y - p.y) / h; if (u < 0.0 || u > 1.0) return; float x = p.x - at.x - w * 0.9 * sin(u * 5.0 + seed) * u, k = S(1.0, 0.25, abs(x) / (w * (0.30 + 1.0 * u))) * S(1.0, 0.45, u); c += vec3(0.95, 0.62, 0.25) * k * 0.34;
    for (float j = 0.0; j < 2.0; j++) { vec2 g = p * (0.62 + 0.45 * j) + vec2(j * 5.0, seed), id = floor(g), o_ = fract(g) - 0.5 - 0.45 * (vec2(h2(id + 1.0), h2(id + 7.0)) - 0.5); float s = 0.14 + 0.22 * h2(id + 3.0), d = length(o_); if (h2(id + 11.0) > k * 0.95) continue; c = mix(c, INK, S(s + 0.24, s, d) * 0.45); c = mix(c, mix(vec3(0.93, 0.64, 0.28), vec3(1.0, 0.96, 0.74), h2(id + 5.0)), S(s, s - 0.14, d)); }
}
/** 光でできた剣。a＝つば、b＝切っ先、w＝刃の太さ（の半分） */
void lightsword(inout vec3 c, vec2 p, vec2 a, vec2 b, float w)
{
    vec2 d = b - a; float L = length(d); d /= L; vec2 q = vec2(dot(p - a, d), abs(dot(p - a, vec2(-d.y, d.x)))); float t = w * S(L, L - w * 3.6, q.x), e = max(q.y - t, max(-q.x, q.x - L)); e = min(e, max(abs(q.x) - 1.5, q.y - w * 2.5));
    c += mix(uRole, uPale, 0.35) * exp(-max(e, 0.0) / 4.5) * 0.75; c = mix(c, INK, S(1.0, 0.4, e) * 0.55); c = mix(c, mix(uRole * 1.35, uPale, 0.62), S(0.2, -0.25, e)); c = mix(c, vec3(1.0, 0.99, 0.96), S(0.15, -0.35, max(q.y - t * 0.45, max(-q.x, q.x - L + 1.5))));
}
/** もくもくした霧。at＝まん中、R＝広がり、col＝色。ふちにペンの線 */
void mist(inout vec3 c, vec2 p, vec2 at, vec2 R, float seed, vec3 col)
{
    vec2 w = vec2(f2(p * 0.055 + seed), f2(p * 0.055 + seed + 30.0)) * 26.0 - 13.0, q = (p + w * vec2(1.0, 0.6) - at) / R; float n = f2(p * vec2(0.045, 0.085) + w * 0.05 + seed), k = 1.15 - length(q) + (n - 0.5) * 1.1, cur = f2(p * vec2(0.05, 0.13) + w * 0.11 + seed * 2.0);
    float lv = floor(clamp(k * 1.5 + (cur - 0.5) * 1.5, 0.0, 0.999) * 4.0) / 3.0, e = abs(fract(clamp(k * 1.5 + (cur - 0.5) * 1.5, 0.0, 0.999) * 4.0) - 0.02); vec3 m = mix(mix(uDeep * 1.6, col, 0.42), mix(col, vec3(0.93, 1.0, 0.72), 0.22), lv);
    c = mix(c, m, S(0.0, 0.22, k) * (0.62 + 0.25 * lv)); c = mix(c, INK, S(0.10, 0.0, e) * S(0.05, 0.25, k) * 0.40); c += col * S(-0.5, 0.4, k) * 0.10;
}
/** 泡。at から上へのぼる */
void bubbles(inout vec3 c, vec2 p, vec2 at, float w, float h, float n, float seed, vec3 col)
{
    for (float i = 0.0; i < n; i++) { float u = (i + 0.6 * h2(vec2(i, seed))) / n; vec2 o_ = at + vec2((h2(vec2(i, seed + 1.0)) - 0.5) * w * (0.6 + u), -h * u); float s = 0.8 + 2.1 * h2(vec2(i, seed + 2.0)) * (1.0 - 0.45 * u), d = length(p - o_) - s; c = mix(c, INK, S(0.7, 0.25, d) * 0.85); c = mix(c, mix(col, uPale, S(-s * 0.9, 0.0, d) * 0.55), S(0.12, -0.12, d)); c = mix(c, vec3(1.0), S(0.25, 0.0, length(p - o_ + vec2(s * 0.32, s * 0.36)) - s * 0.20)); }
}
/** しびれの稲妻。a→b のぎざぎざ */
void bolt(inout vec3 c, vec2 p, vec2 a, vec2 b, float amp, float w, float seed)
{
    float d = 99.0, k = 0.0; vec2 q = a, n = normalize(vec2(a.y - b.y, b.x - a.x)); for (float i = 1.0; i <= 6.0; i++) { vec2 e = mix(a, b, i / 6.0) + n * amp * (i > 5.5 ? 0.0 : (mod(i, 2.0) * 2.0 - 1.0) * (0.45 + 0.75 * h2(vec2(i, seed)))); float s = seg(p, q, e); if (s < d) { d = s; k = i / 6.0; } q = e; }
    float t = w * (1.15 - 0.8 * k); c += vec3(1.0, 0.86, 0.45) * exp(-d / (w * 2.6)) * 0.40; c = mix(c, INK, S(0.9, 0.35, d - t)); c = mix(c, vec3(1.0, 0.84, 0.42), S(0.15, -0.15, d - t)); c = mix(c, vec3(1.0, 0.99, 0.88), S(0.1, -0.15, d - t * 0.5));
}
/** 上から差す光。at＝光のもと、a0〜a1＝広がり（下が −1.57） */
void rays(inout vec3 c, vec2 p, vec2 at, float a0, float a1, float amt, vec3 col)
{
    vec2 d = p - at; float r = length(d), a = atan(-d.y, d.x), m = (a0 + a1) * 0.5; a = m + mod(a - m + 3.14159, 6.28318) - 3.14159; float u = (a - a0) / (a1 - a0), e = S(0.0, 0.06, u) * S(1.0, 0.94, u), k = S(0.30, 0.62, n2(vec2(a * 9.0, 2.0)) * 0.7 + n2(vec2(a * 23.0, 7.0)) * 0.3);
    c += col * (0.25 + 0.75 * k) * e * amt * S(100.0, 15.0, r); c += col * exp(-r * r / 160.0) * 0.8 * amt;
}

/** 魂。at＝頭、a＝しっぽの向き（右が0、上が＋）、s＝大きさ */
void soul(inout vec3 c, vec2 p, vec2 at, float s, float a, float seed)
{
    vec2 t = vec2(cos(a), -sin(a)), d = (p - at) / s, q = vec2(dot(d, t), dot(d, vec2(-t.y, t.x))); float u = clamp(q.x / 7.5, 0.0, 1.0); q.y += (0.9 * sin(q.x * 0.95 + seed) + 0.35 * sin(q.x * 2.1 + seed * 2.0)) * u * 1.5; float w = 2.0 * pow(1.0 - u, 0.75) * (1.0 - 0.25 * sin(q.x * 1.7 + seed) * u), e = (q.x < 0.0 ? length(q) : abs(q.y)) - w; if (q.x > 7.5) return;
    c += mix(uRole, uPale, 0.5) * exp(-max(e, 0.0) * 0.9) * 0.40 * (1.0 - 0.7 * u); c = mix(c, INK, S(0.75 / s + 0.15, 0.15 / s, e) * 0.75 * (1.0 - u)); c = mix(c, mix(mix(uRole * 1.5, uPale, 0.45), vec3(1.0), S(-0.3, -1.5, e)), S(0.12, -0.12, e) * (1.0 - 0.65 * u * u));
}
/** 音符。k＝0 で1つ、1 でつながった2つ */
void note(inout vec3 c, vec2 p, vec2 at, float s, float k)
{
    vec2 q = rot(0.14) * (p - at) / s, h = rot(0.45) * q; float d = length(h * vec2(0.78, 1.15)) - 0.95; d = min(d, seg(q, vec2(0.95, -0.2), vec2(0.95, -5.0)) - 0.20);
    if (k > 0.5) { vec2 g = rot(0.45) * (q - vec2(4.2, 0.3)); d = min(d, length(g * vec2(0.78, 1.15)) - 0.95); d = min(d, seg(q, vec2(5.15, 0.1), vec2(5.15, -4.7)) - 0.20); d = min(d, seg(q, vec2(0.95, -4.8), vec2(5.15, -4.5)) - 0.48); } else { d = min(d, seg(q, vec2(0.95, -4.9), vec2(2.7, -3.3)) - 0.34); d = min(d, seg(q, vec2(2.7, -3.3), vec2(2.4, -1.9)) - 0.20); }
    c += uPale * exp(-max(d, 0.0) * 1.1) * 0.22; c = mix(c, INK, S(0.62, 0.30, d)); c = mix(c, uPale, S(0.10, -0.10, d));
}
/** 獣の足あと。a＝かたむき */
void track(inout vec3 c, vec2 p, vec2 at, float s, float a)
{
    vec2 q = rot(a) * (p - at) / s; float d = length((q - vec2(0.0, 0.55)) * vec2(0.85, 1.1)) - 1.15; for (float i = 0.0; i < 4.0; i++) { float x = i - 1.5; d = min(d, length((q - vec2(x * 1.05, -1.55 + 0.42 * x * x * 0.8)) * vec2(1.25, 0.85)) - 0.58); }
    c += uPale * exp(-max(d, 0.0) * 1.6) * 0.18; c = mix(c, INK, S(0.50, 0.22, d) * 0.8); c = mix(c, mix(uRole * 1.4, uPale, 0.65), S(0.10, -0.10, d));
}
/** 光の玉（エネルギーの玉と同じ、金色の丸）。r＝半径 */
void orb(inout vec3 c, vec2 p, vec2 at, float r, vec3 col)
{
    float d = length(p - at); c += col * exp(-d * d / (r * r * 7.0)) * 0.40; c = mix(c, INK, S(r + 0.9, r + 0.4, d) * 0.7);
    c = mix(c, mix(col * vec3(0.92, 0.72, 0.62), vec3(1.0, 0.96, 0.82), S(r * 1.15, 0.0, length(p - at + vec2(0.30, 0.34) * r))), S(r + 0.2, r - 0.3, d));
}
/** 床に残った、足袋の足あと。a＝つま先の向き、sd＝左足 1・右足 −1、k＝明るさ（前の足あとほど暗い） */
void sole(inout vec3 c, vec2 p, vec2 at, float s, float a, float sd, float k)
{
    vec2 q = p - at; q.y *= 1.45; q = rot(a) * q / s; q.x *= sd;      // 床に寝ているので、たてを縮めて見せる
    float d = min(length((q - vec2(0.06, -1.25)) * vec2(1.0, 0.72)) - 1.02, length((q - vec2(-0.10, 1.55)) * vec2(1.15, 0.90)) - 0.82); d = min(d, seg(q, vec2(0.18, -0.6), vec2(0.02, 1.4)) - 0.56); d = max(d, 0.13 - seg(q, vec2(-0.46, -3.0), vec2(-0.40, -1.75)));
    c += uPale * exp(-max(d, 0.0) * 1.1) * 0.24 * k; c = mix(c, INK, S(0.50, 0.20, d) * 0.75 * k); c = mix(c, mix(uRole * 1.35, uPale, 0.62), S(0.10, -0.12, d) * k);
}
/** 光が消えた闇。at から遠いほど暗い */
void gloom(inout vec3 c, vec2 p, vec2 at, float R, float amt) { float d = length((p - at) * vec2(0.9, 1.0)) + (f2(p * 0.12) - 0.5) * 9.0; c = mix(c, vec3(0.025, 0.030, 0.050), S(R * 0.5, R * 1.5, d) * amt); }

/** 紙ふぶき：赤・緑・白・紫の四角い紙 */
void confetti(inout vec3 c, vec2 p, float seed, float n)
{
    for (float i = 0.0; i < n; i++)
    {
        vec2 at = vec2(h2(vec2(i, seed)) * 98.0, 10.0 + h2(vec2(i, seed + 1.0)) * 60.0), q = rot(6.28 * h2(vec2(i, seed + 2.0))) * (p - at); float k = h2(vec2(i, seed + 3.0)), w = 0.45 + 0.75 * h2(vec2(i, seed + 4.0)); q.y += 0.25 * sin(q.x * 1.6);
        vec2 e = abs(q) - vec2(1.35, w); float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0); vec3 k3 = k < 0.30 ? vec3(0.86, 0.26, 0.24) : k < 0.58 ? vec3(0.36, 0.72, 0.36) : k < 0.80 ? vec3(0.98, 0.95, 0.84) : vec3(0.60, 0.42, 0.78);
        c = mix(c, INK, S(0.55, 0.2, d) * 0.85); c = mix(c, k3 * (0.80 + 0.35 * S(-1.0, 1.0, q.x)), S(0.12, -0.12, d));
    }
}
/** 荒い波。y＝いちばん奥の波の高さ、h＝波の大きさ */
void waves(inout vec3 c, vec2 p, float y, float h, float seed)
{
    for (float i = 0.0; i < 4.0; i++)
    {
        float x = p.x * (0.052 + 0.006 * i) + seed + i * 1.9, k = 1.0 - abs(sin(x + 0.35 * sin(x * 2.0))), top = y + i * h * 0.62 - h * pow(k, 1.5) - 0.8 * f2(vec2(p.x * 0.4, i + seed)), d = p.y - top; if (d < -1.5) continue;
        float st = S(0.45, 0.75, n2(vec2((d - h * k) * 0.55 + i * 7.0, p.x * 0.05))); vec3 w = mix(mix(vec3(0.05, 0.13, 0.20), vec3(0.20, 0.50, 0.54), exp(-max(d, 0.0) / (h * 0.8))), vec3(0.48, 0.78, 0.76), st * 0.35 * exp(-max(d, 0.0) / h));
        c = mix(c, INK, S(-0.9, -0.3, d)); c = mix(c, w, S(-0.1, 0.2, d)); float fo = 1.0 + 2.6 * k * n2(vec2(p.x * 0.7, i * 5.0 + d * 0.5)); c = mix(c, vec3(0.94, 1.0, 0.96), S(0.0, 0.3, d) * S(fo + 0.4, fo - 0.3, d));
    }
}

// ---- 道具の1点を塗る ----
vec3 body(vec2 p, vec4 g, vec4 m)
{
    vec3 n = g.xyz; float mt = m.x, v;
    vec3 rd = normalize(vec3((p.x - 49.0) / 171.5, (43.0 - p.y) / 171.5, 1.0)), P = vec3(0.0, 0.0, -7.0) + rd * g.w;
    vec3 L = normalize(vec3(-0.55, 0.75, -0.62)), H = normalize(L - rd), B = normalize(vec3(0.85, 0.15, 0.45));
    bool metal = mt == 1.0 || mt == 2.0, gloss = mt == 11.0 || mt == 13.0 || mt == 16.0 || mt == 20.0 || mt == 21.0 || mt == 23.0 || mt == 25.0 || mt == 27.0 || mt == 30.0;
    float dif = max(dot(n, L), 0.0) * m.z, fill = 0.5 + 0.5 * n.y, spec = pow(max(dot(n, H), 0.0), metal ? 34.0 : gloss ? 46.0 : 18.0) * m.z;
    float rim = pow(clamp(1.0 - dot(n, -rd), 0.0, 1.0), 2.2) * S(-0.2, 0.7, dot(n, B) + 0.35);
    v = (0.10 + 0.20 * fill) * m.y + dif * 0.72;
    float br = f2(p * vec2(0.5, 0.7) + n.xy * 3.0) - 0.5, fine = f2(p * 3.1) - 0.5; v += br * 0.14 + fine * 0.08;
    float q = v * 5.0, bd = (floor(q) + S(0.3, 0.7, fract(q))) / 5.0; v = clamp(mix(v, bd, 0.55), 0.0, 1.0);
    vec3 a, b, c;      // 暗い所・中間・明るい所
    if (mt == 1.0) { a = vec3(0.10, 0.10, 0.16); b = vec3(0.45, 0.48, 0.56); c = vec3(0.92, 0.93, 0.92); v = clamp(0.24 + v * 0.62 + br * 0.18, 0.0, 1.0); }
    else if (abs(mt - 1.2) < 0.05) { a = vec3(0.16, 0.16, 0.24); b = vec3(0.50, 0.54, 0.64); c = vec3(0.97, 0.96, 0.92); v = clamp(0.44 + 0.30 * S(0.02, -0.02, m.w + 0.045) - 0.20 * S(0.075, 0.085, m.w) + br * 0.30 + fine * 0.12 + 0.18 * S(0.62, 0.75, n2(vec2(p.x * 0.10 + p.y * 0.30, 3.0))), 0.0, 1.0); }
    else if (mt == 2.0) { a = vec3(0.16, 0.08, 0.07); b = vec3(0.56, 0.37, 0.17); c = vec3(0.96, 0.80, 0.47); }
    else if (mt == 3.0) { a = vec3(0.05, 0.08, 0.20); b = vec3(0.14, 0.31, 0.58); c = vec3(0.52, 0.72, 0.90); }
    else if (mt == 4.0) { a = vec3(0.09, 0.05, 0.08); b = vec3(0.38, 0.13, 0.14); c = vec3(0.82, 0.42, 0.34); }
    else if (mt == 5.0) { a = vec3(0.07, 0.06, 0.10); b = vec3(0.24, 0.22, 0.28); c = vec3(0.54, 0.51, 0.54); v *= 0.92 - 0.35 * m.w; }
    else if (abs(mt - 5.2) < 0.05) { a = vec3(0.09, 0.09, 0.15); b = vec3(0.37, 0.38, 0.46); c = vec3(0.78, 0.78, 0.80); v = min(v * 1.12 + 0.05, 1.0) * (1.0 - 0.45 * m.w) + 0.10 * (n2(floor(p * 0.35)) - 0.5); }
    else if (abs(mt - 8.2) < 0.05 || abs(mt - 8.3) < 0.05) { a = vec3(0.30, 0.21, 0.20); b = vec3(0.76, 0.65, 0.48); c = vec3(0.98, 0.93, 0.80); v = min(v * 1.1 + 0.08, 1.0); }
    else if (mt == 8.0) { a = vec3(0.22, 0.16, 0.19); b = vec3(0.70, 0.60, 0.49); c = vec3(0.99, 0.95, 0.84); v = min(v * 1.12 + 0.05, 1.0); }
    else if (mt == 11.0) { a = vec3(0.17, 0.015, 0.045); b = vec3(0.60, 0.065, 0.09); c = vec3(0.95, 0.34, 0.28); }
    else if (mt == 12.0) { a = vec3(0.40, 0.10, 0.20); b = vec3(0.88, 0.47, 0.56); c = vec3(1.0, 0.90, 0.90); v = clamp(v * 0.9 + 0.30 * m.w, 0.0, 1.0); }
    else if (mt == 13.0) { a = vec3(0.04, 0.035, 0.07); b = vec3(0.15, 0.13, 0.20); c = vec3(0.42, 0.39, 0.52); }
    else if (mt == 14.0) { a = vec3(0.07, 0.06, 0.09); b = vec3(0.33, 0.30, 0.33); c = vec3(0.68, 0.65, 0.65); v = min(v * 1.15 + 0.10, 1.0); }
    else if (mt == 15.0) { a = vec3(0.12, 0.06, 0.06); b = vec3(0.42, 0.25, 0.15); c = vec3(0.78, 0.55, 0.34); }
    else if (mt == 18.0) { bool wh = m.w < 0.24 + 0.04 * sin(p.x * 0.5 + p.y * 0.3); a = wh ? vec3(0.32, 0.26, 0.33) : vec3(0.30, 0.10, 0.08); b = wh ? vec3(0.76, 0.72, 0.72) : vec3(0.80, 0.38, 0.15); c = wh ? vec3(1.0, 0.97, 0.92) : vec3(1.0, 0.70, 0.36); v = min(v * 1.1 + 0.06, 1.0); }
    else if (abs(mt - 18.2) < 0.05) { bool vi = m.w < 0.16 + 0.03 * sin(p.x * 0.5 + p.y * 0.3); a = vi ? vec3(0.14, 0.09, 0.26) : vec3(0.32, 0.28, 0.42); b = vi ? vec3(0.40, 0.30, 0.64) : vec3(0.78, 0.75, 0.80); c = vi ? vec3(0.76, 0.66, 0.94) : vec3(1.0, 0.98, 0.95); v = min(v * 1.1 + 0.06, 1.0); }
    else if (abs(mt - 18.5) < 0.05) { bool vi = m.w < 0.13 || abs(m.w - 0.22) < 0.025; a = vi ? vec3(0.16, 0.09, 0.28) : vec3(0.36, 0.27, 0.36); b = vi ? vec3(0.43, 0.30, 0.66) : vec3(0.84, 0.76, 0.76); c = vi ? vec3(0.78, 0.66, 0.95) : vec3(1.0, 0.97, 0.92); v = min(v * 1.12 + 0.08, 1.0); }
    else if (mt == 20.0) { a = vec3(0.13, 0.12, 0.26); b = vec3(0.45, 0.42, 0.68); c = vec3(0.92, 0.93, 1.0); v = clamp(0.30 + 0.55 * pow(clamp(1.0 + dot(n, rd), 0.0, 1.0), 1.4) + 0.16 * sin(m.w * 5.0 + br * 2.0) + dif * 0.25, 0.0, 1.0); }
    else if (mt == 21.0) { a = vec3(0.05, 0.17, 0.09); b = vec3(0.27, 0.56, 0.20); c = vec3(0.80, 0.96, 0.46); v = clamp(v * 0.85 + 0.24, 0.0, 1.0); }
    else if (mt == 22.0) { a = vec3(0.09, 0.05, 0.19); b = vec3(0.36, 0.25, 0.60); c = vec3(0.74, 0.62, 0.92); v = min(v * 1.08 + 0.04, 1.0); }
    else if (mt == 23.0) { a = vec3(0.10, 0.16, 0.42); b = vec3(0.30, 0.62, 0.90); c = vec3(0.90, 1.0, 1.0); v = clamp(0.30 + v * 0.75 + 0.20 * S(0.55, 0.0, m.w), 0.0, 1.0); }
    else if (mt == 24.0) { a = vec3(0.42, 0.24, 0.26); b = vec3(0.90, 0.76, 0.50); c = vec3(1.0, 0.98, 0.84); v = clamp(v * 0.90 + 0.22, 0.0, 1.0); }
    else if (mt == 25.0) { a = vec3(0.18, 0.04, 0.26); b = vec3(0.58, 0.20, 0.62); c = vec3(0.98, 0.66, 0.92); v = clamp(v * 0.85 + 0.24, 0.0, 1.0); }
    else if (mt == 26.0) { a = vec3(0.30, 0.15, 0.20); b = vec3(0.78, 0.55, 0.48); c = vec3(1.0, 0.86, 0.76); v = min(v * 1.08 + 0.06, 1.0); }
    else if (mt == 27.0) { a = vec3(0.08, 0.34, 0.36); b = vec3(0.38, 0.80, 0.70); c = vec3(0.94, 1.0, 0.94); v = clamp(v * 0.80 + 0.30, 0.0, 1.0); }
    else if (mt == 28.0) { a = vec3(0.04, 0.13, 0.17); b = vec3(0.17, 0.45, 0.46); c = vec3(0.58, 0.85, 0.78); v = min(v * 1.08 + 0.04, 1.0) * (1.0 - 0.45 * m.w); }
    else if (mt == 29.0) { a = vec3(0.24, 0.28, 0.38); b = vec3(0.72, 0.77, 0.80); c = vec3(1.0, 1.0, 0.96); v = min(v * 1.12 + 0.08, 1.0); }
    else if (mt == 30.0) { a = vec3(0.05, 0.012, 0.07); b = vec3(0.23, 0.045, 0.20); c = vec3(0.74, 0.30, 0.56); v = clamp(v * 0.90 + 0.10, 0.0, 1.0); }
    else if (mt == 31.0) { a = vec3(0.05, 0.14, 0.11); b = vec3(0.24, 0.46, 0.26); c = vec3(0.72, 0.86, 0.48); v = min(v * 1.08 + 0.06, 1.0) * (1.0 - 0.40 * m.w); }
    else if (mt == 32.0) { a = vec3(0.11, 0.12, 0.20); b = vec3(0.40, 0.44, 0.54); c = vec3(0.84, 0.88, 0.92); v = clamp(v * 1.05 + 0.05 + 0.16 * (n2(p * vec2(1.6, 0.7)) - 0.5), 0.0, 1.0); }
    else if (mt == 33.0) { a = vec3(0.13, 0.07, 0.08); b = vec3(0.45, 0.29, 0.20); c = vec3(0.86, 0.66, 0.45); v = clamp(v * 1.05 + 0.05 + 0.16 * (n2(p * vec2(1.6, 0.7)) - 0.5), 0.0, 1.0); }
    else if (mt == 34.0) { a = vec3(0.04, 0.12, 0.10); b = vec3(0.14, 0.42, 0.25); c = vec3(0.58, 0.84, 0.52); v = min(v * 1.08 + 0.05, 1.0); }
    else if (mt == 35.0) { a = vec3(0.32, 0.12, 0.18); b = vec3(0.82, 0.50, 0.50); c = vec3(1.0, 0.86, 0.80); v = min(v * 1.08 + 0.05, 1.0); }
    else if (mt == 19.0) { a = vec3(0.10, 0.17, 0.30); b = vec3(0.42, 0.62, 0.80); c = vec3(0.96, 1.0, 1.0); float k = m.w * 1.6; v = clamp(0.46 + 0.22 * m.w + 0.30 * S(0.12, 0.08, abs(fract(k) - 0.35)) + br * 0.2, 0.0, 1.0); }
    else if (mt == 16.0) { a = vec3(0.16, 0.02, 0.05); b = vec3(0.55, 0.10, 0.11); c = vec3(0.90, 0.40, 0.31); }
    else { a = vec3(0.05, 0.03, 0.06); b = vec3(0.13, 0.05, 0.09); c = vec3(0.30, 0.12, 0.16); }
    vec3 col = v < 0.5 ? mix(a, b, v * 2.0) : mix(b, c, v * 2.0 - 1.0);
    if (mt == 3.0 || mt == 14.0) { float ru = S(0.60, 0.72, f2(p * 0.42 + 7.0) + (mt == 14.0 ? 0.06 : 0.0)) * S(0.35, 0.6, n2(p * 1.7)); col = mix(col, vec3(0.42, 0.23, 0.14) * (0.5 + v), ru * 0.75); }      // さび
    if (abs(mt - 8.2) < 0.05 && m.w < 50.0) { float cx = abs(fract(m.w * 0.42) - 0.5); col = mix(col, INK, S(0.20, 0.12, cx) * S(0.40, 0.60, n2(vec2(m.w * 1.2, p.y * 0.9)))* 0.85); }                              // 巻物の文字（読めない筆あと）
    if (abs(mt - 8.3) < 0.05 && m.w < 50.0) { float k = abs(fract(m.w * 2.6) - 0.5), wd = S(0.24, 0.10, k); col = mix(col, vec3(0.42, 0.27, 0.24), wd * 0.62); }      // 地図の等高線
    float s1 = n2(vec2(p.x * 0.5 + p.y * 0.35, p.y * 2.6 - p.x * 1.9)), s2 = n2(vec2(p.x * 2.9 + p.y * 1.4, p.y * 0.45 - p.x * 0.3) + 30.0), am = mt == 8.0 || mt == 11.0 || mt == 12.0 || mt == 20.0 || mt == 21.0 || mt >= 23.0 ? 0.30 : 1.0;
    col *= 1.0 - (S(0.74, 0.90, s1) * 0.45 + S(0.78, 0.92, s2) * 0.35) * am;
    col += c * S(0.84, 0.95, n2(vec2(p.x * 0.6 - p.y * 0.4, p.y * 2.4 + p.x * 1.6) + 60.0)) * 0.28 * v * am;
    float hs = abs(fract((p.x * 0.8 + p.y + f2(p * 0.2) * 2.4) / 1.25) - 0.5) * 2.0; col = mix(col, INK, S(0.50, 0.85, hs) * S(0.42, 0.16, v) * 0.62);
    col += (gloss ? uPale : c) * spec * (mt == 1.0 ? 0.75 : mt == 2.0 ? 0.60 : gloss ? 0.75 : 0.22);
    col += mix(uRole, uPale, 0.45) * rim * (mt == 9.0 ? 0.1 : 0.75);
    vec3 l = uLamp.xyz - P; col += uLampCol * max(dot(n, normalize(l)), 0.0) * uLamp.w / (0.25 + dot(l, l)) * m.y * (0.3 + v);
    return col;
}
/** 火の色：下と芯が明るく、先と外が赤い */
vec3 fire(vec2 p, vec4 g, float h) { vec3 rd = normalize(vec3((p.x - 49.0) / 171.5, (43.0 - p.y) / 171.5, 1.0)); float k = max(dot(g.xyz, -rd), 0.0) * 1.05 - h * 0.62 + (f2(p * vec2(0.35, 0.16)) - 0.5) * 0.45 + 0.22; k = (floor(k * 5.0) + S(0.3, 0.7, fract(k * 5.0))) / 5.0; return k < 0.45 ? mix(vec3(0.50, 0.07, 0.09), vec3(0.93, 0.36, 0.17), S(0.0, 0.45, k)) : mix(vec3(0.93, 0.36, 0.17), vec3(1.0, 0.93, 0.70), S(0.45, 0.95, k)); }

/** 線：物の切れ目と角。細く、ところどころ細る */
float line_(vec2 p, vec4 g)
{
    float w = mix(0.30, 0.62, n2(p * 0.16)); vec2 j = (vec2(n2(p * 0.4), n2(p * 0.4 + 40.0)) - 0.5) * 0.5, c = p + j;
    vec4 a = geo(c + vec2(w, 0)), b = geo(c - vec2(w, 0)), d = geo(c + vec2(0, w)), u = geo(c - vec2(0, w)), k = geo(c);
    float dz = abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w), dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), m0 = mat_(c).x;
    float ma = max(step(0.1, abs(mat_(c + vec2(w * 0.7, 0)).x - m0)), step(0.1, abs(mat_(c + vec2(0, w * 0.7)).x - m0)));
    return max(max(S(0.08, 0.30, dz), S(0.22, 0.60, dn) * 0.85), ma * 0.8);
}

void main()
{
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x);
    vec3 col = ground(p);
/*BACK*/
    vec4 g = geo(p), m = mat_(p);
    if (g.w < 90.0) col = m.x == 7.0 ? fire(p, g, m.w) : m.x == 10.0 ? mix(uPale, vec3(1.0, 0.95, 0.75), 0.6) : body(p, g, m);
    if (m.x != 7.0 && m.x != 10.0) col = mix(col, INK, line_(p, g) * 0.95);
/*FRONT*/
    col *= 1.0 + (f2(p * 2.6) - 0.5) * 0.14;                                   // 紙のむら
    col *= mix(0.50, 1.0, S(1.28, 0.55, length((p - vec2(49.0, 42.0)) / vec2(58.0, 50.0))));
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
