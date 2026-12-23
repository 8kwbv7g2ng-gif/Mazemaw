#version 300 es
// 2枚目の工程：shape.glsl の結果に、塗りとペンの線をのせる。
precision highp float;
uniform int uFloor;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLit;
uniform float uPow;      // 奥の光の強さ。0=弱いとき、1=強いとき。ゲームではこの2枚を行き来させて、光をゆらす
uniform vec3 uShade, uMid, uLight, uGlow, uAccent;    // その階の色（暗い所・中間・明るい所・奥の光・差し色）
out vec4 o;

float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }

vec4 geo(vec2 px) { return texture(uGeo, vec2(px.x / 800.0, 1.0 - px.y / 450.0)); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);     // 舞台（800×450）の座標
    vec4 g = geo(px), m = texture(uMat, vec2(px.x / 800.0, 1.0 - px.y / 450.0));
    vec2 lit = texture(uLit, vec2(px.x / 800.0, 1.0 - px.y / 450.0)).xy;
    vec3 n = g.xyz; float z = g.w;
    vec3 rd = normalize(vec3((px.x - 400.0) / 520.0, (150.0 - px.y) / 520.0, 1.0)), P = vec3(0.0, 0.75, 0.0) + rd * z;
    float brush = f2(px * vec2(0.11, 0.17) + n.xy * 3.0) - 0.5, fine = f2(px * 0.9) - 0.5;

    // 明るさ：上からの弱い光＋手前からの弱い光＋奥の光
    float fill = 0.30 * max(n.y * 0.5 + 0.5, 0.0) + 0.34 * max(dot(n, normalize(vec3(-0.45, 0.55, -0.70))), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5) * m.y;
    if (uFloor == 2) fill *= 0.62;                 // 心臓の光を目立たせる
    float v = m.y * (0.08 + fill) + mix(lit.x * 1.15, lit.y * 2.15, uPow) + rim * mix(0.06, 0.42, uPow);
    v += brush * 0.12 + fine * 0.05;
    // 塗りは段にする（にじんだ境目の、ベタ塗り）
    float st = 6.0, q = v * st + brush * 0.7, band = (floor(q) + smoothstep(0.30, 0.70, fract(q))) / st;
    v = clamp(mix(v, band, 0.75), 0.0, 1.0);

    vec3 mid = uMid, light = uLight;
    float mt = m.x, pat = f2(P.xz * 1.3 + P.y * 1.7);
    if (uFloor == 0)
    {
        // こけ：上を向いた所と、下のほうの石に付く
        float moss = smoothstep(0.50, 0.66, pat + max(n.y, 0.0) * 0.12 - P.y * 0.035);
        mid = mix(mid, uAccent, moss * 0.65); light = mix(light, uAccent * 1.9, moss * 0.45);
        if (mt == 4.0) { mid *= 1.08; light *= 1.08; }
    }
    else if (uFloor == 1)
    {
        if (mt == 6.0) { mid = uAccent * 0.62; light = uAccent; v = min(v * 1.45 + 0.02, 1.0); }      // 骨
        else if (mt == 5.5) { mid = mix(mid, uAccent * 0.42, 0.35); }
    }
    else
    {
        if (mt == 7.5) mid = mix(mid, uAccent * 0.7, 0.55);
        if (mt == 8.0) { mid = mix(mid, uAccent, 0.55); light = mix(light, uAccent * 1.7, 0.6); }
        if (mt == 8.5) { mid = mix(mid, uAccent, 0.38); v *= 0.72; }                                  // 手前の柱は、キャラより目立たせない
        if (mt == 9.0) { mid = uAccent; light = mix(uAccent, uGlow, 0.45); v = clamp(mix(0.20, 0.42, uPow) + 0.42 * pow(max(dot(n, -rd), 0.0), 1.6) * m.y + rim * 0.25 + brush * 0.16, 0.0, 1.0); }      // 内側から光る
    }
    vec3 col = v < 0.5 ? mix(uShade, mid, v * 2.0) : mix(mid, light, (v - 0.5) * 2.0);
    col *= 1.0 - 0.45 * clamp(m.w, 0.0, 1.0) * (uFloor == 0 ? 1.0 : 0.0);

    // 影の所に、ペンの斜線を重ねる
    float wob = f2(px * 0.05) * 9.0, hs = abs(fract((px.x * 0.62 + px.y + wob) / 5.2) - 0.5) * 2.0;
    float hatch = smoothstep(0.62, 0.90, hs) * smoothstep(0.42, 0.12, v) * smoothstep(0.35, 0.6, n2(px * 0.16));
    col = mix(col, uShade * 0.55, hatch * 0.42);

    // もや：奥ほど、奥の光の色に近づく
    vec2 gc = uFloor == 0 ? vec2(400.0, 128.0) : uFloor == 1 ? vec2(268.0, 130.0) : vec2(400.0, 118.0);
    float near = exp(-dot((px - gc) * vec2(0.0062, 0.0105), (px - gc) * vec2(0.0062, 0.0105)));
    float fog = 1.0 - exp(-max(z - 6.5, 0.0) * (uFloor == 2 ? 0.022 : 0.052));
    col = mix(col, mix(uMid * 0.85, uGlow * mix(0.80, 1.12, uPow), near), fog * (uFloor == 2 ? (mt == 9.0 ? 0.0 : 0.55) : 0.92));
    col += uGlow * near * (uFloor == 2 ? mix(0.02, 0.13, uPow) : mix(0.04, 0.07, uPow)) * (0.8 + brush);

    // 光の強弱は、まわりの柱や壁にも広く届かせる（中央は「敵の次の行動」の枠に隠れるので、わきでも分かるように）
    float wide = exp(-dot((px - gc) * vec2(0.0024, 0.0046), (px - gc) * vec2(0.0024, 0.0046)));
    col *= mix(uFloor == 2 ? 0.92 : 0.80, uFloor == 2 ? 1.10 : 1.16, uPow);
    col += uGlow * wide * uPow * (0.05 + 0.16 * v) * (0.85 + brush);

    // 3階：心臓の筋と、ぬれた床の照り返し
    if (uFloor == 2)
    {
        if (mt == 9.0) col = mix(col, uGlow * mix(0.86, 1.25, uPow) + 0.06 * uPow, smoothstep(0.05, 1.0, m.w) * 0.85);
        if (mt == 1.0) { vec3 r = reflect(rd, normalize(n + vec3(brush, 0.0, fine) * 0.12)); float sp = pow(max(dot(r, normalize(vec3(0.0, 1.9, 13.0) - P)), 0.0), 14.0); col += uGlow * sp * mix(0.20, 0.55, uPow) * m.y; }
    }

    // ペンの線：奥行きと向きが急に変わる所。太さは場所でゆれる
    float wd = mix(0.45, 1.05, n2(px * 0.055)) * mix(1.15, 0.6, clamp((z - 6.0) / 16.0, 0.0, 1.0));
    vec2 jig = (vec2(n2(px * 0.12), n2(px * 0.12 + 40.0)) - 0.5) * 1.1, c = px + jig;
    vec4 a = geo(c + vec2(wd, 0)), b = geo(c - vec2(wd, 0)), d = geo(c + vec2(0, wd)), e = geo(c - vec2(0, wd));
    vec4 k = geo(c);
    float dz = (abs(a.w + b.w - 2.0 * k.w) + abs(d.w + e.w - 2.0 * k.w)) / k.w;
    float dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, e.xyz));
    float line = max(smoothstep(0.018, 0.055, dz), smoothstep(0.38, 0.85, dn) * 0.75) * smoothstep(0.12, 0.4, n2(px * 0.09 + 13.0) + 0.22);
    vec3 ink = uShade * 0.38;
    col = mix(col, mix(ink, col * 0.55, fog * 0.85), line * 0.92 * (mt == 1.0 ? smoothstep(17.0, 11.0, z) : 1.0));

    col *= 1.0 + fine * 0.10 + brush * 0.10;                                      // 紙のむら
    float vg = smoothstep(1.25, 0.45, length((px - vec2(400.0, 170.0)) / vec2(560.0, 380.0)));
    col *= mix(0.45, 1.0, vg);
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
