#version 300 es
// カードの絵・案Aの2枚目の工程：塗りとペンの線をのせる。背景（tools/backdrop/paint.glsl）と同じ描き味に合わせる。
precision highp float;
uniform int uScene;
uniform bool uBare;       // true＝道具なしの地だけ（案Bの背景に使う）
uniform bool uCut;        // true＝道具だけを切り抜く（案Bで、人物の前に置く）
uniform vec2 uRes;
uniform sampler2D uGeo, uMat;
uniform vec3 uDeep, uRole, uPale;     // その役割の色（暗い地・役割の色・光の色）
out vec4 o;
const vec3 INK = vec3(0.045, 0.035, 0.065), CREAM = vec3(0.945, 0.885, 0.770);

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
vec4 geo(vec2 p) { return texture(uGeo, vec2(p.x / 98.0, 1.0 - p.y / 84.0)); }
vec4 mat_(vec2 p) { return texture(uMat, vec2(p.x / 98.0, 1.0 - p.y / 84.0)); }

/** 背景：役割の色の光と、放射状のペンの線 */
vec3 ground(vec2 p)
{
    vec2 c = uScene == 0 ? vec2(58.0, 36.0) : uScene == 1 ? vec2(49.0, 26.0) : vec2(49.0, 41.0);
    vec2 d = p - c; float r = length(d), a = atan(d.y, d.x);
    float glow = exp(-r * r / 900.0) * 0.85 + exp(-r / 40.0) * 0.30;
    vec3 col = mix(uDeep, uRole * 0.80, clamp(glow * (0.80 + 0.40 * f2(p * 0.10)), 0.0, 1.0));
    col += uPale * exp(-r * r / 260.0) * 0.20;
    // 放射状の線。中心の近くは空けて、外ほど太くする
    float k = a * 26.0 + f2(vec2(a * 6.0, r * 0.05)) * 1.6, id = floor(k), f = abs(fract(k) - 0.5);
    float len = 20.0 + 26.0 * h2(vec2(id, 3.0));
    float ray = smoothstep(0.46, 0.30, f + 0.22 * smoothstep(60.0, 15.0, r)) * smoothstep(len, len + 14.0, r) * step(0.25, h2(vec2(id, 9.0)));
    col = mix(col, uDeep * 0.45, ray * 0.55);
    // 細かい斜線（うす暗い所ほど濃い）
    float hs = abs(fract((p.x * 0.75 + p.y + f2(p * 0.12) * 5.0) / 1.9) - 0.5) * 2.0;
    col *= 1.0 - 0.30 * smoothstep(0.55, 0.9, hs) * smoothstep(0.30, 0.60, n2(p * 0.22)) * smoothstep(10.0, 45.0, r);
    return col;
}

