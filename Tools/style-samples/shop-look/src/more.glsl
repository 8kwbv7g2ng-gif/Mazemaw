// 商人の追加の候補5つ（6〜10）。shop.glsl の「全体」の手前に、render.mjs がはさみこむ。

/** 人の目：黒い楕円に、小さな光 */
vec2 eyes(vec2 r, vec3 u, float side, vec3 at, vec3 sz)
{
    r = U(r, ell3(u - at, sz), VOID);
    return U(r, length(vec3(u.x - at.x + side * sz.x * 0.35, u.y - at.y - sz.y * 0.40, u.z - at.z + sz.z * 0.95)) - sz.x * 0.36, TOOTH);
}
/** 5本の指の手。d＝指の向き、w＝指の開く向き */
float handAt(vec3 p, vec3 c, vec3 d, vec3 w, float s, float thin)
{
    float h = length((p - c)) - 0.050 * s * thin;
    for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; h = smin(h, capsule(p, c + w * f * 0.022 * s + d * 0.03 * s, c + w * f * 0.040 * s + d * (0.125 - 0.008 * abs(f)) * s, 0.017 * s * thin, 0.012 * s * thin), 0.012); }
    return smin(h, capsule(p, c - w * 0.03 * s, c - w * 0.085 * s + d * 0.055 * s, 0.018 * s * thin, 0.013 * s * thin), 0.014);
}

// ================= 6：鍛冶屋のホムラ =================
vec2 homura(vec3 w)
{
    vec3 p = w - vec3(-1.46, 0.0, 3.35);
    float bd = length((p - vec3(0.0, 1.0, 0.0)) * vec3(1.0, 0.75, 1.0)) - 0.92; if (bd > 0.3) return vec2(bd, LEATHER);
    p.xz = rot(0.26) * p.xz; vec3 s = vec3(abs(p.x), p.yz); float n = noise(p * 9.0), an = atan(p.x, -p.z);
    // 足：だぶっとしたズボンと、がんじょうな靴
    vec3 q = vec3(abs(p.x) - 0.17, p.y, p.z);
    vec2 r = vec2(smin(capsule(q, vec3(0.02, 0.07, -0.17), vec3(0.01, 0.10, 0.03), 0.075, 0.095), capsule(q, vec3(0.01, 0.12, 0.02), vec3(0, 0.36, 0.0), 0.095, 0.105), 0.05), LEATHER);
    r = U(r, torus(q - vec3(0.0, 0.33, 0.0), 0.100, 0.024), BRASS);
    r = U(r, smin(capsule(q, vec3(0.0, 0.42, 0.0), vec3(-0.05, 0.80, 0.0), 0.130, 0.135), ell3(p - vec3(0, 0.84, 0), vec3(0.24, 0.14, 0.18)), 0.06) - 0.012 * sin(p.y * 38.0 + n * 6.0), NAVY);
    // 胴。そでなしの服と、革の前かけ
    float body = smin(ell3(p - vec3(0, 1.00, 0), vec3(0.205, 0.20, 0.155)), ell3(p - vec3(0, 1.20, 0.0), vec3(0.275, 0.17, 0.175)), 0.10);
    r = U(r, body, STRAW);
    float ap = min(max(body - 0.022, max(abs(p.x) - 0.145 - 0.10 * smoothstep(1.15, 0.90, p.y), p.y - 1.25)), max(cone(p - vec3(0, 0.66, -0.01), 0.24, 0.300, 0.235) - 0.010 - 0.012 * sin(an * 9.0), abs(p.x) - 0.235));
    r = U(r, max(ap, p.z) * 0.85, LEATHER);
    r = U(r, box(p - vec3(0.02, 0.66, -0.292), vec3(0.085, 0.060, 0.010)) - 0.012, DARK);
    r = U(r, capsule(p, vec3(0.05, 0.66, -0.31), vec3(0.075, 0.84, -0.30), 0.013, 0.013), IRON);
    r = U(r, (length(vec2(length(p.xz * vec2(1.0, 1.28)) - 0.232, (p.y - 0.905) * 0.62)) - 0.030) * 0.8 + 0.004 * sin(an * 20.0), OCHRE);
    r = U(r, capsule(p, vec3(-0.20, 0.90, -0.13), vec3(-0.27, 0.56, -0.22), 0.045, 0.060) * 0.8, OCHRE);
    // 腕：むき出しの、たくましい腕。片手は大づち、片手は腰
    float arm = smin(ell3(p - vec3(-0.335, 1.245, 0.0), vec3(0.110, 0.105, 0.105)), capsule(p, vec3(-0.35, 1.22, 0.0), vec3(-0.475, 1.01, -0.10), 0.088, 0.070), 0.05);
    arm = smin(arm, capsule(p, vec3(-0.475, 1.01, -0.10), vec3(-0.375, 1.16, -0.29), 0.078, 0.058), 0.04);
    float ar2 = smin(ell3(p - vec3(0.335, 1.245, 0.0), vec3(0.110, 0.105, 0.105)), capsule(p, vec3(0.35, 1.22, 0.0), vec3(0.55, 1.03, -0.04), 0.088, 0.070), 0.05);
    ar2 = smin(ar2, capsule(p, vec3(0.55, 1.03, -0.04), vec3(0.32, 0.88, -0.17), 0.078, 0.056), 0.04);
    r = U(r, min(arm, ar2), SKINC);
    r = U(r, min(capsule(p, vec3(-0.415, 1.10, -0.215), vec3(-0.360, 1.195, -0.325), 0.073, 0.070), capsule(p, vec3(0.42, 0.945, -0.125), vec3(0.285, 0.865, -0.195), 0.071, 0.066)), LEATHER);
    r = U(r, capsule(p, vec3(-0.27, 0.93, -0.40), vec3(-0.50, 1.76, -0.06), 0.022, 0.024), WOOD);
    vec3 hm = p - vec3(-0.515, 1.80, -0.045); hm.xy = rot(0.26) * hm.xy; hm.yz = rot(-0.36) * hm.yz;
    r = U(r, box(hm, vec3(0.175, 0.095, 0.095)) - 0.018, IRON); r = U(r, box(vec3(abs(hm.x) - 0.150, hm.yz), vec3(0.014, 0.104, 0.104)) - 0.012, BRASS);
    // 顔と髪
    const vec3 HB = vec3(0.0, 1.36, 0.0); vec3 f = (p - HB) / 1.24; f.xy = rot(0.07) * f.xy; f += HB; vec3 u = vec3(abs(f.x), f.yz); vec2 k = vec2(1e5, SKINC);
    float head = smin(ell3(f - vec3(0, 1.545, -0.01), vec3(0.128, 0.142, 0.135)), ell3(f - vec3(0, 1.465, -0.045), vec3(0.090, 0.062, 0.085)), 0.05);
    head = smin(head, ell3(f - vec3(0, 1.505, -0.150), vec3(0.017, 0.018, 0.020)), 0.02); head = min(head, capsule(f, vec3(0, 1.32, 0.01), vec3(0, 1.45, 0.0), 0.062, 0.058));
    float mo = abs(f.y - 1.452 - 3.2 * f.x * f.x - 0.05 * f.x), soot = length((f.xy - vec2(0.080, 1.492)) * vec2(1.0, 1.7));
    k = U(k, head, f.z < -0.06 && mo < 0.0065 && u.x < 0.046 ? VOID : f.z < -0.06 && soot < 0.024 ? SOOT : SKINC);
    k = eyes(k, u, sign(f.x), vec3(0.052, 1.528, -0.134), vec3(0.0170, 0.0240, 0.012));
    k = U(k, capsule(u, vec3(0.026, 1.566, -0.139), vec3(0.082, 1.580, -0.116), 0.0085, 0.006), BEARD);
    float st = 0.006 * sin(f.x * 80.0 + f.y * 50.0 + f.z * 60.0);
    float hr = max(ell3(f - vec3(0, 1.560, 0.020), vec3(0.152, 0.162, 0.155)), min(-(f.z + 0.045), 1.0) * -1.0 - 0.0);
    hr = max(ell3(f - vec3(0, 1.560, 0.020), vec3(0.152, 0.165, 0.158)), -(f.z + 0.060) - max(0.0, f.y - 1.62) * 3.0);
    hr = smin(hr, capsule(u, vec3(0.128, 1.60, -0.070), vec3(0.142, 1.43, -0.055), 0.024, 0.008), 0.02);
    hr = min(hr, capsule(f, vec3(0.085, 1.665, -0.110), vec3(-0.085, 1.625, -0.140), 0.034, 0.016));
    // 太い三つ編みを、肩から前へたらす
    for (int i = 0; i < 6; i++) { float j = float(i); vec3 c = vec3(0.150 + 0.050 * sin(j * 0.6), 1.46 - j * 0.082, 0.060 - 0.045 * j + 0.004 * j * j); hr = smin(hr, ell3(f - c, vec3(0.052 - 0.003 * j, 0.052, 0.050 - 0.003 * j)), 0.012); }
    k = U(k, (hr + st) * 0.8, REDHAIR);
    k = U(k, ell3(f - vec3(0.19, 0.985, -0.10), vec3(0.026, 0.055, 0.026)) + st, REDHAIR); k = U(k, torus(f - vec3(0.187, 1.030, -0.090), 0.028, 0.012), OCHRE);
    k = U(k, (length(vec2(length((f.xz - vec2(0, 0.012)) * vec2(1.0, 0.98)) - 0.150, (f.y - 1.635 - 0.25 * (f.z + 0.1) * 0.6) * 0.60)) - 0.017) * 0.9, OCHRE);
    k = U(k, capsule(f, vec3(-0.150, 1.635, 0.03), vec3(-0.250, 1.700, 0.03), 0.018, 0.030) * 0.9, OCHRE); k = U(k, capsule(f, vec3(-0.150, 1.635, 0.03), vec3(-0.250, 1.590, 0.03), 0.018, 0.028) * 0.9, OCHRE);
    k = U(k, torus((u - vec3(0.142, 1.468, -0.030)).xzy, 0.018, 0.005), BRASS);
    return U(r, k.x * 1.24, k.y) * vec2(0.9, 1.0);
}

