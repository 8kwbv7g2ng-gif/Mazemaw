// 特殊効果20種の立体（rare.glsl の後ろに差しこむ。put・unSword・tri・scrawl・flower・patchOn は rare.glsl の物を使う）。
// 1種に持ち主は1人なので、その人の服や持ち物の色でそろえ、data/gear.json の手がかりの文（hint）に書いた跡を1つか2つ、大きく見せる。

/** 太さが変わる棒 */
float cone(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
/** 3点を通る、なめらかな線。x＝線までの距離、y＝線の上の場所（0〜1） */
vec2 curve(vec3 p, vec3 a, vec3 b, vec3 c)
{
    vec2 r = vec2(9.0, 0.0); vec3 q = a;
    for (int i = 1; i <= 12; i++) { float t = float(i) / 12.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t), pa = p - q, ba = n - q; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0), d = length(pa - ba * h); if (d < r.x) r = vec2(d, (float(i) - 1.0 + h) / 12.0); q = n; }
    return r;
}
/** とげ。v は根もとが原点で、とげの向きが z */
float spike(vec3 v, float r, float h) { float t = clamp(v.z / h, 0.0, 1.0); return max(length(v.xy) - r * (1.0 - t) - 0.004, max(-v.z, v.z - h)) * 0.7; }
/** ほのお（灯火隊の印と、ランタンの火）。c は、ふくらんだ所の中心からの向き。下が丸く、上がとがって少しゆれる */
float flame2(vec2 c) { float u = clamp(c.y / 1.15, 0.0, 1.0); c.x -= 0.16 * sin(u * 5.0) * u; return max(abs(c.x) - (c.y < 0.0 ? 0.50 * sqrt(max(1.0 - c.y * c.y / 0.2809, 0.0)) : 0.50 * pow(1.0 - u, 0.85)), max(-0.53 - c.y, c.y - 1.15)); }

/** 線の上（s 方向）に、縫い目を入れる */
float dashes(float e, float s, float n) { return (1.0 - ss(0.006, 0.013, abs(e))) * step(0.45, fract(s * n)); }

// ---- 18：のこぎり刃の鎌。内側の刃が、わざとぎざぎざに研いである（ザクロ） ----
vec2 sawSickle(vec3 p)
{
    const float L = 0.70, T = 0.34, H = 0.34; vec3 q = swordSpace(p, L, T, H); q.y += 0.20; gLoc = q; vec2 r = vec2(9.0, 0.0);
    vec2 c0 = vec2(-0.45, 0.32), c1 = vec2(-0.37, 0.13); float d0 = length(q.xy - c0), d1 = length(q.xy - c1), an = atan(q.y - c1.y, -(q.x - c1.x)), in_ = 0.655 + 0.052 * tri(an * 3.1) * ss(-0.95, -0.35, an), t = 0.052 * clamp((d1 - 0.60) / 0.16, 0.12, 1.0);
    float bl = max(max(d0 - 0.80, in_ - d1), max(max(abs(q.z) - t, q.x - 0.10), -0.95 - an)); float ln = 1.0 - ss(0.004, 0.012, abs(d1 - 0.790));
    put(r, bl * 0.5, d1 < 0.760 ? SILVER : IRON, ln * 0.6 * step(q.x, -0.12), 0.0);
    // 柄と、刃を止める金具
    float R = 0.082 + 0.012 * sin(q.y * 3.0) + 0.018 * ss(-1.15, -1.30, q.y); put(r, max(length(q.xz) - R, abs(q.y + 0.25) - 1.10) * 0.85, WOOD, scrawl((q.y + 0.30) * 9.0, atan(q.x, q.z) * 0.082 / 0.050, 0.3, 4.0) * (1.0 - ss(0.28, 0.32, abs(q.y - 0.02))), 0.0);
    put(r, (box(q - vec3(-0.02, 0.80, 0), vec3(0.150, 0.150, 0.110) - 0.03) - 0.03) * 0.8, IRON, 0.0, 0.0); put(r, (length(q - vec3(0.0, 0.80, 0.115)) - 0.045) * 0.8, BRASS, 0.0, 0.0);
    float tr = abs(fract(q.y / 0.075 + atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0; put(r, max(length(q.xz) - R - 0.022 + 0.014 * ss(0.62, 1.0, tr), abs(q.y + 0.92) - 0.27) * 0.7, PLUM, ss(0.70, 1.0, tr) * 0.8, 0.0);
    put(r, (max(length(q.xz) - 0.120, abs(q.y + 1.32) - 0.05) - 0.012) * 0.8, IRON, 0.0, 0.0);
    // 赤紫の布と、金の耳飾り
    vec3 e = unSword(vec3(0.08, 0.42, 0.10), L, T, H); put(r, (length(vec2(length(q.xz) - R - 0.010, q.y - 0.585)) - 0.040) * 0.7, PLUM, 0.0, 0.0);
    put(r, ribbon(p, e, 0.62, 0.10, 0.085, 2.0), PLUM, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.09, 0.02, -0.03), 0.46, 0.24, 0.070, 6.0), PLUM, 0.0, 0.0);
    return r;
}

