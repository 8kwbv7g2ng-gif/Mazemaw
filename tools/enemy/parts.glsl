// 敵を組み立てる部品（体・骨・鎧・頭・手・武器・布）。list.mjs の各敵が、この中の関数を組み合わせて使う。
// どの敵も、同じ関節（uJ）と同じ部品の番号を使う。番号ごとに別々の絵に分けて書き出すので、あとから動きを付けられる（render.mjs の paintParts）。
uniform vec3 uJ[24];      // 関節の位置（敵の中の座標。向いている方が −z、右が＋x、単位はだいたい1メートル）
uniform int uPart;        // −1＝全部、0〜＝その番号の部品だけを描く

#define HIP uJ[0]
#define CHEST uJ[1]
#define NECK uJ[2]
#define HEAD uJ[3]
#define SR uJ[4]
#define ER uJ[5]
#define HR uJ[6]
#define SL uJ[7]
#define EL uJ[8]
#define HL uJ[9]
#define LR uJ[10]
#define KR uJ[11]
#define AR uJ[12]
#define LL uJ[13]
#define KL uJ[14]
#define AL uJ[15]
#define WA uJ[16]
#define WB uJ[17]
#define XA uJ[18]
#define XB uJ[19]
// R＝手前（画面の右）、L＝奥（画面の左）
const int BACK = 0, ARML = 1, FOREL = 2, ITEML = 3, THL = 4, SHL = 5, THR = 6, SHR = 7, TORSO = 8, HEADP = 9, ARMR = 10, ITEMR = 11, FORER = 12, EXTRA = 13, MORE = 14, MORE2 = 15, MORE3 = 16, MORE4 = 17, MORE5 = 18;

vec2 R; float rP, rMark, rGroove;                      // 固い物（骨・鉄・布など）の、いちばん近い所
float S, sRaw, sP, sMark, sGroove, sMat;               // はだ（つなぎ目をなめらかに溶かす）
float gK;                                              // いま扱っている部品の大きさ（頭などを縮めて使うとき）
int gHead;                                             // 小鬼の頭・兜を付ける部品（頭が2つある敵は、2つ目を別の部品にする）

bool on(int k) { return uPart < 0 || uPart == k; }
void begin() { R = vec2(9.0, 0.0); S = 9.0; sRaw = 9.0; sMat = 13.0; rP = rMark = rGroove = sP = sMark = sGroove = 0.0; gK = 1.0; gHead = HEADP; }
bool put(float d, float m, int part) { d *= gK; if (d >= R.x || !on(part)) return false; R = vec2(d, m); rP = float(part); rMark = 0.0; rGroove = 0.0; return true; }
void flesh(float d, float k, int part) { if (!on(part)) return; d *= gK; if (d < sRaw) { sRaw = d; sP = float(part); } S = smin(S, d, k * gK); }
/** 遠ければ、くわしく調べずに、囲む球までの距離だけを置く */
bool far(float d, int part) { if (d < 0.14) return false; put(d, 13.0, part); return true; }

float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float torus(vec3 p, vec3 r, float w) { float a = length(p.xz / r.xz) - 1.0; return length(vec2(a * min(r.x, r.z), p.y)) - w; }
vec3 turn(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }      // a だけ左（自分のキャラのほう）を向かせる
vec3 tilt(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }      // ＋で前へうつむく
vec3 roll(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.y * s, p.y * c - p.x * s, p.z); }
float horn(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float r2) { return smin(capsule(p, a, b, r0, r1), capsule(p, b, c, r1, r2), 0.02); }
float along(vec3 p, vec3 a, vec3 b) { return clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0); }

/** 目にかぶさる、まぶた。off が小さいほど深くかぶさり、k が大きいほど、内がわが下がってにらんだ目になる */
float lid(vec3 q, float r, float off, float k) { return max(length(q) - r * 1.16, r * off - dot(q, normalize(vec3(-k, 1.0, -0.10)))); }

/** 割れた石。x＝出っぱり、y＝目地 */
vec2 slabs(vec3 p)
{
    vec3 u = p * vec3(3.7, 4.2, 3.4) + 4.0, i = floor(u), f = fract(u); float a = 9.0, b = 9.0, id = 0.0;
    for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++)
    {
        vec3 g = vec3(x, y, z), k = i + g, o = 0.5 + 0.36 * sin(6.28 * vec3(h3(k), h3(k + 31.0), h3(k + 57.0))); float d = length(g + o - f);
        if (d < a) { b = a; a = d; id = h3(k + 7.0); } else b = min(b, d);
    }
    return vec2(smoothstep(0.0, 0.11, b - a) * (0.050 + 0.055 * id), 1.0 - smoothstep(0.02, 0.09, b - a));
}

// ---- 体（はだ） ----
void trunk(vec3 p, vec3 bc, vec3 br, vec3 cr)
{
    if (!on(TORSO)) return;
    vec3 c = p - CHEST; vec3 m = vec3(abs(c.x), c.yz);
    float d = smin(ell(p - bc, br), ell(c, cr), 0.10);
    d = smin(d, ell(c - vec3(0.0, cr.y * 0.55, cr.z * 0.35), cr * vec3(0.75, 0.72, 0.85)), 0.10);
    d += 0.007 * smoothstep(0.2, 0.9, sin((p.y - 0.35 * abs(p.x)) * 165.0 / max(cr.y / 0.15, 1.0))) * smoothstep(-cr.y * 0.7, -cr.y * 0.3, c.y) * smoothstep(cr.y * 0.7, cr.y * 0.4, c.y) * smoothstep(0.03, 0.10, m.x);      // あばら
    d += 0.010 * smoothstep(0.016, 0.0, length(p.xy - bc.xy)) + 0.004 * smoothstep(0.010, 0.0, m.x) * smoothstep(bc.y, bc.y + 0.1, p.y);
    d = smin(d, ell(m - vec3(cr.x * 0.43, cr.y * 0.30, -cr.z * 0.74), vec3(cr.x * 0.44, cr.y * 0.34, cr.z * 0.30)), 0.03);      // 胸
    flesh(d, 0.05, TORSO);
}
void neck(vec3 p, float r) { if (on(TORSO)) flesh(capsule(p, CHEST + vec3(0.0, 0.05, 0.0), HEAD + vec3(0.0, -0.04 * r / 0.09, 0.05 * r / 0.09), r * 1.1, r), 0.05, TORSO); }
/** 腕や足。up＝付け根側、lo＝先側。二の腕・ふくらはぎのふくらみ付き */
void limb(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1, float r2, int up, int lo)
{
    if (on(up)) { flesh(capsule(p, a, b, r0, r1), r0 * 0.6, up); flesh(length(p - b) - r1 * 1.12, r1 * 0.5, up); flesh(length(p - mix(a, b, 0.42)) - mix(r0, r1, 0.42) * 1.18, r0 * 0.4, up); }
    if (on(lo)) { flesh(capsule(p, b, c, r1 * 1.05, r2), r1 * 0.6, lo); flesh(length(p - mix(b, c, 0.28)) - r1 * 1.18, r1 * 0.7, lo); }
}
/** つめの付いた足 */
void paw(vec3 p, vec3 a, float dir, float k, int part)
{
    if (!on(part)) return;
    vec3 q = turn(p - a, dir) / k; if (far(length(q) * k - 0.30 * k, part)) return;
    float d = ell(q - vec3(0.0, -0.045, -0.055), vec3(0.062, 0.038, 0.115));
    for (int i = 0; i < 3; i++) { float t = float(i) - 1.0; vec3 b = vec3(t * 0.052, -0.062, -0.195); d = smin(d, capsule(q, vec3(t * 0.036, -0.055, -0.135), b, 0.024, 0.019), 0.012); put(capsule(q, b + vec3(0.0, 0.004, 0.0), b + vec3(t * 0.010, -0.014, -0.052), 0.014, 0.003) * k, 6.0, part); }
    flesh(d * k, 0.035 * k, part);
}
/** 長ぐつ。m＝材質 */
void boot(vec3 p, vec3 a, float dir, float k, float m, int part)
{
    if (!on(part)) return;
    vec3 q = turn(p - a, dir) / k; if (far(length(q) * k - 0.30 * k, part)) return;
    float d = smin(ell(q - vec3(0.0, -0.040, -0.060), vec3(0.062, 0.045, 0.125)), capsule(q, vec3(0.0, -0.02, 0.0), vec3(0.0, 0.10, 0.0), 0.052, 0.060), 0.04);
    d = min(d, max(ell(q - vec3(0.0, -0.062, -0.062), vec3(0.074, 0.050, 0.142)), q.y + 0.062)); d = max(d, -q.y - 0.090);
    d -= 0.004 * smoothstep(0.75, 0.95, sin(q.z * 90.0)) * step(q.y, 0.0); put(d * k, m, part);
}
/** つめを立てた手。o=手首、f=指の向き、s=指の並ぶ向き、curl=指の曲げ。m=13 ならはだ、6 なら骨の手 */
void claw(vec3 p, vec3 o, vec3 f, vec3 s, float k, float curl, float m, int part)
{
    if (!on(part) || far(length(p - o) - 0.26 * k, part)) return;
    f = normalize(f); s = normalize(s); vec3 dn = normalize(cross(f, s)); if (dn.y > 0.0) dn = -dn;
    float d = ell(vec3(dot(p - o, s), dot(p - o, dn), dot(p - o, f) - 0.035 * k), vec3(0.055, 0.034, 0.062) * k * (m == 6.0 ? 0.8 : 1.0));
    for (int i = 0; i < 4; i++)
    {
        float t = float(i) - 1.5, r = m == 6.0 ? 0.012 : 0.019; bool thumb = i == 0;
        vec3 a = o + s * t * 0.030 * k + f * (thumb ? 0.02 : 0.075) * k, d1 = normalize(f + s * t * (thumb ? 0.75 : 0.26));
        vec3 b = a + d1 * 0.062 * k + dn * curl * 0.018 * k, c = b + normalize(d1 + dn * curl) * 0.050 * k, e = c + normalize(d1 * 0.7 + dn * (curl + 0.35)) * 0.055 * k;
        d = smin(d, horn(p, a, b, c, r * k, r * k, r * 0.75 * k), 0.014 * k);
        put(capsule(p, c, e, 0.0125 * k, 0.002 * k), 6.0, part);
    }
    if (m == 6.0) put(d, 6.0, part); else flesh(d, 0.03 * k, part);
}
/** 物をにぎった手。u＝にぎった物の向き */
void fist(vec3 p, vec3 o, vec3 u, float k, float m, int part)
{
    if (!on(part) || far(length(p - o) - 0.14 * k, part)) return;
    u = normalize(u); float d = ell(p - o, vec3(0.056, 0.052, 0.058) * k * (m == 6.0 ? 0.75 : 1.0));
    for (int i = 0; i < 4; i++) { vec3 c = o + u * (float(i) - 1.5) * 0.030 * k; d = smin(d, length(vec2(length((p - c) - u * dot(p - c, u)) - 0.040 * k, dot(p - c, u))) - (m == 6.0 ? 0.013 : 0.017) * k, 0.008 * k); }
    if (m == 13.0) flesh(d, 0.02 * k, part); else put(d, m, part);
}
/** 布を何重にも巻く。a→b の t0〜t1 */
void wrap(vec3 p, vec3 a, vec3 b, float ra, float rb, float t0, float t1, float m, int part)
{
    if (!on(part)) return; float t = dot(p - a, b - a) / dot(b - a, b - a);
    put(max(capsule(p, a, b, ra, rb) - 0.007 * abs(sin(t * 17.0 + p.x * 14.0)), (abs(t - (t0 + t1) * 0.5) - (t1 - t0) * 0.5) * length(b - a)) * 0.8, m, part);
}