vec2 stall6(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.1, 3.75), vec3(1.95, 1.3, 1.0)); if (bd > 0.3) return vec2(bd, STONE);
    float n = noise(p * 5.0), rough = (fbm(p * 4.0) - 0.5) * 0.05;
    // 台：石積みの上に、焼けた板
    float bl = blocks(p.xy, vec2(0.52, 0.26), 4.0) * 0.45; gGroove = 0.0;
    vec2 r = vec2(plank(p - vec3(0.95, 0.545, 3.22), vec3(1.64, 0.026, 0.31)), PLANK);
    r = U(r, (box(p - vec3(0.95, 0.25, 3.28), vec3(1.56, 0.26, 0.22)) - bl - rough) * 0.8, STONE);
    // 炉：口の中で、火が燃える
    vec3 f = p - vec3(1.00, 0.55, 4.10); float dome = smin(ell3(f, vec3(0.98, 1.02, 0.42)), cone(f - vec3(0, 1.25, 0.05), 0.55, 0.42, 0.27), 0.22) - blocks(vec2(atan(f.x, 1.3) * 1.5, p.y), vec2(0.34, 0.21), 8.0) * 0.55 - rough; gGroove = 0.0;
    float mouth = max(ellipse(vec2(f.x, max(f.y - 0.20, 0.0) + min(f.y + 0.1, 0.0)), vec2(0.52, 0.42)), -1.0);
    r = U(r, max(dome, -max(mouth, f.z + 0.02)) * 0.75, STONE);
    r = U(r, max(max(abs(mouth - 0.045) - 0.050, abs(f.z + 0.36) - 0.10) - 0.012 * sin(atan(f.x, f.y) * 16.0), -f.y) * 0.8, IRON);
    r = U(r, (ell3(f - vec3(0, 0.02, -0.06), vec3(0.50, 0.15, 0.16)) - 0.05 * noise(p * 15.0)) * 0.7, noise(p * 13.0) > 0.46 ? HOT : SOOT);
    float fo = 1e5, fi = 1e5;
    for (int i = 0; i < 7; i++) { float j = float(i) - 3.0, H = 0.40 - 0.075 * abs(j) + 0.09 * h1(j + 9.0); vec3 c = f - vec3(j * 0.125, 0.08, -0.05); c.x += 0.045 * sin(c.y * 11.0 + j * 2.1) * smoothstep(0.0, 0.3, c.y); fo = smin(fo, capsule(c, vec3(0), vec3(0, H, 0), 0.085, 0.004), 0.045); fi = smin(fi, capsule(c + vec3(0, 0, 0.055), vec3(0), vec3(0, H * 0.52, 0), 0.060, 0.004), 0.035); }
    r = U(r, fo * 0.75, HOT); r = U(r, fi * 0.75, FIRE);
    // はり：剣・おの・道具をつるす
    r = U(r, box(p - vec3(0.95, 1.90, 3.18), vec3(1.72, 0.045, 0.045)) - 0.008, WOOD);
    vec3 c = vec3(abs(p.x - 0.95) - 1.62, p.y, p.z); r = U(r, box(c - vec3(0, 0.95, 3.18), vec3(0.042, 0.95, 0.042)) - 0.006, WOOD);
    for (int i = 0; i < 3; i++)
    {
        vec2 z = sword((p - vec3(-0.22 + float(i) * 1.02, 1.08, 3.12)) / 0.82, vec3(0), vec3(0.05 * float(i - 1), 1.0, 0.0)); r = U(r, z.x * 0.82, z.y);
        vec3 a = p - vec3(0.28 + float(i) * 1.02, 1.50, 3.12); if (i == 2) break;
        r = U(r, capsule(a, vec3(0, -0.22, 0), vec3(0, 0.34, 0), 0.016, 0.014), WOOD);
        r = U(r, max(max(length(a.xy - vec2(-0.02, 0.16)) - 0.145, abs(a.z) - 0.012), -(length(a.xy - vec2(-0.02, 0.36)) - 0.13)) - 0.004, IRON);
    }
    // からし色の、すすけた布
    float y = 1.955 + 0.010 * sin(p.x * 15.0), lap = 0.12 + 0.05 * abs(sin(p.x * 4.4 + 0.6));
    r = U(r, max(max(abs(p.z - 3.09 - 0.012 * sin(p.x * 21.0)) - 0.009, abs(p.x - 0.95) - 1.74), abs(p.y - y + lap * 0.5) - lap * 0.5) * 0.6, OCHRE);
    // 金床と、赤く焼けた剣
    vec3 a = p - vec3(-0.30, 0.60, 3.12); float av = min(box(a - vec3(0, 0.155, 0), vec3(0.17, 0.040, 0.075)), capsule(a, vec3(0.15, 0.165, 0), vec3(0.34, 0.180, 0), 0.052, 0.012));
    av = smin(av, box(a - vec3(0, 0.07, 0), vec3(0.075, 0.06, 0.055)), 0.05); av = smin(av, box(a - vec3(0, -0.005, 0), vec3(0.14, 0.018, 0.085)), 0.04); r = U(r, av - 0.008, IRON);
    r = U(r, box(a - vec3(0.03, 0.212, -0.01), vec3(0.23, 0.008, 0.026)) - 0.004, HOT);
    // 桶の水
    vec3 b = p - vec3(2.28, 0.0, 2.78); r = U(r, max(abs(cyl(b - vec3(0, 0.17, 0), 0.17, 0.16)) - 0.012, b.y - 0.33), WOOD); r = U(r, max(length(b.xz) - 0.178, abs(abs(b.y - 0.17) - 0.10) - 0.014), IRON);
    return r;
}