// ---- 19：刃の欠けた突撃剣。根もとが広く、先へまっすぐ細くなる。欠けは前の刃（左上）にだけある。つばのまん中に、灯の印（ザンク） ----
vec2 chargeSword(vec3 p)
{
    const float L = 0.785, T = 0.42, H = 0.40; vec3 q = swordSpace(p, L, T, H); q.y += 0.16; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float nick = notch(q, -0.1, -0.10, 0.060) + notch(q, -0.1, 0.16, 0.080) + notch(q, -0.1, 0.42, 0.055) + notch(q, -0.1, 0.62, 0.075) + notch(q, -0.1, 0.88, 0.055) + notch(q, -0.1, 1.08, 0.040), w = 0.315 * (1.0 - (q.y + 0.42) / 2.02);
    float ful = (1.0 - ss(0.020, 0.040, abs(abs(q.x) - 0.075 * (1.0 - ss(0.0, 0.9, q.y))))) * (1.0 - ss(0.75, 0.95, q.y));
    vec2 c1 = rot(1.05) * (q.xy - vec2(-0.06, 0.10)), c2 = rot(0.85) * (q.xy - vec2(-0.03, 0.55)); float sl = max(1.0 - ss(0.35, 1.0, length(c1 / vec2(0.17, 0.016))), 1.0 - ss(0.35, 1.0, length(c2 / vec2(0.13, 0.014))));
    put(r, max(blade(q, max(w - nick, 0.002), 0.062 * min(1.0, w / 0.10)) + 0.012 * ful, max(-0.42 - q.y, q.y - 1.56)) * 0.45, IRON, max(ful * 0.45, sl * 0.8), 0.0);
    // 前へ開いたつば
    vec3 g = vec3(abs(q.x), q.y + 0.47, q.z); g.y -= 0.42 * g.x * g.x; put(r, (box(g, vec3(0.44, 0.052 + 0.025 * ss(0.25, 0.44, g.x), 0.075) - 0.015) - 0.015) * 0.65, IRON, 0.0, 0.0);
    vec3 m = q - vec3(0.0, -0.47, 0.095); float mr = length(m.xy); vec2 fv = rot(L) * m.xy / 0.140 + vec2(0.0, 0.28); float fl = flame2(fv), fi = flame2(fv * 2.0 + vec2(0.0, 0.42)); put(r, (max(mr - 0.185, abs(m.z) - 0.028) - 0.012) * 0.8, fi < 0.0 ? POWDER : fl < 0.0 ? RED : mr > 0.152 ? BRASS : BLACK, 0.0, 0.0);
    float turn = abs(fract(q.y / 0.085 + atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0; put(r, max(length(q.xz) - 0.092 - 0.012 * (1.0 - pow((q.y + 0.85) / 0.34, 2.0)) + 0.014 * ss(0.62, 1.0, turn), abs(q.y + 0.85) - 0.34) * 0.7, RUSSET, ss(0.70, 1.0, turn) * 0.9, 0.0);
    vec3 c = q - vec3(0, -1.28, 0); put(r, (box(c, vec3(0.150, 0.110, 0.110) - 0.05) - 0.05) * 0.8, IRON, 0.0, 0.0);
    return r;
}

// ---- 20：殴り跡の大盾。体より大きい青い盾。ふちは殴ってへこみ、下は床の石の形に削れている（ノア） ----
vec2 bashedTower(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.10) * q.yz; q.xz = rot(0.40) * q.xz; q.xy = rot(0.09) * q.xy; q.y -= 0.04; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float cell = floor(q.x * 4.6 + 0.3), low = -1.13 + 0.115 * h1(cell + 2.0) + 0.030 * noise(vec3(q.x * 16.0, 2.0, 1.0)), top = 1.02 + 0.16 * (1.0 - q.x * q.x / 0.42);
    // 殴ってへこんだふち（右上の角と、左の中ほど）
    float bash = 0.150 * exp(-dot(q.xy - vec2(0.68, 0.80), q.xy - vec2(0.68, 0.80)) * 26.0) + 0.105 * exp(-dot(q.xy - vec2(0.68, 0.34), q.xy - vec2(0.68, 0.34)) * 60.0) + 0.110 * exp(-dot(q.xy - vec2(-0.68, 0.48), q.xy - vec2(-0.68, 0.48)) * 50.0);
    float E = max(abs(q.x) - 0.66 + bash, q.y - top + bash * 0.8), h = 0.30 * (1.0 - q.x * q.x * 1.3), dn = dent(q, vec3(0.20, 0.28, h), 0.15, 0.120) + dent(q, vec3(-0.26, 0.06, h), 0.13, 0.110) + dent(q, vec3(0.24, -0.72, h), 0.13, 0.100) + dent(q, vec3(-0.28, 0.82, h), 0.11, 0.085) + dent(q, vec3(0.16, -0.14, h), 0.10, 0.080);
    vec2 c1 = rot(0.8) * (q.xy - vec2(-0.12, 0.62)), c2 = rot(-0.6) * (q.xy - vec2(0.20, 0.12)), c3 = rot(0.7) * (q.xy - vec2(-0.30, -0.64)); float sl = max(max(1.0 - ss(0.35, 1.0, length(c1 / vec2(0.20, 0.018))), 1.0 - ss(0.35, 1.0, length(c2 / vec2(0.17, 0.016)))), 1.0 - ss(0.35, 1.0, length(c3 / vec2(0.18, 0.018))));
    for (int i = 0; i < 4; i++) { vec2 c = i == 0 ? vec2(0.20, 0.26) : i == 1 ? vec2(-0.26, 0.06) : i == 2 ? vec2(0.22, -0.72) : vec2(-0.26, 0.80), v = q.xy - c; float R = i == 0 ? 0.165 : 0.125, g = atan(v.y, v.x); sl = max(sl, (1.0 - ss(0.006, 0.020, abs(length(v * vec2(1.0, 1.15)) - R - 0.012 * sin(g * 5.0)))) * ss(0.25, 0.75, cos(g + 0.75))); }      // へこみのふち
    float sf = h - dn - 0.030 * sl, seam = 1.0 - ss(0.006, 0.020, abs(abs(q.y - 0.02) - 0.44)); sf -= 0.012 * seam;
    put(r, max(abs(q.z - sf + 0.040) - 0.040, max(E, low - q.y)) * 0.55, q.z < sf - 0.062 ? WOOD : NAVY, max(sl, seam * 0.8), 0.0);
    // 斜めの真ちゅうの帯2本（ノアの盾と同じ）
    float b1 = abs(dot(q.xy - vec2(0.0, 0.55), normalize(vec2(-0.32, 1.0)))), b2 = abs(dot(q.xy - vec2(0.0, -0.46), normalize(vec2(-0.32, 1.0))));
    put(r, (max(abs(q.z - h + dn * 0.7 - 0.010) - 0.028, max(min(b1, b2) - 0.085, max(E, low - q.y))) - 0.006) * 0.55, BRASS, 0.0, 0.0);
    // 鉄のふち。下の辺は、すり切れて無い
    put(r, max((length(max(abs(vec2(E, q.z - h + 0.015)) - vec2(0.036, 0.050), 0.0)) - 0.024) * 0.55, (low + 0.02 - q.y) * 0.8), IRON, 0.0, 0.0);
    for (int i = 0; i < 4; i++) { float sx = mod(float(i), 2.0) * 2.0 - 1.0, x = 0.46 * sx, y = (i < 2 ? 0.55 : -0.46) + 0.32 * x; put(r, (length(q - vec3(x, y, 0.30 * (1.0 - x * x * 1.3) + 0.035)) - 0.045) * 0.8, IRON, 0.0, 0.0); }
    return r;
}

// ---- 21：ひび入りの水晶玉。中に、いつも同じ日の景色（明るい出口と、7人の影）。ひびは中から外へ（クロエ） ----
vec2 crackedOrb(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.16) * q.yz; q.xz = rot(0.30) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    vec3 b = p - vec3(0.0, 0.250, 0.0); float R = 0.80, d = length(b) - R, l = length(b.xy) / R; vec2 u = b.xy / R * (1.0 - 0.28 * (1.0 - l * l)) + vec2(0.04, 0.06);
    // 玉の中の景色：出口の光、門、並んだ影
    float mt = CRYSTAL, gate = max(abs(u.x) - 0.270, max(-u.y - 0.44, (u.y > 0.02 ? length(vec2(u.x, u.y - 0.02)) - 0.270 : -1.0))); if (abs(gate + 0.035) < 0.035) mt = INK; else if (gate < -0.035) mt = GLOW;
    float gr = -0.40 + 0.020 * sin(u.x * 22.0) - 0.05 * u.x * u.x; if (u.y < gr) mt = INK;
    for (int i = 0; i < 7; i++) { float fi = float(i), x = -0.40 + 0.135 * fi + 0.02 * h1(fi), s = 1.00 + 0.40 * h1(fi + 3.0); vec2 v = vec2(u.x - x, u.y + 0.39); if (min(length(v - vec2(0.0, 0.170 * s)) - 0.040 * s, max(abs(v.x) - 0.050 * s * (1.0 - 0.9 * max(v.y - 0.02, 0.0) / 0.2), max(v.y - 0.135 * s, -v.y))) < 0.0) mt = INK; }
    if (l > 0.86) mt = CRYSTAL;
    // ひび。まん中から枝分かれして、外のふちまでは届かない
    float ck = 9.0; vec2 k = u - vec2(0.10, 0.12);
    for (int i = 0; i < 5; i++) { float fi = float(i), a = 0.5 + fi * 1.2566 + 0.5 * h1(fi), len = 0.34 + 0.26 * h1(fi + 6.0); vec2 e = vec2(cos(a), sin(a)); float s = clamp(dot(k, e), 0.0, len), o = dot(k, vec2(-e.y, e.x)) + 0.055 * tri(s * 4.2 + fi * 0.3) * ss(0.0, 0.08, s); ck = min(ck, length(vec2(o, dot(k, e) - s)) + 0.018 * s / len);
        vec2 k2 = k - e * len * 0.55, e2 = vec2(cos(a + 0.8), sin(a + 0.8)); float s2 = clamp(dot(k2, e2), 0.0, 0.17); ck = min(ck, length(k2 - e2 * s2) + 0.008); }
    put(r, d * 0.9, mt, 0.0, l < 0.90 ? 1.0 - ss(0.014, 0.028, ck) : 0.0);
    // 紫のふとんと、真ちゅうの台
    float a = atan(q.x, q.z), cr = length(q.xz); float cu = length(vec2(max(cr - 0.36, 0.0), (q.y + 0.60) * 1.25)) - 0.215 - 0.020 * abs(sin(a * 6.0)); put(r, cu * 0.7, VIOLET, 0.0, 0.0);
    put(r, (max(abs(q.y + 0.86) - 0.055, cr - 0.62) - 0.020) * 0.8, BRASS, ss(0.6, 0.9, abs(fract(a * 3.8) - 0.5) * 2.0) * 0.5, 0.0);
    float ka = (floor(a / (PI / 2.0)) + 0.5) * PI / 2.0; vec3 f = q - vec3(sin(ka) * 0.52, -1.02, cos(ka) * 0.52); put(r, ellipsoid(f, vec3(0.125, 0.130, 0.125)) * 0.8, BRASS, 0.0, 0.0);
    // 四すみの房
    vec3 g = q - vec3(sin(ka) * 0.60, -0.66, cos(ka) * 0.60); put(r, (length(g) - 0.062) * 0.8, TRIM, 0.0, 0.0);
    return r;
}

// ---- 22：量り売りの毒針。針を差した革のさやと、値段を書き直した札（ヨハン） ----
vec2 poisonNeedles(vec3 p)
{
    const float L = 0.785, T = 0.30, H = 0.30; vec3 q = swordSpace(p, L, T, H); q.y += 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0);
    for (int i = 0; i < 5; i++)
    {
        float fi = float(i) - 2.0, len = 1.62 - 0.20 * abs(fi) - 0.08 * h1(fi + 9.0); vec3 a = vec3(fi * 0.082, -0.45, 0.05 * mod(fi + 2.0, 2.0) - 0.02), b = a + normalize(vec3(fi * 0.075, 1.0, 0.0)) * (len + 0.35);
        float h = clamp(dot(q - a, b - a) / dot(b - a, b - a), 0.0, 1.0), gd = length(q - mix(a, b, h)) - mix(0.036, 0.010, ss(0.60, 1.0, h)) - 0.016 * exp(-pow((h - 0.40) / 0.02, 2.0));
        put(r, gd * 0.8, h > 0.70 + 0.03 * sin(fi * 5.0) ? POISON : SILVER, 0.0, 0.0);
    }
    // 毒のしずく
    { vec3 e = unSword(vec3(0.385, 0.70, 0.02), L, T, H); put(r, ellipsoid(p - e - vec3(0.0, -0.085, 0.0), vec3(0.050, 0.078, 0.050)) * 0.7, POISON, 0.0, 0.0); }
    // さや：革に、紫のふち
    float k = pow(pow(abs(q.x) / (0.255 + 0.05 * (q.y + 0.6)), 2.6) + pow(abs(q.z) / 0.160, 2.6), 1.0 / 2.6), sh = max((k - 1.0) * 0.16, abs(q.y + 0.68) - 0.60); float bot = length(vec2(q.x, q.y + 1.00)) - 0.300; if (q.y < -1.00) sh = max(sh, bot);
    put(r, sh * 0.6, LEATHER, 0.0, q.z > 0.0 ? dashes(abs(q.x) - 0.185, q.y, 11.0) : 0.0);
    put(r, (max((k - 1.10) * 0.16, abs(q.y + 0.14) - 0.085) - 0.012) * 0.6, VIOLET, 0.0, 0.0);
    put(r, (max((k - 1.12) * 0.16, abs(q.y + 0.62) - 0.055) - 0.012) * 0.6, STRAP, 0.0, 0.0); put(r, max(box(q - vec3(0.0, -0.62, 0.185), vec3(0.085, 0.085, 0.018)) - 0.012, -box(q - vec3(0.0, -0.62, 0.185), vec3(0.045, 0.045, 0.2))) * 0.8, BRASS, 0.0, 0.0);
    // 札。値段は二度書き直し（線で消して、下に書く）
    vec3 o = unSword(vec3(0.24, -0.27, 0.16), L, T, H); put(r, capsule(p, o, o + vec3(0.12, -0.16, 0.08), 0.016) * 0.8, CORD, 0.0, 0.0);
    vec3 t = p - o - vec3(0.200, -0.440, 0.10); t.xy = rot(-0.14) * t.xy; t /= 1.75; float n1 = scrawl((t.x + 0.05) * 22.0, (t.y - 0.045) / 0.026, 0.0, 2.0), n2 = scrawl((t.x + 0.05) * 22.0, (t.y + 0.025) / 0.026, 0.0, 5.0), n3 = scrawl((t.x + 0.05) * 22.0, (t.y + 0.095) / 0.028, 0.0, 9.0), lim = 1.0 - ss(0.070, 0.080, abs(t.x));
    float cr = max(1.0 - ss(0.006, 0.012, abs(t.y - 0.045 - 0.25 * t.x)), 1.0 - ss(0.006, 0.012, abs(t.y + 0.025 + 0.25 * t.x))) * (1.0 - ss(0.082, 0.090, abs(t.x))); put(r, tag(t) * 1.4, PAPER, max(max(n1, n2), n3) * lim * 0.8, -cr);
    return r;
}

