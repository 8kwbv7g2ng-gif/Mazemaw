// 商人と店の5案（見本）。迷宮の広間（tools/backdrop/shape.glsl の stoneHall など）の前に、店と商人を置く。
// render.mjs が、shape.glsl の広間の部分の後ろに、このファイルをつなげて使う。座標は shape.glsl と同じ（x=右、y=上、z=奥）。
uniform int uShop;       // 0=ボッカ 1=ガラ 2=アカリ婆 3=ノロ 4=アギト（5=ホムラ 6=イト 7=カラン 8=キラ 9=リンとロンは more.glsl）

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float ell3(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float cyl(vec3 p, float h, float r) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float cylx(vec3 p, float h, float r) { return cyl(p.yxz, h, r); }
float cylz(vec3 p, float h, float r) { return cyl(p.xzy, h, r); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
float cone(vec3 p, float h, float r1, float r2)
{
    vec2 q = vec2(length(p.xz), p.y), k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2.0 * h);
    vec2 ca = vec2(q.x - min(q.x, q.y < 0.0 ? r1 : r2), abs(q.y) - h), cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
    return (cb.x < 0.0 && ca.y < 0.0 ? -1.0 : 1.0) * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
vec2 U(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }

// 材質の番号（色は render.mjs の表）
const float OCHRE = 20.0, DARK = 21.0, LEATHER = 22.0, SKINC = 23.0, GOBLIN = 24.0, PLANK = 25.0, BRASS = 26.0, BEARD = 27.0, RED = 28.0, SHELL = 29.0, GUM = 30.0, TOOTH = 31.0;
const float PAPER = 33.0, GREENGL = 34.0, REDGL = 35.0, HAIR = 36.0, NAVY = 37.0, VOID = 38.0, EYE_M = 39.0, STRAW = 40.0, GLOWP = 41.0, SLUG = 42.0, TONGUE = 43.0, SOOT = 32.0, STONE = 44.0, CROW = 45.0, REDHAIR = 46.0, STEELM = 47.0, FACEW = 48.0, HOT = 49.0, IRON = 11.0, WOOD = 12.0, FIRE = 10.0;

vec2 lamp3(vec3 p, vec3 c, float s) { vec3 q = p - c; float b = length(q) - 0.36 * s; if (b > 0.25) return vec2(b, IRON); vec2 r = lantern(q / s, vec3(0)); r.x *= s; return r; }

/** 小びん */
vec2 bottle(vec3 p, float m)
{
    float d = smin(ell3(p - vec3(0, 0.07, 0), vec3(0.065, 0.07, 0.065)), cyl(p - vec3(0, 0.15, 0), 0.05, 0.022), 0.03);
    return U(vec2(d, m), cyl(p - vec3(0, 0.21, 0), 0.018, 0.026), WOOD);
}

/** 棚の品物：びん・巻物・つぼ・箱・頭の骨を、並べる */
vec2 wares(vec3 p, float x0, float x1, float seed)
{
    const float W = 0.25;
    float i = clamp(floor((p.x - x0) / W), 0.0, floor((x1 - x0) / W) - 1.0), k = h1(i * 1.7 + seed);
    vec3 q = vec3(p.x - x0 - (i + 0.5) * W, p.y, p.z);
    if (k < 0.36) return bottle(q * 0.8, k < 0.2 ? GREENGL : REDGL) * vec2(1.2, 1.0);
    if (k < 0.54) { vec3 r = q - vec3(0, 0.05, 0); float d = min(cylz(r - vec3(0.05, 0, 0), 0.10, 0.045), min(cylz(r + vec3(0.05, 0, 0), 0.10, 0.045), cylz(r - vec3(0, 0.085, 0), 0.10, 0.045))); return vec2(d, PAPER); }
    if (k < 0.72) { vec2 r = vec2(max(ell3(q - vec3(0, 0.10, 0), vec3(0.10, 0.11, 0.10)), q.y - 0.17), LEATHER); return U(r, torus(q - vec3(0, 0.17, 0), 0.062, 0.018), LEATHER); }
    if (k < 0.88) return U(vec2(box(q - vec3(0, 0.065, 0), vec3(0.09, 0.06, 0.07)) - 0.008, WOOD), box(q - vec3(0, 0.075, -0.075), vec3(0.018, 0.022, 0.008)) - 0.004, BRASS);
    return U(vec2(smin(length(q - vec3(0, 0.10, 0)) - 0.078, box(q - vec3(0, 0.04, -0.045), vec3(0.03, 0.03, 0.03)) - 0.012, 0.03), TOOTH), length(vec3(abs(q.x) - 0.03, q.y - 0.10, q.z + 0.066)) - 0.021, VOID);
}

/** 木の板。継ぎ目のみぞ入り */
float plank(vec3 p, vec3 b) { float g = abs(fract(p.x / 0.62 + 0.3) - 0.5) * 0.62; return box(p, b) - 0.012 + 0.012 * (1.0 - smoothstep(0.0, 0.02, g)); }

// ================= 1：荷運びのボッカ =================
vec2 bokka(vec3 w)
{
    vec3 p = w - vec3(-1.42, 0.0, 3.35);
    float bd = length((p - vec3(0.05, 1.05, 0.15)) * vec3(1.0, 0.75, 1.0)) - 1.05; if (bd > 0.3) return vec2(bd, OCHRE);
    p.xz = rot(0.30) * p.xz;
    float an = atan(p.x, -p.z), n = noise(p * 9.0);
    vec3 q = vec3(abs(p.x) - 0.17, p.y, p.z);
    vec2 r = vec2(smin(capsule(q, vec3(0, 0.08, -0.16), vec3(0, 0.10, 0.05), 0.085, 0.10), capsule(q, vec3(0, 0.12, 0.03), vec3(0, 0.45, 0.0), 0.10, 0.115), 0.05), LEATHER);
    r = U(r, torus(q - vec3(0, 0.34, 0.01), 0.108, 0.026), DARK);
    // 外套（すそに向かって、ひだとほつれ）
    float fold = 0.022 * sin(an * 10.0 + n * 3.0) * smoothstep(1.0, 0.3, p.y);
    float hem = 0.30 + 0.05 * noise(vec3(an * 7.0, 1.0, 2.0));
    float coat = smin(cone(p - vec3(0, 0.56, 0), 0.30, 0.43, 0.36), ell3(p - vec3(0, 0.98, 0.0), vec3(0.42, 0.40, 0.33)), 0.14) - fold;
    coat = max(coat, hem - p.y);
    float open = abs(p.x) - 0.05 - 0.10 * abs(p.y - 0.80);
    r = U(r, coat * 0.8, (open < 0.0 && p.z < 0.0) ? DARK : OCHRE);
    float ring = length(p.xz * vec2(1.0, 1.10));
    r = U(r, (length(vec2(ring - 0.392, (p.y - 0.80) * 0.55)) - 0.034) * 0.8, LEATHER);
    r = U(r, box(p - vec3(0, 0.80, -0.385), vec3(0.055, 0.045, 0.012)) - 0.012, BRASS);
    r = U(r, box(p - vec3(0.24, 0.72, -0.31), vec3(0.07, 0.075, 0.04)) - 0.02, LEATHER);
    r = U(r, box(p - vec3(-0.25, 0.70, -0.30), vec3(0.055, 0.09, 0.035)) - 0.02, LEATHER);
    // 荷ひも
    vec3 s = vec3(abs(p.x), p.y, p.z);
    r = U(r, capsule(s, vec3(0.24, 1.26, -0.22), vec3(0.29, 0.86, -0.315), 0.030, 0.030), LEATHER);
    // 毛皮の肩かけと、えり巻き
    r = U(r, ell3(p - vec3(0, 1.21, 0.02), vec3(0.40, 0.15, 0.30)) * 0.7 - 0.035 * noise(p * vec3(26.0, 9.0, 26.0)), DARK);
    r = U(r, torus((p - vec3(0, 1.32, -0.02)) * vec3(1.0, 0.85, 1.0), 0.17, 0.072) - 0.012 * sin(an * 6.0 + p.y * 30.0), RED);
    vec3 sc = p - vec3(0.20, 1.10, -0.345); sc.xy = rot(-0.12) * sc.xy; sc.yz = rot(-0.22) * sc.yz;
    r = U(r, max(box(sc - vec3(0.0, 0.0, 0.012 * sin(sc.x * 60.0)), vec3(0.075, 0.20, 0.010)) - 0.012, -0.155 - 0.03 * noise(vec3(p.x * 60.0, 1.0, 1.0)) - sc.y) * 0.7, abs(sc.y + 0.10) < 0.012 || abs(sc.y + 0.065) < 0.006 ? STRAW : RED);
    // 顔（頭身を下げるため、頭だけ少し大きくする）
    const vec3 HB = vec3(0.0, 1.32, -0.05); const float HS = 1.20;
    vec3 f = (p - HB) / HS + HB, u = vec3(abs(f.x), f.yz); vec2 k = vec2(1e5, SKINC);
    float head = ell3(f - vec3(0, 1.50, -0.05), vec3(0.158, 0.175, 0.165));
    head = smin(head, ell3(f - vec3(0, 1.485, -0.225), vec3(0.046, 0.042, 0.048)), 0.03);
    head = smin(head, ell3(u - vec3(0.085, 1.465, -0.165), vec3(0.052, 0.035, 0.042)), 0.03);
    k = U(k, head, SKINC);
    k = U(k, ell3(u - vec3(0.064, 1.530, -0.200), vec3(0.021, 0.020, 0.014)), VOID);
    float strand = 0.006 * sin(f.x * 70.0 + f.y * 22.0 + n * 5.0) + 0.016 * noise(vec3(f.x * 34.0, f.y * 7.0, f.z * 20.0));
    float beard = smin(ell3(f - vec3(0, 1.375, -0.135), vec3(0.178, 0.130, 0.120)), capsule(f, vec3(0, 1.32, -0.18), vec3(0.03, 1.02, -0.32), 0.135, 0.030), 0.10);
    k = U(k, (beard + strand) * 0.7, BEARD);
    k = U(k, (capsule(u, vec3(0.012, 1.440, -0.262), vec3(0.150, 1.400, -0.215), 0.038, 0.012) + strand * 0.4) * 0.7, BEARD);
    k = U(k, capsule(u, vec3(0.030, 1.574, -0.212), vec3(0.112, 1.572, -0.178), 0.020, 0.015) * 0.8, BEARD);
    // 帽子
    k = U(k, max(ell3(f - vec3(0, 1.645, -0.01), vec3(0.180, 0.185, 0.185)), 1.64 - f.y), LEATHER);
    k = U(k, torus(f - vec3(0, 1.655, -0.015), 0.158, 0.040) * 0.7 - 0.022 * noise(f * 34.0), DARK);
    // 帽子の上に上げた、ほこりよけの眼鏡
    vec3 gl = vec3(u.x - 0.068, f.y - 1.722, f.z + 0.172); k = U(k, length(vec2(length(gl.xy) - 0.046, gl.z)) - 0.013, BRASS); k = U(k, ell3(gl, vec3(0.044, 0.044, 0.014)), GREENGL);
    r = U(r, k.x * HS, k.y);
    // 左（画面の左）の腕：杖をにぎる
    float arm = smin(capsule(p, vec3(-0.36, 1.16, 0.0), vec3(-0.53, 0.88, -0.10), 0.125, 0.11), capsule(p, vec3(-0.53, 0.88, -0.10), vec3(-0.50, 1.00, -0.36), 0.11, 0.088), 0.05);
    r = U(r, arm - 0.010 * sin(p.y * 40.0 + n * 6.0), OCHRE);
    r = U(r, ell3(p - vec3(-0.50, 1.04, -0.44), vec3(0.072, 0.075, 0.070)), LEATHER);
    r = U(r, capsule(p, vec3(-0.50, 0.0, -0.46), vec3(-0.50, 1.86, -0.44), 0.024, 0.021) + 0.005 * sin(p.y * 24.0), WOOD);
    r = U(r, capsule(p, vec3(-0.50, 1.84, -0.44), vec3(-0.33, 1.90, -0.50), 0.018, 0.012), IRON);
    // 右の腕：品物へ、手のひらを向ける
    arm = smin(capsule(p, vec3(0.36, 1.16, 0.0), vec3(0.56, 0.90, -0.10), 0.125, 0.11), capsule(p, vec3(0.56, 0.90, -0.10), vec3(0.76, 1.00, -0.30), 0.11, 0.092), 0.05);
    r = U(r, arm - 0.010 * sin(p.y * 40.0 + n * 6.0), OCHRE);
    float hand = ell3(p - vec3(0.86, 1.03, -0.38), vec3(0.075, 0.030, 0.062));
    for (int i = 0; i < 4; i++) { float f = float(i); hand = smin(hand, capsule(p, vec3(0.90, 1.035, -0.41 + f * 0.026), vec3(0.985 - 0.012 * abs(f - 1.5), 1.065, -0.435 + f * 0.036), 0.017, 0.013), 0.012); }
    hand = smin(hand, capsule(p, vec3(0.84, 1.04, -0.42), vec3(0.88, 1.11, -0.47), 0.018, 0.013), 0.015);
    r = U(r, hand * 0.9, LEATHER);
    // 背負った荷物：木の枠に、箱・丸めた布・つぼ
    vec3 b = p - vec3(0, 0, 0.44);
    r = U(r, box(vec3(abs(b.x) - 0.40, b.y - 1.15, b.z), vec3(0.028, 0.92, 0.035)) - 0.008, WOOD);
    r = U(r, box(b - vec3(0, 1.10, 0.02), vec3(0.36, 0.34, 0.17)) - 0.02, PLANK);
    r = U(r, ell3(b - vec3(-0.13, 1.60, 0.0), vec3(0.27, 0.17, 0.19)) * 0.8 - 0.012 * sin(b.x * 30.0 + n * 4.0), PAPER);
    r = U(r, ell3(b - vec3(0.22, 1.60, 0.0), vec3(0.20, 0.17, 0.18)) * 0.8, GREENGL);
    vec3 roll = b - vec3(0.02, 1.86, -0.02);
    r = U(r, cylx(roll, 0.47, 0.125) - 0.01, NAVY);
    r = U(r, length(vec2(length(roll.yz) - 0.132, max(abs(abs(roll.x) - 0.26) - 0.022, 0.0))) - 0.010, LEATHER);
    r = U(r, length(vec2(abs(abs(roll.x) - 0.478), length(roll.yz) - 0.062)) - 0.012, DARK);
    r = U(r, max(abs(ell3(b - vec3(0.56, 1.44, -0.08), vec3(0.13, 0.13, 0.11))) - 0.012, b.y - 1.50), IRON);
    r = U(r, capsule(b, vec3(0.42, 1.76, -0.05), vec3(0.56, 1.56, -0.08), 0.010, 0.010), IRON);
    return r * vec2(0.9, 1.0);
}

vec2 stall1(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.0, 3.4), vec3(1.9, 1.15, 0.65)); if (bd > 0.3) return vec2(bd, PLANK);
    float n = noise(p * 6.0);
    // 台：荷箱を並べた上に、布をかける
    vec2 r = vec2(plank(p - vec3(0.95, 0.545, 3.22), vec3(1.62, 0.020, 0.30)), PLANK);
    float fx = 0.018 * sin(p.x * 17.0 + n * 3.0) * smoothstep(0.56, 0.05, p.y), hem = 0.07 + 0.035 * noise(vec3(p.x * 8.0, 0.0, 3.0));
    float cl = max(box(p - vec3(0.95, 0.30, 2.93 + fx), vec3(1.10, 0.29, 0.008)) - 0.008, hem - p.y);
    // 布の印：灯り（輪と炎）
    vec2 e = vec2(p.x - 0.97, p.y - 0.215); float em = min(abs(length(e) - 0.115) - 0.012, max(length(vec2(e.x * (1.0 + 7.0 * max(e.y, 0.0)), e.y * 0.75 + 0.012)) - 0.048, -0.2));
    float side = min(abs(abs(p.x - 0.95) - 1.02) - 0.012, abs(p.y - hem - 0.045) - 0.008);
    r = U(r, cl * 0.7, min(em, side) < 0.0 && p.z < 2.96 + fx ? STRAW : NAVY);
    vec3 q = p - vec3(0.0, 0.26, 3.25); q.x = abs(q.x - 0.95) - 1.36;
    r = U(r, box(q, vec3(0.20, 0.25, 0.24)) - 0.015, PLANK);
    r = U(r, box(vec3(q.x, abs(q.y) - 0.17, q.z), vec3(0.215, 0.022, 0.255)) - 0.006, IRON);
    // 柱と、奥の棚
    vec3 c = vec3(abs(p.x - 0.95) - 1.62, p.y, p.z);
    r = U(r, box(c - vec3(0, 1.02, 3.60), vec3(0.035, 1.02, 0.035)) - 0.006, WOOD);
    r = U(r, box(p - vec3(0.95, 1.00, 3.72), vec3(1.60, 0.016, 0.16)) - 0.006, PLANK);
    r = U(r, box(p - vec3(0.95, 1.42, 3.72), vec3(1.60, 0.016, 0.16)) - 0.006, PLANK);
    vec2 g = wares(p - vec3(0.0, 1.02, 3.70), -0.62, 2.52, 4.0); r = U(r, g.x, g.y);
    g = wares(p - vec3(0.0, 1.44, 3.70), -0.62, 2.52, 9.0); r = U(r, g.x, g.y);
    // 日よけ：つぎはぎの布
    float x = (p.x - 0.95) / 1.62, sag = 0.10 * (1.0 - x * x), y = 1.93 - sag + (p.z - 3.05) * 0.18 + 0.012 * sin(p.x * 13.0 + n * 3.0);
    float roof = max(max(abs(p.y - y) - 0.012, abs(p.x - 0.95) - 1.70), abs(p.z - 3.33) - 0.36);
    float lap = 0.13 + 0.05 * abs(sin(p.x * 6.6));
    float val = max(max(abs(p.z - 2.98 - 0.012 * sin(p.x * 19.0)) - 0.010, abs(p.x - 0.95) - 1.70), abs(p.y - y + lap * 0.5) - lap * 0.5);
    float pat = h2(floor(vec2(p.x * 1.9, 1.0)));
    r = U(r, min(roof, val) * 0.55, pat < 0.30 ? OCHRE : pat < 0.42 ? RED : NAVY);
    return r;
}

