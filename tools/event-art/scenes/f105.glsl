//! {"name": "首なしの騎士像", "floor": 0, "cam": [1.55, 585, 190, 240], "key": [-1.9, 3.7, 0.7, 0.026], "lamps": [], "fog": [235, 150, 0.1], "beams": [[70, -40, 262, 330, 46, 150, 0.17]]}
// 首なしの騎士像：石の回廊のくぼみで、ひざをついた首のない騎士が、両手で石の剣を差し出す
float knight(vec3 p)
{
    vec3 q = p; q.xz = rot(q.xz, -0.42);                                             // 少し右（文章のほう）を向く
    vec3 m = vec3(abs(q.x), q.y, q.z);
    // 胴：腰からむねへ広がる。むねの板は、まん中が少しとがる
    float d = smin(ball(q - vec3(0, 1.10, 0.02), vec3(0.29, 0.33, 0.21)), ball(q - vec3(0, 0.72, 0.05), vec3(0.22, 0.24, 0.18)), 0.12);
    d = smin(d, capsule(q, vec3(0, 1.26, -0.17), vec3(0, 0.92, -0.16), 0.05, 0.03), 0.10);
    d = min(d, length(vec2(length((q.xz - vec2(0, 0.04)) / vec2(1.12, 0.9)) - 0.215, q.y - 0.80)) - 0.032);           // 腰の帯
    d = smax(d, -(length(vec2(length((q.xz - vec2(0, 0.03)) / vec2(1.12, 0.9)) - 0.275, q.y - 0.93)) - 0.016), 0.02);     // よろいの板の切れ目
    // 首のあと：えりの輪と、折れた首
    d = smin(d, length(vec2(length(q.xz) - 0.135, q.y - 1.41)) - 0.045, 0.04);
    float neck = max(capsule(q, vec3(0, 1.3, 0), vec3(0, 1.8, 0), 0.094, 0.088), (q.y - 1.515 - 0.045 * (noise(q * 22.0) - 0.5) - q.x * 0.40 + q.z * 0.30) * 0.85);
    d = min(d, neck);
    // 肩当て：3枚重ね
    for (int i = 0; i < 3; i++)
    {
        float k = float(i); vec3 s = m - vec3(0.335 + k * 0.035, 1.305 - k * 0.075, 0.0); s.xy = rot(s.xy, 0.35 + k * 0.12);
        float sh = max(ball(s, vec3(0.185 - k * 0.012, 0.135, 0.19 - k * 0.012)), -(s.y + 0.03)); d = min(d, sh - 0.008);
    }
    // 腕：ひじを曲げ、手のひらを上に
    vec3 el = vec3(0.45, 0.88, -0.12), ha = vec3(0.30, 0.835, -0.60);
    d = smin(d, capsule(m, vec3(0.36, 1.22, 0.0), el, 0.088, 0.078), 0.03);
    d = min(d, capsule(m, el, ha, 0.092, 0.060)); d = min(d, ball(m - el, vec3(0.105, 0.10, 0.105)));
    d = min(d, length(vec2(length(m - mix(el, ha, 0.80)) - 0.078, 0.0)) - 0.012);
    d = smin(d, box(m - ha - vec3(0.0, -0.005, -0.055), vec3(0.052, 0.020, 0.060)) - 0.018, 0.04);
    for (int i = 0; i < 4; i++) { float x = (float(i) - 1.5) * 0.033; d = smin(d, capsule(m, ha + vec3(x, 0.0, -0.11), ha + vec3(x, 0.055, -0.155), 0.019, 0.015), 0.012); }
    // 足：左ひざを立て、右ひざを床につく
    vec3 k1 = vec3(-0.20, 0.60, -0.46), k2 = vec3(0.20, 0.12, -0.20);
    d = smin(d, capsule(q, vec3(-0.13, 0.62, 0.02), k1, 0.135, 0.105), 0.05); d = min(d, capsule(q, k1, vec3(-0.21, 0.12, -0.40), 0.098, 0.072));
    d = min(d, ball(q - k1 - vec3(0, 0.02, -0.04), vec3(0.105, 0.115, 0.09)));
    d = min(d, smax(capsule(q, vec3(-0.21, 0.06, -0.36), vec3(-0.22, 0.045, -0.62), 0.085, 0.060), -q.y, 0.02));
    d = smin(d, capsule(q, vec3(0.13, 0.60, 0.02), k2, 0.135, 0.105), 0.05); d = min(d, ball(q - k2 - vec3(0, 0, -0.05), vec3(0.11, 0.11, 0.09)));
    d = min(d, capsule(q, k2, vec3(0.20, 0.10, 0.36), 0.095, 0.07));
    // 腰から下がる板
    for (int i = -1; i <= 1; i++) { vec3 s = q - vec3(float(i) * 0.17, 0.66, -0.17 + 0.05 * abs(float(i))); s.yz = rot(s.yz, 0.35); d = min(d, box(s, vec3(0.072, 0.10, 0.010)) - 0.012); }
    // マント：背中から床へ広がる。ひだは縦
    float an = atan(q.x, q.z - 0.02), wide = mix(0.62, 0.29, smoothstep(0.0, 1.32, q.y)), fold = 0.030 * sin(an * 9.0 + noise(q * 2.0) * 3.0) * (1.25 - q.y);
    float cape = abs(length((q.xz - vec2(0, 0.05)) * vec2(1.0, 0.92)) - wide - fold) - 0.018;
    cape = max(max(cape, q.y - 1.33), -(q.z - 0.04 - 0.10 * noise(q * 3.0)));
    return min(d, cape * 0.7);
}

