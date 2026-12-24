//! {"name": "壁の眼", "floor": 1, "cam": [1.45, 560, 222, 240], "key": [-1.6, 3.6, 1.2, 0.045], "lamps": [[-1.18, 0.3, 3.45, 0.9]], "fog": [240, 200, 0.02]}
// 壁の眼：骨と土の壁に開いた、大きな一つの眼。骨のまつげ。ひとみの奥に、道が映る（道は paint.glsl で描く）
const vec3 EYE_C = vec3(0.0, 1.62, 6.86);      // 眼の球の中心
const float EYE_R = 1.92;

/** 眼の開いた形（アーモンド形）。マイナスが中 */
float almond(vec2 q)
{
    q.y += 0.10 * q.x * 0.35;                                                         // 少し傾ける
    float up = length(q - vec2(0.0, -1.10)) - 2.02, lo = length(q - vec2(0.0, 1.42)) - 2.16;
    return max(up, lo);
}

vec2 scene(vec3 p)
{
    gGroove = 0.0;
    float n = fbm(p * 1.3), fine = fbm(p * 5.0) - 0.5;
    vec2 q = p.xy - EYE_C.xy; float al = almond(q);
    // 壁：土に根がはう。眼のまわりは、手前へ盛り上がる
    float ro = max(1.0 - abs(noise(vec3(p.x * 0.8, p.y * 1.1 + 4.0, 3.0)) - 0.5) * 9.0, 0.0), r2 = max(1.0 - abs(noise(vec3(p.x * 1.5 + 9.0, p.y * 0.8, 8.0)) - 0.5) * 11.0, 0.0) * 0.8, rr = ro + r2;
    float bulge = 0.95 * exp(-max(al, 0.0) * 1.05);
    float wrinkle = 0.045 * sin(al * 17.0 + n * 4.0) * exp(-max(al, 0.0) * 1.7) * smoothstep(0.05, 0.30, al);      // まぶたのしわ
    float wall = 5.75 - bulge - p.z - (n - 0.5) * 0.45 - rr * 0.13 - fine * 0.05 - wrinkle;
    wall = smax(wall, -(al + 0.02), 0.10);                                              // 眼の形にくり抜く
    vec2 res = vec2(wall * 0.72, al < 0.62 ? 17.0 : 5.0 + (rr > 0.4 ? 0.5 : 0.0));
    // まぶたのふち：ぬれた太いひだ
    float lid = length(vec2(al - 0.03, p.z - 4.93 - 0.10 * abs(q.x) * abs(q.x))) - 0.125 - fine * 0.03;
    if (lid * 0.75 < res.x) res.y = 17.0;
    res.x = smin(res.x, lid * 0.75, 0.10);
    // 眼の球
    float eye = length(p - EYE_C) - EYE_R;
    vec2 ir = q - vec2(0.10, -0.02); float ri = length(ir);
    eye -= 0.05 * smoothstep(0.62, 0.0, ri);                                            // ひとみは少し出っぱる
    res = opU(res, vec2(eye, ri < 0.60 ? 16.0 : 15.0));
    // 床：でこぼこの土
    float fl = p.y + 0.05 - (fbm(p * 1.1 + 5.0) - 0.5) * 0.36 - fine * 0.05;
    if (fl * 0.85 < res.x) res.y = 1.0;
    res.x = smin(res.x, fl * 0.85, 0.35);
    // 骨のまつげ：上に9本、下に6本。先が細い
    for (int i = 0; i < 15; i++)
    {
        bool up = i < 9; float k = up ? (float(i) - 4.0) / 4.0 : (float(i) - 11.5) / 2.9;
        float x = k * (up ? 1.42 : 1.15), y = up ? -1.10 + sqrt(2.02 * 2.02 - x * x) : 1.42 - sqrt(2.16 * 2.16 - x * x); y -= 0.035 * x;
        float L = (up ? mix(0.80, 0.50, abs(k)) : 0.34) * mix(0.8, 1.15, h1(float(i) + 3.0)), sg = up ? 1.0 : -1.0;
        vec3 a = vec3(x, y + EYE_C.y + 0.03 * sg, 4.90 + 0.06 * abs(x)), b = a + vec3(x * 0.30 + (h1(float(i)) - 0.5) * 0.12, sg * L * 0.62, -0.42 * L - 0.10), c = b + vec3(x * 0.10, sg * L * 0.55, 0.10 * L);
        float th = up ? 0.075 : 0.050;
        if (length(p - b) > L + 0.7) { res.x = min(res.x, length(p - b) - L - 0.4); continue; }
        res = opU(res, vec2(tube(p, a, b, c, th, 0.012) - fine * 0.02, 6.0));
    }
    // 両わきの大きなあばら骨
    for (int i = 0; i < 3; i++)
    {
        float s = i == 0 ? -1.0 : 1.0, X = i == 0 ? -2.25 : i == 1 ? 2.55 : 4.35;
        vec3 a = vec3(X + s * 0.05, -0.2, 4.0), b = vec3(X + s * 0.75, 2.0, 3.9), c = vec3(X - s * 0.95, 4.3, 4.5);
        float d = tube(p, a, b, c, 0.19, 0.31) - 0.012 * sin(p.y * 4.0 + s) - fine * 0.05;
        res = opU(res, vec2(d * 0.8, 6.0));
    }
    // 床の骨と、灯火隊のランタン
    for (int i = 0; i < 6; i++)
    {
        float k = float(i), an = h1(k + 3.0) * 6.28, L = mix(0.10, 0.22, h1(k + 8.0)); vec3 c = vec3(mix(-1.9, 2.6, h1(k + 13.0)), 0.03, mix(2.7, 3.7, h1(k + 5.0))), d = vec3(cos(an) * L, 0.03, sin(an) * L);
        if (length(p - c) > 0.7) { res.x = min(res.x, length(p - c) - 0.4); continue; }
        float b = capsule(p, c - d, c + d, 0.022, 0.022); b = smin(b, min(length(p - c - d), length(p - c + d)) - 0.040, 0.03); res = opU(res, vec2(b, 6.0));
    }
    vec3 lc = vec3(-1.18, 0.30, 3.45);
    float lf = length(p - lc); if (lf > 0.9) res.x = min(res.x, lf - 0.6); else res = opU(res, lantern(p, lc, 1.25));
    gGroove = res.y == 15.0 || res.y == 16.0 ? ri : rr;
    return res;
}
