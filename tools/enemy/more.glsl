// 2026-12-26 に作り直した敵（floor1.mjs）と、敵99体の案の下絵（Tools/style-samples/foe-look/）が使う部品。parts.glsl のうしろに足して使う

// ---- 曲がった線 ----
vec3 bezAt(vec3 a, vec3 b, vec3 c, float t) { return mix(mix(a, b, t), mix(b, c, t), t); }
/** a→c へ、b のほうへふくらむ線。x＝線までの距離、y＝線のどこか（0〜1） */
vec2 bez(vec3 p, vec3 a, vec3 b, vec3 c)
{
    float best = 1e9, bt = 0.0; vec3 o = a;
    for (int i = 1; i <= 10; i++) { float t = float(i) * 0.1; vec3 e = bezAt(a, b, c, t), u = e - o; float h = clamp(dot(p - o, u) / dot(u, u), 0.0, 1.0); vec3 w = p - o - u * h; float d = dot(w, w); if (d < best) { best = d; bt = t - 0.1 + 0.1 * h; } o = e; }
    return vec2(sqrt(best), bt);
}
/** 曲がった管。r0→r1 */
void tube(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float m, int part)
{
    if (!on(part)) return; vec2 k = bez(p, a, b, c); float d = k.x - mix(r0, r1, k.y);
    if (m == 13.0) flesh(d, max(r0, r1) * 0.6, part); else put(d * 0.9, m, part);
}
/** 曲がった管までの距離だけ（苔などをのせるとき） */
float tubeD(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1) { vec2 k = bez(p, a, b, c); return k.x - mix(r0, r1, k.y); }
/** より合わせた縄 */
void rope(vec3 p, vec3 a, vec3 b, vec3 c, float r, float m, int part)
{
    if (!on(part)) return; vec2 k = bez(p, a, b, c); float L = length(b - a) + length(c - b); vec3 o = bezAt(a, b, c, k.y), u = normalize(bezAt(a, b, c, k.y + 0.02) - o), s = normalize(cross(u, vec3(0.31, 0.2, 1.0))), q = p - o;
    float an = atan(dot(q, cross(u, s)), dot(q, s)), w = sin(an * 3.0 + k.y * L * 3.0 / r); if (put((k.x - r * (0.90 + 0.13 * w)) * 0.75, m, part)) rGroove = smoothstep(-0.55, -0.95, w);
}
/** 節のある背骨。n＝節の数 */
void spine(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float n, int part)
{
    if (!on(part)) return; vec2 k = bez(p, a, b, c); float r = mix(r0, r1, k.y); if (far(k.x - r * 3.2, part)) return;
    float id = clamp(floor(k.y * n), 0.0, n - 1.0), t = (id + 0.5) / n; vec3 o = bezAt(a, b, c, t), u = normalize(bezAt(a, b, c, t + 0.02) - bezAt(a, b, c, t - 0.02)), up = normalize(vec3(0.02, 1.0, 0.25) - u * dot(u, vec3(0.02, 1.0, 0.25))), s = cross(u, up), q = p - o; vec3 l = vec3(abs(dot(q, s)), dot(q, up), dot(q, u));
    float d = k.x - r * (0.62 + 0.42 * pow(abs(sin(k.y * n * 3.14159)), 0.7)); d = smin(d, capsule(l, vec3(r * 0.5, 0.0, 0.0), vec3(r * 1.9, r * 0.35, r * 0.55), r * 0.36, r * 0.16), r * 0.3); d = smin(d, capsule(l, vec3(0.0, r * 0.5, 0.0), vec3(0.0, r * 2.1, r * 0.8), r * 0.36, r * 0.13), r * 0.3);
    put(d * 0.8, 6.0, part);
}

// ---- 歯・口・目 ----
/** 歯の列。q.x＝並ぶ向き、q.y＝のびる向き（0 が歯ぐき）、q.z＝厚み。w＝1本の幅、lg＝長さ、hf＝列の半分の長さ */
void teeth(vec3 q, float w, float lg, float hf, float seed, int part)
{
    if (!on(part) || far(box(q - vec3(0.0, lg * 0.55, 0.0), vec3(hf, lg * 0.70, w * 0.6)), part)) return;
    float id = floor(q.x / w), tx = q.x - (id + 0.5) * w, l = lg * mix(0.62, 1.22, h1(id + seed)), k = clamp(q.y / l, 0.0, 1.0);
    float d = max(length(vec2(tx, q.z)) - w * 0.50 * (1.0 - pow(k, 1.8)), max(-q.y - w * 0.3, q.y - l)); d = max(d, abs(q.x) - hf); if (put(d * 0.55, 6.0, part)) rMark = 0.5;
}
/** 丸くならんだ歯。q＝輪の中心から（y＝のびる向き）、r＝輪の半径、arc＝前からの角度（ラジアン）まで */
void ringTeeth(vec3 q, float r, float w, float lg, float arc, float seed, int part) { teeth(vec3(atan(q.x, -q.z) * r, q.y, length(q.xz) - r), w, lg, arc * r, seed, part); }
/** 丸い体の、横いっぱいの口。q＝体の中心から、d＝体までの距離、r＝半径、op＝開き、cy＝口の高さ、wide＝口の広さ（ラジアン）、cw・lg＝歯の幅と長さ、up＝口の端の上がり。口をくり抜いた距離を返す */
float grin(vec3 q, float d, float r, float op, float cy, float wide, float cw, float lg, float up, float seed, int part)
{
    if (!on(part)) return d; float a = atan(q.x, -q.z), n = clamp(a / wide, -1.0, 1.0), o = op * sqrt(max(1.0 - n * n, 0.0)), y0 = cy + up * n * n, mouth = max(abs(q.y - y0) - o, (abs(a) - wide) * r * 0.8) * 0.8;
    if (put(d + r * 0.22, 7.0, part)) rMark = 0.25;
    if (mouth < 0.07 && abs(d) < 0.25)
    {
        float ax = a * r, id = floor(ax / cw), tx = ax - (id + 0.5) * cw, l1 = lg * mix(0.60, 1.25, h1(id + seed)), l2 = lg * mix(0.50, 1.10, h1(id + seed + 37.0));
        float u = (y0 + o + 0.012 - q.y) / l1, l = (q.y - y0 + o + 0.012) / l2, th = abs(d + r * 0.075) - cw * 0.30;
        float t1 = max(abs(tx) - cw * 0.47 * (1.0 - pow(clamp(u, 0.0, 1.0), 1.8)), max(u - 1.0, -u - 0.25) * 0.10), t2 = max(abs(tx) - cw * 0.45 * (1.0 - pow(clamp(l, 0.0, 1.0), 1.8)), max(l - 1.0, -l - 0.25) * 0.10);
        if (put(max(max(min(t1, t2), th), abs(a) * r - wide * r * 0.96) * 0.5, 6.0, part)) rMark = 0.5;
    }
    return max(d, -mouth);
}
/** ひとみのある目玉。g＝見ている向き */
void ball(vec3 p, vec3 c, float r, vec3 g, int part) { if (on(part) && put(length(p - c) - r, 14.0, part)) rMark = dot(normalize(p - c), normalize(g)); }
/** 石や木にあいた、光る目のあな。d から くり抜いた距離を返す（m＝左右を折りたたんだ位置） */
float socket(vec3 m, vec3 c, float r, float d, int part) { glow(m, c + vec3(0.0, 0.0, r * 0.75), r * 0.62, part); return smax(d, -(length(m - c) - r), 0.01); }

