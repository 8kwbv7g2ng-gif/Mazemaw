// レア10種の立体（shape.glsl の map の前に差しこむ）。どれも、data/gear.json の手がかりの文（hint）に書いた跡を、絵でも見えるようにする。
// 色は、持ち主2〜3人の色を分けて使う（1つの物に2人ぶんの色があるので「だれとだれか」を考えられる）。

/** 近い方の部品に替える。g＝溝、m＝糸の印（＋は明るい糸、−は赤い糸） */
void put(inout vec2 r, float d, float mt, float g, float m) { if (d < r.x) { r = vec2(d, mt); gGroove = g; gMark = m; } }
/** swordSpace の逆。物の上の場所が、絵の中のどこになるか（垂れる物を付ける所に使う） */
vec3 unSword(vec3 q, float lean, float turn, float pitch) { q.xz = rot(-turn) * q.xz; q.yz = rot(pitch) * q.yz; q.xy = rot(lean) * q.xy; return q; }
/** 三角の波。−1〜1 */
float tri(float x) { return abs(fract(x) - 0.5) * 4.0 - 1.0; }
/** 続け字のような線。s＝字の並ぶ向き（1で1文字くらい）、t＝行の中の高さ（−1〜1）、shake＝手のふるえ */
float scrawl(float s, float t, float shake, float seed)
{
    float wd = noise(vec3(s * 0.9, seed, 2.0)), y = 0.62 * sin(s * 6.283) * (0.45 + 0.9 * wd) + 0.30 * sin(s * 2.7 * 6.283 + seed); y += shake * (0.9 * (noise(vec3(s * 3.1, seed, 5.0)) - 0.5) + 0.5 * tri(s * 2.3));
    float gap = ss(0.10, 0.16, abs(fract(s / 3.4 + seed * 0.1) - 0.5) * 2.0) * ss(1.0, 0.90, abs(fract(s / 3.4 + seed * 0.1) - 0.5) * 2.0);
    return (1.0 - ss(0.22, 0.50, abs(t - y))) * gap;
}
/** 蝶結び。輪2つと、垂れた先2本（見る人の方を向く） */
float bow(vec3 c, float s, float r)
{
    c /= s; float k = ellipsoid(c, vec3(0.062, 0.058, 0.055));
    vec3 a = c - vec3(-0.130, 0.055, 0.0); a.xy = rot(0.40) * a.xy; vec3 b = c - vec3(0.135, 0.045, 0.0); b.xy = rot(-0.35) * b.xy;
    k = min(k, length(vec2(length(a.xy * vec2(1.0, 1.70)) - 0.105, a.z)) - r); k = min(k, length(vec2(length(b.xy * vec2(1.0, 1.70)) - 0.105, b.z)) - r);
    k = min(k, capsule(c, vec3(-0.02, -0.02, 0.0), vec3(-0.095, -0.27, 0.02), r)); k = min(k, capsule(c, vec3(0.02, -0.02, 0.0), vec3(0.125, -0.25, 0.02), r));
    return k * s * 0.7;
}
/** 花。5枚の花びらと、丸い芯。向きは n（z の側が正面）。mt に材質を返す */
float flower(vec3 c, vec2 tilt, float s, float petal, out float mt)
{
    c.xz = rot(tilt.x) * c.xz; c.yz = rot(tilt.y) * c.yz; c /= s;
    float a = atan(c.y, c.x), k = 2.0 * PI / 5.0; a = (fract(a / k) - 0.5) * k; float l = length(c.xy); vec3 q = vec3(l * cos(a), l * sin(a), c.z - 0.35 * l * l);
    float d = ellipsoid(q - vec3(0.60, 0.0, 0.0), vec3(0.42, 0.34, 0.11)) + 0.04 * ss(0.06, 0.0, abs(q.y)) * step(l, 0.85), e = ellipsoid(c - vec3(0, 0, 0.08), vec3(0.25, 0.25, 0.18)); mt = e < d ? BRASS : petal;
    return min(d, e) * s * 0.6;
}

// ---- 8：片割れの小太刀。つばも柄も、片側がまっすぐ切れている。もう1本を並べると、金の花がつながる（キリの灰と、トモエの白の布） ----
vec2 halfKodachi(vec3 p)
{
    p *= 1.14; vec3 q = swordSpace(p, 0.785, 0.42, 0.42); q.y += 0.04; q.x -= 0.11 * q.y * q.y - 0.05; gLoc = q; vec2 r = vec2(9.0, 0.0);
    // 刃は −x の側。峰（+x）が厚い
    float w = 0.180 - 0.030 * ss(-0.3, 1.3, q.y) - notch(q, -0.1, 0.55, 0.020), u = clamp((q.x + w) / (1.15 * w), 0.0, 1.0), T = 0.052 * u - 0.5 * max(q.x - 0.72 * w, 0.0);
    float tip = q.y - 1.40 + 0.30 * pow(clamp((w - q.x) / (2.0 * w), 0.0, 1.0), 1.6), bl = max(max(abs(q.z) - T, abs(q.x) - w), max(tip * 0.7, -0.46 - q.y));
    float wave = -0.30 * w + 0.016 * sin(q.y * 24.0) + 0.012 * sin(q.y * 41.0 + 1.0);
    put(r, bl * 0.5, q.x < wave || q.y > 1.20 ? SILVER : IRON, 0.0, 0.0);
    // はばき（刃の根もとの金具）と、半分のつば
    put(r, box(q - vec3(0.0, -0.36, 0), vec3(0.185, 0.075, 0.066)) * 0.9 - 0.008, BRASS, 0.0, 0.0);
    vec3 g = q - vec3(0.150, -0.465, 0); float gr = length(g.xz * vec2(1.0, 1.45)), gd = max(max(gr - 0.420, abs(g.y) - 0.034 - 0.014 * ss(0.350, 0.375, gr)), max(g.x, abs(g.z) - 0.165)) - 0.012;
    put(r, gd * 0.8, BRASS, (1.0 - ss(0.004, 0.016, abs(gr - 0.350))) * 0.8, 0.0);
    // 柄：+x の側が平ら。金の花が、平らな所で切れている
    float hy = q.y + 0.95, tw = 0.180 - 0.016 * (1.0 - hy * hy * 5.0), hd = max(max(length(vec2(min(q.x, 0.0) * 0.98, q.z * 1.25)) - tw, q.x - 0.150), abs(hy) - 0.46) - 0.012; hd = max(hd, abs(q.z) - 0.120);
    vec2 f = vec2(0.160 - q.x, hy - 0.10); float fl = length(f), fa = atan(f.y, f.x), pet = 0.155 + 0.060 * abs(cos(fa * 2.5)), gold = max(step(fl, pet) * step(0.070, fl), step(fl, 0.040)); gold = max(gold, step(abs(fl - 0.300), 0.020));
    put(r, hd * 0.75 - 0.004 * gold, gold > 0.5 && q.z > 0.0 ? COIN : BLACK, q.z > 0.0 && fl < pet ? (1.0 - ss(0.10, 0.22, abs(cos(fa * 2.5)))) * step(0.070, fl) * 0.8 : 0.0, 0.0);
    put(r, (max(max(length(vec2(min(q.x, 0.0), q.z * 1.2)) - 0.190, q.x - 0.165), abs(q.y + 1.42) - 0.050) - 0.014) * 0.8, BRASS, 0.0, 0.0);
    // 柄の先に結んだ、白と灰の布
    vec3 e = unSword(vec3(0.24, -1.40, 0.02), 0.785, 0.42, 0.42);
    put(r, ellipsoid(p - e - vec3(0.0, 0.0, 0.04), vec3(0.080, 0.070, 0.07)) * 0.7, GAUZE, 0.0, 0.0);
    put(r, ribbon(p, e + vec3(-0.03, 0.0, 0.06), 0.44, 0.02, 0.060, 1.0), GAUZE, 0.0, 0.0);
    put(r, ribbon(p, e + vec3(0.05, 0.02, 0.02), 0.46, 0.20, 0.060, 4.0), ASH, 0.0, 0.0);
    r.x /= 1.14; return r;
}

