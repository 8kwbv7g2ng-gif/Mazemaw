#version 300 es
// イベントの背景の2枚目の工程：形に、塗りとペンの線をのせる。戦闘の背景（tools/backdrop/paint.glsl）と同じ絵柄にそろえる。
precision highp float;
uniform int uFloor;      // 0=石の回廊 1=あばらの通路 2=心臓の間
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLit;
uniform vec4 uCam, uLamps[3];
uniform vec3 uShade, uMid, uLight, uGlow, uAccent, uStain, uLamp;    // その階の色（暗い所・中間・明るい所・主な光・差し色・さびや汚れ・灯り）
uniform vec3 uFog;       // もやの中心（px）と、濃さ
uniform vec3 uLampCol[3], uKeyCol, uBeamCol[2], uMistCol, uMoteCol, uMarkCol, uWaterCol;
uniform float uHalo[3];           // 灯りの、にじみの強さ
uniform vec4 uBeam[2];            // さしこむ光のすじ：上の点と下の点（px）
uniform vec3 uBeamW[2];           // 上の太さ・下の太さ・強さ
uniform vec3 uMist;               // 床にたまる霧：高さ・こさ・むらの細かさ
uniform vec3 uMote;               // 舞う粒：量・大きさ・ぼけ
uniform float uMarkGlow, uWater;  // 落書きが光る強さ、水面の高さ（-90なら水は無い）
uniform vec3 uLook;      // 絵の感じ：暗さ（1より大きいと暗い）・傷と斜線の量・色のこさ。1,1,1 がふつう
out vec4 o;

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float f3(vec3 p) { return n3(p) * 0.6 + n3(p * 2.2 + 4.0) * 0.4; }
float crack(vec3 p, float w) { return 1.0 - smoothstep(0.0, w, abs(f3(p) - 0.5)); }
vec4 geo(vec2 px) { return texture(uGeo, vec2(px.x / 800.0, 1.0 - px.y / 450.0)); }