// ---- 体 ----
/** そで。先が広がって、口があいている */
void sleeve(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float m, int up, int lo)
{
    if (on(up)) put(capsule(p, a, b, r0, r0 * 1.05) - 0.004 * sin(p.y * 70.0 + p.x * 30.0), m, up);
    if (!on(lo)) return; vec3 u = normalize(c - b); float L = length(c - b), h = dot(p - b, u), r = length(p - b - u * h), w = mix(r0, r1, smoothstep(0.0, L, h)); float d = max(abs(r - w) - 0.010, max(-h - 0.03, h - L)); d = min(d, length(p - b) - r0 * 1.04); put(d * 0.75, m, lo);
}
/** お世話係の衣。fat＝太さ、top＝肩の高さ */
void smock(vec3 p, float fat)
{
    float top = CHEST.y + 0.12; robe(p, top, 0.140 * fat, 0.265 * fat, 15.0);
    if (on(TORSO))
    {
        vec3 q = p - vec3(CHEST.x, CHEST.y + 0.07, CHEST.z); float a = atan(q.x, -q.z);
        put(max(abs(ell(q, vec3(0.230, 0.150, 0.200) * fat)) - 0.011, -q.y - 0.055 - 0.018 * sin(a * 9.0)) * 0.7, 17.0, TORSO);
        float t = clamp((top - p.y) / (top - 0.03), 0.0, 1.0); vec2 c = mix(CHEST.xz, vec2(0.0, 0.04), t); float r = length((p.xz - c) * vec2(1.0, 1.10)) - mix(0.140 * fat, 0.265 * fat, t * t * 0.6 + t * 0.4);
        if (put(max(abs(r - 0.004) - 0.014, abs(p.y - HIP.y - 0.06) - 0.017) * 0.7, 12.0, TORSO)) rGroove = smoothstep(0.5, 1.0, sin(a * 60.0 + p.y * 90.0));
    }
}
/** お面。mouth＝口の形（0 線・1 笑い・2 丸・3 なし） */
void mask0(vec3 h, vec3 r, int mouth, float m, int part)
{
    if (!on(part) || far(length(h) - 0.40, part)) return; vec3 k = vec3(abs(h.x), h.yz); vec3 g = h / (r / vec3(0.165, 0.205, 0.200)), gk = vec3(abs(g.x), g.yz);
    float f = ell(h, r), d = smax(abs(f) - 0.013, h.z + 0.05, 0.02); d = smin(d, capsule(g, vec3(0.0, 0.045, -0.192), vec3(0.0, -0.035, -0.214), 0.016, 0.022), 0.02); d = smin(d, capsule(gk, vec3(0.020, 0.080, -0.186), vec3(0.110, 0.074, -0.150), 0.013, 0.010), 0.02);
    float hole = length((gk.xy - vec2(0.066, 0.028)) * vec2(1.0, 1.20)) - 0.031, mo = mouth == 0 ? max(abs(g.y + 0.098) - 0.009, gk.x - 0.052) : mouth == 1 ? max(abs(g.y + 0.110 - 5.0 * gk.x * gk.x) - 0.013, gk.x - 0.082) : mouth == 2 ? length(g.xy + vec2(0.0, 0.102)) - 0.030 : 9.0;
    d = max(d, -max(min(hole, mo), h.z)); put(d * 0.75, m, part); put(ell(h, r * 0.86), 7.0, part); glow(gk, vec3(0.064, 0.028, -0.150), 0.022, part);
}
/** 虫の足。a→b→c */
void leg(vec3 p, vec3 a, vec3 b, vec3 c, float r, float m, int part) { if (!on(part)) return; float d = min(capsule(p, a, b, r, r * 0.8), min(capsule(p, b, c, r * 0.85, r * 0.22), length(p - b) - r * 1.18)); if (m == 13.0) flesh(d, r * 0.6, part); else put(d * 0.9, m, part); }