// ---- 9：二つのにぎり跡の大剣。幅の広い刃。長い柄が二か所でくぼみ、下には包帯の糸（ザンクの赤茶と、カンナの白） ----
vec2 twoGripSword(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.50, 0.40); q.y += 0.10; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float nick = notch(q, 0.1, 0.55, 0.050) + notch(q, -0.1, 0.16, 0.040) + notch(q, 0.1, 1.00, 0.036) + notch(q, -0.1, 0.82, 0.055) + notch(q, 0.1, 0.10, 0.030) + 0.006 * noise(vec3(q.y * 14.0, sign(q.x) * 3.0, 2.0));
    float w = 0.285 - 0.030 * ss(-0.3, 1.2, q.y) - nick, tip = max(1.46 - q.y, 0.0) * 0.95, k = min(1.0, tip / 0.10 + 0.10), ful = (1.0 - ss(0.050, 0.075, abs(q.x))) * (1.0 - ss(0.62, 0.85, q.y));
    put(r, max(realBlade(q, max(min(w, tip), 0.002), 0.040 * k) + 0.018 * ful, max(-0.42 - q.y, q.y - 1.45)) * 0.45, IRON, ful * 0.35, 0.0);
    // つば：太い鉄の棒。片方の先が、打たれて曲がっている
    vec3 g = q - vec3(0, -0.44, 0); g.y += 0.10 * ss(0.20, 0.45, g.x) * (g.x - 0.15) * 2.0;
    put(r, (box(g, vec3(0.42, 0.050 + 0.020 * ss(0.2, 0.42, abs(g.x)), 0.070) - 0.014) - 0.014) * 0.7, IRON, 0.0, 0.0); put(r, (box(g, vec3(0.120, 0.075, 0.095) - 0.016) - 0.016) * 0.8, IRON, 0.0, 0.0);
    // 柄：上は大きな手、下は小さな手のくぼみ
    float R = 0.130 - 0.056 * exp(-pow((q.y + 0.73) / 0.110, 4.0)) - 0.050 * exp(-pow((q.y + 1.17) / 0.070, 4.0)), turn = abs(fract(q.y / 0.080 + atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0;
    put(r, max(length(q.xz) - R + 0.014 * ss(0.62, 1.0, turn), abs(q.y + 0.93) - 0.45) * 0.7, LEATHER, ss(0.70, 1.0, turn) * 0.9, 0.0);
    float t2 = abs(fract(q.y / 0.066 - atan(q.x, q.z) / (2.0 * PI)) - 0.5) * 2.0;      // 小さな手の所だけ、包帯が巻いてある
    put(r, max(length(q.xz) - R - 0.018 + 0.012 * ss(0.65, 1.0, t2), abs(q.y + 1.17 + 0.02 * q.x) - 0.095) * 0.7, GAUZE, ss(0.72, 1.0, t2) * 0.7, 0.0);
    vec3 c = q - vec3(0, -1.47, 0); put(r, smax(ellipsoid(c, vec3(0.185, 0.165, 0.165)), abs(c.z) - 0.110, 0.04) * 0.8, IRON, 0.0, 0.0);
    // 包帯のほつれと、つばに結んだ赤茶の布
    vec3 e = unSword(vec3(0.06, -1.12, 0.09), 0.785, 0.50, 0.40);
    put(r, ribbon(p, e, 0.50, 0.10, 0.045, 2.0), GAUZE, 0.0, 0.0); put(r, ribbon(p, e + vec3(0.06, 0.05, 0.0), 0.36, 0.16, 0.022, 5.0), GAUZE, 0.0, 0.0);
    vec3 b = unSword(vec3(0.255, -0.47, 0.13), 0.785, 0.50, 0.40) + vec3(0.0, 0.0, 0.10);
    put(r, (max(abs(length(g.yz * vec2(1.0, 0.9)) - 0.100) - 0.016, abs(g.x - 0.255) - 0.070)) * 0.6, RUSSET, 0.0, 0.0);
    put(r, ribbon(p, b + vec3(0.02, 0.0, 0.03), 0.62, 0.10, 0.085, 3.0), RUSSET, 0.0, 0.0); put(r, ribbon(p, b + vec3(0.09, 0.0, -0.02), 0.46, 0.22, 0.070, 7.0), RUSSET, 0.0, 0.0);
    return r;
}

// ---- 10：二つの筆跡の羽根ペン。羽根の半分は赤（ヴィオの帽子の羽根）、半分は紫（クロエのローブ）。太い軸に、しっかりした字と、ふるえた字 ----
vec2 twoHandQuill(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.10, 0.30); q.y += 0.02; float bend = 0.13 * max(q.y, 0.0) * max(q.y, 0.0); q.x -= bend; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float t = clamp((q.y + 0.28) / 1.72, 0.0, 1.0), sd = sign(q.x), wv = 0.44 * pow(sin(pow(t, 0.70) * PI), 0.62) * (sd > 0.0 ? 0.86 : 1.0), v = q.y - abs(q.x) * 0.90, nt = 0.0;
    nt = max(ss(0.050, 0.0, abs(v - 0.30)) * step(q.x, 0.0), ss(0.045, 0.0, abs(v + 0.12)) * step(0.0, q.x)); nt = max(nt, ss(0.040, 0.0, abs(v - 0.72)) * step(0.0, q.x)); nt = max(nt, ss(0.030, 0.0, abs(v - 0.02)) * step(q.x, 0.0));
    wv -= nt * 0.17 + 0.012 * sin(v * 46.0);
    float z = q.z + 0.30 * abs(q.x) - 0.04 * sin(q.y * 2.4), vane = max(max(abs(q.x) - wv, abs(z) - 0.018 - 0.0040 * sin(v * 38.0)), abs(q.y - 0.58) - 0.88);
    put(r, vane * 0.5, q.x < 0.0 ? RED : VIOLET, 0.0, 0.0);
    put(r, capsule(q, vec3(0, -0.30, 0.01), vec3(0, 1.36, 0.02), 0.046 - 0.028 * ss(-0.3, 1.3, q.y)) * 0.8, BONE, 0.0, 0.0);
    for (int i = 0; i < 6; i++) { float s = mod(float(i), 2.0) * 2.0 - 1.0, h = -0.40 + 0.045 * float(i); put(r, (capsule(q, vec3(0, h, 0.02), vec3((0.13 + 0.02 * float(i)) * s, h + 0.13, 0.05), 0.022)) * 0.8, s < 0.0 ? RED : VIOLET, 0.0, 0.0); }      // 付け根の綿毛
    // 太い軸。字は2行。左の行はまっすぐ、右の行はふるえている
    float R = 0.140 - 0.016 * ss(-0.9, -0.4, q.y), a = atan(q.x, q.z), row = a * 0.140, wa = scrawl(-q.y * 9.0, (row + 0.064) / 0.036, 0.0, 2.0), wb = scrawl(-q.y * 9.0, (row - 0.062) / 0.050, 1.3, 6.0), wr = (wa > wb ? wa : -wb) * (1.0 - ss(0.25, 0.28, abs(q.y + 0.70)));
    put(r, (max(length(q.xz) - R, abs(q.y + 0.70) - 0.32) - 0.006) * 0.85, BONE, 0.0, wr);
    put(r, (max(length(q.xz) - 0.142, abs(q.y + 0.385) - 0.030) - 0.012) * 0.85, BRASS, 0.0, 0.0); put(r, (max(length(q.xz) - 0.158, abs(q.y + 1.03) - 0.040) - 0.014) * 0.85, BRASS, 0.0, 0.0);
    // ペン先。まん中の割れ目と、丸い穴。先にインク
    float ny = -1.06 - q.y, nw = 0.145 * ss(0.46, 0.04, ny) + 0.004, sh = abs(length(vec2(q.x, q.z + 0.03)) - 0.125 + 0.12 * max(ny - 0.10, 0.0)) - 0.016;
    float nib = max(max(sh, abs(q.x) - nw), max(max(-ny, ny - 0.43), -q.z - 0.02)), slit = (1.0 - ss(0.006, 0.014, abs(q.x))) * ss(0.12, 0.15, ny); slit = max(slit, 1.0 - ss(0.026, 0.034, length(vec2(q.x, ny - 0.13))));
    put(r, nib * 0.6, ny > 0.29 + 0.03 * sin(q.x * 60.0) ? INK : COIN, slit, 0.0);
    return r;
}