// ---- 骨だけの体 ----
void bone(vec3 p, vec3 a, vec3 b, float r, int part)
{
    if (!on(part)) return; vec3 u = normalize(b - a), s = normalize(cross(u, vec3(0.2, 0.1, 1.0)));
    float d = capsule(p, a, b, r, r * 0.9) + r * 0.25 * sin(along(p, a, b) * 3.14159);
    d = smin(d, min(length(p - a - s * r * 0.7), length(p - a + s * r * 0.7)) - r * 1.25, r); d = smin(d, min(length(p - b - s * r * 0.7), length(p - b + s * r * 0.7)) - r * 1.2, r); put(d * 0.9, 6.0, part);
}
void boneLimb(vec3 p, vec3 a, vec3 b, vec3 c, float r, int up, int lo)
{
    bone(p, a, b, r, up); vec3 s = normalize(cross(c - b, vec3(0.1, 0.0, 1.0))) * r * 0.75; bone(p, b + s, c + s * 0.6, r * 0.62, lo); bone(p, b - s, c - s * 0.6, r * 0.55, lo);
}
/** 背骨・あばら・骨盤 */
void cage(vec3 p, vec3 r, float th)
{
    if (!on(TORSO)) return;
    vec3 a = HIP, b = CHEST + vec3(0.0, r.y, 0.03), u = b - a; float L = length(u); u /= L;
    float t = clamp(dot(p - a, u), 0.0, L), v = length(p - a - u * t - vec3(0.0, 0.0, r.z * 0.75 * smoothstep(0.1, 0.6, t / L))) - th * (1.35 + 0.55 * abs(sin(t * 48.0))); put(v * 0.8, 6.0, TORSO);
    for (int i = 0; i < 6; i++)
    {
        float k = float(i), f = 1.0 - 0.06 * (k - 2.0) * (k - 2.0); vec3 q = p - CHEST - vec3(0.0, r.y * (0.80 - 0.34 * k), 0.0); q.y += q.z * 0.45 + 0.02 * sin(k * 3.0);
        float ring = torus(q, vec3(r.x * f, 1.0, r.z * f), th * 0.82); if (i > 3) ring = smax(ring, -(length(q.xz - vec2(0.0, -r.z)) - r.x * (0.30 + 0.35 * (k - 3.0))), 0.01); put(ring * 0.75, 6.0, TORSO);
    }
    put(capsule(p, CHEST + vec3(0.0, r.y * 0.95, -r.z * 1.25), CHEST + vec3(0.0, -r.y * 0.35, -r.z * 0.92), th * 1.4, th), 6.0, TORSO);            // 胸骨
    vec3 m = vec3(abs(p.x), p.yz); put(capsule(m, vec3(0.02, CHEST.y + r.y * 1.0, CHEST.z - r.z * 0.8), vec3(abs(SR.x), SR.y + 0.01, SR.z), th * 0.9, th * 1.1), 6.0, TORSO);      // 鎖骨
    vec3 q = p - HIP; q.y -= 0.02; float pel = smax(abs(ell(q, vec3(r.x * 0.88, 0.115, r.z * 0.95))) - th * 0.8, q.y - 0.055 - 0.25 * abs(q.x), 0.02); pel = smax(pel, -(length(vec3(abs(q.x) - r.x * 0.45, q.y + 0.045, q.z + r.z * 0.7)) - 0.045), 0.01); put(pel * 0.8, 6.0, TORSO);
}

