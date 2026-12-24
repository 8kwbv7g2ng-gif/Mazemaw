
// ============ 部屋 ============
// 石：床・壁・横の壁・天井・柱・くぼみ
void floorStone(vec3 p) { gGroove = 0.0; float d = p.y - blocks(p.xz + vec2(0.3, 0.1), vec2(0.86, 0.62), 3.0) * 0.32 - gRough * 0.5, g = gGroove; gGroove = 0.0; if (d < R.x) { R = vec2(d, 1.0); gGroove = g; } }
vec2 gStone = vec2(0.80, 0.36);      // 壁の石の大きさ。場面ごとに変えてよい
float stoneFace(vec2 uv, float seed, out float g) { float k = gGroove; gGroove = 0.0; float b = blocks(uv, gStone, seed); g = gGroove; gGroove = k; return b * 0.9 + gRough; }
void wallStone(vec3 p, float D) { float g, d = D - p.z - stoneFace(p.xy, 9.0, g); addG(d, 2.0, g); }
void sideStone(vec3 p, float X) { float g, s = sign(X), d = abs(X) - s * p.x - stoneFace(p.zy + 0.4, 5.0 + s, g); addG(d, 2.0, g); }
void ceilStone(vec3 p, float H) { float g, d = H - p.y - stoneFace(p.xz, 2.0, g) * 1.3; addG(d, 2.0, g); }
void columnStone(vec3 q, float r)
{
    float drum = abs(fract(q.y / 0.50) - 0.5) * 0.50, c = length(q.xz) - r - 0.045 * smoothstep(0.0, 0.05, 0.25 - drum) - gRough;
    c = min(c, min(box(q - vec3(0, 0.14, 0), vec3(r + 0.16, 0.16, r + 0.16)), box(q - vec3(0, 0.42, 0), vec3(r + 0.06, 0.09, r + 0.06))) - 0.05 - gRough); add(c, 3.0);
}
/** 奥の壁に、丸い上のくぼみ（通り道）を開ける。c＝まん中の横の位置、w＝半分の幅、h＝まっすぐな所の高さ、dep＝奥行き */
void wallArch(vec3 p, float D, float c, float w, float h, float dep)
{
    float g, g2, f = D - p.z - stoneFace(p.xy, 9.0, g); vec2 q = vec2(p.x - c, p.y - h); float arch = length(vec2(q.x, max(q.y, 0.0))) - w;
    float inner = D + dep - p.z - stoneFace(p.xy + 0.3, 4.0, g2), wl = max(f, -arch); bool fr = wl < inner || dep > 20.0; addG(min(wl, inner), 2.0, fr ? g : g2);
    float a = atan(q.y, q.x), sg = q.y > 0.0 ? abs(fract(a * 2.86) - 0.5) / 2.86 * (w + 0.18) : abs(fract(p.y / 0.42) - 0.5) * 0.42;
    add(length(vec2(max(abs(arch - 0.15) - 0.15, 0.0), max(abs(p.z - D + 0.10) - 0.24, 0.0))) - 0.035 - 0.05 * smoothstep(0.0, 0.05, (q.y > 0.0 ? 0.175 * (w + 0.18) : 0.21) - sg) - gRough, 3.0);
}
/** 長い回廊：左右の壁と、くり返すアーチ。W＝半分の幅、H＝天井 */
void hallStone(vec3 p, float X, float W, float H, float per)
{
    vec3 q = p - vec3(X, 0, 0); floorStone(p); sideStone(q, W); sideStone(q, -W);
    float g, r = length(vec2(q.x, max(q.y - H + W, 0.0))); addG((W + 0.05 - r - stoneFace(vec2(p.z, atan(q.x, max(q.y - H + W, 0.01)) * W), 7.0, g)) * 0.8, 2.0, g);
    float z = mod(p.z, per) - per * 0.5, sg = abs(fract(atan(q.y - H + W, q.x) * 2.5) - 0.5) / 2.5; float ri = max(abs(r - W) - 0.20, abs(z) - 0.20); add(ri - 0.02 - 0.03 * smoothstep(0.0, 0.05, 0.17 - sg) - gRough, 3.0);
}
/** がれきの山：c に、半径 r・高さ h */
void rubble(vec3 p, vec3 c, float r, float h, float seed)
{
    if (!near(p, c, max(r, h) + 0.5)) return;
    add((ball(p - c, vec3(r * 0.80, h * 0.80, r * 0.50)) - 0.16 * (noise(p * 3.1 + seed) - 0.5) - gRough) * 0.7, 3.0);
    for (int i = 0; i < 16; i++)
    {
        float k = float(i) + seed * 7.0, a = h1(k + 0.3) * 6.28, u = sqrt(h1(k + 5.0)), s = mix(0.12, 0.34, h1(k + 9.0)) * (0.7 + 0.3 * r) * (1.15 - 0.4 * u); vec3 o = c + vec3(cos(a) * u * r, h * (1.0 - u * 0.9) * mix(0.3, 1.0, h1(k + 2.0)), sin(a) * u * r * 0.7);
        vec3 q = p - o; q.xz = rot(q.xz, k * 1.7); q.xy = rot(q.xy, h1(k + 12.0) * 1.4 - 0.7); add(box(q, vec3(s, s * 0.62, s * 0.8)) - 0.03 - gRough * 0.7, 3.0);
    }
}
// 骨と土：床・壁・横の壁・あばらの柱
void floorDirt(vec3 p) { float d = p.y + 0.05 - (fbm(p * 1.1 + 5.0) - 0.5) * 0.36 - (fbm(p * 5.0) - 0.5) * 0.05; if (d * 0.85 < R.x) { R.y = 1.0; gGroove = 0.0; gMark = 0.0; } R.x = smin(R.x, d * 0.85, 0.30); }
float dirtFace(vec2 uv, out float root)
{
    float n = noise(vec3(uv * vec2(0.8, 1.1), 3.0)), r1 = max(1.0 - abs(n - 0.5) * 9.0, 0.0), r2 = max(1.0 - abs(noise(vec3(uv.x * 1.5 + 9.0, uv.y * 0.8, 8.0)) - 0.5) * 11.0, 0.0) * 0.8; root = r1 + r2;
    return root * 0.13 + gRough * 0.9 + (noise(vec3(uv * 1.3, 1.0)) - 0.5) * 0.55;
}
void wallDirt(vec3 p, float D) { float r, d = (D - p.z - dirtFace(p.xy, r)) * 0.75; addG(d, r > 0.4 ? 5.5 : 5.0, r); }
void sideDirt(vec3 p, float X) { float r, s = sign(X), d = (abs(X) - s * p.x - dirtFace(p.zy + s * 5.0, r)) * 0.75; addG(d, r > 0.4 ? 5.5 : 5.0, r); }
void ceilDirt(vec3 p, float H) { float r, d = (H - p.y - dirtFace(p.xz + 3.0, r) * 1.2) * 0.75; addG(d, r > 0.4 ? 5.5 : 5.0, r); }
/** あばら骨のアーチ1つ：床から立ち上がって、上で合わさる */
void ribArch(vec3 q, float W, float H, float r)
{
    vec3 m = vec3(abs(q.x), q.y, q.z); float d = tube(m, vec3(W * 0.92, -0.3, 0), vec3(W * 1.42, H * 0.62, 0.10), vec3(0.06, H, 0.0), r, r * 0.72);
    add((d - 0.012 * sin(q.y * 7.0) - gRough * 0.5) * 0.85, BONE);
}
/** 骨の通路：左右の土の壁と、くり返すあばら */
void hallBone(vec3 p, float X, float W, float H, float per)
{
    vec3 q = p - vec3(X + 0.35 * sin(p.z * 0.35), 0, 0); float r, rd = length(vec2(q.x, max(q.y - H + W, 0.0))), d = (W + 0.35 - rd - dirtFace(vec2(p.z, atan(q.x, max(q.y - 0.6, 0.05)) * 1.6), r)) * 0.72; addG(d, r > 0.4 ? 5.5 : 5.0, r);
    floorDirt(p); vec3 c = q; c.z = mod(p.z, per) - per * 0.5; ribArch(c, W, H, 0.15);
    vec3 s = q - vec3(0, H + 0.02, 0); s.z = mod(p.z, per * 0.5) - per * 0.25; add(rbox(s, vec3(0.20, 0.13, per * 0.19), 0.07) - gRough * 0.5, BONE);
}
// 肉：壁・床・血管
void roomFlesh(vec3 p, vec3 c, vec3 r)
{
    vec3 q = p - c; if (q.z < 0.0) q.z *= 0.3;      // 手前は開けておく（目が、壁の中に入らないように）
    float n = fbm(p * 1.1 + 3.0), an = atan(q.x, q.z), fold = abs(sin(an * 7.0 + n * 2.6 + p.y * 0.25)), v = max(1.0 - abs(noise(vec3(an * 4.5, p.y * 0.9, 2.0)) - 0.5) * 10.0, 0.0);
    float d = (-(length(q / r) - 1.0) * min(r.x, min(r.y, r.z)) - pow(fold, 0.6) * 0.30 - (n - 0.5) * 0.6 - v * 0.09) * 0.62; addG(d, v > 0.4 ? 7.5 : 7.0, v);
}
void floorFlesh(vec3 p)
{
    float ridge = max(1.0 - abs(noise(vec3(p.xz * 0.9, 5.0)) - 0.5) * 8.0, 0.0), d = (p.y + 0.06 - (fbm(p * 1.1 + 3.0) - 0.5) * 0.16 - ridge * 0.045 - gRough * 0.4) * 0.85;
    if (d < R.x) { R.y = 1.0; gGroove = ridge; gMark = 0.0; } R.x = smin(R.x, d, 0.4);
}
void vessel(vec3 p, vec3 a, vec3 b, vec3 c, float r1, float r2) { addS(tube(p, a, b, c, r1, r2) * 0.8 - gRough * 0.5, 8.0, 0.16); }