// ---- 物 ----
/** ろうそく。c＝下の中心、h＝高さ、r＝太さ、fire＝炎の長さ（0 なら消えている） */
void candle(vec3 p, vec3 c, float h, float r, float fire, int part)
{
    if (!on(part) || far(capsule(p, c, c + vec3(0.0, h + fire, 0.0), r * 1.9, r * 1.9), part)) return;
    vec3 q = p - c; float a = atan(q.z, q.x), low = h * (0.45 + 0.30 * sin(a * 3.0 + c.x * 19.0) + 0.12 * sin(a * 7.0)), w = r * (1.0 + 0.20 * smoothstep(low - r * 0.5, low, q.y)); put(max(length(q.xz) - w, abs(q.y - h * 0.5) - h * 0.5) * 0.7, 23.0, part);
    put(capsule(q, vec3(0.0, h, 0.0), vec3(r * 0.10, h + r * 0.9, 0.0), r * 0.13, r * 0.10), 27.0, part); if (fire > 0.0) flame(p, c + vec3(0.0, h + r * 0.55, 0.0), vec3(0.0, 1.0, 0.0), fire, part);
}
/** 鐘。c＝上の中心、k＝高さ */
void bell(vec3 p, vec3 c, float k, float m, int part)
{
    if (!on(part) || far(length(p - c + vec3(0.0, k * 0.5, 0.0)) - k * 0.80, part)) return; vec3 q = (p - c) / k; float y = -q.y, r = length(q.xz), w = 0.15 + 0.17 * smoothstep(-0.02, 0.22, y) + 0.05 * y + 0.13 * smoothstep(0.60, 1.0, y);
    float d = min(max(abs(r - w) - 0.026, max(-y, y - 1.0)), max(r - 0.20, abs(y) - 0.035)); d = min(d, length(vec2(length(q.xy - vec2(0.0, 0.10)) - 0.085, q.z)) - 0.030); if (put(d * k * 0.65, m, part)) rGroove = smoothstep(0.016, 0.0, min(abs(y - 0.30), min(abs(y - 0.36), abs(y - 0.80)))); put((length(q + vec3(0.0, 0.98, 0.0)) - 0.095) * k, 11.0, part);
}
/** 鍵。a＝輪のほう、b＝歯のほう */
void key0(vec3 p, vec3 a, vec3 b, float k, float m, int part)
{
    if (!on(part) || far(capsule(p, a, b, 0.13 * k, 0.13 * k), part)) return; vec3 u = normalize(b - a), s = normalize(cross(u, vec3(0.0, 0.25, 1.0))), n = cross(u, s), q = p - a; float L = length(b - a); vec3 l = vec3(dot(q, s), dot(q, u), dot(q, n)) / k; L /= k;
    float d = capsule(l, vec3(0.0), vec3(0.0, L, 0.0), 0.017, 0.017); vec2 c = vec2(abs(l.x) - 0.044, l.y + 0.030); d = min(d, length(vec2(length(c) - 0.042, l.z)) - 0.014); d = min(d, length(vec2(length(vec2(l.x, l.y + 0.092)) - 0.042, l.z)) - 0.014);
    d = min(d, max(box(l - vec3(0.055, L - 0.060, 0.0), vec3(0.055, 0.050, 0.012)), -box(l - vec3(0.080, L - 0.060, 0.0), vec3(0.032, 0.012, 0.03)))); d = min(d, length(l - vec3(0.0, 0.06, 0.0)) - 0.026); put(d * k * 0.85, m, part);
}
/** 小びん。中が光る */
void vial(vec3 p, vec3 c, float k, int part)
{
    if (!on(part) || far(length(p - c) - 0.16 * k, part)) return; vec3 q = (p - c) / k; float d = smin(length(q * vec3(1.0, 0.9, 1.0)) - 0.066, capsule(q, vec3(0.0, 0.04, 0.0), vec3(0.0, 0.105, 0.0), 0.026, 0.026), 0.02); if (put(d * k, 22.0, part)) rMark = smoothstep(0.02, -0.01, q.y); put((max(length(q.xz) - 0.024, abs(q.y - 0.128) - 0.018)) * k, 12.0, part);
}
/** 紙（カードや地図）。n＝向き、sz＝半分の大きさ */
void sheet(vec3 p, vec3 c, vec3 up, vec3 n, vec2 sz, float curl, int part)
{
    if (!on(part)) return; n = normalize(n); up = normalize(up - n * dot(n, up)); vec3 s = cross(up, n), q = p - c; vec3 l = vec3(dot(q, s), dot(q, up), dot(q, n)); l.z += curl * l.x * l.x + curl * 0.5 * l.y * l.y; float o = max(abs(l.x) - sz.x, abs(l.y) - sz.y);
    if (put(max(o, abs(l.z) - 0.006) * 0.7, 25.0, part)) { vec2 g = abs(l.xy) / sz; rGroove = smoothstep(0.03, 0.0, abs(max(g.x, g.y) - 0.84)) * 0.7 + smoothstep(0.55, 0.62, noise(vec3(l.xy * 26.0 / max(sz.x * 6.0, 0.6), 3.0))) * step(max(g.x, g.y), 0.76) * 0.55; }
}
/** 苔のかたまり（毛のような表面）。d＝もとの形までの距離 */
void moss(vec3 p, float d, float th, int part) { if (!on(part) || d > 0.3) { if (on(part)) put(d - th, 28.0, part); return; } float l = noise(p * 8.0 + 2.0), s = noise(p * vec3(34.0, 13.0, 34.0)); put((d - th * (0.10 + 0.75 * l + 0.60 * s)) * 0.60, 28.0, part); }
/** 石のかたまり。形を自由に決めて、割れ目と苔をつける */
void stone(vec3 p, float d, float k, int part) { if (!on(part)) return; if (d > 0.16) { put(d - 0.02, 16.0, part); return; } vec2 s = slabs(p * k); if (put((d + 0.022 - s.x * 0.36 - (fbm(p * 7.0) - 0.5) * 0.030) * 0.75, 16.0, part)) rGroove = s.y; }
/** 小さな石ころ。床に散らばる */
void pebbles(vec3 p, float y, float seed, int part) { for (int i = 0; i < 5; i++) { float a = float(i) * 1.7 + seed, r = 0.42 + 0.34 * h1(a), k = 0.030 + 0.030 * h1(a + 3.0); rock(p, vec3(cos(a) * r * 1.25, y + k * 0.7, sin(a) * r * 0.8), vec3(k * 1.5, k, k * 1.2), a, part); } }