// ---- 11：三本ひもの白い杖。先が曲がった白い杖に、しずくの石。青い蝶結び（ユノ）、毛のまじった草のひも（マリン）、黒い固結び（ネロ） ----
vec2 threeCordStaff(vec3 p)
{
    const float L = 0.70, T = 0.30, H = 0.30; vec3 q = swordSpace(p, L, T, H); q.y += 0.02; q.x -= 0.030 * sin(q.y * 3.2); gLoc = q; vec2 r = vec2(9.0, 0.0);
    float R = 0.108 + 0.014 * ss(0.0, 0.8, q.y) + 0.016 * (fbm(q * vec3(6.0, 2.0, 6.0)) - 0.5) * 2.0 + 0.020 * exp(-pow((q.y + 0.52) / 0.05, 2.0));
    float d = capsule(q, vec3(0, -1.42, 0), vec3(0, 0.80, 0), R);
    // 曲がった先
    vec3 c = q - vec3(0.310, 0.80, 0.0); float an = atan(c.y, -c.x), lim = clamp(an, 0.0, 2.75), rr = 0.310 - 0.030 * lim; vec3 on = vec3(-cos(lim) * rr, sin(lim) * rr, 0.0); float hk = length(c - on) - (0.120 - 0.020 * lim) - 0.012 * (fbm(q * 5.0) - 0.5) * 2.0;
    d = smin(d, hk, 0.03); put(r, d * 0.7, BIRCH, 0.55 * ss(0.62, 0.72, noise(vec3(q.xz * 3.0, q.y * 13.0))) * ss(0.45, 0.60, noise(q * 3.1 + 4.0)), 0.0);
    put(r, (max(length(q.xz) - 0.130, abs(q.y + 1.40) - 0.085) - 0.012) * 0.8, BRASS, 0.0, 0.0);
    // しずくの石
    vec3 e = unSword(vec3(0.310 + 0.228, 0.80 + 0.06, 0.02) - vec3(0.0, 0.02, 0.0), L, T, H); vec3 g = p - e - vec3(0.0, -0.36, 0.0); g.xz = rot(0.4) * g.xz;
    float gm = max(dot(vec3(abs(g.x), g.y, abs(g.z)), normalize(vec3(1.0, 0.42, 0.75))) - 0.115, max(dot(vec3(abs(g.x), -g.y, abs(g.z)), normalize(vec3(1.0, 0.85, 0.6))) - 0.115, max(abs(g.x), abs(g.z)) - 0.120));
    put(r, gm * 0.8, GEMV, 0.0, 0.0); put(r, capsule(p, e, e + vec3(0, -0.14, 0), 0.017) * 0.8, BRASS, 0.0, 0.0); put(r, (length(p - e - vec3(0, -0.145, 0)) - 0.042) * 0.8, BRASS, 0.0, 0.0);
    // ひも3本。巻いた所（青はきれいにそろい、草はゆるく、黒はきつくずれている）
    for (int i = 0; i < 3; i++)
    {
        float y0 = i == 0 ? 0.36 : i == 1 ? -0.24 : -0.82, mt = i == 0 ? NAVY : i == 1 ? LEAF : BLACK, a = atan(q.x, q.z);
        for (int j = 0; j < 4; j++)
        {
            float yy = q.y - y0 - (float(j) - 1.5) * 0.066 - (i == 0 ? 0.0 : (i == 1 ? 0.020 : 0.034) * sin(a + float(j) * 2.4));
            put(r, (length(vec2(length(q.xz) - R - 0.014, yy)) - 0.036) * 0.6, i == 1 && j == 2 ? FAWN : mt, i == 0 ? 0.0 : 0.7 * ss(0.4, 1.0, abs(fract(a * 3.0 + yy * 14.0) - 0.5) * 2.0), 0.0);
        }
    }
    vec3 k1 = unSword(vec3(0.05, 0.34, 0.17), L, T, H), k2 = unSword(vec3(0.05, -0.26, 0.16), L, T, H), k3 = unSword(vec3(0.05, -0.84, 0.16), L, T, H);
    put(r, bow(p - k1, 1.45, 0.040), NAVY, 0.0, 0.0);
    // 草のひも：垂れた草の先と、はさまった獣の毛
    vec3 g2 = p - k2; put(r, ellipsoid(g2, vec3(0.062, 0.056, 0.055)) * 0.7, LEAF, 0.0, 0.0);
    for (int i = 0; i < 5; i++) { float fi = float(i); vec3 v = g2; v.y += 0.02; float len = 0.30 + 0.12 * h1(fi + 2.0), t = clamp(-v.y / len, 0.0, 1.0); v.x -= (fi - 1.6) * 0.085 * t + 0.05 * (fi - 2.0) * t * t; v.z -= 0.02 * fi; put(r, max(length(v.xz * vec2(1.0, 1.6)) - 0.036 * sqrt(max(1.0 - t, 0.0)) - 0.004, max(v.y, -v.y - len)) * 0.55, i == 1 || i == 3 ? FAWN : LEAF, 0.0, 0.0); }
    // 黒いひも：きつい団子の結び目と、つんと立った短い先
    vec3 g3 = p - k3; put(r, min(ellipsoid(g3 - vec3(-0.030, 0.026, 0.0), vec3(0.078, 0.058, 0.070)), ellipsoid(g3 - vec3(0.040, -0.022, 0.02), vec3(0.074, 0.062, 0.070))) * 0.7, BLACK, 0.0, 0.0);
    put(r, capsule(g3, vec3(0.03, 0.0, 0.02), vec3(0.20, 0.09, 0.05), 0.034) * 0.8, BLACK, 0.0, 0.0); put(r, capsule(g3, vec3(-0.02, 0.0, 0.02), vec3(0.06, -0.20, 0.05), 0.034) * 0.8, BLACK, 0.0, 0.0);
    return r;
}

