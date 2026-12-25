#version 300 es
// 1枚目の工程：武器・防具の立体を光線で調べて、向き・奥行き・材質・陰を書き出す（色と線は paint.glsl）。
// 座標：x=右、y=上、z=手前。絵に写る範囲は uFit（z=0 の所での、中心 x・y と半分の幅）。make-gear-art.mjs が、絵がマスいっぱいになるように決める。
// 物はどれも、斜め（左前）を向ける（ユーザーが決めた）。少しだけ遠近を付け、比率は、アイテムとレリックの絵に合わせて、少しずんぐりさせる（細長いと、小さく出したときに弱い）。
precision highp float;
// ITEM は描く物の番号（make-gear-art.mjs が #define で入れる。1つずつ組み立てる方が速い）
uniform vec2 uRes;
uniform vec3 uFit;
layout(location = 0) out vec4 oGeo;    // 向き xyz（z=奥。アイテムの絵と同じ向き）、奥行き（当たらなかった所は 99）
layout(location = 1) out vec4 oMat;    // 材質、すきまの陰、光の影、溝の深さ
layout(location = 2) out vec4 oLoc;    // 物の上での場所 xyz（もようを、物の向きに沿わせる）、縫い目などの明るい印

const float EYE = 5.2, PI = 3.14159265;
// 材質。番号は paint.glsl（アイテムの絵と同じ番号）に合わせる。RUST は、さびを強く出すだけの鉄
const float IRON = 5.0, STEEL = 24.0, RUST = 5.0, BRASS = 4.0, LEATHER = 1.0, WOOD = 6.0, CLOTH = 3.0, WRAP = 22.0, CORD = 12.0, INSIDE = 15.0, PAPER = 7.0, STRAP = 2.0;
// 41 から先は、武器・防具だけの色（アイテムの絵には無い）。持ち主の服の色に合わせてある
const float SILVER = 24.0, POWDER = 14.0, TRIM = 47.0, LEAF = 17.0, TEAL = 18.0, BONE = 19.0, COIN = 20.0, NAVY = 22.0, FAWN = 28.0, GAUZE = 32.0,
    BLACK = 41.0, ASH = 42.0, VIOLET = 43.0, PLUM = 44.0, ORANGE = 45.0, VERMILION = 46.0, RED = 48.0, PINK = 49.0, FELT = 50.0, FELT2 = 51.0, RUSSET = 52.0, BIRCH = 53.0, GEMV = 54.0, INK = 55.0, TEARS = 56.0,
    CRYSTAL = 57.0, GLOW = 58.0, POISON = 59.0, SEA = 60.0, SLATE = 61.0, STAIN = 62.0, CHAR = 63.0, DIRT = 64.0;

float gGroove, gMark;    // いま調べている所の、溝の深さと、明るい印（色づけに使う）
vec3 gLoc;

float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.6 + noise(p * 2.1 + 7.1) * 0.27 + noise(p * 4.3 + 3.7) * 0.13; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float capsule(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r; }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float ellipsoid(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-4); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }      // y 軸のまわりの輪
vec2 opU(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
/** 段差をなめらかに上がる 0→1（a<b） */
float ss(float a, float b, float x) { return smoothstep(a, b, x); }

/** 刃：ひし形の断面。w=幅の半分、t=厚みの半分 */
float blade(vec3 q, float w, float t) { w = max(w, 0.002); return (abs(q.x) * t + abs(q.z) * w - w * t) / sqrt(w * w + t * t); }

/** 刃こぼれ：x の符号の側の刃を、高さ y の所で、r だけ丸くえぐる */
float notch(vec3 q, float x, float y, float r) { return sign(q.x) == sign(x) ? r * 0.95 * max(1.0 - abs(q.y - y + 0.25 * r) / r, 0.0) : 0.0; }

/** 打たれたへこみ。c＝中心、w＝広さ、h＝深さ。丸いと穴に見えるので、斜めに細長くする */
float dent(vec3 q, vec3 c, float w, float h) { vec3 v = q - c; v.xy = rot(0.6 + 3.0 * c.x) * v.xy; v.x *= 0.50; v.y *= 1.25; return h * exp(-dot(v, v) / (w * w)); }
/** 斜めに持ち上げた剣の向きにする（切っ先が右上）。pitch だけ、切っ先を奥へ倒す */
vec3 swordSpace(vec3 p, float lean, float turn, float pitch) { p.xy = rot(-lean) * p.xy; p.yz = rot(-pitch) * p.yz; p.xz = rot(turn) * p.xz; return p; }
/** 刃の所だけ、短く太くする。y0=つばの高さ、sy=縮める割合、sx=太らせる割合。柄とつばは、もとの座標（h）を hilt で一回り大きくして組み立てる */
vec3 stout(vec3 q, float y0, float sy, float sx) { return vec3(q.x / sx, q.y > y0 ? y0 + (q.y - y0) * sy : q.y, q.z / sx); }
vec3 hilt(vec3 h, float y0, float k) { h.y -= y0; h /= k; h.y += y0; return h; }
/** 本物に近い刃：平らな腹と、両側の刃の斜面。w=幅の半分、t=腹の厚みの半分 */
float realBlade(vec3 q, float w, float t) { return max(abs(q.z) - t, blade(q, w, t * 2.1)); }

/** 巻いた革ひも。y の範囲 a〜b、太さ r。巻き目は、少し傾いた段にする */
float wrapGrip(vec3 q, float a, float b, float r, float pitch, float swell)
{
    float mid = (a + b) * 0.5, u = (q.y - mid) / (b - a) * 2.0;
    float turn = (q.y + atan(q.x, q.z) / (2.0 * PI) * pitch) / pitch, f = abs(fract(turn) - 0.5) * 2.0;
    float R = r + swell * (1.0 - u * u) - 0.016 * ss(0.62, 1.0, f);
    gGroove = ss(0.70, 1.0, f);
    return max(length(q.xz * vec2(1.0, 1.12)) - R, abs(q.y - mid) - (b - a) * 0.5) * 0.8;
}

// ---- 0：鉄の剣。飾りのない、まっすぐな剣。まっすぐなつば、丸い柄頭 ----
vec2 ironSword(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.55, 0.42); q.y += 0.30; vec3 h = q; q = stout(q, -0.72, 1.62, 1.26); gLoc = h; gGroove = 0.0;
    float nick = notch(q, 0.1, 0.62, 0.034) + notch(q, -0.1, 0.18, 0.026) + notch(q, 0.1, 1.02, 0.022) + notch(q, -0.1, 0.90, 0.030) + notch(q, 0.1, 0.28, 0.022) + notch(q, -0.1, -0.22, 0.020) + notch(q, -0.1, 1.18, 0.020) + 0.004 * noise(vec3(q.y * 16.0, sign(q.x) * 3.0, 2.0));      // 刃こぼれ
    float w = 0.146 - 0.034 * ss(-0.7, 1.35, q.y) - nick, tip = max(1.62 - q.y, 0.0) * 0.40, k = min(1.0, tip / 0.10 + 0.10);
    float ful = (1.0 - ss(0.018, 0.036, abs(q.x))) * (1.0 - ss(0.55, 0.95, q.y));                                  // 浅い溝
    float bl = max(realBlade(q, max(min(w, tip), 0.002), 0.021 * k) + 0.010 * ful, max(-0.74 - q.y, q.y - 1.61));
    vec2 r = vec2(bl * 0.45, IRON); float g = ful * 0.45; q = hilt(h, -0.765, 1.24);
    float ax = abs(q.x), guard = box(q - vec3(0, -0.765, 0), vec3(0.385, 0.026 + 0.022 * ss(0.10, 0.40, ax), 0.034 + 0.014 * ss(0.10, 0.40, ax)) - 0.012) - 0.012;
    guard = min(guard, box(q - vec3(0, -0.765, 0), vec3(0.075, 0.040, 0.058) - 0.012) - 0.012);
    if (guard * 0.8 < r.x) { r = vec2(guard * 0.8, IRON); g = 0.0; }
    gGroove = 0.0; float gr = wrapGrip(q, -1.225, -0.80, 0.062, 0.078, 0.014), gg = gGroove; if (gr < r.x) { r = vec2(gr, LEATHER); g = gg; }
    vec3 c = q - vec3(0, -1.335, 0); float cr = length(c.xy), pm = smax(ellipsoid(c, vec3(0.132, 0.132, 0.105)), abs(c.z) - 0.058, 0.03);
    pm = max(pm, -max(abs(cr - 0.070) - 0.007, 0.046 - abs(c.z))); pm = min(pm, capsule(q, vec3(0, -1.225, 0), vec3(0, -1.215, 0), 0.066)); pm = min(pm, capsule(q, vec3(0, -1.46, 0), vec3(0, -1.475, 0), 0.028));
    if (pm * 0.8 < r.x) { r = vec2(pm * 0.8, IRON); g = 0.0; }
    gGroove = g; return r;
}