// ================= 2：小鬼のガラ =================
vec2 gara(vec3 w)
{
    vec3 p = w - vec3(-1.48, 0.0, 3.25);
    float bd = length((p - vec3(0.0, 0.95, 0.0)) * vec3(0.9, 0.75, 1.0)) - 1.0; if (bd > 0.3) return vec2(bd, GOBLIN);
    p.xz = rot(0.22) * p.xz;
    // 腰かけの宝箱
    vec2 r = vec2(box(p - vec3(0, 0.23, 0.08), vec3(0.50, 0.21, 0.30)) - 0.015, PLANK);
    r = U(r, max(cylx(p - vec3(0, 0.40, 0.08), 0.51, 0.315), 0.42 - p.y) , PLANK);
    vec3 c = vec3(abs(abs(p.x) - 0.25) - 0.22, p.y, p.z);
    r = U(r, max(box(c - vec3(0, 0.23, 0.08), vec3(0.035, 0.225, 0.315)) - 0.012, -1.0), BRASS);
    r = U(r, max(cylx(c - vec3(0, 0.40, 0.08), 0.035, 0.332), 0.42 - p.y), BRASS);
    r = U(r, box(p - vec3(0, 0.36, -0.245), vec3(0.06, 0.075, 0.015)) - 0.012, BRASS);
    r = U(r, box(p - vec3(0, 0.35, -0.268), vec3(0.012, 0.028, 0.006)), VOID);
    // 小鬼。座っている
    vec3 g = (p - vec3(0, 0.70, 0.02)) / 1.12, s = vec3(abs(g.x), g.yz); float n = noise(g * 10.0), an = atan(g.x, -g.z);
    float leg = smin(capsule(s, vec3(0.11, 0.06, -0.08), vec3(0.20, 0.07, -0.32), 0.085, 0.072), capsule(s, vec3(0.20, 0.07, -0.32), vec3(0.215, -0.24, -0.34), 0.068, 0.045), 0.04);
    float gd = 1.0; vec2 k = vec2(leg, DARK);
    float foot = smin(ell3(s - vec3(0.235, -0.30, -0.42), vec3(0.075, 0.045, 0.125)), capsule(s, vec3(0.215, -0.20, -0.34), vec3(0.22, -0.28, -0.35), 0.042, 0.05), 0.04);
    for (int i = 0; i < 3; i++) foot = smin(foot, length(s - vec3(0.185 + float(i) * 0.052, -0.315, -0.535 + abs(float(i) - 1.0) * 0.02)) - 0.030, 0.02);
    k = U(k, foot, GOBLIN);
    // 大きすぎる外套
    float coat = smin(ell3(g - vec3(0, 0.28, 0.0), vec3(0.27, 0.27, 0.22)), cone(g - vec3(0, 0.06, 0.03), 0.10, 0.36, 0.27), 0.10) - 0.018 * sin(an * 9.0 + n * 4.0) * smoothstep(0.45, 0.0, g.y);
    k = U(k, coat * 0.8, (abs(g.x) < 0.045 + 0.22 * max(g.y - 0.16, 0.0) && g.z < 0.0) ? RED : OCHRE);
    for (int i = 0; i < 3; i++) k = U(k, length(g - vec3(0.085 + 0.02 * float(i), 0.17 + 0.085 * float(i), -0.225 + 0.012 * float(i))) - 0.018, BRASS);
    k = U(k, (torus((g - vec3(0, 0.52, -0.01)) * vec3(1.0, 0.8, 1.0), 0.185, 0.060) - 0.02 * n) * 0.8, OCHRE);
    // 頭
    vec3 h = g - vec3(0, 0.74, -0.05); h.xy = rot(-0.07) * h.xy; vec3 t = vec3(abs(h.x), h.yz);
    float head = smin(ell3(h, vec3(0.235, 0.20, 0.205)), ell3(h - vec3(0, -0.105, -0.045), vec3(0.205, 0.115, 0.175)), 0.08);
    head = smin(head, ell3(t - vec3(0.095, 0.095, -0.165), vec3(0.085, 0.030, 0.045)), 0.04);
    float ear = capsule(vec3(t.x, t.y, t.z * 1.9), vec3(0.20, 0.02, 0.02), vec3(0.62, 0.17, 0.10), 0.105, 0.008) * 0.75;
    head = smin(head, ear, 0.05);
    float nose = smin(capsule(h, vec3(0, 0.02, -0.19), vec3(0.005, -0.045, -0.33), 0.042, 0.052), length(t - vec3(0.042, -0.045, -0.26)) - 0.034, 0.03);
    head = smin(head, nose, 0.03);
    // 口：にやり。面に、色で描く（歯は1本おき）
    float cy = h.y + 0.150 - 1.1 * h.x * h.x - 0.10 * h.x, mth = GOBLIN;
    if (h.z < -0.08 && t.x < 0.165 && abs(cy) < 0.036 * (1.0 - pow(t.x / 0.165, 4.0))) { float f = fract(h.x * 19.0 + 0.25); mth = abs(cy - (fract(h.x * 9.5 + 0.12) < 0.5 ? 0.012 : -0.010)) < 0.020 && f > 0.16 ? TOOTH : VOID; }
    if (abs(length(vec2(t.x * 0.85, t.y * 1.5)) - 0.0) < -1.0) mth = VOID;
    k = U(k, head * 0.85, mth);
    vec3 ey = t - vec3(0.098, 0.045, -0.172);
    k = U(k, length(ey) - 0.052, (length(h.xy - vec2(sign(h.x) * 0.098 + 0.014, 0.040)) < 0.017) ? VOID : EYE_M);
    k = U(k, max(length(ey - vec3(0, 0.004, 0.0)) - 0.060, 0.030 - ey.y + (0.10 - t.x) * 0.35), GOBLIN);
    k = U(k, length(vec2(length((t - vec3(0.50, 0.075, 0.03)).xy) - 0.036, t.z - 0.03)) - 0.009, BRASS);
    // 拾ったかぶと（大きすぎて、傾いている）
    vec3 m = h - vec3(-0.01, 0.105, 0.015); m.xy = rot(0.16) * m.xy;
    float dent = 0.030 * exp(-dot(m - vec3(0.12, 0.16, -0.17), m - vec3(0.12, 0.16, -0.17)) * 110.0);
    k = U(k, max(ell3(m, vec3(0.262, 0.255, 0.250)) + dent, -m.y) * 0.9, IRON);
    k = U(k, torus(m - vec3(0, 0.012, 0), 0.262, 0.026), BRASS);
    k = U(k, box(m - vec3(0, 0.125, -0.02), vec3(0.018, 0.135, 0.245)) * 0.8 - 0.004 + max(0.0, length(m.yz / vec2(0.275, 0.268)) - 1.0) * 0.4, BRASS);
    float fe = capsule(vec3(m.x, m.y, m.z), vec3(-0.18, 0.22, 0.05), vec3(-0.44, 0.52, 0.14), 0.045, 0.014);
    fe = min(fe, capsule(m, vec3(-0.44, 0.52, 0.14), vec3(-0.60, 0.47, 0.18), 0.050, 0.006));
    k = U(k, (fe - 0.022 * abs(sin(m.x * 60.0 + m.y * 45.0))) * 0.6, RED);
    // 腕：片手で財布、片手でコイン
    float a = smin(capsule(g, vec3(-0.24, 0.42, 0.0), vec3(-0.40, 0.24, -0.10), 0.088, 0.080), capsule(g, vec3(-0.40, 0.24, -0.10), vec3(-0.27, 0.17, -0.28), 0.080, 0.075), 0.04);
    a = min(a, smin(capsule(g, vec3(0.24, 0.42, 0.0), vec3(0.44, 0.30, -0.10), 0.088, 0.080), capsule(g, vec3(0.44, 0.30, -0.10), vec3(0.54, 0.48, -0.20), 0.080, 0.080), 0.04));
    k = U(k, a - 0.008 * sin(g.y * 60.0), OCHRE);
    float hd = ell3(g - vec3(-0.21, 0.165, -0.34), vec3(0.060, 0.055, 0.050));
    hd = min(hd, ell3(g - vec3(0.57, 0.565, -0.235), vec3(0.058, 0.060, 0.045)));
    for (int i = 0; i < 3; i++) { float f = float(i); hd = smin(hd, capsule(g, vec3(0.545 + f * 0.030, 0.60, -0.25), vec3(0.53 + f * 0.050, 0.685 - 0.015 * f, -0.285), 0.020, 0.013), 0.012); }
    hd = smin(hd, capsule(g, vec3(0.525, 0.565, -0.26), vec3(0.48, 0.64, -0.30), 0.020, 0.013), 0.012);
    k = U(k, hd, GOBLIN);
    vec3 co = g - vec3(0.535, 0.745, -0.300); co.xz = rot(0.25) * co.xz;
    k = U(k, cylz(co, 0.010, 0.085) - 0.004, abs(length(co.xy) - 0.060) < 0.008 ? WOOD : BRASS);
    k = U(k, smin(ell3(g - vec3(-0.17, 0.06, -0.36), vec3(0.095, 0.095, 0.075)), cyl(g - vec3(-0.185, 0.155, -0.35), 0.02, 0.035), 0.05), LEATHER);
    r = U(r, k.x * 1.12, k.y);
    return r * vec2(0.88, 1.0);
}