// ---- 23：涙じみの杖。にぎりの布に、しずくの跡。みがいた銀の金具に、包帯がかけてある（ユノ） ----
vec2 tearStaff(vec3 p)
{
    const float L = 0.72, T = 0.30, H = 0.30; vec3 q = swordSpace(p, L, T, H); q.y += 0.14; q.x -= 0.035 * sin(q.y * 3.0 + 0.6); gLoc = q; vec2 r = vec2(9.0, 0.0);
    float R = 0.100 + 0.012 * (fbm(q * vec3(5.0, 2.0, 5.0)) - 0.5) * 2.0 + 0.026 * exp(-pow((q.y - 0.05) / 0.06, 2.0)) + 0.022 * exp(-pow((q.y + 1.02) / 0.06, 2.0)), d = capsule(q, vec3(0, -1.38, 0), vec3(0, 0.80, 0), R);
    // 先：木がうずを巻いて、しずくの石を抱く
    vec3 c = q - vec3(0.02, 1.08, 0.0); float an = atan(c.x, -c.y), lim = an < -0.35 ? an + 2.0 * PI : an; float rr = 0.300 - 0.020 * lim; d = smin(d, max(length(vec2(length(c.xy) - rr, c.z)) - (0.098 - 0.010 * lim), 0.0 - 1.0), 0.05); put(r, d * 0.65, WOOD, 0.0, 0.0);
    vec3 g = p - unSword(vec3(0.00, 0.94, 0.02), L, T, H); g.xz = rot(0.4) * g.xz; float gm = max(dot(vec3(abs(g.x), g.y, abs(g.z)), normalize(vec3(1.0, 0.50, 0.75))) - 0.120, max(dot(vec3(abs(g.x), -g.y, abs(g.z)), normalize(vec3(1.0, 0.85, 0.6))) - 0.125, max(abs(g.x), abs(g.z)) - 0.125)); put(r, gm * 0.8, GEMV, 0.0, 0.0);
    // にぎりの布と、しずくの跡
    float tr = abs(fract(q.y / 0.115 - atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0, row = atan(q.x, q.z) * 0.12, tear = 0.0;
    for (int i = 0; i < 5; i++) { float fi = float(i); vec2 v = vec2(row - 0.075 * sin(fi * 2.2 + 0.4), q.y + 0.78 - 0.130 * fi); v.y *= v.y > 0.0 ? 0.55 : 1.0; tear = max(tear, ss(0.046, 0.034, length(v))); }
    put(r, max(length(q.xz) - R - 0.026 + 0.012 * ss(0.65, 1.0, tr), abs(q.y + 0.53) - 0.36) * 0.7, tear > 0.5 && q.z > 0.0 ? TEARS : GAUZE, tear > 0.5 ? 0.0 : ss(0.75, 1.0, tr) * 0.55, 0.0);
    // みがいた銀の金具：輪と、かぎ
    put(r, (max(length(q.xz) - 0.140, abs(q.y - 0.42) - 0.085) - 0.014) * 0.8, SILVER, 0.0, 0.0); put(r, (max(length(q.xz) - 0.130, abs(q.y + 1.38) - 0.075) - 0.014) * 0.8, SILVER, 0.0, 0.0);
    vec3 k = unSword(vec3(0.10, 0.28, 0.06), L, T, H), h = p - k; vec2 hk = curve(h, vec3(0.0), vec3(0.42, -0.10, 0.06), vec3(0.40, 0.13, 0.06)); put(r, (hk.x - 0.040) * 0.8, SILVER, 0.0, 0.0); put(r, (length(h - vec3(0.40, 0.14, 0.06)) - 0.058) * 0.8, SILVER, 0.0, 0.0);
    // かけてある包帯
    vec3 b = h - vec3(0.255, -0.10, 0.06); float s1 = max(abs(b.x + 0.02 * sin(b.y * 9.0)) - 0.090, max(b.y - 0.085, -0.70 - b.y + 0.04 * tri(b.x * 7.0))), z = abs(b.z) - 0.055 * ss(0.10, -0.10, b.y); put(r, max(s1, abs(z) - 0.012) * 0.6, GAUZE, 0.5 * (1.0 - ss(0.004, 0.012, abs(fract(b.y * 6.0) - 0.5) / 6.0)), 0.0);
    return r;
}

// ---- 24：かじり跡の木笛。獣の大きな歯の跡が三つと、人の子の小さな歯の跡が一つ（マリン） ----
vec2 bittenFlute(vec3 p)
{
    const float L = 0.76, T = 0.0, H = 0.22; vec3 q = swordSpace(p, L, T, H); q.y += 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float R = 0.180 + 0.020 * ss(0.85, 1.20, q.y) + 0.016 * exp(-pow((q.y - 0.12) / 0.07, 2.0)) + 0.010 * (fbm(q * vec3(4.0, 1.5, 4.0)) - 0.5) * 2.0, a = atan(q.x, q.z), row = a * 0.18, bite = 0.0;
    // 歯の跡：弓なりに並んだ、くぼみ
    for (int i = 0; i < 4; i++)
    {
        vec2 c = i == 0 ? vec2(-0.050, -0.99) : i == 1 ? vec2(0.020, -0.74) : i == 2 ? vec2(-0.040, -0.45) : vec2(0.120, -0.96); float s = i == 3 ? 0.50 : 1.0; vec2 v = rot(i == 1 ? -0.35 : i == 2 ? 0.25 : 0.10) * (vec2(row, q.y) - c) / s;
        v.y += 0.09; float an = clamp(floor(atan(v.x, v.y) / 0.40 + 0.5), -2.0, 2.0) * 0.40; vec2 w = v - vec2(sin(an), cos(an)) * 0.150; bite = max(bite, 1.0 - ss(0.55, 1.0, length(w / vec2(0.024, 0.034))));
    }
    float hole = 0.0; for (int i = 0; i < 5; i++) hole = max(hole, 1.0 - ss(0.052, 0.062, length(vec2(row, q.y - 0.02 - 0.190 * float(i))))); hole = max(hole, 1.0 - ss(0.066, 0.076, length(vec2(row, (q.y - 1.02) * 0.8))));
    if (q.z < 0.0) { bite = 0.0; hole = 0.0; }
    float d = max(length(q.xz) - R + 0.030 * bite + 0.050 * hole, abs(q.y) - 1.28); d = max(d, 0.105 - length(q.xz) - 0.4 * max(1.10 - q.y, 0.0)); put(r, d * 0.65, hole > 0.5 || length(q.xz) < 0.125 ? INSIDE : WOOD, bite * 0.9, 0.0);
    put(r, (length(vec2(length(q.xz) - R, q.y - 1.18)) - 0.036) * 0.7, BONE, 0.0, 0.0); put(r, (length(vec2(length(q.xz) - R, q.y + 1.20)) - 0.036) * 0.7, BONE, 0.0, 0.0);
    // 草のひもと、青緑の布
    for (int j = 0; j < 3; j++) put(r, (length(vec2(length(q.xz) - R - 0.012, q.y + 0.155 - 0.062 * (float(j) - 1.0) - 0.014 * sin(a + float(j) * 2.0))) - 0.036) * 0.6, LEAF, 0.6 * ss(0.4, 1.0, abs(fract(a * 3.0) - 0.5) * 2.0), 0.0);
    vec3 e = unSword(vec3(0.08, -0.16, 0.20), L, T, H); put(r, ellipsoid(p - e, vec3(0.080, 0.070, 0.06)) * 0.7, SEA, 0.0, 0.0);
    put(r, ribbon(p, e + vec3(0.02, 0.0, 0.02), 0.90, 0.20, 0.105, 2.0), SEA, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.09, 0.01, -0.02), 0.72, 0.42, 0.085, 5.0), SEA, 0.0, 0.0);
    return r;
}

// ---- 25：裏返しの黒い本。表紙の字は鏡うつし。はみ出した紙に「うるせえ、治れ」のなぐり書き（ネロ） ----
vec2 reversedBook(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.30) * q.yz; q.xz = rot(0.62) * q.xz; q.xy = rot(0.10) * q.xy; gLoc = q; vec2 r = vec2(9.0, 0.0); const float W = 0.72, HH = 0.95;
    // 中の紙。右の面に、紙の重なりの線
    float pg = box(q - vec3(0.02, 0.0, -0.03), vec3(W - 0.05, HH - 0.06, 0.200)); put(r, pg * 0.9, PAPER, 0.45 * ss(0.3, 0.8, abs(fract(q.z * 17.0) - 0.5) * 2.0) * step(0.170 - 0.03, 0.17 - max(q.z - 0.165, 0.0)), 0.0);
    // 裏表紙・背・少し開いた表の表紙
    put(r, (box(q - vec3(0, 0, -0.265), vec3(W, HH, 0.032) - 0.012) - 0.012) * 0.8, BLACK, 0.0, 0.0);
    vec3 b = q - vec3(-W, 0.0, -0.03); float sp = max(length(b.xz * vec2(1.5, 1.0)) - 0.262, max(b.x - 0.02, abs(b.y) - HH)); sp = max(sp, 0.200 - length(b.xz * vec2(1.5, 1.0))); float rib = 1.0 - ss(0.030, 0.050, abs(abs(abs(b.y) - 0.42)));
    put(r, (sp - 0.018 * rib) * 0.7, BLACK, 0.0, 0.0);
    vec3 c = q - vec3(-W, 0.0, 0.205); c.xz = rot(0.13) * c.xz; float cv = (box(c - vec3(W, 0, 0.0), vec3(W, HH, 0.034) - 0.012) - 0.012); vec2 u = c.xy - vec2(W, 0.0);
    // 表紙の絵：手当ての印が、まん中で割れて、左右がずれている
    float side = u.x < 0.02 * tri(u.y * 5.0) ? -1.0 : 1.0; vec2 m = u - vec2(0.02, -0.16 + 0.035 * side); float cross_ = min(max(abs(m.x) - 0.080, abs(m.y) - 0.225), max(abs(m.x) - 0.225, abs(m.y) - 0.080)), ring = abs(length(m) - 0.345) - 0.024, ck = 1.0 - ss(0.008, 0.020, abs(u.x - 0.02 * tri(u.y * 5.0)) + step(0.36, abs(u.y + 0.16)));
    float title = max(scrawl(-u.x * 5.4, (u.y - 0.55) / 0.095, 0.0, 3.0) * (1.0 - ss(0.38, 0.42, abs(u.x))), 0.0), frame = abs(max(abs(u.x) - W + 0.10, abs(u.y) - HH + 0.10)) - 0.013;
    put(r, cv * 0.8, min(cross_, ring) < 0.0 ? (cross_ < 0.0 ? GAUZE : SILVER) : frame < 0.0 ? VIOLET : BLACK, ck * step(min(cross_, ring), 0.0) * 0.9, -title);
    vec2 k = abs(u) - vec2(W, HH); float cn = max(cv - 0.014, 0.20 + (k.x + k.y) * -1.0 - 0.20 - 0.24); put(r, cn * 0.7, SILVER, 0.0, 0.0);
    // はみ出した紙と、しおり
    vec3 n = q - vec3(W + 0.02, 0.36, 0.05); n.xy = rot(0.10) * n.xy; n.z += 0.25 * n.x * n.x; put(r, (box(n, vec3(0.260, 0.190, 0.010)) - 0.005) * 0.6, PAPER, 0.0, -scrawl(n.x * 8.0 + 0.4, n.y / 0.100, 0.9, 5.0) * (1.0 - ss(0.225, 0.240, abs(n.x))));
    vec3 e = vec3(-0.10, -1.00, 0.30); put(r, ribbon(p, e, 0.34, 0.04, 0.060, 3.0), VIOLET, 0.0, 0.0);
    return r;
}

