// 召喚獣の、体の形（tools/make-summon-art.mjs が、カードの絵の部品 tools/card-art/parts.glsl のあとに差し込む）。
// どれも頭が左（−x）。光が左上から当たるので、左向きに描いて、最後に左右を返す。t＝待っている動き（−1〜1）、go＝とびかかる姿（0〜1）
/** 羽ばたき：体から遠い所ほど、上下に動かす（形の式は変えずに、調べる場所のほうを曲げる） */
vec3 flapped(vec3 q, float a) { float x = max(abs(q.x) - 0.16, 0.0); q.y -= a * x * (0.75 + 0.35 * x); q.z += abs(a) * 0.10 * x; return eagle(q); }
/** 天翔ける王：かんむりをかぶった鷲 */
vec3 king(vec3 q, float a) { vec3 r = flapped(q, a), c = (q - vec3(0.0, 0.72, -0.08)) / 0.31; vec3 k = crown(c); k.x *= 0.31; k.y = 8.0; return U(r, k); }

/** 四つ足。f・b＝前足と後ろ足の付け根、up＝足の長さ、th＝太さ、go＝0で立つ、1で前後にのばして跳ぶ */
float legs(vec3 q, vec2 f, vec2 b, float up, float th, float go)
{
    float d = 9.0;
    for (int i = 0; i < 4; i++)
    {
        bool front = i < 2; float far = float(i % 2), z = (far * 2.0 - 1.0) * th * 1.35; vec2 h = front ? f : b;
        float a = front ? mix(-0.04 + 0.16 * far, -1.12 + 0.30 * far, go) : mix(0.02 - 0.18 * far, 1.02 - 0.26 * far, go), k1 = front ? 0.10 : -0.42 * (1.0 - 0.5 * go), k2 = front ? -0.06 : 0.36;
        vec2 k = h + up * 0.52 * vec2(sin(a + k1), -cos(a + k1)), e = k + up * 0.50 * vec2(sin(a + k2), -cos(a + k2)); float w = front ? 1.0 : 1.25;
        float l = smin(cap(q, vec3(h, z), vec3(k, z), th * 1.25 * w, th * 0.72), cap(q, vec3(k, z), vec3(e, z), th * 0.70, th * 0.58), th * 0.5);
        d = min(d, smin(l, ell(q - vec3(e + vec2(-th * 0.45, 0.0), z), vec3(th * 1.15, th * 0.62, th * 0.85)), th * 0.4));
    }
    return d;
}
float furry(vec3 q, float a) { q.xy = rot(0.5) * q.xy; return a * 0.42 * (n3(q * vec3(7.0, 30.0, 14.0)) + 0.5 * n3(q * vec3(15.0, 52.0, 24.0)) - 0.75); }

/** 横顔の頭（鼻先が左）。snout＝鼻の長さ、ear＝耳の長さ、jaw＝口を開ける量 */
vec3 muzzle(vec3 q, float snout, float ear, float jaw)
{
    vec3 p = vec3(q.xy, abs(q.z)); float n = furry(q, 0.05), d = ell(q, vec3(0.36, 0.32, 0.29));
    d = smin(d, ell(p - vec3(0.10, -0.14, 0.17), vec3(0.24, 0.20, 0.15)), 0.10);                       // ほお
    d = smin(d, cap(q, vec3(-0.18, -0.03, 0.0), vec3(-0.24 - snout, -0.09, 0.0), 0.185, 0.095), 0.10);
    vec3 r = vec3((d + n) * 0.75, 33.0, 0.0);
    r = U(r, vec3((max(cap(p, vec3(0.08, 0.20, 0.15), vec3(0.20, 0.22 + ear, 0.25), 0.145, 0.012), -cap(p, vec3(-0.06, 0.24, 0.20), vec3(0.12, 0.10 + ear, 0.29), 0.06, 0.01)) + n * 0.5) * 0.7, 33.0, 0.0));
    r = U(r, vec3(cap(q, vec3(-0.10, -0.17, 0.0), vec3(-0.17 - snout * 0.86, -0.20 - jaw, 0.0), 0.105, 0.060) * 0.85, 8.0, 0.0));
    r = U(r, vec3(ell(q - vec3(-0.31 - snout, -0.055, 0.0), vec3(0.070, 0.060, 0.075)), 13.0, 0.0));
    vec3 e = p - vec3(-0.175, 0.085, 0.215); e.xy = rot(-0.35) * e.xy; r = U(r, vec3(ell(e, vec3(0.085, 0.052, 0.055)), 10.0, 0.0));
    return U(r, vec3((ell(e - vec3(0.0, 0.065, 0.0), vec3(0.125, 0.035, 0.07)) + n * 0.4) * 0.8, 33.0, 0.0));
}
/** 頭を、付け根 at に角度 a で付ける */
vec3 onNeck(vec3 r, vec3 q, vec2 at, float a, float s, float snout, float ear, float jaw) { vec3 h = q - vec3(at, 0.0); h.xz = rot(0.42) * h.xz; h.xy = rot(a) * h.xy; h /= s; vec3 m = muzzle(h, snout, ear, jaw); m.x *= s; return U(r, m); }
/** ふさふさの尾。点を3つ通る */
float tail(vec3 q, vec2 a, vec2 b, vec2 c, float w) { float d = cap(q, vec3(a, 0.0), vec3(b, 0.0), w * 0.45, w); d = smin(d, cap(q, vec3(b, 0.0), vec3(c, 0.0), w, w * 0.10), w * 0.6); return d + 0.9 * furry(q, 0.10); }