// ---- 鎧 ----（m：11＝さびた鉄、19＝その敵の鎧の色）
void plate(vec3 p, vec3 a, vec3 b, float ra, float rb, float m, int part)
{
    if (!on(part)) return; float t = along(p, a, b);
    float d = capsule(p, mix(a, b, 0.06), mix(a, b, 0.94), ra, rb) - 0.012 * (smoothstep(0.16, 0.10, t) + smoothstep(0.84, 0.90, t)) - 0.004 * smoothstep(0.45, 0.5, t) * smoothstep(0.55, 0.5, t); if (put(d * 0.85, m, part)) rGroove = smoothstep(0.02, 0.0, abs(t - 0.17)) + smoothstep(0.02, 0.0, abs(t - 0.83));
}
void cop(vec3 p, vec3 c, float r, float m, int part) { if (!on(part)) return; vec3 q = p - c; float d = smin(length(q) - r, ell(q + vec3(0.0, 0.0, r * 0.55), vec3(r * 0.55, r * 0.95, r * 0.85)), 0.02); put(min(d, max(length(q) - r * 1.18, abs(q.y) - r * 0.18)), m, part); }
void sabaton(vec3 p, vec3 a, float dir, float k, float m, int part)
{
    if (!on(part)) return; vec3 q = turn(p - a, dir) / k; if (far(length(q) * k - 0.32 * k, part)) return;
    float d = smin(ell(q - vec3(0.0, -0.045, -0.075), vec3(0.060, 0.048, 0.150)), length(q) - 0.056, 0.05); d = max(d, -q.y - 0.088) - 0.005 * smoothstep(0.2, 0.9, sin(q.z * 75.0)); put(d * k * 0.9, m, part);
}
/** 胸当てと、腰のたれ */
void cuirass(vec3 p, vec3 r, float m)
{
    if (!on(TORSO)) return; vec3 c = p - CHEST; c.z -= 0.10 * max(-c.y, 0.0) * 0.5;
    float d = smin(ell(c, r), ell(c - vec3(0.0, -r.y * 0.75, 0.0), r * vec3(0.78, 0.75, 0.85)), 0.05); d -= 0.014 * smoothstep(0.03, 0.0, abs(c.x)) * step(c.z, 0.0);
    d = smax(d, -(length((c - vec3(0.0, r.y * 1.05, 0.0)) * vec3(1.0, 1.6, 1.0)) - r.x * 0.50), 0.02);
    if (put(d * 0.9, m, TORSO)) rGroove = smoothstep(0.010, 0.0, abs(c.y + r.y * 0.35 - 0.6 * abs(c.x))) * step(c.z, 0.0);
    vec3 q = p - HIP; float y = -q.y + 0.07, k = floor(y / 0.062), f = y - k * 0.062, w = r.x * (0.74 + 0.10 * k) + 0.10 * f;
    float sk = max(length(q.xz * vec2(1.0, r.x / r.z)) - w, abs(y - 0.093) - 0.093); if (put(sk * 0.75, m, TORSO)) rGroove = smoothstep(0.010, 0.0, f);
    float bt = max(length(q.xz * vec2(1.0, r.x / r.z)) - r.x * 0.74 - 0.020, abs(q.y - 0.085) - 0.022); put(bt, 12.0, TORSO);
}
/** 肩当て。side＝右＋1・左−1、spike＝とげの長さ */
void pauldron(vec3 p, vec3 s, float side, float r, float spike, float m, int part)
{
    if (!on(part) || far(length(p - s) - r * 1.5 - spike, part)) return;
    vec3 q = p - s; q.x *= side; q = roll(q, 0.50) / r;
    for (int i = 0; i < 3; i++) { float k = float(i); vec3 c = q - vec3(0.10 + 0.16 * k, 0.12 - 0.36 * k, 0.0); put(max(abs(ell(c, vec3(1.02, 0.86, 1.06) * (1.0 - 0.08 * k))) - 0.06, -c.y - 0.05) * r * 0.8, m, part); }
    put((length(vec3(q.x - 0.55, q.y - 0.55, abs(q.z) - 0.45)) - 0.11) * r, 11.0, part);
    if (spike > 0.0) for (int i = 0; i < 3; i++) { float z = (float(i) - 1.0) * 0.55; vec3 a = vec3(0.45, 0.75, z) * r, b = a + normalize(vec3(0.75, 1.0, z * 0.5)) * spike * (i == 1 ? 1.0 : 0.72); put(capsule(q * r, a, b, r * 0.20, 0.004), 6.0, part); }
}
// ---- 布 ----
/** 帯と、すその破れた腰布。c＝帯の中心、r＝体の太さ、len＝長さ */
void loin(vec3 p, vec3 c, vec3 r, float len, float wide)
{
    if (!on(TORSO)) return; vec3 q0 = p - c;
    put(max(ell(q0 + vec3(0.0, -0.02, 0.0), vec3(r.x, 0.190, r.z)), abs(q0.y + 0.02 * p.x) - 0.022), 12.0, TORSO); put(length(vec2(length(q0.xy) - 0.026, q0.z + r.z + 0.012)) - 0.008, 11.0, TORSO);
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? -1.0 : 1.0, ln = len + 0.030 * sin(p.x * 47.0) + 0.030 * noise(vec3(p.x * 60.0, s, 2.0)); vec3 q = q0 - vec3(0.0, -0.015, s * r.z * 0.95 - s * 0.6 * p.x * p.x); float y = -q.y;
        float wv = 0.016 * sin(p.x * 34.0 + s) * smoothstep(0.02, 0.2, y) + s * 0.10 * y; put(max(max(abs(q.z - wv) - 0.007, abs(q.x) - wide - 0.10 * y), max(y - ln, -y)) * 0.6, 15.0, TORSO);
    }
}
/** えり巻き */
void scarf(vec3 p, vec3 c, vec3 r, float w)
{
    if (!on(TORSO)) return; vec3 q = tilt(p - c, 0.35); float a = atan(q.x, -q.z);
    float d = torus(q + vec3(0.0, 0.010 * sin(a * 3.0), 0.0), r, w + 0.008 * sin(a * 9.0 + q.y * 90.0)); vec3 t = p - c - vec3(-0.5 * r.x, -0.030, -r.z - 0.005); float y = -t.y, tw = 0.052 + 0.10 * y; t.z += 0.05 * y - 0.012 * sin(t.x * 70.0);
    d = min(d, max(max(abs(t.z) - 0.009, abs(t.x + 0.12 * y) - tw), max(y - 0.150 - 0.028 * sin(t.x * 95.0), -y))); put(d * 0.7, 17.0, TORSO);
}
/** 背中のマント。len＝長さ、w＝幅 */
void cape(vec3 p, float len, float w, float back)
{
    if (!on(BACK)) return; vec3 q = p - vec3(CHEST.x, SR.y + 0.04, CHEST.z + back); float t = clamp(-q.y / len, 0.0, 1.0), fold = 0.030 * sin(q.x * 26.0 + 1.0) * t + 0.012 * sin(q.x * 61.0) * t;
    float z = q.z - 0.30 * t * t * len - fold + 0.8 * q.x * q.x * (1.0 - t), rag = len + 0.05 * sin(q.x * 31.0) + 0.07 * (noise(vec3(q.x * 26.0, 1.0, 4.0)) - 0.5) * 2.0;
    put(max(max(abs(z) - 0.011, abs(q.x) - w * (0.72 + 0.55 * t)), max(-q.y - rag, q.y)) * 0.55, 17.0, BACK);
}
/** すその広がった衣。r0＝腰、r1＝すその太さ */
void robe(vec3 p, float top, float r0, float r1, float m)
{
    if (!on(TORSO)) return; float t = clamp((top - p.y) / (top - 0.03), 0.0, 1.0), a = atan(p.x, -p.z); vec2 c = mix(CHEST.xz, vec2(0.0, 0.04), t);
    float d = length((p.xz - c) * vec2(1.0, 1.10)) - mix(r0, r1, t * t * 0.6 + t * 0.4) - (0.020 * sin(a * 11.0) + 0.010 * sin(a * 23.0 + 1.0)) * t; put(max(d, max(p.y - top, 0.03 + 0.03 * sin(a * 17.0) - p.y)) * 0.65, m, TORSO);
}