vec2 stall2(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.1, 3.6), vec3(1.95, 1.25, 1.0)); if (bd > 0.3) return vec2(bd, PLANK);
    float n = noise(p * 5.0);
    // 台：外れた扉を、たるにのせる
    vec3 d = p - vec3(0.95, 0.545, 3.22); d.xy = rot(0.012) * d.xy;
    vec2 r = vec2(plank(d, vec3(1.62, 0.030, 0.30)), PLANK);
    r = U(r, box(vec3(abs(d.x) - 1.05, d.y, d.z), vec3(0.055, 0.040, 0.31)) - 0.006, IRON);
    r = U(r, length(vec3(abs(abs(d.x) - 1.05) , d.y, d.z + 0.312)) - 0.026, IRON);
    r = U(r, length(vec2(length(p.xy - vec2(0.95, 0.44)) - 0.062, p.z - 2.90)) - 0.013, BRASS);
    for (int i = 0; i < 3; i++)
    {
        vec3 b = p - vec3(-0.25 + float(i) * 1.20, 0.25, 3.25); float R = 0.27 - b.y * b.y * 0.75, l = length(b.xz), ang = atan(b.x, b.z);
        r = U(r, max(l - R - 0.008 * smoothstep(0.0, 0.05, abs(fract(ang * 2.2) - 0.5) / 2.2), abs(b.y) - 0.255) * 0.9, WOOD);
        r = U(r, max(l - R - 0.018, abs(abs(b.y) - 0.13) - 0.022) * 0.9, IRON);
    }
    // 柱：大きな剣と槍
    vec2 s = sword((p - vec3(-0.60, 0.02, 2.96)) / 2.05, vec3(0), vec3(0.02, 1.0, 0.03)); r = U(r, s.x * 2.05, s.y);
    r = U(r, capsule(p, vec3(2.52, 0.0, 3.05), vec3(2.47, 1.95, 3.05), 0.028, 0.024), WOOD);
    // 屋根：盾をうろこのように並べる
    for (int j = 0; j < 2; j++)
    {
        float W = 0.52, off = j == 0 ? 0.0 : 0.26, i = clamp(round((p.x + 0.55 - off) / W), 0.0, j == 0 ? 6.0 : 5.0), k = h1(i * 2.3 + float(j) * 7.0);
        vec3 q = p - vec3(-0.55 + off + i * W, 1.80 + float(j) * 0.17 + 0.05 * (k - 0.5), 3.02 + float(j) * 0.16);
        q.yz = rot(0.55) * q.yz; q.xy = rot((k - 0.5) * 0.8) * q.xy;
        float l = length(q.xy), dome = abs(q.z + 0.07 - 0.55 * l * l) - 0.014;
        bool kite = k > 0.66; if (kite) l = max(abs(q.x) * 1.18, max(l, 0.0) * (q.y < 0.0 ? 0.80 : 1.0));
        float cross = min(abs(q.x), abs(q.y));
        float m = k < 0.22 ? RED : k < 0.45 ? NAVY : k < 0.66 ? PLANK : (cross < 0.028 ? BRASS : GREENGL);
        r = U(r, max(dome, l - 0.285) * 0.75, l > 0.248 ? IRON : m);
        r = U(r, (length(q + vec3(0, 0, 0.075)) - 0.060) * 0.85, BRASS);
    }
    // 奥：がらくたの山
    vec3 h = p - vec3(1.0, 0.45, 4.1); float hill = ell3(h, vec3(1.65, 0.95, 0.42)) - 0.16 * fbm(p * 5.5);
    r = U(r, hill * 0.6, noise(p * 21.0) > 0.70 ? BRASS : n < 0.42 ? LEATHER : DARK);
    vec2 gg = wares(p - vec3(0.0, 1.27 - 0.22 * (p.x - 1.0) * (p.x - 1.0), 3.80), -0.05, 2.0, 6.0); r = U(r, gg.x * 0.8, gg.y);
    for (int i = 0; i < 4; i++) { float f = float(i); vec2 z = sword((p - vec3(-0.15 + f * 0.75, 1.05, 3.85)) / 1.1, vec3(0), vec3((h1(f + 3.0) - 0.5) * 1.5, 1.0, -0.05)); r = U(r, z.x * 1.1, z.y); }
    // 台の下に、手書きの札（丸の印）
    vec3 c = p - vec3(0.95, 0.22, 2.88); c.xy = rot(-0.08) * c.xy; float o = length(c.xy);
    r = U(r, box(c, vec3(0.20, 0.125, 0.010)) - 0.006, (abs(o - 0.075) < 0.011 || (o < 0.030)) && c.z < 0.0 ? RED : PLANK);
    // こぼれたコイン
    vec3 q = p - vec3(0.0, 0.592, 3.0); float i = clamp(round((q.x) / 0.16), -3.0, 14.0), k = h1(i + 0.7);
    if (k > 0.45) r = U(r, cyl(q - vec3(i * 0.16, 0.015 * k, (k - 0.6) * 0.22), 0.008 + 0.022 * k, 0.040), BRASS);
    return r;
}