// ---- 12：二人芝居の仕掛け杖。先から花が出て、そのまん中から刃が出ている。赤と白のしま（トビ）、緑のにぎり（ジャック） ----
vec2 trickCane(vec3 p)
{
    const float L = 0.785, T = 0.35, H = 0.34; vec3 q = swordSpace(p, L, T, H); q.y += 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float a = atan(q.x, q.z) / (2.0 * PI);
    put(r, max(length(q.xz) - 0.098, abs(q.y + 0.20) - 0.62) * 0.85, fract(q.y * 2.9 + a) < 0.5 ? RED : GAUZE, 0.0, 0.0);
    // にぎり：曲がった緑の柄。金の輪と、鈴
    vec3 c = q - vec3(-0.225, -0.98, 0.0); float an = atan(-c.y, c.x), lim = clamp(an, 0.0, 2.9); vec3 on = vec3(cos(lim), -sin(lim), 0.0) * 0.225;
    float gd = min(length(c - on) - 0.105, capsule(q, vec3(0, -0.98, 0), vec3(0, -0.85, 0), 0.105)); put(r, gd * 0.8, FELT, 0.0, 0.0);
    put(r, (length(c - vec3(-0.232, -0.030, 0.0)) - 0.130) * 0.8, BRASS, 0.0, 0.0);
    for (int i = 0; i < 3; i++) { float y0 = i == 0 ? -0.80 : i == 1 ? -0.14 : 0.40; put(r, (max(length(q.xz) - 0.120, abs(q.y - y0) - (i == 1 ? 0.040 : 0.055)) - 0.014) * 0.8, BRASS, ss(0.6, 0.9, abs(fract(a * 14.0) - 0.5) * 2.0) * 0.6 * float(i == 1), 0.0); }
    // 筒の口。ここが開いて、花が出る
    float cup = q.y - 0.50, cr = 0.120 + 0.32 * max(cup, 0.0); put(r, (max(abs(length(q.xz) - cr) - 0.018, abs(cup) - 0.085)) * 0.7, BRASS, 0.0, 0.0);
    // 刃
    float w = 0.096 - notch(q, 0.1, 1.05, 0.012), tip = max(1.74 - q.y, 0.0) * 0.26, k = min(1.0, tip / 0.06 + 0.10);
    put(r, max(blade(q, max(min(w, tip), 0.002), 0.036 * k), max(0.45 - q.y, q.y - 1.73)) * 0.45, SILVER, 0.0, 0.0);
    // 花と葉。見る人の方を向けて、口のまわりに並べる
    vec3 o = unSword(vec3(0.0, 0.62, 0.0), L, T, H), f = p - o; float mt, d;
    for (int i = 0; i < 5; i++) { float fi = float(i), b = 0.30 + fi * 1.2566; vec3 lf = f - vec3(cos(b), sin(b), 0.0) * 0.36 - vec3(0, 0, 0.02); lf.xy = rot(b) * lf.xy; put(r, (ellipsoid(vec3(lf.xy, lf.z + 0.5 * lf.x * lf.x), vec3(0.200, 0.085, 0.030)) + 0.008 * ss(0.012, 0.0, abs(lf.y))) * 0.6, LEAF, 0.0, 0.0); }
    d = flower(f - vec3(-0.270, 0.130, 0.16), vec2(0.45, 0.10), 0.245, PINK, mt); put(r, d, mt, 0.0, 0.0);
    d = flower(f - vec3(0.250, -0.170, 0.18), vec2(-0.35, 0.20), 0.245, POWDER, mt); put(r, d, mt == BRASS ? RUSSET : mt, 0.0, 0.0);
    d = flower(f - vec3(-0.075, -0.215, 0.27), vec2(0.10, 0.35), 0.230, GAUZE, mt); put(r, d, mt, 0.0, 0.0);
    d = flower(f - vec3(0.040, 0.270, 0.08), vec2(0.0, -0.30), 0.185, VIOLET, mt); put(r, d, mt, 0.0, 0.0);
    d = flower(f - vec3(0.310, 0.110, 0.06), vec2(-0.60, -0.10), 0.180, RED, mt); put(r, d, mt, 0.0, 0.0);
    return r;
}

/** 物の表面にはりつく板。c＝中心（x・y）、b＝大きさ、up＝表面からの浮き、d＝表面からの距離 */
float patchOn(vec3 q, float d, vec2 c, vec2 b, float up, float th, float ang) { vec2 v = rot(ang) * (q.xy - c); return box(vec3(v, d - up), vec3(b, th) - 0.006) - 0.006; }