// ================= 7：糸つりのイト =================
vec2 ito(vec3 w)
{
    vec3 p = w - vec3(-1.42, 0.10, 3.25);
    float bd = length((p - vec3(0.0, 1.05, 0.0)) * vec3(1.0, 0.72, 1.0)) - 0.95; if (bd > 0.3) return vec2(bd, PLANK);
    // 天井の暗がりから下がる、大きな指。糸の先
    vec2 r = vec2(1e5, GUM);
    for (int i = 0; i < 4; i++)
    {
        float j = float(i); vec3 a = vec3(-0.44 + j * 0.27, 2.42, -0.02 + 0.05 * sin(j * 2.0)), b = a + vec3(0.02, -0.30 - 0.05 * sin(j * 1.7 + 0.6), -0.02), c = b + vec3(0.03 * (j - 1.5), -0.20, -0.07);
        float g = smin(capsule(p, a, b, 0.082, 0.070), capsule(p, b, c, 0.068, 0.046), 0.03) - 0.010 * sin(p.y * 52.0) * smoothstep(0.06, 0.0, abs(p.y - b.y));
        r = U(r, g * 0.9, GUM); r = U(r, ell3(p - c - vec3(0, 0.005, -0.040), vec3(0.028, 0.045, 0.016)), TOOTH);
    }
    vec3 L = p; p.xz = rot(0.24) * p.xz; vec3 s = vec3(abs(p.x), p.yz); float n = noise(p * 9.0), an = atan(p.x, -p.z);
    // 木の手足。関節は玉
    float leg = 1e5, jt = 1e5, shoe = 1e5;
    for (int i = 0; i < 2; i++)
    {
        float d = i == 0 ? -1.0 : 1.0; vec3 hip = vec3(d * 0.10, 0.66, 0.0), kn = vec3(d * 0.15 + 0.02, 0.38, i == 0 ? -0.10 : -0.02), ft = vec3(d * 0.13 + (i == 0 ? -0.04 : 0.06), 0.09, i == 0 ? -0.02 : 0.02);
        leg = min(leg, min(capsule(p, hip, kn + vec3(0, 0.04, 0), 0.050, 0.042), capsule(p, kn - vec3(0, 0.04, 0), ft, 0.044, 0.032)));
        jt = min(jt, length(p - kn) - 0.044); shoe = min(shoe, smin(ell3(p - ft - vec3(0.01 * d, -0.060, -0.060), vec3(0.056, 0.038, 0.105)), length(p - ft - vec3(0.012 * d, -0.030, -0.170)) - 0.028, 0.03));
    }
    r = U(r, leg, PLANK); r = U(r, jt, BRASS); r = U(r, shoe, NAVY);
    // 上着：からし色と紺の、ひし形もよう
    float pf = cone(p - vec3(0, 0.655, 0), 0.075, 0.215, 0.165) - 0.026 * abs(sin(an * 7.0)); r = U(r, pf * 0.75, NAVY);
    vec2 dm = vec2(an * 2.4, p.y * 7.5); float chk = abs(fract(dm.x + 0.5) - 0.5) + abs(fract(dm.y * 0.62 + 0.1) - 0.5);
    r = U(r, smin(cone(p - vec3(0, 0.87, 0), 0.16, 0.150, 0.185), ell3(p - vec3(0, 1.06, 0), vec3(0.205, 0.085, 0.140)), 0.05), chk < 0.47 ? OCHRE : NAVY);
    for (int i = 0; i < 3; i++) r = U(r, length(p - vec3(0, 0.80 + 0.095 * float(i), -0.166 - 0.012 * float(i))) - 0.021, BRASS);
    vec3 ru = p - vec3(0, 1.150, 0.0); r = U(r, (ell3(ru - vec3(0, 0.018 * sin(an * 11.0), 0), vec3(0.225, 0.034, 0.200))) * 0.65, HAIR);
    // 腕：片方は糸で高く上がり、片方は品物をさす
    vec3 e1 = vec3(-0.42, 1.10, -0.06), h1a = vec3(-0.47, 1.42, -0.16), e2 = vec3(0.44, 0.90, -0.10), h2a = vec3(0.70, 1.04, -0.26);
    r = U(r, min(capsule(p, vec3(-0.21, 1.06, 0), e1, 0.066, 0.058), capsule(p, vec3(0.21, 1.06, 0), e2, 0.066, 0.058)) - 0.006 * sin(p.x * 70.0), chk < 0.47 ? OCHRE : NAVY);
    r = U(r, min(capsule(p, e1 + vec3(-0.005, 0.055, -0.015), h1a, 0.040, 0.030), capsule(p, e2 + vec3(0.05, 0.028, -0.03), h2a, 0.040, 0.030)), PLANK);
    r = U(r, min(length(p - e1), length(p - e2)) - 0.050, BRASS);
    r = U(r, min(handAt(p, h1a + vec3(-0.005, 0.045, -0.015), normalize(vec3(-0.1, 1.0, -0.25)), vec3(1, 0, 0), 1.0, 0.95), handAt(p, h2a + vec3(0.045, 0.012, -0.02), normalize(vec3(1.0, 0.12, -0.25)), vec3(0, 0.25, -0.97), 1.0, 0.95)) * 0.9, PLANK);
    // 頭：木の玉。赤いほお、ボタンの目、口は上下に動く
    vec3 h = p - vec3(0.02, 1.385, -0.02); h.xy = rot(-0.20) * h.xy; vec3 t = vec3(abs(h.x), h.yz);
    float head = smin(ell3(h, vec3(0.205, 0.205, 0.195)), ell3(h - vec3(0, -0.10, -0.03), vec3(0.150, 0.095, 0.145)), 0.06);
    float slot = min(max(abs(t.x - 0.062) - 0.0045, abs(h.y + 0.155) - 0.050), max(abs(h.y + 0.105 - 0.9 * h.x * h.x) - 0.0065, t.x - 0.066));
    float cheek = length((t.xy - vec2(0.118, -0.062))) - 0.034, lash = min(abs(t.x - 0.080) - 0.004, 1.0);
    r = U(r, head, h.z < -0.05 && slot < 0.0 ? VOID : h.z < -0.05 && cheek < 0.0 ? RED : FACEW);
    r = U(r, length(h - vec3(0, -0.030, -0.205)) - 0.024, RED);
    r = U(r, ell3(h - vec3(-0.080, 0.030, -0.178), vec3(0.032, 0.042, 0.014)), VOID); r = U(r, length(h - vec3(-0.090, 0.046, -0.192)) - 0.009, TOOTH);
    vec3 bt = h - vec3(0.080, 0.030, -0.182); r = U(r, ell3(bt, vec3(0.040, 0.040, 0.013)), min(abs(abs(bt.x) - 0.012), 1.0) + abs(abs(bt.y) - 0.012) < 0.010 || abs(length(bt.xy) - 0.030) < 0.003 ? VOID : NAVY);
    r = U(r, capsule(t, vec3(0.045, 0.098, -0.175), vec3(0.112, 0.090, -0.150), 0.007, 0.005), VOID);
    // 毛糸の髪
    float yarn = 0.012 * sin(atan(h.x, h.z) * 26.0 + h.y * 10.0);
    float hr = max(ell3(h - vec3(0, 0.030, 0.020), vec3(0.232, 0.225, 0.222)) + yarn, -(h.z + 0.075) - max(h.y - 0.10, 0.0) * 1.7);
    hr = smin(hr, capsule(t, vec3(0.205, 0.05, 0.0), vec3(0.235, -0.190, -0.02), 0.050, 0.040) + 0.010 * sin(h.y * 70.0), 0.02);
    r = U(r, hr * 0.75, REDHAIR);
    // 頭にささった、大きな針
    r = U(r, capsule(h, vec3(-0.27, 0.05, 0.02), vec3(0.25, 0.270, 0.02), 0.007, 0.011), STEELM); r = U(r, length(vec2(length((h - vec3(0.278, 0.283, 0.02)).xy) - 0.022, h.z - 0.02)) - 0.007, STEELM);
    // 糸
    vec3 hw = p; float sg = 1e5;
    sg = min(sg, capsule(hw, h1a + vec3(0, 0.08, 0), vec3(-0.42, 2.03, -0.10), 0.0042, 0.0042)); sg = min(sg, capsule(hw, vec3(-0.02, 1.57, 0), vec3(-0.15, 2.05, -0.10), 0.0042, 0.0042));
    sg = min(sg, capsule(hw, vec3(0.10, 1.55, 0), vec3(0.10, 2.05, -0.10), 0.0042, 0.0042)); sg = min(sg, capsule(hw, h2a + vec3(0, 0.03, 0), vec3(0.36, 2.02, -0.10), 0.0042, 0.0042));
    r = U(r, sg, HAIR);
    return r * vec2(0.88, 1.0);
}