/** 道具の1点を塗る */
vec3 body(vec2 p, vec4 g, vec4 m)
{
    vec3 n = g.xyz; float mt = m.x, v;
    vec3 rd = normalize(vec3((p.x - 49.0) / 171.5, (43.0 - p.y) / 171.5, 1.0));
    vec3 L = normalize(vec3(-0.55, 0.75, -0.62)), H = normalize(L - rd), B = normalize(vec3(0.85, 0.15, 0.45));
    float dif = max(dot(n, L), 0.0) * m.z, fill = 0.5 + 0.5 * n.y, spec = pow(max(dot(n, H), 0.0), mt < 1.5 || mt == 2.0 ? 34.0 : 18.0) * m.z;
    float rim = pow(clamp(1.0 - dot(n, -rd), 0.0, 1.0), 2.2) * smoothstep(-0.2, 0.7, dot(n, B) + 0.35);
    v = (0.10 + 0.20 * fill) * m.y + dif * 0.72;
    float br = f2(p * vec2(0.5, 0.7) + n.xy * 3.0) - 0.5, fine = f2(p * 3.1) - 0.5;
    v += br * 0.14 + fine * 0.08;
    float q = v * 5.0, bd = (floor(q) + smoothstep(0.3, 0.7, fract(q))) / 5.0; v = clamp(mix(v, bd, 0.55), 0.0, 1.0);
    vec3 a, b, c;      // 暗い所・中間・明るい所
    if (mt == 1.0) { a = vec3(0.10, 0.10, 0.16); b = vec3(0.42, 0.45, 0.53); c = vec3(0.93, 0.93, 0.90); }
    else if (abs(mt - 1.2) < 0.05) { a = vec3(0.16, 0.16, 0.24); b = vec3(0.50, 0.54, 0.64); c = vec3(0.97, 0.96, 0.92); v = clamp(0.44 + 0.30 * smoothstep(0.02, -0.02, m.w + 0.045) - 0.20 * smoothstep(0.075, 0.085, m.w) + br * 0.30 + fine * 0.12 + 0.18 * smoothstep(0.62, 0.75, n2(vec2(p.x * 0.10 + p.y * 0.30, 3.0))), 0.0, 1.0); }
    else if (mt == 2.0) { a = vec3(0.16, 0.08, 0.07); b = vec3(0.56, 0.37, 0.17); c = vec3(0.96, 0.80, 0.47); }
    else if (mt == 3.0) { a = vec3(0.05, 0.08, 0.20); b = vec3(0.14, 0.31, 0.58); c = vec3(0.52, 0.72, 0.90); }
    else if (mt == 4.0) { a = vec3(0.09, 0.05, 0.08); b = vec3(0.38, 0.13, 0.14); c = vec3(0.82, 0.42, 0.34); }
    else if (mt == 5.0) { a = vec3(0.05, 0.05, 0.09); b = vec3(0.15, 0.16, 0.23); c = vec3(0.32, 0.35, 0.44); v *= 0.80; }
    else if (mt == 8.0) { a = vec3(0.22, 0.16, 0.19); b = vec3(0.70, 0.60, 0.49); c = vec3(0.99, 0.95, 0.84); v = min(v * 1.12 + 0.05, 1.0); }
    else { a = vec3(0.05, 0.03, 0.06); b = vec3(0.15, 0.08, 0.12); c = vec3(0.35, 0.20, 0.24); }
    vec3 col = v < 0.5 ? mix(a, b, v * 2.0) : mix(b, c, v * 2.0 - 1.0);
    // さび・はげ
    if (mt == 3.0) { float ru = smoothstep(0.60, 0.72, f2(p * 0.42 + 7.0)) * smoothstep(0.35, 0.6, n2(p * 1.7)); col = mix(col, vec3(0.40, 0.24, 0.15) * (0.5 + v), ru * 0.75); }
    // 傷：短い線
    float s1 = n2(vec2(p.x * 0.5 + p.y * 0.35, p.y * 2.6 - p.x * 1.9)), s2 = n2(vec2(p.x * 2.9 + p.y * 1.4, p.y * 0.45 - p.x * 0.3) + 30.0);
    float am = mt == 8.0 ? 0.35 : 1.0;
    col *= 1.0 - (smoothstep(0.74, 0.90, s1) * 0.45 + smoothstep(0.78, 0.92, s2) * 0.35) * am;
    col += c * smoothstep(0.84, 0.95, n2(vec2(p.x * 0.6 - p.y * 0.4, p.y * 2.4 + p.x * 1.6) + 60.0)) * 0.28 * v * am;
    // 影にペンの斜線
    float hs = abs(fract((p.x * 0.8 + p.y + f2(p * 0.2) * 2.4) / 1.25) - 0.5) * 2.0;
    col = mix(col, INK, smoothstep(0.50, 0.85, hs) * smoothstep(0.42, 0.16, v) * 0.62);
    col += c * spec * (mt == 1.0 ? 0.75 : mt == 2.0 ? 0.60 : 0.22);
    col += mix(uRole, uPale, 0.45) * rim * (mt == 9.0 ? 0.1 : 0.75);
    // まん中の星や火に照らされる分
    if (uScene == 2 || uScene == 3) { vec3 P = vec3(0.0, 0.0, -7.0) + rd * g.w, l = vec3(0.0, uScene == 2 ? 0.10 : 0.0, 0.0) - P; float dd = dot(l, l); col += uPale * max(dot(n, normalize(l)), 0.0) * 0.42 / (0.25 + dd) * m.y; }
    return col;
}

/** 線：物の切れ目と角。細く、ところどころ細る */
float line_(vec2 p, vec4 g)
{
    float w = mix(0.30, 0.62, n2(p * 0.16)); vec2 j = (vec2(n2(p * 0.4), n2(p * 0.4 + 40.0)) - 0.5) * 0.5, c = p + j;
    vec4 a = geo(c + vec2(w, 0)), b = geo(c - vec2(w, 0)), d = geo(c + vec2(0, w)), u = geo(c - vec2(0, w)), k = geo(c);
    float dz = abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w);
    float dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), ma = 0.0;
    float m0 = mat_(c).x; ma = max(step(0.5, abs(mat_(c + vec2(w * 0.7, 0)).x - m0)), step(0.5, abs(mat_(c + vec2(0, w * 0.7)).x - m0)));
    return max(max(smoothstep(0.08, 0.30, dz), smoothstep(0.22, 0.60, dn) * 0.85), ma * 0.8);
}
float star4(vec2 d, float s) { d = abs(d) / s; return exp(-(d.x * d.y * 26.0 + (d.x + d.y) * 2.2)); }

