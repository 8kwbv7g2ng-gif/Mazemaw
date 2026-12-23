#version 300 es
// 2枚目の工程：shape.glsl の結果に、塗りとペンの線をのせる。
// 絵柄はキャラの絵（src/client/art/kiri.webp など）に合わせる：細く途切れる線、びっしりした細かい傷と斜線、
// 深く濃い色、角に細い光の線、革・真ちゅう・さびの茶色。
precision highp float;
uniform int uFloor;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLit;
uniform float uPow;      // 奥の光の強さ。0=弱いとき、1=強いとき。ゲームではこの2枚を行き来させて、光をゆらす
uniform vec3 uShade, uMid, uLight, uGlow, uAccent, uStain, uLamp;    // その階の色（暗い所・中間・明るい所・奥の光・差し色・さびや汚れ・灯り）
out vec4 o;

const float EYE = 1.10, FOCAL = 520.0, HORIZON = 118.0;      // shape.glsl と同じにする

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
/** ひび：もようの境目だけを、細い線にする */
float crack(vec3 p, float w) { return 1.0 - smoothstep(0.0, w, abs(f3(p) - 0.5)); }

vec4 geo(vec2 px) { return texture(uGeo, vec2(px.x / 800.0, 1.0 - px.y / 450.0)); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);     // 舞台（800×450）の座標
    vec4 g = geo(px), m = texture(uMat, vec2(px.x / 800.0, 1.0 - px.y / 450.0));
    vec3 lit = texture(uLit, vec2(px.x / 800.0, 1.0 - px.y / 450.0)).xyz;
    vec3 n = g.xyz; float z = g.w, mt = m.x;
    vec3 rd = normalize(vec3((px.x - 400.0) / FOCAL, (HORIZON - px.y) / FOCAL, 1.0)), P = vec3(0.0, EYE, 0.0) + rd * z;
    float close = clamp(1.15 - (z - 5.0) / 13.0, 0.0, 1.0);                         // 近いほど1。細かい描き込みは、奥では消す（ちらつくため）
    float fine = f2(px * 1.3) - 0.5, brush = f2(px * vec2(0.16, 0.24) + n.xy * 3.0) - 0.5;
    bool made = mt >= 10.0;                                                          // 人の作った物（灯り・剣）

    // 表面の細かいでこぼこ。キャラの布や鎧と同じくらいの細かさにする
    vec3 e = vec3(0.02, 0.0, 0.0); float k0 = f3(P * 13.0), sc = made ? 0.12 : 0.55 * close;
    vec3 bump = vec3(f3((P + e.xyy) * 13.0) - k0, f3((P + e.yxy) * 13.0) - k0, f3((P + e.yyx) * 13.0) - k0);
    vec3 nb = normalize(n - bump * sc * 2.2);
    float keep = dot(nb, n);

    // 明るさ：上からの弱い光＋手前からの弱い光＋奥の光＋灯り
    float fill = 0.30 * max(nb.y * 0.5 + 0.5, 0.0) + 0.40 * max(dot(nb, normalize(vec3(-0.45, 0.55, -0.70))), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5) * m.y;
    if (uFloor == 2) fill *= 0.70;                 // 心臓の光を目立たせる
    float v = m.y * (0.06 + fill) + mix(lit.x * 1.15, lit.y * 2.0, uPow) * keep + rim * mix(0.06, 0.40, uPow);
    float lamp = lit.z * mix(0.85, 1.18, uPow) * keep;
    v += lamp * 0.30 + brush * 0.07 + fine * 0.07;
    // 塗りの段は、うっすらだけ残す（キャラの塗りはなめらかで、線と傷で描き込んである）
    float st = 7.0, q = v * st + brush * 0.6, band = (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st;
    v = clamp(mix(v, band, 0.40), 0.0, 1.0);

    vec3 mid = uMid, light = uLight;
    float pat = f3(P * 1.5), tone = n3(P * vec3(2.3, 3.1, 2.3) + 8.0);
    // さび・土の汚れ：キャラの革や真ちゅうに近い茶色を、壁や床にも混ぜる
    float stain = smoothstep(0.52, 0.74, f3(P * vec3(2.6, 0.9, 2.6) + 3.0)) * (0.55 + 0.45 * n3(P * 9.0));
    if (uFloor == 0)
    {
        mid = mix(mid, uStain, stain * 0.55); light = mix(light, uStain * 2.0, stain * 0.35);
        // こけ：上を向いた所と、下のほうの石に付く
        float moss = smoothstep(0.50, 0.62, pat + max(n.y, 0.0) * 0.10 - P.y * 0.04) * smoothstep(0.30, 0.55, n3(P * 11.0));
        mid = mix(mid, uAccent, moss * 0.70); light = mix(light, uAccent * 1.9, moss * 0.50);
        mid *= 0.88 + 0.24 * tone; light *= 0.92 + 0.16 * tone;
    }
    else if (uFloor == 1)
    {
        if (mt == 6.0)
        {
            mid = mix(uAccent * 0.55, uStain, 0.25 + stain * 0.5); light = mix(uAccent, uStain * 2.2, stain * 0.35);      // 骨
            v = min(v * 1.32 + 0.02, 1.0);
        }
        else { mid = mix(mid, uStain, 0.25 + stain * 0.4); if (mt == 5.5) mid = mix(mid, uAccent * 0.40, 0.35); }
    }
    else
    {
        if (mt == 7.5) mid = mix(mid, uAccent * 0.7, 0.55);
        if (mt == 8.0) { mid = mix(mid, uAccent, 0.50) * (0.80 + 0.35 * tone); light = mix(light, uAccent * 1.45, 0.6); v *= 0.80; }      // 血管。キャラの真後ろを通るので、鮮やかにしすぎない
        if (mt == 8.5) { mid = mix(mid, uAccent, 0.42); v *= 0.80; }                                  // 手前の柱は、キャラより目立たせない
        if (mt < 9.0) mid = mix(mid, uStain, stain * 0.45);
        if (mt == 9.0) { mid = uAccent; light = mix(uAccent, uGlow, 0.45); v = clamp(mix(0.20, 0.40, uPow) + 0.42 * pow(max(dot(nb, -rd), 0.0), 1.6) * m.y + rim * 0.25 + brush * 0.12, 0.0, 1.0); }      // 内側から光る
    }
    if (mt == 11.0) { mid = mix(vec3(0.30, 0.32, 0.36), uStain * 1.1, smoothstep(0.42, 0.62, f3(P * 21.0))); light = vec3(0.74, 0.76, 0.78); v = min(v * 1.10 + 0.03, 1.0) * (lamp > 0.8 ? 0.45 : 1.0); lamp = min(lamp, 0.35); }      // さびた鉄。灯りの枠は、火のすぐそばで白く飛ばないように抑える
    if (mt == 12.0) { mid = vec3(0.32, 0.19, 0.11); light = vec3(0.72, 0.49, 0.29); }                                                     // 革・木
    vec3 col = v < 0.5 ? mix(uShade, mid, v * 2.0) : mix(mid, light, (v - 0.5) * 2.0);
    if (uFloor == 0) col *= 1.0 - 0.55 * clamp(m.w, 0.0, 1.0);
    col += uLamp * lamp * (0.13 + 0.36 * v);                                          // 灯りの、暖かい色

    // 細かい傷：短い線を、暗い線と明るい線でびっしり入れる（面の向きに沿わせる）
    if (!made && mt != 9.0)
    {
        vec3 t1 = abs(n.y) > 0.6 ? P.xzy : vec3(abs(n.x) > 0.6 ? P.z : P.x, P.y, P.z);
        float s1 = n3(vec3(t1.x * 9.0 + t1.y * 4.0, t1.y * 46.0 - t1.x * 9.0, 1.0)), s2 = n3(vec3(t1.x * 52.0 + t1.y * 14.0, t1.y * 8.0, 7.0));
        float dark = smoothstep(0.70, 0.86, s1) * 0.55 + smoothstep(0.74, 0.90, s2) * 0.40;
        float pale = smoothstep(0.80, 0.92, n3(vec3(t1.x * 11.0 - t1.y * 5.0, t1.y * 50.0 + t1.x * 12.0, 3.0))) * smoothstep(0.18, 0.55, v);
        col *= 1.0 - dark * 0.55 * close;
        col += (light * 0.55 + 0.03) * pale * 0.50 * close;
        // ひび
        float cr = crack(P * (uFloor == 0 ? 1.7 : 1.3) + 5.0, 0.012 + 0.004 * z * 0.2) * smoothstep(0.42, 0.60, n3(P * 1.1 + 20.0));
        col = mix(col, uShade * 0.35, cr * 0.80 * close * (uFloor == 2 ? 0.6 : 1.0));
    }

    // 影の所に、ペンの斜線を重ねる（細く、密に）
    float wob = f2(px * 0.07) * 7.0, hs = abs(fract((px.x * 0.62 + px.y + wob) / 2.7) - 0.5) * 2.0;
    float hatch = smoothstep(0.55, 0.88, hs) * smoothstep(0.46, 0.14, v) * smoothstep(0.34, 0.56, n2(px * 0.19));
    if (!made) col = mix(col, uShade * 0.45, hatch * 0.50);

    // もや：奥ほど、奥の光の色に近づく
    vec2 gc = uFloor == 0 ? vec2(400.0, 104.0) : uFloor == 1 ? vec2(268.0, 104.0) : vec2(400.0, 88.0);
    float near = exp(-dot((px - gc) * vec2(0.0062, 0.0105), (px - gc) * vec2(0.0062, 0.0105)));
    float fog = 1.0 - exp(-max(z - 7.5, 0.0) * (uFloor == 2 ? 0.022 : 0.052));
    col = mix(col, mix(uMid * 0.85, uGlow * mix(0.78, 1.04, uPow), near), fog * (uFloor == 2 ? (mt == 9.0 ? 0.0 : 0.50) : 0.90));
    col += uGlow * near * (uFloor == 2 ? mix(0.02, 0.12, uPow) : mix(0.03, 0.06, uPow)) * (0.8 + brush);
    // 光の強弱は、まわりの柱や壁にも広く届かせる（中央は「敵の次の行動」の枠に隠れるので、わきでも分かるように）
    float wide = exp(-dot((px - gc) * vec2(0.0024, 0.0046), (px - gc) * vec2(0.0024, 0.0046)));
    col *= mix(uFloor == 2 ? 0.94 : 0.86, uFloor == 2 ? 1.10 : 1.12, uPow);
    col += uGlow * wide * uPow * (0.03 + (uFloor == 2 ? 0.09 : 0.15) * v) * (0.85 + brush);

    // 3階：心臓の筋と、ぬれた床の照り返し
    if (uFloor == 2)
    {
        if (mt == 9.0) col = mix(col, uGlow * mix(0.86, 1.22, uPow) + 0.05 * uPow, smoothstep(0.05, 1.0, m.w) * 0.85);
        if (mt == 1.0) { vec3 r = reflect(rd, normalize(nb + vec3(brush, 0.0, fine) * 0.12)); float sp = pow(max(dot(r, normalize(vec3(0.0, 1.9, 13.0) - P)), 0.0), 14.0); col += uGlow * sp * mix(0.18, 0.46, uPow) * m.y; }
    }

    // ペンの線：物の切れ目と、へこんだ角。細く、ところどころ途切れる。出っぱった角には、逆に細い光の線を入れる（キャラのふちと同じ）
    float wd = mix(0.26, 0.58, n2(px * 0.07)) * mix(1.1, 0.6, clamp((z - 6.0) / 12.0, 0.0, 1.0));
    vec2 jig = (vec2(n2(px * 0.17), n2(px * 0.17 + 40.0)) - 0.5) * 0.7, c = px + jig;
    vec4 a = geo(c + vec2(wd, 0)), b = geo(c - vec2(wd, 0)), d = geo(c + vec2(0, wd)), u = geo(c - vec2(0, wd)), k = geo(c);
    float dz = (abs(a.w + b.w - 2.0 * k.w) + abs(d.w + u.w - 2.0 * k.w)) / k.w;
    float dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz));
    float conv = (a.x - b.x) + (u.y - d.y);                                           // ＋なら出っぱった角
    float cut = smoothstep(0.016, 0.05, dz), dent = smoothstep(0.24, 0.62, dn) * smoothstep(0.25, -0.15, conv);
    float gap = smoothstep(0.10, 0.42, n2(px * 0.12 + 13.0) + 0.20);
    float line = max(cut, dent * 0.8) * gap * (mt == 1.0 ? smoothstep(17.0, 11.0, z) : 1.0);
    vec3 ink = uShade * 0.30;
    float edge = smoothstep(0.30, 0.95, conv) * (1.0 - cut) * smoothstep(0.38, 0.62, n2(px * 0.21 + 3.0)) * (0.35 + v) * (1.0 - fog);
    if (mt != 10.0) col = mix(col, light * 1.05 + uLamp * lamp * 0.35, clamp(edge, 0.0, 1.0) * 0.55);
    col = mix(col, mix(ink, col * 0.55, fog * 0.85), line * 0.94);

    // 灯りの火と、まわりのにじみ
    if (mt == 10.0) col = mix(uLamp * 1.05, vec3(1.0, 0.86, 0.62), smoothstep(0.35, 0.95, dot(n, -rd))) * mix(0.90, 1.08, uPow);
    for (int i = 0; i < 2; i++)
    {
        vec3 lp = uFloor == 0 ? vec3(i == 0 ? -4.02 : 4.02, 1.66, 6.95) : uFloor == 1 ? vec3(-3.95, 1.34, 6.9) : vec3(-3.75, 0.22, 6.5);
        if (uFloor != 0 && i == 1) break;
        vec2 s = vec2(400.0 + lp.x / lp.z * FOCAL, HORIZON - (lp.y - EYE) / lp.z * FOCAL);
        float r = length((px - s) * vec2(1.0, 0.9));
        col += uLamp * (0.30 * exp(-r * r / 260.0) + 0.13 * exp(-r / 38.0)) * mix(0.75, 1.15, uPow);
    }

    col *= 1.0 + fine * 0.14 + brush * 0.06;                                      // 紙のむら
    float vg = smoothstep(1.25, 0.45, length((px - vec2(400.0, 170.0)) / vec2(560.0, 380.0)));
    col *= mix(0.45, 1.0, vg);
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