vec2 stall7(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.1, 3.6), vec3(1.95, 1.25, 0.9)); if (bd > 0.3) return vec2(bd, RED);
    float n = noise(p * 5.0), x = p.x - 0.95, ax = abs(x);
    // 舞台の床と、前板
    vec2 r = vec2(plank(p - vec3(0.95, 0.545, 3.35), vec3(1.62, 0.024, 0.44)), PLANK);
    vec3 c = p - vec3(0.95, 0.27, 3.00); float cx = (fract(c.x / 0.54) - 0.5) * 0.54;
    r = U(r, box(c, vec3(1.62, 0.26, 0.05)) - 0.006, NAVY);
    r = U(r, max(box(vec3(abs(cx) - 0.225, abs(c.y) - 0.185, c.z + 0.055), vec3(0.018, 0.2, 0.012)), abs(c.x) - 1.62), BRASS);
    float dia = abs(cx) * 1.0 + abs(c.y) * 0.95; r = U(r, max(max(abs(dia - 0.105) - 0.014, abs(c.z + 0.052) - 0.014), abs(c.x) - 1.60) * 0.8, OCHRE);
    r = U(r, box(c - vec3(0, 0.275, -0.03), vec3(1.66, 0.026, 0.06)) - 0.006, BRASS);
    // 貝の形の、足もとの灯り
    float i = clamp(round((x) / 0.54), -2.0, 2.0); vec3 g = p - vec3(0.95 + i * 0.54 + 0.27 * (i < 0.0 ? 1.0 : i > 0.0 ? -1.0 : 0.0) * 0.0, 0.585, 2.95);
    r = U(r, max(abs(ell3(g, vec3(0.080, 0.075, 0.050))) - 0.006, -(-g.z + 0.004)) , BRASS); r = U(r, length(g - vec3(0, 0.020, 0.030)) - 0.026, FIRE);
    // 額ぶち
    float fr = max(box(vec3(x, p.y - 1.28, p.z - 3.20), vec3(1.72, 0.80, 0.045)), -box(vec3(x, p.y - 1.18, p.z - 3.20), vec3(1.52, 0.66, 0.2)));
    r = U(r, fr - 0.010, WOOD); r = U(r, length(vec2(max(abs(max(ax - 1.52, abs(p.y - 1.18) - 0.66)) , 0.0), p.z - 3.145)) - 0.020, BRASS);
    vec3 em = p - vec3(0.95, 1.99, 3.14); r = U(r, cylz(em, 0.020, 0.115), length(em.xy) < 0.085 ? (length(vec2(em.x * (1.0 + 7.0 * max(em.y, 0.0)), em.y * 0.75 + 0.012)) < 0.042 ? RED : OCHRE) : BRASS);
    // 赤い幕。左右に寄せ、上は波の形
    float fold = 0.030 * sin(p.x * 46.0 + p.y * 2.0), edge = mix(0.78, 1.18, smoothstep(1.70, 1.05, p.y)) + 0.20 * smoothstep(1.0, 0.60, p.y) * -1.0;
    float cur = max(max(abs(p.z - 3.34 - fold) - 0.016, edge - ax), max(ax - 1.56, abs(p.y - 1.20) - 0.64)); r = U(r, cur * 0.45, RED);
    r = U(r, length(vec2(max(abs(ax - 1.36) - 0.18, 0.0), p.y - 1.03 - 0.10 * (ax - 1.36))) * 0.0 + max(length(vec2(p.y - 1.03 - 0.25 * (ax - 1.36), (p.z - 3.32) * 0.55)) - 0.026, abs(ax - 1.35) - 0.21), BRASS);
    float sw = 0.16 + 0.11 * abs(sin(p.x * 2.91 + 0.37)), val = max(max(abs(p.z - 3.25 - 0.020 * sin(p.x * 40.0)) - 0.012, ax - 1.54), abs(p.y - 1.86 + sw * 0.5) - sw * 0.5); r = U(r, val * 0.5, p.y < 1.86 - sw + 0.030 ? OCHRE : RED);
    // 奥のかきわり：月と、口の形の門
    float bg = box(p - vec3(0.95, 1.20, 4.02), vec3(1.60, 0.72, 0.012)); vec2 q = vec2(x, p.y - 0.62); float gate = ellipse(q, vec2(0.62, 0.66)), teeth = abs(fract(q.x * 5.5) - 0.5) * 0.36;
    float m = length(vec2(x - 0.95, p.y - 1.58)) < 0.13 ? OCHRE : gate < 0.0 ? (q.y > 0.62 * sqrt(max(0.0, 1.0 - q.x * q.x / 0.3844)) - teeth ? PAPER : VOID) : gate < 0.10 ? STONE : p.y < 0.72 + 0.05 * sin(x * 5.0) ? GREENGL : NAVY;
    r = U(r, bg, m);
    // 舞台につるした、小さな人形たち
    float j = clamp(round((x) / 0.44), -2.0, 2.0); vec3 o = p - vec3(0.95 + j * 0.44, 1.18 + 0.07 * sin(j * 2.2), 3.62); float sd = min(min(length(o - vec3(0, 0.115, 0)) - 0.058, cone(o, 0.065, 0.062, 0.030)), min(capsule(vec3(abs(o.x), o.yz), vec3(0.03, 0.04, 0), vec3(0.10, 0.075 + 0.03 * j, 0), 0.014, 0.012), capsule(vec3(abs(o.x), o.yz), vec3(0.025, -0.05, 0), vec3(0.035, -0.155, 0), 0.016, 0.014)));
    r = U(r, sd, o.y > 0.06 ? FACEW : j < -0.5 ? GREENGL : j > 0.5 ? NAVY : OCHRE); r = U(r, capsule(vec3(abs(o.x) - 0.02, o.yz), vec3(0, 0.16, 0), vec3(0.03, 0.8, 0), 0.0035, 0.0035), HAIR);
    return r;
}

// ================= 8：骨董屋のカラン =================
vec2 karan(vec3 w)
{
    vec3 p = w - vec3(-1.45, 0.0, 3.30);
    float bd = length((p - vec3(0.05, 1.05, 0.0)) * vec3(1.0, 0.72, 1.0)) - 0.95; if (bd > 0.3) return vec2(bd, OCHRE);
    p.xz = rot(0.26) * p.xz; vec3 s = vec3(abs(p.x), p.yz); float n = noise(p * 9.0), an = atan(p.x, -p.z);
    // 足の骨と、くたびれた靴
    vec3 q = vec3(abs(p.x) - 0.105, p.yz);
    vec2 r = vec2(smin(capsule(q, vec3(0.02, 0.05, -0.17), vec3(0.01, 0.075, 0.03), 0.055, 0.072), capsule(q, vec3(0.01, 0.09, 0.02), vec3(0.005, 0.20, 0.01), 0.070, 0.075), 0.04), LEATHER);
    float bone = min(capsule(q, vec3(0.0, 0.16, 0.01), vec3(0.0, 0.40, 0.0), 0.026, 0.026), capsule(q, vec3(0.0, 0.46, 0.0), vec3(-0.02, 0.78, 0.0), 0.028, 0.032));
    bone = smin(bone, length(q - vec3(0, 0.43, -0.005)) - 0.046, 0.03);
    bone = min(bone, smax(ell3(p - vec3(0, 0.83, 0), vec3(0.165, 0.085, 0.110)), -(ell3(s - vec3(0.07, 0.835, -0.09), vec3(0.048, 0.042, 0.06))), 0.02));
    bone = min(bone, capsule(p, vec3(0, 0.85, 0.04), vec3(0, 1.40, 0.04), 0.030, 0.030) - 0.012 * sin(p.y * 95.0));
    // あばら。中に、ろうそくを灯している
    for (int i = 0; i < 5; i++) { float j = float(i), y = 1.02 + j * 0.066; vec3 c = p - vec3(0, y + 0.10 * (p.z) - 0.02, 0.0); float R = 0.165 + 0.020 * sin(j * 0.9 + 0.3); float d = length(vec2(length(c.xz * vec2(1.0, 1.35)) - R, c.y)) - 0.0145; bone = min(bone, max(d, -(length(vec2(p.x, p.z + 0.13)) - 0.056 - 0.013 * (4.0 - j))) * 0.85); }
    r = U(r, bone * 0.9, TOOTH);
    r = U(r, cyl(p - vec3(0.0, 1.035, -0.035), 0.060, 0.036) - 0.004, HAIR);
    vec3 fl = p - vec3(0, 1.135, -0.035); r = U(r, length(vec3(fl.x, max(fl.y, 0.0) * 0.45 + min(fl.y, 0.0), fl.z)) - 0.030, FIRE);
    // からし色の長い上着。前は開いている
    float tail = 0.24 + 0.09 * noise(vec3(an * 6.0, 2.0, 0.0)), fold = 0.018 * sin(an * 9.0 + n * 3.0) * smoothstep(1.2, 0.4, p.y);
    float coat = abs(smin(cone(p - vec3(0, 0.74, 0.03), 0.48, 0.345, 0.225), ell3(p - vec3(0, 1.30, 0.02), vec3(0.290, 0.090, 0.165)), 0.08) - fold) - 0.012;
    float open = 0.085 + 0.13 * smoothstep(1.32, 1.05, p.y) + 0.05 * smoothstep(0.9, 0.3, p.y);
    coat = max(max(coat, tail - p.y), -max(abs(p.x) - open, p.z + 0.02));
    r = U(r, coat * 0.7, OCHRE);
    r = U(r, max(abs(s.x - open - 0.018) - 0.026, max(abs(smin(cone(p - vec3(0, 0.74, 0.03), 0.48, 0.345, 0.225), ell3(p - vec3(0, 1.30, 0.02), vec3(0.290, 0.090, 0.165)), 0.08) - fold - 0.014) - 0.010, max(0.70 - p.y, p.z))) * 0.7, NAVY);
    r = U(r, torus((p - vec3(0, 1.385, -0.005)) * vec3(1.0, 0.8, 1.0), 0.075, 0.034) * 0.9, RED); r = U(r, ell3(s - vec3(0.052, 1.352, -0.105), vec3(0.050, 0.030, 0.020)), RED);
    // 腕：片手で帽子を持ち上げて、あいさつ。片手は品物へ
    float a = smin(capsule(p, vec3(-0.27, 1.29, 0.0), vec3(-0.47, 1.18, -0.06), 0.082, 0.072), capsule(p, vec3(-0.47, 1.18, -0.06), vec3(-0.44, 1.44, -0.13), 0.072, 0.070), 0.04);
    a = min(a, smin(capsule(p, vec3(0.27, 1.29, 0.0), vec3(0.44, 1.02, -0.08), 0.082, 0.072), capsule(p, vec3(0.44, 1.02, -0.08), vec3(0.68, 1.10, -0.26), 0.070, 0.074), 0.04));
    r = U(r, a - 0.008 * sin(p.y * 50.0 + n * 5.0), OCHRE);
    r = U(r, min(length(vec2(length((p - vec3(-0.440, 1.450, -0.132)).xz) - 0.062, p.y - 1.450)) - 0.020, length(p - vec3(0.69, 1.105, -0.268)) - 0.078), HAIR);
    r = U(r, min(handAt(p, vec3(-0.440, 1.555, -0.165), normalize(vec3(0.16, 1.0, -0.05)), normalize(vec3(-1.0, 0.16, 0.0)), 1.35, 0.66), handAt(p, vec3(0.785, 1.140, -0.315), normalize(vec3(1.0, 0.20, -0.25)), normalize(vec3(0.15, -1.0, -0.2)), 1.20, 0.66)) * 0.9, TOOTH);
    // 頭の骨
    vec3 h = (p - vec3(0.015, 1.565, -0.03)) / 1.18; h.xy = rot(-0.12) * h.xy; vec3 t = vec3(abs(h.x), h.yz); vec2 k = vec2(1e5, TOOTH);
    float sk = smin(ell3(h - vec3(0, 0.020, 0.010), vec3(0.142, 0.138, 0.150)), box(h - vec3(0, -0.095, -0.055), vec3(0.058, 0.040, 0.055)) - 0.022, 0.05);
    sk = smin(sk, ell3(t - vec3(0.085, -0.045, -0.088), vec3(0.042, 0.022, 0.034)), 0.02);
    sk = smax(sk, -ell3(t - vec3(0.056, -0.002, -0.135), vec3(0.040, 0.044, 0.050)), 0.012); sk = smax(sk, -(length((h - vec3(0, -0.058, -0.150)) * vec3(1.5, 1.0, 1.0)) - 0.022), 0.008);
    float teeth = max(abs(h.y + 0.105) - 0.022, t.x - 0.062); float gr = min(abs(fract(h.x * 46.0) - 0.5) / 46.0, abs(h.y + 0.105));
    k = U(k, sk, h.z < -0.05 && teeth < 0.0 && gr < 0.0028 ? VOID : TOOTH);
    k = U(k, ell3(t - vec3(0.056, -0.002, -0.095), vec3(0.036, 0.040, 0.020)), VOID); k = U(k, length(t - vec3(0.052, -0.004, -0.122)) - 0.0115, FIRE);
    k = U(k, smax(box(h - vec3(0, -0.150, -0.045), vec3(0.048, 0.010, 0.050)) - 0.016, -1.0, 0.01), TOOTH);
    r = U(r, k.x * 1.18, k.y);
    // 丸い帽子（持ち上げている）
    vec3 m = (p - vec3(-0.215, 1.800, -0.10)) / 1.08; m.xy = rot(-0.42) * m.xy; m.yz = rot(-0.22) * m.yz;
    r = U(r, max(ell3(m, vec3(0.155, 0.160, 0.155)), -m.y), NAVY); r = U(r, ell3(m - vec3(0, 0.22 * m.x * m.x * 4.0, 0), vec3(0.262, 0.020, 0.245)) * 0.8, NAVY); r = U(r, max(abs(length(m.xz) - 0.152) - 0.010, abs(m.y - 0.034) - 0.018), OCHRE);
    return r * vec2(0.88, 1.0);
}