// ---- 26：金色の重い財布。中のコインの形が浮き出ている。長いひもは、とちゅうで切れている（ロッタ） ----
vec2 heavyPurse(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.14) * q.yz; q.xz = rot(0.40) * q.xz; q.y += 0.22; q.x += 0.10; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, rx = 0.70 * sqrt(max(1.0 - pow((y + 0.22) / (y < -0.22 ? 0.58 : 0.86), 2.0), 0.02)), rz = rx * 0.70, a = atan(q.x / 0.70, q.z / 0.49), k = length(vec2(q.x / rx, q.z / rz));
    // 口の近くのひだと、浮き出たコインの形
    float pl = ss(0.0, 0.45, y) * 0.030 * sin(a * 16.0), coin = 0.0; for (int i = 0; i < 5; i++) { vec2 c = i == 0 ? vec2(-0.32, -0.26) : i == 1 ? vec2(0.06, -0.44) : i == 2 ? vec2(0.36, -0.20) : i == 3 ? vec2(-0.02, -0.08) : vec2(-0.20, -0.56); float l = length(q.xy - c); coin = max(coin, 0.028 * ss(0.150, 0.118, l)); }
    float d = (k - 1.0) * rz - pl - (q.z > 0.0 ? coin : 0.0); d = max(max(d, y - 0.44), -0.795 - y); put(r, d * 0.45, TRIM, 0.0, q.z > 0.0 ? dashes(y + 0.70 - 0.55 * q.x * q.x, q.x, 9.0) : 0.0);
    // つぎはぎ
    float pt = patchOn(q, d, vec2(0.34, -0.42), vec2(0.130, 0.110), 0.012, 0.014, 0.3); vec2 v = rot(0.3) * (q.xy - vec2(0.34, -0.42)); if (q.z > 0.0) put(r, pt * 0.45, RUSSET, 0.0, dashes(max(abs(v.x) - 0.100, abs(v.y) - 0.080), v.x + v.y, 14.0));
    // 口金。玉が2つ、かみ合う
    vec3 g = q - vec3(0, 0.36, 0); float ar = length(vec2(g.x, max(g.y, 0.0) * 1.35)) - 0.500; float fr = length(vec2(ar, abs(abs(g.z) - 0.052))) - 0.052; fr = max(fr, -g.y - 0.16); put(r, fr * 0.6, COIN, 0.0, 0.0);
    put(r, max(max(ar, -g.y), abs(g.z) - 0.050) * 0.6, TRIM, 0.0, 0.0);
    put(r, (length(g - vec3(-0.060, 0.455, 0.050)) - 0.105) * 0.8, COIN, 0.0, 0.0); put(r, (length(g - vec3(0.080, 0.455, -0.030)) - 0.105) * 0.8, COIN, 0.0, 0.0); put(r, (length(vec2(length(g.xy - vec2(0.560, 0.02)) - 0.075, g.z)) - 0.026) * 0.8, COIN, 0.0, 0.0);
    // 編んだひも。先は切れて、ほつれている
    vec3 s0 = vec3(0.600, 0.420, 0.0); vec2 c1 = curve(q, s0, vec3(1.15, 0.75, 0.10), vec3(0.92, 1.18, 0.05)), c2 = curve(q, vec3(0.92, 1.18, 0.05), vec3(0.72, 1.52, 0.02), vec3(0.42, 1.22, 0.06)); float w = c1.x < c2.x ? c1.y : c2.y + 1.0;
    put(r, (min(c1.x, c2.x) - 0.052 + 0.014 * ss(0.3, 1.0, abs(fract(w * 9.0 + 0.10 * q.z) - 0.5) * 2.0)) * 0.7, RED, 0.75 * ss(0.55, 1.0, abs(fract(w * 9.0 + atan(q.z, q.x) * 0.15) - 0.5) * 2.0), 0.0);
    for (int i = 0; i < 5; i++) { float fi = float(i) - 2.0; put(r, cone(q, vec3(0.43, 1.22, 0.06), vec3(0.28 + 0.045 * fi, 1.04 - 0.045 * h1(fi + 3.0) + 0.012 * fi * fi, 0.06 + 0.02 * fi), 0.030, 0.010) * 0.8, RED, 0.0, 0.0); }
    // こぼれたコイン
    vec3 o = q - vec3(-0.62, -0.74, 0.34); o.yz = rot(1.15) * o.yz; o.xy = rot(0.3) * o.xy; float cl = length(o.xy); put(r, (max(cl - 0.150, abs(o.z) - 0.022 - 0.010 * ss(0.112, 0.122, cl)) - 0.010) * 0.8, COIN, 0.0, 0.0);
    return r;
}

// ======== ここから防具 ========

/** 布ぐつ。つま先が +x、底が y=0。top＝足首の高さ */
void softShoe(vec3 v, inout vec2 r, float k)
{
    float w = mix(0.215, 0.275, ss(-0.35, 0.35, v.x)), o2 = length(vec2(max(abs(v.x - 0.03) - 0.44, 0.0), v.z + 0.03 * sin(v.x * 3.0))) - w;      // 底の形
    put(r, (max(o2 - 0.025, abs(v.y - 0.060) - 0.034) - 0.014) * k * 0.8, GAUZE, 0.0, abs(v.y - 0.060) < 0.02 ? dashes(v.y - 0.060, v.x + v.z, 11.0) : 0.0);
    float up = smin(ellipsoid(v - vec3(0.20, 0.13, 0.0), vec3(0.50, 0.245, 0.270)), cone(v, vec3(-0.27, 0.20, 0.0), vec3(-0.30, 0.86, 0.0), 0.225, 0.240), 0.16); up = max(up, max(0.10 - v.y, v.y - 0.80));
    float in_ = cone(v, vec3(-0.28, 0.40, 0.0), vec3(-0.30, 0.95, 0.0), 0.150, 0.195), toe = (1.0 - ss(0.010, 0.026, abs(v.z - 0.075))) * ss(0.36, 0.44, v.x);      // 親指の割れ目
    put(r, max(up + 0.030 * toe, -in_) * k * 0.65, in_ < 0.012 ? INSIDE : BLACK, toe * 0.9, 0.0);
    for (int i = 0; i < 3; i++) { float y0 = 0.34 + 0.150 * float(i), t = length(vec2(length((v.xz - vec2(-0.285, 0.0)) * vec2(1.0, 1.04)) - 0.245, v.y - y0 + (mod(float(i), 2.0) * 2.0 - 1.0) * 0.16 * (v.x + 0.285))) - 0.028; put(r, t * k * 0.65, ASH, 0.0, 0.0); }
}

// ---- 27：綿底の黒い布ぐつ。片方は立ち、もう片方は底を見せる。底に、出口までの道順（キリ） ----
vec2 softShoes(vec3 p)
{
    gLoc = p; vec2 r = vec2(9.0, 0.0);
    // 底を見せて、うしろに立てかけた方
    vec3 a = p - vec3(0.300, 0.300, -0.220); a.xy = rot(-1.18) * a.xy; vec3 v = vec3(a.x, -a.z, a.y); v.yz = rot(0.22) * v.yz; v /= 1.06; softShoe(v, r, 1.06);
    if (v.y < 0.02 && r.y == GAUZE)
    {
        // 道順の線：曲がり角をたどって、先は矢印
        vec2 u = vec2(v.x, v.z); float g = 9.0; vec2 k0 = vec2(-0.40, 0.08);
        for (int i = 1; i < 8; i++) { vec2 k1 = i == 1 ? vec2(-0.40, -0.09) : i == 2 ? vec2(-0.20, -0.09) : i == 3 ? vec2(-0.20, 0.11) : i == 4 ? vec2(0.02, 0.11) : i == 5 ? vec2(0.02, -0.10) : i == 6 ? vec2(0.22, -0.10) : vec2(0.22, 0.03); g = min(g, capsule(vec3(u, 0.0), vec3(k0, 0.0), vec3(k1, 0.0), 0.0)); k0 = k1; }
        g = min(g, capsule(vec3(u, 0.0), vec3(k0, 0.0), vec3(0.47, 0.03, 0.0), 0.0)); g = min(g, capsule(vec3(u.x, abs(u.y - 0.03), 0.0), vec3(0.47, 0.0, 0.0), vec3(0.37, 0.095, 0.0), 0.0)); g = min(g, abs(length(u - vec2(-0.40, 0.08)) - 0.035)); gGroove = 1.0 - ss(0.016, 0.030, g);
    }
    // 手前に立てた方
    vec3 b = p - vec3(-0.170, -0.660, 0.300); b.yz = rot(-0.22) * b.yz; b.xz = rot(0.42) * b.xz; softShoe(b, r, 1.0);
    return r;
}