// ---- 1：鋼の剣。よくみがいた刃に、細い溝。先が巻いた真ちゅうのつば、青い革と針金の柄 ----
vec2 steelSword(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.55, 0.42); q.y += 0.30; vec3 h = q; q = stout(q, -0.72, 1.62, 1.26); gLoc = h; gGroove = 0.0;
    float w = 0.158 - 0.040 * ss(-0.7, 1.30, q.y) - notch(q, 0.1, 0.74, 0.022) - notch(q, -0.1, 0.34, 0.018) - notch(q, 0.1, -0.05, 0.016), tip = max(1.62 - q.y, 0.0) * 0.36, k = min(1.0, tip / 0.10 + 0.08);
    float ful = (1.0 - ss(0.014, 0.030, abs(abs(q.x) - 0.034 * (1.0 - ss(0.2, 0.75, q.y))))) * (1.0 - ss(0.50, 0.80, q.y)) * ss(-0.70, -0.62, q.y);      // 2本の細い溝が、先で1本になって消える
    float bl = max(blade(q, max(min(w, tip), 0.002), 0.042 * k) + 0.008 * ful, max(-0.72 - q.y, q.y - 1.61));
    vec2 r = vec2(bl * 0.45, STEEL); float g = ful * 0.55; q = hilt(h, -0.765, 1.24);
    // つば：刃の側へ反った腕。先は、平たく巻いた渦
    vec3 a = vec3(abs(q.x), q.y, q.z); float bend = -0.775 + 0.80 * a.x * a.x;
    float arm = length(vec2(max(a.x - 0.36, 0.0), length(vec2(a.y - bend, a.z * 0.80)))) - mix(0.050, 0.034, clamp(a.x / 0.36, 0.0, 1.0));
    vec3 cu = a - vec3(0.400, -0.622, 0.0); float cr = length(cu.xy), curl = smax(cr - 0.070, abs(cu.z) - 0.040, 0.02); float spiral = abs(fract(cr / 0.034 - atan(cu.y, cu.x) / (2.0 * PI)) - 0.5) * 2.0; curl += 0.006 * ss(0.5, 0.95, spiral) * (1.0 - ss(0.050, 0.066, cr));
    float hub = smax(ellipsoid(q - vec3(0, -0.765, 0), vec3(0.115, 0.092, 0.092)), abs(q.y + 0.765) - 0.075, 0.02);
    float guard = smin(smin(arm * 0.8, curl, 0.03), hub, 0.035);
    if (guard < r.x) { r = vec2(guard, BRASS); g = 0.0; }
    float mid = -1.02, u = (q.y - mid) / 0.20, R = 0.054 + 0.012 * (1.0 - u * u), turn = (q.y / 0.105 + atan(q.x, q.z) / (2.0 * PI)), f = abs(fract(turn) - 0.5) * 2.0;
    float gr = max(length(q.xz * vec2(1.0, 1.12)) - R + 0.007 * ss(0.62, 0.95, f), abs(q.y - mid) - 0.205) * 0.8; if (gr < r.x) { r = vec2(gr, WRAP); g = 0.7 * ss(0.60, 0.90, f); }
    float wire = max(abs(length(q.xz * vec2(1.0, 1.12)) - R + 0.004) - 0.007, max((1.0 - f) * 0.050 - 0.010, abs(q.y - mid) - 0.200)) * 0.5; if (wire < r.x) { r = vec2(wire, BRASS); g = 0.0; }      // 溝にそわせた針金
    float ring = min(torus(q - vec3(0, -0.835, 0), 0.056, 0.016), torus(q - vec3(0, -1.222, 0), 0.056, 0.018));
    vec3 c = q - vec3(0, -1.345, 0); float pm = ellipsoid(c, vec3(0.120, 0.112, 0.112)); pm += 0.007 * ss(0.55, 0.95, abs(fract(atan(c.x, c.z) / (2.0 * PI) * 10.0) - 0.5) * 2.0) * (1.0 - ss(0.06, 0.10, abs(c.y)));
    pm = min(pm, capsule(q, vec3(0, -1.45, 0), vec3(0, -1.475, 0), 0.026));
    float b = min(ring, pm * 0.8); if (b < r.x) { r = vec2(b, BRASS); g = 0.0; }
    gGroove = g; return r;
}