// ---- 13：背中合わせの陣羽織。背中の側から見た所。赤紫（ザクロ）と橙（レイ）を縫い合わせ、番号札を2枚ならべてある。背中に傷は無い ----
vec2 backToBackCoat(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.15) * q.yz; q.xz = rot(0.42) * q.xz; q.y -= 0.02; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, low = 1.0 - ss(-1.0, 0.0, y), a = atan(q.x, q.z), rx = 0.50 + 0.12 * ss(-0.3, 0.4, y) + 0.22 * low, rz = (0.33 + 0.20 * low) * (1.0 - 0.60 * ss(0.36, 0.92, y));
    float fold = low * (0.030 * sin(a * 9.0 + 0.6) + 0.012 * sin(a * 17.0)) + 0.012 * (fbm(q * 4.0) - 0.5), k = pow(pow(abs(q.x) / rx, 2.4) + pow(abs(q.z) / rz, 2.4), 1.0 / 2.4), d = (k - 1.0) * rz - fold;
    float neck = ellipsoid(vec3(q.x, y - 1.02, 0.0), vec3(0.24, 0.20, 1.0)), arm = ellipsoid(vec3(abs(q.x) - 0.86, y - 0.22, 0.0), vec3(0.24, 0.42, 1.0)), hem = -0.96 + 0.02 * sin(a * 5.0);
    float cut = smax(smax(-neck, -arm, 0.03), max(y - 0.93 + 0.17 * abs(q.x), hem - y), 0.03), back = step(0.0, q.z);
    cut = max(cut, back * (0.012 + 0.10 * max(-0.36 - y, 0.0) - abs(q.x + 0.01)) - (1.0 - ss(-0.40, -0.34, y) < 0.5 ? 1.0 : 0.0));      // 背中の下の割れ目
    float seam = back * (1.0 - ss(0.006, 0.018, abs(q.x))) * ss(-0.36, -0.33, y), sh = smax(abs(d + 0.012 * seam) - 0.032, cut, 0.025);
    // すその、ぎざぎざの模様（同じ傭兵団の印）。ふちは金
    float zz = -0.70 + 0.085 * tri(a * 1.75), mt = q.x < 0.0 ? (y < zz ? BLACK : PLUM) : (y < zz ? GAUZE : ORANGE);
    if (-cut < 0.045 && (y < -0.86 || arm < 0.10)) mt = BRASS;
    float st = back * ss(-0.36, -0.33, y) * (1.0 - ss(0.006, 0.014, abs(abs(q.x) - 0.040))) * step(0.5, fract(y * 14.0));
    put(r, sh * 0.55, d < -0.015 ? INSIDE : mt, seam, st);
    // 立ったえり
    vec3 n = q - vec3(0.0, 0.83, 0.02); float nr = length(n.xz / vec2(1.10, 0.92)) - 0.262 + 0.06 * n.y; put(r, (max(abs(nr) - 0.026, abs(n.y - 0.03) - 0.125) - 0.010) * 0.7, nr < -0.012 ? INSIDE : n.y > 0.115 ? BRASS : BLACK, 0.0, 0.0);
    // 肩：外へ張り出した、かたい布
    vec3 s = vec3(abs(q.x), q.yz) - vec3(0.600, 0.520, 0.0); s.xy = rot(-0.16) * s.xy; float e = ellipsoid(s, vec3(0.330, 0.235, 0.345)), lo = 0.015 - s.y + 0.22 * s.z * s.z - 0.10 * s.x;
    put(r, smax(abs(e) - 0.024, max(lo, -0.24 - s.x), 0.015) * 0.65, e < -0.012 ? INSIDE : -lo < 0.046 ? BRASS : q.x < 0.0 ? PLUM : ORANGE, 0.0, 0.0);
    // 番号札2枚（七と八。となり合った番号）。並べて、上の角を縫ってある
    if (q.z > 0.0) for (int i = 0; i < 2; i++)
    {
        float sx = i == 0 ? -1.0 : 1.0; vec2 v = rot(-0.05 * sx) * (q.xy - vec2(0.175 * sx, 0.215)); float t = box(vec3(v, d - 0.060), vec3(0.150, 0.205, 0.024) - 0.010) - 0.010; t = max(t, (abs(v.x) + abs(v.y)) * 0.707 - 0.226);
        vec3 w = vec3(v.x, v.y + 0.015, 0.0); float num = i == 0 ? min(capsule(w, vec3(-0.075, 0.000, 0), vec3(0.080, 0.036, 0), 0.0), min(capsule(w, vec3(-0.012, 0.105, 0), vec3(-0.012, -0.070, 0), 0.0), capsule(w, vec3(-0.012, -0.070, 0), vec3(0.075, -0.082, 0), 0.0))) : min(capsule(w, vec3(-0.022, 0.070, 0), vec3(-0.080, -0.085, 0), 0.0), capsule(w, vec3(0.012, 0.090, 0), vec3(0.082, -0.085, 0), 0.0));
        put(r, t * 0.75, COIN, 1.0 - ss(0.012, 0.026, num), 0.0);
        vec2 u = vec2(abs(v.x), v.y) - vec2(0.105, 0.165); float x2 = min(capsule(vec3(u, d - 0.085), vec3(-0.045, -0.040, 0), vec3(0.055, 0.060, -0.020), 0.017), capsule(vec3(u, d - 0.085), vec3(-0.035, 0.055, -0.010), vec3(0.055, -0.035, 0), 0.017)); put(r, x2 * 0.8, CORD, 0.0, 0.0);
    }
    return r;
}