// ============ 小物 ============
/** 剣：原点がつば。刃は上（+y）へ長さ L、幅 w */
void pSword(vec3 q, float L, float w, float mb, float mg)
{
    float tp = 1.0 - smoothstep(L * 0.80, L, q.y), wd = max(w * (0.35 + 0.65 * tp) * step(0.0, L - q.y), 0.004);
    add((box(q - vec3(0, L * 0.5, 0), vec3(wd * mix(0.15, 1.0, tp), L * 0.5, 0.010 + 0.010 * (1.0 - min(abs(q.x) / w, 1.0)))) - 0.003) * 0.8, mb);
    add(min(capsule(q, vec3(-w * 2.6, 0.0, 0), vec3(w * 2.6, 0.0, 0), 0.024, 0.024), length(q - vec3(0, -L * 0.27, 0)) - 0.042), mg);
    add(capsule(q, vec3(0, 0, 0), vec3(0, -L * 0.25, 0), 0.022, 0.022) + 0.003 * sin(q.y * 120.0), LEATHER);
}
void pAxe(vec3 q, float L, float mb) { add(capsule(q, vec3(0), vec3(0, L, 0), 0.022, 0.020), WOOD); vec3 b = q - vec3(0.13, L - 0.12, 0); add(max(max(length(b.xy - vec2(-0.03, 0)) - 0.20, -(length(b.xy - vec2(-0.13, 0.17)) - 0.12)), max(-(length(b.xy - vec2(-0.13, -0.17)) - 0.12), abs(b.z) - 0.016 * (1.3 - b.x * 4.0))) * 0.8, mb); }
void pSpear(vec3 q, float L, float mb) { add(capsule(q, vec3(0), vec3(0, L, 0), 0.018, 0.016), WOOD); vec3 b = q - vec3(0, L + 0.12, 0); add((abs(b.x) * 2.2 + abs(b.z) * 6.0 + abs(b.y) - 0.15) * 0.30, mb); }
void pCoin(vec3 q, float r) { add(disc(q, r, 0.008) - 0.004, GOLD); }
/** 散らばった金貨：c のまわり半径 r に、n 枚 */
void pCoins(vec3 p, vec3 c, float r, float n, float seed)
{
    if (!near(p, c, r + 0.25)) return;
    for (float i = 0.0; i < n; i++) { float a = h1(i + seed) * 6.28, u = sqrt(h1(i + seed + 40.0)) * r; vec3 q = p - c - vec3(cos(a) * u, 0.012 + 0.05 * h1(i + seed + 9.0) * step(0.6, h1(i + seed + 3.0)), sin(a) * u * 0.8); q.xy = rot(q.xy, (h1(i + seed + 21.0) - 0.5) * 0.9); q.yz = rot(q.yz, (h1(i + seed + 31.0) - 0.5) * 0.9); pCoin(q, 0.060); }
}
/** 金貨の山：表面に、丸い金貨をしきつめた盛り上がり */
float coinBump(vec2 u) { float b = 0.0; for (int k = 0; k < 2; k++) { vec2 g = u * (k == 0 ? 8.0 : 9.3) + float(k) * 3.7, i = floor(g), f = fract(g) - 0.5 - (vec2(h2(i), h2(i + 7.0)) - 0.5) * 0.3; b = max(b, (0.016 + 0.022 * h2(i + 3.0)) * smoothstep(0.42, 0.36, length(f)) * (1.0 + 0.9 * dot(f, vec2(h2(i + 5.0), h2(i + 9.0)) - 0.5))); } return b; }
void pHoard(vec3 p, vec3 c, float r, float h) { vec3 q = p - c; float m = h * exp(-dot(q.xz, q.xz) / (r * r) * 1.8) * (0.8 + 0.4 * noise(q * 1.7)) - 0.05 * smoothstep(r * 0.9, r * 1.5, length(q.xz)); float d = (q.y - m - coinBump(p.xz)) * 0.55; add(d, GOLD); }
/** 宝箱：正面は -z。open＝ふたの開き（ラジアン） */
void pChest(vec3 q, float s, float open, float mw)
{
    q /= s; vec3 b = q - vec3(0, 0.20, 0); float d = max(rbox(b, vec3(0.42, 0.20, 0.27), 0.02), -box(b - vec3(0, 0.10, 0), vec3(0.37, 0.16, 0.22))), pl = 0.006 * smoothstep(0.90, 1.0, abs(sin(q.y * 24.0))); add((d + pl) * s, mw);
    float bd = min(max(abs(abs(q.x) - 0.26) - 0.035, rbox(b, vec3(0.43, 0.208, 0.282), 0.02)), rbox(b - vec3(0, -0.02, -0.28), vec3(0.055, 0.07, 0.018), 0.01)); bd = max(bd, -box(b - vec3(0, 0.10, 0), vec3(0.37, 0.16, 0.22))); add(bd * s, IRON);
    vec3 l = q - vec3(0, 0.41, 0.27); l.yz = rot(l.yz, open); l -= vec3(0, 0.0, -0.27); float cy = max(length(l.yz * vec2(1.25, 1.0)) - 0.285, -l.y); float ld = max(max(cy, abs(l.x) - 0.42), -(length(l.yz * vec2(1.25, 1.0)) - 0.245)); ld = max(ld, -(box(l, vec3(0.38, 0.2, 0.25))) - 0.5);
    add(ld * 0.8 * s, mw); add(max(max(length(l.yz * vec2(1.25, 1.0)) - 0.297, -l.y), max(abs(abs(l.x) - 0.26) - 0.035, -(length(l.yz * vec2(1.25, 1.0)) - 0.245))) * 0.8 * s, IRON);
}
void pCrate(vec3 q, vec3 b) { vec3 a = abs(q); float d = box(q, b) - 0.006 + 0.008 * smoothstep(0.92, 1.0, abs(sin(q.y * 19.0))); add(d, WOOD); float e = max(box(q, b + 0.022), -min(max(a.x - b.x + 0.06, a.y - b.y + 0.06), min(max(a.y - b.y + 0.06, a.z - b.z + 0.06), max(a.x - b.x + 0.06, a.z - b.z + 0.06)))); add(e, DARKWOOD); }
void pBarrel(vec3 q, float r, float h) { float k = r * (1.0 - 0.32 * pow((q.y - h * 0.5) / h, 2.0) * 2.0), an = atan(q.z, q.x); add((max(length(q.xz) - k + 0.006 * smoothstep(0.9, 1.0, abs(sin(an * 7.0))), abs(q.y - h * 0.5) - h * 0.5)) * 0.85, WOOD); add(max(length(q.xz) - k - 0.012, abs(abs(q.y - h * 0.5) - h * 0.28) - 0.028) * 0.85, IRON); }
void pSack(vec3 q, float s, float m) { q /= s; float f = 0.018 * sin(atan(q.z, q.x) * 9.0 + q.y * 3.0) * smoothstep(0.15, 0.5, q.y); float d = smin(ball(q - vec3(0, 0.24, 0), vec3(0.30, 0.26, 0.27)), capsule(q, vec3(0, 0.42, 0), vec3(0.02, 0.58, 0), 0.075, 0.13), 0.10) + f; add(d * 0.8 * s, m); add((length(vec2(length(q.xz) - 0.085, q.y - 0.47)) - 0.020) * s, LEATHER); }
/** つぼ・びん：横の半径 r、高さ h、首の太さ n */
float jar(vec3 q, float r, float h, float n) { float d = smin(ball(q - vec3(0, h * 0.42, 0), vec3(r, h * 0.42, r)), disc(q - vec3(0, h * 0.84, 0), n, h * 0.12), r * 0.35); d = min(d, torus(q - vec3(0, h * 0.97, 0), n, r * 0.10)); d = min(d, disc(q - vec3(0, 0.02, 0), r * 0.55, 0.02)); return max(d, -(disc(q - vec3(0, h, 0), n * 0.72, h * 0.16))) * 0.85; }
void pBottle(vec3 q, float r, float h, float m) { float d = smin(disc(q - vec3(0, h * 0.32, 0), r * 0.9, h * 0.30) - r * 0.1, disc(q - vec3(0, h * 0.78, 0), r * 0.30, h * 0.20), r * 0.7); add(d * 0.9, m); add(disc(q - vec3(0, h, 0), r * 0.32, h * 0.05) - 0.004, WOOD); }
void pBowl(vec3 q, float r, float m) { float b = max(abs(length(q - vec3(0, r * 0.95, 0)) - r) - r * 0.06, q.y - r * 0.80); add(min(b, disc(q - vec3(0, 0.01, 0), r * 0.45, 0.012)), m); }
void pCup(vec3 q, float r, float h, float m) { float k = r * (0.72 + 0.28 * q.y / h); add(max(max(length(q.xz) - k, abs(q.y - h * 0.5) - h * 0.5), -(max(length(q.xz) - k * 0.86, h * 0.12 - q.y))) * 0.8, m); }
void pCandle(vec3 q, float h, float r) { add(disc(q - vec3(0, h * 0.5, 0), r, h * 0.5) - 0.006 - 0.006 * noise(q * 30.0), M(0.0, 0.88, 0.80, 0.62)); vec3 f = q - vec3(0, h + 0.055, 0); add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.42 : f.y * 0.9, f.z)) - 0.022, FIRE); }
/** とじた本。横 b.x・厚み b.y・たて b.z */
void pBook(vec3 q, vec3 b, float m) { add(max(rbox(q, b, 0.008), -box(q - vec3(0.02, 0, 0), vec3(b.x, b.y - 0.012, b.z + 0.02))), m); add(box(q - vec3(-0.004, 0, 0), vec3(b.x - 0.012, b.y - 0.010, b.z - 0.014)), PAPER); }
/** 開いた本。上向き。s＝片側の幅 */
void pOpenBook(vec3 q, float s, float m) { float x = abs(q.x), c = 0.16 * s * sin(clamp(x / s, 0.0, 1.0) * 3.1) * (1.0 - 0.4 * x / s); vec3 a = vec3(x - s * 0.5, q.y - c - 0.02, q.z); add(box(a, vec3(s * 0.49, 0.022, s * 0.66)) * 0.7, PAPER); add(box(vec3(x - s * 0.52, q.y - c * 0.8 + 0.012, q.z), vec3(s * 0.52, 0.008, s * 0.70)) * 0.7, m); }
void pTable(vec3 q, vec3 b, float h, float m) { float pl = 0.005 * smoothstep(0.93, 1.0, abs(sin(q.z * 16.0))); add(rbox(q - vec3(0, h, 0), vec3(b.x, 0.035, b.z), 0.012) + pl, m); vec3 a = vec3(abs(q.x) - b.x + 0.10, q.y - h * 0.5, abs(q.z) - b.z + 0.09); add(min(box(a, vec3(0.040, h * 0.5, 0.040)), box(vec3(q.x, q.y - h + 0.09, abs(q.z) - b.z + 0.09), vec3(b.x - 0.10, 0.045, 0.014))) - 0.006, m); }
void pStool(vec3 q, float r, float h, float m) { add(disc(q - vec3(0, h, 0), r, 0.022) - 0.008, m); vec3 a = vec3(abs(q.x), q.y, abs(q.z)); add(capsule(a, vec3(r * 0.55, h, r * 0.55), vec3(r * 0.85, 0, r * 0.85), 0.022, 0.018), m); }
/** 椅子：座ると -z を向く */
void pChair(vec3 q, float s, float m)
{
    q /= s; vec3 a = vec3(abs(q.x), q.y, q.z); float d = min(box(q - vec3(0, 0.47, 0), vec3(0.235, 0.026, 0.225)) - 0.012, box(q - vec3(0, 0.40, 0), vec3(0.205, 0.035, 0.195)) - 0.006);
    d = min(d, min(capsule(a, vec3(0.195, 0.44, -0.185), vec3(0.205, 0.0, -0.20), 0.026, 0.021), capsule(a, vec3(0.195, 0.44, 0.195), vec3(0.205, 0.0, 0.235), 0.026, 0.021)));
    d = min(d, min(capsule(a, vec3(0.200, 0.46, 0.205), vec3(0.205, 1.18, 0.300), 0.027, 0.023), length(a - vec3(0.205, 1.215, 0.300)) - 0.036));
    vec3 t = q - vec3(0, 0.84, 0.250); t.yz = rot(t.yz, -0.13); d = min(d, (box(t - vec3(0, 0.235 - t.x * t.x * 1.3, 0), vec3(0.19, 0.050, 0.013)) - 0.008) * 0.9); d = min(d, box(t - vec3(0, -0.235, 0), vec3(0.19, 0.024, 0.012)) - 0.006);
    d = min(d, box(vec3(abs(a.x - 0.07) - 0.05, t.y, t.z), vec3(0.016, 0.23, 0.008)) - 0.004); add(d * s, m);
}
/** たき火：石の輪と、組んだまき。lit＝1で火がつく */
void pCampfire(vec3 q, float lit)
{
    float a = atan(q.z, q.x), i = floor(a / 0.698 + 0.5) * 0.698; vec3 s = q; s.xz = rot(s.xz, -i); s -= vec3(0.42, 0.06, 0); add(rbox(s, vec3(0.095, 0.085, 0.125), 0.05) - gRough, 3.0);
    for (int k = 0; k < 4; k++) { float b = float(k) * 0.80 + 0.3; vec3 d = vec3(cos(b), 0, sin(b)); add(capsule(q, d * 0.30 + vec3(0, 0.04, 0), -d * 0.06 + vec3(0, 0.26, 0), 0.040, 0.034) - gRough * 0.4, M(5.0, 0.22, 0.16, 0.14)); }
    if (lit > 0.0) for (int k = 0; k < 3; k++) { vec3 f = q - vec3((float(k) - 1.0) * 0.09, 0.24, 0.02 * float(k)); float h = k == 1 ? 0.46 : 0.30; f.x += 0.03 * sin(f.y * 14.0 + float(k)); add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.28 / h * 0.9 : f.y, f.z)) * 0.8 - 0.075, FIRE); }
}
/** 布の旗：上の横棒から下がる。b＝半分の幅、h＝長さ */
float flag(vec3 q, float b, float h) { float w = 0.035 * sin(q.x * 9.0 / b * 0.4 + q.y * 3.0) + 0.02 * sin(q.x * 23.0), cut = h - 0.10 * h * abs(sin(q.x * 9.0)) * noise(vec3(q.x * 6.0, 1.0, 2.0)) * 2.0; return (box(vec3(q.x, q.y + cut * 0.5, q.z - w * smoothstep(0.0, -h, q.y)), vec3(b, cut * 0.5, 0.006)) - 0.004) * 0.7; }
/** 草・花：茎と、5枚の花びら */
void pFlower(vec3 q, float h, float r, float m, float ms) { vec3 b = vec3(0.10 * h * sin(h * 40.0), h, 0.0); add(min(capsule(q, vec3(0), b, 0.006, 0.005), ball(q - b * 0.4 - vec3(0.03, 0, 0), vec3(0.045, 0.008, 0.018)) * 0.8), ms); vec3 f = q - b; f.yz = rot(f.yz, -0.75); float a = atan(f.z, f.x), k = floor(a / 1.2566 + 0.5) * 1.2566; vec3 e = f; e.xz = rot(e.xz, -k); e.xz = rot(f.xz, -k); add(ball(e - vec3(r * 0.62, 0.012, 0), vec3(r * 0.52, 0.012, r * 0.30)) * 0.8, m); add(length(f - vec3(0, 0.014, 0)) - r * 0.24, GOLD); }