// ---- 28：巻きなおした包帯。きっちり巻いた大きな巻き。のびた先に、うすい血の跡（カンナ） ----
vec2 rewoundBandage(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.42) * q.yz; q.xz = rot(0.50) * q.xz; q.y += 0.10; gLoc = q; vec2 r = vec2(9.0, 0.0);
    // 大きな巻き。軸は z（手前の面に、うずが見える）
    vec3 a = q - vec3(-0.18, 0.12, 0.0); float l = length(a.xy), an = atan(a.y, a.x) / (2.0 * PI), sp = abs(fract(l / 0.072 - an) - 0.5) * 2.0, edge = 0.016 * noise(vec3(floor(l / 0.072 - an) * 3.0, an * 5.0, 1.0));
    float d = max(l - 0.660 - 0.018 * an, abs(a.z) - 0.360 + edge + 0.016 * ss(0.55, 1.0, sp)); put(r, (d - 0.010) * 0.7, l < 0.075 ? INSIDE : GAUZE, abs(a.z) > 0.33 ? ss(0.62, 0.95, sp) * 0.9 : 0.0, 0.0);
    // のびた先。床に沿って波うち、端は裂けている
    float x = q.x + 0.18, wave = -0.54 + 0.055 * sin(x * 7.0 - 0.6) * ss(0.0, 0.30, x), t = max(abs(q.y - wave) - 0.014, max(abs(q.z) - 0.340 + 0.012 * sin(x * 13.0), max(-x, x - 1.36 - 0.045 * tri(q.z * 4.4)))), st = length((vec2(x, q.z) - vec2(0.80, 0.02)) * vec2(1.0, 0.95)) - 0.200 - 0.06 * noise(vec3(x * 9.0, q.z * 9.0, 3.0));
    put(r, t * 0.55, st < 0.0 ? STAIN : GAUZE, dashes(abs(q.z) - 0.290, x, 26.0) * 0.45, 0.0);
    // 留め具
    vec3 c = q - vec3(-0.18, 0.12, 0.0); c.xy = rot(-0.95) * c.xy; float cl = max(box(vec3(c.x, c.y - 0.690, c.z - 0.06), vec3(0.150, 0.020, 0.060)) - 0.010, -box(vec3(c.x, c.y - 0.690, c.z - 0.06), vec3(0.095, 0.2, 0.022))); put(r, cl * 0.8, BRASS, 0.0, 0.0);
    return r;
}

// ---- 29：とげ打ちの胸当て。朱色の胸当てに、あとから打ったとげ。1本だけ、つぶれている（ダリオ） ----
vec2 spikedCuirass(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.14) * q.yz; q.xz = rot(0.46) * q.xz; q.y += 0.03; gLoc = q; vec2 rr, r = vec2(9.0, 0.0); float d = torso(q, 0.10, rr), cut = cuirassCut(q, -0.66, 0.27), band = abs(q.y + 0.10 - 0.45 * q.x * q.x) - 0.045;
    float dn = dent(q, vec3(0.13, 0.33, rr.y), 0.110, 0.050); put(r, smax(abs(d + dn) - 0.036, cut, 0.02) * 0.6, d < -0.015 ? INSIDE : -cut < 0.050 ? BRASS : VERMILION, 0.0, 0.0);
    put(r, max(abs(d - 0.030) - 0.024, max(band, cut + 0.01)) * 0.6, IRON, 0.0, 0.0);
    // 首当て
    vec3 n = q - vec3(0.0, 0.80, 0.02); float nr = length(n.xz / vec2(1.10, 0.90)) - 0.262 + 0.10 * n.y; put(r, (max(abs(nr) - 0.024, abs(n.y - 0.02 + 0.10 * n.z) - 0.105) - 0.008) * 0.75, nr < -0.012 ? INSIDE : n.y > 0.075 ? BRASS : IRON, 0.0, 0.0);
    // 腰の重ね板2枚
    for (int i = 0; i < 2; i++) { float fi = float(i), top = -0.58 - 0.150 * fi, bot = top - 0.205 - 0.05 * q.x * q.x, u = (top - q.y) / 0.2; put(r, max(abs(d - 0.020 - 0.022 * fi - 0.050 * u) - 0.021, max(q.y - top, (bot - q.y) * 0.8)) * 0.6, q.y - bot < 0.046 ? BRASS : VERMILION, 0.0, 0.0); }
    // 肩当て。上に、兜の角のような大きなとげ
    vec3 s = vec3(abs(q.x), q.yz), c = s - vec3(0.655, 0.500, 0.0); c.xy = rot(-0.36) * c.xy; float e = ellipsoid(c, vec3(0.305, 0.300, 0.340)), lo = -0.10 - c.y + 0.30 * c.z * c.z; put(r, smax(abs(e) - 0.024, max(lo, -0.235 - c.x), 0.015) * 0.7, e < -0.012 ? INSIDE : -lo < 0.046 ? BRASS : VERMILION, 0.0, 0.0);
    vec2 hn = curve(s, vec3(0.790, 0.700, 0.02), vec3(1.00, 0.800, 0.02), vec3(0.970, 1.080, 0.02)); put(r, (hn.x - 0.085 * (1.0 - 0.92 * hn.y)) * 0.75, BONE, 0.0, 0.0); put(r, (length(s - vec3(0.785, 0.700, 0.02)) - 0.108) * 0.8, BRASS, 0.0, 0.0);
    // とげ。まん中の右上の1本だけ、つぶれて曲がっている
    if (q.z > 0.0) for (int i = 0; i < 8; i++)
    {
        vec2 o = i == 0 ? vec2(-0.34, 0.33) : i == 1 ? vec2(-0.11, 0.33) : i == 2 ? vec2(0.13, 0.33) : i == 3 ? vec2(0.35, 0.33) : i == 4 ? vec2(-0.25, 0.11) : i == 5 ? vec2(0.0, 0.11) : i == 6 ? vec2(0.25, 0.11) : vec2(0.0, -0.36);
        float bad = i == 2 ? 1.0 : 0.0; vec3 v = vec3(q.xy - o, d - 0.030 + 0.045 * bad); v.x += o.x * -0.5 * v.z; float base = max(length(v.xy) - 0.082, abs(v.z) - 0.018) - 0.008; put(r, base * 0.6, BRASS, 0.0, 0.0);
        if (bad > 0.5) { vec2 h = curve(v, vec3(0.0), vec3(0.01, 0.01, 0.17), vec3(0.175, -0.130, 0.085)); put(r, (h.x - 0.062 + 0.034 * h.y) * 0.6, IRON, 0.0, 0.0); } else put(r, spike(v, 0.064, 0.27) * 0.75, STEEL, 0.0, 0.0);
    }
    return r;
}

// ---- 30：世話焼きの丸兜。つばの内側から、若い人用の手袋・のどあめ・薬がのぞく（ベルタ） ----
vec2 caringHelm(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.05) * q.yz; q.xz = rot(0.45) * q.xz; q.xy = rot(-0.05) * q.xy; q.y += 0.16; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float a = atan(q.x, q.z), l = length(q.xz), dn = dent(q, vec3(-0.30, 0.58, 0.50), 0.13, 0.055), e = ellipsoid(q - vec3(0, 0.10, 0), vec3(0.720, 0.860, 0.760)) + dn;
    put(r, max(abs(e) - 0.030, 0.06 - q.y) * 0.75, e < -0.015 ? CLOTH : IRON, 0.0, 0.0);
    // 前後と左右に渡した帯と、びょう、てっぺんの丸い飾り
    float bd = min(abs(q.x), abs(q.z)) - 0.075; put(r, (max(max(abs(e - 0.030) - 0.020, bd), 0.06 - q.y) - 0.006) * 0.7, BRASS, 0.0, 0.0);
    put(r, (length(q - vec3(0, 0.99, 0)) - 0.105) * 0.8, BRASS, 0.0, 0.0);
    // つば：下へ少し開く
    float bz = 0.115 - 0.34 * (l - 0.70), br = max(abs(q.y - bz + 0.02) - 0.030, max(l - 1.02, 0.66 - l)) - 0.010; put(r, br * 0.7, l > 0.965 ? BRASS : q.y < bz - 0.03 ? CLOTH : IRON, 0.0, 0.0);
    float k = 2.0 * PI / 12.0, aa = (floor(a / k) + 0.5) * k; put(r, (length(q - vec3(sin(aa) * 0.800, 0.115, cos(aa) * 0.800)) - 0.036) * 0.8, SILVER, 0.0, 0.0);
    // 内側の布と、縫いこんだ物
    put(r, (max(abs(l - 0.640) - 0.030, abs(q.y + 0.02) - 0.115) - 0.010) * 0.7, CLOTH, 0.0, dashes(q.y + 0.085, a, 7.0));
    vec3 g = p - vec3(0.330, -0.400, 0.640); g.xy = rot(0.16) * g.xy; float hand = smin(ellipsoid(g - vec3(0, -0.13, 0), vec3(0.155, 0.175, 0.080)), ellipsoid(vec3(rot(0.75) * (g.xy - vec2(-0.155, -0.075)), g.z), vec3(0.062, 0.115, 0.060)), 0.05);      // 手袋
    float fg = 0.0; for (int i = 0; i < 4; i++) { float x = -0.105 + 0.070 * float(i); hand = smin(hand, capsule(g, vec3(x, -0.20, 0), vec3(x * 1.25, -0.340 - 0.035 * sin(float(i) * 1.05), 0), 0.040), 0.02); }
    put(r, hand * 0.7, NAVY, 0.0, 0.0); put(r, (box(g - vec3(0, 0.055, 0), vec3(0.125, 0.055, 0.070) - 0.03) - 0.03) * 0.8, GAUZE, 0.0, 0.0);
    vec3 m = p - vec3(-0.130, -0.440, 0.720); put(r, capsule(m, vec3(0, 0.02, 0), vec3(0, 0.22, -0.02), 0.012) * 0.8, CORD, 0.0, 0.0); put(r, ellipsoid(m - vec3(0, -0.070, 0), vec3(0.110, 0.092, 0.085)) * 0.8, ORANGE, 0.0, 0.0);      // のどあめ（両はしをねじった包み）
    for (int i = 0; i < 2; i++) { float sx = float(i) * 2.0 - 1.0; vec3 w = m - vec3(0.105 * sx, -0.070, 0); put(r, max(max(abs(w.y) - 0.015 - 0.70 * w.x * sx, -w.x * sx), max(w.x * sx - 0.105 - 0.012 * tri(w.y * 14.0), abs(w.z) - 0.020)) * 0.6, POWDER, 0.0, 0.0); }
    vec3 t = p - vec3(-0.540, -0.365, 0.600); t.xy = rot(-0.12) * t.xy; put(r, (box(t, vec3(0.115, 0.150, 0.030) - 0.01) - 0.01) * 0.8, min(abs(t.x), abs(t.y + 0.02)) < 0.024 && max(abs(t.x), abs(t.y + 0.02)) < 0.068 ? LEAF : PAPER, 0.0, 0.0);      // 薬の包み。印は緑（白地に赤い十字は、赤十字の標章と重なるので使わない）
    return r;
}