// ---- 頭 ----（h：頭の中心から見た位置。大きさは headK で合わせる）
vec3 headAt(vec3 p, vec3 c, float a, float nod, float k) { gK = k; return tilt(turn(p - c, a), nod) / k; }
void eye(vec3 h, vec3 c, float r, float off, float k, int part)
{
    vec3 m = vec3(abs(h.x), h.yz); flesh(lid(m - c, r, off, k), 0.006, part); float s = h.x < 0.0 ? -1.0 : 1.0;
    if (put(length(m - c) - r, 14.0, part)) rMark = dot(normalize((m - c) * vec3(s, 1.0, 1.0)), normalize(vec3(-0.22 - 0.02 * s, -0.10, -1.0)));
}
/** 光る目（ひとみ無し） */
void glow(vec3 m, vec3 c, float r, int part) { if (on(part) && put(length(m - c) - r, 14.0, part)) rMark = 2.0; }
void hornPair(vec3 h, vec3 a, vec3 b, vec3 c, float r, int part) { vec3 m = vec3(abs(h.x), h.yz); put((horn(m, a, b, c, r, r * 0.72, r * 0.11) + r * 0.075 * sin(length(m - a) * 7.4 / r)) * 0.9, 6.0, part); }
/** 小鬼の頭。ear＝耳の長さ、nose＝鼻の大きさ、open＝口の開き、tusk＝下からのきば */
void headGob(vec3 h, float ear, float nose, float open1, float tusk)
{
    if (!on(gHead) || far(length(h) - 0.60, gHead)) return;
    vec3 hm = vec3(abs(h.x), h.yz);
    float d = ell(h - vec3(0.0, 0.020, 0.010), vec3(0.205, 0.165, 0.185));
    d = smin(d, ell(h - vec3(0.0, -0.075 - 0.4 * (open1 - 0.04), -0.045), vec3(0.185, 0.085 + 0.4 * (open1 - 0.04), 0.155)), 0.07); d = smin(d, ell(hm - vec3(0.135, -0.025, -0.085), vec3(0.060, 0.045, 0.070)), 0.05);
    d = smax(d, -(length(hm - vec3(0.090, 0.026, -0.195)) - 0.066), 0.016); d = smin(d, capsule(hm, vec3(0.016, 0.050, -0.212), vec3(0.176, 0.128, -0.112), 0.030, 0.020), 0.018);
    d = smin(d, smin(capsule(h, vec3(0.0, 0.030, -0.180), vec3(0.0, 0.0, -0.18) + vec3(0.0, -0.030, -0.095) * nose, 0.028, 0.034 * nose), ell(hm - vec3(0.030, -0.028, -0.18 - 0.058 * nose), vec3(0.024, 0.018, 0.026) * nose), 0.02), 0.025);
    if (ear > 0.0)
    {
        vec3 e = hm - vec3(0.165, 0.010, 0.010), ed = normalize(vec3(0.88, 0.40, 0.24)); float el = clamp(dot(e, ed) / ear, 0.0, 1.0); vec3 eo = e - ed * el * ear + vec3(0.0, 0.024 * sin(el * 3.1), 0.0); float ew = mix(0.082, 0.004, pow(el, 0.80));
        float er = smax(length(eo * vec3(1.0, 1.0, 3.2)) - ew, -(length(vec3(eo.x, eo.y - 0.004, (eo.z + 0.030) * 1.7)) - ew * 0.66), 0.012) * 0.40; d = smin(d, max(er, -(length(h.xy - vec2(0.345, 0.215)) - 0.024)), 0.030);
    }
    d += 0.004 * smoothstep(0.55, 0.95, sin(h.y * 150.0 + sin(h.x * 26.0) * 1.3)) * smoothstep(0.06, 0.12, h.y) * smoothstep(0.0, -0.08, h.z);
    float full = d, curve = -0.108 - 0.5 * (open1 - 0.04) + 2.6 * hm.x * hm.x, op = open1 * sqrt(max(1.0 - hm.x * hm.x / 0.0290, 0.0)), mouth = max(abs(h.y - curve) - op, h.z + 0.02) * 0.75;
    d = max(d, -mouth); put(full + 0.050, 7.0, gHead);
    if (mouth < 0.06)
    {
        float cw = 0.040, id = floor(h.x / cw), tx = h.x - (id + 0.5) * cw, lg = abs(id + 0.5) == 1.5 ? 1.55 : mix(0.55, 1.05, h1(id + 3.0)), ls = abs(id + 0.5) == 2.5 ? 1.35 : mix(0.40, 0.85, h1(id + 17.0));
        float up = (curve + op + 0.004 - h.y) / (0.050 * lg), lo = (h.y - curve + op + 0.004) / (0.046 * ls), th = max(abs(full + 0.012) - 0.012, hm.x - 0.160);
        float t1 = max(abs(tx) - 0.0175 * (1.0 - up), up - 1.0), t2 = max(abs(abs(tx) - 0.020) - 0.0125 * (1.0 - lo), lo - 1.0); if (put(max(min(t1, t2), max(th, mouth - 0.010)) * 0.5, 6.0, gHead)) rMark = 0.5;
    }
    if (tusk > 0.0) { float y = -0.079 - 1.29 * (open1 - 0.04) - 0.036; if (put(horn(hm, vec3(0.092, y, -0.140), vec3(0.104, y + 0.010, -0.196), vec3(0.116, y + 0.055 + 0.050 * tusk, -0.206), 0.021, 0.018, 0.002) * 0.9, 6.0, gHead)) rMark = 0.5; }
    flesh(d, 0.05, gHead); eye(h, vec3(0.090, 0.028, -0.150), 0.054, 0.30, 0.42, gHead);
}
/** 人の頭がい骨。jaw＝あごの開き */
void headSkull(vec3 h, float jaw)
{
    if (!on(HEADP) || far(length(h) - 0.60, HEADP)) return;
    vec3 m = vec3(abs(h.x), h.yz); float d = ell(h - vec3(0.0, 0.040, 0.020), vec3(0.175, 0.160, 0.190)); d = smin(d, ell(h - vec3(0.0, -0.075, -0.095), vec3(0.098, 0.070, 0.088)), 0.05);
    d = smin(d, ell(m - vec3(0.118, -0.032, -0.105), vec3(0.042, 0.024, 0.055)), 0.03); d = smin(d, capsule(m, vec3(0.012, 0.050, -0.172), vec3(0.135, 0.072, -0.115), 0.022, 0.020), 0.03);
    float full = d; d = smax(d, -(length((m - vec3(0.070, 0.008, -0.180)) * vec3(1.0, 1.12, 0.8)) - 0.050), 0.016); d = smax(d, -(length((m - vec3(0.010, -0.060, -0.190)) * vec3(1.6, 0.8, 1.0)) - 0.026), 0.010); d = smax(d, -(length(m - vec3(0.215, -0.005, -0.060)) - 0.065), 0.03);
    put(d, 6.0, HEADP); put(full + 0.045, 7.0, HEADP); glow(m, vec3(0.068, 0.006, -0.128), 0.024, HEADP);
    for (int i = 0; i < 2; i++)
    {
        float s = i == 0 ? 1.0 : -1.0; vec3 t = h - vec3(0.0, i == 0 ? -0.138 : -0.172 - jaw, -0.080); float a = atan(t.x, -t.z), r = length(t.xz * vec2(1.0, 0.92));
        if (put(max(max(abs(r - 0.078) - 0.011 + 0.006 * smoothstep(0.5, 1.0, abs(sin(a * 9.0))), abs(t.y) - 0.022), t.z - 0.01) * 0.7, 6.0, HEADP)) rMark = 0.5;
        if (i == 1) { t.y += 0.036; put(smin(max(max(abs(length(t.xz * vec2(1.0, 0.92)) - 0.086) - 0.014, abs(t.y) - 0.020), t.z - 0.05) - 0.006, capsule(m, vec3(0.092, -0.200 - jaw, -0.035), vec3(0.128, -0.060, 0.005), 0.020, 0.018), 0.02), 6.0, HEADP); }
    }
}
/** かぶと。kind：0＝つつ形、1＝とさか付き、2＝とがった顔当て */
void headHelm(vec3 h, int kind, float mt)
{
    if (!on(gHead) || far(length(h) - 0.62, gHead)) return;
    vec3 m = vec3(abs(h.x), h.yz); float w = 0.160 - 0.15 * max(h.y - 0.06, 0.0), z = kind == 2 ? h.z + 0.30 * max(0.06 - m.x, 0.0) * step(h.z, 0.0) : h.z + 0.12 * max(0.05 - m.x, 0.0);
    float d = max(length(vec2(h.x, z * 0.93)) - w, abs(h.y + 0.01) - 0.185) - 0.012; d = smax(d, ell(h - vec3(0.0, -0.05, 0.0), vec3(0.23, 0.26, 0.25)), 0.03);
    float full = d; float slit = max(abs(h.y - 0.028 - (kind == 2 ? 0.35 * m.x : 0.0)) - 0.019, max(h.z + 0.02, 0.012 - m.x)); d = max(d, -slit); put(full + 0.040, 7.0, gHead); glow(m, vec3(0.062, 0.030 + (kind == 2 ? 0.02 : 0.0), -0.118), 0.026, gHead);
    float bar = min(max(abs(h.x) - 0.014, abs(h.y + 0.05) - 0.13), abs(h.y + 0.004 - (kind == 2 ? 0.35 * m.x : 0.0)) - 0.010); d -= 0.010 * smoothstep(0.004, -0.004, bar) * step(h.z, 0.0);
    d += 0.012 * smoothstep(0.009, 0.005, length(vec2(mod(m.x - 0.02, 0.034) - 0.017, mod(h.y + 0.17, 0.034) - 0.017))) * step(h.y, -0.055) * step(-0.14, h.y) * step(h.z, -0.06) * step(0.03, m.x);
    if (put(d * 0.8, mt, gHead)) rGroove = smoothstep(0.006, 0.0, abs(h.y + 0.175));
    if (kind == 1) put(max(max(abs(h.x) - 0.012, abs(length(h.yz - vec2(0.02, 0.0)) - 0.205) - 0.045 - 0.012 * sin(atan(h.y, h.z) * 40.0)), -h.y + 0.05) * 0.7, 17.0, gHead);
}
/** けものの頭。len＝鼻づらの長さ、m0＝13 はだ・6 骨、gape＝口の開き */
void headBeast(vec3 h, float len, float ear, float m0, float gape, int part)
{
    if (!on(part) || far(length(h - vec3(0.0, 0.0, -0.12)) - 0.42, part)) return;
    vec3 m = vec3(abs(h.x), h.yz); float zz = clamp((-h.z - 0.08) / len, 0.0, 1.0), sag = gape * zz;
    float d = smin(ell(h, vec3(0.130, 0.120, 0.160)), capsule(h, vec3(0.0, 0.0, -0.09), vec3(0.0, -0.025, -0.09 - len), 0.082, 0.046), 0.05); d = smin(d, capsule(m, vec3(0.030, 0.062, -0.14), vec3(0.105, 0.075, -0.07), 0.026, 0.026), 0.02);
    float nose = ell(h - vec3(0.0, -0.005, -0.125 - len), vec3(0.034, 0.024, 0.026)); float j = capsule(h, vec3(0.0, -0.085, -0.04), vec3(0.0, -0.085 - gape, -0.08 - len * 0.90), 0.060, 0.030);
    if (m0 == 6.0) { d = smax(d, -(length(m - vec3(0.085, 0.030, -0.120)) - 0.044), 0.012); d = smax(d, -(length(m - vec3(0.016, 0.0, -0.13 - len)) - 0.020), 0.01); j = max(j, -(capsule(h, vec3(0.0, -0.07, -0.02), vec3(0.0, -0.07 - gape, -0.08 - len * 0.7), 0.040, 0.016))); put(min(d, j), 6.0, part); glow(m, vec3(0.076, 0.030, -0.100), 0.024, part); }
    else { flesh(smin(d, j, 0.02), 0.05, part); if (put(nose, 12.0, part)) rGroove = 1.85; if (put(capsule(h, vec3(0.0, -0.045, -0.05), vec3(0.0, -0.055 - gape * 0.5, -0.07 - len * 0.88), 0.056, 0.030), 7.0, part)) rMark = 0.6; eye(h, vec3(0.080, 0.040, -0.110), 0.030, 0.25, 0.6, part); }
    float cw = 0.032, id = floor(h.z / cw), tz = h.z - (id + 0.5) * cw, big = mix(0.6, 1.2, h1(id + 5.0)) * (abs(-h.z - 0.07 - len) < 0.03 ? 1.6 : 1.0), wx = mix(0.062, 0.034, zz);
    if (h.z < -0.10 && -h.z < 0.11 + len) { float up = (-h.y - 0.050) / (0.050 * big), lo = (h.y + 0.080 + sag) / (0.040 * big); float t = min(max(length(vec2(tz, m.x - wx)) - 0.012 * (1.0 - up), max(up - 1.0, -up - 0.4)), max(length(vec2(tz - 0.012, m.x - wx * 0.85)) - 0.011 * (1.0 - lo), max(lo - 1.0, -lo - 0.4))); if (put(t * 0.6, 6.0, part)) rMark = 0.5; }
    if (ear > 0.0) { vec3 q = m - vec3(0.085, 0.085, 0.030); float t = clamp(dot(q, normalize(vec3(0.35, 1.0, 0.15))) / ear, 0.0, 1.0); q -= normalize(vec3(0.35, 1.0, 0.15)) * t * ear; float e = (length(q * vec3(1.0, 1.0, 2.6)) - mix(0.052, 0.004, t * t)) * 0.45; flesh(smax(e, -(length(vec3(q.xy, q.z + 0.026) * vec3(1.0, 1.0, 1.7)) - mix(0.036, 0.0, t)) * 0.5, 0.008), 0.02, part); }
}
/** 魔物の頭：とがったあご、深い目、上下のきば */
void headDemon(vec3 h, float gape)
{
    if (!on(HEADP) || far(length(h) - 0.70, HEADP)) return;
    vec3 m = vec3(abs(h.x), h.yz); float d = ell(h - vec3(0.0, 0.035, 0.015), vec3(0.160, 0.155, 0.180)); d = smin(d, capsule(h, vec3(0.0, -0.03, -0.09), vec3(0.0, -0.165 - gape, -0.115), 0.105, 0.040), 0.05); d = smin(d, ell(m - vec3(0.115, -0.030, -0.095), vec3(0.055, 0.030, 0.070)), 0.03);
    d = smax(d, -(length((m - vec3(0.078, 0.022, -0.185)) * vec3(0.9, 1.2, 1.0)) - 0.046), 0.014); d = smin(d, smin(capsule(m, vec3(0.010, 0.025, -0.200), vec3(0.150, 0.110, -0.110), 0.026, 0.024), capsule(h, vec3(0.0, 0.02, -0.185), vec3(0.0, -0.045, -0.215), 0.020, 0.024), 0.02), 0.018);
    float full = d, op = (0.030 + gape * 0.6) * sqrt(max(1.0 - m.x * m.x / 0.0100, 0.0)), cy = -0.102 - gape * 0.5 + 2.5 * m.x * m.x, mouth = max(abs(h.y - cy) - op, h.z + 0.04) * 0.75; d = max(d, -mouth); if (put(full + 0.045, 7.0, HEADP)) rMark = 0.55;
    if (mouth < 0.06) { float cw = 0.028, id = floor(h.x / cw), tx = h.x - (id + 0.5) * cw, lg = abs(id + 0.5) == 1.5 ? 1.9 : mix(0.6, 1.0, h1(id + 3.0)), up = (cy + op + 0.004 - h.y) / (0.042 * lg), lo = (h.y - cy + op + 0.004) / (0.036 * lg), th = max(abs(full + 0.010) - 0.011, m.x - 0.092); if (put(max(min(max(abs(tx) - 0.0125 * (1.0 - up), up - 1.0), max(abs(tx) - 0.011 * (1.0 - lo), lo - 1.0)), max(th, mouth - 0.010)) * 0.5, 6.0, HEADP)) rMark = 0.5; }
    flesh(d, 0.04, HEADP); flesh(ell(roll(m - vec3(0.200, 0.040, 0.020), -0.5), vec3(0.085, 0.024, 0.020)), 0.02, HEADP); glow(m, vec3(0.076, 0.022, -0.142), 0.034, HEADP);
}
/** ずきん（顔の前は開いている）。point＝先のとがり */
void hood(vec3 h, float point, float m)
{
    if (!on(HEADP)) return; float d = ell(h - vec3(0.0, 0.015, 0.030), vec3(0.235, 0.235, 0.240)); d = smin(d, capsule(h, vec3(0.0, 0.16, 0.08), vec3(0.0, 0.20 + point, 0.16 + point * 0.4), 0.10, 0.012), 0.08); d = smin(d, ell(h - vec3(0.0, -0.20, 0.03), vec3(0.260, 0.080, 0.210)), 0.06);
    d = abs(d + 0.008 * sin(h.y * 40.0 + h.x * 30.0) * smoothstep(-0.1, 0.1, h.z)) - 0.010; d = smax(d, -(ell(h - vec3(0.0, -0.020, -0.230), vec3(0.170, 0.190, 0.220))), 0.012); put(d * 0.8, m, HEADP);
}