// ================= 3：灯り売りのアカリ婆 =================
vec2 akari(vec3 w)
{
    vec3 p = w - vec3(-1.45, 0.0, 3.25);
    float bd = length((p - vec3(0.05, 0.9, -0.1)) * vec3(1.0, 0.8, 1.0)) - 0.95; if (bd > 0.3) return vec2(bd, STRAW);
    p.xz = rot(0.38) * p.xz;
    float an = atan(p.x, -p.z), n = noise(p * 9.0);
    vec3 s = vec3(abs(p.x), p.yz);
    vec2 r = vec2(ell3(s - vec3(0.12, 0.06, -0.12), vec3(0.075, 0.06, 0.14)), WOOD);
    r = U(r, cone(p - vec3(0, 0.38, 0.03), 0.32, 0.30, 0.24) - 0.018 * sin(an * 9.0 + n * 3.0), OCHRE);
    // 前かけ（印つき）
    r = U(r, max(cone(p - vec3(0, 0.40, 0.0), 0.24, 0.305, 0.27) - 0.012, max(abs(p.x) - 0.17, p.z)), NAVY);
    // みの（わらの肩かけ）：3段
    for (int i = 0; i < 3; i++)
    {
        float f = float(i), y = 0.70 + f * 0.17, lean = -0.05 - f * 0.055, rag = 0.050 * noise(vec3(an * 16.0, f, 1.0)) + 0.018 * sin(an * 46.0);
        vec3 q = p - vec3(0, y, lean); float c = cone(q, 0.13, 0.44 - f * 0.065, 0.27 - f * 0.055) - 0.012 * sin(an * 46.0 + p.y * 12.0);
        r = U(r, max(c, -(q.y + 0.13 - rag)) * 0.65, STRAW);
    }
    // 顔：かさの下に、とがった鼻と、しわの笑い口
    vec3 h = p - vec3(0, 1.19, -0.24); vec3 t = vec3(abs(h.x), h.yz);
    float head = ell3(h, vec3(0.128, 0.150, 0.135));
    head = smin(head, ell3(h - vec3(0, -0.105, -0.055), vec3(0.070, 0.050, 0.060)), 0.04);
    head = smin(head, capsule(h, vec3(0, -0.005, -0.12), vec3(0, -0.050, -0.205), 0.026, 0.022), 0.025);
    head = smin(head, ell3(t - vec3(0.066, -0.035, -0.095), vec3(0.042, 0.032, 0.036)), 0.025);
    float mo = abs(h.y + 0.085 - 3.0 * h.x * h.x), wr = min(abs(length(vec2(t.x - 0.060, h.y - 0.020)) - 0.030), 1.0);
    r = U(r, head, h.z < -0.05 && ((mo < 0.0055 && t.x < 0.062) || (wr < 0.0050 && h.y > 0.018 && t.x > 0.03)) ? VOID : SKINC);
    r = U(r, (ell3(h - vec3(0, 0.0, 0.055), vec3(0.150, 0.150, 0.120)) - 0.010 * sin(h.y * 60.0 + h.x * 40.0)) * 0.8, HAIR);
    r = U(r, capsule(t, vec3(0.125, 0.0, -0.05), vec3(0.135, -0.20, -0.09), 0.030, 0.018) + 0.004 * sin(h.y * 70.0), HAIR);
    // かさ
    vec3 k = h - vec3(0, 0.140, 0.01); k.yz = rot(0.20) * k.yz; float l = length(k.xz), ka = atan(k.x, k.z);
    float hat = max(abs(k.y - 0.20 + l * 0.50) - 0.012, l - 0.47) * 0.85 - 0.004 * sin(ka * 40.0);
    r = U(r, hat, (abs(l - 0.20) < 0.012 || l > 0.448) ? RED : STRAW);
    // 腕：前へ灯りをさし出す。もう片手は、つえ
    float a = smin(capsule(p, vec3(0.20, 0.95, -0.10), vec3(0.40, 0.76, -0.24), 0.085, 0.080), capsule(p, vec3(0.40, 0.76, -0.24), vec3(0.56, 0.86, -0.42), 0.080, 0.070), 0.04);
    a = min(a, smin(capsule(p, vec3(-0.20, 0.95, -0.10), vec3(-0.40, 0.72, -0.20), 0.085, 0.080), capsule(p, vec3(-0.40, 0.72, -0.20), vec3(-0.40, 0.76, -0.42), 0.080, 0.068), 0.04));
    r = U(r, a - 0.008 * sin(p.y * 50.0 + n * 5.0), OCHRE);
    float hd = min(ell3(p - vec3(0.60, 0.905, -0.47), vec3(0.046, 0.050, 0.042)), ell3(p - vec3(-0.40, 0.79, -0.49), vec3(0.046, 0.050, 0.046)));
    r = U(r, hd, SKINC);
    r = U(r, capsule(p, vec3(-0.40, 0.0, -0.52), vec3(-0.40, 1.02, -0.49), 0.020, 0.024) + 0.006 * sin(p.y * 31.0), WOOD);
    r = U(r, smin(length(p - vec3(-0.40, 1.03, -0.49)) - 0.040, capsule(p, vec3(-0.40, 1.03, -0.49), vec3(-0.32, 1.07, -0.50), 0.03, 0.022), 0.02), WOOD);
    return r * vec2(0.9, 1.0);
}