// ============ 骨・石の体 ============
void pSkull(vec3 q, float s, float m)
{
    q /= s; vec3 a = vec3(abs(q.x), q.y, q.z); float d = smin(ball(q - vec3(0, 0.12, 0.03), vec3(0.150, 0.145, 0.175)), rbox(q - vec3(0, -0.01, -0.07), vec3(0.085, 0.075, 0.075), 0.03), 0.06);
    d = smin(d, capsule(a, vec3(0.10, 0.045, -0.09), vec3(0.125, 0.06, 0.02), 0.022, 0.018), 0.03); d = smax(d, -ball(a - vec3(0.058, 0.075, -0.150), vec3(0.042, 0.038, 0.060)), 0.012); d = max(d, -(length(vec2(q.x * 1.3, (q.y - 0.012) * 0.75)) - 0.020 + max(-q.z - 0.30, 0.0) + step(0.0, q.z)));
    float t = 0.006 * smoothstep(0.6, 1.0, abs(sin(q.x * 105.0))) * step(q.y, -0.045) * step(q.z, -0.10); add((d + t) * 0.8 * s, m);
    float j = smin(rbox(q - vec3(0, -0.115, -0.075), vec3(0.070, 0.026, 0.062), 0.02), capsule(a, vec3(0.075, -0.10, -0.04), vec3(0.095, 0.0, 0.03), 0.016, 0.014), 0.03); add((j + t) * 0.85 * s, m);
}
/** 手：手首が原点、指は上（+y）へ。curl＝指の曲げ */
float hand(vec3 q, float curl)
{
    float d = rbox(q - vec3(0, 0.13, 0), vec3(0.088, 0.105, 0.036), 0.032); d = smin(d, capsule(q, vec3(0, -0.5, 0), vec3(0, 0.05, 0), 0.075, 0.055), 0.06);
    for (int i = 0; i < 4; i++) { float x = (float(i) - 1.5) * 0.045, L = i == 0 || i == 3 ? 0.80 : 1.0; vec3 a = vec3(x, 0.22, 0), b = a + vec3(x * 0.25, 0.10 * L * cos(curl * 0.6), -0.10 * L * sin(curl * 0.6)), c = b + vec3(x * 0.10, 0.09 * L * cos(curl * 1.5), -0.09 * L * sin(curl * 1.5)); d = smin(d, min(capsule(q, a, b, 0.023, 0.020), capsule(q, b, c, 0.020, 0.015)), 0.018); }
    vec3 a = vec3(0.075, 0.07, -0.01), b = vec3(0.145, 0.15, -0.03 - 0.04 * curl), c = vec3(0.150, 0.225, -0.05 - 0.08 * curl); return smin(d, min(capsule(q, a, b, 0.030, 0.023), capsule(q, b, c, 0.022, 0.016)), 0.025);
}
/** 歯：根は下。高さ約1 */
float tooth(vec3 q) { float c = rbox(q - vec3(0, 0.62, 0), vec3(0.34, 0.27, 0.30), 0.15); c -= 0.045 * (sin(q.x * 11.0 + 1.0) * sin(q.z * 11.0)) * smoothstep(0.7, 0.9, q.y); vec3 a = vec3(abs(q.x), q.y, abs(q.z)); return smin(c, capsule(a, vec3(0.19, 0.42, 0.13), vec3(0.17, -0.08, 0.10), 0.145, 0.035), 0.16) * 0.8; }
/** 立っている、ずきんとマントの人。高さ h。face＝0で顔は影、1で白い仮面 */
void pCloak(vec3 q, float h, float m, float face)
{
    q /= h; float an = atan(q.x, q.z), w = mix(0.235, 0.105, smoothstep(0.0, 0.80, q.y)), fo = 0.014 * sin(an * 11.0 + noise(q * 5.0) * 2.5) * (1.1 - q.y); float d = max(length(q.xz * vec2(1.0, 1.18)) - w - fo, max(q.y - 0.80, -q.y));
    vec3 a = vec3(abs(q.x), q.y, q.z); d = smin(d, ball(q - vec3(0, 0.765, 0.005), vec3(0.150, 0.060, 0.095)), 0.05); d = smin(d, capsule(a, vec3(0.135, 0.745, 0), vec3(0.165, 0.52, -0.045), 0.045, 0.055), 0.03);
    float ho = smin(ball(q - vec3(0, 0.895, 0.010), vec3(0.088, 0.108, 0.100)), capsule(q, vec3(0, 0.95, 0.05), vec3(0, 0.91, 0.12), 0.05, 0.02), 0.06); ho = smin(ho, d, 0.035); float op = ball(q - vec3(0, 0.878, -0.075), vec3(0.058, 0.078, 0.062)); add(smax(ho, -op, 0.012) * 0.75 * h, m);
    if (face < 0.5) add((ball(q - vec3(0, 0.878, -0.030), vec3(0.058, 0.074, 0.050))) * h, M(0.0, 0.05, 0.04, 0.06));
    else { vec3 f = q - vec3(0, 0.880, -0.060); vec3 fa = vec3(abs(f.x), f.y, f.z); float k = smax(ball(f, vec3(0.050, 0.070, 0.034)), -ball(fa - vec3(0.021, 0.014, -0.034), vec3(0.015, 0.008, 0.02)), 0.004); k = smax(k, -max(abs(length(f.xy - vec2(0, 0.010)) - 0.044) - 0.0035, f.y + 0.018 + abs(f.x) * 0.2), 0.003); add(k * 0.8 * h, M(0.0, 0.92, 0.88, 0.78)); }
}
/** 丸い小さな獣：正面は -z。s＝大きさ。ears＝耳の長さ */
void pBeast(vec3 q, float s, float m, float ears)
{
    q /= s; vec3 a = vec3(abs(q.x), q.y, q.z); float fu = 0.010 * (noise(q * 24.0) - 0.5) + 0.016 * (noise(q * vec3(58.0, 20.0, 58.0)) - 0.5);
    float d = smin(ball(q - vec3(0, 0.27, 0.10), vec3(0.27, 0.25, 0.33)), ball(q - vec3(0, 0.47, -0.17), vec3(0.205, 0.185, 0.195)), 0.12); d = smin(d, ball(q - vec3(0, 0.42, -0.33), vec3(0.085, 0.065, 0.075)), 0.06);
    vec3 e = a - vec3(0.125, 0.60, -0.13); e.xy = rot(e.xy, 0.32); d = smin(d, smax(ball(e - vec3(0, 0.09 * ears, 0), vec3(0.062, 0.13 * ears, 0.040)), -ball(e - vec3(0, 0.09 * ears, -0.035), vec3(0.036, 0.095 * ears, 0.022)), 0.01), 0.04);
    d = smin(d, capsule(a, vec3(0.13, 0.12, -0.12), vec3(0.13, 0.03, -0.20), 0.062, 0.050), 0.05); d = smin(d, capsule(q, vec3(0.0, 0.22, 0.40), vec3(0.22, 0.20, 0.56), 0.07, 0.04), 0.06); add((d - fu) * 0.75 * s, m);
    add((length(a - vec3(0.082, 0.505, -0.330)) - 0.034) * s, M(6.0, 0.10, 0.07, 0.05)); add(ball(q - vec3(0, 0.445, -0.402), vec3(0.030, 0.021, 0.02)) * s, M(6.0, 0.15, 0.09, 0.10));
}