// ---- 持ち物 ----
/** 骨のこん棒 */
void clubBone(vec3 p, vec3 a, vec3 b, float k, int part)
{
    if (!on(part) || far(capsule(p, a, b, 0.13 * k, 0.13 * k), part)) return; vec3 u = normalize(b - a), s = normalize(cross(u, vec3(0.3, 0.0, 1.0)));
    float d = capsule(p, a, b, 0.026 * k, 0.037 * k) - 0.004 * noise(p * 22.0); d = smin(smin(d, length(p - b - s * 0.046 * k) - 0.064 * k, 0.04 * k), length(p - b + s * 0.046 * k) - 0.058 * k, 0.04 * k); d = min(d, smin(length(p - a + s * 0.020 * k) - 0.034 * k, length(p - a - s * 0.020 * k) - 0.032 * k, 0.02));
    put(d, 6.0, part); float c = dot(p - a, u); put(max(capsule(p, a, b, 0.032 * k, 0.041 * k) - 0.004 * abs(sin(c * 150.0 + p.x * 20.0)), abs(c - 0.145 * k) - 0.115 * k), 12.0, part);
}
/** 木の柄。巻いた革つき */
void haft(vec3 p, vec3 a, vec3 b, float r, int part) { if (!on(part)) return; float t = along(p, a, b); put(capsule(p, a, b, r, r) - r * 0.12 * noise(p * 30.0) - r * 0.22 * smoothstep(0.30, 0.28, t) * (0.6 + 0.4 * sin(t * 140.0)), 12.0, part); put(length(p - a) - r * 1.5, 11.0, part); }
/** おの。s＝刃の向き、k＝刃の大きさ、two＝両刃 */
void axe(vec3 p, vec3 a, vec3 b, vec3 s, float k, float two, float m, int part)
{
    if (!on(part) || far(min(capsule(p, a, b, 0.05, 0.05), length(p - b) - k * 1.5), part)) return; haft(p, a, b, 0.020 + 0.03 * k, part);
    vec3 u = normalize(b - a); s = normalize(s - u * dot(s, u)); vec3 n = cross(u, s), q = p - mix(a, b, 0.93); vec2 e = vec2(dot(q, s), dot(q, u)); if (two > 0.5) e.x = abs(e.x); e /= k; float th = dot(q, n) / k;
    float d = max(length(e - vec2(0.30, 0.0)) - 0.72, -(length(e - vec2(0.10, 1.06)) - 0.72)); d = max(d, -(length(e - vec2(0.10, -1.06)) - 0.72)); d = max(d, -e.x); d = max(d, abs(th) - 0.075 * clamp(1.15 - e.x, 0.10, 1.0)); d = max(d, 0.02 * step(0.80, noise(vec3(e * 13.0, 2.0)))  - 0.012 + d);
    if (put(d * k * 0.8, m, part)) rGroove = smoothstep(0.04, 0.0, abs(length(e - vec2(0.30, 0.0)) - 0.58)); put((max(abs(dot(q, u)) / k - 0.20, length(vec2(dot(q, s), dot(q, n))) / k - 0.13)) * k, 11.0, part);
}
/** 大きな剣。w＝刃の幅。veins＝1 なら、刃に光るすじ */
void greatsword(vec3 p, vec3 a, vec3 b, vec3 s, float w, float m, float veins, int part)
{
    if (!on(part) || far(capsule(p, a, b, w * 2.6, w * 1.8), part)) return; vec3 u = normalize(b - a); float L = length(b - a); s = normalize(s - u * dot(s, u)); vec3 n = cross(u, s), q = p - a; float h = dot(q, u), x = dot(q, s), z = dot(q, n), g = 0.24;
    float bw = w * (1.0 - 0.22 * h / L) * min(1.0, (L - h) / (w * 1.8)) - 0.10 * w * step(0.84, noise(vec3(h * 24.0, sign(x) * 3.0, 1.0))); float bl = max(max(abs(x) - bw, abs(z) - 0.020 * clamp(1.2 - abs(x) / max(bw, 0.001), 0.15, 1.0)), max(g - h, h - L));
    if (put(bl * 0.7, m, part)) { rGroove = smoothstep(0.010, 0.002, abs(abs(x) - w * 0.22)); if (veins > 0.5 && abs(x) < w * 0.20) { R.y = 18.0; rMark = 1.0; } }
    put(box(vec3(x, h - g, z), vec3(w * 1.75, 0.020, 0.024)) - 0.010, 11.0, part); put(max(length(vec3(abs(x) - w * 1.8, h - g, z)) - 0.036, 0.0 - 1.0), 11.0, part); put(capsule(vec3(x, h, z), vec3(0.0), vec3(0.0, g, 0.0), 0.024, 0.022) - 0.004 * sin(h * 170.0), 12.0, part); put(length(vec3(x, h + 0.02, z)) - 0.042, 11.0, part);
}
/** とげの付いた鉄の玉 */
void spikeBall(vec3 p, vec3 c, float r, int part)
{
    if (!on(part) || far(length(p - c) - r * 1.7, part)) return; vec3 q = p - c; put(length(q) - r, 11.0, part); vec3 n = normalize(q); float best = 0.0; vec3 bd = vec3(1.0, 0.0, 0.0);
    for (int i = 0; i < 14; i++) { float t = float(i) + 0.5, y = 1.0 - t / 7.0, a = t * 2.39996; vec3 d = vec3(sqrt(1.0 - y * y) * cos(a), y, sqrt(1.0 - y * y) * sin(a)); float k = dot(n, d); if (k > best) { best = k; bd = d; } } put(capsule(q, bd * r * 0.8, bd * r * 1.55, r * 0.22, 0.003) * 0.9, 11.0, part);
}
/** やり */
void spear(vec3 p, vec3 a, vec3 b, float k, int part) { if (!on(part)) return; haft(p, a, b, 0.017 * k, part); vec3 u = normalize(b - a), q = p - b; float h = dot(q, u); vec3 o = q - u * h; float w = 0.055 * k * (h < 0.05 * k ? h / (0.05 * k) : 1.0 - (h - 0.05 * k) / (0.24 * k)); put(max(length(o * vec3(1.0, 1.0, 2.4)) - max(w, 0.0), max(-h, h - 0.29 * k)) * 0.45, 11.0, part); put(max(length(o) - 0.028 * k, abs(h + 0.02) - 0.04 * k), 11.0, part); }
/** 丸い盾。n＝盾の向き */
void shield(vec3 p, vec3 c, vec3 n, float r, int part)
{
    if (!on(part) || far(length(p - c) - r * 1.15, part)) return; n = normalize(n); vec3 q = p - c; float h = dot(q, n); vec3 o = q - n * h; float l = length(o); h -= 0.18 * r * (1.0 - l * l / (r * r));
    float d = max(abs(h) - 0.014, l - r + 0.03 * step(0.75, noise(vec3(atan(o.y, o.x + o.z) * 4.0, 1.0, 1.0)))); if (put(d * 0.8, 12.0, part)) rGroove = smoothstep(0.006, 0.0, abs(mod(o.y + 0.5, 0.075) - 0.0375)); put(max(abs(h) - 0.022, abs(l - r * 0.94) - 0.020), 11.0, part); put(ell(vec3(o.xy, 0.0) + vec3(0.0, 0.0, 0.0) + n * 0.0 + vec3(0.0, 0.0, h - 0.01), vec3(r * 0.24, r * 0.24, r * 0.20)), 11.0, part); put(max(max(abs(h) - 0.020, abs(o.y) - 0.022), l - r), 11.0, part);
}
/** 大きな長い盾。m＝材質 */
void tower(vec3 p, vec3 c, float a, vec2 sz, float m, int part)
{
    if (!on(part) || far(length(p - c) - sz.y * 1.25, part)) return; vec3 q = turn(p - c, a); float z = q.z - 0.9 * q.x * q.x, top = sz.y - 0.35 * abs(q.x) - 0.05 * step(0.7, noise(vec3(q.x * 14.0, 2.0, 1.0))), bot = sz.y * (1.0 - 0.75 * pow(abs(q.x) / sz.x, 2.0)); float o = max(abs(q.x) - sz.x, max(q.y - top, -q.y - bot));
    if (put(max(abs(z) - 0.018, o) * 0.75, m, part)) rGroove = smoothstep(0.010, 0.0, abs(o + 0.045)); put(max(abs(z) - 0.030, abs(o + 0.022) - 0.020) * 0.75, 11.0, part); put(max(abs(z + 0.012) - 0.024, min(abs(q.x), abs(q.y - 0.06)) - 0.024) * 0.75 + max(o, 0.0), 11.0, part);
    put(length(vec3(abs(q.x) - sz.x * 0.45, abs(q.y - 0.06) - sz.y * 0.38, z + 0.02)) - 0.020, 11.0, part);
}
/** 手さげのランタン。fire＝中の火の部品（灯だけを消す敵のために、分けられる） */
void lamp0(vec3 p, vec3 c, float k, int part, int fire)
{
    if (!on(part) && !on(fire)) return; float f = length(p - c) - 0.36 * k; if (f > 0.14) { put(f, 13.0, part); put(f, 13.0, fire); return; } vec3 q = (p - c) / k; float a = atan(q.z, q.x), r = length(q.xz);
    float d = max(length(vec2(r - 0.080, mod(a + 0.3, 1.0472) * 0.080 - 0.042)) - 0.009, abs(q.y) - 0.11); d = min(d, min(box(vec3(r, abs(q.y) - 0.12, 0.0), vec3(0.092, 0.012, 0.02)) - 0.006, capsule(q, vec3(0, 0.13, 0), vec3(0, 0.19, 0), 0.046, 0.016))); d = min(d, length(vec2(length(q.xy - vec2(0.0, 0.245)) - 0.042, q.z)) - 0.008);
    put(d * k, 11.0, part); put((length(q * vec3(1.25, 0.85, 1.25)) - 0.055) * k, 10.0, fire);
}
void lanternIn(vec3 p, vec3 c, float k, int part) { lamp0(p, c, k, part, part); }
/** 鎖。a→b */
void chain(vec3 p, vec3 a, vec3 b, float r, int part)
{
    if (!on(part) || far(capsule(p, a, b, r * 1.6, r * 1.6), part)) return; vec3 u = normalize(b - a), s = normalize(cross(u, vec3(0.3, 0.2, 1.0))), n = cross(u, s); float L = length(b - a), st = r * 2.3, h = clamp(dot(p - a, u), 0.0, L), i = floor(h / st); vec3 q = p - a - u * (i + 0.5) * st; vec3 l = vec3(dot(q, s), dot(q, u), dot(q, n)); if (mod(i, 2.0) > 0.5) l = l.zyx;
    put(length(vec2(length(vec2(l.x, max(abs(l.y) - r * 0.55, 0.0))) - r * 0.62, l.z)) - r * 0.27, 11.0, part);
}
/** 炎。c＝根もと、u＝のびる向き */
void flame(vec3 p, vec3 c, vec3 u, float k, int part) { if (!on(part)) return; vec3 q = p - c; float h = dot(q, normalize(u)); vec3 o = q - normalize(u) * h; o.x -= 0.03 * k * sin(h / k * 13.0); float t = clamp(h / k, 0.0, 1.0); put((length(vec3(o.x, min(h, 0.0) + max(h - k, 0.0), o.z)) - k * 0.26 * (1.0 - t) * (0.75 + 0.6 * sin(t * 3.0))) * 0.45, 10.0, part); }
/** こうもりの翼。a＝付け根、b＝ひじ（いちばん高い所）、t1〜t3＝骨の先 */
void wing(vec3 p, vec3 a, vec3 b, vec3 t1, vec3 t2, vec3 t3, float r, int part)
{
    if (!on(part)) return; flesh(capsule(p, a, b, r, r * 0.7), 0.02, part); flesh(min(min(capsule(p, b, t1, r * 0.62, r * 0.18), capsule(p, b, t2, r * 0.55, r * 0.18)), capsule(p, b, t3, r * 0.50, r * 0.18)), 0.02, part); put(capsule(p, b, b + normalize(b - a) * r * 3.5 + vec3(0.0, r * 2.0, 0.0), r * 0.5, 0.003), 6.0, part);
    vec3 q[5]; q[0] = t1; q[1] = t2; q[2] = t3; q[3] = a; float d = 9.0;
    for (int i = 0; i < 3; i++)      // 骨と骨の間の、うすい膜
    {
        vec3 u = q[i] - b, v = q[i + 1] - b, w = p - b, n = normalize(cross(u, v)); float uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), wu = dot(w, u), wv = dot(w, v), D = uv * uv - uu * vv, s = (uv * wv - vv * wu) / D, t = (uv * wu - uu * wv) / D;
        float edge = max(max(-s, -t), s + t - 1.0 + 0.55 * max(s, 0.0) * max(t, 0.0) * 2.0) * min(sqrt(uu), sqrt(vv)) * 0.7, tear = i == 1 ? 0.045 - length(vec2(s - 0.42, t - 0.30)) : -1.0; d = min(d, max(max(abs(dot(w, n)) - 0.006, edge), tear * 0.5));
    }
    put(d * 0.7, 20.0, part);
}
/** うねる触手。a→b→c */
void tentacle(vec3 p, vec3 a, vec3 b, vec3 c, float r, int part) { if (!on(part)) return; float t = along(p, a, c); flesh(horn(p + vec3(0.03 * sin(p.y * 13.0), 0.0, 0.0), a, b, c, r, r * 0.7, r * 0.14) - r * 0.10 * abs(sin(t * 26.0)), r * 0.7, part); }
/** 岩のかたまり */
void rock(vec3 p, vec3 c, vec3 hf, float seed, int part)
{
    if (!on(part) || far(length(p - c) - length(hf), part)) return; vec3 q = roll(turn(p - c, (h1(seed) - 0.5) * 0.5), (h1(seed + 3.0) - 0.5) * 0.35), n = q * 5.0 + seed; float cut = dot(abs(q) / hf, vec3(1.0)) - 2.15;
    float d = max(box(q, hf - 0.03) - 0.03, cut * min(hf.x, min(hf.y, hf.z)) * 0.55) - (fbm(n) - 0.5) * 0.050; float cr = crack(q * 3.0 + seed, 0.05); d += 0.014 * cr; if (put(d * 0.8, 16.0, part)) rGroove = cr * 0.8;
}