vec2 stall3(vec3 p)
{
    float bd = box(p - vec3(0.65, 1.05, 3.4), vec3(2.6, 1.15, 0.6)); if (bd > 0.3) return vec2(bd, PLANK);
    // 台：引き出しがならぶ薬だんす
    vec3 c = p - vec3(0.95, 0.27, 3.26);
    vec2 r = vec2(box(c, vec3(1.60, 0.255, 0.28)) - 0.012, WOOD);
    r = U(r, plank(p - vec3(0.95, 0.548, 3.22), vec3(1.66, 0.018, 0.34)), PLANK);
    vec2 cell = vec2(0.32, 0.165), id = vec2(clamp(floor(c.x / cell.x), -5.0, 4.0), clamp(floor((c.y + 0.25) / cell.y), 0.0, 2.0)), q = vec2(c.x - (id.x + 0.5) * cell.x, c.y + 0.25 - (id.y + 0.5) * cell.y);
    float out1 = h2(id + 3.0) > 0.86 ? 0.06 : 0.0;
    r = U(r, box(vec3(q, c.z + 0.285 + out1 * 0.5), vec3(0.138, 0.062, 0.012 + out1)) - 0.008, PLANK);
    r = U(r, length(vec3(q.x, q.y, c.z + 0.318 + out1 * 1.5)) - 0.020, BRASS);
    r = U(r, box(vec3(abs(c.x) - 1.60, abs(c.y) - 0.21, c.z + 0.25), vec3(0.055, 0.045, 0.05)) - 0.004, BRASS);
    // 天秤棒を、二またの支えにかける
    float sag = 0.05 * cos((p.x - 0.95) * 0.8);
    r = U(r, capsule(vec3(p.x, p.y - sag, p.z), vec3(-0.95, 1.96, 3.25), vec3(2.85, 1.96, 3.25), 0.034, 0.034) * 0.9, WOOD);
    vec3 f = vec3(p.x - (p.x < 0.9 ? -0.70 : 2.60), p.y, p.z);
    r = U(r, capsule(f, vec3(0, 0, 3.27), vec3(0, 1.80, 3.25), 0.034, 0.028), WOOD);
    r = U(r, min(capsule(f, vec3(0, 1.80, 3.25), vec3(0.10, 2.08, 3.25), 0.026, 0.018), capsule(f, vec3(0, 1.80, 3.25), vec3(-0.10, 2.08, 3.25), 0.026, 0.018)), WOOD);
    // つるした灯り：紙の丸いもの・長いもの・鉄のランタンを、交ぜる
    float i = clamp(round((p.x + 0.36) / 0.44), 0.0, 6.0), k = h1(i * 3.1 + 1.0), y = 1.62 - 0.12 * h1(i + 4.0);
    vec3 g = p - vec3(-0.36 + i * 0.44, y, 3.20 + 0.08 * k);
    r = U(r, capsule(g, vec3(0, 0.15, 0), vec3(0, 2.0 - y, 0), 0.007, 0.007), IRON);
    if (k < 0.62)
    {
        bool lng = k < 0.30; float rib = 0.006 * sin(g.y * 150.0), rad = lng ? 0.095 : 0.145;
        float b = lng ? min(cyl(g, 0.12, rad) - 0.02, 1.0) : ell3(g, vec3(0.145, 0.125, 0.145));
        r = U(r, (b + rib) * 0.8, GLOWP);
        r = U(r, cyl(vec3(g.x, abs(g.y) - (lng ? 0.145 : 0.122), g.z), 0.012, 0.062), WOOD);
        r = U(r, capsule(g, vec3(0, -0.14, 0), vec3(0, -0.25, 0), 0.010, 0.018), RED);
    }
    else { vec2 z = lamp3(g, vec3(0, -0.02, 0), 1.0); r = U(r, z.x, z.y); }
    // 奥の棚の品
    r = U(r, box(p - vec3(0.95, 1.02, 3.76), vec3(1.55, 0.014, 0.13)) - 0.005, PLANK);
    vec2 z = wares(p - vec3(0.0, 1.04, 3.74), -0.58, 2.48, 2.0); r = U(r, z.x, z.y);
    return r * vec2(0.9, 1.0);
}

