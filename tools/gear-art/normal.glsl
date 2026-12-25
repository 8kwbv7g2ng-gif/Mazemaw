// ノーマル20種の立体（special.glsl の後ろに差しこむ。前の2つのファイルの部品も使う）。
// 特殊効果・レアより飾りを減らし、手がかりの文（data/gear.json の hint）の跡を1つか2つだけ見せる。

/** 外套や上着の下地。flare＝すその広がり、fold＝ひだの深さ。rr に、その高さの幅と厚みを返す */
float coatBody(vec3 q, float flare, float fold, out vec2 rr)
{
    float y = q.y, low = ss(0.25, -1.05, y), a = atan(q.x, q.z); rr = vec2(0.50 + 0.10 * ss(-0.3, 0.4, y) + flare * low, (0.33 + 0.62 * flare * low) * (1.0 - 0.55 * ss(0.40, 0.95, y)));
    return (pow(pow(abs(q.x) / rr.x, 2.4) + pow(abs(q.z) / rr.y, 2.4), 1.0 / 2.4) - 1.0) * rr.y - low * fold * sin(a * 9.0 + 0.5);
}
/** 上着の抜き型：首の穴、肩の線、すそ */
float coatCut(vec3 q, float hem) { return max(max(q.y - 0.90 + 0.20 * abs(q.x), hem - q.y), -ellipsoid(vec3(q.x, q.y - 0.98, 0.0), vec3(0.25, 0.20, 1.0))); }
/** 傭兵団の番号。0＝七、1＝八（陣羽織の札と同じ字） */
float numeral(vec2 v, int i)
{
    vec3 w = vec3(v, 0.0); return i == 0 ? min(capsule(w, vec3(-0.075, 0.000, 0), vec3(0.080, 0.036, 0), 0.0), min(capsule(w, vec3(-0.012, 0.105, 0), vec3(-0.012, -0.070, 0), 0.0), capsule(w, vec3(-0.012, -0.070, 0), vec3(0.075, -0.082, 0), 0.0)))
        : min(capsule(w, vec3(-0.022, 0.070, 0), vec3(-0.080, -0.085, 0), 0.0), capsule(w, vec3(0.012, 0.090, 0), vec3(0.082, -0.085, 0), 0.0));
}
/** 巻いた柄。y の範囲、太さ、巻きの間隔。turn に、巻き目の深さ（0〜1）を返す */
float grip(vec3 q, float mid, float hl, float R, float pitch, out float turn) { turn = abs(fract(q.y / pitch + atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0; return max(length(q.xz) - R + 0.014 * ss(0.62, 1.0, turn), abs(q.y - mid) - hl) * 0.7; }

// ---- 38：墨塗りの小刀。刃まで黒い。うしろの帯に、同じ形の空の鞘が4本（キリ） ----
vec2 inkedKnife(vec3 p)
{
    const float L = 0.785, T = 0.36, H = 0.36; vec3 q = swordSpace(p, L, T, H); gLoc = q; vec2 r = vec2(9.0, 0.0);
    vec3 b = q - vec3(0.0, 0.02, 0.26); b.x -= 0.06 * b.y * b.y; float w = 0.150 - 0.020 * ss(0.0, 1.0, b.y), u = clamp((b.x + w) / (1.15 * w), 0.0, 1.0), t = 0.045 * u - 0.5 * max(b.x - 0.72 * w, 0.0), tip = b.y - 1.30 + 0.30 * pow(clamp((w - b.x) / (2.0 * w), 0.0, 1.0), 1.5);
    put(r, max(max(abs(b.z) - t, abs(b.x) - w), max(tip * 0.7, -b.y)) * 0.5, b.x < -0.66 * w ? IRON : CHAR, 0.0, 0.0);
    put(r, (box(b - vec3(0, -0.02, 0), vec3(0.195, 0.030, 0.105) - 0.012) - 0.012) * 0.8, IRON, 0.0, 0.0);
    float tr, g = grip(b, -0.48, 0.43, 0.100, 0.125, tr); put(r, g, tr > 0.55 ? ASH : BLACK, 0.0, 0.0); put(r, (length(vec2(length(b.xy - vec2(0.0, -1.00)) - 0.095, b.z)) - 0.034) * 0.8, IRON, 0.0, 0.0);
    // 帯と、空の鞘
    vec3 s = q; s.z += 0.16 * s.x * s.x; put(r, (box(s - vec3(0, -0.10, 0), vec3(1.12, 0.120, 0.034) - 0.012) - 0.012) * 0.7, STRAP, 0.0, dashes(abs(s.y + 0.10) - 0.090, s.x, 12.0)); put(r, max(box(s - vec3(1.02, -0.10, 0.04), vec3(0.090, 0.155, 0.026)) - 0.014, -box(s - vec3(1.02, -0.10, 0.04), vec3(0.045, 0.100, 0.2))) * 0.7, IRON, 0.0, 0.0);
    for (int i = 0; i < 4; i++) { float x = i < 2 ? -0.80 + 0.36 * float(i) : -0.28 + 0.36 * float(i); vec3 v = s - vec3(x, -0.18, 0.085); float k = 0.125 - 0.035 * ss(0.1, -0.62, v.y), d = max(length(max(abs(v.xz) - vec2(k - 0.05, 0.010), 0.0)) - 0.050, abs(v.y) - 0.46); d = max(d, -max(length(v.xz * vec2(0.62, 1.4)) - 0.046, 0.38 - v.y)); put(r, d * 0.7, v.y < -0.36 ? IRON : v.y > 0.440 && length(v.xz * vec2(0.62, 1.4)) < 0.052 ? INSIDE : BLACK, 0.0, 0.0); put(r, max(abs(d) - 0.016, abs(v.y - 0.30) - 0.034) * 0.7, ASH, 0.0, 0.0); }
    return r;
}

// ---- 39：引きずり傷の大刀。切っ先の片側だけが、石で平らに削れている。包帯を巻いた柄（カンナ） ----
vec2 draggedBlade(vec3 p)
{
    const float L = 0.785, T = 0.42, H = 0.40; vec3 q = swordSpace(p, L, T, H); q.y += 0.06; q.x -= 0.10 * q.y * q.y - 0.05; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float w = 0.280 - 0.030 * ss(-0.3, 1.2, q.y), u = clamp((q.x + w) / (1.2 * w), 0.0, 1.0), t = 0.070 * u - 0.5 * max(q.x - 0.74 * w, 0.0), tip = q.y - 1.52 + 0.34 * pow(clamp((w - q.x) / (2.0 * w), 0.0, 1.0), 1.5);
    vec2 n = normalize(vec2(-1.0, 0.70)); float wear = dot(q.xy - vec2(-0.110, 1.00), n) + 0.030 * noise(vec3(q.y * 24.0, 1.0, 2.0)) + 0.012 * tri(q.y * 8.0), nk = max(notch(q, -0.1, 0.10, 0.045), notch(q, -0.1, 0.42, 0.032));
    float rub = q.y > 0.55 ? step(-0.120, wear) * ss(0.70, 0.90, abs(fract((wear + 0.05 * q.y) * 24.0) - 0.5) * 2.0) : 0.0;
    put(r, max(max(max(abs(q.z) - t, abs(q.x) - w + nk), wear), max(tip * 0.7, -0.40 - q.y)) * 0.45, wear > -0.125 && q.y > 0.4 ? BIRCH : q.x < -0.34 * w + 0.014 * sin(q.y * 17.0) ? SILVER : IRON, rub * 0.75, 0.0);
    put(r, (box(q - vec3(0, -0.44, 0), vec3(0.320, 0.040, 0.170) - 0.03) - 0.03) * 0.8, IRON, 0.0, 0.0); put(r, (box(q - vec3(0, -0.36, 0), vec3(0.220, 0.050, 0.085) - 0.012) - 0.012) * 0.8, BRASS, 0.0, 0.0);
    float tr, g = grip(q, -0.93, 0.46, 0.105, 0.170, tr); put(r, g, tr > 0.72 ? RED : GAUZE, 0.0, 0.0); put(r, (max(length(q.xz) - 0.128, abs(q.y + 1.40) - 0.055) - 0.014) * 0.8, IRON, 0.0, 0.0);
    vec3 e = unSword(vec3(0.15, -0.66, 0.10), L, T, H); put(r, ribbon(p, e, 0.62, 0.12, 0.070, 2.0), GAUZE, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.07, 0.03, -0.02), 0.44, 0.24, 0.050, 6.0), GAUZE, 0.0, 0.0);
    return r;
}