/** 垂れた布きれ。a から下へ、dir の側へ流れて、先が細く裂ける（見る人から見た向きで、下に垂れる） */
float ribbon(vec3 p, vec3 a, float len, float sway, float w, float seed)
{
    vec3 q = p - a; float t = clamp(-q.y / len, 0.0, 1.0);
    q.x -= sway * t * t + 0.045 * sin(t * 7.0 + seed) * t; q.z -= 0.05 * sin(t * 6.0 + seed * 2.0);
    float ww = w * (1.0 - 0.18 * t) * (0.86 + 0.28 * noise(vec3(q.y * 13.0, seed, sign(q.x)))), tw = 0.35 * sin(t * 4.0 + seed);
    q.xz = rot(tw) * q.xz;
    float rag = -q.y - len * (0.78 + 0.30 * noise(vec3(q.x * 38.0, seed, 0.0)));
    return max(box(vec3(q.x, 0.0, q.z), vec3(ww, 1.0, 0.012)) - 0.010, max(rag, q.y - 0.02)) * 0.55;
}

// ---- 2：古びた短剣。刃が欠けて、さびている。つばは片方が折れ、柄に布を巻いてある ----
vec2 oldDagger(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.55, 0.40) / 1.12; q.y += 0.02; vec3 h = q; q = stout(q, -0.24, 1.28, 1.22); gLoc = h; gGroove = 0.0;
    float pit = fbm(q * 15.0);
    float chip = notch(q, 0.1, 0.42, 0.044) + notch(q, -0.1, 0.20, 0.036) + notch(q, -0.1, 0.66, 0.030) + notch(q, 0.1, 0.04, 0.026) + notch(q, 0.1, 0.80, 0.024) + 0.012 * noise(vec3(q.y * 22.0, sign(q.x) * 4.0, 8.0));
    float w = 0.152 - 0.030 * ss(-0.2, 0.8, q.y) - chip, tip = max(1.18 - q.y, 0.0) * 0.34, k = min(1.0, tip / 0.10 + 0.12);
    float bl = max(max(blade(q, max(min(w, tip), 0.002), 0.044 * k), max(-0.24 - q.y, q.y - 1.17)), q.y - 1.09 - 0.8 * (q.x + 0.01));      // 切っ先も、少し折れている
    vec2 r = vec2((bl + 0.006 * pit) * 0.5, RUST); float g = 0.0; q = hilt(h, -0.27, 1.14);
    float gl = box(q - vec3(-0.075, -0.27, 0), vec3(0.215, 0.030 + 0.012 * ss(0.1, 0.25, abs(q.x)), 0.044) - 0.012) - 0.012;
    gl = max(gl, q.x - 0.115 - 0.05 * noise(vec3(q.y * 28.0, q.z * 28.0, 1.0)));                                     // 左は残り、右は短く折れている
    gl = min(gl, box(q - vec3(0, -0.27, 0), vec3(0.070, 0.044, 0.062) - 0.012) - 0.012) + 0.006 * pit;
    if (gl * 0.8 < r.x) r = vec2(gl * 0.8, RUST);
    gGroove = 0.0; float gr = wrapGrip(q, -0.80, -0.315, 0.066, 0.092, 0.014) - 0.012 * (fbm(q * 13.0) - 0.5), gg = gGroove; if (gr < r.x) { r = vec2(gr, CLOTH); g = gg * 0.8; }
    vec3 c = q - vec3(0, -0.875, 0); float pm = smax(ellipsoid(c, vec3(0.108, 0.100, 0.092)), abs(c.z) - 0.066, 0.03) + 0.007 * pit;
    if (pm < r.x) { r = vec2(pm, RUST); g = 0.0; }
    // ほどけた布の先。物は傾いていても、布は下へ垂れる
    float t = min(ribbon(p, vec3(-0.50, -0.45, 0.45), 0.46, 0.02, 0.070, 1.0), ribbon(p, vec3(-0.42, -0.39, 0.45), 0.60, 0.13, 0.058, 4.0));
    if (t < r.x) { r = vec2(t, CLOTH); g = 0.0; }
    gGroove = g; return r;
}

/** 胴の形（鎧の下地）。外側が＋。keel=まん中の出っぱり */
float torso(vec3 q, float keel, out vec2 rr)
{
    float y = q.y;
    float rx = 0.485 + 0.150 * ss(-0.35, 0.38, y) + 0.105 * (1.0 - ss(-0.95, -0.36, y));
    float rz = 0.330 + 0.075 * ss(-0.35, 0.22, y) + 0.055 * (1.0 - ss(-0.95, -0.36, y));
    rz *= 1.0 - 0.62 * ss(0.36, 0.92, y);
    if (q.z > 0.0) rz += keel * (1.0 - ss(0.0, 0.30, abs(q.x))) * ss(-0.75, 0.0, y) * (1.0 - ss(0.45, 0.8, y));
    if (q.z > 0.0) rz += keel * 0.75 * exp(-pow((abs(q.x) - 0.25) / 0.19, 2.0) - pow((y - 0.24) / 0.26, 2.0));      // 胸のふくらみ
    rr = vec2(rx, rz);
    float k = pow(pow(abs(q.x) / rx, 2.4) + pow(abs(q.z) / rz, 2.4), 1.0 / 2.4);
    return (k - 1.0) * rz;
}
/** 胴の前と後ろの抜き型：首の穴、腕の穴、肩の線。中が− */
float cuirassCut(vec3 q, float low, float deep)
{
    float neck = q.z > 0.0 ? ellipsoid(vec3(q.xy - vec2(0, 0.98), 0.0), vec3(0.285, deep, 1.0)) : ellipsoid(vec3(q.xy - vec2(0, 1.02), 0.0), vec3(0.27, 0.24, 1.0));
    float arm = ellipsoid(vec3(abs(q.x) - 0.82, q.y - 0.30, 0.0), vec3(0.27, 0.38, 1.0));
    return smax(smax(-neck, -arm, 0.03), max(q.y - 0.93 + 0.20 * abs(q.x), low - q.y), 0.03);
}
vec3 armorSpace(vec3 p) { p.yz = rot(-0.16) * p.yz; p.xz = rot(0.62) * p.xz; return p; }