// ================= 4：殻の店のノロ =================
vec2 noro(vec3 w)
{
    vec3 p = w - vec3(-1.42, 0.0, 3.25);
    float bd = box(p - vec3(0.6, 0.9, 0.2), vec3(1.6, 1.05, 0.7)); if (bd > 0.3) return vec2(bd, SLUG);
    vec3 g = p; g.xz = rot(0.20) * g.xz;
    float n = fbm(p * 7.0), an = atan(g.x, -g.z);
    // はう体と、持ち上げた首
    float b = capsule(p * vec3(1, 1.25, 1), vec3(-0.10, 0.10, -0.10), vec3(2.2, 0.16, 0.70), 0.30, 0.42) * 0.8;
    b = smin(b, capsule(g, vec3(0.10, 0.20, 0.10), vec3(-0.02, 0.75, 0.05), 0.36, 0.27), 0.16);
    b = smin(b, capsule(g, vec3(-0.02, 0.75, 0.05), vec3(0.0, 1.16, -0.08), 0.26, 0.205), 0.10);
    vec3 h = g - vec3(0.0, 1.22, -0.13), t = vec3(abs(h.x), h.yz);
    b = smin(b, ell3(h, vec3(0.225, 0.190, 0.215)), 0.08);
    b = smin(b, ell3(h - vec3(0, -0.055, -0.13), vec3(0.150, 0.085, 0.120)), 0.05);
    b = smin(b, ell3(t - vec3(0.115, -0.010, -0.150), vec3(0.055, 0.042, 0.042)), 0.03);
    b -= 0.030 * smoothstep(0.45, 0.75, n) * smoothstep(-0.25, 0.10, h.z + 0.1);
    b = smin(b, capsule(t, vec3(0.095, 0.13, -0.02), vec3(0.205, 0.46, -0.06), 0.045, 0.034), 0.05);
    float mo = abs(h.y + 0.092 - 1.4 * h.x * h.x);
    vec2 r = vec2(b * 0.75, h.z < -0.12 && mo < 0.008 && t.x < 0.125 ? VOID : SLUG);
    // 目（つのの先）
    vec3 e = t - vec3(0.212, 0.50, -0.07); vec2 pu = vec2(h.x - sign(h.x) * 0.212 - 0.018, h.y - 0.490);
    r = U(r, length(e) - 0.076, (length(pu * vec2(1.0, 0.72)) < 0.026 && h.z < -0.07) ? VOID : EYE_M);
    r = U(r, max(length(e) - 0.085, 0.030 - e.y - e.z * 0.35), SLUG);
    r = U(r, (length(vec2(length((vec3(h.x - 0.212, h.y - 0.50, h.z + 0.135)).xy) - 0.078, h.z + 0.140)) - 0.011), BRASS);
    r = U(r, capsule(h, vec3(0.288, 0.48, -0.14), vec3(0.27, -0.10, -0.16), 0.005, 0.005), BRASS);
    // 口ひげ
    float st = 0.007 * sin(h.x * 80.0 + h.y * 60.0);
    float mu = smin(capsule(t, vec3(0.012, -0.045, -0.255), vec3(0.150, -0.105, -0.215), 0.036, 0.030), capsule(t, vec3(0.150, -0.105, -0.215), vec3(0.225, -0.42, -0.190), 0.030, 0.008), 0.03);
    r = U(r, (mu + st) * 0.8, HAIR);
    // 肩かけ（留め具つき）
    float fold = 0.018 * sin(an * 9.0 + n * 5.0) * smoothstep(1.0, 0.5, g.y);
    float sh = cone(g - vec3(0.02, 0.72, 0.03), 0.24, 0.42, 0.26) - 0.02 - fold; sh = max(sh, 0.47 + 0.05 * noise(vec3(an * 8.0, 2.0, 0.0)) - g.y);
    r = U(r, sh * 0.75, OCHRE);
    r = U(r, (torus((g - vec3(0.0, 0.98, 0.0)) * vec3(1.0, 0.8, 1.0), 0.225, 0.052) - 0.010 * sin(an * 14.0)) * 0.8, OCHRE);
    r = U(r, cylz(g - vec3(0.0, 0.93, -0.292), 0.018, 0.050) - 0.006, length(g.xy - vec2(0.0, 0.93)) < 0.024 ? GREENGL : BRASS);
    // 小さな手（触手）で、帳面を持つ
    float a = min(capsule(g, vec3(0.30, 0.66, -0.20), vec3(0.42, 0.60, -0.42), 0.058, 0.040), capsule(g, vec3(-0.26, 0.66, -0.24), vec3(-0.06, 0.58, -0.47), 0.058, 0.040));
    r = U(r, a, SLUG);
    vec3 k = g - vec3(0.18, 0.62, -0.49); k.yz = rot(-0.55) * k.yz; k.z += 0.10 * abs(k.x);
    r = U(r, box(k, vec3(0.235, 0.145, 0.014)) - 0.006, LEATHER);
    r = U(r, box(k - vec3(0, 0, 0.026), vec3(0.215, 0.130, 0.016)) - 0.003, PAPER);
    return r * vec2(0.92, 1.0);
}

vec2 stall4(vec3 p)
{
    float bd = box(p - vec3(1.0, 1.1, 3.75), vec3(2.0, 1.35, 1.0)); if (bd > 0.3) return vec2(bd, SHELL);
    // うずまきの殻
    vec3 q = p - vec3(1.05, 1.05, 4.10); q.xy = rot(1.55) * q.xy;      // 殻の口が、体のある左下を向くように回す
    float B = 0.175, r0 = 0.85, rad = length(q.xy) + 1e-4, a = atan(q.y, q.x), m = (log(rad / r0) / B - a) / 6.2832, d = 1e5, row = 0.0;
    for (int i = 0; i < 2; i++)
    {
        float k = min(floor(m) + float(i), 0.0), th = a + 6.2832 * k; if (k > -0.5 && a > 2.2) th -= 6.2832;
        float R = r0 * exp(B * th), z = length(vec2(rad - R, q.z)) - R * 0.50; if (z < d) { d = z; row = th; }
    }
    float grow = sin(row * 34.0 + noise(p * 4.0) * 3.0);
    d = d - 0.010 * grow - 0.02 * noise(p * 7.0);
    vec2 r = vec2(d * 0.62, sin(row * 6.0 + noise(p * 3.0) * 2.0) > 0.55 ? LEATHER : SHELL);
    // 殻にあけた丸窓
    for (int i = 0; i < 3; i++)
    {
        vec3 c = i == 0 ? vec3(0.06, 1.41, 3.50) : i == 1 ? vec3(1.00, 1.88, 3.60) : vec3(1.70, 1.31, 3.68); vec3 o = p - c;
        r = U(r, cylz(o - vec3(0, 0, 0.20), 0.24, 0.118), min(abs(o.x), abs(o.y)) < 0.012 ? WOOD : GLOWP);
        r = U(r, length(vec2(length(o.xy) - 0.130, max(abs(o.z - 0.14) - 0.17, 0.0))) - 0.026, WOOD);
    }
    // 台：殻からつるした板と、縄
    r = U(r, plank(p - vec3(0.95, 0.545, 3.12), vec3(1.62, 0.024, 0.26)), PLANK);
    vec3 c = vec3(abs(p.x - 0.95) - 1.52, p.y, p.z);
    r = U(r, capsule(c, vec3(0, 0.56, 2.92), vec3(-0.10, 1.95, 3.42), 0.018, 0.018) + 0.004 * sin(p.y * 90.0 + p.x * 40.0), STRAW);
    r = U(r, torus((c - vec3(0, 0.56, 2.92)).xzy, 0.040, 0.016), STRAW);
    // 台のふちに下がる布
    float hem = 0.30 + 0.07 * abs(sin(p.x * 5.2));
    r = U(r, max(box(p - vec3(0.95, 0.40, 2.86 + 0.012 * sin(p.x * 21.0)), vec3(1.45, 0.13, 0.006)) - 0.006, hem - p.y) * 0.7, abs(p.y - hem - 0.04) < 0.010 ? STRAW : GREENGL);
    // きのこ
    for (int j = 0; j < 3; j++) { float f = float(j); vec3 o = p - vec3(0.35 + f * 0.62, 0.0, 3.05 + 0.1 * h1(f)); float s = 0.7 + 0.5 * h1(f + 2.0); o /= s; r = U(r, capsule(o, vec3(0), vec3(0.01, 0.14, 0), 0.026, 0.020) * s, TOOTH); r = U(r, max(ell3(o - vec3(0.01, 0.13, 0), vec3(0.10, 0.075, 0.10)), 0.135 - o.y) * s * 0.9, RED); }
    return r;
}