// ---- 40：朱塗りの鉄こぶし。へこみの横に、日付と「返した」の字（ダリオ） ----
vec2 ironFist(vec3 p)
{
    const float L = 0.50, T = 0.30, H = 0.16; vec3 q = swordSpace(p, L, T, H); q.y += 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    // 腕の筒。口は広く、ふちは真ちゅう
    float cr = 0.335 + 0.130 * ss(-0.35, -1.05, q.y), row = atan(q.x, q.z) * 0.38, dn = 0.0, rm = 0.0;
    // へこみ2つ。上の左がかげになり、下の右のふちが光る
    for (int i = 0; i < 2; i++) { vec2 v = (vec2(row, q.y) - (i == 0 ? vec2(-0.150, -0.500) : vec2(0.160, -0.800))) * vec2(1.0, 1.10); float l = length(v), g = atan(v.y, v.x), R = (i == 0 ? 0.130 : 0.115) + 0.010 * sin(g * 3.0 + 1.0); dn += 0.060 * (1.0 - ss(0.2 * R, R, l)); rm = max(rm, max(0.60 * ss(R, 0.86 * R, l) * ss(R * 0.52, R * 0.72, length(v - vec2(0.030, -0.040))), 1.0 - ss(0.006, 0.015, abs(l - R)))); }
    float wr = max(scrawl(row * 9.0 + 2.0, (q.y + 0.52) / 0.060, 0.2, 3.0) * step(0.02, row) * step(row, 0.34), scrawl(row * 9.0 + 1.0, (q.y + 0.88) / 0.060, 0.2, 7.0) * step(-0.36, row) * step(row, -0.02));
    put(r, max(abs(length(q.xz * vec2(1.0, 1.06)) - cr + dn) - 0.030, abs(q.y + 0.62) - 0.44) * 0.65, length(q.xz * vec2(1.0, 1.06)) < cr - dn - 0.02 ? INSIDE : q.y < -0.985 ? BRASS : VERMILION, rm, wr);
    put(r, (max(length(q.xz * vec2(1.0, 1.06)) - 0.355, abs(q.y + 0.17) - 0.062) - 0.018) * 0.7, IRON, 0.0, 0.0);
    // 手のひらと、にぎった4本の指。指は鉄の板を3枚ずつ重ねる
    put(r, (box(q - vec3(0.0, 0.27, -0.03), vec3(0.420, 0.360, 0.240) - 0.14) - 0.14) * 0.8, VERMILION, 0.0, 0.0);
    for (int i = 0; i < 4; i++)
    {
        float fi = float(i), x = -0.315 + 0.205 * fi, tp = 0.60 - 0.035 * abs(fi - 1.4); vec3 v = q - vec3(x, 0.0, 0.0); vec2 c = curve(v, vec3(0.0, tp - 0.10, -0.10), vec3(0.0, tp + 0.16, 0.34), vec3(0.0, 0.16, 0.270)); float pl = abs(fract(c.y * 3.0) - 0.5) * 2.0;
        put(r, (c.x - 0.118 + 0.018 * ss(0.80, 1.0, pl)) * 0.7, c.y > 0.18 && c.y < 0.50 ? IRON : VERMILION, ss(0.86, 1.0, pl) * 0.8, 0.0); put(r, (length(v - vec3(0.0, tp + 0.050, 0.170)) - 0.062) * 0.8, BRASS, 0.0, 0.0);
    }
    // 親指
    vec2 th = curve(q, vec3(0.42, 0.00, 0.06), vec3(0.44, 0.18, 0.44), vec3(-0.02, 0.120, 0.410)); put(r, (th.x - 0.112 + 0.016 * ss(0.80, 1.0, abs(fract(th.y * 2.0) - 0.5) * 2.0)) * 0.7, VERMILION, ss(0.88, 1.0, abs(fract(th.y * 2.0) - 0.5) * 2.0) * 0.8, 0.0);
    return r;
}

// ---- 41：鍋かけ跡の槍。柄の真ん中がすすけ、鍋をかけたかぎが残っている（ベルタ） ----
vec2 kettleSpear(vec3 p)
{
    const float L = 0.785, T = 0.30, H = 0.30; vec3 q = swordSpace(p, L, T, H); q.y += 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float a = atan(q.x, q.z), soot = 0.40 + 0.16 * noise(vec3(a * 2.2, q.y * 5.0, 1.0)) + 0.06 * tri(a * 1.6) - abs(q.y + 0.28), gv = exp(-pow((q.y + 0.10) / 0.026, 2.0)) + exp(-pow((q.y + 0.46) / 0.026, 2.0));
    put(r, max(length(q.xz) - 0.092 + 0.026 * gv - 0.008 * sin(q.y * 4.0), abs(q.y + 0.33) - 1.15) * 0.8, soot > 0.0 ? CHAR : WOOD, gv * 0.6, 0.0);
    // 穂先
    float w = 0.225 * pow(clamp(sin(clamp((q.y - 0.80) / 0.82, 0.0, 1.0) * PI * 0.86 + 0.42), 0.0, 1.0), 1.1), k = min(1.0, w / 0.08); w = min(w, max(1.64 - q.y, 0.0) * 0.52);
    put(r, max(blade(q, max(w, 0.002), 0.055 * k), max(0.80 - q.y, q.y - 1.63)) * 0.45, SILVER, 0.0, 0.0);
    put(r, cone(q, vec3(0, 0.62, 0), vec3(0, 0.98, 0), 0.112, 0.050) * 0.8, IRON, 0.0, 0.0); put(r, (max(length(q.xz) - 0.112, abs(q.y + 1.46) - 0.075) - 0.014) * 0.8, IRON, 0.0, 0.0);
    // 青い布の結び（ベルタの兜の手袋と同じ青）
    put(r, (length(vec2(length(q.xz) - 0.105, q.y - 0.54)) - 0.045) * 0.7, NAVY, 0.0, 0.0); vec3 e = unSword(vec3(0.10, 0.52, 0.10), L, T, H); put(r, ribbon(p, e, 0.42, 0.08, 0.070, 1.0), NAVY, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.07, 0.02, -0.02), 0.32, 0.18, 0.058, 4.0), GAUZE, 0.0, 0.0);
    // 鍋をかけるかぎ。柄にかかった輪から、下へ
    vec3 h = p - unSword(vec3(0.0, -0.26, 0.0), L, T, H); vec2 c1 = curve(h, vec3(-0.150, -0.060, 0.02), vec3(-0.02, 0.330, 0.24), vec3(0.150, -0.060, 0.10)), c2 = curve(h, vec3(0.150, -0.060, 0.10), vec3(0.200, -0.36, 0.10), vec3(0.110, -0.62, 0.10)), c3 = curve(h, vec3(0.110, -0.62, 0.10), vec3(0.03, -0.96, 0.10), vec3(0.340, -0.780, 0.10));
    put(r, (min(c1.x, min(c2.x, c3.x)) - 0.038) * 0.75, IRON, 0.0, 0.0); put(r, (length(h - vec3(0.345, -0.770, 0.10)) - 0.052) * 0.8, IRON, 0.0, 0.0);
    return r;
}

// ---- 42：傷のない長剣。欠けの無い、まっすぐな刃。うしろに鞘。鞘に、傭兵団の番号「八」（レイ） ----
vec2 flawlessSword(vec3 p)
{
    const float L = 0.785, T = 0.36, H = 0.36; vec3 q = swordSpace(p, L, T, H); q.y += 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float w = 0.120 - 0.018 * ss(-0.3, 1.5, q.y), tip = 0.150 * pow(clamp((1.74 - q.y) / 0.44, 0.0, 1.0), 0.72), k = min(1.0, tip / 0.08 + 0.08); put(r, max(blade(q, max(min(w, tip), 0.002), 0.046 * k), max(-0.42 - q.y, q.y - 1.71)) * 0.45, SILVER, 0.0, 0.0);
    put(r, (max(length(q.xz * vec2(1.0, 1.30)) - 0.225, abs(q.y + 0.44) - 0.030) - 0.014) * 0.8, BRASS, 0.0, 0.0); put(r, (box(q - vec3(0, -0.36, 0), vec3(0.128, 0.055, 0.060) - 0.01) - 0.01) * 0.8, BRASS, 0.0, 0.0);
    float a = atan(q.x, q.z) / (2.0 * PI), d1 = abs(fract(q.y / 0.150 + a) - 0.5) * 2.0, d2 = abs(fract(q.y / 0.150 - a) - 0.5) * 2.0; put(r, max(length(q.xz * vec2(1.0, 1.12)) - 0.095 + 0.012 * ss(0.4, 0.2, max(d1, d2)), abs(q.y + 0.86) - 0.39) * 0.7, max(d1, d2) > 0.52 ? ORANGE : GAUZE, 0.0, 0.0);
    put(r, (max(length(q.xz) - 0.108, abs(q.y + 1.27) - 0.050) - 0.014) * 0.8, BRASS, 0.0, 0.0);
    // 鞘。反対の向きに、うしろへ置く
    vec3 s = swordSpace(p - vec3(0.02, 0.02, -0.30), -0.80, -0.28, 0.20); float sd = max(length(max(abs(s.xz) - vec2(0.080, 0.012), 0.0)) - 0.070, abs(s.y) - 1.12); if (sd * 0.8 < r.x) gLoc = s; put(r, sd * 0.8, s.y > 1.115 ? INSIDE : ORANGE, 0.0, 0.0);
    float fit = min(abs(s.y - 1.05) - 0.075, min(abs(s.y + 1.05) - 0.085, abs(s.y - 0.40) - 0.045)); put(r, (max(length(max(abs(s.xz) - vec2(0.080, 0.012), 0.0)) - 0.090, fit) - 0.006) * 0.8, BRASS, 0.0, 0.0);
    vec2 v = rot(-0.80) * (s.xy - vec2(0.0, 0.70)); vec3 pv = vec3(v, s.z - 0.100); put(r, (max(box(pv, vec3(0.142, 0.155, 0.016)), (abs(v.x) + abs(v.y)) * 0.707 - 0.180) - 0.008) * 0.8, COIN, 1.0 - ss(0.012, 0.026, numeral(v + vec2(0.0, 0.01), 1)), 0.0);
    return r;
}