/** 棺おけの形。上が広い六角形 */
float coffin2(vec2 q, float W, float H) { float w = q.y > H * 0.38 ? mix(W, W * 0.62, (q.y - H * 0.38) / (H * 0.62)) : mix(W * 0.58, W, (q.y + H) / (H * 1.38)); return max((abs(q.x) - w) * 0.93, abs(q.y) - H); }
vec2 stall8(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.05, 3.6), vec3(1.95, 1.25, 0.85)); if (bd > 0.3) return vec2(bd, WOOD);
    float n = noise(p * 5.0);
    // 奥に、棺おけの棚を3つ立てる
    float i = clamp(round((p.x - 0.95) / 1.06), -1.0, 1.0); vec3 c = p - vec3(0.95 + i * 1.06, 1.10 + (i == 0.0 ? 0.06 : 0.0), 3.88); c.xy = rot(0.045 * i) * c.xy;
    float o = coffin2(c.xy, 0.50, 1.02);
    vec2 r = vec2(max(max(o, abs(c.z) - 0.22), -max(o + 0.050, c.z - 0.17)) * 0.85, PLANK);
    r = U(r, max(o + 0.045, abs(c.z - 0.170) - 0.010), RED);
    r = U(r, length(vec2(o + 0.022, c.z + 0.222)) - 0.012, BRASS);
    for (int j = 0; j < 3; j++) { float y = -0.42 + float(j) * 0.42; r = U(r, max(box(c - vec3(0, y, 0.02), vec3(0.6, 0.012, 0.17)) - 0.004, o + 0.05), WOOD); vec3 q = c - vec3(0, y + 0.018, 0.0); vec2 z = wares(q, -0.375, 0.376, 3.0 + i * 5.0 + float(j) * 2.0); r = U(r, max(z.x, o + 0.03) * 0.9, z.y); }
    // 台：横にした棺おけ。ふたが、ずれている
    vec3 b = p - vec3(0.95, 0.27, 3.22); float ob = coffin2(vec2(b.z + 0.02, b.x * 1.0), 0.36, 1.58);
    r = U(r, max(ob, abs(b.y) - 0.21) * 0.85, WOOD); r = U(r, length(vec2(max(ob, -0.02), abs(b.y) - 0.18)) * 0.9 - 0.016, BRASS);
    float ld = coffin2(vec2(b.z + 0.05, (b.x - 0.02)), 0.40, 1.63); r = U(r, max(ld, abs(b.y - 0.265) - 0.030) * 0.85 - 0.006, PLANK);
    vec3 g = vec3(b.x, b.y, b.z); float jx = clamp(round(g.x / 0.80), -1.0, 1.0); vec3 hd = g - vec3(jx * 0.80, 0.02, -0.375 + 0.02 * abs(jx));
    r = U(r, max(length(vec2(length(hd.xy * vec2(0.62, 1.0)) - 0.066, hd.z)) - 0.014, hd.y - 0.01) * 0.8, BRASS);
    // ろうそく
    for (int j = 0; j < 4; j++) { float f = float(j); vec3 q = p - vec3(-0.42 + f * 0.93, 0.56, 3.03 + 0.05 * sin(f * 3.0)); float H = 0.06 + 0.07 * h1(f + 2.0); r = U(r, cyl(q - vec3(0, H, 0), H, 0.034) - 0.006 - 0.008 * noise(q * vec3(50.0, 8.0, 50.0)), HAIR); r = U(r, cyl(q - vec3(0, 0.008, 0), 0.008, 0.066), BRASS); q.y -= 2.0 * H + 0.028; r = U(r, length(vec3(q.x, max(q.y, 0.0) * 0.42 + min(q.y, 0.0), q.z)) - 0.020, FIRE); }
    // くもの巣の代わりに、花輪：台の前にかざる
    vec3 fw = p - vec3(0.95, 0.20, 2.80); float ang = atan(fw.y, fw.x), wr = length(vec2(length(fw.xy) - 0.115, fw.z)) - 0.030 - 0.014 * sin(ang * 12.0) * sin(ang * 7.0 + 1.0); r = U(r, wr * 0.7, sin(ang * 9.0) > 0.35 ? OCHRE : GREENGL);
    return r;
}