// ================= 5：迷宮の口のアギト =================
vec2 agito(vec3 w)
{
    vec3 p = w - vec3(-1.42, 0.0, 3.25);
    float bd = length((p - vec3(0.1, 1.0, 0.0)) * vec3(0.9, 0.72, 1.0)) - 0.95; if (bd > 0.3) return vec2(bd, OCHRE);
    p.xz = rot(0.28) * p.xz;
    float an = atan(p.x, -p.z), n = noise(p * 8.0); vec3 s = vec3(abs(p.x), p.yz);
    // 細い外套。すそは、とけて床につながる
    float tail = 0.10 + 0.22 * noise(vec3(an * 5.0, 3.0, 1.0)), fold = 0.020 * sin(an * 8.0 + n * 3.0) * smoothstep(1.1, 0.3, p.y);
    float coat = smin(cone(p - vec3(0, 0.62, 0), 0.50, 0.33, 0.185), ell3(p - vec3(0, 1.08, 0), vec3(0.28, 0.13, 0.18)), 0.12) - fold;
    vec2 r = vec2(max(coat, tail - p.y) * 0.75, (abs(p.x) < 0.030 + 0.13 * max(p.y - 0.90, 0.0) && p.z < 0.0) ? DARK : OCHRE);
    float root = 1e5; for (int i = 0; i < 5; i++) { float f = float(i) * 1.2566 + 0.4; root = smin(root, capsule(p, vec3(0, 0.55, 0), vec3(sin(f) * 0.40, 0.0, -cos(f) * 0.34), 0.10, 0.045), 0.06); }
    r = U(r, root * 0.9, GUM);
    for (int i = 0; i < 4; i++) r = U(r, length(p - vec3(0.055, 0.46 + 0.15 * float(i), -0.285 + 0.036 * float(i))) - 0.020, BRASS);
    r = U(r, (length(vec2(length(p.xz * vec2(1.0, 1.1)) - 0.262, (p.y - 0.74) * 0.6)) - 0.022) * 0.8, LEATHER);
    // えり
    r = U(r, (torus((p - vec3(0, 1.215, -0.01)) * vec3(1.0, 0.75, 1.0), 0.125, 0.062) - 0.012 * sin(an * 7.0 + p.y * 40.0)) * 0.8, RED);
    r = U(r, capsule(p, vec3(0, 1.12, 0), vec3(0, 1.30, 0), 0.050, 0.045), GUM);
    // 頭は、灯火隊のランタン。炎に、目と口がある
    vec3 h = p - vec3(0, 1.53, 0); h.xy = rot(-0.10) * h.xy; h /= 1.72; vec3 t = vec3(abs(h.x), h.yz);
    float ang = atan(h.z, h.x), l = length(h.xz);
    float hd = max(length(vec2(l - 0.100, mod(ang + 0.52, 1.0472) * 0.100 - 0.052)) - 0.0075, abs(h.y) - 0.125);
    float cap = min(cyl(vec3(h.x, abs(h.y) - 0.130, h.z), 0.008, 0.112) - 0.004, cone(h - vec3(0, 0.168, 0), 0.030, 0.092, 0.035));
    r = U(r, hd * 1.72 * 0.8, IRON); r = U(r, cap * 1.72, BRASS);
    r = U(r, (length(vec2(length(h.xy - vec2(0, 0.235)) - 0.038, h.z)) - 0.008) * 1.72, IRON);
    float fl = length(vec3(h.x, max(h.y + 0.02, 0.0) * 0.62 + min(h.y + 0.02, 0.0), h.z)) - 0.077 - 0.004 * sin(h.y * 60.0);
    bool face = h.z < 0.0 && (length((t.xy - vec2(0.029, 0.008)) * vec2(1.0, 0.62)) < 0.0125 || (abs(h.y + 0.042 - 5.5 * h.x * h.x) < 0.0062 && t.x < 0.046));
    r = U(r, fl * 1.72 * 0.7, face ? VOID : FIRE);
    // 長い腕
    float a = smin(capsule(p, vec3(0.23, 1.09, 0.0), vec3(0.46, 0.78, -0.12), 0.070, 0.060), capsule(p, vec3(0.46, 0.78, -0.12), vec3(0.78, 0.92, -0.32), 0.060, 0.058), 0.04);
    a = min(a, smin(capsule(p, vec3(-0.23, 1.09, 0.0), vec3(-0.44, 0.76, -0.08), 0.070, 0.060), capsule(p, vec3(-0.44, 0.76, -0.08), vec3(-0.36, 1.00, -0.34), 0.060, 0.058), 0.04));
    r = U(r, a - 0.007 * sin(p.y * 55.0 + n * 5.0), OCHRE);
    float hn = min(ell3(p - vec3(0.86, 0.955, -0.365), vec3(0.056, 0.026, 0.042)), ell3(p - vec3(-0.345, 1.06, -0.385), vec3(0.042, 0.050, 0.030)));
    for (int i = 0; i < 4; i++) { float f = float(i); hn = smin(hn, capsule(p, vec3(0.89, 0.955, -0.395 + f * 0.018), vec3(1.02 - 0.012 * abs(f - 1.5), 0.965 + 0.015 * f, -0.43 + f * 0.040), 0.014, 0.008), 0.010); hn = smin(hn, capsule(p, vec3(-0.372 + f * 0.018, 1.09, -0.39), vec3(-0.41 + f * 0.044, 1.215 - 0.012 * abs(f - 1.5), -0.42), 0.014, 0.008), 0.010); }
    r = U(r, hn * 0.9, DARK);
    // 背中から、口へつながる管
    vec3 v = w;
    r = U(r, tube(v, vec3(-1.42, 0.95, 3.45), vec3(-1.15, 1.55, 3.95), vec3(-0.62, 1.55, 3.70), 0.085, 0.12) - 0.015 * sin(v.x * 45.0) , GUM);
    return r * vec2(0.9, 1.0);
}

vec2 stall5(vec3 p)
{
    float bd = box(p - vec3(0.95, 1.05, 3.6), vec3(2.25, 1.45, 1.0)); if (bd > 0.3) return vec2(bd, GUM);
    float n = fbm(p * 3.0), fine = noise(p * 14.0);
    // 肉の壁に開いた、大きな口
    vec2 c = vec2(p.x - 0.95, p.y - 1.13); float e = ellipse(c, vec2(1.72, 0.92)), zf = 3.42 + 0.10 * c.x * c.x * 0.35;
    float wall = max(ellipse(c, vec2(2.30, 1.55)) - 0.22 * n, max(-e, abs(p.z - zf - 0.45) - 0.42)) ;
    float lip = length(vec2(e - 0.10, (p.z - zf) * 0.9)) - 0.170 - 0.07 * n - 0.012 * sin(atan(c.y * 1.8, c.x) * 34.0);
    float d = smin(wall, lip, 0.18) - 0.012 * fine;
    vec2 r = vec2(d * 0.62, GUM);
    r = U(r, max(p.z * -1.0 + 4.28, e - 0.1) + 0.0, VOID);
    // 歯
    float dt = 1e5;
    for (int i = -5; i <= 5; i++)
    {
        float f = float(i), x = 0.95 + f * 0.305 + 0.07 * (h1(f + 2.0) - 0.5), k = x - 0.95, y = 0.92 * sqrt(max(0.0, 1.0 - k * k / (1.72 * 1.72)));
        float L = mix(0.26, 0.48, h1(f * 3.1 + 5.0)) * (abs(f) > 4.5 ? 0.7 : 1.0);
        dt = min(dt, capsule(p, vec3(x, 1.13 + y + 0.05, 3.40 + 0.035 * k * k), vec3(x - k * 0.04, 1.13 + y - L, 3.24 + 0.035 * k * k), 0.150, 0.010));
        if (abs(f) > 3.5) dt = min(dt, capsule(p, vec3(x, 1.13 - y - 0.05, 3.38), vec3(x - k * 0.04, 1.13 - y + L, 3.28), 0.13, 0.012));
    }
    r = U(r, dt * 0.85 - 0.005 * fine, TOOTH);
    // 舌が、台になる
    vec3 t = p - vec3(0.95, 0.455, 3.25); float tx = t.x / 1.50;
    float tg = ell3(t, vec3(1.55, 0.115, 0.46)); tg = smin(tg, ell3(t - vec3(0.0, -0.17, -0.30), vec3(1.10, 0.23, 0.14)), 0.16);
    tg += 0.030 * exp(-t.x * t.x * 260.0) - 0.010 * smoothstep(0.35, 0.7, noise(p * 26.0)) ;
    r = U(r, tg * 0.7, TONGUE);
    // 飲みこまれた宝
    for (int i = 0; i < 4; i++) { float f = float(i); vec2 z = sword((p - vec3(0.05 + f * 0.62, 0.36, 3.62)) / 1.15, vec3(0), vec3((h1(f + 5.0) - 0.5) * 1.1, 1.0, 0.1)); r = U(r, z.x * 1.15, z.y); }
    vec3 q = p - vec3(0.0, 0.575, 3.10); float i = clamp(round(q.x / 0.15), -2.0, 15.0), k = h1(i + 1.7);
    if (k > 0.4) r = U(r, cyl(q - vec3(i * 0.15, -0.035 * pow((i * 0.15 - 0.95) / 1.0, 2.0), (k - 0.6) * 0.3), 0.010 + 0.02 * k, 0.040), BRASS);
    return r;
}