// ---- 43：先の減った指示棒。先が丸くすり減り、うしろの地図は、同じ1か所だけがすり切れている（ヴィオ） ----
vec2 wornPointer(vec3 p)
{
    const float L = 0.785, T = 0.20, H = 0.26; vec3 q = swordSpace(p, L, T, H); gLoc = q; vec2 r = vec2(9.0, 0.0);
    put(r, cone(q, vec3(0, -0.70, 0), vec3(0, 0.98, 0), 0.082, 0.062) * 0.85, WOOD, 0.0, 0.0); put(r, ellipsoid(q - vec3(0, 1.02, 0), vec3(0.078, 0.095, 0.078)) * 0.8, FAWN, 0.0, 0.0);
    put(r, (max(length(q.xz) - 0.078, abs(q.y - 0.90) - 0.040) - 0.012) * 0.8, BRASS, 0.0, 0.0);
    float tr, g = grip(q, -1.02, 0.33, 0.118, 0.105, tr); put(r, g, NAVY, ss(0.70, 1.0, tr) * 0.8, 0.0); put(r, (max(length(q.xz) - 0.128, abs(abs(q.y + 1.02) - 0.34) - 0.040) - 0.012) * 0.8, BRASS, 0.0, 0.0);
    // 手首のひもと、赤い羽根
    vec3 e = unSword(vec3(0.0, -1.42, 0.0), L, T, H), f = p - e; vec2 c = curve(f, vec3(0.0), vec3(0.42, -0.24, 0.06), vec3(0.40, 0.20, 0.08)); put(r, (c.x - 0.022) * 0.8, CORD, 0.0, 0.0); vec3 fv = f - vec3(0.41, 0.17, 0.09); fv.xy = rot(0.55) * fv.xy; float ft = clamp(-fv.y / 0.52, 0.0, 1.0), vv = -fv.y - abs(fv.x) * 0.8; put(r, max(max(abs(fv.x) - 0.115 * pow(sin(pow(ft, 0.7) * PI), 0.6) + 0.02 * ss(0.8, 1.0, sin(vv * 40.0)), abs(fv.z + 0.3 * abs(fv.x)) - 0.014), max(fv.y, -fv.y - 0.52)) * 0.5, RED, 0.0, 0.0); put(r, cone(fv, vec3(0, 0.02, 0.01), vec3(0, -0.46, 0.02), 0.018, 0.006) * 0.8, BONE, 0.0, 0.0);
    // 壁の地図。上と下は巻いてある
    vec3 s = unSword(vec3(0.0, 1.06, 0.0), L, T, H), m = p - vec3(s.xy + vec2(-0.200, -0.130), -0.20); m.xy = rot(-0.10) * m.xy; m.xz = rot(0.22) * m.xz; m.z += 0.05 * sin(m.x * 4.0); vec2 u = m.xy, o = u - rot(-0.10) * vec2(0.200, 0.130); float ol = length(o), rim = 0.012 * noise(vec3(u.y * 14.0, sign(u.x), 1.0));
    float sheet = max(box(m, vec3(0.760 - rim, 0.600, 0.012)) - 0.006, 0.075 + 0.022 * noise(vec3(o * 26.0, 1.0)) - ol); float wl = mazeLines(u * 6.2 + 2.0) * (1.0 - ss(0.26, 0.16, ol)); put(r, sheet * 0.6, ol < 0.185 + 0.03 * noise(vec3(o * 13.0, 4.0)) ? CLOTH : PAPER, max(wl * 0.8, (1.0 - ss(0.0, 0.05, ol - 0.075)) * 0.5), 0.0);
    vec3 rl = m; rl.y = abs(rl.y) - 0.610; put(r, max(length(rl.yz - vec2(0.0, 0.040)) - 0.062, abs(rl.x) - 0.790) * 0.8, PAPER, 0.0, 0.0); put(r, (max(length(rl.yz - vec2(0.0, 0.040)) - 0.032, abs(rl.x) - 0.850) - 0.008) * 0.8, WOOD, 0.0, 0.0);
    return r;
}

// ---- 44：白い柄の細剣。つばの灯の印だけが、布を巻いて隠してある（トモエ） ----
vec2 veiledRapier(vec3 p)
{
    const float L = 0.785, T = 0.38, H = 0.38; vec3 q = swordSpace(p, L, T, H); q.y += 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float w = 0.098 - 0.045 * ss(-0.3, 1.6, q.y), tip = max(1.76 - q.y, 0.0) * 0.20, ful = (1.0 - ss(0.010, 0.022, abs(q.x))) * (1.0 - ss(0.5, 0.9, q.y)); put(r, max(blade(q, max(min(w, tip), 0.002), 0.046 * min(1.0, tip / 0.05 + 0.1)) + 0.008 * ful, max(-0.40 - q.y, q.y - 1.75)) * 0.45, SILVER, ful * 0.4, 0.0);
    // つば：丸い皿と、細い腕、指を守る弓
    vec3 m = q - vec3(0.0, -0.44, 0.075); float mr = length(m.xy); vec2 fv = rot(L) * m.xy / 0.185 + vec2(0.0, 0.18); float fl = flame2(fv); put(r, (max(mr - 0.240, abs(m.z) - 0.028) - 0.012) * 0.8, mr > 0.205 ? SILVER : fl < 0.0 ? RED : IRON, 0.0, 0.0);
    vec2 a1 = curve(q, vec3(0.10, -0.44, 0.0), vec3(0.42, -0.46, 0.0), vec3(0.46, -0.26, 0.0)), a2 = curve(q, vec3(-0.10, -0.44, 0.0), vec3(-0.54, -0.56, 0.02), vec3(-0.42, -1.00, 0.02)), a3 = curve(q, vec3(-0.42, -1.00, 0.02), vec3(-0.34, -1.32, 0.02), vec3(-0.02, -1.30, 0.0)); put(r, (min(a1.x, min(a2.x, a3.x)) - 0.036) * 0.8, SILVER, 0.0, 0.0); put(r, (length(q - vec3(0.46, -0.25, 0.0)) - 0.064) * 0.8, SILVER, 0.0, 0.0);
    // 印を隠す布。すき間から、灯の先だけが見える
    vec2 b = rot(L - 0.34) * m.xy; float cl = max(abs(length(vec2(m.z * 1.6, max(abs(b.x) - 0.20, 0.0))) - 0.075 - 0.012 * sin(b.y * 46.0)) - 0.018, abs(b.y + 0.035) - 0.130 - 0.012 * sin(b.x * 12.0)); put(r, max(cl, abs(b.x) - 0.285) * 0.55, GAUZE, 0.0, 0.0);
    vec3 e = unSword(vec3(0.0, -0.56, 0.0), L, T, H) + vec3(0.235, 0.080, 0.16); put(r, ellipsoid(p - e, vec3(0.072, 0.064, 0.06)) * 0.7, GAUZE, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.01, 0.0, 0.02), 0.46, 0.05, 0.070, 2.0), GAUZE, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.06, 0.01, 0.0), 0.36, 0.17, 0.056, 5.0), GAUZE, 0.0, 0.0);
    float tr, g = grip(q, -0.90, 0.36, 0.092, 0.120, tr); put(r, g, tr > 0.80 ? ASH : BIRCH, 0.0, 0.0); put(r, ellipsoid(q - vec3(0, -1.34, 0), vec3(0.125, 0.115, 0.115)) * 0.8, SILVER, 0.0, 0.0);
    return r;
}

// ---- 45：土のついたシャベル。柄に、線と小さな花が、くり返し彫ってある（カルロ） ----
vec2 graveShovel(vec3 p)
{
    const float L = 0.785, T = 0.34, H = 0.34; vec3 q = swordSpace(p, L, T, H); q.y += 0.06; gLoc = q; vec2 r = vec2(9.0, 0.0);
    // 先：くぼんだ鉄の板。土がこびりつく
    float E = q.y < 0.78 ? max(abs(q.x) - 0.385, 0.42 - q.y + 0.10 * ss(0.10, 0.385, abs(q.x))) : length(vec2(abs(q.x) + 0.42, q.y - 0.78)) - 0.805, z0 = 0.62 * q.x * q.x - 0.06 + 0.05 * ss(0.9, 1.4, q.y), mud = q.y - 0.98 + 0.24 * (noise(vec3(q.x * 6.0, q.y * 3.0, 1.0)) - 0.5) + 0.35 * abs(q.x), th = 0.022 + 0.055 * ss(0.0, 0.10, mud) * (0.6 + 0.8 * fbm(q * 9.0));
    put(r, max(abs(q.z - z0) - th, E) * 0.5, mud > 0.0 ? DIRT : IRON, 0.0, 0.0); put(r, max(abs(E) - 0.022, abs(q.z - z0) - 0.040) * 0.5, mud > 0.05 ? DIRT : IRON, 0.0, 0.0);
    put(r, cone(q, vec3(0, 0.12, 0.01), vec3(0, 0.92, 0.0), 0.128, 0.040) * 0.8, IRON, 0.0, 0.0); for (int i = 0; i < 2; i++) put(r, (length(q - vec3(0.0, 0.20 + 0.16 * float(i), 0.128 - 0.018 * float(i))) - 0.030) * 0.8, SILVER, 0.0, 0.0);
    for (int i = 0; i < 4; i++) { float fi = float(i); vec3 c = vec3(-0.18 + 0.13 * fi, 1.12 + 0.10 * h1(fi), 0.09); put(r, (length(q - c) - 0.075 - 0.035 * h1(fi + 4.0) - 0.03 * (fbm(q * 11.0) - 0.5)) * 0.6, DIRT, 0.0, 0.0); }
    // 柄：線が1本、そのとなりに花が1つ
    float R = 0.108, row = atan(q.x, q.z) * R, cell = 0.190, id = floor(q.y / cell), fy = q.y - (id + 0.5) * cell, ln = (1.0 - ss(0.008, 0.018, abs(fy + 0.070))), on = step(-0.95, q.y) * step(q.y, 0.06) * step(0.0, q.z); vec2 fo = vec2(row, fy - 0.022); float fa = atan(fo.y, fo.x), fl = length(fo), pet = 0.032 + 0.022 * abs(cos(fa * 2.5));
    put(r, max(length(q.xz) - R + 0.012 * ln * on, abs(q.y + 0.44) - 0.62) * 0.8, on > 0.5 && fl < pet && fl > 0.014 ? BONE : WOOD, ln * on, 0.0);
    // にぎり：三角の輪
    vec3 h = q - vec3(0.0, -1.26, 0.0); float hd = min(capsule(h, vec3(-0.215, -0.13, 0), vec3(0.215, -0.13, 0), 0.064), min(cone(h, vec3(-0.215, -0.13, 0), vec3(-0.03, 0.20, 0), 0.050, 0.056), cone(h, vec3(0.215, -0.13, 0), vec3(0.03, 0.20, 0), 0.050, 0.056))); put(r, hd * 0.8, h.y < -0.055 ? WOOD : IRON, 0.0, 0.0);
    return r;
}