// ================= 9：光り物好きのキラ =================
vec2 kira(vec3 w)
{
    vec3 p = w - vec3(-1.58, 0.0, 3.30);
    float bd = length((p - vec3(0.08, 0.98, 0.0)) * vec3(0.95, 0.75, 1.0)) - 0.95; if (bd > 0.3) return vec2(bd, CROW);
    p.xz = rot(0.30) * p.xz; vec3 s = vec3(abs(p.x), p.yz); float an = atan(p.x, -p.z), n = noise(p * 9.0);
    // 鳥の足
    vec3 q = vec3(abs(p.x) - 0.12, p.yz); float leg = capsule(q, vec3(0, 0.05, 0.0), vec3(-0.01, 0.42, 0.0), 0.024, 0.030) - 0.004 * sin(p.y * 90.0);
    for (int i = 0; i < 3; i++) { float j = float(i) - 1.0; leg = smin(leg, capsule(q, vec3(0, 0.040, 0), vec3(j * 0.085, 0.022, -0.165 + 0.03 * abs(j)), 0.024, 0.017), 0.02); }
    leg = min(smin(leg, capsule(q, vec3(0, 0.04, 0), vec3(0, 0.022, 0.11), 0.022, 0.015), 0.02), 1e5);
    vec2 r = vec2(leg, BRASS);
    // 羽の外套（たたんだ翼）。うろこのように羽を重ねる
    float row = p.y * 9.0, id = floor(row), off = mod(id, 2.0) * 0.5, sc = abs(fract(an * 3.2 + off) - 0.5), fea = 0.030 * (1.0 - fract(row)) * (1.0 - 1.3 * sc);
    float body = smin(ell3(p - vec3(0, 0.76, 0.03), vec3(0.335, 0.46, 0.285)), ell3(p - vec3(0, 1.10, 0.0), vec3(0.215, 0.24, 0.195)), 0.12);
    body = smin(body, capsule(p, vec3(0, 0.55, 0.22), vec3(0, 0.22, 0.52), 0.13, 0.05), 0.10);
    r = U(r, (body - fea) * 0.7, CROW);
    // からし色の肩かけと、首かざり（鍵・指輪・コイン）
    float sh = cone(p - vec3(0, 1.055, -0.005), 0.125, 0.315, 0.190) - 0.014 * sin(an * 10.0 + n * 3.0); sh = max(sh, 0.925 + 0.035 * noise(vec3(an * 9.0, 1.0, 1.0)) + 0.10 * abs(p.x) - p.y);
    r = U(r, sh * 0.7, OCHRE);
    for (int i = 0; i < 7; i++) { float j = float(i) - 3.0; vec3 c = p - vec3(j * 0.068, 0.925 + 0.0095 * j * j, -0.318 + 0.0085 * j * j); float K = h1(j + 5.0); if (K < 0.5) r = U(r, cylz(c, 0.007, 0.036) - 0.003, BRASS); else { r = U(r, length(vec2(length(c.xy - vec2(0, 0.018)) - 0.022, c.z)) - 0.008, STEELM); r = U(r, min(capsule(c, vec3(0, -0.005, 0), vec3(0, -0.085, 0), 0.007, 0.007), box(c - vec3(0.016, -0.072, 0), vec3(0.014, 0.010, 0.005))), STEELM); } }
    // 頭とくちばし
    vec3 h = (p - vec3(0.0, 1.455, -0.04)) / 1.12; h.xy = rot(-0.05) * h.xy; vec3 t = vec3(abs(h.x), h.yz); vec2 k = vec2(1e5, CROW);
    float hd = smin(ell3(h, vec3(0.168, 0.165, 0.175)), capsule(h, vec3(0, -0.08, 0.02), vec3(0, -0.24, 0.03), 0.125, 0.140), 0.08) - 0.010 * noise(h * vec3(30.0, 12.0, 30.0));
    for (int i = 0; i < 4; i++) { float j = float(i); hd = smin(hd, capsule(h, vec3(0.01 * j, 0.11, 0.03 + 0.03 * j), vec3(-0.05 + 0.055 * j, 0.300 - 0.022 * j, 0.13 + 0.045 * j), 0.042, 0.007), 0.03); }
    k = U(k, hd * 0.85, CROW);
    // くちばしは、少し右を向く。太く、先が下へ曲がる
    vec3 e = h - vec3(0, -0.030, -0.135); e.xz = rot(0.42) * e.xz; float y0 = e.y + 1.35 * e.z * e.z;
    float up = capsule(vec3(e.x, y0, e.z), vec3(0, 0.012, 0), vec3(0, 0.0, -0.300), 0.062, 0.010); float lo = capsule(vec3(e.x, y0, e.z), vec3(0, -0.040, 0), vec3(0, -0.028, -0.225), 0.040, 0.010);
    k = U(k, up * 0.85, STONE); k = U(k, lo * 0.85, DARK);
    k = U(k, length(t - vec3(0.092, 0.040, -0.120)) - 0.050, length(h.xy - vec2(sign(h.x) * 0.096 + 0.012, 0.042)) < 0.021 ? VOID : EYE_M);
    k = U(k, max(length(t - vec3(0.092, 0.040, -0.120)) - 0.057, 0.028 - (h.y - 0.040) + (t.x - 0.092) * 0.30), CROW);
    k = U(k, length(vec2(length((t - vec3(0.168, -0.095, -0.02)).zy) - 0.030, t.x - 0.168)) - 0.0075, BRASS);
    r = U(r, k.x * 1.12, k.y);
    // 翼の手：片方で宝石をかかげ、片方で手鏡
    float wg = smin(capsule(p, vec3(0.26, 1.04, 0.0), vec3(0.47, 0.90, -0.10), 0.095, 0.080), capsule(p, vec3(0.47, 0.90, -0.10), vec3(0.62, 1.15, -0.24), 0.078, 0.050), 0.05);
    for (int i = 0; i < 4; i++) { float j = float(i); wg = smin(wg, capsule(p, vec3(0.50 + 0.03 * j, 0.93 + 0.055 * j, -0.12 - 0.03 * j), vec3(0.62 + 0.055 * j, 0.70 + 0.085 * j, -0.06 - 0.03 * j), 0.040, 0.012), 0.02); }
    float w2 = smin(capsule(p, vec3(-0.26, 1.04, 0.0), vec3(-0.44, 0.80, -0.08), 0.095, 0.080), capsule(p, vec3(-0.44, 0.80, -0.08), vec3(-0.33, 0.78, -0.34), 0.076, 0.050), 0.05);
    for (int i = 0; i < 3; i++) { float j = float(i); w2 = smin(w2, capsule(p, vec3(-0.44, 0.82, -0.08 - 0.05 * j), vec3(-0.55 + 0.03 * j, 0.56 + 0.02 * j, -0.10 - 0.06 * j), 0.044, 0.012), 0.02); }
    r = U(r, (min(wg, w2) - 0.008 * sin(p.y * 70.0 + p.x * 40.0)) * 0.85, CROW);
    r = U(r, min(handAt(p, vec3(0.630, 1.195, -0.265), normalize(vec3(0.05, 1.0, -0.2)), vec3(0.95, 0, -0.2), 0.85, 0.7), handAt(p, vec3(-0.315, 0.785, -0.380), normalize(vec3(0.7, 0.35, -0.4)), vec3(0, 0.9, 0.2), 0.85, 0.7)) * 0.9, BRASS);
    vec3 gm = p - vec3(0.640, 1.360, -0.300); gm.xz = rot(0.4) * gm.xz; float oc = max((abs(gm.x) + abs(gm.y) * 0.85 + abs(gm.z) - 0.098) * 0.577, abs(gm.y) - 0.066); r = U(r, oc, REDGL);
    vec3 mi = p - vec3(-0.215, 0.835, -0.440); mi.xy = rot(-0.5) * mi.xy; r = U(r, capsule(mi, vec3(0, -0.16, 0), vec3(0, -0.04, 0), 0.014, 0.012), BRASS); r = U(r, ell3(mi - vec3(0, 0.065, 0), vec3(0.092, 0.115, 0.016)), length((mi.xy - vec2(0, 0.065)) / vec2(0.070, 0.093)) < 1.0 ? STEELM : BRASS);
    return r * vec2(0.88, 1.0);
}