// ---- 全体 ----
int nLamp() { return 3; }
/** 灯りの場所と強さ。w＝強さ */
vec4 shopLamp(int i)
{
    if (uShop == 0) return i == 0 ? vec4(-1.70, 1.56, 2.72, 0.85) : i == 1 ? vec4(2.05, 1.52, 3.10, 0.60) : vec4(-0.42, 1.50, 3.12, 0.60);
    if (uShop == 1) return i == 0 ? vec4(-0.45, 1.36, 2.85, 0.80) : i == 1 ? vec4(2.15, 1.40, 2.95, 0.70) : vec4(-2.25, 0.62, 2.75, 0.50);
    if (uShop == 2) return i == 0 ? vec4(-0.85, 0.72, 2.60, 0.85) : i == 1 ? vec4(0.30, 1.50, 2.90, 0.65) : vec4(1.70, 1.50, 2.90, 0.65);
    if (uShop == 3) return i == 0 ? vec4(-0.52, 1.30, 2.90, 0.85) : i == 1 ? vec4(2.30, 1.35, 2.95, 0.65) : vec4(0.62, 1.95, 3.20, 0.35);
    if (uShop == 5) return i == 0 ? vec4(1.00, 0.95, 3.45, 0.95) : i == 1 ? vec4(-0.52, 1.46, 2.92, 0.80) : vec4(2.42, 1.44, 2.95, 0.55);
    if (uShop == 6) return i == 0 ? vec4(-2.00, 0.95, 2.45, 0.49) : i == 1 ? vec4(0.10, 0.78, 2.80, 0.62) : vec4(1.80, 0.78, 2.80, 0.62);
    if (uShop == 7) return i == 0 ? vec4(-1.40, 1.14, 2.98, 0.55) : i == 1 ? vec4(0.05, 0.84, 2.92, 0.80) : vec4(1.90, 0.84, 2.92, 0.80);
    if (uShop == 8) return i == 0 ? vec4(-0.45, 1.38, 2.90, 0.85) : i == 1 ? vec4(2.32, 1.38, 2.92, 0.70) : vec4(-2.10, 1.10, 2.40, 0.40);
    if (uShop == 9) return i == 0 ? vec4(-0.62, 1.36, 2.72, 0.80) : i == 1 ? vec4(2.32, 1.38, 2.78, 0.70) : vec4(-1.75, 1.15, 2.35, 0.49);
    return i == 0 ? vec4(-1.42, 1.53, 3.20, 0.75) : i == 1 ? vec4(0.95, 1.05, 3.55, 0.70) : vec4(-1.30, 1.45, 2.70, 0.55);
}
/** 画面に見えるランタン（shopLamp と同じ場所） */
vec2 shopLanterns(vec3 p, vec2 r)
{
    for (int i = 0; i < 3; i++)
    {
        bool on = uShop == 0 || uShop == 1 || (uShop == 2 && i == 0) || (uShop == 3 && i < 2) || (uShop == 5 && i > 0) || ((uShop == 8 || uShop == 9) && i < 2);
        if (!on) continue;
        vec4 c = shopLamp(i); float s = (uShop == 2 ? 1.15 : 1.0); vec2 z = lamp3(p, c.xyz, s); r = U(r, z.x, z.y);
        if (!(uShop == 2) && !(uShop == 1 && i == 2) && !(uShop == 0 && i == 0)) r = U(r, capsule(p, c.xyz + vec3(0, 0.33, 0), vec3(c.x, 1.92, c.z + 0.12), 0.007, 0.007), IRON);
    }
    return r;
}

vec2 scene(vec3 p)
{
    vec2 a = uFloor == 0 ? stoneHall(p) : uFloor == 1 ? ribHall(p) : heartHall(p); float g = gGroove;
    vec2 b = uShop == 0 ? bokka(p) : uShop == 1 ? gara(p) : uShop == 2 ? akari(p) : uShop == 3 ? noro(p) : uShop == 4 ? agito(p) : uShop == 5 ? homura(p) : uShop == 6 ? ito(p) : uShop == 7 ? karan(p) : uShop == 8 ? kira(p) : twins(p);
    b = opU(b, uShop == 0 ? stall1(p) : uShop == 1 ? stall2(p) : uShop == 2 ? stall3(p) : uShop == 3 ? stall4(p) : uShop == 4 ? stall5(p) : uShop == 5 ? stall6(p) : uShop == 6 ? stall7(p) : uShop == 7 ? stall8(p) : uShop == 8 ? stall9(p) : stall10(p));
    b = shopLanterns(p, b);
    gGroove = b.x < a.x ? 0.0 : g;
    return opU(a, b);
}

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);
    vec3 ro = vec3(0.0, EYE, 0.0), rd = normalize(vec3((px.x - 400.0) / FOCAL, (HORIZON - px.y) / FOCAL, 1.0));
    float t = 1.6; vec2 r = vec2(1.0, 0.0);
    for (int i = 0; i < 200; i++) { r = scene(ro + rd * t); if (r.x < 0.0005 * t || t > 42.0) break; t += r.x * 0.80; }
    if (t > 42.0) { oGeo = vec4(0.0, 0.0, -1.0, 42.0); oMat = vec4(0.0, 1.0, 0.0, 0.0); oLit = vec4(1.0, 1.0, 0.0, 0.0); return; }
    vec3 p = ro + rd * t; r = scene(p); float groove = gGroove;
    vec2 e = vec2(0.0010 * t + 0.0006, 0.0);
    vec3 n = normalize(vec3(scene(p + e.xyy).x - scene(p - e.xyy).x, scene(p + e.yxy).x - scene(p - e.yxy).x, scene(p + e.yyx).x - scene(p - e.yyx).x));
    float ao = 0.0, w = 1.0;
    for (int i = 1; i <= 5; i++) { float d = 0.022 * float(i * i); ao += w * max(d - scene(p + n * d).x, 0.0); w *= 0.62; }
    ao = clamp(1.0 - ao * 1.9, 0.0, 1.0);
    float lamp = 0.0;
    for (int i = 0; i < 3; i++)
    {
        vec4 c = shopLamp(i); vec3 L = c.xyz - p; float ld = length(L); L /= ld;
        float sh = 1.0, s = 0.05, stop = ld - 0.24;
        for (int k = 0; k < 18; k++) { if (s > stop) break; float d = scene(p + n * 0.02 + L * s).x; sh = min(sh, 9.0 * d / s + 0.08); s += clamp(d, 0.05, 0.4); if (sh < 0.02) break; }
        lamp += c.w * clamp(sh, 0.0, 1.0) * (max(dot(n, L), 0.0) * 0.85 + 0.12) / (0.22 + ld * ld * 0.95);
    }
    // 前の左上からの、やわらかい主光（キャラの絵と同じ向き）。x＝主光、y＝奥の光
    vec3 K = normalize(vec3(-0.42, 0.62, -0.66)); float sh = 1.0, s = 0.05;
    for (int k = 0; k < 16; k++) { float d = scene(p + n * 0.02 + K * s).x; sh = min(sh, 7.0 * d / s + 0.10); s += clamp(d, 0.05, 0.35); if (sh < 0.03 || s > 2.4) break; }
    oLit = vec4(clamp(sh, 0.0, 1.0) * max(dot(n, K), 0.0), max(dot(n, normalize(vec3(0.0, 1.8, 18.0) - p)), 0.0), lamp, 0.0);
    oGeo = vec4(n, t);
    oMat = vec4(r.y, ao, 0.0, groove);
}