// ---- 14：師の教えの盾。青（ノア）の側はへこみと傷だらけで「受けた」跡、朱（ダリオ）の側には「返す」ためのとげ ----
vec2 masterShield(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.60) * q.xz; q.xy = rot(0.07) * q.xy; q.y -= 0.12; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float ax = abs(q.x), sideE = q.y > 0.15 ? ax - 0.80 : length(vec2(ax + 0.50, q.y - 0.15)) - 1.30, top = q.y - 0.86 + 0.13 * cos(q.x * 3.6) - 0.10, E = max(sideE, top), h = 0.26 * (1.0 - q.x * q.x * 1.2) - 0.06 * q.y * q.y;
    // 斜めの帯で、2色に分ける
    vec2 nn = normalize(vec2(0.80, -0.60)); float dv = dot(q.xy - vec2(0.0, -0.02), nn), blue = step(dv, 0.0);
    float hit = blue * (dent(q, vec3(-0.44, 0.40, h), 0.13, 0.085) + dent(q, vec3(-0.18, 0.66, h), 0.11, 0.070) + dent(q, vec3(-0.50, -0.05, h), 0.11, 0.075) + dent(q, vec3(0.16, 0.52, h), 0.10, 0.060) + dent(q, vec3(-0.30, -0.34, h), 0.10, 0.065));
    vec2 c1 = rot(0.9) * (q.xy - vec2(-0.30, 0.20)), c2 = rot(-0.5) * (q.xy - vec2(-0.02, 0.46)), c3 = rot(0.6) * (q.xy - vec2(-0.55, 0.62));
    float sl = blue * max(max(1.0 - ss(0.35, 1.0, length(c1 / vec2(0.20, 0.020))), 1.0 - ss(0.35, 1.0, length(c2 / vec2(0.17, 0.018)))), 1.0 - ss(0.35, 1.0, length(c3 / vec2(0.13, 0.017))));
    float sf = h - hit - 0.034 * sl, pl = max(abs(q.z - sf + 0.035) - 0.035, E); put(r, pl * 0.55, q.z < sf - 0.055 ? WOOD : sl > 0.55 ? IRON : dv < 0.0 ? NAVY : VERMILION, sl * 0.3, 0.0);
    put(r, (max(abs(q.z - h - 0.012) - 0.030, max(abs(dv) - 0.075, E)) - 0.006) * 0.6, BRASS, 0.0, 0.0);
    put(r, (length(max(abs(vec2(E, q.z - h + 0.015)) - vec2(0.050, 0.050), 0.0)) - 0.024) * 0.6, BRASS, 0.0, 0.0);
    // まん中の金具。輪が2つ重なる
    float R = length(q.xy - vec2(0.0, -0.02)); put(r, (smin(max(abs(q.z - h - 0.030) - 0.024, R - 0.270) - 0.010, ellipsoid(q - vec3(0, -0.02, h + 0.02), vec3(0.185, 0.185, 0.165)), 0.03)) * 0.7, STEEL, (1.0 - ss(0.006, 0.016, abs(R - 0.225))) * 0.8, 0.0);
    // 朱の側のとげ
    for (int i = 0; i < 4; i++) { vec2 c = i == 0 ? vec2(0.555, 0.52) : i == 1 ? vec2(0.560, 0.06) : i == 2 ? vec2(0.360, -0.42) : vec2(0.02, -0.66); vec3 v = q - vec3(c, 0.26 * (1.0 - c.x * c.x * 1.2) - 0.06 * c.y * c.y); float hh = 0.30, t = clamp(v.z / hh, 0.0, 1.0); put(r, (max(length(v.xy) - 0.082 * (1.0 - t) - 0.004, max(-v.z, v.z - hh))) * 0.7, STEEL, 0.0, 0.0); put(r, (max(length(v.xy) - 0.105, abs(v.z - 0.01) - 0.022) - 0.008) * 0.8, BRASS, 0.0, 0.0); }
    for (int i = 0; i < 6; i++) { float fi = float(i); vec2 c = i < 3 ? vec2(-0.66 + 0.66 * fi, i == 1 ? 0.73 : 0.82) : i == 3 ? vec2(-0.80, 0.20) : i == 4 ? vec2(-0.62, -0.40) : vec2(-0.26, -0.80); float z0 = 0.26 * (1.0 - c.x * c.x * 1.2) - 0.06 * c.y * c.y + 0.055; if (i < 3) c.y += 0.07; put(r, (length(q - vec3(c, z0)) - 0.034) * 0.8, STEEL, 0.0, 0.0); }
    return r;
}

// ---- 15：二人縫いの白い胴着。綿を入れた白い布。片側はまっすぐな青い縫い目（ベルタ）、片側は曲がった赤い縫い目と、涙のしみ（ユノ） ----
vec2 twoStitchDoublet(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.16) * q.yz; q.xz = rot(0.36) * q.xz; q.y += 0.02; gLoc = q; vec2 rr, r = vec2(9.0, 0.0); float d = torso(q, 0.03, rr), arm = ellipsoid(vec3(abs(q.x) - 0.84, q.y - 0.42, 0.0), vec3(0.26, 0.30, 1.0)), cut = smax(smax(-ellipsoid(vec3(q.x, q.y - 0.98, 0.0), vec3(0.28, 0.30, 1.0)), -arm, 0.03), max(q.y - 0.93 + 0.20 * abs(q.x), -0.98 - q.y), 0.03), a = atan(q.x / rr.x, q.z / rr.y), ang = a * 0.62;
    float berta = step(q.x, 0.0), warp = (1.0 - berta) * (0.050 * sin(q.y * 8.0) + 0.022 * sin(q.y * 19.0 + 2.0)) * (1.0 - ss(0.45, 0.85, ang)), u = (ang + warp) / 0.190, f = abs(fract(u) - 0.5) * 2.0, id = floor(u + 0.5);
    float quilt = ss(0.0, 0.55, 1.0 - f), th = (1.0 - ss(0.010, 0.020, abs(f - 1.0) * 0.095)) * step(berta > 0.5 ? 0.42 : 0.30 + 0.35 * h1(floor(q.y * 11.0) + id), fract(q.y * (berta > 0.5 ? 12.0 : 11.0) + 0.3 * id));
    if ((abs(q.x) < 0.085 && q.z > 0.0) || arm < 0.11) { th = 0.0; quilt = 1.0; }
    // 涙のしみ
    float tear = 0.0; if (q.x > 0.0) { vec2 t1 = q.xy - vec2(0.21, 0.24), t2 = q.xy - vec2(0.38, 0.02), t3 = q.xy - vec2(0.24, -0.28); t1.y *= t1.y > 0.0 ? 0.55 : 1.0; t2.y *= t2.y > 0.0 ? 0.55 : 1.0; t3.y *= t3.y > 0.0 ? 0.55 : 1.0; tear = max(max(ss(0.066, 0.050, length(t1)), ss(0.052, 0.038, length(t2))), ss(0.058, 0.044, length(t3))); }
    put(r, smax(abs(d - 0.030 * quilt) - 0.040, cut, 0.035) * 0.6, d < -0.02 ? INSIDE : tear > 0.5 ? TEARS : GAUZE, 0.42 * (1.0 - quilt), th * (berta > 0.5 ? 1.0 : -1.0));
    // えり・すそ・前の合わせの、青いふち
    vec3 n = q - vec3(0.0, 0.80, 0.02); float nr = length(n.xz / vec2(1.10, 0.90)) - 0.268 + 0.08 * n.y; put(r, (max(max(abs(nr) - 0.034, abs(n.y - 0.02 + 0.12 * n.z) - 0.120), q.z > 0.0 ? 0.030 - abs(q.x) : -1.0) - 0.012) * 0.7, nr < -0.018 ? INSIDE : NAVY, 0.0, 0.0);
    put(r, (max(abs(d - 0.028) - 0.052, abs(q.y + 0.965) - 0.045) - 0.008) * 0.55, NAVY, 0.0, 0.0);
    if (q.z > 0.0) put(r, (max(abs(d - 0.052) - 0.022, max(abs(q.x) - 0.070, abs(q.y + 0.17) - 0.77)) - 0.008) * 0.6, NAVY, 0.7 * (1.0 - ss(0.004, 0.012, abs(q.x))), 0.0);
    // 木の留め具とひも
    if (q.z > 0.0) for (int i = 0; i < 4; i++) { float y0 = 0.36 - 0.30 * float(i); vec3 v = vec3(q.x, q.y - y0, d - 0.105); put(r, capsule(v, vec3(-0.062, 0, 0), vec3(0.062, 0.0, 0), 0.036) * 0.75, WOOD, 0.0, 0.0); put(r, min(capsule(v, vec3(-0.16, 0.0, -0.035), vec3(-0.03, 0, 0.0), 0.017), capsule(v, vec3(0.16, 0.0, -0.035), vec3(0.03, 0, 0.0), 0.017)) * 0.75, i == 2 ? CORD : LEATHER, 0.0, 0.0); }
    // 肩の当て布
    vec3 s = vec3(abs(q.x), q.yz), c = s - vec3(0.620, 0.520, 0.0); c.xy = rot(-0.42) * c.xy; float e = ellipsoid(c, vec3(0.285, 0.300, 0.325)), lo = -0.13 - c.y + 0.25 * c.z * c.z;
    float g = abs(fract(c.z * 5.0 + (q.x > 0.0 ? 0.30 * sin(c.y * 14.0) : 0.0)) - 0.5) * 2.0, dash = step(0.42, fract((c.y + 0.6 * c.x) * 12.0)) * (1.0 - ss(0.07, 0.15, 1.0 - g)) * (1.0 - ss(0.20, 0.24, abs(c.z)));
    put(r, smax(abs(e - 0.016 * ss(0.0, 0.5, 1.0 - g)) - 0.030, max(lo, -0.20 - c.x), 0.02) * 0.65, e < -0.016 ? INSIDE : -lo < 0.055 ? NAVY : GAUZE, 0.0, -lo < 0.06 ? 0.0 : dash * (q.x > 0.0 ? -1.0 : 1.0));
    return r;
}