// ---- 46：羽根つき投げナイフ。うしろの的は、まん中だけが傷だらけ。1つだけ、大きく外れた跡（ジャック） ----
vec2 featherKnife(vec3 p)
{
    const float L = 0.785, T = 0.34, H = 0.34; gLoc = p; vec2 r = vec2(9.0, 0.0);
    // 的
    vec3 t = p - vec3(-0.190, 0.190, -0.36); t.xz = rot(0.30) * t.xz; t.yz = rot(-0.16) * t.yz; float l = length(t.xy), ct = 0.0;
    for (int i = 0; i < 9; i++) { float fi = float(i); vec2 c = i < 8 ? vec2(cos(fi * 2.4), sin(fi * 2.4)) * 0.022 * fi : vec2(-0.640, -0.330), v = rot(0.9 + 0.7 * h1(fi + 2.0)) * (t.xy - c); ct = max(ct, 1.0 - ss(0.4, 1.0, length(v / (i < 8 ? vec2(0.075, 0.017) : vec2(0.130, 0.024))))); }
    put(r, (max(l - 0.900, abs(t.z) - 0.075 + 0.025 * ct) - 0.012) * 0.75, l > 0.830 || t.z < 0.05 ? WOOD : l > 0.610 ? GAUZE : l > 0.400 ? RED : l > 0.200 ? GAUZE : RED, ct, 0.0);
    // ナイフ
    vec3 q = swordSpace(p - vec3(0.200, -0.200, 0.20), L, T, H); if (box(q - vec3(0, -0.1, 0), vec3(0.32, 1.30, 0.2)) < 0.02) gLoc = q;
    float w = min(0.165 * (0.72 + 0.28 * sin(clamp(q.y, 0.0, 1.0) * 3.4)), max(1.22 - q.y, 0.0) * 0.40), hole = length(q.xy - vec2(0.0, 0.02)) - 0.044; put(r, max(max(blade(q, max(w, 0.002), 0.050 * min(1.0, w / 0.06)), -hole), max(-0.13 - q.y, q.y - 1.21)) * 0.45, SILVER, 0.0, 0.0);
    float tr, g = grip(q, -0.38, 0.27, 0.086, 0.090, tr); put(r, g, FELT, ss(0.70, 1.0, tr) * 0.8, 0.0); put(r, (max(length(q.xz) - 0.102, abs(abs(q.y + 0.38) - 0.27) - 0.034) - 0.012) * 0.8, BRASS, 0.0, 0.0);
    // 尾の羽根3枚
    for (int i = 0; i < 3; i++) { float fi = float(i) - 1.0; vec3 f = q - vec3(0.0, -0.62, 0.03 - 0.04 * abs(fi)); f.xy = rot(fi * 0.40) * f.xy; float u = clamp(-f.y / 0.78, 0.0, 1.0), v = -f.y - abs(f.x) * 0.9, wv = 0.155 * pow(sin(pow(u, 0.78) * PI), 0.6) - 0.045 * ss(0.04, 0.0, abs(v - 0.36 - 0.1 * fi)); put(r, max(max(abs(f.x) - wv, abs(f.z + 0.3 * abs(f.x)) - 0.016 - 0.003 * sin(v * 44.0)), max(f.y, -f.y - 0.77)) * 0.5, i == 1 ? RED : PINK, 0.0, 0.0); put(r, cone(f, vec3(0, 0.02, 0.015), vec3(0, -0.70, 0.015), 0.022, 0.008) * 0.8, BONE, 0.0, 0.0); }
    return r;
}

// ---- 47：芝居用のおもちゃ剣。引っこむためのばねが残っているのに、刃は本物。つばの芸名は、半分で折れている（トビ） ----
vec2 stageSword(vec3 p)
{
    const float L = 0.785, T = 0.34, H = 0.34; vec3 q = swordSpace(p, L, T, H); q.y += 0.10; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float w = 0.205 + 0.030 * ss(0.4, 1.1, q.y), tip = max(1.52 - q.y, 0.0) * 0.50; put(r, max(blade(q, max(min(w, tip), 0.002), 0.055 * min(1.0, tip / 0.10 + 0.08)), max(0.02 - q.y, q.y - 1.51)) * 0.45, SILVER, 0.0, 0.0);
    // ばね
    float a = atan(q.x, q.z) / (2.0 * PI), hy = (fract(q.y / 0.082 + a) - 0.5) * 0.082; put(r, max(length(vec2(length(q.xz) - 0.120, hy)) - 0.024, abs(q.y + 0.13) - 0.200) * 0.6, IRON, 0.0, 0.0); put(r, max(length(q.xz) - 0.060, abs(q.y + 0.13) - 0.22) * 0.8, WOOD, 0.0, 0.0);
    // つば：赤い板。右の端が折れて、芸名が半分しかない
    vec3 g = q - vec3(0.0, -0.42, 0.0); float br = g.x - 0.250 - 0.050 * tri(g.y * 7.0) - 0.03 * noise(vec3(g.yz * 20.0, 1.0)), gd = max(box(g, vec3(0.540, 0.165, 0.085) - 0.04) - 0.04, br), rim = max(abs(g.x) - 0.480, abs(g.y) - 0.108); put(r, gd * 0.7, br > -0.022 ? WOOD : rim > 0.0 ? POWDER : RED, 0.0, 0.0);
    if (gd * 0.7 <= r.x && g.z > 0.0 && rim < 0.0 && br < -0.03) gMark = scrawl(g.x * 6.2 + 0.2, g.y / 0.080, 0.0, 4.0);
    put(r, (length(g - vec3(-0.560, 0.0, 0.0)) - 0.110) * 0.8, POWDER, 0.0, 0.0);
    put(r, max(length(q.xz) - 0.105, abs(q.y + 0.86) - 0.32) * 0.85, fract(q.y * 4.4 + a) < 0.5 ? RED : GAUZE, 0.0, 0.0); put(r, (length(q - vec3(0, -1.26, 0)) - 0.165) * 0.85, FELT, 0.0, 0.0); put(r, (max(length(q.xz) - 0.122, abs(q.y + 1.13) - 0.030) - 0.012) * 0.8, POWDER, 0.0, 0.0);
    return r;
}

// ---- 48：負け札の短剣。刃だけが新しい。柄に、負けたほうの賭け札が埋めこんである（ノエル） ----
vec2 loserDagger(vec3 p)
{
    const float L = 0.785, T = 0.26, H = 0.30; vec3 q = swordSpace(p, L, T, H); q.y += 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float w = 0.205 - 0.035 * ss(0.0, 0.9, q.y), tip = max(1.36 - q.y, 0.0) * 0.46, ful = (1.0 - ss(0.020, 0.036, abs(q.x))) * (1.0 - ss(0.55, 0.80, q.y)); put(r, max(blade(q, max(min(w, tip), 0.002), 0.062 * min(1.0, tip / 0.10 + 0.08)) + 0.010 * ful, max(-0.10 - q.y, q.y - 1.35)) * 0.45, SILVER, ful * 0.45, 0.0);
    vec3 g = vec3(abs(q.x), q.y + 0.13, q.z); g.y += 0.20 * g.x * g.x; put(r, (box(g, vec3(0.390, 0.055, 0.100) - 0.03) - 0.03) * 0.75, IRON, 0.0, 0.0);
    // 平たい柄。革の下地に、札をはめて、びょうで止める
    vec3 h = q - vec3(0.0, -0.66, 0.0); float hw = 0.235 + 0.020 * cos(h.y * 7.0); put(r, (box(h, vec3(hw, 0.490, 0.105) - 0.06) - 0.06) * 0.75, SLATE, 0.0, dashes(max(abs(h.x) - hw + 0.030, abs(h.y) - 0.455), h.x + h.y, 11.0));
    vec2 c = h.xy; float cd = box(vec3(c, h.z - 0.110), vec3(0.160, 0.315, 0.014) - 0.008) - 0.008, ck = 1.0 - ss(0.005, 0.014, abs(c.x - 0.45 * (c.y - 0.02) - 0.030 * tri(c.y * 6.0)));
    // 札の印：黒いスペードを、さかさに
    vec2 s = -(c - vec2(0.0, 0.0)) / 0.115; float sp = min(length(vec2(abs(s.x) - 0.42, s.y + 0.12)) - 0.44, max(abs(s.x) - 0.86 * (1.0 - (s.y + 0.02) / 1.10) * step(-0.02, s.y), max(-0.02 - s.y, s.y - 1.08))); sp = min(sp, max(abs(s.x) - 0.10 - 0.22 * ss(-0.4, -1.0, s.y), max(s.y, -1.0 - s.y)));
    vec2 k = vec2(c.x * sign(c.y), abs(c.y)) - vec2(-0.105, 0.250); float pip = abs(k.x) * 1.2 + abs(k.y) - 0.036; put(r, cd * 0.8, min(sp, pip) < 0.0 ? INK : PAPER, ck * 0.9, 0.0);
    for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -0.175 : 0.175, mod(float(i), 2.0) < 1.0 ? 0.330 : -0.330); put(r, (length(h - vec3(o, 0.110)) - 0.036) * 0.8, BRASS, 0.0, 0.0); }
    put(r, (box(q - vec3(0, -1.22, 0), vec3(0.200, 0.075, 0.110) - 0.04) - 0.04) * 0.8, IRON, 0.0, 0.0);
    return r;
}

// ---- 49：裏が赤紫の胴着。表は地味な灰色。番号札は残り、その下の名札は、名前の所だけ四角く切り取ってある（ザクロ） ----
vec2 mercVest(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.34) * q.xz; q *= 0.92; q.y += 0.10; gLoc = q; vec2 r = vec2(9.0, 0.0), rr; vec3 s = vec3(abs(q.x), q.yz); float y = q.y, d = coatBody(q, 0.10, 0.018, rr);
    float arm = length((s.zy - vec2(0.0, 0.40)) * vec2(1.0, 0.72)) - 0.205, cut = max(coatCut(q, -0.86), s.x > 0.30 ? -arm : -1.0), open = 0.060 + 0.30 * ss(-0.10, 0.80, y) + 0.05 * ss(-0.3, -0.9, y);
    put(r, max(max(abs(d) - 0.036, cut), q.z > 0.0 ? max(open - s.x, q.x > 0.0 ? 0.210 - (q.x - open) - (y + 0.845) : -1.0) : -1.0) * 0.5, d < -0.010 ? PLUM : ASH, 0.0, d > 0.0 ? dashes(min(abs(y + 0.79), abs(max(arm, 0.24 - s.x) - 0.060)), y < -0.7 ? q.x : y, 13.0) : 0.0);
    // 外へ折り返した前。裏の赤紫が見える
    float fx = s.x - open, wd = 0.200 * ss(-0.16, 0.42, y), zf = rr.y * pow(max(1.0 - pow(s.x / rr.x, 2.4), 0.02), 1.0 / 2.4) + 0.050 + 0.050 * sin(clamp(fx / max(wd, 0.01), 0.0, 1.0) * PI);
    if (q.z > 0.0) put(r, max(abs(q.z - zf) - 0.018, max(abs(fx - wd * 0.5) - wd * 0.5, max(cut + 0.01, -0.16 - y + 0.9 * fx))) * 0.42, PLUM, 0.0, 0.0);
    // すその角が1つ、めくれて裏が見える
    vec2 c0 = vec2(q.x - open, y + 0.845); if (q.z > 0.0) put(r, max(abs(d - 0.062) - 0.014, max(0.210 - c0.x - c0.y, max(c0.x, c0.y) - 0.215)) * 0.45, PLUM, 0.0, 0.0);
    // 革の帯と、番号札、名札
    if (abs(y + 0.36) < 0.2) { put(r, max(abs(d - 0.050) - 0.026, abs(y + 0.36) - 0.070) * 0.6, STRAP, 0.0, 0.0); vec2 b = vec2(q.x, y + 0.36); put(r, max(abs(max(abs(b.x) - 0.075, abs(b.y) - 0.075)) - 0.022, abs(q.z - rr.y - 0.085) - 0.026) * 0.6, SILVER, 0.0, 0.0); }
    vec2 v = rot(-0.05) * (q.xy - vec2(0.355, -0.030)); v /= 0.94; float t = box(vec3(v, d - 0.050), vec3(0.150, 0.215, 0.018) - 0.006) - 0.006, hole = max(abs(v.x) - 0.098, abs(v.y + 0.095) - 0.062);
    if (q.z > 0.0) { put(r, max(t, -hole) * 0.5, GAUZE, 1.0 - ss(0.012, 0.026, numeral((v - vec2(0.0, 0.090)) * 1.05, 0)), 0.0); put(r, max(abs(d - 0.040) - 0.004, hole - 0.004) * 0.5, INSIDE, 0.0, 0.0); }
    return r;
}