// ---- 1体だけが使う部品 ----
/** はだに穴をあける */
void carve0(float d) { S = max(S, -d); sRaw = max(sRaw, -d); }
/** 首輪と、切れた鎖 */
void scarfBand(vec3 p)
{
    if (!on(TORSO)) return; vec3 q = tilt(p - NECK - vec3(0.0, 0.01, 0.02), 1.25); put(max(abs(length(q.xz) - 0.088) - 0.012, abs(q.y) - 0.030), 12.0, TORSO);
    float a = atan(q.x, q.z); vec3 c = vec3(mod(a, 0.7854) * 0.088 - 0.0346, q.y, length(q.xz) - 0.100); put(max(length(c.xy) - 0.020 * (1.0 - c.z / 0.075), -c.z) * 0.6, 11.0, TORSO); chain(p, NECK + vec3(0.05, -0.09, -0.02), NECK + vec3(0.11, -0.36, 0.02), 0.026, TORSO);
}
/** 体をおおう、たれた苔。s0・part＝はだまでの距離と、その部品 */
void fringe(vec3 p, float s0, int part)
{
    if (s0 > 0.4 || part == HEADP) return; float a = p.x * 0.9 + p.z * 0.6, lump = noise(p * vec3(9.0, 3.5, 9.0)), low = noise(vec3(a * 7.0, 1.0, 3.0)) * 0.20 + noise(vec3(a * 23.0, 5.0, 3.0)) * 0.13;
    bool leg = part == THR || part == THL || part == SHR || part == SHL; float top = leg ? 0.0 : smoothstep(0.0, 0.10, p.y - (part == TORSO ? 0.78 : 0.70) - low + 0.16), strand = 0.5 + 0.5 * sin(a * 62.0 + 7.0 * lump);
    put((s0 - 0.060 * top * (0.35 + 0.40 * strand + 0.45 * lump) + (1.0 - top) * 0.055) * 0.60, noise(p * 3.0 + 2.0) > 0.5 ? 15.0 : 17.0, part);
}
/** 2つ目の頭（角が1本） */
void headTwo(vec3 h) { gHead = EXTRA; headGob(h, 0.15, 1.5, 0.060, 0.9); if (on(EXTRA)) put(horn(h, vec3(0.0, 0.150, -0.080), vec3(0.0, 0.260, -0.130), vec3(0.0, 0.350, -0.100), 0.044, 0.030, 0.004), 6.0, EXTRA); gHead = HEADP; }
/** 骨のすね当てと、ひざ当て */
void plateBone(vec3 p) { plate(p, KR, AR, 0.128, 0.090, 6.0, SHR); plate(p, KL, AL, 0.128, 0.090, 6.0, SHL); cop(p, KR, 0.135, 6.0, SHR); cop(p, KL, 0.135, 6.0, SHL); plate(p, EL, HL, 0.138, 0.112, 6.0, FOREL); }
/** 体じゅうが口の頭。r＝頭の大きさ、m＝口の大きさ、n＝歯の数 */
void bigMouth(vec3 p, vec3 c, vec3 r, vec2 m, int n)
{
    if (!on(HEADP) || far(length(p - c) - max(r.x, max(r.y, r.z)) - 0.30, HEADP)) return;
    vec3 q = turn(p - c, -0.12); q.x += 0.02 * sin(q.y * 13.0); vec2 e = q.xy / m; float l = length(e), a = atan(e.y, e.x), mm = min(m.x, m.y), d = ell(q, r), hole = max((l - 1.0) * mm, q.z + 0.03);
    flesh(smax(d, -hole, 0.03), 0.08, HEADP); if (q.z < 0.0) flesh(length(vec2((l - 1.05) * mm, d - 0.004)) - 0.034 - 0.010 * sin(a * 23.0) * sin(a * 5.0), 0.035, HEADP);
    if (put(max(d + 0.115, q.z + 0.02), 7.0, HEADP)) rMark = smoothstep(0.95, 0.15, l) * 0.8 + 0.10;
    for (int i = 0; i < 2; i++)      // 歯は2列。奥の列は小さい
    {
        float N = float(n) - 3.0 * float(i), st = 6.28318 / N, k = floor(a / st + 0.5 * float(i)), t = (a - (k + 0.5 - 0.5 * float(i)) * st) * l * (m.x + m.y) * 0.5, w = (1.02 - 0.24 * float(i) - l) * mm, lg = (i == 0 ? 0.120 : 0.075) * (0.65 + 0.75 * h1(k + 3.0 + float(i) * 40.0)), dp = d + 0.010 + 0.065 * float(i) + w * 0.25;
        if (q.z < 0.0 && put(max(length(vec2(t, dp)) - (i == 0 ? 0.030 : 0.020) * (1.0 - w / lg), max(-w - 0.03, w - lg)) * 0.5, 6.0, HEADP)) rMark = 0.5;
    }
    if (r.y > 0.35) { if (put(horn(q, vec3(0.0, -0.05, -0.16), vec3(-0.03, -0.20, -0.42), vec3(-0.10, -0.50, -0.46), 0.075, 0.062, 0.014) + 0.004 * sin(q.y * 80.0), 7.0, HEADP)) rMark = 0.42; }
    vec3 s = vec3(abs(q.x), q.yz); for (int i = 0; i < 3; i++) { float k = float(i); vec3 o = vec3(r.x * (0.22 + 0.24 * k), r.y * (0.93 - 0.17 * k), -r.z * (0.46 - 0.06 * k)); vec3 g = o + vec3(0.004, 0.004, -0.024); float rr = 0.030 - 0.004 * k; flesh(length(s - o) - 0.044, 0.03, HEADP); flesh(lid(s - g, rr, 0.10, 0.6), 0.006, HEADP); glow(s, g, rr, HEADP); }
}
/** 宙にうく大きな目玉。まぶた・骨の冠（体）と、目玉（頭）に分かれる */
void eyeBall(vec3 p)
{
    vec3 q = p - CHEST; if (length(q) - 0.95 > 0.14) { put(length(q) - 0.95, 13.0, TORSO); return; }
    if (on(HEADP) && put(length(q - vec3(0.0, 0.0, -0.055)) - 0.365, 14.0, HEADP))
    {
        vec3 n = normalize(q - vec3(0.0, 0.0, -0.055)), g = normalize(vec3(-0.20, -0.12, -1.0)); float k = dot(n, g); rMark = k > 0.86 ? 0.70 + 0.30 * smoothstep(0.86, 1.0, k) : 0.42; vec3 s = normalize(cross(g, vec3(0.0, 1.0, 0.0))), t = cross(s, g); float a = atan(dot(n, t), dot(n, s));
        if (abs(dot(n, s)) < 0.045 && k > 0.80) rMark = 0.99; rGroove = k > 0.80 ? smoothstep(0.86, 0.80, k) + 0.45 * smoothstep(0.55, 0.9, sin(a * 37.0 + sin(k * 60.0))) : 0.75 * crack(n * 3.6 + 1.0, 0.045) * smoothstep(0.86, 0.45, k);
    }
    if (on(TORSO))
    {
        float d = length(q * vec3(1.0, 1.04, 1.0) - vec3(0.0, 0.0, 0.03)) - 0.430 - 0.020 * noise(p * 9.0), up = 0.215 - 0.10 * abs(q.x) + 0.16 * abs(q.x + 0.05), op = max(max(q.y - up * (1.0 - 5.0 * q.x * q.x) - 0.28 * abs(q.x), -q.y - 0.205 + 1.3 * q.x * q.x), max(abs(q.x) - 0.385, q.z + 0.05)); flesh(smax(d, -op, 0.04) - 0.007 * smoothstep(0.4, 0.9, sin(q.y * 70.0 + 9.0 * q.x * q.x)), 0.05, TORSO);
        vec3 m = vec3(abs(q.x), q.yz); for (int i = 0; i < 4; i++) { float t = float(i) * 0.46 + (i == 0 ? 0.0 : 0.05); vec3 o = vec3(sin(t), cos(t), -0.12), b = normalize(o + vec3(0.0, 0.0, 0.10)); float ln = 0.30 - 0.05 * float(i); put(horn(m, b * 0.40, b * (0.42 + ln * 0.55) + vec3(0.0, 0.02, 0.05), b * (0.42 + ln) + vec3(0.0, 0.05, -0.03), 0.058, 0.040, 0.004), 6.0, TORSO); }
        chain(p, CHEST + vec3(-0.40, 0.18, 0.04), CHEST + vec3(-0.30, -0.36, -0.22), 0.034, TORSO); chain(p, CHEST + vec3(0.40, 0.18, 0.04), CHEST + vec3(0.30, -0.36, -0.22), 0.034, TORSO);
    }
}
/** 処刑人の、目だけあいた革ずきん */
void execHood(vec3 h)
{
    if (!on(HEADP) || far(length(h) - 0.62, HEADP)) return; vec3 m = vec3(abs(h.x), h.yz);
    float d = smin(ell(h - vec3(0.0, 0.02, 0.0), vec3(0.185, 0.200, 0.200)), capsule(h, vec3(0.0, 0.10, 0.04), vec3(0.02, 0.40, 0.12), 0.135, 0.018), 0.08); d = smin(d, ell(h - vec3(0.0, -0.20, 0.03), vec3(0.270, 0.095, 0.230)), 0.07); d = smin(d, capsule(h, vec3(0.0, 0.0, -0.16), vec3(0.0, -0.14, -0.17), 0.045, 0.05), 0.05); d += 0.006 * sin(h.y * 46.0 + h.x * 22.0) * smoothstep(0.05, 0.25, abs(h.y));
    float slit = ell(roll(m - vec3(0.078, 0.018, -0.190), 0.40), vec3(0.052, 0.024, 0.070)), full = d; d = smax(d, -slit, 0.010); put(d * 0.8, 17.0, HEADP); put(full + 0.030, 7.0, HEADP); glow(m, vec3(0.078, 0.018, -0.150), 0.030, HEADP);
    put(max(abs(full - 0.004) - 0.010, abs(h.y - 0.098 - 0.10 * h.z) - 0.020) * 0.8, 11.0, HEADP); float x = abs(h.y + 0.02); if (put(max(abs(full - 0.002) - 0.005, max(abs(abs(h.x) - 0.35 * (mod(h.y + 1.0, 0.045) - 0.022)) - 0.004, max(h.z, x - 0.11 - h.y * 0.0))) * 0.7, 12.0, HEADP)) rGroove = 0.0;
}
/** とげの付いた首輪 */
void spikeRing(vec3 p)
{
    vec3 q = tilt(p - NECK - vec3(0.0, -0.035, 0.0), 0.35); float a = atan(q.x, -q.z), r = length(q.xz); put(max(abs(r - 0.235) - 0.018, abs(q.y) - 0.042), 11.0, TORSO); vec3 c = vec3((mod(a + 0.314, 0.6283) - 0.314) * 0.235, q.y - 0.010, r - 0.25); put(max(length(c.xy) - 0.034 * (1.0 - c.z / 0.150), -c.z) * 0.6, 11.0, TORSO);
}
/** 鎧の割れ目から見える、光る肉 */
void veins(vec3 p) { if (R.y == 19.0 && int(rP) == TORSO && crack(p * vec3(4.2, 3.4, 4.2) + 2.0, 0.050) * smoothstep(0.40, 0.55, noise(p * 3.1 + 5.0)) > 0.35) { R.y = 18.0; rMark = 0.55; rGroove = 0.0; } }
/** 頭にかぶせた鉄のおり */
void cageHelm(vec3 h)
{
    if (!on(HEADP) || far(length(h) - 0.60, HEADP)) return; vec3 m = vec3(abs(h.x), h.yz);
    float d = smin(ell(h - vec3(0.0, 0.02, 0.01), vec3(0.165, 0.170, 0.170)), ell(h - vec3(0.0, -0.095, -0.05), vec3(0.150, 0.090, 0.135)), 0.06), full = d, cy = -0.085 + 1.6 * m.x * m.x, op = 0.046 * sqrt(max(1.0 - m.x * m.x / 0.0145, 0.0)), mo = max(abs(h.y - cy) - op, h.z + 0.02) * 0.75; d = max(d, -mo); d = smax(d, -(length(m - vec3(0.070, 0.035, -0.185)) - 0.050), 0.014); flesh(d, 0.04, HEADP); if (put(full + 0.045, 7.0, HEADP)) rMark = 0.5; glow(m, vec3(0.068, 0.033, -0.128), 0.030, HEADP);
    float tx = mod(h.x, 0.036) - 0.018, up = (cy + op - h.y) / 0.034, lo = (h.y - cy + op) / 0.034; if (put(max(max(min(max(abs(tx) - 0.013 * (1.0 - up), up - 1.0), max(abs(tx) - 0.012 * (1.0 - lo), lo - 1.0)), max(abs(full + 0.010) - 0.010, m.x - 0.115)), mo - 0.012) * 0.5, 6.0, HEADP)) rMark = 0.5;
    float a = atan(h.x, -h.z), r = length(h.xz * vec2(1.0, 0.95)), w = 0.222 - 0.9 * max(h.y - 0.13, 0.0) * max(h.y - 0.13, 0.0) * 6.0; put(max(length(vec2((mod(a + 0.314, 0.6283) - 0.314) * r, r - w)) - 0.016, max(h.y - 0.275, -h.y - 0.185)) * 0.75, 11.0, HEADP);
    for (int i = 0; i < 3; i++) { float y = i == 0 ? -0.180 : i == 1 ? 0.105 : 0.265, rr = i == 2 ? 0.125 : 0.226; put(max(abs(r - rr) - 0.014, abs(h.y - y) - (i == 0 ? 0.030 : 0.017)), 11.0, HEADP); } put(horn(h, vec3(0.0, 0.26, 0.0), vec3(0.0, 0.34, 0.0), vec3(0.0, 0.42, 0.0), 0.055, 0.032, 0.004), 11.0, HEADP); put(box(h - vec3(0.0, -0.215, -0.235), vec3(0.036, 0.034, 0.018)) - 0.008, 11.0, HEADP);
}
/** 番犬の首と頭。n＝首の付け根 */
void dogHead(vec3 p, vec3 c, vec3 n, float a, float nod, int part)
{
    if (!on(part)) return; flesh(capsule(p, n, c + vec3(0.0, -0.01, 0.06), 0.150, 0.105), 0.06, part); for (int i = 0; i < 3; i++) { vec3 b = mix(n, c, 0.35 + 0.28 * float(i)) + vec3(0.0, 0.10, 0.05); put(capsule(p, b, b + vec3(0.0, 0.10, 0.075), 0.032, 0.003), 6.0, part); }
    vec3 h = headAt(p, c, a, nod, 1.12); headBeast(h, 0.185, 0.130, 13.0, 0.085, part); if (on(part)) { vec3 m = vec3(abs(h.x), h.yz), e = vec3(0.084, 0.046, -0.122); flesh(lid(m - e, 0.026, -0.10, 0.75), 0.004, part); flesh(-(e.y - 0.016 - m.y) > 0.0 ? 9.0 : length(m - e) - 0.031, 0.004, part); glow(m, e, 0.026, part); } gK = 1.0;
}
/** 胸の中で光る心臓と、それをおさえる骨のつめ */
void core(vec3 p, vec3 c, float r)
{
    if (!on(TORSO) || far(length(p - c) - r * 3.0, TORSO)) return; vec3 q = p - c; float d = smin(ell(q - vec3(0.018, 0.012, 0.0), vec3(r, r * 1.05, r * 0.75)), ell(q - vec3(-0.010, -r * 0.65, 0.0), vec3(r * 0.62, r * 0.80, r * 0.6)), r * 0.4); if (put(d - 0.004 * sin(q.y * 90.0 + q.x * 40.0), 18.0, TORSO)) rMark = 0.45 + 0.55 * noise(p * 34.0);
    for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + 0.35; vec3 o = vec3(cos(a), sin(a), 0.0); put(horn(q, o * r * 1.95 + vec3(0.0, 0.0, 0.05), o * r * 1.55 + vec3(0.0, 0.0, -r * 0.75), o * r * 0.62 + vec3(0.0, 0.0, -r * 0.95), r * 0.24, r * 0.19, 0.004), 6.0, TORSO); }
}
/** はだの割れ目から、光がもれる */
void cracks(vec3 p) { float c = crack(p * vec3(3.4, 2.6, 3.4) + 4.0, 0.030) * smoothstep(0.42, 0.56, noise(p * 2.6 + 9.0)); if (c > 0.4) { sMat = 18.0; sMark = 0.5; } }
/** 岩をしばる革ひも。c・hf・seed は rock と同じにする */
void lashing(vec3 p, vec3 c, vec3 hf, float seed, int part) { if (!on(part)) return; vec3 q = roll(turn(p - c, (h1(seed) - 0.5) * 0.5), (h1(seed + 3.0) - 0.5) * 0.35); put(max(box(q, hf - 0.045) - 0.042, abs(abs(q.x) - 0.075) - 0.017) * 0.8, 12.0, part); }
