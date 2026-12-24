//! {"name": "七つの椅子", "floor": 2, "cam": [2.05, 530, 124, 262], "key": [0.55, 3.9, 5.0, 0.05], "lamps": [[-0.52, 0.99, 4.65, 0.95]], "fog": [330, 90, 0.05], "beams": [[318, -30, 262, 262, 20, 62, 0.2, "#eda08a"]]}
// 七つの椅子：心臓の間のわきの小部屋。円卓を七つの椅子が囲む。いちばん奥の一つだけ、ほこりが積もっていない
const vec3 TABLE = vec3(0.0, 0.0, 4.75);

/** 椅子：正面は -z のほう（卓のほうを向く）。高い背もたれに、灯火の形の飾り */
float chair(vec3 q)
{
    vec3 m = vec3(abs(q.x), q.y, q.z);
    float d = box(q - vec3(0, 0.47, 0), vec3(0.235, 0.026, 0.225)) - 0.012;
    d = min(d, box(q - vec3(0, 0.40, 0), vec3(0.205, 0.035, 0.195)) - 0.006);
    d = min(d, capsule(m, vec3(0.195, 0.44, -0.185), vec3(0.205, 0.0, -0.20), 0.026, 0.021));
    d = min(d, capsule(m, vec3(0.195, 0.44, 0.195), vec3(0.205, 0.0, 0.235), 0.026, 0.021));
    d = min(d, capsule(m, vec3(0.0, 0.17, -0.19), vec3(0.20, 0.17, -0.19), 0.014, 0.014));
    // 背もたれ：左右の柱と、上の横木、まん中の板
    vec3 a = vec3(0.200, 0.46, 0.205), b = vec3(0.205, 1.18, 0.300);
    d = min(d, capsule(m, a, b, 0.027, 0.023)); d = min(d, length(m - b - vec3(0, 0.035, 0)) - 0.036);
    vec3 s = q - vec3(0, 0.84, 0.250); s.yz = rot(s.yz, -0.13);
    float top = box(s - vec3(0, 0.235 - s.x * s.x * 1.3, 0), vec3(0.19, 0.050, 0.013)) - 0.008; d = min(d, top * 0.9);
    d = min(d, box(s - vec3(0, -0.235, 0), vec3(0.19, 0.024, 0.012)) - 0.006);
    float slat = box(s, vec3(0.085, 0.24, 0.009)) - 0.005;
    vec2 f = s.xy - vec2(0, 0.02); float flame = length(vec2(f.x, max(f.y, 0.0) * 0.48 + min(f.y, 0.0))) - 0.042; slat = max(slat, -flame);      // 灯火の形の穴
    d = min(d, slat); d = min(d, box(vec3(m.x - 0.140, s.y, s.z), vec3(0.010, 0.23, 0.008)) - 0.004);
    return d;
}

vec2 scene(vec3 p)
{
    gGroove = 0.0;
    float n = fbm(p * 1.1 + 3.0), fine = fbm(p * 4.2) - 0.5;
    vec3 c = p - vec3(0.35, 0.9, 4.6);
    // 壁：丸い部屋。縦のひだと、筋
    float an = atan(c.x, c.z), fold = abs(sin(an * 7.0 + n * 2.6 + p.y * 0.25)), vein = max(1.0 - abs(noise(vec3(an * 4.5, p.y * 0.9, 2.0)) - 0.5) * 10.0, 0.0);
    float wall = -(length(c / vec3(5.6, 4.0, 5.2)) - 1.0) * 3.9 - pow(fold, 0.6) * 0.30 - (n - 0.5) * 0.6 - vein * 0.09;
    vec2 res = vec2(wall * 0.62, 7.0 + (vein > 0.4 ? 0.5 : 0.0));
    float ridge = max(1.0 - abs(noise(vec3(p.xz * 0.9, 5.0)) - 0.5) * 8.0, 0.0), fl = p.y + 0.06 - (n - 0.5) * 0.16 - ridge * 0.045 - fine * 0.03;
    float gg = fl < wall ? ridge : vein; res = vec2(smin(res.x, fl * 0.85, 0.5), fl < wall ? 1.0 : res.y);
    // 天井から垂れる血管
    float v = 1e5;
    v = min(v, tube(p, vec3(-3.4, 4.6, 7.0), vec3(-2.5, 1.9, 7.8), vec3(-0.9, 4.8, 8.4), 0.20, 0.14));
    v = min(v, tube(p, vec3(-0.4, 4.9, 8.2), vec3(1.3, 2.3, 8.3), vec3(3.2, 4.6, 7.4), 0.17, 0.22));
    v = min(v, tube(p, vec3(2.2, 4.8, 7.6), vec3(3.8, 2.4, 6.6), vec3(4.9, 0.3, 5.4), 0.24, 0.16));
    v = min(v, tube(p, vec3(-3.2, 4.4, 5.6), vec3(-3.3, 1.8, 5.2), vec3(-4.4, 0.2, 5.0), 0.22, 0.15));
    v = v * 0.8 - fine * 0.05; if (v < res.x) { res.y = 8.0; gg = 0.0; } res.x = smin(res.x, v, 0.18);
    // 円卓：厚い板、ふちの帯、まん中の太い足
    vec3 t = p - TABLE; float rt = length(t.xz);
    float top = disc(t - vec3(0, 0.76, 0), 1.12, 0.030) - 0.014, leg = disc(t - vec3(0, 0.38, 0), 0.13 + 0.10 * pow(abs(t.y - 0.42) / 0.4, 2.0), 0.36) * 0.7 - 0.02;
    float band = length(vec2(rt - 1.06, t.y - 0.70)) - 0.030; leg = min(leg, disc(t - vec3(0, 0.05, 0), 0.48, 0.035) - 0.02);
    top += 0.006 * smoothstep(0.93, 1.0, abs(sin(t.x * 13.0)));                       // 板の継ぎ目
    res = opU(res, vec2(min(min(top, band), leg), 12.0));
    // 椅子を七つ。奥の1つ（番号0）だけ、ほこりが無い
    float sec = 6.2831853 / 7.0, th = atan(t.x, t.z), id = round(th / sec);
    for (int k = -1; k <= 1; k++)
    {
        float i = id + float(k), a = i * sec, w = mod(i + 7.0, 7.0), R = 1.62 + (w == 0.0 ? 0.10 : 0.14 * (h1(w + 2.0) - 0.4)), tw = w == 0.0 ? 0.0 : (h1(w + 6.0) - 0.5) * 0.5;
        vec3 q = t; q.xz = rot(q.xz, a); q.z -= R; q.xz = rot(q.xz, tw);
        float far = box(q - vec3(0, 0.62, 0.05), vec3(0.27, 0.64, 0.32));
        res = opU(res, far > 0.15 ? vec2(far, 12.0) : vec2(chair(q), w == 0.0 ? 13.0 : 12.0));
    }
    // 卓の上のランタン
    vec3 lc = TABLE + vec3(-0.52, 0.99, -0.10); float lf = length(p - lc); if (lf > 0.7) res.x = min(res.x, lf - 0.45); else res = opU(res, lantern(p, lc, 1.15));
    gGroove = res.y < 9.0 ? gg : 0.0;
    return res;
}