// ---- 50：すその短い外套。赤茶のすそが、大きく四角に切り取られている（ザンク） ----
vec2 squareCutCloak(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(-0.24) * q.xz; q.y -= 0.04; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, a = atan(q.x, q.z), low = ss(0.55, -1.0, y), rx = 0.47 + 0.36 * low, rz = 0.31 + 0.20 * low, d = (pow(pow(abs(q.x) / rx, 2.2) + pow(abs(q.z) / rz, 2.2), 1.0 / 2.2) - 1.0) * rz - low * (0.040 * sin(a * 7.0 + 0.8) + 0.014 * sin(a * 16.0));
    float up = ellipsoid(vec3(q.x, y - 0.12, q.z), vec3(0.72, 0.72, 0.56)), body = y < 0.12 ? d : smax(d, up, 0.10), hem = -1.04 + 0.060 * noise(vec3(a * 15.0, 5.0, 1.0)) + 0.03 * tri(a * 3.0), op = q.z > 0.0 ? 0.030 + 0.055 * low - abs(q.x + 0.12 + 0.06 * low) : -1.0;
    // 四角い切り取り。まっすぐな切り口
    float sq = max(max(0.110 - p.x, p.x - 0.610), p.y + 0.450);
    put(r, max(max(max(abs(body) - 0.034, hem - y), max(op, y - 0.74)), -sq) * 0.5, body < -0.012 ? INSIDE : RUSSET, 0.0, 0.0);
    // 毛皮のえり
    vec3 n = q - vec3(0.0, 0.66, 0.0); n.yz = rot(0.20) * n.yz; float an = atan(n.x, n.z); put(r, (length(vec2(length(n.xz * vec2(1.0, 1.20)) - 0.350, n.y * 0.80)) - 0.150 - 0.035 * tri(an * 5.0 + 1.2 * n.y) - 0.020 * tri(an * 11.0 - n.y * 3.0)) * 0.45, DIRT, 0.0, 0.0);
    // 大剣を背負う革帯と、縫ってふさいだ古傷
    vec2 u = rot(-0.70) * (q.xy - vec2(0.05, 0.10)); if (q.z > 0.0) { put(r, max(abs(body - 0.050) - 0.024, max(abs(u.y) - 0.072, y - 0.56)) * 0.5, STRAP, 0.0, dashes(abs(u.y) - 0.050, u.x, 11.0)); vec2 b = u - vec2(-0.02, 0.0); put(r, max(abs(max(abs(b.x) - 0.080, abs(b.y) - 0.095)) - 0.022, abs(body - 0.085) - 0.024) * 0.5, IRON, 0.0, 0.0); }
    if (q.z > 0.0 && r.y == RUSSET) { vec2 k = rot(0.5) * (q.xy - vec2(-0.40, -0.50)); float ln = (1.0 - ss(0.008, 0.018, abs(k.x))) * step(abs(k.y), 0.20), cr = (1.0 - ss(0.008, 0.016, abs(fract(k.y * 11.0) - 0.5) / 11.0)) * step(abs(k.x), 0.055) * step(abs(k.y), 0.18); gGroove = max(gGroove, ln); gMark = max(gMark, cr * (1.0 - ln)); }
    return r;
}

/** 肩当ての外側。大きな丸い板の下に、だんだん小さくなる板が3枚、腕のほうへ続く。首の側には、立てた板 */
void pauldron(vec3 v, inout vec2 r)
{
    for (int i = 0; i < 4; i++) { float fi = float(i); vec3 w = v + vec3(0.050 * fi, 0.215 * fi, 0.0); w.xy = rot(-0.16 * fi) * w.xy; vec3 e = vec3(0.500 - 0.045 * fi, 0.440 - 0.020 * fi, 0.400 - 0.030 * fi); float s = ellipsoid(w, e), lo = -0.150 + 0.22 * w.x * w.x - w.y, d = max(abs(s) - 0.026, max(lo, i == 0 ? -1.0 : w.y - 0.26)); put(r, d * 0.7, s < -0.01 ? INSIDE : lo > -0.050 ? BRASS : NAVY, 0.0, 0.0); }
    vec3 g = v - vec3(0.270, 0.0, 0.0); g.xy = rot(-0.22) * g.xy; float gl = length(g.yz * vec2(1.0, 1.05)) - 0.560, ge = max(abs(g.x + 0.16 * gl) - 0.026, max(gl, 0.10 - g.y)); put(r, ge * 0.7, gl > -0.055 ? BRASS : NAVY, 0.0, 0.0);
}

// ---- 51：青い塗りの肩当て。うら返した方の内側に、灯の印と、隊の全員の名前。1つだけ、にじんでいる（ノア） ----
vec2 bluePauldrons(vec3 p)
{
    vec2 r = vec2(9.0, 0.0); vec3 v = p - vec3(-0.470, 0.540, -0.30); v.yz = rot(-0.24) * v.yz; v.xz = rot(0.40) * v.xz; v.xy = rot(0.20) * v.xy; gLoc = v; pauldron(v, r);
    for (int i = 0; i < 2; i++) put(r, (length(v - vec3(-0.16 + 0.34 * float(i), 0.06, 0.405)) - 0.036) * 0.7, BRASS, 0.0, 0.0);
    // うら返した方：おわんのように、内側がこちらを向く
    vec3 b = p - vec3(0.390, -0.150, 0.10); b.xz = rot(0.20) * b.xz; b.yz = rot(-0.14) * b.yz; b.xy = rot(0.16) * b.xy; if (length(b) < 0.95) gLoc = b;
    vec3 e = vec3(0.560, 0.520, 0.33); float s = ellipsoid(b, e), rim = b.z - 0.050, d = max(abs(s) - 0.032, rim), rl = length(b.xy / e.xy);
    // 名前は7人ぶん（左に4つ、右に3つ）。左の2つめだけ、何度もなぞってにじんでいる
    vec2 u = b.xy - vec2(0.0, -0.040); float row = floor(u.y / 0.108 + 0.5), ty = (u.y - row * 0.108) / 0.034, sd = sign(u.x), in_ = step(row, 0.5) * step(sd < 0.0 ? -3.5 : -2.5, row) * step(0.045, abs(u.x)) * step(abs(u.x), row < -2.5 ? 0.250 : row < -1.5 ? 0.320 : 0.375), wr = scrawl(abs(u.x) * 9.5 + 0.5, ty, 0.2, 3.0 + row * 2.0 + sd * 5.0) * in_;
    if (sd < 0.0 && row == -1.0) { float bl = 0.052 * (0.75 + 0.55 * noise(vec3(u * 26.0, 3.0))) - abs(u.y + 0.108); wr = max(wr, ss(0.0, 0.012, min(bl, 0.185 - abs(u.x + 0.230)))); }
    vec2 f2 = b.xy - vec2(0.0, 0.240);
    float fl = flame2((f2 - vec2(0.0, -0.045)) / 0.150), fi = flame2((f2 - vec2(0.0, -0.075)) / 0.075), ring = 1.0 - ss(0.010, 0.022, abs(length(f2) - 0.170));
    put(r, d * 0.6, rim > -0.035 ? BRASS : s > 0.0 ? NAVY : fi < 0.0 ? POWDER : fl < 0.0 ? RED : CLOTH, s < 0.0 && rim < -0.05 ? max(wr, ring * 0.8) : 0.0, 0.0);
    put(r, (length(vec2(ellipsoid(vec3(b.xy, 0.0), e), b.z - 0.050)) - 0.045) * 0.6, BRASS, 0.0, 0.0);
    // その下に続く板も、内側から見える
    for (int i = 1; i < 3; i++) { float fi = float(i); vec3 w = b + vec3(-0.02 * fi, 0.175 * fi, 0.050 * fi); vec3 e2 = e * (1.0 - 0.07 * fi); float s2 = ellipsoid(w, e2), rm = w.z - 0.040; put(r, max(max(abs(s2) - 0.030, rm), w.y + 0.10) * 0.6, s2 > 0.0 ? NAVY : CLOTH, 0.0, 0.0); put(r, max(length(vec2(ellipsoid(vec3(w.xy, 0.0), e2), w.z - 0.040)) - 0.034, w.y + 0.10) * 0.6, BRASS, 0.0, 0.0); }
    // 腕にとめる革ひも
    vec2 c = curve(p, vec3(-0.12, -0.36, 0.16), vec3(-0.60, -0.36, 0.20), vec3(-0.70, -0.96, 0.22)); put(r, max(c.x - 0.072, abs(p.z - 0.16 - 0.06 * c.y) - 0.030) * 0.6, STRAP, 0.0, 0.0); vec3 k = p - vec3(-0.500, -0.500, 0.215); k.xy = rot(0.85) * k.xy; put(r, max(abs(max(abs(k.x) - 0.095, abs(k.y) - 0.070)) - 0.022, abs(k.z) - 0.030) * 0.6, BRASS, 0.0, 0.0);
    return r;
}

