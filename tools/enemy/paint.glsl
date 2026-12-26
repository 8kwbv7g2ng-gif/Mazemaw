#version 300 es
// 敵の絵の2枚目の工程：塗りとペンの線をのせる。絵柄はキャラの絵（src/client/art/kiri.webp など）に合わせる：
// 細く途切れる線、深く濃い色、びっしりした細かい傷としわ、ふちの細い光、まわりのうすい光。背景は透明
precision highp float;
uniform int uFloor, uX, uY, uW, uH;
uniform vec2 uRes;
uniform sampler2D uGeo, uMat, uLit;
uniform vec3 uShade, uMid, uLight, uSpot;      // はだの色（影・中間・明るい所・まだら）
uniform vec3 uCloth, uCloth2, uMetal;          // 布（15）・布（17）・鎧（19）の色
uniform vec3 uGlow, uLamp, uMouth, uEye;       // その階の奥の光・灯り、口の中（光る肉も）、目
uniform vec4 uJoint;                           // 部品だけを描くとき：軸と先の場所（絵の中の割合）。ここには、りんかくの線を描かない
uniform float uBig, uThroat;                   // 模様の細かさ（大きな敵は小さい数）、のどの光の強さ
out vec4 o;

const float EYE = 1.10, FOCAL = 520.0, HORIZON = 118.0;      // shape.glsl と同じにする

//#common