// ---- 生き物 ----
/** 立って歩くねずみ。c＝足もと、k＝大きさ、a＝向き */
void rat(vec3 p, vec3 c, float k, float a, int part)
{
    if (!on(part)) return; vec3 q = turn(p - c, a) / k; if (far((length(q - vec3(0.0, 0.24, 0.06)) - 0.42) * k, part)) return;
    gK = k; vec3 m = vec3(abs(q.x), q.yz); float d = smin(ell(q - vec3(0.0, 0.165, 0.02), vec3(0.120, 0.155, 0.115)), ell(q - vec3(0.0, 0.350, -0.045), vec3(0.086, 0.080, 0.088)), 0.06); d = smin(d, capsule(q, vec3(0.0, 0.335, -0.10), vec3(0.0, 0.305, -0.195), 0.052, 0.020), 0.03);
    flesh(d - 0.004 * sin(q.y * 90.0 + q.x * 40.0), 0.03, part); flesh(capsule(m, vec3(0.055, 0.060, -0.02), vec3(0.062, 0.022, -0.095), 0.044, 0.026), 0.02, part); vec3 e = m - vec3(0.082, 0.435, 0.0); flesh(max(length(e * vec3(1.0, 1.0, 2.6)) - 0.066, -(length((e + vec3(0.0, 0.0, 0.022)) * vec3(1.0, 1.0, 2.0)) - 0.048)) * 0.5, 0.012, part);
    glow(m, vec3(0.038, 0.368, -0.112), 0.017, part); put(length(q - vec3(0.0, 0.306, -0.214)) - 0.016, 27.0, part); put(box(q - vec3(0.0, 0.270, -0.180), vec3(0.014, 0.022, 0.005)), 6.0, part);
    flesh(horn(m, vec3(0.088, 0.230, -0.03), vec3(0.130, 0.205, -0.11), vec3(0.055, 0.265, -0.165), 0.026, 0.020, 0.016), 0.012, part); flesh(horn(q, vec3(0.0, 0.06, 0.10), vec3(0.06, 0.03, 0.27), vec3(0.03, 0.13, 0.42), 0.022, 0.014, 0.004), 0.02, part); gK = 1.0;
}
/** 節のある長い体（百足・虫）。石の瓦のような背中と、左右の足 */
void centi(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float n, float m, int part)
{
    if (!on(part)) return; vec2 k = bez(p, a, b, c); float r = mix(r0, r1, k.y); if (far(k.x - r * 3.4, part)) return;
    float u0 = k.y * n, id = clamp(floor(u0), 0.0, n - 1.0), fr = clamp(u0 - id, 0.0, 1.0); vec3 o = bezAt(a, b, c, (id + 0.5) / n), u = normalize(bezAt(a, b, c, k.y + 0.02) - bezAt(a, b, c, k.y - 0.02)), up = normalize(vec3(0.02, 1.0, 0.9) - u * dot(u, vec3(0.02, 1.0, 0.9))), s = cross(u, up), q = p - o; vec3 l = vec3(abs(dot(q, s)), dot(q, up), dot(q, u)); float L = length(c - a) / n;
    vec3 w = p - bezAt(a, b, c, k.y); float hu = dot(w, up) / r; float d = k.x - r * (0.80 + 0.26 * fr * smoothstep(-0.6, 0.2, hu)); if (put(d * 0.62, hu > -0.35 ? m : 13.0, part)) rGroove = smoothstep(0.10, 0.02, fr) * 0.9;
    vec3 e = vec3(r * 2.1, -r * 0.75, r * 0.35); put(min(capsule(l, vec3(r * 0.7, -r * 0.35, 0.0), e, r * 0.20, r * 0.15), capsule(l, e, e + vec3(r * 0.75, -r * 1.10, r * 0.30), r * 0.15, r * 0.03)) * 0.8, 12.0, part);
}
/** ほうきの先。a＝付け根、u＝のびる向き、L＝長さ、w＝先の太さ */
void broom(vec3 p, vec3 a, vec3 u, float L, float w, int part)
{
    if (!on(part)) return; u = normalize(u); vec3 q = p - a; float h = dot(q, u); vec3 o = q - u * h; float t = clamp(h / L, 0.0, 1.0), r = length(o), an = atan(dot(o, cross(u, vec3(0.3, 0.1, 1.0))), dot(o, normalize(vec3(0.3, 0.1, 1.0)))), R0 = mix(w * 0.30, w, pow(t, 0.7)), l = L * (0.92 + 0.10 * sin(an * 5.0) + 0.05 * sin(an * 13.0));
    float st = sin(an * 17.0 + t * 5.0); if (put(max(r - R0 - 0.010 * st, max(-h, h - l)) * 0.55, 12.0, part)) rGroove = smoothstep(-0.2, -0.9, st); for (int i = 0; i < 2; i++) { float y = L * (0.10 + 0.13 * float(i)); if (put(max(abs(h - y) - 0.014, r - mix(w * 0.30, w, pow(y / L, 0.7)) - 0.018) * 0.8, 11.0, part)) rGroove = 0.0; }
}
/** 置き物の頭がい骨。どの部品にも付けられる */
void skull1(vec3 p, vec3 c, float a, float nod, float k, int part)
{
    if (!on(part) || far(length(p - c) - 0.27 * k, part)) return; vec3 h = tilt(turn(p - c, a), nod) / k, m = vec3(abs(h.x), h.yz); gK = k;
    float d = ell(h - vec3(0.0, 0.040, 0.020), vec3(0.175, 0.160, 0.190)); d = smin(d, ell(h - vec3(0.0, -0.090, -0.095), vec3(0.092, 0.085, 0.085)), 0.05); d = smin(d, ell(m - vec3(0.115, -0.032, -0.105), vec3(0.042, 0.024, 0.055)), 0.03); float full = d;
    d = smax(d, -(length((m - vec3(0.070, 0.008, -0.178)) * vec3(1.0, 1.10, 0.8)) - 0.052), 0.014); d = smax(d, -(length((m - vec3(0.010, -0.060, -0.190)) * vec3(1.6, 0.8, 1.0)) - 0.026), 0.010); put(d, 6.0, part); put(full + 0.045, 7.0, part);
    if (put(max(max(abs(h.y + 0.125) - 0.030, d - 0.006), h.z + 0.10) * 0.8, 6.0, part)) { rMark = 0.5; rGroove = max(smoothstep(0.30, 0.10, abs(sin(h.x * 74.0))), smoothstep(0.006, 0.002, abs(h.y + 0.125))); } gK = 1.0;
}
/** 小さなきのこ。u＝のびる向き、m＝かさの材質 */
void shroom(vec3 p, vec3 c, vec3 u, float k, float m, int part)
{
    u = normalize(u); if (!on(part) || far(length(p - c - u * 0.14 * k) - 0.20 * k, part)) return; vec3 s = normalize(cross(u, vec3(0.3, 0.1, 1.0))), n = cross(u, s), q = p - c, l = vec3(dot(q, s), dot(q, u), dot(q, n)) / k; gK = k; float r = length(l.xz), a = atan(l.x, l.z);
    put(max(r - 0.034 - 0.020 * smoothstep(0.10, -0.02, l.y), abs(l.y - 0.085) - 0.105) * 0.8, 23.0, part); vec3 g = l - vec3(0.0, 0.165, 0.0); float d = smax(ell(g, vec3(0.135, 0.115, 0.135)), -g.y - 0.004, 0.012); put(d, m, part); put(max(r - 0.120, abs(g.y + 0.010) - 0.008) + 0.004 * sin(a * 24.0), 23.0, part);
    for (int i = 0; i < 5; i++) { float t = float(i), y = 0.45 + 0.50 * h1(t + k * 7.0), b = t * 2.4 + k * 3.0; vec3 w = vec3(sqrt(1.0 - y * y) * sin(b), y, sqrt(1.0 - y * y) * cos(b)); put(length(g - w * vec3(0.135, 0.115, 0.135)) - 0.018 - 0.010 * h1(t + 9.0), 23.0, part); } gK = 1.0;
}
/** 骨の指1本。3つの節。先はとがる */
void finger(vec3 p, vec3 a, vec3 b, vec3 c, vec3 d, float r, int part) { bone(p, a, b, r, part); bone(p, b, c, r * 0.88, part); if (on(part)) put(capsule(p, c, d, r * 0.82, r * 0.16), 6.0, part); }
/** 四つ足や魚の、横にならんだあばら。a→b に n 本、r0→r1 の太さ。下は開いている */
void ribRow(vec3 p, vec3 a, vec3 b, float r0, float r1, float n, float th, int part)
{
    if (!on(part)) return; float h = along(p, a, b), t = (clamp(floor(h * n), 0.0, n - 1.0) + 0.5) / n; vec3 q = p - mix(a, b, t); float r = mix(r0, r1, t) * (1.0 - 0.35 * pow(abs(t - 0.4) * 1.5, 2.0));
    q.z += 0.22 * q.y; float e = length(q.xy * vec2(1.12, 0.92)) - r, d = length(vec2(e, q.z)) - th * (1.0 - 0.45 * smoothstep(0.0, -r, q.y)); d = smax(d, -(length(q.xy + vec2(0.0, r * 1.05)) - r * 0.42), 0.02); put(d * 0.75, 6.0, part);
}
/** 光る火の玉・炎（uMouth の色） */
void wisp(vec3 p, vec3 c, vec3 u, float k, int part) { if (!on(part)) return; vec3 q = p - c; float h = dot(q, normalize(u)); vec3 o = q - normalize(u) * h; o.x -= 0.03 * k * sin(h / k * 13.0); float t = clamp(h / k, 0.0, 1.0); if (put((length(vec3(o.x, min(h, 0.0) + max(h - k, 0.0), o.z)) - k * 0.26 * (1.0 - t) * (0.75 + 0.6 * sin(t * 3.0))) * 0.45, 18.0, part)) rMark = 0.85 - 0.5 * t; }
/** 星の形（平面）。r＝大きさ */
float star5(vec2 p, float r) { float an = 0.6283185, a = mod(atan(p.x, p.y) + an, 2.0 * an) - an; vec2 q = length(p) * vec2(cos(a), abs(sin(a))), A = vec2(r, 0.0), B = 0.45 * r * vec2(cos(an), sin(an)), e = B - A; return -dot(q - A, normalize(vec2(-e.y, e.x))); }
/** ハートの形（平面）と、ふくらんだハート */
float heart2(vec2 p, float r) { p /= r; p.x = abs(p.x); float d = length(p - vec2(0.50, 0.40)) - 0.56; return min(d, max(dot(p + vec2(0.0, 1.0), vec2(0.763, -0.646)), p.y - 0.42)) * r; }
float heart3(vec3 q, float r) { float d = heart2(q.xy, r); return (length(vec2(max(d + 0.50 * r, 0.0), q.z * 1.05)) - 0.50 * r) * 0.9; }
/** 小さな心臓。管のきれはし付き。c＝中心、k＝大きさ、a＝向き */
void heart0(vec3 p, vec3 c, float k, float a, float m, int part)
{
    if (!on(part) || far(length(p - c) - k * 1.9, part)) return; vec3 q = roll(turn(p - c, a), 0.12); if (put(heart3(q, k) + 0.02 * k * noise(q * 9.0 / k), m, part)) { rMark = 0.55; rGroove = crack(q * 0.9 / k + 3.0, 0.035) * 0.8; }
    vec3 z = vec3(0.0); put(min(tubeD(q, vec3(-0.12, 0.45, 0.0) * k, vec3(-0.10, 1.05, 0.0) * k, vec3(0.45, 1.15, 0.05) * k, k * 0.20, k * 0.17), min(capsule(q, vec3(-0.42, 0.60, 0.0) * k, vec3(-0.62, 1.10, 0.0) * k, k * 0.15, k * 0.13), capsule(q, vec3(0.05, 0.95, 0.0) * k, vec3(0.02, 1.36, 0.0) * k, k * 0.11, k * 0.09))), 26.0, part);
}
/** 白い兵ひとり（小さめ）。c＝足もと、k＝大きさ */
void soldier(vec3 p, vec3 c, float k, int body, int head, int legs)
{
    vec3 q = (p - c) / k, m = vec3(abs(q.x), q.yz); gK = k;
    if (on(legs)) { put(capsule(m, vec3(0.085, 0.56, 0.0), vec3(0.105, 0.11, 0.02), 0.078, 0.060), 24.0, legs); put(length(m - vec3(0.098, 0.33, -0.01)) - 0.074, 24.0, legs); put(max(ell(m - vec3(0.108, 0.045, -0.050), vec3(0.068, 0.058, 0.130)), -m.y + 0.0), 24.0, legs); }
    if (on(body)) { put(smin(ell(q - vec3(0.0, 0.90, 0.0), vec3(0.190, 0.190, 0.150)), ell(q - vec3(0.0, 0.66, 0.0), vec3(0.150, 0.130, 0.130)), 0.05), 24.0, body); float a = atan(q.x, -q.z), r = length(q.xz * vec2(1.0, 1.12)); put(max(abs(r - 0.165 - 0.16 * max(0.68 - q.y, 0.0) - 0.008 * sin(a * 10.0)) - 0.010, max(q.y - 0.68, 0.44 + 0.02 * sin(a * 14.0) - q.y)) * 0.7, 15.0, body); put(max(abs(r - 0.176) - 0.012, abs(q.y - 0.675) - 0.024), 17.0, body); }
    if (on(head)) { put(ell(q - vec3(0.0, 1.265, -0.03), vec3(0.138, 0.195, 0.152)), 24.0, head); put(torus(q - vec3(0.0, 1.085, -0.01), vec3(0.100, 1.0, 0.090), 0.030), 17.0, head); } gK = 1.0;
}
/** むさぼる白が飲みこんだもの（頭がい骨・骨・剣）までの距離 */
float eaten(vec3 w)
{
    vec3 q = w - vec3(-0.02, 0.76, 0.02), m = vec3(abs(q.x), q.yz); float d = min(ell(q - vec3(0.0, 0.04, 0.0), vec3(0.165, 0.150, 0.165)), ell(q - vec3(0.0, -0.105, -0.04), vec3(0.095, 0.080, 0.090))); d = max(d, -(length((m - vec3(0.070, 0.015, -0.10)).xy) - 0.048)); d = max(d, -(length(q.xy + vec2(0.0, 0.055)) - 0.022));
    vec3 a = vec3(0.28, 1.06, 0.0), b = vec3(0.10, 1.26, 0.0); d = min(d, min(capsule(w, a, b, 0.024, 0.024), min(length(w - a) - 0.048, length(w - b) - 0.048))); a = vec3(-0.34, 1.10, 0.0); b = vec3(-0.18, 1.22, 0.0); d = min(d, min(capsule(w, a, b, 0.022, 0.022), min(length(w - a) - 0.044, length(w - b) - 0.044)));
    a = vec3(0.30, 0.60, 0.0); b = vec3(0.22, 0.88, 0.0); d = min(d, min(capsule(w, a, b, 0.022, 0.022), min(length(w - a) - 0.042, length(w - b) - 0.042))); a = vec3(-0.30, 0.52, 0.0); b = vec3(-0.12, 0.46, 0.0); return min(d, min(capsule(w, a, b, 0.022, 0.022), min(length(w - a) - 0.042, length(w - b) - 0.042)));
}