// ---- 16：左右ちがいの黒外套。右（見て左）は黒で花の種の袋（カルロ）、左（見て右）は紫で値札つきの薬びん（ヨハン） ----
vec2 oddCloak(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.12) * q.yz; q.xz = rot(0.36) * q.xz; q.y += 0.06; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, a = atan(q.x, q.z), low = 1.0 - ss(-1.0, 0.45, y), rx = 0.50 + 0.28 * low, rz = 0.34 + 0.24 * low, side = q.x < 0.0 ? BLACK : VIOLET;
    float fold = low * (0.045 * sin(a * 8.0 + 1.0) + 0.018 * sin(a * 15.0)) + 0.012 * (fbm(q * 4.0) - 0.5), k = pow(pow(abs(q.x) / rx, 2.2) + pow(abs(q.z) / rz, 2.2), 1.0 / 2.2), d = (k - 1.0) * rz - fold;
    float body = smax(d, ellipsoid(vec3(q.x, y + 0.06, q.z), vec3(0.98, 0.68, 0.80)) * step(0.0, y), 0.10), open = 0.030 + 0.16 * max(0.10 - y, 0.0), hem = -0.98 + 0.035 * sin(a * 4.0) + (q.x < 0.0 ? 0.05 * noise(vec3(a * 16.0, 1.0, 5.0)) : 0.0);
    float sh = max(abs(body) - 0.030, max(hem - y, q.z > 0.0 ? open - abs(q.x) : -1.0)); put(r, sh * 0.5, body < -0.012 ? INSIDE : (q.z > 0.0 && abs(q.x) - open < 0.045) || y - hem < 0.050 ? (q.x < 0.0 ? ASH : TRIM) : side, 0.0, 0.0);
    // 肩の短いケープ
    float e = ellipsoid(vec3(q.x, y - 0.22, q.z), vec3(0.700, 0.460, 0.560)), lo = 0.10 - 0.05 * cos(a * 6.0) - y - (q.z > 0.0 ? 0.0 : 0.05);
    put(r, max(abs(e - 0.012 * sin(a * 9.0) * ss(0.45, 0.1, y)) - 0.028, max(lo, q.z > 0.0 ? 0.022 - abs(q.x) : -1.0)) * 0.55, e < -0.012 ? INSIDE : -lo < 0.045 ? (q.x < 0.0 ? ASH : TRIM) : side, 0.0, 0.0);
    // フード。中は空
    vec3 h = q - vec3(0.0, 0.80, 0.02); float hd = ellipsoid(vec3(h.x, h.y + 0.10 * h.z, h.z), vec3(0.335, 0.390, 0.350)); hd = smin(hd, ellipsoid(h - vec3(0, 0.20, -0.22), vec3(0.17, 0.20, 0.26)), 0.12);
    float face = ellipsoid(h - vec3(0.0, -0.06, 0.34), vec3(0.225, 0.300, 0.300)); put(r, max(abs(hd) - 0.032, max(-face, -0.40 - h.y)) * 0.6, hd < -0.012 ? INSIDE : face < 0.050 ? (q.x < 0.0 ? ASH : TRIM) : side, h.x * h.x < 0.00016 && face > 0.05 ? 0.8 : 0.0, 0.0);
    put(r, (ellipsoid(q - vec3(0, 0.40, 0.55), vec3(0.082, 0.082, 0.045))) * 0.8, BRASS, 0.0, 0.0);
    // ポケット
    if (q.z > 0.0) for (int i = 0; i < 2; i++)
    {
        float sx = i == 0 ? -1.0 : 1.0; vec2 c = vec2(0.400 * sx, -0.460); float t = patchOn(q, d, c, vec2(0.185, 0.175), 0.050, 0.030, 0.06 * sx); vec2 v = rot(0.06 * sx) * (q.xy - c);
        put(r, t * 0.55, v.y > 0.120 ? (i == 0 ? ASH : TRIM) : side, 0.0, v.y > 0.120 ? 0.0 : (1.0 - ss(0.005, 0.012, abs(max(abs(v.x) - 0.185, -v.y - 0.175) + 0.030))) * step(0.45, fract((v.x + v.y) * 13.0)));
    }
    // 花の種の袋と、もう芽の出た花（見て左）。薬びんと値札（見て右）
    float mt, fd; vec3 lp = q - vec3(-0.400, -0.215, rz * 0.80 + 0.045);
    put(r, (box(vec3(rot(0.10) * (lp.xy - vec2(0.045, 0.02)), lp.z), vec3(0.105, 0.150, 0.030) - 0.01) - 0.01) * 0.8, PAPER, 0.0, 0.0);
    put(r, capsule(lp, vec3(-0.09, -0.12, 0.02), vec3(-0.115, 0.17, 0.05), 0.018) * 0.8, LEAF, 0.0, 0.0); vec3 lf = lp - vec3(-0.175, 0.045, 0.05); lf.xy = rot(-0.7) * lf.xy; put(r, ellipsoid(lf, vec3(0.085, 0.040, 0.022)) * 0.7, LEAF, 0.0, 0.0);
    fd = flower(lp - vec3(-0.120, 0.215, 0.07), vec2(0.15, 0.10), 0.150, GAUZE, mt); put(r, fd, mt, 0.0, 0.0); fd = flower(lp - vec3(0.050, 0.055, 0.045), vec2(0.0), 0.075, PINK, mt); put(r, fd, mt, 0.0, 0.0);
    vec3 bp = q - vec3(0.400, -0.215, rz * 0.80 + 0.050); bp.xy = rot(-0.10) * bp.xy; float bt = max(length(bp.xz) - 0.118, abs(bp.y + 0.03) - 0.120) - 0.018; bt = smin(bt, max(length(bp.xz) - 0.048, abs(bp.y - 0.165) - 0.065) - 0.006, 0.05); put(r, bt * 0.75, TEAL, 0.0, 0.0);
    put(r, (max(length(bp.xz) - 0.066, abs(bp.y - 0.255) - 0.045) - 0.008) * 0.8, WOOD, 0.0, 0.0); put(r, (length(vec2(length(bp.xz) - 0.062, bp.y - 0.150)) - 0.017) * 0.8, CORD, 0.0, 0.0);
    vec3 tq = bp - vec3(0.195, -0.045, 0.10); tq.xy = rot(-0.30) * tq.xy; float tg = tag(tq / 1.05) * 1.05; put(r, capsule(bp, vec3(0.05, 0.150, 0.045), vec3(0.165, 0.065, 0.10), 0.013) * 0.8, CORD, 0.0, 0.0); put(r, tg * 0.8, PAPER, max(1.0 - ss(0.010, 0.020, abs(tq.y + 0.01) + step(0.060, abs(tq.x))), 1.0 - ss(0.010, 0.020, abs(tq.y + 0.065) + step(0.045, abs(tq.x)))), 0.0);
    return r;
}