vec4 at(sampler2D t, vec2 px) { return texture(t, vec2(px.x / float(uW), 1.0 - px.y / float(uH))); }
/** 材質と部品の番号は、1つの数に詰めてある */
float mat(vec2 px) { return mod(at(uMat, px).x, 32.0); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (float(uW) / uRes.x);
    vec4 g = at(uGeo, px), m = at(uMat, px), lit = at(uLit, px);
    float big = uBig;
    float wd = mix(0.30, 0.62, n2(px * 0.10)); vec2 jig = (vec2(n2(px * 0.21), n2(px * 0.21 + 40.0)) - 0.5) * 0.5;

    // 隠れていたつなぎ目が、動いたときに線で切れて見えないようにする
    vec2 wh = vec2(uW, uH); float ends = min(smoothstep(7.0, 11.0, length(px - uJoint.xy * wh)), smoothstep(7.0, 11.0, length(px - uJoint.zw * wh)));

    if (g.w == 0.0)
    {
        // 体の外：りんかくの線を、少しだけ外へはみ出させる
        float edge = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 0.3927; if (at(uGeo, px + jig + vec2(cos(a), sin(a)) * wd * 0.95).w > 0.0) edge = 0.95; }
        edge *= step(0.5, ends);
        o = vec4(uShade * 0.4 * edge, edge);
        return;
    }

    vec3 n = g.xyz; float z = g.w, mt = mod(m.x, 32.0), ao = m.y;
    vec3 rd = normalize(vec3((px.x + float(uX)) / FOCAL, (HORIZON - px.y - float(uY)) / FOCAL, 1.0)), P = vec3(0.0, EYE, 0.0) + rd * z;
    float fine = f2(px * 1.9) - 0.5, brush = f2(px * vec2(0.22, 0.30) + n.xy * 3.0) - 0.5;
    // 表面の細かいでこぼこ
    float fq = 38.0 * big; vec3 e = vec3(0.007, 0.0, 0.0) / big; float k0 = f3(P * fq), sc = mt == 14.0 ? 0.0 : mt == 11.0 ? 0.35 : mt == 6.0 ? 0.35 : 0.75;
    vec3 nb = normalize(n - vec3(f3((P + e.xyy) * fq) - k0, f3((P + e.yxy) * fq) - k0, f3((P + e.yyx) * fq) - k0) * sc * 1.8);
    float keep = clamp(dot(nb, n), 0.0, 1.0), keyb = max(dot(nb, normalize(vec3(-0.60, 0.72, -0.62))), 0.0);

    // 明るさ
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    float v = ao * (0.10 + 0.20 * (nb.y * 0.5 + 0.5) + 0.16 * max(dot(nb, normalize(vec3(0.5, 0.2, -0.8))), 0.0)) + (lit.x * 0.65 + min(lit.x, keyb) * 0.35) * 0.62 * mix(0.55, 1.0, ao);
    v += brush * 0.10 + fine * 0.08; v *= 1.0 - 0.38 * lit.w; v = mix(v, v * v * (3.0 - 2.0 * v) * 1.08, 0.45);      // 影の側は深く、光の側は明るく
    float st = 6.0, q = v * st + brush * 0.6; v = clamp(mix(v, (floor(q) + smoothstep(0.25, 0.75, fract(q))) / st, 0.45), 0.0, 1.0);

    vec3 sh = uShade, mid = uMid, light = uLight; float blot = f3(P * 7.0 * big), tone = noise(P * 16.0 * big + 8.0);
    if (mt == 13.0)
    {
        mid = mix(mid, uSpot, smoothstep(0.52, 0.70, blot) * 0.65); mid *= 0.86 + 0.28 * tone;
        light = mix(light, uSpot * 1.7, smoothstep(0.55, 0.75, blot) * 0.35);
        // いぼ・しみ
        float wart = smoothstep(0.80, 0.90, noise(P * 44.0 * big + 3.0)); mid = mix(mid, uShade * 1.6, wart * 0.45);
    }
    else if (mt == 6.0) { sh = vec3(0.13, 0.09, 0.08); mid = mix(vec3(0.52, 0.43, 0.31), vec3(0.36, 0.23, 0.14), smoothstep(0.45, 0.72, blot)); light = vec3(0.87, 0.80, 0.65); v = min(v * 1.06 + 0.04, 1.0); if (m.z > 0.4) { mid = vec3(0.62, 0.54, 0.38); v = 0.30 + 0.55 * v; } }      // 骨。歯は、口の暗さの中でも見えるように明るく
    else if (mt == 7.0) { sh = uMouth * vec3(0.10, 0.07, 0.14); mid = uMouth * vec3(0.42, 0.30, 0.36); light = uMouth * 0.95; v *= 0.35 + 0.5 * uThroat; }                                      // 口の中
    else if (mt == 11.0) { v *= 1.0 - 0.5 * m.w; sh = vec3(0.07, 0.07, 0.10); v *= 0.82; mid = mix(vec3(0.27, 0.30, 0.35), vec3(0.42, 0.22, 0.12), smoothstep(0.42, 0.60, f3(P * 26.0 * big + 2.0)) * 0.85); light = vec3(0.76, 0.78, 0.80); }      // さびた鉄
    else if (mt == 12.0) { v *= 1.0 - 0.5 * m.w; sh = vec3(0.10, 0.05, 0.04); mid = vec3(0.42, 0.24, 0.13); light = vec3(0.80, 0.54, 0.31); }          // 革・木
    else if (mt == 15.0 || mt == 17.0) { vec3 c = mt == 15.0 ? uCloth : uCloth2; sh = c * 0.22; mid = mix(c, c * vec3(0.70, 0.66, 0.70), blot); light = c * 1.9 + 0.06; }      // 布
    else if (mt == 19.0) { sh = uMetal * 0.12 + vec3(0.01, 0.01, 0.02); mid = mix(uMetal * 0.62, vec3(0.36, 0.19, 0.11), smoothstep(0.52, 0.68, f3(P * 23.0 * big + 2.0)) * 0.70); light = mix(uMetal * 1.5, vec3(0.85, 0.86, 0.88), 0.45); v *= 1.0 - 0.55 * m.w; }      // 鎧
    else if (mt == 18.0) { sh = uMouth * 0.16; mid = uMouth * 0.60; light = uMouth * 1.05; }      // 光る肉
    else if (mt == 20.0) { sh = uShade; mid = mix(uMid * 0.62, uSpot * 0.8, blot); light = uLight * 0.75; }      // 翼の膜
    else if (mt == 16.0)
    {
        mid = mix(vec3(0.285, 0.265, 0.300), vec3(0.42, 0.27, 0.18), smoothstep(0.55, 0.75, blot) * 0.55); light = vec3(0.66, 0.62, 0.61); sh = vec3(0.075, 0.068, 0.10);      // 石（1階の壁と同じ色）
        float moss = smoothstep(0.50, 0.64, f3(P * 4.2 + 11.0) + max(n.y, 0.0) * 0.12) * smoothstep(0.30, 0.55, noise(P * 24.0)); mid = mix(mid, vec3(0.275, 0.335, 0.235), moss * 0.75); light = mix(light, vec3(0.50, 0.58, 0.40), moss * 0.6);
        v *= 1.0 - 0.75 * m.w;
    }
    // 21〜28＝2026-12-26 に作り直した敵のために足した材質
    if (mt == 21.0) { v *= 1.0 - 0.6 * m.w; sh = vec3(0.09, 0.05, 0.03); mid = mix(vec3(0.46, 0.31, 0.12), vec3(0.24, 0.25, 0.18), smoothstep(0.48, 0.66, f3(P * 17.0 * big + 2.0)) * 0.75); light = vec3(0.97, 0.80, 0.45); }
    else if (mt == 22.0) { sh = uGlow * 0.16; mid = mix(uGlow * 0.42, uMouth * 0.80, clamp(m.z, 0.0, 1.0)); light = mix(uGlow * 1.02, uMouth * 1.25 + 0.10, clamp(m.z, 0.0, 1.0)); v = 0.22 + 0.68 * v; v *= 1.0 - 0.8 * m.w; }
    else if (mt == 23.0) { sh = vec3(0.26, 0.14, 0.09); mid = vec3(0.70, 0.56, 0.38); light = vec3(0.98, 0.91, 0.74); v = 0.16 + 0.80 * v; }
    else if (mt == 24.0) { sh = vec3(0.17, 0.14, 0.19); mid = mix(vec3(0.62, 0.59, 0.63), vec3(0.52, 0.43, 0.42), smoothstep(0.55, 0.78, blot) * 0.6); light = vec3(0.97, 0.95, 0.93); v = min(v * 1.08 + 0.03, 1.0) * (1.0 - 0.75 * m.w); }
    else if (mt == 25.0) { sh = vec3(0.20, 0.12, 0.08); mid = mix(vec3(0.62, 0.50, 0.33), vec3(0.45, 0.31, 0.18), smoothstep(0.50, 0.75, blot) * 0.7); light = vec3(0.92, 0.83, 0.64); v = (0.10 + 0.86 * v) * (1.0 - 0.72 * m.w); }
    else if (mt == 26.0) { sh = vec3(0.10, 0.01, 0.03); mid = mix(vec3(0.46, 0.05, 0.09), vec3(0.30, 0.03, 0.08), blot); light = vec3(0.90, 0.24, 0.24); v *= 1.0 - 0.6 * m.w; }
    else if (mt == 27.0) { sh = vec3(0.025, 0.020, 0.040); mid = vec3(0.085, 0.070, 0.120); light = vec3(0.22, 0.19, 0.29); }
    else if (mt == 28.0) { sh = vec3(0.05, 0.08, 0.06); mid = mix(vec3(0.22, 0.34, 0.17), vec3(0.34, 0.36, 0.16), smoothstep(0.40, 0.70, blot)); light = vec3(0.62, 0.73, 0.40); }
    vec3 col = v < 0.5 ? mix(sh, mid, v * 2.0) : mix(mid, light, (v - 0.5) * 2.0);

    // 灯りと奥の光（その階の色が、体にのる）
    col += uLamp * lit.z * keep * (0.10 + 0.45 * v) * (uFloor == 0 ? 0.75 : 1.6);
    col += uGlow * lit.y * (0.10 + 0.55 * rim) * mix(0.5, 1.0, ao);

    // 真ちゅう・ガラス・ろうなどの、つや
    if (mt == 21.0 || mt == 22.0 || mt == 26.0 || mt == 23.0 || mt == 24.0) { float sp = max(dot(reflect(rd, normalize(mix(n, nb, 0.25))), normalize(vec3(-0.60, 0.72, -0.62))), 0.0), wet = mt == 26.0 || mt == 22.0 ? 0.85 : mt == 21.0 ? 0.55 : 0.22; col += vec3(1.0, 0.95, 0.90) * pow(sp, mt == 26.0 || mt == 22.0 ? 26.0 : 12.0) * wet * smoothstep(0.0, 0.25, lit.x); }

    // 細かい傷としわ：面に沿った短い線
    if (mt != 14.0 && mt != 7.0 && mt != 10.0 && mt != 18.0 && mt != 22.0 && mt != 23.0 && mt != 26.0)
    {
        vec3 t1 = (abs(n.y) > 0.6 ? P.xzy : vec3(abs(n.x) > 0.6 ? P.z : P.x, P.y, P.z)) * 4.2 * big;
        float s1 = noise(vec3(t1.x * 9.0 + t1.y * 4.0, t1.y * 46.0 - t1.x * 9.0, 1.0)), s2 = noise(vec3(t1.x * 52.0 + t1.y * 14.0, t1.y * 8.0, 7.0));
        col *= 1.0 - (smoothstep(0.70, 0.86, s1) * 0.55 + smoothstep(0.74, 0.90, s2) * 0.40) * 0.45;
        col += light * smoothstep(0.80, 0.92, noise(vec3(t1.x * 11.0 - t1.y * 5.0, t1.y * 50.0 + t1.x * 12.0, 3.0))) * smoothstep(0.20, 0.55, v) * 0.18;
        if (mt == 6.0 || mt == 16.0) col = mix(col, sh * 0.6, crack(P * 7.0 * big + 5.0, 0.030) * smoothstep(0.42, 0.60, noise(P * 5.0 + 20.0)) * 0.8);
        // 影の所の斜線
        float hs = abs(fract((px.x * 0.62 + px.y + f2(px * 0.09) * 6.0) / 2.1) - 0.5) * 2.0;
        col = mix(col, sh * 0.5, smoothstep(0.55, 0.88, hs) * smoothstep(0.44, 0.16, v) * smoothstep(0.30, 0.55, n2(px * 0.23)) * 0.50);
    }

    // ペンの線：部品の切れ目と、へこんだ角。出っぱった角には細い光
    vec2 c = px + jig; vec4 a = at(uGeo, c + vec2(wd, 0)), b = at(uGeo, c - vec2(wd, 0)), d = at(uGeo, c + vec2(0, wd)), u = at(uGeo, c - vec2(0, wd));
    float ma = mat(c + vec2(wd, 0)), mb = mat(c - vec2(wd, 0)), md = mat(c + vec2(0, wd)), mu = mat(c - vec2(0, wd));
    float out1 = min(min(a.w, b.w), min(d.w, u.w)) == 0.0 ? ends : 0.0;
    float dz = max(abs(a.w - b.w), abs(d.w - u.w)), dn = max(1.0 - dot(a.xyz, b.xyz), 1.0 - dot(d.xyz, u.xyz)), conv = (a.x - b.x) + (u.y - d.y);
    float cut = smoothstep(0.030, 0.075, dz) * ends, seam = (ma != mb || md != mu) ? 0.85 : 0.0, dent = smoothstep(0.22, 0.60, dn) * smoothstep(0.30, -0.15, conv);
    float gap = smoothstep(0.08, 0.40, n2(px * 0.17 + 13.0) + 0.22), line = max(max(out1, max(cut, seam) * mix(0.75, 1.0, gap)), dent * 0.75 * gap);
    float shine = smoothstep(0.30, 0.95, conv) * (1.0 - cut) * smoothstep(0.35, 0.60, n2(px * 0.30 + 3.0)) * (0.35 + v);
    if (mt != 14.0) col = mix(col, light * 1.05 + uGlow * lit.y * 0.3, clamp(shine, 0.0, 1.0) * 0.50);

    // ふちの光：奥の光が当たる側の輪郭の、すぐ内がわ
    float inner = 0.0; for (int i = 0; i < 12; i++) { float w = float(i) * 0.5236; inner += at(uGeo, px + vec2(cos(w), sin(w)) * 2.3).w == 0.0 ? 1.0 : 0.0; }
    inner *= ends;
    if (mt != 7.0) col = mix(col, uGlow * 1.05, smoothstep(0.0, 4.0, inner) * smoothstep(0.03, 0.35, lit.y) * 0.85 * (1.0 - lit.w * 0.7));
    if (mt != 7.0) col += uLamp * smoothstep(0.0, 4.0, inner) * smoothstep(0.10, 0.45, lit.z) * 0.55 * (1.0 - lit.w * 0.7);

    col = mix(col, uShade * 0.28, line * 0.94);

    // 目：暗い中で光る。印が 1.5 より大きい所は、ひとみの無い光
    if (mt == 14.0)
    {
        float r = m.z > 1.5 ? 0.6 + 0.4 * dot(n, -rd) : m.z; col = mix(uEye * vec3(0.52, 0.50, 0.42), uEye * 1.06, smoothstep(0.35, 0.95, r)); col = mix(col, vec3(1.0, 0.98, 0.90), smoothstep(0.80, 0.95, r) * (m.z > 1.5 ? 0.65 : 0.40));
        if (m.z < 1.5) { col = mix(col, uShade * 0.25, smoothstep(0.945, 0.960, r)); col = mix(col, uMouth * 0.55, m.w * 0.75); col *= mix(0.75, 1.0, ao); col = mix(col, uShade * 0.28, max(out1, max(cut, seam)) * 0.9); }
    }
    else
    {
        // 目の光が、まわりに少しにじむ
        float ey = 0.0; for (int i = 0; i < 10; i++) { float w = float(i) * 0.6283; vec2 d = vec2(cos(w), sin(w)); ey += (mat(px + d * 1.6) == 14.0 ? 0.6 : 0.0) + (mat(px + d * 3.2) == 14.0 ? 0.4 : 0.0); }
        col += uEye * ey * 0.034;
    }
    if (mt == 7.0) col += uMouth * uThroat * smoothstep(0.08, 0.90, m.z) * (0.70 + 0.5 * f3(P * 8.0));
    if (mt == 18.0) col = mix(col, mix(uMouth * 1.05, vec3(1.0, 0.86, 0.80), smoothstep(0.55, 0.95, f3(P * 14.0))), 0.35 + 0.55 * clamp(m.z, 0.0, 1.0)) * mix(0.8, 1.0, ao);
    if (mt == 10.0) col = mix(uLamp * 1.05, vec3(1.0, 0.86, 0.62), smoothstep(0.35, 0.95, dot(n, -rd)));

    col *= 1.0 + fine * 0.14 + brush * 0.06;                                          // 紙のむら
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