/** ひとみに映る道：あばらのアーチが、奥の光へ向かって小さくなっていく。u はひとみの中の場所（-1〜1） */
vec3 road(vec2 u)
{
    vec2 e = vec2(0.06, 0.02), d = u - e; vec3 c = mix(uShade * 0.35, uGlow * 0.42, exp(-dot(d, d) * 2.2));
    if (d.y < 0.0) { float far = clamp(-d.y / 0.9, 0.0, 1.0), bend = 0.05 * sin(far * 5.0), path = smoothstep(0.05, 0.0, abs(d.x + bend) - (0.03 + 0.40 * far)); c = mix(uShade * 0.55, uGlow * 0.80, path * (0.95 - 0.55 * far)); }
    for (int i = 0; i < 5; i++)
    {
        float s = 0.98 * pow(0.62, float(i)); vec2 q = d / s; float r = length(vec2(q.x * 1.08, max(q.y, 0.0))), w = abs((q.y > 0.0 ? r : abs(q.x) * 1.08) - 0.86);
        if (q.y > -0.52) c = mix(c, mix(uAccent * 0.62, uGlow, float(i) * 0.20), 1.0 - smoothstep(0.075, 0.105, w));
    }
    return mix(c, uGlow * 1.18, exp(-dot(d, d) * 70.0));
}

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x), tx = vec2(px.x / 800.0, 1.0 - px.y / 450.0);
    vec4 g = geo(px), m = texture(uMat, tx); vec4 lit = texture(uLit, tx); vec3 n = g.xyz; float z = g.w, mt = m.x;
    float kind = -1.0; vec3 tint = vec3(0.0);
    if (mt >= 64.0) { float c = mt - 64.0; kind = floor(c / 32768.0); c -= kind * 32768.0; tint = vec3(floor(c / 1024.0), mod(floor(c / 32.0), 32.0), mod(c, 32.0)) / 31.0; mt = 40.0 + kind; }
    vec3 rd = normalize(vec3((px.x - uCam.w) / uCam.y, (uCam.z - px.y) / uCam.y, 1.0)), P = vec3(0.0, uCam.x, 0.0) + rd * z;
    float close = clamp(1.2 - (z - 3.0) / 9.0, 0.0, 1.0), fine = f2(px * 1.3) - 0.5, brush = f2(px * vec2(0.16, 0.24) + n.xy * 3.0) - 0.5;
    bool made = (mt >= 10.0 && mt < 15.0) || (kind >= 0.0 && kind != 7.0), wet = mt == 15.0 || mt == 16.0;

    // 細かいでこぼこ
    vec3 e = vec3(0.012, 0.0, 0.0); float fr = mt == 4.0 ? 20.0 : 15.0, k0 = f3(P * fr), sc = wet ? 0.0 : made ? 0.10 : mt == 4.0 ? 0.30 : 0.50 * close;
    vec3 bump = vec3(f3((P + e.xyy) * fr) - k0, f3((P + e.yxy) * fr) - k0, f3((P + e.yyx) * fr) - k0), nb = normalize(n - bump * sc * 2.4);
    float keep = 0.35 + 0.65 * dot(nb, n);

    float fill = 0.22 * max(nb.y * 0.5 + 0.5, 0.0) + 0.24 * max(dot(nb, normalize(vec3(-0.45, 0.55, -0.70))), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5) * m.y, lamp = (lit.y + lit.z + lit.w) * keep; vec3 lampC = (uLampCol[0] * lit.y + uLampCol[1] * lit.z + uLampCol[2] * lit.w) * keep;
    float v = m.y * (0.05 + fill) + lit.x * 1.75 * keep + rim * 0.14 + lamp * 0.30 + brush * 0.07 + fine * 0.07;
    float st = 7.0, q = v * st + brush * 0.6, band = (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st;
    v = clamp(mix(v, band, 0.40), 0.0, 1.0);

    vec3 mid = uMid, light = uLight;
    float pat = f3(P * 1.9), tone = n3(P * vec3(2.6, 3.4, 2.6) + 8.0), stain = smoothstep(0.52, 0.74, f3(P * vec3(2.9, 1.0, 2.9) + 3.0)) * (0.55 + 0.45 * n3(P * 9.0));
    if (mt < 5.0 && uFloor == 0)
    {
        if (mt == 4.0) { mid = mix(mid, uLight, 0.22); light = mix(light, vec3(0.80, 0.79, 0.74), 0.55); stain *= 0.6; }      // 石像は、壁より少し白い石
        mid = mix(mid, uStain, stain * 0.55); light = mix(light, uStain * 2.0, stain * 0.35);
        float moss = smoothstep(0.50, 0.62, pat + max(n.y, 0.0) * 0.12 - P.y * (mt == 4.0 ? 0.10 : 0.05)) * smoothstep(0.30, 0.55, n3(P * 13.0));
        mid = mix(mid, uAccent, moss * 0.75); light = mix(light, uAccent * 1.9, moss * 0.55);
        mid *= 0.88 + 0.24 * tone; light *= 0.92 + 0.16 * tone;
    }
    else if (mt == 6.0 && uFloor != 1) { mid = mix(vec3(0.44, 0.39, 0.33), uStain, 0.2 + stain * 0.4); light = vec3(0.86, 0.80, 0.66); v = min(v * 1.25 + 0.02, 1.0); }
    else if (uFloor == 1 && mt < 10.0)
    {
        if (mt == 6.0) { mid = mix(uAccent * 0.55, uStain, 0.25 + stain * 0.5); light = mix(uAccent, uStain * 2.2, stain * 0.35); v = min(v * 1.30 + 0.02, 1.0); }
        else { mid = mix(mid, uStain, 0.25 + stain * 0.4); if (mt == 5.5) mid = mix(mid, uAccent * 0.40, 0.35); }
    }
    else if (mt < 10.0)
    {
        if (mt == 7.5) mid = mix(mid, uAccent * 0.7, 0.55);
        if (mt == 8.0) { mid = mix(mid, uAccent, 0.55) * (0.80 + 0.35 * tone); light = mix(light, uAccent * 1.5, 0.6); v *= 0.85; }
        mid = mix(mid, uStain, stain * 0.45);
    }
    if (mt == 17.0) { mid = mix(vec3(0.36, 0.22, 0.20), uStain, stain * 0.5) * (0.85 + 0.3 * tone); light = vec3(0.74, 0.52, 0.44); }      // まぶた：土と肉の間の色
    if (mt == 11.0) { mid = mix(vec3(0.30, 0.32, 0.36), uStain * 1.1, smoothstep(0.42, 0.62, f3(P * 21.0))); light = vec3(0.74, 0.76, 0.78); v = min(v * 1.10 + 0.03, 1.0) * (lamp > 0.8 ? 0.45 : 1.0); lampC *= min(lamp, 0.35) / max(lamp, 1e-3); lamp = min(lamp, 0.35); }
    if (mt == 12.0 || mt == 13.0)
    {
        float grain = n3(vec3(P.x * 46.0, P.y * 6.0, P.z * 46.0)) * 0.6 + n3(P * 24.0) * 0.4;
        mid = vec3(0.30, 0.18, 0.11) * (0.75 + 0.5 * grain); light = vec3(0.56, 0.40, 0.29);
        if (mt == 13.0) { mid = vec3(0.42, 0.20, 0.10) * (0.8 + 0.4 * grain); light = vec3(1.0, 0.72, 0.38); v = min(v * 1.55 + 0.16, 1.0); }      // みがかれた木
        else { float dust = smoothstep(0.15, 0.75, n.y + (n3(P * 17.0) - 0.5) * 0.7) + 0.22 * smoothstep(0.45, 0.7, f3(P * 6.0)); dust = clamp(dust, 0.0, 1.0); mid = mix(mid, vec3(0.33, 0.30, 0.37), dust * 0.85); light = mix(light, vec3(0.58, 0.54, 0.60), dust * 0.90); }      // 積もったほこり
    }
    if (mt == 12.0) lampC *= 0.62;
    if (kind >= 0.0)      // 色つきの材質
    {
        mid = tint * 0.42; light = tint;
        if (kind == 0.0) { float we = n3(P * vec3(44.0, 21.0, 44.0)) - 0.5; mid *= 0.92 + 0.30 * we + 0.16 * tone; light *= 0.95 + 0.12 * we; mid = mix(mid, uStain * 0.55, stain * 0.35); }
        if (kind == 1.0) { float hl = pow(max(dot(reflect(rd, nb), normalize(vec3(-0.35, 0.75, -0.55))), 0.0), 9.0); v = clamp(v * 0.85 + hl * 0.55 * m.y + lamp * 0.10, 0.0, 1.0); light = tint * 1.18; mid = tint * mix(0.36, 0.24, stain); }
        if (kind == 3.0) { float ha = n3(vec3(P.x * 52.0 + P.y * 14.0, P.y * 17.0, P.z * 52.0)); v = clamp(v * (0.62 + 0.80 * ha), 0.0, 1.0); }
        if (kind == 5.0) { float gr = n3(vec3(P.x * 40.0, P.y * 6.0, P.z * 40.0)) * 0.55 + n3(P * 22.0) * 0.45; mid *= 0.72 + 0.56 * gr; light *= 0.84 + 0.28 * gr; mid = mix(mid, uStain * 0.5, stain * 0.3); }
        if (kind == 7.0) { mid = mix(mid, uStain * 0.7, stain * 0.35) * (0.86 + 0.28 * tone); }
    }
    vec3 col = v < 0.5 ? mix(uShade, mid, v * 2.0) : mix(mid, light, (v - 0.5) * 2.0);
    if (uFloor == 0 && mt < 4.0) col *= 1.0 - 0.55 * clamp(m.w, 0.0, 1.0);
    col += lampC * (0.13 + 0.36 * v) + uKeyCol * lit.x * keep * (0.10 + 0.30 * v);

    if (kind == 2.0) col = tint * (0.62 + 0.55 * pow(max(dot(n, -rd), 0.0), 1.5) + 0.12 * brush);
    if (kind == 4.0)      // 水・血・酸：暗い面に、光のすじ
    {
        vec3 wn = normalize(n + vec3(f3(P * vec3(3.0, 1.0, 7.0)) - 0.5, 0.0, f3(P * vec3(2.4, 1.0, 6.0) + 9.0) - 0.5) * 0.30); vec3 rf = reflect(rd, wn);
        float fr = pow(1.0 - max(dot(wn, -rd), 0.0), 3.0), sp = pow(max(dot(rf, normalize(vec3(-0.25, 0.42, 0.87))), 0.0), 26.0), ri = smoothstep(0.58, 0.72, f3(vec3(P.x * 2.2, 0.0, P.z * 6.5)));
        col = tint * (0.30 + 0.26 * v) + mix(tint, uGlow, 0.5) * (fr * 0.55 + ri * 0.10) + (mix(tint, vec3(1.0), 0.5)) * sp * 0.55 + lampC * (0.12 + 0.9 * sp + 0.25 * fr);
    }
    if (kind == 6.0)      // ガラス：ふちが明るく、つやが強い
    {
        float fr = pow(1.0 - max(dot(n, -rd), 0.0), 1.6), sp = smoothstep(0.90, 0.97, dot(reflect(rd, n), normalize(vec3(-0.45, 0.60, -0.66))));
        col = tint * (0.20 + 0.34 * v + 0.55 * fr) + vec3(0.92, 0.95, 1.0) * sp * 0.75 + lampC * (0.16 + 0.45 * fr);
    }
    // 落書き・模様。uMarkGlow があれば、光る文字にする
    col = mix(col, uMarkCol * mix(0.30 + 0.85 * v, 1.0, min(uMarkGlow, 1.0)), clamp(m.z, 0.0, 1.0) * 0.90);

    if (wet)      // 眼：白目には血の筋、ひとみは奥から光り、中に道が映る
    {
        vec2 c = vec2(0.10, 1.60), q2 = P.xy - c; float r = m.w, an = atan(q2.y + 0.02, q2.x - 0.10); q2 = vec2(cos(an), sin(an)) * r;
        float shade = clamp(0.30 + lit.x * 1.2 + lamp * 0.45, 0.0, 1.0) * mix(0.30, 1.0, m.y);
        vec3 white = mix(vec3(0.30, 0.25, 0.22), vec3(0.86, 0.80, 0.66), shade);
        float ve = max(crack(vec3(q2 * vec2(1.6, 2.4), 3.0), 0.030), crack(vec3(q2 * vec2(3.4, 4.6), 9.0), 0.034) * 0.7) * smoothstep(0.62, 1.15, r);
        white = mix(white, vec3(0.50, 0.14, 0.12), ve * 0.75); white *= mix(1.0, 0.80, smoothstep(0.9, 1.5, r));
        float fib = n2(vec2(an * 26.0, r * 5.0)) * 0.6 + n2(vec2(an * 60.0, r * 9.0)) * 0.4, t = r / 0.60;
        vec3 iris = mix(uGlow * 0.95, uAccent * 0.55, smoothstep(0.55, 1.0, t)) * (0.55 + 0.75 * fib); iris = mix(iris, uGlow * 1.25, exp(-pow((t - 0.62) * 7.0, 2.0)) * 0.55);
        iris *= mix(1.0, 0.18, smoothstep(0.86, 1.0, t));
        col = mix(iris, white, smoothstep(0.98, 1.03, t));
        float pu = r / 0.385; if (pu < 1.06) col = mix(road(q2 / 0.385), col, smoothstep(0.94, 1.02, pu));
        col *= mix(1.0, 0.86, smoothstep(0.90, 0.98, pu) * step(pu, 1.05));
        float hi = 1.0 - smoothstep(0.050, 0.075, length((q2 - vec2(-0.30, 0.30)) * vec2(1.0, 0.75))), hj = 1.0 - smoothstep(0.018, 0.030, length(q2 - vec2(-0.17, 0.19)));
        col = mix(col, vec3(0.97, 0.98, 0.93), max(hi, hj) * 0.88);
    }
    else if (mt != 10.0 && kind != 2.0 && kind != 4.0 && kind != 6.0)
    {
        // 細かい傷とひび
        if (!made)
        {
            vec3 t1 = abs(n.y) > 0.6 ? P.xzy : vec3(abs(n.x) > 0.6 ? P.z : P.x, P.y, P.z);
            float s1 = n3(vec3(t1.x * 12.0 + t1.y * 5.0, t1.y * 62.0 - t1.x * 12.0, 1.0)), s2 = n3(vec3(t1.x * 70.0 + t1.y * 19.0, t1.y * 11.0, 7.0));
            float dark = smoothstep(0.70, 0.86, s1) * 0.55 + smoothstep(0.74, 0.90, s2) * 0.40, pale = smoothstep(0.80, 0.92, n3(vec3(t1.x * 15.0 - t1.y * 7.0, t1.y * 67.0 + t1.x * 16.0, 3.0))) * smoothstep(0.18, 0.55, v);
            float a = (mt == 4.0 || mt == 6.0 ? 0.55 : 1.0) * uLook.y;
            col *= max(1.0 - dark * 0.55 * close * a, 0.0); col += (light * 0.55 + 0.03) * pale * 0.50 * close * a;
            float cr = crack(P * (mt == 4.0 ? 2.4 : 1.7) + 5.0, 0.013) * smoothstep(0.42, 0.60, n3(P * 1.4 + 20.0));
            col = mix(col, uShade * 0.35, cr * 0.80 * close * (uFloor == 2 ? 0.6 : 1.0));
        }
        // 影の、ペンの斜線
        float wob = f2(px * 0.07) * 7.0, hs = abs(fract((px.x * 0.62 + px.y + wob) / 2.7) - 0.5) * 2.0;
        col = mix(col, uShade * 0.45, smoothstep(0.55, 0.88, hs) * smoothstep(0.46, 0.14, v) * smoothstep(0.34, 0.56, n2(px * 0.19)) * min((made ? 0.30 : 0.50) * uLook.y, 0.95));
    }

    // もや
    float near = exp(-dot((px - uFog.xy) * vec2(0.0058, 0.0085), (px - uFog.xy) * vec2(0.0058, 0.0085))), fog = (1.0 - exp(-max(z - 4.6, 0.0) * uFog.z)) * 0.90;
    if (!wet) col = mix(col, mix(uMid * 0.80, uGlow * 0.92, near), fog);
    col += uGlow * near * 0.045 * (0.8 + brush);

    if (uFloor == 2 && mt == 1.0) { vec3 r = reflect(rd, normalize(nb + vec3(brush, 0.0, fine) * 0.12)); col += uGlow * pow(max(dot(r, normalize(vec3(1.5, 2.4, 9.0) - P)), 0.0), 14.0) * 0.22 * m.y; }

    // ペンの線
    float wd = mix(0.26, 0.58, n2(px * 0.07)) * mix(1.15, 0.7, clamp((z - 3.0) / 8.0, 0.0, 1.0)); vec2 jig = (vec2(n2(px * 0.17), n2(px * 0.17 + 40.0)) - 0.5) * 0.7, c = px + jig;
    vec4 a = geo(c + vec2(wd, 0)), b = geo(c - vec2(wd, 0)), d = geo(c + vec2(0, wd)), u = geo(c - vec2(0, wd)), k = geo(c);
    float dz = (abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w)) / k.w, dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), conv = (a.x - b.x) + (u.y - d.y);
    float cut = smoothstep(0.012, 0.035, dz), dent = smoothstep(0.24, 0.62, dn) * smoothstep(0.25, -0.15, conv), gap = smoothstep(0.10, 0.42, n2(px * 0.12 + 13.0) + 0.26);
    float line = max(cut, dent * 0.8) * gap, edge = smoothstep(0.30, 0.95, conv) * (1.0 - cut) * smoothstep(0.38, 0.62, n2(px * 0.21 + 3.0)) * (0.35 + v) * (1.0 - fog);
    if (mt != 10.0 && !wet && kind != 2.0 && kind != 4.0) col = mix(col, light * 1.05 + lampC * 0.35, clamp(edge, 0.0, 1.0) * 0.55);
    col = mix(col, mix(uShade * 0.30, col * 0.55, fog * 0.85), line * (kind == 2.0 ? 0.45 : 0.94));

    // 灯りの火と、にじみ
    if (mt == 10.0) col = mix(uLamp * 1.05, vec3(1.0, 0.86, 0.62), smoothstep(0.35, 0.95, dot(n, -rd)));
    // 水の中：深いほど水の色に。水面には、光のさざ波
    if (uWater > -50.0 && rd.y < 0.0)
    {
        float ts = (uWater - uCam.x) / rd.y;
        if (ts < z - 0.004)
        {
            vec3 S = vec3(0.0, uCam.x, 0.0) + rd * ts; float dp = 1.0 - exp(-(z - ts) * 0.20), wv = f3(vec3(S.x * 2.6, 0.0, S.z * 8.0)), fr = pow(1.0 - max(-rd.y, 0.0), 4.0);
            col = mix(col * 0.72, uWaterCol * 0.34, dp * 0.75) + uWaterCol * (smoothstep(0.62, 0.70, wv) * 0.16 + fr * 0.22) + uGlow * smoothstep(0.70, 0.76, wv) * 0.10;
        }
    }
    // 床にたまる霧
    if (uMist.y > 0.0)
    {
        float s0 = 0.0; for (int i = 0; i < 14; i++) { float t = mix(1.2, min(z, 13.0), (float(i) + 0.5) / 14.0); vec3 q = vec3(0.0, uCam.x, 0.0) + rd * t; float hgt = uMist.x * (0.45 + 1.1 * n3(q * uMist.z * 0.6 + 11.0)); s0 += smoothstep(hgt, hgt * 0.25, q.y) * smoothstep(0.30, 0.72, f3(q * uMist.z)); }
        float a = 1.0 - exp(-s0 / 14.0 * uMist.y * (min(z, 13.0) - 1.2)); col = mix(col, uMistCol * (0.50 + 0.75 * f2(px * vec2(0.013, 0.026))) + lampC * 0.10, clamp(a, 0.0, 0.94));
    }
    // 灯りのにじみ
    for (int i = 0; i < 3; i++)
    {
        if (uLamps[i].w <= 0.0) continue;
        vec3 lp = uLamps[i].xyz; float r = length((px - vec2(uCam.w + lp.x / lp.z * uCam.y, uCam.z - (lp.y - uCam.x) / lp.z * uCam.y)) * vec2(1.0, 0.9));
        col += uLampCol[i] * uHalo[i] * (0.28 * exp(-r * r / 420.0) + 0.13 * exp(-r / 52.0));
    }
    // さしこむ光のすじ。細かいチリでむらを付ける
    for (int i = 0; i < 2; i++)
    {
        if (uBeamW[i].z <= 0.0) continue;
        vec2 ab = uBeam[i].zw - uBeam[i].xy; float h = dot(px - uBeam[i].xy, ab) / dot(ab, ab), across = abs((px.x - uBeam[i].x) * ab.y - (px.y - uBeam[i].y) * ab.x) / length(ab);
        float w = mix(uBeamW[i].x, uBeamW[i].y, clamp(h, 0.0, 1.0)), sb = smoothstep(w, w * 0.45, across) * smoothstep(1.12, 0.80, h) * smoothstep(-0.12, 0.05, h);
        float mote = smoothstep(0.80, 0.97, n2(px * 0.42 + 30.0)) * 0.6;
        col += uBeamCol[i] * sb * uBeamW[i].z * (0.75 + 0.5 * f2(px * vec2(0.030, 0.012)) + mote);
    }
    // 舞う粒（胞子・砂・火の粉）。3つの大きさを重ねる
    for (int k = 0; k < 3; k++)
    {
        if (uMote.x <= 0.0) break;
        float cs = 26.0 + 22.0 * float(k), rr = uMote.y * (0.7 + 0.8 * float(k)); vec2 g0 = floor(px / cs), f0 = px - g0 * cs;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
        {
            vec2 id = g0 + vec2(x, y) + float(k) * 57.0; if (h2(id + 3.0) > uMote.x) continue;
            vec2 ce = vec2(h2(id + 11.0), h2(id + 29.0)) * cs; float dd = length(f0 - vec2(x, y) * cs - ce), si = rr * (0.5 + h2(id + 41.0));
            col += uMoteCol * (smoothstep(si, si * 0.4, dd) * 0.75 + uMote.z * exp(-dd * dd / (si * si * 9.0)) * 0.30) * (0.4 + 0.6 * h2(id + 71.0));
        }
    }
    col *= 1.0 + fine * 0.14 + brush * 0.06;
    // まわりを暗く。右は文章が入るので、右ほど深く落とす
    float vg = smoothstep(1.25, 0.42, length((px - vec2(uCam.w + 20.0, 210.0)) / vec2(560.0, 360.0)));
    col *= mix(0.34, 1.0, vg);
    col = pow(clamp(col, 0.0, 1.0), vec3(uLook.x)); col = mix(vec3(dot(col, vec3(0.30, 0.59, 0.11))) * vec3(1.03, 1.0, 0.95), col, uLook.z);
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