/** 端にそった縫い目：端からの距離 e、端にそった長さ s */
float stitch(float e, float s) { return (1.0 - ss(0.004, 0.010, abs(e - 0.040))) * ss(0.34, 0.46, abs(fract(s * 17.0) - 0.5) * 2.0); }

// ---- 3：革の鎧。胸をひもで編み上げ、肩に2枚重ねの革、腰に帯と短冊の革 ----
vec2 leatherArmor(vec3 p)
{
    vec3 q = armorSpace(p); q /= 1.04; gLoc = q; gGroove = 0.0; gMark = 0.0;
    vec2 rr; float d = torso(q, 0.02, rr), cut = cuirassCut(q, -0.62, 0.42);
    float seam = q.z > 0.0 ? abs(q.x) : 1.0, slit = (1.0 - ss(0.010, 0.030, seam)) * ss(-0.24, -0.18, q.y);
    float side = abs(abs(q.x) - 0.30 - 0.05 * q.y);                                                         // 前の革を3枚に分ける、縦の継ぎ目
    float join = q.z > 0.0 ? 1.0 - ss(0.004, 0.016, side) : 0.0;
    vec2 sl = rot(0.75) * (q.xy - vec2(0.42, 0.02)); float slash = q.z > 0.0 ? (1.0 - ss(0.35, 1.0, length(sl / vec2(0.155, 0.017)))) : 0.0; sl = rot(0.62) * (q.xy - vec2(0.39, -0.10)); if (q.z > 0.0) slash = max(slash, 1.0 - ss(0.35, 1.0, length(sl / vec2(0.105, 0.013))));      // 切られた跡
    float sh = smax(abs(d) - 0.034 + 0.020 * slit + 0.012 * join + 0.022 * slash + 0.010 * (fbm(q * 5.0) - 0.5), cut, 0.03);
    vec2 r = vec2(sh * 0.6, d < -0.015 ? INSIDE : LEATHER); float g = max(max(slit, join * 0.9), slash), m = d > 0.0 ? max(stitch(-cut, q.y + q.x), q.z > 0.0 ? stitch(side + 0.018, q.y) : 0.0) : 0.0;

    // 腰の短冊。2段、互い違い
    float ang = atan(q.x / rr.x, q.z / rr.y);
    for (int i = 0; i < 2; i++)
    {
        float fi = float(i), n = 15.0, a = ang / (2.0 * PI) * n + 0.5 * fi, id = floor(a), f = (fract(a) - 0.5) * 2.0 * PI / n * 0.56;
        float lowY = -0.99 + 0.12 * fi + 0.025 * (h1(id + 9.0 * fi) - 0.5) + 0.9 * f * f * 6.0;
        float torn = step(0.62, h1(id * 1.7 + 5.0 * fi)); lowY += torn * (0.055 + 0.05 * noise(vec3(f * 60.0, id, 2.0)) - 0.35 * abs(f - 0.03)) + 0.012 * noise(vec3(f * 45.0, id, 7.0));      // 裂けて、欠けた短冊
        float t = max(abs(d - 0.015 - 0.038 * fi - 0.02 * h1(id + 3.0)) - 0.020, max(abs(f) - 0.104, max(lowY - q.y, q.y + 0.50)));
        if (t * 0.6 < r.x) { r = vec2(t * 0.6, LEATHER); g = 0.0; m = stitch(min(0.104 - abs(f), q.y - lowY) + 0.020, q.y * 1.2 + f); }
    }
    // 帯と、真ちゅうの留め具
    float belt = max(abs(d - 0.075) - 0.024, abs(q.y + 0.50 - 0.03 * q.x) - 0.085) - 0.006;
    if (belt * 0.7 < r.x) { r = vec2(belt * 0.7, STRAP); g = 0.0; m = stitch(0.085 - abs(q.y + 0.50 - 0.03 * q.x) + 0.024, q.x * 1.1) * 0.8; }
    vec3 b = q - vec3(0.0, -0.50, rr.y + 0.105); float bk = max(box(b, vec3(0.115, 0.105, 0.020)) - 0.012, -box(b, vec3(0.070, 0.062, 0.2)));
    bk = min(bk, box(b - vec3(0.02, 0, 0.012), vec3(0.085, 0.014, 0.014)) - 0.006);
    if (bk < r.x) { r = vec2(bk, BRASS); g = 0.0; m = 0.0; }
    // 肩の革（2枚重ね）
    vec3 s = vec3(abs(q.x), q.yz);
    for (int i = 0; i < 2; i++)
    {
        float fi = float(i); vec3 c = s - vec3(0.60 + 0.055 * fi, 0.56 - 0.10 * fi, 0.0); c.xy = rot(-0.42) * c.xy;
        float e = ellipsoid(c, vec3(0.255 - 0.012 * fi, 0.27, 0.30 - 0.012 * fi)), lo = -0.02 - 0.10 * fi - c.y + 0.25 * c.z * c.z;
        float t = smax(abs(e) - 0.022, max(lo, -0.17 - c.x), 0.015);
        if (t * 0.7 < r.x) { r = vec2(t * 0.7, e < -0.012 ? INSIDE : LEATHER); g = 0.0; m = stitch(-lo + 0.005, c.z + c.x) * step(0.0, e); }
        vec3 rv = c - vec3(-0.06, 0.225 - 0.0 * fi, 0.15); float rvt = length(rv) - 0.030; if (i == 0 && rvt < r.x) { r = vec2(rvt, BRASS); g = 0.0; m = 0.0; }
    }
    // 胸の編み上げ
    if (q.z > 0.0 && abs(q.x) < 0.25)
        for (int i = 0; i < 5; i++)
        {
            float y0 = -0.17 + 0.125 * float(i), z0 = rr.y + 0.045;
            float c = min(capsule(q, vec3(-0.078, y0, z0 - 0.012), vec3(0.078, y0 + 0.105, z0 - 0.012), 0.0165), capsule(q, vec3(0.078, y0, z0 - 0.004), vec3(-0.078, y0 + 0.105, z0 - 0.004), 0.0165));
            if (c < r.x) { r = vec2(c, CORD); g = 0.0; m = 0.0; }
        }
    gGroove = g; gMark = m;
    return r;
}