/** たいらに広げた着物のそで。s は肩が原点で、外が +x。ang＝下がる角度、len＝長さ、hg＝たもとの深さ */
float kSleeve(vec3 s, float ang, float len, float hg, float th) { s.xy = rot(-ang) * s.xy; float w = 0.030 * sin(s.x * 9.0 + 1.0) * ss(0.0, -hg, s.y); return box(vec3(s.x - len * 0.5, s.y + hg * 0.5, s.z - w), vec3(len * 0.5, hg * 0.5, th) - 0.035) - 0.035; }
/** もくもくした雲。c は雲の中心からの向き */
float cloud2(vec2 c) { float d = min(length(c * vec2(0.62, 1.0)) - 0.110, length(c - vec2(0.150, 0.045)) - 0.090); d = min(d, length(c - vec2(-0.150, 0.020)) - 0.080); d = min(d, length(c - vec2(0.030, 0.095)) - 0.095); return max(d, -0.070 - c.y); }

// ---- 31：夕焼けと雲の羽織。広げた背中。数えきれない切り口があるのに、血の跡は無い（レイ） ----
vec2 duskHaori(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.10) * q.yz; q.xz = rot(0.34) * q.xz; q.y -= 0.18; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, low = ss(0.4, -1.0, y), fold = low * (0.040 * sin(q.x * 13.0 + 0.8) + 0.018 * sin(q.x * 27.0)); vec3 s = vec3(abs(q.x), q.yz);
    float body = box(vec3(q.x, y + 0.27, q.z - fold), vec3(0.500 + 0.060 * low, 0.810, 0.100) - 0.05) - 0.05, sl = kSleeve(s - vec3(0.42, 0.52, 0.0), 0.16, 0.800, 0.800, 0.085), d = smin(body, sl, 0.05);
    // 切り口。向こうの暗い所が見える
    float slit = 9.0; for (int i = 0; i < 11; i++) { float fi = float(i); vec2 c = vec2(-1.02 + 0.205 * fi, 0.10 - 0.52 * h1(fi * 3.1 + 2.0) * (abs(fi - 5.0) < 2.6 ? 1.9 : 0.75) + 0.12), v = rot(0.5 + 0.7 * h1(fi + 7.0) + (mod(fi, 3.0) < 1.0 ? 1.4 : 0.0)) * (q.xy - c); float len = 0.100 + 0.060 * h1(fi + 1.0); slit = min(slit, max(abs(v.y) - 0.022 * (1.0 - pow(min(abs(v.x) / len, 1.0), 2.0)), abs(v.x) - len)); }
    // 夕焼け：上は橙、下へ赤。背中に大きな夕日、すそとそでに白い雲
    float band = y + 0.06 * sin(q.x * 3.0) + 0.02 * sin(q.x * 11.0), sun = length(q.xy - vec2(0.0, -0.08)) - 0.270, mt = band > 0.02 ? ORANGE : band > -0.42 ? RED : PLUM; if (sun < 0.0) mt = POWDER;
    float cl = min(min(cloud2((q.xy - vec2(-0.20, -0.26)) / 1.25), cloud2((q.xy - vec2(0.24, -0.72)) / 1.45)), min(cloud2((s.xy - vec2(0.88, -0.10)) / 1.25), cloud2((q.xy - vec2(-0.30, -0.93)) / 1.15))); if (cl < 0.0) mt = GAUZE;
    float hem = max(y - -1.03, -1.0); if (y < -1.025 || s.x > 1.0 && dot(s.xy - vec2(0.42, 0.52), vec2(cos(0.16), -sin(0.16))) > 0.745) mt = GAUZE;
    put(r, max(d, -max(slit, 0.02 - q.z)) * 0.6, slit < 0.012 && q.z < d + 0.085 ? INSIDE : mt, 0.0, 0.0);
    // えり
    vec2 n = curve(q, vec3(-0.20, 0.50, 0.03), vec3(0.0, 0.66, -0.06), vec3(0.20, 0.50, 0.03)); put(r, (n.x - 0.075) * 0.7, BLACK, 0.0, 0.0);
    return r;
}

/** 迷宮の地図の線。u は紙の上の場所。通路の壁を、マスごとに縦か横に引く */
float mazeLines(vec2 u) { vec2 c = floor(u), f = fract(u); float a = h1(c.x * 7.0 + c.y * 13.0), d = a < 0.42 ? abs(f.x - 0.02) : a < 0.84 ? abs(f.y - 0.02) : min(abs(f.x - 0.02), abs(f.y - 0.02)); return 1.0 - ss(0.05, 0.11, d); }

/** そでを通していない外套のそで（肩から下がる）。s は左右をそろえた座標 */
float hangSleeve(vec3 s, vec3 a, vec3 b, vec3 c, float r0, float r1, out float u) { vec2 k = curve(s, a, b, c); u = k.y; float cutE = dot(s - c, normalize(c - b)); return max(max(k.x - mix(r0, r1, k.y) - 0.012 * sin(k.y * 26.0 + s.z * 8.0) * ss(0.2, 0.5, k.y), cutE), k.y > 0.90 ? r1 * 0.76 - k.x : -1.0); }

// ---- 32：地図裏地の藍外套。前を大きく開いて、裏地の地図を見せる。1本の道だけ、赤く何度も引きなおしてある（ヴィオ） ----
vec2 mapCoat(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.34) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0); vec3 s = vec3(abs(q.x), q.yz);
    float y = q.y, low = ss(0.25, -1.05, y), a = atan(q.x, q.z), rx = 0.50 + 0.10 * ss(-0.3, 0.4, y) + 0.26 * low, rz = (0.32 + 0.16 * low) * (1.0 - 0.55 * ss(0.40, 0.95, y)), k = pow(pow(abs(q.x) / rx, 2.4) + pow(abs(q.z) / rz, 2.4), 1.0 / 2.4), d = (k - 1.0) * rz - low * 0.030 * sin(a * 9.0);
    float open = 0.200 + 0.150 * ss(0.6, -1.0, y), cut = max(max(y - 0.90 + 0.20 * s.x, -1.06 - y), -ellipsoid(vec3(q.x, y - 0.98, 0.0), vec3(0.25, 0.20, 1.0)));
    // 裏地の地図：壁の線と、赤い道
    vec2 u = vec2(q.x, y) * 6.6; float mz = mazeLines(u), rt = 9.0; vec2 k0 = vec2(-0.14, -0.98), ro = vec2(-0.150, 0.0);
    for (int i = 0; i < 8; i++) { vec2 k1 = i == 0 ? vec2(-0.14, -0.62) : i == 1 ? vec2(0.14, -0.62) : i == 2 ? vec2(0.14, -0.30) : i == 3 ? vec2(-0.12, -0.30) : i == 4 ? vec2(-0.12, 0.02) : i == 5 ? vec2(0.10, 0.02) : i == 6 ? vec2(0.10, 0.34) : vec2(-0.05, 0.34); rt = min(rt, capsule(vec3(q.xy - ro, 0.0), vec3(k0, 0.0), vec3(k1, 0.0), 0.0) + 0.010 * sin((q.x + y) * 40.0)); k0 = k1; }
    float red = 1.0 - ss(0.020, 0.034, rt);
    put(r, max(max(abs(d) - 0.034, cut), q.z > 0.0 ? open - s.x : -1.0) * 0.5, d < -0.012 ? PAPER : y < -0.985 ? BRASS : NAVY, d < -0.012 ? mz * 0.8 * (1.0 - red) : 0.0, d < -0.012 && q.z < 0.0 ? -red : 0.0);
    // 外へ折り返した前。ここも裏地（地図）
    float fx = s.x - open, wd = 0.215 - 0.05 * ss(-0.2, 0.7, y), zf = rz * pow(max(1.0 - pow(s.x / rx, 2.4), 0.02), 1.0 / 2.4) + 0.060 + 0.075 * sin(clamp(fx / wd, 0.0, 1.0) * PI);
    put(r, max(abs(q.z - zf) - 0.016, max(abs(fx - wd * 0.5) - wd * 0.5, max(cut, -1.02 - y + 0.30 * fx))) * 0.42, PAPER, mazeLines(vec2(q.x, y) * 7.5 + 3.0) * 0.8, 0.0);
    // えりと、そで
    vec3 n = q - vec3(0.0, 0.84, -0.01); float nr = length(n.xz / vec2(1.12, 0.92)) - 0.262 - 0.16 * n.y; put(r, (max(max(abs(nr) - 0.026, abs(n.y - 0.05) - 0.150), n.z > 0.0 ? 0.120 + 0.4 * max(n.y, 0.0) - abs(n.x) : -1.0) - 0.010) * 0.65, nr < -0.010 ? PAPER : NAVY, 0.0, 0.0);
    float t, sl = hangSleeve(s, vec3(0.500, 0.620, -0.02), vec3(0.860, 0.560, 0.0), vec3(0.900, -0.280, 0.10), 0.200, 0.175, t); put(r, sl * 0.6, t > 0.80 ? BLACK : NAVY, 0.0, 0.0); put(r, (abs(length(vec2(sl + 0.004, (t - 0.80) * 1.1)) - 0.0) - 0.024) * 0.5, BRASS, 0.0, 0.0);
    for (int i = 0; i < 3; i++) { vec3 b = s - vec3(0.545 + 0.03 * float(i), 0.36 - 0.30 * float(i), 0.0); b.z = d - 0.035; put(r, (length(b * vec3(1, 1, 1.4)) - 0.044) * 0.5 + (q.z > 0.0 ? 0.0 : 9.0), BRASS, 0.0, 0.0); }
    return r;
}