/** 五つの角の星。0より小さい所が中 */
float star5(vec2 c, float R) { float a = atan(c.x, c.y), k = 2.0 * PI / 5.0; a = abs((fract(a / k + 0.5) - 0.5) * k); vec2 v = length(c) * vec2(cos(a), sin(a)); return dot(v - vec2(R, 0.0), normalize(vec2(0.588, 0.62))) ; }

// ---- 52：星縫いの紫ローブ。そでの中から、出されなかった手紙の封筒がのぞく（クロエ） ----
vec2 starRobe(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.24) * q.xz; q *= 1.04; q.y += 0.04; gLoc = q; vec2 r = vec2(9.0, 0.0), rr; vec3 s = vec3(abs(q.x), q.yz); float y = q.y, d = coatBody(q, 0.22, 0.040, rr), hem = -1.08;
    // 星の縫い取り。大小をまぜて、散らす
    vec2 g = vec2(q.x, y) * 3.1 + vec2(0.35, 0.10); vec2 id = floor(g), c = fract(g) - 0.5 - 0.42 * (vec2(h1(id.x * 3.0 + id.y * 17.0), h1(id.x * 11.0 + id.y * 5.0 + 2.0)) - 0.5); float sz = 0.13 + 0.17 * h1(id.x + id.y * 31.0), st = h1(id.x * 7.0 + id.y * 3.0 + 1.0) < 0.70 ? star5(rot(h1(id.x + id.y)) * c, sz) : 9.0;
    float cut = coatCut(q, hem); put(r, max(max(abs(d) - 0.036, cut), q.z > 0.0 ? 0.012 + 0.10 * ss(0.35, 0.90, y) - s.x : -1.0) * 0.5, d < -0.012 ? INSIDE : y - hem < 0.070 || (q.z > 0.0 && s.x < 0.060 + 0.10 * ss(0.35, 0.90, y)) ? POWDER : st < 0.0 && q.z > 0.0 ? POWDER : VIOLET, 0.0, 0.0);
    // 帯ひも
    if (abs(y + 0.14) < 0.2) put(r, (length(vec2(d - 0.030, y + 0.14 + 0.05 * q.x)) - 0.042) * 0.6, POWDER, 0.0, 0.0); put(r, ellipsoid(q - vec3(0.02, -0.15, rr.y + 0.07), vec3(0.070, 0.066, 0.055)) * 0.7, POWDER, 0.0, 0.0); vec3 e = q - vec3(0.02, -0.17, rr.y + 0.10); put(r, cone(e, vec3(0.0), vec3(-0.07, -0.44, 0.06), 0.026, 0.024) * 0.7, POWDER, 0.0, 0.0); put(r, cone(e, vec3(0.0), vec3(0.09, -0.34, 0.05), 0.026, 0.024) * 0.7, POWDER, 0.0, 0.0);
    // フード。前に口があいて、中は暗い
    vec3 h = q - vec3(0.0, 0.92, -0.02); float hd = ellipsoid(h, vec3(0.335, 0.350, 0.330)); hd = smin(hd, ellipsoid(h - vec3(0.0, 0.22, -0.16), vec3(0.17, 0.20, 0.20)), 0.12); float mouth = length((h.xy - vec2(0.0, -0.045)) / vec2(0.215, 0.275)) - 1.0;
    put(r, max(max(abs(hd + 0.02) - 0.030, -0.26 - h.y), h.z > 0.0 ? -mouth * 0.2 : -1.0) * 0.55, hd < -0.03 ? INSIDE : h.z > 0.0 && mouth < 0.17 ? POWDER : VIOLET, 0.0, 0.0);
    // そで。先へいくほど広い
    float t, sl = hangSleeve(s, vec3(0.480, 0.600, -0.02), vec3(0.900, 0.540, 0.02), vec3(0.960, -0.220, 0.20), 0.190, 0.265, t); vec2 g2 = vec2(s.x - 0.86, y - 0.16); float s2 = min(star5(g2, 0.085), star5(rot(0.5) * (g2 - vec2(-0.13, 0.24)), 0.055)); put(r, sl * 0.55, t > 0.86 ? POWDER : s2 < 0.0 && q.z > 0.0 ? POWDER : VIOLET, 0.0, 0.0);
    // 手紙：見て右のそで口から、封筒が半分のぞく
    vec3 m = q - vec3(0.975, -0.420, 0.240); m.xy = rot(-0.20) * m.xy; m.xz = rot(-0.25) * m.xz; float en = box(m, vec3(0.165, 0.235, 0.020) - 0.008) - 0.008, fl = (1.0 - ss(0.006, 0.016, abs(m.y + 0.02 - 0.62 * abs(m.x)))) * step(-0.02, m.y); put(r, en * 0.7, PAPER, 0.0, 0.0); if (en * 0.7 <= r.x) gGroove = max(scrawl(m.x * 11.0 + 1.0, (m.y + 0.075) / 0.045, 0.1, 4.0) * step(abs(m.x), 0.110), (1.0 - ss(0.006, 0.014, abs(m.y + 0.155))) * step(abs(m.x), 0.09));
    return r;
}

/** 栓をした小瓶。v は瓶の底の中心から。kd で、丸い瓶と細い瓶を分ける */
float vial(vec3 v, float w, float h, float kd, out float mt)
{
    float l = length(v.xz), bd = kd > 0.5 ? ellipsoid(v - vec3(0.0, h * 0.42, 0.0), vec3(w, h * 0.42, w)) : max(l - w * 0.80, abs(v.y - h * 0.42) - h * 0.42) , nk = max(l - w * 0.36, abs(v.y - h * 0.82) - h * 0.14), ck = max(l - w * 0.46, abs(v.y - h * 1.02) - h * 0.10); float g = min(bd, nk); mt = ck < g ? 1.0 : 0.0; return min(g, ck);
}

// ---- 53：小瓶だらけの前かけ。ポケットが二十（3・3・5・5・4）。手前に、紙だけ入った空き瓶（ヨハン） ----
vec2 vialApron(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.10) * q.yz; q.xz = rot(0.26) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0); float y = q.y, w = y > 0.30 ? 0.440 - 0.05 * ss(0.3, 0.8, y) : 0.440 + 0.330 * ss(0.30, 0.02, y) - 0.03 * ss(-0.5, -1.0, y), z0 = 0.10 - 0.36 * q.x * q.x - 0.02 * sin(q.x * 9.0) * ss(0.2, -0.9, y), hem = -0.98 + 0.10 * pow(abs(q.x), 3.0);
    float sh = max(abs(q.x) - w, max(y - 0.80, hem - y)); put(r, max(abs(q.z - z0) - 0.024, sh) * 0.5, sh > -0.045 ? VIOLET : LEATHER, 0.0, 0.0);
    // 首のひも・腰のひも
    vec3 k = q - vec3(0.0, 0.78, z0); vec2 c = curve(vec3(abs(k.x), k.yz), vec3(0.345, 0.0, 0.0), vec3(0.330, 0.460, -0.24), vec3(0.0, 0.440, -0.30)); put(r, (c.x - 0.036) * 0.6, VIOLET, 0.0, 0.0); vec3 sd = vec3(abs(q.x), q.yz) - vec3(0.750, 0.02, -0.10); c = curve(sd, vec3(0.0), vec3(0.26, 0.06, -0.02), vec3(0.200, -0.36, 0.04)); put(r, (c.x - 0.032) * 0.6, VIOLET, 0.0, 0.0);
    // ポケットの列
    float ry = y > 0.415 ? 0.0 : y > 0.055 ? 1.0 : y > -0.285 ? 2.0 : y > -0.625 ? 3.0 : 4.0, n = ry < 1.5 ? 3.0 : ry < 3.5 ? 5.0 : 4.0, pitch = ry < 1.5 ? 0.262 : ry < 3.5 ? 0.282 : 0.300, y0 = 0.465 - 0.345 * ry, ix = clamp(floor(q.x / pitch + n * 0.5), 0.0, n - 1.0), x0 = (ix - (n - 1.0) * 0.5) * pitch, sdv = ry * 7.0 + ix;
    vec3 v = q - vec3(x0, y0, z0 + 0.050); float hy = 0.080, pk = box(v - vec3(0.0, 0.0, 0.010), vec3(pitch * 0.43, hy, 0.038) - 0.016) - 0.016; put(r, pk * 0.5, v.y > 0.048 ? VIOLET : LEATHER, 0.0, v.y > 0.03 ? 0.0 : dashes(max(abs(v.x) - pitch * 0.43 + 0.026, -v.y - hy + 0.024), v.x + v.y, 14.0));
    float mt, kd = h1(sdv + 3.0), vd = vial(v - vec3(0.0, -0.050, 0.020), 0.075 + 0.015 * kd, 0.215 + 0.045 * h1(sdv + 8.0), kd, mt), cl = h1(sdv * 1.7 + 0.4); put(r, vd * 0.5, mt > 0.5 ? FAWN : cl < 0.30 ? POISON : cl < 0.55 ? GEMV : cl < 0.78 ? TEAL : PINK, 0.0, 0.0);
    // 空き瓶：すきとおったガラスと、中の紙
    vec3 b = p - vec3(0.640, -1.000, 0.62); b.xy = rot(0.16) * b.xy; float bl = length(b.xz), gd = min(max(bl - 0.185 - 0.02 * sin(b.y * 3.0), abs(b.y - 0.235) - 0.235), max(bl - 0.090, abs(b.y - 0.51) - 0.075)) - 0.014; vec2 u = rot(-0.10) * (b.xy - vec2(0.0, 0.215)); float nt = max(abs(u.x) - 0.118, abs(u.y) - 0.150), rowi = floor(u.y / 0.085 + 0.5), wr = scrawl(u.x * 12.0 + 2.0, (u.y - rowi * 0.085) / 0.030, 0.2, 5.0 + rowi) * step(abs(rowi), 1.2) * step(abs(u.x), rowi < 0.0 ? 0.045 : 0.095);
    put(r, gd * 0.7, nt < 0.0 && b.z > 0.0 ? PAPER : TEARS, nt < 0.0 && b.z > 0.0 ? wr : 0.0, 0.0); put(r, (max(bl - 0.085 - 0.10 * (b.y - 0.62), abs(b.y - 0.640) - 0.055) - 0.010) * 0.7, FAWN, 0.0, 0.0); put(r, (length(vec2(bl - 0.098, b.y - 0.560)) - 0.026) * 0.7, TEARS, 0.0, 0.0);
    return r;
}