// ---- 4：鋼の鎧。まん中が高い胸当て、3枚重ねの肩当て、首当て、腰の重ね板。ふちは真ちゅう ----
vec2 steelArmor(vec3 p)
{
    vec3 q = armorSpace(p); q.y -= 0.03; q /= 1.02; gLoc = q; gGroove = 0.0; gMark = 0.0;
    vec2 rr; float d = torso(q, 0.10, rr), cut = cuirassCut(q, -0.50, 0.27);
    float sh = smax(abs(d) - 0.034, cut, 0.02);
    // 胸の下に、体に沿って曲がる段（板の重なり）
    float arc = q.y + 0.10 - 0.55 * q.x * q.x, step1 = q.z > 0.0 ? ss(-0.012, 0.012, arc) : 0.0;
    // 使い込んだへこみ（ユーザーが決めた：もっと使い込んだ感じ）
    float dn = dent(q, vec3(-0.20, 0.22, rr.y), 0.080, 0.022) + dent(q, vec3(0.17, 0.36, rr.y), 0.065, 0.014) + dent(q, vec3(0.05, -0.27, rr.y), 0.080, 0.018) + dent(q, vec3(0.30, 0.02, rr.y * 0.8), 0.060, 0.014);
    sh = smax(abs(d + dn - 0.022 * step1) - 0.034, cut, 0.02);
    float g = q.z > 0.0 ? (1.0 - ss(0.0, 0.016, abs(arc + 0.012))) * 0.8 : 0.0;
    vec2 r = vec2(sh * 0.6, d < -0.015 ? INSIDE : (-cut < 0.048 && q.y > -0.42 ? BRASS : STEEL));
    if (r.y == BRASS) { r.x -= 0.006; g = 0.0; }
    // 腰の重ね板（下へ行くほど広がる）
    vec3 s = vec3(abs(q.x), q.yz);
    for (int i = 0; i < 3; i++)
    {
        float fi = float(i), top = -0.42 - 0.140 * fi, dy = 0.05 * q.x * q.x;
        float bot = top - 0.190 - dy, u = (top - q.y) / 0.19;
        float hit = dent(q, vec3(0.26, -0.74, 0.42), 0.075, 0.020) + dent(q, vec3(-0.22, -0.62, 0.42), 0.060, 0.016); bot += 0.030 * exp(-pow((q.x - 0.10) / 0.030, 2.0)) * float(i == 2);
        float t = max(abs(d + hit - 0.020 - 0.018 * fi - 0.050 * u) - 0.020, max(q.y - top, (bot - q.y) * 0.8));
        if (t * 0.6 < r.x) { r = vec2(t * 0.6, i == 2 && q.y - bot < 0.046 ? BRASS : STEEL); g = 0.0; }
    }
    // 首当て
    vec3 n = q - vec3(0.0, 0.80, 0.02); float nr = length(n.xz / vec2(1.10, 0.90)) - 0.262 + 0.10 * n.y, col = max(abs(nr) - 0.022, abs(n.y - 0.02 + 0.10 * n.z) - 0.125) - 0.008;
    if (col * 0.75 < r.x) { r = vec2(col * 0.75, nr < -0.012 ? INSIDE : (n.y - 0.02 + 0.10 * n.z > 0.085 ? BRASS : STEEL)); g = 0.0; }
    // 肩当て（3枚重ね。下の板ほど、内側に入る）
    for (int i = 2; i >= 0; i--)
    {
        float fi = float(i); vec3 c = s - vec3(0.665 + 0.020 * fi, 0.545 - 0.125 * fi, 0.0); c.xy = rot(-0.36) * c.xy;
        float e = ellipsoid(c, vec3(0.315 - 0.026 * fi, 0.300 - 0.01 * fi, 0.340 - 0.026 * fi)) + (i == 0 ? dent(c, vec3(0.10, 0.12, 0.29), 0.080, 0.018) : 0.0), lo = -0.045 - c.y + 0.30 * c.z * c.z;
        float t = smax(abs(e) - 0.022, max(lo, -0.235 - c.x), 0.015);
        if (t * 0.7 < r.x) { r = vec2(t * 0.7, e < -0.012 ? INSIDE : (-lo < 0.040 ? BRASS : STEEL)); g = 0.0; }
    }
    // びょう（腰の板のわき、胸の上）
    for (int i = 0; i < 3; i++)
    {
        float yy = -0.50 - 0.140 * float(i), aa = atan(q.x / rr.x, q.z / rr.y), ka = floor(aa / 1.05 + 0.5) * 1.05, rad = 0.05 + 0.022 * float(i);
        float t = length(q - vec3(sin(ka) * (rr.x + rad), yy, cos(ka) * (rr.y + rad))) - 0.020; if (t * 0.7 < r.x) { r = vec2(t * 0.7, STEEL); g = 0.0; }
    }
    for (int i = 0; i < 2; i++) { float t = length(s - vec3(0.30 - 0.02 * float(i), i == 0 ? 0.52 : -0.02, rr.y * 0.93 + 0.02)) - 0.030; if (t < r.x) { r = vec2(t, BRASS); g = 0.0; } }
    gGroove = g;
    return r;
}