// ---- 17：羽根のない緑の帽子。ジャックの帽子から、羽根がむしり取られている。帯に、折れた軸と、赤い羽根の切れはし。つばの裏の借用書が、のぞいている ----
vec2 featherlessHat(vec3 p)
{
    vec3 q = p; q.xy = rot(0.14) * q.xy; q.yz = rot(0.38) * q.yz; q.xz = rot(0.45) * q.xz; q.y += 0.40; gLoc = q; vec2 r = vec2(9.0, 0.0);
    float y = q.y, a = atan(q.x, q.z), l = length(q.xz * vec2(1.0, 1.06)), bump = 0.020 * (fbm(q * 3.5) - 0.5) + 0.030 * exp(-dot(q - vec3(-0.30, 0.62, 0.42), q - vec3(-0.30, 0.62, 0.42)) * 14.0);
    // 山：上へ少し広がり、てっぺんは、つぶれてへこむ
    float R = 0.495 + 0.110 * ss(0.10, 1.05, y) - 0.030 * exp(-pow((y - 0.42) / 0.20, 2.0)), topY = 1.02 + 0.050 * q.x - 0.080 * (1.0 - ss(0.10, 0.52, l)) - 0.040 * q.x * q.z;
    put(r, (smax(l - R + bump, max(y - topY, -y), 0.09)) * 0.75, FELT, 0.0, 0.0);
    // つば：左右が巻き上がる
    float up = 0.34 * pow(abs(q.x) / 0.98, 3.0) - 0.10 * q.z * abs(q.z), br = length(q.xz * vec2(0.90, 1.02)) - 0.900, bd = max(abs(y - up) - 0.034, br) - 0.012;
    put(r, bd * 0.6, br > -0.052 ? FELT2 : FELT, 0.0, 0.0);
    // 帯と、真ちゅうの留め具
    float bh = max(abs(l - R + bump - 0.010) - 0.030, abs(y - 0.165) - 0.115) - 0.006, pleat = ss(0.55, 0.95, abs(fract(y * 13.0 + 0.4 * sin(a * 3.0)) - 0.5) * 2.0); put(r, (bh + 0.008 * pleat) * 0.7, PINK, pleat * 0.5, 0.0);
    vec3 b = vec3(a * R - 0.02, y - 0.165, l - R - 0.045); float bk = max(box(b, vec3(0.120, 0.135, 0.020)) - 0.012, -box(b, vec3(0.068, 0.082, 0.2))); bk = min(bk, box(b - vec3(0.01, 0, 0.012), vec3(0.085, 0.015, 0.014)) - 0.006); put(r, bk * 0.7, COIN, 0.0, 0.0);
    // 羽根のあった所：折れた軸と、残った羽枝
    vec3 o = vec3(-0.395, 0.17, 0.420); o.xz = rot(-0.45) * o.xz; o.y -= 0.40; o.yz = rot(-0.38) * o.yz; o.xy = rot(-0.14) * o.xy; vec3 v = p - o; v.xy = rot(0.34) * v.xy; v.z -= 0.10; v /= 1.25;
    put(r, max(capsule(v, vec3(0, -0.06, -0.06), vec3(0, 0.62, 0), 0.036), v.y + 0.9 * v.x - 0.54) * 0.8, BONE, 0.0, 0.0);
    float side = v.x < 0.0 ? 0.0 : 0.13, vw = (v.x < 0.0 ? 0.165 : 0.125) * ss(0.10, 0.24, v.y) - 0.045 * tri(v.y * 9.0 + (v.x < 0.0 ? 0.3 : 0.0) - abs(v.x) * 5.0), vt = max(v.y - 0.46 + side - 0.055 * tri(v.x * 15.0), 0.13 - v.y);      // ちぎれた羽枝。左右で、残り方がちがう
    put(r, max(max(abs(v.x) - vw, vt), abs(v.z + 0.4 * abs(v.x)) - 0.016) * 0.5, RED, 0.0, 0.0);
    // 帯にはさんだ借用書
    float pa = 0.62; vec3 w = vec3((a - pa) * R, y - 0.30, l - R - 0.050); w.xy = rot(-0.16) * w.xy; float pp = box(w, vec3(0.115, 0.165, 0.008)) - 0.005; put(r, pp * 0.65, PAPER, max(scrawl(w.x * 13.0, (w.y - 0.080) / 0.038, 0.0, 3.0), scrawl(w.x * 13.0, (w.y + 0.020) / 0.038, 0.5, 8.0)) * (1.0 - ss(0.080, 0.095, abs(w.x))), 0.0);
    return r;
}
