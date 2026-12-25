#version 300 es
// 店の見本の、塗りとペンの線。描き方は tools/backdrop/paint.glsl（戦闘の背景）と同じ：細く途切れる線・細かい傷・斜線・角の細い光。
// 違いは、店の物に材質ごとの色（render.mjs の表）を付けることと、灯りを強くして、店だけが暖かく浮かんで見えるようにすること。
precision highp float;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLit;
uniform vec3 uShade, uMid, uLight, uGlow, uAccent, uStain, uLamp;
uniform vec3 uDarkC[30], uLightC[30];     // 材質 20〜49 の、暗い色と明るい色
out vec4 o;
//CONST
//LAMP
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
vec2 uv(vec2 px) { return vec2(px.x / 800.0, 1.0 - px.y / 450.0); }
vec4 geo(vec2 px) { return texture(uGeo, uv(px)); }
float mat(vec2 px) { return texture(uMat, uv(px)).x; }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);
    vec4 g = geo(px), m = texture(uMat, uv(px)); vec3 lit = texture(uLit, uv(px)).xyz;
    vec3 n = g.xyz; float z = g.w, mt = m.x;
    vec3 rd = normalize(vec3((px.x - 400.0) / FOCAL, (HORIZON - px.y) / FOCAL, 1.0)), P = vec3(0.0, EYE, 0.0) + rd * z;
    bool shop = mt >= 10.0, glow = mt == 10.0 || mt == 41.0 || mt == 49.0, metal = mt == 11.0 || mt == 26.0 || mt == 47.0, skin = mt == 23.0 || mt == 24.0 || mt == 32.0 || mt == 48.0;
    float close = shop ? 1.0 : clamp(1.15 - (z - 5.0) / 13.0, 0.0, 1.0);
    float fine = f2(px * 1.3) - 0.5, brush = f2(px * vec2(0.16, 0.24) + n.xy * 3.0) - 0.5;
    float fr = shop ? 24.0 : 13.0; vec3 e = vec3(0.02, 0.0, 0.0) * (13.0 / fr); float k0 = f3(P * fr), sc = shop ? (metal ? 0.18 : mt == 23.0 || mt == 48.0 || mt == 32.0 ? 0.08 : skin || mt == 36.0 || mt == 46.0 ? 0.16 : 0.32) : 0.55 * close;
    vec3 bump = vec3(f3((P + e.xyy) * fr) - k0, f3((P + e.yxy) * fr) - k0, f3((P + e.yyx) * fr) - k0);
    vec3 nb = normalize(n - bump * sc * 2.2); float keep = clamp(dot(nb, n), 0.0, 1.0);

    float fill = 0.26 * max(nb.y * 0.5 + 0.5, 0.0) + 0.16 * max(dot(nb, normalize(vec3(-0.45, 0.55, -0.70))), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5) * m.y;
    float v = m.y * (0.05 + fill) + (shop ? lit.x * 0.52 : lit.x * 0.16 + lit.y * 0.34) * keep + rim * (shop ? 0.10 : 0.16);
    float lamp = lit.z * keep * (shop ? 1.0 : 0.85);
    v += lamp * (shop ? 0.30 : 0.26) + brush * 0.07 + fine * 0.07;
    float st = 7.0, q = v * st + brush * 0.6, band = (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st;
    v = clamp(mix(v, band, 0.45), 0.0, 1.0);

    vec3 mid = uMid, light = uLight;
    float pat = f3(P * 1.5), tone = n3(P * vec3(2.3, 3.1, 2.3) + 8.0);
    float stain = smoothstep(0.52, 0.74, f3(P * vec3(2.6, 0.9, 2.6) + 3.0)) * (0.55 + 0.45 * n3(P * 9.0));
    if (!shop)
    {
        if (FLOOR == 0)
        {
            mid = mix(mid, uStain, stain * 0.55); light = mix(light, uStain * 2.0, stain * 0.35);
            float moss = smoothstep(0.50, 0.62, pat + max(n.y, 0.0) * 0.10 - P.y * 0.04) * smoothstep(0.30, 0.55, n3(P * 11.0));
            mid = mix(mid, uAccent, moss * 0.60); light = mix(light, uAccent * 1.9, moss * 0.40);
        }
        else if (FLOOR == 1)
        {
            if (mt == 6.0) { mid = mix(uAccent * 0.55, uStain, 0.25 + stain * 0.5); light = mix(uAccent, uStain * 2.2, stain * 0.35); }
            else mid = mix(mid, uStain, 0.25 + stain * 0.4);
        }
        else
        {
            if (mt >= 7.5) { mid = mix(mid, uAccent, 0.50); light = mix(light, uAccent * 1.45, 0.6); }
            if (mt < 9.0) mid = mix(mid, uStain, stain * 0.45);
            if (mt == 9.0) { mid = uAccent; light = mix(uAccent, uGlow, 0.45); }
        }
        v *= 0.80;                                                                      // 店より、うしろを暗く
    }
    else if (mt == 11.0) { mid = mix(vec3(0.25, 0.27, 0.32), uStain * 1.05, smoothstep(0.44, 0.64, f3(P * 17.0)) * 0.85); light = vec3(0.70, 0.73, 0.78); v = min(v * 0.94, 1.0) * mix(1.0, 0.42, smoothstep(0.9, 2.2, lamp)); lamp = min(lamp, 0.30); }      // 灯りの枠は、火のすぐそばで白く飛ばないようにする
    else if (mt == 12.0) { mid = vec3(0.29, 0.175, 0.105); light = vec3(0.68, 0.46, 0.27); }
    else if (mt >= 20.0)
    {
        int i = int(mt + 0.5) - 20; mid = uDarkC[i]; light = uLightC[i];
        // よごれ・すり切れ：キャラの鎧や布と同じ、茶色いよごれを入れる
        float wear = smoothstep(0.56, 0.74, f3(P * vec3(9.0, 6.0, 9.0) + 2.0));
        if (mt != 23.0 && mt != 48.0 && mt != 47.0 && mt != 39.0 && mt != 41.0 && mt != 38.0) { mid = mix(mid, uStain * 0.75, wear * 0.45); light = mix(light, uStain * 1.8, wear * 0.30); }
        if (mt == 25.0) { float gr = n3(vec3(P.x * 3.0, P.y * 40.0, P.z * 40.0)); mid *= 0.72 + 0.5 * gr; light *= 0.80 + 0.32 * gr; }
        mid *= 0.90 + 0.20 * tone;
    }
    vec3 col = v < 0.5 ? mix(uShade * (shop ? 0.85 : 0.8), mid, v * 2.0) : mix(mid, light, (v - 0.5) * 2.0);
    if (!shop && FLOOR == 0) col *= 1.0 - 0.55 * clamp(m.w, 0.0, 1.0);
    vec3 warm = uLamp * vec3(1.12, 1.05, 0.92);
    col += (shop ? mix(warm * 0.6, light * warm * 1.5, 0.65) : warm) * lamp * (0.10 + 0.40 * v);
    if (metal) { vec3 r = reflect(rd, nb); float sp = pow(max(dot(r, normalize(vec3(-0.5, 0.7, -0.5))), 0.0), 9.0); col += light * sp * 0.42 * m.y; }
    if (mt == 34.0 || mt == 35.0) { vec3 r = reflect(rd, n); col += vec3(0.75, 0.8, 0.8) * pow(max(dot(r, normalize(vec3(-0.5, 0.7, -0.5))), 0.0), 18.0) * 0.6; }
    if (mt == 42.0 || mt == 43.0 || mt == 30.0) { vec3 r = reflect(rd, nb); col += vec3(0.95, 0.85, 0.80) * pow(max(dot(r, normalize(vec3(-0.45, 0.75, -0.5))), 0.0), 16.0) * 0.32 * m.y; }

    if (!glow && mt != 9.0 && mt != 39.0)
    {
        float f = shop ? 1.9 : 1.0, amt = mt == 24.0 ? 0.25 : skin ? 0.14 : mt == 36.0 || mt == 46.0 ? 0.5 : metal ? 0.45 : 1.0;
        vec3 t1 = (abs(n.y) > 0.6 ? P.xzy : vec3(abs(n.x) > 0.6 ? P.z : P.x, P.y, P.z)) * f;
        float s1 = n3(vec3(t1.x * 9.0 + t1.y * 4.0, t1.y * 46.0 - t1.x * 9.0, 1.0)), s2 = n3(vec3(t1.x * 52.0 + t1.y * 14.0, t1.y * 8.0, 7.0));
        float dark = smoothstep(0.70, 0.86, s1) * 0.55 + smoothstep(0.74, 0.90, s2) * 0.40;
        float pale = smoothstep(0.80, 0.92, n3(vec3(t1.x * 11.0 - t1.y * 5.0, t1.y * 50.0 + t1.x * 12.0, 3.0))) * smoothstep(0.18, 0.55, v);
        col *= 1.0 - dark * 0.50 * close * amt; col += (light * 0.55 + 0.03) * pale * 0.42 * close * amt;
    }
    float wob = f2(px * 0.07) * 7.0, hs = abs(fract((px.x * 0.62 + px.y + wob) / 2.7) - 0.5) * 2.0;
    float hatch = smoothstep(0.55, 0.88, hs) * smoothstep(0.42, 0.12, v) * smoothstep(0.34, 0.56, n2(px * 0.19));
    if (!glow) col = mix(col, uShade * 0.40, hatch * 0.55);

    // もや
    vec2 gc = FLOOR == 0 ? vec2(400.0, 134.0) : FLOOR == 1 ? vec2(268.0, 134.0) : vec2(400.0, 118.0);
    float near = exp(-dot((px - gc) * vec2(0.0062, 0.0105), (px - gc) * vec2(0.0062, 0.0105)));
    float fog = shop ? 0.0 : 1.0 - exp(-max(z - 6.5, 0.0) * (FLOOR == 2 ? 0.022 : 0.052));
    col = mix(col, mix(uMid * 0.70, uGlow * 0.72, near), fog * (FLOOR == 2 ? (mt == 9.0 ? 0.0 : 0.50) : 0.88));
    if (mt == 9.0) col = mix(col, uGlow, smoothstep(0.05, 1.0, m.w) * 0.8);
    if (!shop) col *= 0.84;

    // ペンの線。材質の境目にも引く
    float wd = mix(0.34, 0.74, n2(px * 0.07)) * (shop ? 1.15 : mix(1.1, 0.6, clamp((z - 6.0) / 12.0, 0.0, 1.0)));
    vec2 jig = (vec2(n2(px * 0.17), n2(px * 0.17 + 40.0)) - 0.5) * 0.7, c = px + jig;
    vec4 a = geo(c + vec2(wd, 0)), b = geo(c - vec2(wd, 0)), d = geo(c + vec2(0, wd)), u = geo(c - vec2(0, wd)), k = geo(c);
    float dz = (abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w)) / k.w;
    float dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), conv = (a.x - b.x) + (u.y - d.y);
    float dm = (mat(c + vec2(wd, 0)) != mat(c - vec2(wd, 0)) || mat(c + vec2(0, wd)) != mat(c - vec2(0, wd))) ? 1.0 : 0.0;
    float cut = max(smoothstep(0.010, 0.032, dz), shop ? dm * 0.80 : 0.0), dent = smoothstep(0.24, 0.62, dn) * smoothstep(0.25, -0.15, conv);
    float gap = smoothstep(0.10, 0.42, n2(px * 0.12 + 13.0) + (shop ? 0.34 : 0.20));
    float line = max(cut, dent * 0.8) * gap * (mt == 1.0 ? smoothstep(17.0, 11.0, z) : 1.0);
    float edge = smoothstep(0.30, 0.95, conv) * (1.0 - cut) * smoothstep(0.38, 0.62, n2(px * 0.21 + 3.0)) * (0.35 + v) * (1.0 - fog);
    if (!glow) col = mix(col, light * 1.05 + warm * lamp * 0.35, clamp(edge, 0.0, 1.0) * 0.50);
    if (mt == 10.0) col = mix(uLamp * 1.08, vec3(1.0, 0.88, 0.62), smoothstep(0.35, 0.95, dot(n, -rd)));
    if (mt == 41.0) col = mix(vec3(0.70, 0.33, 0.14), vec3(1.0, 0.80, 0.47), smoothstep(0.10, 0.95, dot(n, -rd))) * (0.92 + 0.25 * brush);
    if (mt == 49.0) col = mix(vec3(0.85, 0.30, 0.10), vec3(1.0, 0.72, 0.36), smoothstep(0.2, 0.9, dot(n, -rd)));
    if (mt == 39.0) col = mix(vec3(0.62, 0.45, 0.16), vec3(0.98, 0.90, 0.62), smoothstep(0.30, 0.95, dot(n, normalize(vec3(-0.3, 0.45, -0.85)))));
    col = mix(col, mix(uShade * 0.30, col * 0.55, fog * 0.85), line * 0.95);

    // 灯りのにじみ
    for (int i = 0; i < 3; i++)
    {
        vec4 l = shopLamp(i); if (l.w < 0.5) continue;      // 0.5 より弱い灯りは、画面の外から当てる光（にじみを描かない）
        vec2 s = vec2(400.0 + l.x / l.z * FOCAL, HORIZON - (l.y - EYE) / l.z * FOCAL); float r = length((px - s) * vec2(1.0, 0.95));
        col += uLamp * l.w * (0.42 * exp(-r * r / 520.0) + 0.15 * exp(-r / 75.0));
    }
    col *= 1.0 + fine * 0.14 + brush * 0.06;
    col *= mix(0.50, 1.0, smoothstep(1.30, 0.50, length((px - vec2(400.0, 215.0)) / vec2(560.0, 360.0))));
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