// ---- 5：木の盾。丸い板の盾。鉄のふちと、まん中の丸い金具 ----
vec2 woodShield(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.14) * q.yz; q.xz = rot(0.72) * q.xz; q.xy = rot(0.10) * q.xy; q /= 1.10; gLoc = q; gGroove = 0.0; gMark = 0.0;
    float R = length(q.xy), h = 0.24 * (1.0 - R * R), pw = 0.262, id = floor(q.x / pw + 0.5), f = abs(q.x - id * pw);
    float gap = 1.0 - ss(0.006, 0.026, pw * 0.5 - f);
    // 刀傷
    float cutA = abs(dot(q.xy - vec2(0.42, 0.40), normalize(vec2(0.8, 0.6)))), cutL = abs(dot(q.xy - vec2(0.42, 0.40), normalize(vec2(-0.6, 0.8))));
    float cutB = abs(dot(q.xy - vec2(-0.48, -0.30), normalize(vec2(0.35, 0.94)))), cutM = abs(dot(q.xy - vec2(-0.48, -0.30), normalize(vec2(-0.94, 0.35))));
    float slash = max((1.0 - ss(0.0, 0.022, cutA)) * (1.0 - ss(0.18, 0.27, cutL)), (1.0 - ss(0.0, 0.018, cutB)) * (1.0 - ss(0.14, 0.22, cutM)));
    float grain = noise(vec3(q.x * 34.0 + 3.0 * noise(vec3(q.xy * 3.0, id)), q.y * 1.6, id * 5.0));
    float top = h + 0.014 * (h1(id + 4.0) - 0.5) - 0.030 * gap - 0.028 * slash - 0.008 * grain;
    float wd = max(abs(q.z - top + 0.045) - 0.045, R - 0.90);
    vec2 r = vec2(wd * 0.6, q.z < top - 0.075 ? INSIDE : WOOD); float g = max(gap, slash);
    // 鉄のふち。1か所、へこんでいる
    float dent = 0.045 * exp(-dot(q.xy - vec2(0.62, 0.72), q.xy - vec2(0.62, 0.72)) * 60.0);
    float rim = length(max(abs(vec2(R - 0.905 + dent, q.z - h + 0.02)) - vec2(0.052, 0.055), 0.0)) - 0.022;
    if (rim * 0.7 < r.x) { r = vec2(rim * 0.7, IRON); g = 0.0; }
    // 横に渡した鉄の帯
    float band = max(abs(q.z - h - 0.008) - 0.022, max(abs(q.y) - 0.080, R - 0.89)) - 0.006;
    if (band * 0.7 < r.x) { r = vec2(band * 0.7, IRON); g = 0.0; }
    // まん中の丸い金具
    float boss = max(abs(ellipsoid(q - vec3(0, 0, 0.21), vec3(0.235, 0.235, 0.215))) - 0.02, 0.21 - q.z);
    boss = smin(boss, max(abs(q.z - h - 0.022) - 0.020, R - 0.315) - 0.008, 0.035);
    if (boss * 0.8 < r.x) { r = vec2(boss * 0.8, IRON); g = 0.0; }
    // びょう（ふちに12本、帯に4本、金具に6本）
    float an = atan(q.y, q.x), k = 2.0 * PI / 12.0, aa = (floor(an / k) + 0.5) * k;
    float rv = length(q - vec3(cos(aa) * 0.905, sin(aa) * 0.905, 0.24 * (1.0 - 0.82) + 0.058)) - 0.036;
    rv = min(rv, length(vec3(abs(q.x) - 0.60, q.y, q.z - 0.24 * (1.0 - 0.36) - 0.030)) - 0.034);
    float k2 = 2.0 * PI / 6.0, ab = (floor(an / k2) + 0.5) * k2; rv = min(rv, length(q - vec3(cos(ab) * 0.272, sin(ab) * 0.272, 0.265)) - 0.022);
    if (rv < r.x) { r = vec2(rv, IRON); g = 0.0; }
    gGroove = g;
    return r;
}

/** 何も書いていない札（まだ中身が決まっていない印） */
float tag(vec3 q) { float d = box(q, vec3(0.105, 0.150, 0.008)); d = max(d, (abs(q.x) + q.y) * 0.707 - 0.140); return max(d, -(length(q.xy - vec2(0, 0.105)) - 0.020)) - 0.004; }

// ---- 6：仮の武器。布に包んで、ひもで縛ってある。中が何かは、まだ分からない ----
vec2 hiddenWeapon(vec3 p)
{
    vec3 q = swordSpace(p, 0.785, 0.30, 0.62) / 1.03; gLoc = q; gGroove = 0.0; gMark = 0.0;
    float a = atan(q.x, q.z), tie = min(min(abs(q.y + 0.86), abs(q.y + 0.16)), abs(q.y - 0.62));
    float R = 0.170 + 0.075 * exp(-pow((q.y + 0.50) / 0.17, 2.0)) + 0.030 * ss(-0.2, 0.3, q.y) - 0.130 * ss(0.75, 1.42, q.y) + 0.030 * (1.0 - ss(-1.30, -0.95, q.y));
    R -= 0.050 * exp(-tie * tie * 220.0);                                                                  // ひもで締まった所
    // 巻いた布の重なり（斜めの段）と、しわ
    float u = q.y * 2.35 + a / (2.0 * PI), f = fract(u), lap = 0.026 * f;
    float fold = 0.020 * sin(a * 5.0 + q.y * 6.0 + 3.0 * noise(q * 3.0)) * exp(-tie * 5.0) + 0.018 * (fbm(vec3(q.xz * 5.0, q.y * 3.0)) - 0.5);
    float d = length(q.xz * vec2(1.0, 1.35)) - R - lap - fold;
    float cap = abs(q.y - 0.05) - 1.40 + 0.05 * noise(vec3(q.xz * 14.0, 1.0));
    float sp = abs(fract(length(q.xz * vec2(1.0, 1.35)) / 0.052 - a / (2.0 * PI)) - 0.5) * 2.0, endc = 1.0 - ss(-1.33, -1.28, q.y);
    cap += 0.020 * ss(0.55, 0.95, sp) * endc;
    vec2 r = vec2(smax(d, cap, 0.04) * 0.5, CLOTH); float g = mix(1.0 - ss(0.0, 0.09, min(f, 1.0 - f) + (f < 0.5 ? 0.0 : 0.05)), ss(0.60, 0.95, sp), endc);
    // ひも（3か所。2重に巻く）
    for (int i = 0; i < 3; i++)
    {
        float y0 = i == 0 ? -0.86 : i == 1 ? -0.16 : 0.62, rr = 0.170 + 0.030 * ss(-0.2, 0.3, y0) - 0.035;
        for (int j = 0; j < 2; j++)
        {
            float yy = q.y - y0 - (float(j) - 0.5) * 0.058 - 0.012 * sin(a + float(j) * 2.0);
            float t = length(vec2(length(q.xz * vec2(1.0, 1.35)) - rr - 0.028, yy)) - 0.027;
            if (t * 0.6 < r.x) { r = vec2(t * 0.6, CORD); g = 0.5 * ss(0.4, 1.0, abs(fract(a * 3.0 + yy * 14.0) - 0.5) * 2.0); }
        }
    }
    // 結び目の輪と、垂れたひも、札（見る人から見て、下へ垂れる）
    vec3 k = vec3(-0.115, -0.115, 0.235), c = p - k;
    float knot = ellipsoid(c, vec3(0.062, 0.055, 0.050));
    vec3 l1 = c - vec3(-0.115, 0.050, 0.0); l1.xy = rot(0.45) * l1.xy; vec3 l2 = c - vec3(0.120, 0.035, 0.0); l2.xy = rot(-0.30) * l2.xy;
    knot = min(knot, length(vec2(length(l1.xy * vec2(1.0, 1.85)) - 0.095, l1.z)) - 0.022); knot = min(knot, length(vec2(length(l2.xy * vec2(1.0, 1.85)) - 0.095, l2.z)) - 0.022);
    knot = min(knot, capsule(c, vec3(-0.02, -0.02, 0.0), vec3(-0.07, -0.26, 0.02), 0.019)); knot = min(knot, capsule(c, vec3(0.02, -0.02, 0.0), vec3(0.150, -0.235, 0.02), 0.015));
    if (knot * 0.7 < r.x) { r = vec2(knot * 0.7, CORD); g = 0.0; }
    vec3 tq = c - vec3(0.185, -0.375, 0.03); tq.xy = rot(-0.24) * tq.xy; tq.xz = rot(-0.25) * tq.xz;
    float tg = tag(tq); if (tg < r.x) { r = vec2(tg, PAPER); g = 0.0; gLoc = tq; }
    gGroove = g;
    return r;
}