vec2 stall9(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.05, 3.65), vec3(1.95, 1.25, 1.0)); if (bd > 0.3) return vec2(bd, WOOD);
    vec3 c = p - vec3(0.95, 0.30, 3.62); float an = atan(c.x / 1.6, c.z / 0.72), l = length(c.xz / vec2(1.62, 0.74));
    // 巣：枝を、ぐるりと編む
    float rg = length(vec2((l - 0.96) * 0.72, c.y * 0.92)) - 0.235; float wv = noise(vec3(an * 5.0, c.y * 5.0, 1.0)), tl = c.y * 58.0 + an * (wv > 0.5 ? 9.0 : -11.0) + 3.0 * noise(vec3(an * 7.0, c.y * 3.0, 5.0));
    vec2 r = vec2((rg - 0.030 * pow(abs(sin(tl)), 0.7)) * 0.42, h1(floor(tl / 3.1416) + (wv > 0.5 ? 0.0 : 40.0)) > 0.62 ? PLANK : h1(floor(tl / 3.1416) + 7.0) > 0.85 ? STRAW : WOOD);
    float st = 1e5;
    for (int i = 0; i < 18; i++) { float j = float(i), x = -0.60 + j * 0.18, a = (h1(j + 1.0) - 0.5) * 1.5, y = 0.12 + 0.42 * h1(j + 7.0), z = 2.72 - 0.05 * h1(j + 3.0) + 0.80 * (1.0 - sqrt(max(0.05, 1.0 - pow((x - 0.95) / 1.95, 2.0)))); vec3 d = vec3(cos(a), sin(a) * 0.55, 0.04) * (0.22 + 0.16 * h1(j + 12.0)); st = min(st, capsule(p, vec3(x, y, z - 0.09) - d, vec3(x, y, z - 0.09) + d, 0.026, 0.012)); }
    r = U(r, st * 0.9, WOOD);
    // 中は、集めた宝の山
    float hill = ell3(c - vec3(0, 0.02, 0.12), vec3(1.42, 0.62, 0.52)) - 0.07 * noise(p * 9.0) - 0.045 * noise(p * 26.0); r = U(r, hill * 0.6, BRASS);
    vec3 q = p - vec3(0.0, 0.0, 3.40); float gi = clamp(round(q.x / 0.17), -2.0, 14.0), K = h1(gi + 0.3); float gy = 0.30 + 0.56 * sqrt(max(0.0, 1.0 - pow((gi * 0.17 - 0.95) / 1.42, 2.0))) * 0.92; vec3 o = q - vec3(gi * 0.17, gy, 0.02 + 0.08 * K); o.yz = rot(0.8) * o.yz;
    r = U(r, K < 0.45 ? cyl(o, 0.010, 0.056) - 0.003 : max((abs(o.x) + abs(o.y) + abs(o.z) - 0.075) * 0.577, -1.0), K < 0.45 ? BRASS : K < 0.7 ? REDGL : GREENGL);
    for (int k = 0; k < 2; k++) { float gz = 3.13 - 0.0 + 0.13 * float(k), g2 = clamp(round(q.x / 0.13), -2.0, 17.0), K2 = h1(g2 + 20.0 + 9.0 * float(k)); vec3 u = vec3(q.x - g2 * 0.13, p.y - (0.54 + 0.12 * float(k)) + 0.20 * pow((g2 * 0.13 - 0.95) / 1.42, 2.0) - 0.03 * K2, p.z - gz); u.yz = rot(0.9 + K2) * u.yz; u.xy = rot(K2 * 2.0 - 1.0) * u.xy; r = U(r, cyl(u, 0.009, 0.052) - 0.003, K2 > 0.86 ? STEELM : BRASS); }
    // 王冠・剣
    vec3 cr = p - vec3(0.42, 0.90, 3.50); cr.xy = rot(-0.25) * cr.xy; float ca = atan(cr.x, cr.z); r = U(r, max(abs(length(cr.xz) - 0.120 - 0.10 * cr.y) - 0.010, max(-cr.y, cr.y - 0.075 - 0.075 * abs(fract(ca * 0.7958) - 0.5) * 2.0)) * 0.7, BRASS); r = U(r, torus(cr, 0.122, 0.016), BRASS);
    for (int i = 0; i < 3; i++) { float j = float(i); vec2 z = sword((p - vec3(-0.18 + j * 1.00, 0.72, 3.78)) / 1.2, vec3(0), vec3(0.5 * (j - 1.0) - 0.12, 1.0, 0.05)); r = U(r, z.x * 1.2, z.y); }
    // 上：骨の枝から、光り物をつるす
    float by = 1.93 + 0.05 * sin(p.x * 2.2); r = U(r, (length(vec2(p.y - by, p.z - 3.30)) - 0.040 - 0.012 * sin(p.x * 7.0)) * 0.85 + max(0.0, abs(p.x - 0.95) - 1.75), TOOTH);
    float hi = clamp(round((p.x + 0.40) / 0.36), 0.0, 8.0), H = h1(hi * 2.1 + 4.0), y = 1.62 - 0.16 * h1(hi + 2.0); vec3 g = p - vec3(-0.40 + hi * 0.36, y, 3.22);
    r = U(r, capsule(g, vec3(0, 0.05, 0), vec3(0, 1.95 - y, 0.06), 0.005, 0.005), STRAW);
    if (H < 0.25) { r = U(r, ell3(g - vec3(0, -0.05, 0), vec3(0.080, 0.100, 0.014)), length((g.xy + vec2(0, 0.05)) / vec2(0.062, 0.082)) < 1.0 ? STEELM : BRASS); }
    else if (H < 0.5) { r = U(r, length(vec2(length(g.xy) - 0.036, g.z)) - 0.010, BRASS); r = U(r, min(capsule(g, vec3(0, -0.04, 0), vec3(0, -0.20, 0), 0.011, 0.011), min(box(g - vec3(0.028, -0.185, 0), vec3(0.026, 0.012, 0.007)), box(g - vec3(0.024, -0.150, 0), vec3(0.020, 0.010, 0.007)))), BRASS); }
    else if (H < 0.75) { r = U(r, capsule(g, vec3(0, 0.02, 0), vec3(0, -0.13, 0), 0.010, 0.008), STEELM); r = U(r, ell3(g - vec3(0, -0.175, 0), vec3(0.036, 0.055, 0.014)), STEELM); }
    else { r = U(r, max((abs(g.x) + abs(g.y + 0.05) * 0.8 + abs(g.z) - 0.085) * 0.577, -1.0), GREENGL); }
    return r;
}