// ---- 33：片そでの白羽織。右のそで（見て右）にだけ、小さな手がにぎりしめた形のしわ（トモエ） ----
vec2 gripHaori(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.30) * q.xz; q.y -= 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0); vec3 s = vec3(abs(q.x), q.yz);
    float y = q.y, low = ss(0.4, -1.0, y), rx = 0.46 + 0.12 * low, rz = (0.27 + 0.09 * low) * (1.0 - 0.50 * ss(0.15, 0.66, y)), k = pow(pow(abs(q.x) / rx, 2.6) + pow(abs(q.z) / rz, 2.6), 1.0 / 2.6), a = atan(q.x / rx, q.z / rz), d = (k - 1.0) * rz - low * (0.026 * sin(a * 8.0) + 0.012 * sin(a * 19.0));
    float open = 0.045 + 0.16 * ss(0.05, 0.60, y) + 0.06 * low, cut = max(y - 0.66 + 0.30 * s.x + 0.12 * ss(0.22, 0.0, s.x), -1.06 - y);
    put(r, max(smax(abs(d) - 0.034, cut, 0.03), q.z > 0.0 ? open - s.x : -1.0) * 0.5, d < -0.012 ? INSIDE : y < -0.86 + 0.05 * tri(a * 1.6) ? ASH : GAUZE, 0.0, 0.0);
    // えり（前の合わせに沿った、灰色の帯）と、組みひも
    if (q.z > -0.05) put(r, max(abs(d - 0.034) - 0.024, max(abs(s.x - open - 0.050) - 0.056, cut + 0.02)) * 0.5, ASH, 0.0, 0.0);
    vec2 n = curve(q, vec3(-0.225, 0.54, 0.06), vec3(0.0, 0.70, -0.30), vec3(0.225, 0.54, 0.06)); put(r, (n.x - 0.062) * 0.7, ASH, 0.0, 0.0);
    vec3 b = q - vec3(0.0, -0.10, rz + 0.075); put(r, min(cone(b, vec3(-0.13, 0.02, -0.03), vec3(0.13, 0.02, -0.03), 0.024, 0.024), ellipsoid(b, vec3(0.062, 0.056, 0.05))) * 0.7, CORD, 0.0, 0.0); put(r, bow(b, 0.95, 0.026), CORD, 0.0, 0.0);
    // 見て左のそで：しわ一つ無い
    float l1 = kSleeve(vec3(-q.x, q.yz) - vec3(0.34, 0.535, 0.0), 0.36, 0.840, 0.860, 0.095); vec2 e1 = rot(-0.36) * (vec2(-q.x, y) - vec2(0.34, 0.535)); put(r, l1 * 0.65, e1.x > 0.770 ? ASH : GAUZE, 0.0, 0.0);
    // 見て右のそで：にぎった1点へ、しわが集まって、つり上がっている
    vec3 m = q - vec3(0.34, 0.535, 0.0); m.xy = rot(-0.36) * m.xy; vec2 g = m.xy - vec2(0.500, -0.500); float gl = length(g), ga = atan(g.y, g.x), pull = exp(-gl * gl * 7.0), wr = tri(ga * 1.4324 + 0.22 * noise(vec3(gl * 4.0, ga * 2.0, 1.0))), on = ss(0.10, 0.17, gl) * ss(0.44, 0.26, gl);
    m.xy += g * pull * 0.42; float sw = box(vec3(m.x - 0.420, m.y + 0.430, m.z), vec3(0.420, 0.430, 0.095) - 0.035) - 0.035; sw += 0.034 * wr * on + 0.020 * on;
    float fg = 0.0; for (int i = 0; i < 4; i++) { vec2 c = vec2(-0.096 + 0.062 * float(i), 0.020 - 0.018 * abs(float(i) - 1.5)); fg = max(fg, 1.0 - ss(0.6, 1.0, length((g - c) / vec2(0.026, 0.072)))); }      // 指の形のくぼみ
    put(r, (sw + 0.030 * fg) * 0.45, m.x > 0.770 ? ASH : GAUZE, q.z > 0.0 ? max(ss(0.72, 1.0, wr) * on * 0.9, fg * 0.75) : 0.0, 0.0);
    return r;
}

// ---- 34：夜番の黒外套。片側をめくると、名前を書いた布が何枚も。火のともったランタン（カルロ） ----
vec2 nightCloak(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.26) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, a = atan(q.x, q.z), low = ss(0.55, -1.0, y), rx = 0.46 + 0.34 * low, rz = 0.30 + 0.22 * low, k = pow(pow(abs(q.x) / rx, 2.2) + pow(abs(q.z) / rz, 2.2), 1.0 / 2.2), d = (k - 1.0) * rz - low * (0.036 * sin(a * 8.0 + 0.5) + 0.014 * sin(a * 17.0));
    float up = ellipsoid(vec3(q.x, y - 0.12, q.z), vec3(0.72, 0.72, 0.56)), body = y < 0.12 ? d : smax(d, up, 0.10), hem = -1.06 + 0.050 * noise(vec3(a * 14.0, 2.0, 1.0)), oL = -0.10, oR = 0.10 + 0.52 * ss(0.62, -0.30, y);
    float op = q.z > 0.0 ? min(q.x - oL, oR - q.x) : -1.0; put(r, max(max(abs(body) - 0.032, hem - y), max(op, y - 0.74)) * 0.5, body < -0.012 ? ASH : BLACK, 0.0, 0.0);
    // めくって外へ返した側の、折り返し
    float zf = rz * pow(max(1.0 - pow(abs(q.x) / rx, 2.2), 0.02), 1.0 / 2.2) + 0.05, fx = q.x - oR; put(r, max(abs(q.z - zf - 0.05 * sin(clamp(fx / 0.16, 0.0, 1.0) * PI)) - 0.018, max(abs(fx - 0.070) - 0.075, max(hem - y, y - 0.50))) * 0.42, ASH, 0.0, 0.0);
    // 名前を書いた布。奥の裏地に、少しずつ傾けて縫ってある
    if (q.z < 0.1) for (int i = 0; i < 6; i++)
    {
        float fi = float(i); vec2 c = vec2(i < 2 ? 0.10 : mod(fi, 2.0) < 1.0 ? 0.04 : 0.36, i == 0 ? 0.30 : i == 1 ? 0.06 : i < 4 ? -0.24 : -0.56), v = rot(0.22 * (h1(fi + 2.0) - 0.5) * 2.0) * (q.xy - c); float hw = i < 2 ? 0.150 : 0.142, t = box(vec3(v, body + 0.055), vec3(hw, 0.100, 0.014)) - 0.006;
        put(r, t * 0.5, mod(fi, 3.0) < 1.0 ? GAUZE : mod(fi, 3.0) < 2.0 ? CLOTH : PAPER, scrawl(v.x * 10.5 + fi, v.y / 0.062, 0.1 * fi, 2.0 + fi * 3.0) * (1.0 - ss(hw - 0.035, hw - 0.022, abs(v.x))), 0.0);
    }
    // 立てたえりと、留め具
    vec3 n = q - vec3(0.0, 0.76, -0.02); float nr = length(n.xz / vec2(1.10, 0.92)) - 0.275 - 0.22 * n.y; put(r, (max(max(abs(nr) - 0.030, abs(n.y - 0.05) - 0.175), n.z > 0.0 ? 0.050 + 0.55 * max(n.y + 0.1, 0.0) - abs(n.x + 0.02) : -1.0) - 0.010) * 0.6, nr < -0.010 ? ASH : BLACK, 0.0, 0.0);
    put(r, ellipsoid(q - vec3(-0.02, 0.60, 0.40), vec3(0.090, 0.090, 0.060)) * 0.8, SILVER, 0.0, 0.0);
    // ランタン
    vec3 o = p - vec3(-0.420, -0.600, 0.740); float an = atan(o.x, o.z), ol = length(o.xz); put(r, (max(ol - 0.150 - 0.030 * (1.0 - pow(o.y / 0.2, 2.0)), abs(o.y) - 0.175)) * 0.8, flame2((o.xy - vec2(0.0, -0.075)) / 0.125) < 0.0 ? RED : GLOW, 0.0, 0.0);
    float ka = (floor(an / (PI / 3.0)) + 0.5) * PI / 3.0; put(r, cone(o, vec3(sin(ka) * 0.185, -0.18, cos(ka) * 0.185), vec3(sin(ka) * 0.185, 0.18, cos(ka) * 0.185), 0.018, 0.018) * 0.8, BRASS, 0.0, 0.0);
    put(r, (max(ol - 0.205, abs(o.y + 0.215) - 0.040) - 0.012) * 0.8, BRASS, 0.0, 0.0); put(r, (max(ol - 0.205 + 0.75 * max(o.y - 0.19, 0.0), abs(o.y - 0.26) - 0.080) - 0.012) * 0.7, BRASS, 0.0, 0.0); put(r, (length(vec2(length(o.xy - vec2(0.0, 0.425)) - 0.095, o.z)) - 0.022) * 0.8, IRON, 0.0, 0.0);
    return r;
}