// ---- 7：仮の防具。台にのせて、布をかぶせてある ----
vec2 hiddenArmor(vec3 p)
{
    vec3 q = p; q.yz = rot(-0.13) * q.yz; q.xz = rot(0.55) * q.xz; q.y -= 0.06; gLoc = q; gGroove = 0.0; gMark = 0.0;
    float a = atan(q.x, q.z), y = q.y;
    // 下の形：首・肩・胸・腰。布は、肩から下へ広がる
    float waist = exp(-pow((y + 0.28) / 0.13, 2.0));
    float low = 1.0 - ss(-0.90, -0.25, y);
    float rx = 0.60 + 0.12 * low - 0.150 * waist, rz = 0.40 + 0.18 * low - 0.110 * waist;
    float fan = 0.5 + 0.5 * sin(a * 9.0 + 1.6 * noise(vec3(a * 1.5, y * 1.2, 2.0)) * 3.0), deep = ss(0.28, -0.90, y);
    deep = 1.0 - ss(-0.90, 0.28, y);
    float fold = (fan - 0.5) * (0.030 + 0.105 * deep) + 0.030 * waist * sin(a * 23.0 + 3.0 * noise(q * 4.0)) + 0.016 * (fbm(q * 4.0) - 0.5);
    float k = pow(pow(abs(q.x) / rx, 2.3) + pow(abs(q.z) / rz, 2.3), 1.0 / 2.3), side = (k - 1.0) * rz - fold;
    float hem = -0.86 + 0.045 * sin(a * 4.0 + 1.0) + 0.03 * noise(vec3(a * 9.0, 0.0, 5.0));
    // 肩の丸みと、首の出っぱり
    float sh = min(ellipsoid(vec3(abs(q.x) - 0.40, y - 0.36, q.z), vec3(0.38, 0.27, 0.34)), ellipsoid(vec3(q.x, y - 0.22, q.z), vec3(0.62, 0.40, 0.40)));
    float up = smin(sh, ellipsoid(vec3(q.x, y - 0.74, q.z), vec3(0.245, 0.285, 0.250)), 0.16) - 0.018 * sin(a * 7.0 + y * 5.0 + 2.0 * noise(q * 3.0)) * ss(0.0, 0.25, length(q.xz));
    float body = smax(side, y - 0.34, 0.30), d = smin(body, up, 0.16);
    vec2 r = vec2(max(d, hem - y) * 0.5, CLOTH); float g = deep * (1.0 - ss(0.0, 0.32, fan)) * 0.7;
    // 台の柱と、十字の足
    float post = max(length(q.xz) - 0.062, abs(y + 0.86) - 0.24);
    float feet = min(box(q - vec3(0, -1.055, 0), vec3(0.46, 0.042, 0.062)), box(q - vec3(0, -1.055, 0), vec3(0.062, 0.042, 0.40))) - 0.014;
    float st = min(post, feet); if (st < r.x) { r = vec2(st, WOOD); g = 0.0; }
    // 腰のひもと、結び目、札
    for (int j = 0; j < 2; j++)
    {
        float yy = y + 0.28 - (float(j) - 0.5) * 0.062 - 0.012 * sin(a * 2.0 + float(j)), t = length(vec2(side - 0.012, yy)) - 0.029;
        if (t * 0.55 < r.x) { r = vec2(t * 0.55, CORD); g = 0.5 * ss(0.4, 1.0, abs(fract(a * 7.0 + yy * 14.0) - 0.5) * 2.0); }
    }
    vec3 c = q - vec3(-0.03, -0.28, 0.375); float knot = ellipsoid(c, vec3(0.066, 0.060, 0.052));
    vec3 l1 = c - vec3(-0.120, 0.030, 0.0); l1.xy = rot(0.30) * l1.xy; vec3 l2 = c - vec3(0.120, 0.030, 0.0); l2.xy = rot(-0.30) * l2.xy;
    knot = min(knot, length(vec2(length(l1.xy * vec2(1.0, 1.85)) - 0.095, l1.z)) - 0.022); knot = min(knot, length(vec2(length(l2.xy * vec2(1.0, 1.85)) - 0.095, l2.z)) - 0.022);
    knot = min(knot, capsule(c, vec3(-0.02, -0.02, 0.0), vec3(-0.09, -0.25, 0.10), 0.019)); knot = min(knot, capsule(c, vec3(0.02, -0.02, 0.0), vec3(0.115, -0.170, 0.115), 0.015));
    if (knot * 0.7 < r.x) { r = vec2(knot * 0.7, CORD); g = 0.0; }
    vec3 tq = c - vec3(0.140, -0.310, 0.200); tq.xy = rot(-0.16) * tq.xy; tq.yz = rot(0.16) * tq.yz;
    float tg = tag(tq); if (tg < r.x) { r = vec2(tg, PAPER); g = 0.0; gLoc = tq; }
    gGroove = g;
    return r;
}