void main()
{
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x);
    vec3 col = ground(p);
    if (!uBare)
    {
        vec4 g = geo(p), m = mat_(p);
        if (uScene == 0)
        {
            // 5回の斬り：にぎりを中心に回した残像4つと、弧
            vec2 pv = vec2(49.0 - 1.02 * 24.5, 43.0 + 0.70 * 24.5), d = p - pv; float r = length(d), a = atan(-d.y, d.x);
            float ar = smoothstep(0.30, 0.38, a) * smoothstep(1.62, 0.55, a);
            float edge = 62.0 + 1.2 * f2(vec2(a * 9.0, 1.0));
            float sw = smoothstep(edge, edge - 1.0, r) * smoothstep(edge - 9.0 - 17.0 * smoothstep(1.6, 0.3, a), edge - 1.5, r) * ar;
            float streak = 0.55 + 0.45 * smoothstep(0.35, 0.65, n2(vec2(r * 1.6, a * 1.4)));
            col = mix(col, mix(uRole * 1.15, uPale, smoothstep(edge - 9.0, edge, r)), sw * (0.25 + 0.75 * streak));
            for (int i = 4; i >= 1; i--)
            {
                float t = float(i) * 0.25; vec2 q = pv + rot(-t) * d; vec4 gg = geo(q);
                if (q.x > 0.0 && q.y > 0.0 && q.x < 98.0 && q.y < 84.0 && gg.w < 90.0 && abs(mat_(q).x - 1.2) < 0.05)
                { float k = 0.95 - 0.13 * float(i), hm = smoothstep(0.02, -0.02, mat_(q).w + 0.045); col = mix(col, mix(uRole * 1.05, CREAM, (0.42 + 0.40 * hm) * (1.10 - 0.16 * float(i))), k * (0.80 + 0.20 * streak)); }
                float e = abs(gg.w - geo(q + vec2(0.5, 0.0)).w) + abs(gg.w - geo(q + vec2(0.0, 0.5)).w);
                if (r > 14.0 && q.x > 1.0 && q.y > 1.0 && q.x < 97.0 && q.y < 83.0) col = mix(col, INK, step(5.0, e) * (0.75 - 0.13 * float(i)));
            }
            // しぶき
            for (int i = 0; i < 16; i++)
            {
                float fi = float(i), an = 0.10 + 1.15 * h2(vec2(fi, 1.0)), rr = 54.0 + 20.0 * h2(vec2(fi, 2.0)), s = 0.5 + 1.3 * h2(vec2(fi, 5.0)) * h2(vec2(fi, 6.0));
                vec2 c = pv + rr * vec2(cos(an), -sin(an)), t = vec2(-sin(an), -cos(an)); vec2 e = p - c; e = vec2(dot(e, t) * 0.55, dot(e, vec2(t.y, -t.x)));
                float dd = length(e) - s; col = mix(col, INK, smoothstep(0.45, 0.2, dd)); col = mix(col, uRole * 1.25, smoothstep(0.1, -0.1, dd));
            }
        }
        if (uScene == 2)
        {
            // 星座：後ろに点と線
            vec2 s[9] = vec2[9](vec2(9, 30), vec2(19, 22), vec2(15, 46), vec2(28, 14), vec2(7, 58), vec2(82, 20), vec2(90, 34), vec2(78, 60), vec2(91, 52));
            float ln = 9.0; ln = min(ln, seg(p, s[0], s[1])); ln = min(ln, seg(p, s[1], s[3])); ln = min(ln, seg(p, s[0], s[2])); ln = min(ln, seg(p, s[2], s[4])); ln = min(ln, seg(p, s[5], s[6])); ln = min(ln, seg(p, s[6], s[8])); ln = min(ln, seg(p, s[8], s[7]));
            col = mix(col, uPale, smoothstep(0.50, 0.15, ln) * 0.55 * step(0.32, fract((p.x + p.y) * 0.32)));
            for (int i = 0; i < 9; i++) col += uPale * star4(p - s[i], 5.0 + 3.5 * h2(vec2(float(i), 2.0))) * 1.1;
            for (int i = 0; i < 40; i++) { vec2 c = vec2(h2(vec2(float(i), 11.0)) * 98.0, h2(vec2(float(i), 12.0)) * 84.0); col += uPale * smoothstep(0.55, 0.1, length(p - c)) * 0.55; }
        }
        if (g.w < 90.0 && m.x != 7.0 && m.x != 10.0) col = body(p, g, m);
        float ln = line_(p, g);
        if (m.x != 7.0 && m.x != 10.0) col = mix(col, INK, ln * 0.95);
        if (uScene == 1)
        {
            // はじかれた火花
            vec2 c = vec2(70.0, 28.0), d = p - c; float r = length(d), a = atan(d.y, d.x), k = a * 3.4 + 0.4, id = floor(k), f = abs(fract(k) - 0.5);
            float len = 9.0 + 13.0 * h2(vec2(id, 4.0));
            float sp = smoothstep(0.10 * (1.0 - r / len) + 0.02, 0.0, (f - 0.02) * 0.9) * smoothstep(2.0, 4.0, r) * step(r, len);
            col = mix(col, uPale, clamp(sp, 0.0, 1.0)); col += (uPale * exp(-r * r / 16.0) * 1.3 + uRole * exp(-r / 9.0) * 0.55);
        }
        if (uScene == 2) { vec2 c = p - vec2(49.0, 43.0 - 2.5); if (m.x == 10.0) col = mix(uPale, vec3(1.0), 0.55); col += uPale * (exp(-dot(c, c) / 40.0) * 0.75 + star4(c, 26.0) * 0.55 + exp(-length(c) / 14.0) * 0.22); }
        if (uScene == 3)
        {
            vec2 c = p - vec2(49.0, 43.5); float r = length(c);
            if (m.x == 7.0) { float h = clamp((48.0 - p.y) / 15.0, 0.0, 1.0); col = mix(vec3(1.0, 0.97, 0.84), vec3(1.0, 0.70, 0.36), smoothstep(0.25, 1.0, h + 0.35 * (1.0 - dot(g.xyz, vec3(0, 0, -1))))); }
            col += vec3(1.0, 0.74, 0.42) * (exp(-r * r / 70.0) * 0.40 + exp(-r / 15.0) * 0.34) + uPale * exp(-r / 30.0) * 0.10;
            // 仲間に届く、小さな灯り4つ
            for (int i = 0; i < 4; i++)
            {
                vec2 q = p - (i == 0 ? vec2(14.0, 52.0) : i == 1 ? vec2(21.0, 26.0) : i == 2 ? vec2(80.0, 24.0) : vec2(86.0, 50.0)); float s = i == 0 || i == 3 ? 1.25 : 0.95; q /= s;
                q.x += 0.35 * sin(q.y * 0.9 + float(i)); float w = q.y > 0.0 ? sqrt(max(4.4 - q.y * q.y * 0.9, 0.0)) : 2.1 * pow(max(1.0 + q.y / 6.2, 0.0), 1.25), dd = abs(q.x) - w; if (q.y > 2.2 || q.y < -6.1) dd = 9.0;
                col = mix(col, INK, smoothstep(0.75, 0.45, dd) * 0.75); col = mix(col, mix(vec3(1.0, 0.95, 0.80), vec3(0.98, 0.63, 0.34), smoothstep(-0.6, -2.2, dd) < 0.5 ? 1.0 : 0.0), smoothstep(0.2, 0.0, dd));
                col += vec3(1.0, 0.72, 0.42) * exp(-dot(q, q) / 45.0) * 0.42;
            }
        }
        if (uScene == 4)
        {
            // 転がる勢いの線
            float s = 0.0; for (int i = 0; i < 7; i++) { float fi = float(i); vec2 a = vec2(62.0 + 4.6 * fi - 14.0 * h2(vec2(fi, 3.0)), 6.0 + 2.0 * fi), b = a + vec2(13.0, -9.0) * (0.7 + 0.8 * h2(vec2(fi, 8.0))); vec2 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); s = max(s, smoothstep(0.75 * (1.0 - t) + 0.12, 0.05, length(pa - ba * t))); }
            if (g.w > 90.0) col = mix(col, uPale, s * 0.8);
            col += uPale * (star4(p - vec2(27.0, 27.0), 11.0) + star4(p - vec2(86.0, 58.0), 8.0) * 0.8) * 0.9;
        }
    }
    col *= 1.0 + (f2(p * 2.6) - 0.5) * 0.14;                                   // 紙のむら
    col *= mix(0.50, 1.0, smoothstep(1.28, 0.55, length((p - vec2(49.0, 42.0)) / vec2(58.0, 50.0))));
    if (uCut) { float k = max(step(geo(p).w, 90.0), line_(p, geo(p)) * 0.95); o = vec4(clamp(col, 0.0, 1.0) * k, k); return; }
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