// ---- 35：札つきの緑外套。ポケットごとに「食料・薬・矢」の印の札。どのポケットにも、賭け札が1枚（ジャック） ----
vec2 pocketCoat(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.36) * q.xz; q.y -= 0.04; gLoc = q; vec2 r = vec2(9.0, 0.0); vec3 s = vec3(abs(q.x), q.yz);
    float y = q.y, low = ss(-0.05, -1.05, y), a = atan(q.x, q.z), rx = 0.485 + 0.12 * ss(-0.3, 0.4, y) + 0.24 * low, rz = (0.34 + 0.18 * low) * (1.0 - 0.55 * ss(0.40, 0.95, y)), k = pow(pow(abs(q.x) / rx, 2.5) + pow(abs(q.z) / rz, 2.5), 1.0 / 2.5), d = (k - 1.0) * rz - low * 0.026 * sin(a * 8.0);
    float vee = 0.30 * ss(0.12, 0.80, y), hem = -1.04 + (q.z > 0.0 ? 0.30 * ss(0.30, 0.0, abs(q.x)) : 0.0), cut = max(max(y - 0.90 + 0.20 * s.x, hem - y), -ellipsoid(vec3(q.x, y - 0.98, 0.0), vec3(0.25, 0.20, 1.0)));
    put(r, max(max(abs(d) - 0.034, cut), q.z > 0.0 ? max(vee, 0.010) - s.x : -1.0) * 0.5, d < -0.012 ? INSIDE : y - hem < 0.050 ? TRIM : FELT, 0.0, 0.0);
    // 中の、もも色のチョッキ
    if (q.z > 0.0) put(r, max(abs(d + 0.045) - 0.020, max(cut, s.x - 0.34)) * 0.5, PINK, 0.0, 0.0);
    // 折りえり
    if (q.z > 0.0) put(r, max(abs(d - 0.055) - 0.020, max(max(vee - s.x, s.x - vee - 0.165 * ss(0.05, 0.25, y)), max(0.10 - y, cut + 0.02))) * 0.5, FELT2, 0.0, 0.0);
    vec3 n = q - vec3(0.0, 0.84, -0.01); float nr = length(n.xz / vec2(1.12, 0.92)) - 0.265 - 0.10 * n.y; put(r, (max(max(abs(nr) - 0.026, abs(n.y - 0.03) - 0.120), n.z > 0.0 ? 0.120 - abs(n.x) : -1.0) - 0.010) * 0.65, nr < -0.010 ? INSIDE : FELT2, 0.0, 0.0);
    for (int i = 0; i < 2; i++) { vec3 b = vec3(q.x - 0.055, y - 0.02 + 0.22 * float(i), d - 0.040); if (q.z > 0.0) put(r, (length(b * vec3(1, 1, 1.4)) - 0.044) * 0.6, COIN, 0.0, 0.0); }
    float t, sl = hangSleeve(s, vec3(0.500, 0.620, -0.02), vec3(0.880, 0.560, 0.0), vec3(0.930, -0.320, 0.08), 0.200, 0.165, t); put(r, sl * 0.6, t > 0.80 ? FELT2 : FELT, 0.0, 0.0); put(r, (abs(length(vec2(sl + 0.004, (t - 0.80) * 1.1))) - 0.024) * 0.5, TRIM, 0.0, 0.0);
    // ポケット3つ：胸に1つ、腰に2つ。札（パン・薬びん・矢の印）と、賭け札
    if (q.z > 0.0) for (int i = 0; i < 3; i++)
    {
        vec2 c = i == 0 ? vec2(0.370, 0.130) : i == 1 ? vec2(-0.330, -0.420) : vec2(0.375, -0.420); float sz = i == 0 ? 0.80 : 1.0; vec2 v = (q.xy - c) / sz; float dd = d / sz;
        vec2 e = rot(i == 1 ? 0.22 : -0.24) * (v - vec2(i == 1 ? -0.085 : 0.085, 0.235)); float card = box(vec3(e, dd - 0.040), vec3(0.090, 0.135, 0.008)) - 0.006, dia = abs(e.x) * 1.25 + abs(e.y - 0.035) - 0.052; put(r, card * sz * 0.5, PAPER, 0.0, i == 0 || i == 2 ? -(1.0 - ss(-0.006, 0.006, dia)) : 0.0); if (i == 1 && r.y == PAPER && dia < 0.0 && card * sz * 0.5 <= r.x) gGroove = 1.0;
        float bx = box(vec3(v, dd - 0.055), vec3(0.200, 0.165, 0.028) - 0.012) - 0.012; put(r, bx * sz * 0.5, v.y > 0.105 ? FELT2 : FELT, 0.0, v.y > 0.09 ? 0.0 : dashes(max(abs(v.x) - 0.172, -v.y - 0.137), v.x + v.y, 11.0));
        vec2 g = v - vec2(0.0, -0.035); float lb = box(vec3(g, dd - 0.098), vec3(0.120, 0.092, 0.010)) - 0.006, ic = 9.0;
        if (i == 0) { ic = min(capsule(vec3(g, 0), vec3(-0.075, -0.040, 0), vec3(0.065, 0.040, 0), 0.010), capsule(vec3(g, 0), vec3(0.075, 0.046, 0), vec3(0.020, 0.052, 0), 0.010)); ic = min(ic, capsule(vec3(g, 0), vec3(0.075, 0.046, 0), vec3(0.055, -0.004, 0), 0.010)); ic = min(ic, capsule(vec3(g, 0), vec3(-0.075, -0.040, 0), vec3(-0.085, 0.002, 0), 0.010)); }
        else if (i == 1) ic = max(length((g - vec2(0.0, -0.008)) * vec2(0.62, 1.0)) - 0.052, -0.044 - g.y);                                         // パン
        else ic = min(max(abs(g.x) - 0.045, abs(g.y + 0.020) - 0.045), max(abs(g.x) - 0.018, abs(g.y - 0.040) - 0.030));                              // 薬びん
        put(r, lb * sz * 0.5, PAPER, 1.0 - ss(-0.002, 0.012, ic), 0.0);
    }
    return r;
}

/** 道化帽の角。a から c へ曲がる、先細りの筒。しまの場所を u に返す */
float horn(vec3 q, vec3 a, vec3 b, vec3 c, out float u) { vec2 k = curve(q, a, b, c); u = k.y; return (k.x - mix(0.420, 0.055, pow(k.y, 0.75)) - 0.014 * sin(k.y * 30.0)) * 0.6; }

// ---- 36：鈴なしの道化帽。赤と白の2つの角。先に、鈴を外したあとの糸と、空の輪（トビ） ----
vec2 jesterHat(vec3 p)
{
    vec3 q = p; q.yz = rot(0.16) * q.yz; q.xz = rot(0.34) * q.xz; q.y += 0.34; gLoc = q; vec2 r = vec2(9.0, 0.0); float a = atan(q.x, q.z), l = length(q.xz), u, v;
    float h1_ = horn(q, vec3(-0.17, 0.18, 0.0), vec3(-0.66, 1.42, 0.0), vec3(-1.18, 0.34, 0.10), u), h2_ = horn(q, vec3(0.17, 0.18, 0.0), vec3(0.62, 1.50, 0.0), vec3(1.16, 0.44, 0.10), v);
    h1_ = max(h1_, -0.02 - q.y); h2_ = max(h2_, -0.02 - q.y); bool left = q.x < 0.0;
    put(r, smin(h1_, h2_, 0.04), left ? (fract(u * 3.0 + 0.10) > 0.80 && u > 0.35 ? GAUZE : RED) : (fract(v * 3.0 + 0.10) > 0.80 && v > 0.35 ? RED : GAUZE), 0.0, 0.0);
    // 帯と、ぎざぎざの飾り布
    float zg = -0.30 + 0.125 * tri(a * 1.4324), rl = l - 0.545 - 0.18 * max(-q.y, 0.0); float id = floor(a * 1.4324 + 0.5); put(r, max(abs(rl) - 0.022, max(q.y + 0.02, zg - q.y)) * 0.6, rl < -0.008 ? INSIDE : mod(id, 2.0) < 1.0 ? FELT : POWDER, 0.0, 0.0);
    put(r, (max(abs(l - 0.555) - 0.032, abs(q.y - 0.040) - 0.080) - 0.012) * 0.7, BLACK, 0.0, 0.0); float ka = (floor(a / 0.5236) + 0.5) * 0.5236; put(r, (length(q - vec3(sin(ka) * 0.600, 0.040, cos(ka) * 0.600)) - 0.040) * 0.8, COIN, 0.0, 0.0);
    // 先の輪と、切れた糸
    for (int i = 0; i < 2; i++)
    {
        vec3 o = q - (i == 0 ? vec3(-1.185, 0.285, 0.105) : vec3(1.165, 0.385, 0.105)); o.xz = rot(-0.34) * o.xz; put(r, (length(vec2(length(o.xy - vec2(0.0, -0.070)) - 0.072, o.z)) - 0.020) * 0.8, COIN, 0.0, 0.0);
        for (int j = 0; j < 3; j++) { float fj = float(j) - 1.0; vec2 c = curve(o, vec3(0.0, -0.130, 0.0), vec3(0.03 * fj, -0.22, 0.02), vec3(0.085 * fj + 0.02, -0.300 - 0.05 * h1(fj + float(i) * 3.0), 0.02)); put(r, (c.x - 0.017) * 0.8, CORD, 0.0, 0.0); }
    }
    return r;
}

// ---- 37：長すぎるマフラー。首の輪から、長い先が2本。はしに名前が2つ、片方に針が刺さったまま（ノエル） ----
vec2 longMuffler(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.10) * q.yz; q.xz = rot(0.20) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    // 首の輪。ひだの寄った、太い輪
    vec3 n = q - vec3(0.0, 0.66, 0.0); n.yz = rot(0.42) * n.yz; float an = atan(n.x, n.z), nl = length(n.xz * vec2(1.0, 1.25)) - 0.500, tw = atan(n.y, nl), fd = 0.030 * sin(tw * 4.0 + an * 3.0) + 0.012 * sin(tw * 9.0 - an * 5.0);
    put(r, (length(vec2(nl, n.y * 0.86)) - 0.215 - fd) * 0.6, SLATE, 0.6 * ss(-0.70, -1.0, sin(tw * 4.0 + an * 3.0)), 0.0);
    // 先が2本。a＝手前の長い方、b＝うしろの方。どちらも編み目のうねがある
    for (int i = 0; i < 2; i++)
    {
        float lg = i == 0 ? 1.0 : 0.0; vec3 v = q - (i == 0 ? vec3(0.16, 0.50, 0.480) : vec3(-0.30, 0.44, 0.300)); float len = i == 0 ? 1.62 : 1.26, t = clamp(-v.y / len, -0.1, 1.05); v.x -= i == 0 ? 0.34 * t * t + 0.07 * sin(t * 6.0) : -0.36 * t * t - 0.05 * sin(t * 6.5); v.z += 0.10 * t - 0.050 * sin(t * 7.0 + float(i) * 2.0); v.xz = rot(0.22 * sin(t * 4.0 + float(i))) * v.xz;
        float w = 0.225 + 0.025 * t, rib = sin(v.x * 62.0), dd = max(box(vec3(v.x, 0.0, v.z), vec3(w, 1.0, 0.040) - 0.03) - 0.03 - 0.006 * rib, max(v.y - 0.10, -v.y - len)), st = -v.y - len;
        float mt = abs(st + 0.150) < 0.0 ? GAUZE : (st > -0.42 && st < -0.36) || (st > -0.055) ? NAVY : SLATE; if (st > -0.36 && st < -0.055) mt = GAUZE;
        // はしの白い所に、縫い取りの名前
        float nm = scrawl((v.x + w) * 9.5 + 3.0 * lg, (v.y + len - 0.205) / 0.085, i == 0 ? 0.5 : 0.0, i == 0 ? 7.0 : 3.0) * (1.0 - ss(w - 0.055, w - 0.035, abs(v.x))); put(r, dd * 0.5, mt, 0.0, mt == GAUZE ? (i == 0 ? -nm : nm) : 0.0);
        for (int j = 0; j < 6; j++) { float x = -w + 0.040 + (2.0 * w - 0.08) * float(j) / 5.0; put(r, cone(v, vec3(x, -len + 0.01, 0.0), vec3(x * 1.08, -len - 0.130 - 0.03 * h1(float(j) + lg * 9.0), 0.0), 0.030, 0.022) * 0.7, j == 1 || j == 4 ? NAVY : SLATE, 0.0, 0.0); }
        // 刺さったままの針と、赤い糸
        if (i == 0) { vec3 o = v - vec3(0.02, -len + 0.215, 0.050); put(r, cone(o, vec3(-0.120, -0.075, 0.015), vec3(0.330, 0.215, 0.060), 0.006, 0.024) * 0.8, SILVER, 0.0, 0.0); vec2 c = curve(o, vec3(0.325, 0.212, 0.060), vec3(0.600, 0.250, 0.08), vec3(0.470, -0.080, 0.07)); put(r, (c.x - 0.016) * 0.8, CORD, 0.0, 0.0); c = curve(o, vec3(0.470, -0.080, 0.07), vec3(0.400, -0.250, 0.06), vec3(0.520, -0.360, 0.05)); put(r, (c.x - 0.016) * 0.8, CORD, 0.0, 0.0); }
    }
    return r;
}