/** 石の剣：手の上に横に寝かせる。刃は左へ */
float stoneSword(vec3 p)
{
    vec3 q = p; q.xz = rot(q.xz, -0.42); q -= vec3(0.0, 0.915, -0.675); q.xy = rot(q.xy, 0.05); q.yz = rot(q.yz, 0.62);      // 刃の平たい面を、見る人のほうへ向ける
   
    float ta = smoothstep(-0.98, -0.66, q.x), blade = box(q - vec3(-0.30, 0, 0), vec3(0.68, 0.012 + 0.014 * (1.0 - min(abs(q.z) / 0.105, 1.0)), 0.105 * ta)) - 0.005;
    blade = max(blade, -(box(q - vec3(-0.22, 0.034, 0), vec3(0.50, 0.012, 0.014)) - 0.004));
    float guard = min(capsule(q, vec3(0.40, 0, -0.20), vec3(0.40, 0, 0.20), 0.032, 0.032), length(q - vec3(0.40, 0, 0)) - 0.056);
    float grip = capsule(q, vec3(0.42, 0, 0), vec3(0.66, 0, 0), 0.027, 0.027) + 0.005 * sin(q.x * 90.0);
    return min(blade, min(guard, min(grip * 0.8, length(q - vec3(0.71, 0, 0)) - 0.052)));
}

vec2 scene(vec3 p)
{
    gGroove = 0.0;
    float rough = (fbm(p * 3.2) - 0.5) * 0.07;
    float fl = p.y - blocks(p.xz + vec2(0.3, 0.1), vec2(0.86, 0.62), 3.0) * 0.32 - rough * 0.5, gF = gGroove; gGroove = 0.0;
    vec2 res = vec2(fl, 1.0);
    // 奥の壁と、像が入る丸いくぼみ。くぼみのふちは、くさび形の石
    vec2 c = vec2(p.x, p.y - 1.45); float arch = max(length(vec2(c.x, max(c.y, 0.0))) - 1.32, -10.0);
    float wall = 5.35 - p.z - blocks(p.xy, vec2(0.80, 0.36), 9.0) * 0.9 - rough, gW = gGroove; gGroove = 0.0;
    float inner = 6.55 - p.z - blocks(p.xy + 0.3, vec2(0.70, 0.36), 4.0) * 0.5 - rough;
    float w = min(max(wall, -arch), inner);
    float a = atan(c.y, c.x), seg = c.y > 0.0 ? abs(fract(a * 2.86) - 0.5) / 2.86 * 1.5 : abs(fract(p.y / 0.42) - 0.5) * 0.42;
    float lip = length(vec2(max(abs(arch - 0.15) - 0.15, 0.0), max(abs(p.z - 5.25) - 0.24, 0.0))) - 0.035 - 0.05 * smoothstep(0.0, 0.05, (c.y > 0.0 ? 0.262 : 0.21) - seg) - rough;
    res = opU(res, vec2(w, 2.0)); res = opU(res, vec2(lip, 3.0));
    // 左右の太い柱
    for (int i = 0; i < 2; i++)
    {
        vec3 q = p - vec3(i == 0 ? -2.55 : 2.75, 0.0, 4.75); float drum = abs(fract(q.y / 0.50) - 0.5) * 0.50;
        float col = length(q.xz) - 0.40 - 0.045 * smoothstep(0.0, 0.05, 0.25 - drum) - rough;
        col = min(col, box(q - vec3(0, 0.14, 0), vec3(0.56, 0.16, 0.56)) - 0.05 - rough); col = min(col, box(q - vec3(0, 0.42, 0), vec3(0.46, 0.09, 0.46)) - 0.05 - rough);
        res = opU(res, vec2(col, 3.0));
    }
    // 像の台：2段
    vec3 b = p - vec3(0.0, 0.0, 4.0);
    float base = min(box(b - vec3(0, 0.10, 0), vec3(1.02, 0.09, 0.86)) - 0.03, box(b - vec3(0, 0.27, 0), vec3(0.84, 0.09, 0.72)) - 0.03) - rough * 0.6;
    res = opU(res, vec2(base, 3.0));
    // 像と剣（くぼみの前の空間だけ調べる。遠いときは、箱までの距離で済ませる）
    float far = box(b - vec3(0, 1.25, 0), vec3(1.25, 1.05, 1.10));
    if (far > 0.25) res = opU(res, vec2(far, 4.0));
    else { const float K = 1.20; vec3 q = (b - vec3(0, 0.38, 0.14)) / K; res = opU(res, vec2((knight(q) - rough * 0.14) * 0.85 * K, 4.0)); res = opU(res, vec2(stoneSword(q) * 0.85 * K - rough * 0.04, 4.0)); }
    // 床の破片
    for (int i = 0; i < 9; i++)
    {
        float k = float(i), s = mix(0.04, 0.13, h1(k + 0.5)); vec3 o = vec3(mix(-2.0, 2.4, h1(k + 11.0)), s * 0.4, mix(2.55, 3.05, h1(k + 21.0))), r = p - o;
        if (length(r) > 0.6) { res.x = min(res.x, length(r) - 0.35); continue; }
        r.xz = rot(r.xz, h1(k + 31.0) * 3.0); r.xy = rot(r.xy, 0.35); res = opU(res, vec2(box(r, vec3(s, s * 0.6, s * 0.8)) - 0.02 - rough * 0.5, 3.0));
    }
    gGroove = res.y == 1.0 ? gF : res.y == 2.0 ? gW : 0.0;
    return res;
}