/** 子狼 */
vec3 pup(vec3 q, float t, float go)
{
    float y = 0.02 * t, n = furry(q, 0.08), d = smin(ell(q - vec3(-0.30, 0.02 + y, 0.0), vec3(0.42, 0.36, 0.30)), ell(q - vec3(0.36, 0.0, 0.0), vec3(0.42, 0.31, 0.27)), 0.20);
    d = smin(d, cap(q, vec3(-0.46, 0.12 + y, 0.0), vec3(-0.70, 0.40 + y, 0.0), 0.29, 0.23), 0.14); d = smin(d, legs(q, vec2(-0.44, -0.06), vec2(0.52, -0.02), 0.72, 0.115, go), 0.10);
    vec3 r = vec3((d + n) * 0.7, 32.0, 0.0); r = U(r, vec3((ell(q - vec3(-0.66, 0.02 + y, 0.0), vec3(0.22, 0.30, 0.24)) + n * 1.4) * 0.7, 8.0, 0.0));      // 胸の毛
    r = U(r, vec3(tail(q, vec2(0.70, 0.12), vec2(1.00, 0.42 + 0.10 * t - 0.25 * go), vec2(1.12 + 0.10 * t + 0.20 * go, 0.88 - 0.55 * go), 0.17) * 0.7, 33.0, 0.0));
    return onNeck(r, q, vec2(-0.82, 0.66 + y * 1.6), -0.05 * t + 0.10 * go, 1.20, 0.20, 0.34, 0.14 * go);
}
/** 笛の獣：耳の長い、尾の大きな細身の獣 */
vec3 fox(vec3 q, float t, float go)
{
    float y = 0.02 * t, n = furry(q, 0.05), d = smin(ell(q - vec3(-0.34, 0.04 + y, 0.0), vec3(0.36, 0.27, 0.22)), ell(q - vec3(0.34, 0.04, 0.0), vec3(0.40, 0.24, 0.21)), 0.22);
    d = smin(d, cap(q, vec3(-0.50, 0.12 + y, 0.0), vec3(-0.72, 0.52 + y, 0.0), 0.20, 0.15), 0.14); d = smin(d, legs(q, vec2(-0.46, -0.02), vec2(0.50, 0.02), 0.84, 0.080, go), 0.08);
    vec3 r = vec3((d + n) * 0.7, 32.0, 0.0);
    r = U(r, vec3(tail(q - vec3(0.0, 0.0, 0.08), vec2(0.62, 0.12), vec2(1.06 + 0.06 * t, 0.50 - 0.25 * go), vec2(0.86 + 0.16 * t + 0.60 * go, 1.18 - 0.70 * go), 0.27) * 0.7, 33.0, 0.0));
    vec3 c = q - vec3(-0.62, 0.30 + y, 0.0); c.xy = rot(-0.5) * c.xy; r = U(r, vec3(torus(c.xzy, 0.205, 0.045), 2.0, 0.0));                                     // 首の輪（笛の主人のしるし）
    return onNeck(r, q, vec2(-0.82, 0.74 + y * 1.6), -0.06 * t + 0.10 * go, 0.86, 0.26, 0.74, 0.10 * go);
}
/** 森の主：角に葉のしげる、大きな鹿 */
vec3 lord(vec3 q, float t, float go)
{
    float y = 0.015 * t, n = furry(q, 0.05), d = smin(ell(q - vec3(-0.22, 0.02 + y, 0.0), vec3(0.42, 0.34, 0.27)), ell(q - vec3(0.42, 0.02, 0.0), vec3(0.42, 0.30, 0.25)), 0.22);
    vec2 h = vec2(-0.78, 0.74) + vec2(-0.03 * t - 0.16 * go, y * 2.0 - 0.22 * go);
    d = smin(d, cap(q, vec3(-0.42, 0.12 + y, 0.0), vec3(h + vec2(0.10, -0.06), 0.0), 0.27, 0.15), 0.16); d = smin(d, legs(q, vec2(-0.38, -0.08), vec2(0.58, -0.04), 0.96, 0.090, go * 0.8), 0.09);
    vec3 r = vec3((d + n) * 0.7, 33.0, 0.0); r = U(r, vec3((cap(q, vec3(-0.62, 0.20 + y, 0.0), vec3(h + vec2(0.02, -0.16), 0.0), 0.20, 0.10) + n * 2.0) * 0.7, 8.0, 0.0)); r = U(r, vec3((ell(q - vec3(0.86, 0.14, 0.0), vec3(0.10, 0.17, 0.09)) + n) * 0.7, 8.0, 0.0));
    float s = 0.80; vec3 a = (q - vec3(h + vec2(0.02, 0.02), 0.0)); a.xz = rot(-0.72) * a.xz; a.xy = rot(-0.03 * t) * a.xy; vec3 m = stag(a / s); m.x *= s; if (m.y == 15.0 || m.y == 31.0) m.y = 8.0; return U(r, m);      // 角と葉は、霊の光で白く見せる（木の色のままだと、暗くてすける）
}
/** 守護獣：巻いたたてがみの、すわった獅子（石の番犬の姿） */
vec3 guard(vec3 q, float t)
{
    float y = 0.015 * t, n = furry(q, 0.03), d = smin(ell(q - vec3(0.34, -0.38, 0.0), vec3(0.46, 0.44, 0.36)), cap(q, vec3(0.20, -0.20, 0.0), vec3(-0.26, 0.30 + y, 0.0), 0.36, 0.33), 0.20);
    vec3 p = vec3(q.xy, abs(q.z)); d = smin(d, cap(p, vec3(-0.40, 0.08 + y, 0.20), vec3(-0.50, -0.72, 0.21), 0.165, 0.115), 0.08); d = min(d, ell(p - vec3(-0.58, -0.80, 0.21), vec3(0.20, 0.10, 0.14)));
    d = smin(d, ell(p - vec3(0.28, -0.52, 0.28), vec3(0.32, 0.30, 0.16)), 0.06); d = min(d, ell(p - vec3(0.02, -0.81, 0.30), vec3(0.26, 0.095, 0.13)));
    vec3 r = vec3((d + n) * 0.75, 5.2, 0.0); vec3 h = q - vec3(-0.46, 0.66 + y * 1.8, 0.0); h.xz = rot(0.55) * h.xz; vec3 g = vec3(h.xy, abs(h.z));
    float mn = 9.0, sw = 0.0;
    for (int i = 0; i < 9; i++) { float a = -2.35 + 0.59 * float(i); for (int j = 0; j < 2; j++) { vec3 c = g - vec3(0.14 + 0.22 * float(j), (0.46 - 0.05 * float(j)) * sin(a), (0.44 - 0.06 * float(j)) * abs(cos(a))); float e = length(c) - 0.155; if (e < mn) { mn = e; sw = 0.028 * sin(length(c.xy) * 46.0 + atan(c.y, c.x)); } } }
    r = U(r, vec3((mn + sw) * 0.7, 8.0, 0.0));
    float f = smin(ell(h - vec3(-0.04, 0.0, 0.0), vec3(0.38, 0.38, 0.38)), ell(h - vec3(-0.36, -0.10, 0.0), vec3(0.24, 0.18, 0.25)), 0.08); r = U(r, vec3(f * 0.85, 5.2, 0.0)); r = U(r, vec3(ell(h - vec3(-0.32, -0.29, 0.0), vec3(0.18, 0.075, 0.18)), 5.2, 0.0));
    r = U(r, vec3(ell(h - vec3(-0.585, -0.01, 0.0), vec3(0.08, 0.08, 0.14)), 13.0, 0.0)); r = U(r, vec3(length(g - vec3(-0.355, 0.13, 0.195)) - 0.075, 10.0, 0.0)); r = U(r, vec3(cap(g, vec3(-0.43, 0.22, 0.06), vec3(-0.27, 0.30, 0.27), 0.060, 0.050), 8.0, 0.0));
    r = U(r, vec3(cap(g, vec3(-0.50, -0.20, 0.14), vec3(-0.51, -0.36, 0.14), 0.045, 0.008), 8.0, 0.0));
    for (int i = 0; i < 4; i++) { float a = 0.35 + 0.42 * float(i) + 0.05 * t; r = U(r, vec3((cap(q, vec3(0.70, -0.30, 0.0), vec3(0.72 + 0.46 * cos(a), -0.12 + 0.72 * sin(a), 0.05 * float(i)), 0.13, 0.11) + 0.02 * sin(q.y * 34.0 + q.x * 20.0)) * 0.7, 8.0, 0.0)); }
    return r;
}
/** 亡霊：すそのちぎれた、頭巾の影 */
vec3 phantom(vec3 q, float t, float go)
{
    float lean = 0.42 * go; q.xy = rot(lean) * q.xy; float w = 0.07 * sin(q.y * 4.6 + t * 1.6) * smoothstep(0.3, -1.0, q.y); q.x -= w + 0.10 * smoothstep(0.2, -1.1, q.y);
    float an = atan(q.x, q.z), R = mix(0.27, 0.62, smoothstep(0.55, -0.95, q.y)) + 0.045 * sin(an * 9.0 + 0.6 * sin(q.y * 3.0)) * smoothstep(0.5, -0.5, q.y), hem = -0.86 + 0.20 * sin(an * 5.0 + 1.0 + 0.4 * t) + 0.10 * sin(an * 11.0);
    float d = max(length(q.xz * vec2(1.0, 1.15)) - R, max(q.y - 0.52, hem - q.y)); vec3 h = q - vec3(-0.05, 0.60, 0.0); d = smin(d, ell(h, vec3(0.34, 0.40, 0.34)), 0.14); d = smin(d, cap(q, vec3(0.06, 0.86, 0.02), vec3(0.34, 1.02 + 0.03 * t, 0.10), 0.16, 0.02), 0.12);
    vec3 f = h; f.xz = rot(-0.62) * f.xz; float hole = ell(f - vec3(0.0, -0.03, -0.30), vec3(0.215, 0.27, 0.22)); d = max(d, -hole); vec3 r = vec3(d * 0.6, 8.0, 0.0); r = U(r, vec3(ell(f - vec3(0.0, -0.03, -0.10), vec3(0.23, 0.29, 0.13)), 9.0, 0.0));
    vec3 e = vec3(abs(f.x) - 0.085, f.y - 0.02, f.z + 0.255); e.xy = rot(0.35) * e.xy; r = U(r, vec3(ell(e, vec3(0.062, 0.042, 0.05)), 7.0, 0.0));
    for (int i = 0; i < 2; i++)                                                                            // 腕。とびかかるときは、前へのばす
    {
        float s = float(i) * 2.0 - 1.0; vec3 a = vec3(-0.10, 0.26, 0.22 * s), b = mix(vec3(-0.62 + 0.10 * s, 0.10 + 0.05 * t * s, 0.34 * s - 0.16), vec3(-0.98, 0.46 + 0.14 * s, 0.20 * s - 0.16), go); float c = cap(q, a, b, 0.13, 0.19);
        r = U(r, vec3(max(c, -(length(q - b - normalize(b - a) * 0.16) - 0.15)) * 0.7, 8.0, 0.0)); for (int j = 0; j < 3; j++) { vec3 g = b + normalize(b - a) * 0.08 + vec3(0.0, 0.06 * float(j - 1), 0.02); r = U(r, vec3(cap(q, g, g + normalize(b - a) * 0.22 + vec3(0.0, 0.05 * float(j - 1) - 0.05, 0.0), 0.030, 0.012), 8.0, 0.0)); }
    }
    return r;
}