// ---- 54：腕章つきの白衣。灯の印の腕章。ポケットの名簿は、最後の1行だけ印がちがう（ユノ） ----
vec2 healerCoat(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(-0.30) * q.xz; q.y -= 0.03; gLoc = q; vec2 r = vec2(9.0, 0.0), rr; vec3 s = vec3(abs(q.x), q.yz); float y = q.y, d = coatBody(q, 0.18, 0.024, rr), hem = -1.06, vee = 0.030 + 0.30 * ss(0.05, 0.80, y) + 0.06 * ss(-0.3, -1.0, y), cut = coatCut(q, hem);
    put(r, max(max(abs(d) - 0.034, cut), q.z > 0.0 ? vee - s.x : -1.0) * 0.5, d < -0.012 ? INSIDE : GAUZE, 0.0, 0.0); if (q.z > 0.0) put(r, max(abs(d + 0.045) - 0.018, max(cut, s.x - 0.40)) * 0.5, SLATE, 0.0, 0.0);
    if (q.z > 0.0) put(r, max(abs(d - 0.052) - 0.020, max(max(vee - s.x, s.x - vee - 0.175 * ss(0.0, 0.25, y)), max(0.02 - y, cut + 0.02))) * 0.5, BIRCH, 0.0, 0.0);
    vec3 n = q - vec3(0.0, 0.84, -0.01); float nr = length(n.xz / vec2(1.12, 0.92)) - 0.265 - 0.10 * n.y; put(r, (max(max(abs(nr) - 0.026, abs(n.y - 0.02) - 0.105), n.z > 0.0 ? 0.130 - abs(n.x) : -1.0) - 0.010) * 0.65, BIRCH, 0.0, 0.0);
    for (int i = 0; i < 3; i++) { vec3 b = vec3(q.x - 0.100, y + 0.06 + 0.22 * float(i), d - 0.040); if (q.z > 0.0) put(r, (length(b * vec3(1, 1, 1.4)) - 0.036) * 0.6, SILVER, 0.0, 0.0); }
    // そで。見て左のそでに、腕章
    float t, sl = hangSleeve(s, vec3(0.500, 0.620, -0.02), vec3(0.880, 0.560, 0.0), vec3(0.920, -0.340, 0.10), 0.200, 0.165, t); put(r, sl * 0.6, t > 0.88 ? BIRCH : GAUZE, 0.0, 0.0);
    if (q.x < 0.0) { vec2 m = rot(-0.10) * vec2(q.x + 0.835, y - 0.300); float mr = length(m), fl = flame2((m - vec2(0.0, -0.035)) / 0.105); put(r, max(sl - 0.022, abs(t - 0.52) - 0.150) * 0.55, q.z > 0.0 && fl < 0.0 ? RED : q.z > 0.0 && mr < 0.120 ? POWDER : NAVY, 0.0, 0.0); }
    // 腰のポケットと、名簿の巻紙。済んだ印（青）が並び、最後の行だけ、しずくの跡がある
    vec2 c = q.xy - vec2(0.375, -0.500); if (q.z > 0.0) put(r, (box(vec3(c, d - 0.045), vec3(0.200, 0.180, 0.026) - 0.012) - 0.012) * 0.5, c.y > 0.110 ? BIRCH : GAUZE, 0.0, dashes(max(abs(c.x) - 0.172, -c.y - 0.150), c.x + c.y, 11.0));
    vec3 l = q - vec3(0.360, -0.360, rr.y + 0.130); l.xy = rot(-0.12) * l.xy; l.z -= 0.05 * sin(l.y * 5.0); float ls = box(l - vec3(0.0, -0.190, 0.0), vec3(0.165, 0.400, 0.014)) - 0.006, ri = floor(l.y / 0.112 + 0.5), ly = (l.y - ri * 0.112), ok = step(-4.5, ri) * step(ri, 1.5), nm = scrawl(l.x * 11.0 + 1.0, ly / 0.034, 0.1, 6.0 + ri * 3.0) * step(-0.060, l.x) * step(l.x, 0.135) * ok, tk = min(capsule(vec3(l.x + 0.120, ly, 0.0), vec3(-0.030, 0.004, 0), vec3(-0.008, -0.026, 0), 0.0), capsule(vec3(l.x + 0.120, ly, 0.0), vec3(-0.008, -0.026, 0), vec3(0.036, 0.036, 0), 0.0));
    bool last = ri < -3.5; float dr = length(vec2(l.x + 0.010, l.y + 0.440) / vec2(1.15, 1.0)) - 0.060; put(r, ls * 0.6, last && dr < 0.0 ? TEARS : !last && ok > 0.5 && tk < 0.0095 ? NAVY : PAPER, nm, 0.0); put(r, (max(length(l.yz - vec2(-0.605, 0.030)) - 0.052, abs(l.x) - 0.172) - 0.006) * 0.6, PAPER, 0.0, 0.0);
    return r;
}

// ---- 55：水草色の長い布。風になびく1枚の布と、包んだままのくつ（マリン） ----
vec2 seaweedCloth(vec3 p)
{
    gLoc = p; vec2 r = vec2(9.0, 0.0);
    // 布：上から下へ、S の字にゆれる。はばの方向に、たてのひだ
    vec3 q = p - vec3(0.05, 0.02, -0.12); float y = q.y, t = clamp((1.02 - y) / 2.04, 0.0, 1.0), cx = 0.260 * sin(t * 6.0 + 0.3) + 0.10 * t, slope = -0.260 * 6.0 / 2.04 * cos(t * 6.0 + 0.3), w = 0.300 + 0.150 * sin(t * PI) + 0.07 * t; float x = (q.x - cx) / sqrt(1.0 + 0.55 * slope * slope), un = x / w;
    float z = 0.090 * sin(un * 7.0 + t * 5.0) * (0.55 + 0.45 * t) + 0.10 * sin(t * 8.0), rag = 0.050 * tri(un * 4.0 + 0.2) + 0.030 * noise(vec3(un * 20.0, 1.0, 1.0)); float ed = max(abs(x) - w, max(y - 1.00 - 0.06 * sin(un * 4.0), -1.00 - y + rag)), wv = 1.0 - ss(0.014, 0.030, abs(abs(1.0 - t - 0.115) * 2.04 - 0.055 + 0.030 * sin(un * 13.0)));
    put(r, max(abs(q.z - z) - 0.020, ed) * 0.36, ed > -0.030 ? TEAL : SEA, 0.0, wv * step(abs(un), 0.93));
    // 上のはしは、輪にくぐらせてある（貝の留め具）
    vec3 k = p - vec3(0.05 + 0.260 * sin(0.72 + 0.3) + 0.01, 0.760, 0.060); float ka = atan(k.x, k.y + 0.10), kl = length(vec2(k.x, k.y + 0.10)); put(r, max(ellipsoid(k, vec3(0.175, 0.155, 0.090)) + 0.014 * ss(0.4, 1.0, abs(sin(ka * 6.0))), -0.115 - k.y) * 0.6, BONE, ss(0.90, 1.0, abs(sin(ka * 6.0))) * 0.6, 0.0);
    // 包んだままのくつ：紙包みを、同じ色のひもで結び、すき間からつま先がのぞく
    vec3 b = p - vec3(-0.420, -0.700, 0.44); b.xz = rot(0.42) * b.xz; b.yz = rot(-0.30) * b.yz; float bx = box(b, vec3(0.430, 0.215, 0.260) - 0.05) - 0.05 - 0.010 * tri(b.x * 5.0 + b.y * 7.0) * ss(0.25, 0.42, abs(b.x)); if (bx < 0.02) gLoc = b; vec2 f = b.xy - vec2(0.130, -0.015); float tear = length(f * vec2(0.68, 1.0)) - 0.168 - 0.010 * tri(atan(f.y, f.x) / (2.0 * PI) * 9.0);
    put(r, max(bx, b.z > 0.0 ? -tear : -1.0) * 0.6, PAPER, 0.0, 0.0); put(r, max(bx + 0.13, tear - 0.05) * 0.6, INSIDE, 0.0, 0.0);
    // 中のくつ（横から）。底は白いまま、よごれていない
    vec3 o = b - vec3(0.110, -0.040, 0.215); put(r, max(smin(ellipsoid(o - vec3(0.055, -0.008, 0.0), vec3(0.155, 0.070, 0.075)), cone(o, vec3(-0.075, 0.0, 0.0), vec3(-0.085, 0.120, 0.0), 0.062, 0.068), 0.05), -0.065 - o.y) * 0.6, SEA, 0.0, 0.0); put(r, (box(o - vec3(0.030, -0.074, 0.0), vec3(0.172, 0.020, 0.080) - 0.012) - 0.012) * 0.6, GAUZE, 0.0, 0.0); put(r, (length(o - vec3(0.030, 0.052, 0.062)) - 0.028) * 0.6, BONE, 0.0, 0.0);
    float r1 = max(bx - 0.018, abs(b.x + 0.220) - 0.030), r2 = max(bx - 0.018, abs(b.z + 0.010) - 0.030); put(r, max(min(r1, r2), -0.030 - bx) * 0.6, TEAL, 0.0, 0.0); vec3 kb = b - vec3(-0.220, 0.275, 0.0); kb.yz = rot(0.55) * kb.yz; put(r, bow(kb, 1.10, 0.028), TEAL, 0.0, 0.0);
    return r;
}