//@rare.glsl
//@special.glsl
//@normal.glsl

vec2 map(vec3 p)
{
    gGroove = 0.0; gMark = 0.0;
#if ITEM == 0
    return ironSword(p);
#elif ITEM == 1
    return steelSword(p);
#elif ITEM == 2
    return oldDagger(p);
#elif ITEM == 3
    return leatherArmor(p);
#elif ITEM == 4
    return steelArmor(p);
#elif ITEM == 5
    return woodShield(p);
#elif ITEM == 6
    return hiddenWeapon(p);
#elif ITEM == 7
    return hiddenArmor(p);
#elif ITEM == 8
    return halfKodachi(p);
#elif ITEM == 9
    return twoGripSword(p);
#elif ITEM == 10
    return twoHandQuill(p);
#elif ITEM == 11
    return threeCordStaff(p);
#elif ITEM == 12
    return trickCane(p);
#elif ITEM == 13
    return backToBackCoat(p);
#elif ITEM == 14
    return masterShield(p);
#elif ITEM == 15
    return twoStitchDoublet(p);
#elif ITEM == 16
    return oddCloak(p);
#elif ITEM == 17
    return featherlessHat(p);
#elif ITEM == 18
    return sawSickle(p);
#elif ITEM == 19
    return chargeSword(p);
#elif ITEM == 20
    return bashedTower(p);
#elif ITEM == 21
    return crackedOrb(p);
#elif ITEM == 22
    return poisonNeedles(p);
#elif ITEM == 23
    return tearStaff(p);
#elif ITEM == 24
    return bittenFlute(p);
#elif ITEM == 25
    return reversedBook(p);
#elif ITEM == 26
    return heavyPurse(p);
#elif ITEM == 27
    return softShoes(p);
#elif ITEM == 28
    return rewoundBandage(p);
#elif ITEM == 29
    return spikedCuirass(p);
#elif ITEM == 30
    return caringHelm(p);
#elif ITEM == 31
    return duskHaori(p);
#elif ITEM == 32
    return mapCoat(p);
#elif ITEM == 33
    return gripHaori(p);
#elif ITEM == 34
    return nightCloak(p);
#elif ITEM == 35
    return pocketCoat(p);
#elif ITEM == 36
    return jesterHat(p);
#elif ITEM == 37
    return longMuffler(p);
#elif ITEM == 38
    return inkedKnife(p);
#elif ITEM == 39
    return draggedBlade(p);
#elif ITEM == 40
    return ironFist(p);
#elif ITEM == 41
    return kettleSpear(p);
#elif ITEM == 42
    return flawlessSword(p);
#elif ITEM == 43
    return wornPointer(p);
#elif ITEM == 44
    return veiledRapier(p);
#elif ITEM == 45
    return graveShovel(p);
#elif ITEM == 46
    return featherKnife(p);
#elif ITEM == 47
    return stageSword(p);
#elif ITEM == 48
    return loserDagger(p);
#elif ITEM == 49
    return mercVest(p);
#elif ITEM == 50
    return squareCutCloak(p);
#elif ITEM == 51
    return bluePauldrons(p);
#elif ITEM == 52
    return starRobe(p);
#elif ITEM == 53
    return vialApron(p);
#elif ITEM == 54
    return healerCoat(p);
#elif ITEM == 55
    return seaweedCloth(p);
#elif ITEM == 56
    return dyedTunic(p);
#elif ITEM == 57
    return patchworkJacket(p);
#endif
}

void main()
{
    vec2 uv = (gl_FragCoord.xy / uRes * 2.0 - 1.0) * uFit.z + uFit.xy;
    vec3 ro = vec3(0, 0, EYE), rd = normalize(vec3(uv, 0) - ro); float t = EYE - 1.9; vec2 h; bool hit = false;
    for (int i = 0; i < 260; i++) { h = map(ro + rd * t); if (h.x < 0.0012) { hit = true; break; } t += h.x * 0.75; if (t > EYE + 2.0) break; }
    if (!hit) { oGeo = vec4(0, 0, -1, 99); oMat = vec4(0); oLoc = vec4(0); return; }
    vec3 P = ro + rd * t; h = map(P); vec3 loc = gLoc; float gr = gGroove, mk = gMark;
    vec2 e = vec2(0.0022, 0.0);
    vec3 n = normalize(vec3(map(P + e.xyy).x - map(P - e.xyy).x, map(P + e.yxy).x - map(P - e.yxy).x, map(P + e.yyx).x - map(P - e.yyx).x));
    float ao = 0.0; for (int i = 1; i <= 5; i++) { float s = 0.035 * float(i); ao += max(s - map(P + n * s).x * 1.5, 0.0) / s; } ao = clamp(1.0 - ao * 0.19, 0.0, 1.0);
    vec3 L = normalize(vec3(-0.55, 0.75, 0.62)); float sh = 1.0, k = 0.03;
    for (int i = 0; i < 40; i++) { float d = map(P + n * 0.012 + L * k).x * 1.4; sh = min(sh, 0.5 + 0.5 * d / (0.10 * k)); if (sh < 0.0) break; k += clamp(d, 0.012, 0.08); if (k > 1.6) break; }
    sh = clamp(sh, 0.0, 1.0); sh = sh * sh * (3.0 - 2.0 * sh);
    oGeo = vec4(n.xy, -n.z, EYE - P.z); oMat = vec4(h.y, ao, sh, gr); oLoc = vec4(loc, mk);
}