// ================= 10：双子の行商 リンとロン =================
/** 子ども1人。v=0 リン（紺のえり巻き・紙をふる） v=1 ロン（赤いえり巻き・そろばん） */
vec2 kid(vec3 p, int v)
{
    float bd = length((p - vec3(0.0, 0.62, 0.0)) * vec3(1.0, 0.72, 1.0)) - 0.60; if (bd > 0.25) return vec2(bd, OCHRE);
    vec3 s = vec3(abs(p.x), p.yz), q = vec3(abs(p.x) - 0.085, p.yz); float an = atan(p.x, -p.z), n = noise(p * 11.0);
    vec2 r = vec2(smin(capsule(q, vec3(0.01, 0.045, -0.095), vec3(0.0, 0.055, 0.02), 0.045, 0.055), capsule(q, vec3(0, 0.06, 0.01), vec3(0, 0.15, 0.0), 0.054, 0.056), 0.03), LEATHER);
    r = U(r, capsule(q, vec3(0, 0.14, 0), vec3(0, 0.30, 0), 0.040, 0.050), STRAW);
    r = U(r, smin(capsule(q, vec3(0, 0.27, 0), vec3(-0.01, 0.42, 0), 0.072, 0.075), ell3(p - vec3(0, 0.44, 0), vec3(0.15, 0.09, 0.12)), 0.04), v == 0 ? NAVY : DARK);
    r = U(r, smin(cone(p - vec3(0, 0.555, 0), 0.115, 0.175, 0.130), ell3(p - vec3(0, 0.67, 0), vec3(0.155, 0.055, 0.110)), 0.04) - 0.008 * sin(an * 8.0 + n * 3.0), v == 0 ? HAIR : GREENGL);
    r = U(r, max(cone(p - vec3(0, 0.555, 0), 0.115, 0.187, 0.142) - 0.004, max(0.055 - s.x, -1.0)), LEATHER);
    for (int i = 0; i < 2; i++) r = U(r, length(p - vec3(0, 0.51 + 0.075 * float(i), -0.166 + 0.018 * float(i))) - 0.014, BRASS);
    float m = v == 0 ? NAVY : RED;
    r = U(r, (torus((p - vec3(0, 0.735, -0.005)) * vec3(1, 0.85, 1), 0.098, 0.044) - 0.006 * sin(an * 9.0 + p.y * 40.0)) * 0.9, m);
    r = U(r, capsule(p, vec3(0.075 * (v == 0 ? 1.0 : -1.0), 0.71, 0.09), vec3(0.24 * (v == 0 ? 1.0 : -1.0), 0.50, 0.16), 0.036, 0.046) * 0.8, m);
    // 頭（大きめ）
    vec3 h = p - vec3(0, 0.930, -0.01); h.xy = rot(v == 0 ? -0.10 : 0.12) * h.xy; vec3 t = vec3(abs(h.x), h.yz);
    float hd = smin(ell3(h, vec3(0.172, 0.160, 0.165)), ell3(h - vec3(0, -0.075, -0.03), vec3(0.130, 0.075, 0.125)), 0.05);
    hd = smin(hd, ell3(h - vec3(0, -0.048, -0.178), vec3(0.017, 0.015, 0.016)), 0.015); hd = smin(hd, ell3(t - vec3(0.172, -0.030, 0.0), vec3(0.026, 0.038, 0.020)), 0.015);
    bool shout = v == 0 && length((h.xy - vec2(0.004, -0.098)) * vec2(1.0, 0.85)) < 0.036; bool sm = v == 1 && abs(h.y + 0.098 - 3.5 * h.x * h.x) < 0.0055 && t.x < 0.044; bool fr = length(vec2(abs(t.x - 0.095) - 0.016, h.y + 0.062)) < 0.0055 || length(vec2(t.x - 0.095, h.y + 0.050)) < 0.005;
    r = U(r, hd, h.z < -0.06 && (shout || sm) ? (shout && h.y < -0.108 ? RED : VOID) : h.z < -0.06 && fr ? LEATHER : SKINC);
    r = eyes(r, t, sign(h.x), vec3(0.066, -0.012, -0.153), vec3(0.0215, 0.0310, 0.013));
    r = U(r, capsule(t, vec3(0.040, 0.043, -0.158), vec3(0.092, v == 0 ? 0.056 : 0.042, -0.142), 0.0075, 0.005), BEARD);
    float st = 0.005 * sin(h.x * 90.0 + h.z * 60.0), hr = max(ell3(h - vec3(0, 0.020, 0.022), vec3(0.190, 0.176, 0.178)), -(h.z + 0.045) - max(0.0, h.y - 0.075) * 3.0);
    for (int i = 0; i < 4; i++) { float j = float(i) - 1.5; hr = smin(hr, capsule(h, vec3(j * 0.070, 0.125, -0.115), vec3(j * 0.078 + 0.015, 0.052 + 0.012 * abs(j), -0.162 + 0.012 * j * j), 0.030, 0.007), 0.015); }
    if (v == 0) for (int i = 0; i < 3; i++) { float j = float(i); hr = smin(hr, ell3(t - vec3(0.200 + 0.016 * j, -0.075 - 0.060 * j, 0.01), vec3(0.036 - 0.005 * j, 0.040, 0.034 - 0.004 * j)), 0.008); }
    r = U(r, (hr + st) * 0.8, REDHAIR);
    // おそろいの、からし色の帽子
    vec3 c = h - vec3(v == 0 ? 0.015 : -0.015, 0.128, 0.015); c.yz = rot(-0.14) * c.yz; r = U(r, max(ell3(c, vec3(0.218, 0.115, 0.205)), -c.y - 0.012) - 0.006 * sin(atan(c.x, c.z) * 8.0), OCHRE);
    r = U(r, max(ell3(c - vec3(0, 0.0, -0.130), vec3(0.145, 0.018, 0.120)), 1e-5 - 1.0), LEATHER); r = U(r, length(c - vec3(0, 0.114, 0)) - 0.020, BRASS);
    // 腕
    if (v == 0)
    {
        float a = smin(capsule(p, vec3(-0.140, 0.665, 0), vec3(-0.265, 0.76, -0.05), 0.052, 0.046), capsule(p, vec3(-0.265, 0.76, -0.05), vec3(-0.290, 1.01, -0.09), 0.046, 0.044), 0.03);
        a = min(a, smin(capsule(p, vec3(0.140, 0.665, 0), vec3(0.255, 0.55, -0.05), 0.052, 0.046), capsule(p, vec3(0.255, 0.55, -0.05), vec3(0.385, 0.66, -0.14), 0.046, 0.044), 0.03)); r = U(r, a, HAIR);
        r = U(r, min(handAt(p, vec3(-0.292, 1.060, -0.100), normalize(vec3(-0.1, 1, -0.2)), vec3(1, 0, 0), 0.78, 1.0), handAt(p, vec3(0.425, 0.690, -0.160), normalize(vec3(1, 0.25, -0.2)), vec3(0, 0.2, -0.97), 0.78, 1.0)) * 0.9, SKINC);
        vec3 k = p - vec3(-0.315, 1.200, -0.135); k.xy = rot(0.22) * k.xy; r = U(r, box(k, vec3(0.080, 0.108, 0.004)) - 0.004, max(abs(k.x) - 0.062, abs(k.y) - 0.090) > 0.0 ? PAPER : abs(k.x) + abs(k.y) * 0.8 < 0.045 ? RED : NAVY);
    }
    else
    {
        float a = smin(capsule(s, vec3(0.140, 0.665, 0), vec3(0.235, 0.53, -0.06), 0.052, 0.046), capsule(s, vec3(0.235, 0.53, -0.06), vec3(0.125, 0.555, -0.215), 0.046, 0.042), 0.03); r = U(r, a, GREENGL);
        r = U(r, length((s - vec3(0.118, 0.565, -0.250))) - 0.040, SKINC);
        vec3 k = p - vec3(0, 0.575, -0.285); k.yz = rot(-0.5) * k.yz; r = U(r, max(box(k, vec3(0.165, 0.070, 0.010)) - 0.005, -(box(k, vec3(0.148, 0.053, 0.05)))), WOOD); r = U(r, box(k - vec3(0, 0.020, 0), vec3(0.150, 0.004, 0.006)), WOOD);
        float bx = (fract(k.x / 0.034) - 0.5) * 0.034, bi = floor(k.x / 0.034), by = k.y - 0.034 + 0.026 * step(0.0, 0.016 - k.y) * 0.0; by = min(abs(k.y - 0.036), min(abs(k.y + 0.004 + 0.012 * h1(bi)), abs(k.y + 0.034))); r = U(r, max(length(vec3(bx, by, k.z)) - 0.0130, abs(k.x) - 0.146) * 0.9, OCHRE);
    }
    return r;
}
vec2 twins(vec3 w)
{
    vec3 a = w - vec3(-1.77, 0.0, 3.20), b = w - vec3(-1.03, 0.0, 3.00); a.xz = rot(0.34) * a.xz; b.xz = rot(0.10) * b.xz;
    // リンは、木箱の上に立つ
    vec3 c = w - vec3(-1.77, 0.155, 3.20); c.xz = rot(0.15) * c.xz; vec2 r = vec2(box(c, vec3(0.27, 0.145, 0.22)) - 0.010, PLANK); r = U(r, box(vec3(abs(c.x) - 0.235, c.y, c.z), vec3(0.022, 0.152, 0.232)) - 0.004, WOOD);
    vec2 k = kid((a - vec3(0, 0.30, 0)) / 1.13, 0); r = U(r, k.x * 1.13, k.y); k = kid(b / 1.13, 1); r = U(r, k.x * 1.13, k.y);
    return r * vec2(0.88, 1.0);
}

vec2 stall10(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.05, 3.55), vec3(1.95, 1.25, 0.9)); if (bd > 0.3) return vec2(bd, PLANK);
    float n = noise(p * 5.0), x = p.x - 0.95;
    // 荷車の箱と、台
    vec2 r = vec2(plank(p - vec3(0.95, 0.545, 3.24), vec3(1.62, 0.024, 0.32)), PLANK);
    vec3 b = p - vec3(0.95, 0.37, 3.40); r = U(r, box(b, vec3(1.48, 0.155, 0.38)) - 0.010, GREENGL);
    float cx = (fract(b.x / 0.49 + 0.5) - 0.5) * 0.49; r = U(r, max(max(abs(box(vec3(cx, b.y, 0.0), vec3(0.195, 0.095, 1.0))) - 0.010, abs(b.z + 0.392) - 0.012), abs(b.x) - 1.47), OCHRE);
    // 大きな車輪
    for (int i = 0; i < 2; i++)
    {
        vec3 c = p - vec3(i == 0 ? 0.02 : 1.88, 0.335, 2.90); float l = length(c.xy), a = atan(c.y, c.x), sp = abs(fract(a * 8.0 / 6.2832 + 0.2) - 0.5) / 8.0 * 6.2832 * l;
        r = U(r, length(vec2(max(abs(l - 0.285) - 0.026, 0.0), max(abs(c.z) - 0.026, 0.0))) - 0.008, WOOD); r = U(r, max(abs(l - 0.325) - 0.012, abs(c.z) - 0.034), IRON);
        r = U(r, max(length(vec2(sp, c.z)) - 0.019, l - 0.28) * 0.8, WOOD); r = U(r, cylz(c, 0.055, 0.062) - 0.008, BRASS);
    }
    // ほろ：しま模様の、丸い屋根
    vec3 c = p - vec3(0.95, 1.50, 3.40); float ar = length(vec2(c.y * 1.0, c.z * 0.86)) - 0.46, rib = 0.018 * cos(x * 9.7); float str = fract(x / 0.65 + 0.25);
    r = U(r, max(max(abs(ar - rib) - 0.012, abs(x) - 1.70), -c.y) * 0.75, str < 0.5 ? OCHRE : HAIR);
    float lap = 0.12 + 0.045 * abs(sin(x * 9.67)); r = U(r, max(max(abs(c.z + 0.525) - 0.010, abs(x) - 1.70), abs(c.y + lap * 0.5 - 0.02) - lap * 0.5) * 0.7, str < 0.5 ? OCHRE : HAIR);
    vec3 q = vec3(abs(x) - 1.58, p.y, p.z); r = U(r, min(box(q - vec3(0, 1.03, 2.90), vec3(0.028, 0.47, 0.028)), box(q - vec3(0, 1.03, 3.85), vec3(0.028, 0.47, 0.028))) - 0.006, WOOD);
    // 棚
    r = U(r, box(p - vec3(0.95, 1.00, 3.72), vec3(1.56, 0.014, 0.14)) - 0.005, PLANK); vec2 g = wares(p - vec3(0.0, 1.018, 3.70), -0.55, 2.46, 12.0); r = U(r, g.x, g.y);
    // 三角の旗と、風車
    float fi = clamp(round((x) / 0.235), -6.0, 6.0); vec3 f = p - vec3(0.95 + fi * 0.235, 1.33 + 0.0045 * fi * fi, 2.86); r = U(r, max(max(abs(f.z) - 0.005, f.y), abs(f.x) * 1.7 - 0.150 - f.y) * 0.6 - 0.003, mod(fi + 12.0, 3.0) < 0.5 ? RED : mod(fi + 12.0, 3.0) < 1.5 ? NAVY : OCHRE);
    r = U(r, max(length(vec2(p.y - 1.335 - 0.0815 * x * x, p.z - 2.86)) - 0.006, abs(x) - 1.58), STRAW);
    return r;
}