// ---- ボスの部品 ----
/** 墓石の形の歯。c＝付け根のまん中、u＝のびる向き、n＝前の向き、w＝はばの半分、l＝長さ */
void tomb(vec3 p, vec3 c, vec3 u, vec3 n, float w, float l, float seed, int part)
{
    if (!on(part) || far(length(p - c - u * l * 0.5) - l * 0.75 - w, part)) return; n = normalize(n - u * dot(n, u)); vec3 s = cross(u, n), q = p - c; vec3 e = vec3(dot(q, s), dot(q, u), dot(q, n));
    float o = max(length(vec2(e.x, max(e.y - l + w, 0.0))) - w, -e.y - 0.05), d = max(o, abs(e.z) - w * 0.62) - 0.012 - 0.016 * (noise(p * 9.0 + seed) - 0.5); d += 0.03 * smoothstep(0.62, 0.74, noise(p * 6.0 + seed * 3.0));
    if (put(d * 0.8, 6.0, part)) { float ln = step(abs(fract((e.y - l * 0.30) / 0.075) - 0.5), 0.16) * step(abs(e.x), w * 0.55) * step(l * 0.30, e.y) * step(e.y, l * 0.72); rGroove = max(ln * step(0.40, noise(vec3(e.x * 34.0, floor(e.y / 0.075) * 5.0, seed))) * 0.9, crack(p * 2.6 + seed, 0.030) * 0.8) + smoothstep(0.012, 0.0, abs(o + 0.035)) * 0.5; }
}
/** 石の柱の胴。n＝だんの数 */
void drum(vec3 p, vec3 a, vec3 b, float r0, float r1, float n, int part)
{
    if (!on(part) || far(capsule(p, a, b, max(r0, r1) * 1.2, max(r0, r1) * 1.2), part)) return; vec3 u = normalize(b - a), s = normalize(cross(u, vec3(0.13, 0.21, 1.0))), t = cross(u, s), q = p - a; float L = length(b - a), h = dot(q, u), an = atan(dot(q, t), dot(q, s)), k = clamp(h / L, 0.0, 1.0), r = mix(r0, r1, k), f = fract(k * n), j = min(f, 1.0 - f) * L / n;
    float d = max(length(q - u * h) - r + 0.012 * pow(abs(sin(an * 6.0)), 3.0) + 0.030 * smoothstep(0.028, 0.0, j), max(-h, h - L)) - 0.010 - 0.018 * (fbm(p * 7.0) - 0.5); if (put(d * 0.8, 16.0, part)) rGroove = smoothstep(0.020, 0.004, j) + crack(p * 1.7 + n, 0.024) * 0.8;
}
/** 火皿の炎だけ。皿と別の部品にすると、火だけを消せる */
void bowlFire(vec3 p, vec3 c, float r, float fire, int part) { flame(p, c + vec3(0.0, 0.02, 0.0), vec3(0.05, 1.0, 0.0), fire, part); flame(p, c + vec3(-r * 0.45, 0.0, -r * 0.2), vec3(-0.20, 1.0, 0.0), fire * 0.62, part); flame(p, c + vec3(r * 0.45, 0.0, -r * 0.1), vec3(0.22, 1.0, 0.0), fire * 0.55, part); }
/** 火皿。c＝ふちのまん中、r＝半径、fire＝炎の高さ（0 なら消えている） */
void bowl(vec3 p, vec3 c, float r, float fire, int part)
{
    if (!on(part) || far(length(p - c) - r * 1.3 - fire * 1.15, part)) return; vec3 q = p - c; float a = atan(q.z, q.x), l = length(q.xz);
    put(max(abs(ell(q, vec3(r, r * 0.62, r))) - 0.020, q.y - 0.010), 21.0, part); put(length(vec2(l - r, q.y)) - 0.030, 21.0, part); put(length(q + vec3(0.0, r * 0.68, 0.0)) - r * 0.26, 21.0, part); if (put(max(ell(q + vec3(0.0, 0.02, 0.0), vec3(r * 0.93, r * 0.20, r * 0.93)) - 0.03 * noise(q * 17.0), -q.y - 0.05), fire > 0.0 ? 27.0 : 27.0, part)) rGroove = 0.0;
    if (fire > 0.0) bowlFire(p, c, r, fire, part);
    else for (int i = 0; i < 3; i++) { float t = float(i); if (put(tubeD(p, c + vec3(0.05 * t - 0.05, 0.05, 0.0), c + vec3(0.10 - 0.08 * t, 0.22, 0.0), c + vec3(-0.04 + 0.06 * t, 0.36 + 0.05 * t, 0.0), 0.016, 0.005), 27.0, part)) rGroove = 0.0; }
}
/** 棺のかつぎ手（探検隊のがい骨）。c＝足もと、k＝大きさ、st＝歩幅の向き */
void bearer0(vec3 p, vec3 c, float k, float st, int body, int thR, int shR, int thL, int shL, int armR, int foreR, int armL, int foreL, int head)
{
    vec3 q = (p - c) / k; float f = capsule(q, vec3(0.0, 0.1, 0.0), vec3(0.0, 1.5, 0.0), 0.55, 0.45) * k; if (f > 0.14) { if (f < R.x) R = vec2(f, 13.0); return; }      // どの部品だけを描くときも、遠さを置く（置かないと、光線が通りすぎる）
    gK = k;
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? 1.0 : -1.0, z = st * s; vec3 a = vec3(s * 0.10, 0.78, 0.0), b = vec3(s * 0.14, 0.45, -0.10 - 0.16 * z), e = vec3(s * 0.14, 0.085, 0.06 - 0.26 * z); if (z < 0.0) { b.z = 0.02; e = vec3(s * 0.14, 0.11, 0.34); }
        int U = i == 0 ? thR : thL, L = i == 0 ? shR : shL, A = i == 0 ? armR : armL, F = i == 0 ? foreR : foreL;
        put(capsule(q, a, b, 0.036, 0.030), 6.0, U);
        if (on(L)) { put(min(length(q - b) - 0.050, capsule(q, b, e, 0.030, 0.026)), 6.0, L); put(min(capsule(q, e, e + vec3(0.0, -0.045, -0.10), 0.040, 0.034), capsule(q, e + vec3(0.0, -0.045, -0.10), e + vec3(0.0, -0.060, -0.19), 0.034, 0.018)), 12.0, L); put(capsule(q, mix(b, e, 0.55), e, 0.050, 0.052), 12.0, L); }
        vec3 sh = vec3(s * 0.20, 1.22, 0.0), el = vec3(s * 0.38, 1.02, -0.10), ha = vec3(s * 0.27, 1.27, -0.20); put(capsule(q, sh, el, 0.034, 0.028), 6.0, A);
        if (on(F)) { put(min(length(q - el) - 0.044, capsule(q, el, ha, 0.028, 0.024)), 6.0, F); put(ell(q - ha - vec3(0.0, 0.03, 0.0), vec3(0.050, 0.055, 0.060)), 6.0, F); }
    }
    if (on(body)) { float a = atan(q.x, -q.z), y = 1.28 - q.y, r = length(q.xz * vec2(0.92, 1.12)); put(max(r - 0.150 - 0.10 * smoothstep(0.0, 0.16, y) + 0.05 * smoothstep(0.18, 0.42, y) - 0.10 * max(y - 0.42, 0.0) - 0.010 * sin(a * 9.0), max(-y, y - 0.72 - 0.05 * sin(a * 11.0))) * 0.7, 15.0, body); put(max(abs(r - 0.205) - 0.014, abs(y - 0.45) - 0.026), 12.0, body); put(max(abs(dot(q - vec3(0.0, 1.06, 0.0), normalize(vec3(0.6, 0.8, 0.0)))) - 0.024, r - 0.258), 12.0, body); }
    gK = 1.0; skull1(p, c + vec3(0.0, 1.46, -0.10) * k, 0.0, 0.06, 0.95 * k, head);
}
/** 手足を分けないかつぎ手（下絵用） */
void bearer(vec3 p, vec3 c, float k, float st, int body, int leg, int arm, int head) { bearer0(p, c, k, st, body, leg, leg, leg, leg, arm, arm, arm, arm, head); }
/** 背もたれの高い椅子。a＝向き */
void chair0(vec3 p, vec3 c, float a, float k, int part)
{
    if (!on(part) || far(length(p - c - vec3(0.0, 0.6 * k, 0.0)) - 0.85 * k, part)) return; vec3 q = turn(p - c, a) / k, m = vec3(abs(q.x), q.yz); gK = k;
    put(box(m - vec3(0.215, 0.62, 0.20), vec3(0.028, 0.62, 0.028)) - 0.008, 12.0, part); put(box(m - vec3(0.215, 0.235, -0.19), vec3(0.026, 0.235, 0.026)) - 0.008, 12.0, part); put(box(q - vec3(0.0, 0.47, 0.0), vec3(0.240, 0.026, 0.220)) - 0.008, 12.0, part); put((box(q - vec3(0.0, 0.525, -0.01), vec3(0.185, 0.020, 0.170)) - 0.026), 17.0, part);
    float tp = 1.12 + 0.12 * cos(q.x * 7.0); put(max(max(abs(q.z - 0.20) - 0.020, m.x - 0.200), max(q.y - tp, 0.74 - q.y)), 12.0, part); put(max(max(abs(q.z - 0.175) - 0.012, m.x - 0.140), max(q.y - tp + 0.07, 0.80 - q.y)), 17.0, part); put(length(m - vec3(0.215, 1.285, 0.20)) - 0.044, 6.0, part); put(length(q - vec3(0.0, 1.275, 0.20)) - 0.055, 6.0, part); gK = 1.0;
}
/** 椅子にすわった影の家来 */
void shade0(vec3 p, vec3 c, float a, float k, float lean, int part)
{
    if (!on(part) || far(length(p - c - vec3(0.0, 0.75 * k, 0.0)) - 0.80 * k, part)) return; vec3 q = turn(p - c, a) / k, m = vec3(abs(q.x), q.yz); gK = k; vec3 hd = vec3(0.03 * lean, 1.22, -0.06);
    float d = smin(ell(q - vec3(0.0, 0.86, 0.02), vec3(0.175, 0.250, 0.130)), ell(q - vec3(0.0, 0.62, -0.02), vec3(0.185, 0.110, 0.180)), 0.06); d = smin(d, capsule(m, vec3(0.095, 0.62, -0.05), vec3(0.120, 0.59, -0.32), 0.082, 0.068), 0.04); d = smin(d, capsule(m, vec3(0.120, 0.59, -0.32), vec3(0.125, 0.10, -0.30), 0.066, 0.050), 0.03); d = smin(d, capsule(m, vec3(0.170, 1.00, 0.0), vec3(0.245, 0.76, -0.08), 0.058, 0.046), 0.04); d = smin(d, capsule(m, vec3(0.245, 0.76, -0.08), vec3(0.205, 0.68, -0.27), 0.044, 0.036), 0.03); d = smin(d, ell(q - hd, vec3(0.115, 0.145, 0.125)), 0.05); d = smin(d, capsule(m, vec3(0.125, 0.10, -0.30), vec3(0.130, 0.06, -0.42), 0.052, 0.036), 0.03);
    put(d * 0.9, 27.0, part); if (put(length((vec3(abs(q.x - hd.x), q.yz) - vec3(0.045, 1.235, -0.170)) * vec3(0.8, 1.5, 1.0)) - 0.021, 14.0, part)) rMark = 2.0; gK = 1.0;
}