// ---- 56：黒染めの見習い服。染めむらで、もとの白が残る。えりの内側に、書いて消した跡（ネロ） ----
vec2 dyedTunic(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.30) * q.xz; q *= 0.96; q.y += 0.06; gLoc = q; vec2 r = vec2(9.0, 0.0), rr; vec3 s = vec3(abs(q.x), q.yz); float y = q.y, d = coatBody(q, 0.14, 0.026, rr), hem = -0.98;
    float dye = fbm(vec3(q.xy * 2.6, 3.0 + q.z)) + 0.10 * noise(vec3(q.xy * 14.0, 1.0)) - 0.30 * ss(-0.62, -0.98, y); float mt = dye < 0.335 ? GAUZE : dye < 0.425 ? ASH : BLACK;
    float vee = 0.015 + 0.30 * ss(0.16, 0.84, y), cut = coatCut(q, hem); put(r, max(max(abs(d) - 0.034, cut), q.z > 0.0 && y > 0.10 ? vee - s.x : -1.0) * 0.5, d < -0.012 ? GAUZE : mt, q.z > 0.0 && y < 0.12 ? (1.0 - ss(0.008, 0.018, s.x)) * step(-0.12, y) : 0.0, 0.0);
    // 外へ開いたえり。内側は、もとの白のまま。字を書いて、線で消してある（見て右）
    float fx = s.x - vee, wd = 0.270 * ss(0.10, 0.36, y), zf = rr.y * pow(max(1.0 - pow(s.x / rr.x, 2.4), 0.02), 1.0 / 2.4) + 0.055 + 0.045 * sin(clamp(fx / max(wd, 0.01), 0.0, 1.0) * PI);
    if (q.z > 0.0) { vec2 w0 = q.xy - vec2(0.300, 0.500), u = vec2(dot(w0, vec2(0.423, 0.906)), dot(w0, vec2(-0.906, 0.423))); float ri = u.y > 0.0 ? 1.0 : 0.0, ly = u.y - (ri > 0.5 ? 0.056 : -0.050), hl = ri > 0.5 ? 0.200 : 0.230, wr = q.x > 0.0 ? scrawl(u.x * 8.0 + 1.0, ly / 0.034, 0.2, 5.0 + ri * 4.0) * step(abs(u.x), hl - 0.03) : 0.0, x0 = q.x > 0.0 ? (1.0 - ss(0.007, 0.015, abs(ly - 0.10 * u.x * (ri - 0.5)))) * step(abs(u.x), hl) : 0.0; put(r, max(abs(q.z - zf) - 0.018, max(abs(fx - wd * 0.5) - wd * 0.5, max(cut + 0.015, 0.12 - y))) * 0.42, GAUZE, wr, -x0); }
    vec3 n = q - vec3(0.0, 0.84, -0.01); float nr = length(n.xz / vec2(1.12, 0.92)) - 0.265 - 0.10 * n.y; put(r, (max(max(abs(nr) - 0.026, abs(n.y - 0.02) - 0.100), n.z > 0.0 ? 0.170 - abs(n.x) : -1.0) - 0.010) * 0.65, nr < -0.010 ? GAUZE : BLACK, 0.0, 0.0);
    // 白いなわの帯と、そで。そで口は、染めが届いていない
    if (abs(y + 0.26) < 0.2) { float tw = atan(q.x, q.z) * 12.0; put(r, (length(vec2(d - 0.035, y + 0.26 + 0.03 * q.x)) - 0.050 + 0.012 * sin(tw + atan(y + 0.26, d - 0.035) * 2.0)) * 0.55, GAUZE, 0.0, 0.0); } vec3 k = q - vec3(-0.16, -0.27, rr.y + 0.085); put(r, ellipsoid(k, vec3(0.075, 0.070, 0.055)) * 0.7, GAUZE, 0.0, 0.0); put(r, cone(k, vec3(0.0), vec3(-0.09, -0.40, 0.06), 0.030, 0.030) * 0.7, GAUZE, 0.0, 0.0); put(r, cone(k, vec3(0.0), vec3(0.07, -0.32, 0.06), 0.030, 0.030) * 0.7, GAUZE, 0.0, 0.0);
    float t, sl = hangSleeve(s, vec3(0.490, 0.610, -0.02), vec3(0.860, 0.560, 0.0), vec3(0.930, -0.080, 0.10), 0.200, 0.215, t), dy2 = t + 0.22 * (noise(vec3(q.xy * 7.0, 2.0)) - 0.5); put(r, sl * 0.55, dy2 > 0.90 ? GAUZE : dy2 > 0.80 ? ASH : mt, 0.0, 0.0);
    return r;
}

// ---- 57：つぎはぎの上着。めくれたつぎの下から、借用書の写し。返した分だけ、線で消してある（ロッタ） ----
vec2 patchworkJacket(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.30) * q.xz; q *= 0.88; q.y += 0.14; gLoc = q; vec2 r = vec2(9.0, 0.0), rr; vec3 s = vec3(abs(q.x), q.yz); float y = q.y, d = coatBody(q, 0.08, 0.016, rr), hem = -0.72, cut = coatCut(q, hem), vee = 0.012 + 0.20 * ss(0.30, 0.86, y);
    put(r, max(max(abs(d) - 0.036, cut), q.z > 0.0 ? vee - s.x : -1.0) * 0.5, d < -0.012 ? INSIDE : y - hem < 0.090 ? RUSSET : FAWN, 0.0, 0.0);
    vec3 n = q - vec3(0.0, 0.84, -0.01); float nr = length(n.xz / vec2(1.12, 0.92)) - 0.275 - 0.55 * max(0.02 - n.y, 0.0); put(r, (max(max(abs(nr) - 0.030, abs(n.y - 0.00) - 0.110), n.z > 0.0 ? 0.090 - abs(n.x) : -1.0) - 0.010) * 0.6, RUSSET, 0.0, 0.0);
    // つぎ。色も大きさも、ばらばら
    if (q.z > 0.0) for (int i = 0; i < 5; i++)
    {
        vec2 c = i == 0 ? vec2(-0.340, 0.330) : i == 1 ? vec2(-0.215, -0.020) : i == 2 ? vec2(-0.390, -0.420) : i == 3 ? vec2(0.215, 0.250) : vec2(0.150, -0.530), b = i == 0 ? vec2(0.140, 0.130) : i == 1 ? vec2(0.160, 0.140) : i == 2 ? vec2(0.150, 0.170) : i == 3 ? vec2(0.120, 0.150) : vec2(0.110, 0.095); float an = 0.5 * (h1(float(i) + 3.0) - 0.5), up = 0.045 + 0.006 * float(i); vec2 v = rot(an) * (q.xy - c); float e = max(abs(v.x) - b.x, abs(v.y) - b.y);
        put(r, max(patchOn(q, d, c, b, up, 0.014, an), vee + 0.015 - s.x) * 0.5, i == 0 ? LEAF : i == 1 ? RED : i == 2 ? NAVY : i == 3 ? POWDER : VIOLET, 0.0, 0.0); if (r.y == (i == 0 ? LEAF : i == 1 ? RED : i == 2 ? NAVY : i == 3 ? POWDER : VIOLET)) { float ds = (1.0 - ss(0.010, 0.018, abs(e + 0.026))) * step(0.45, fract((abs(v.x) - b.x > abs(v.y) - b.y ? v.y : v.x) * 13.0)); if (i == 3) gGroove = max(gGroove, ds); else gMark = max(gMark, ds); }
    }
    // めくれた大きなつぎと、その下から出た借用書
    vec3 m = q - vec3(0.360, -0.250, 0.0); float zc = rr.y * pow(max(1.0 - pow(abs(q.x) / rr.x, 2.4), 0.02), 1.0 / 2.4); m.z -= zc; m.xy = rot(-0.10) * m.xy; float lift = 0.060 + 0.045 * max(-m.y, 0.0) * 4.0;
    vec3 l = m - vec3(0.0, -0.280, 0.085); l.z -= 0.040 * sin(l.y * 6.0 + 1.0); float ri = floor(l.y / 0.098 + 0.5), ly = l.y - ri * 0.098, ok = step(-3.5, ri) * step(ri, 2.5), nm = scrawl(l.x * 9.5 + 1.0, ly / 0.032, 0.1, 4.0 + ri * 3.0) * step(abs(l.x), 0.160) * ok, paid = ri > -0.5 ? (1.0 - ss(0.009, 0.018, abs(ly + 0.10 * l.x * (mod(ri, 2.0) - 0.5)))) * step(abs(l.x), 0.180) * ok : 0.0;
    if (q.z > 0.0) { put(r, (box(l, vec3(0.200, 0.370, 0.012)) - 0.005 - 0.006 * noise(vec3(l.y * 22.0, 1.0, 1.0))) * 0.5, PAPER, nm, -paid); vec3 f = m - vec3(0.0, 0.130, 0.110); f.yz = rot(-0.42 * ss(0.10, -0.20, f.y)) * f.yz; float pd = box(f, vec3(0.235, 0.175, 0.014) - 0.006) - 0.006, pe = max(abs(f.x) - 0.235, abs(f.y) - 0.175); put(r, pd * 0.45, TEAL, 0.0, f.y > -0.02 ? (1.0 - ss(0.010, 0.018, abs(pe + 0.028))) * step(0.45, fract((abs(f.x) - 0.235 > abs(f.y) - 0.175 ? f.y : f.x) * 13.0)) : 0.0); }
    // 金ボタン1つと、そで。ひじにも、つぎ
    if (q.z > 0.0) { vec3 b = vec3(q.x + 0.060, y - 0.02, d - 0.060); put(r, (length(b * vec3(1, 1, 1.4)) - 0.050) * 0.6, COIN, 0.0, 0.0); b.y += 0.42; put(r, (length(b * vec3(1, 1, 1.4)) - 0.044) * 0.6, WOOD, 0.0, 0.0); }
    float t, sl = hangSleeve(s, vec3(0.500, 0.610, -0.02), vec3(0.900, 0.560, 0.0), vec3(0.940, -0.340, 0.08), 0.205, 0.180, t); bool el = q.z > 0.0 && t > (q.x < 0.0 ? 0.40 : 0.30) && t < (q.x < 0.0 ? 0.68 : 0.52); put(r, (el ? sl - 0.014 : sl) * 0.55, t > 0.86 ? RUSSET : el ? (q.x < 0.0 ? PINK : NAVY) : FAWN, 0.0, el ? dashes(min(abs(t - (q.x < 0.0 ? 0.435 : 0.335)), abs(t - (q.x < 0.0 ? 0.645 : 0.485))) * 1.2, s.x + s.z, 13.0) : 0.0);
    return r;
}
