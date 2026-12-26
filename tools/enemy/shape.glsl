#version 300 es
// 敵の絵の1枚目の工程：敵の立体を光線で調べて、向き・奥行き・材質・陰・光を書き出す（色と線は paint.glsl）。
// 目の位置は背景（tools/backdrop/shape.glsl）と同じ。敵は、6m 先の床（舞台の y=213）に立つ。単位はだいたい1メートル
precision highp float;
uniform int uFloor;      // 0=石の回廊 1=あばらの通路 2=心臓の間（光の向きが変わる）
uniform int uX, uY, uW, uH;      // 絵の枠。左の端（敵のまん中から）、上の端（舞台の y）、幅、高さ
uniform float uTurn, uSize;      // 敵の向き（自分のキャラのほうへ何ラジアンか）と、大きさ
uniform vec3 uAt;                // 敵の立つ場所（z は 6 からのずれ）
uniform int uWide;               // 1＝ボスのような大きな敵。調べる範囲を広くする
uniform vec2 uRes;
layout(location = 0) out vec4 oGeo;    // 向き xyz、奥行き（光線の長さ。何も無い所は 0）
layout(location = 1) out vec4 oMat;    // 材質＋32×（部品の番号＋1）、陰、目やのどの印、しわ・目地
layout(location = 2) out vec4 oLit;    // x=手前からの光（影つき）、y=奥の光、z=たいまつ・ランタン、w=床に近いほど1
// 材質：6=骨・角・つめ・歯 7=口の中 10=火 11=鉄 12=革・木 13=はだ 14=目 15・17=布 16=石 18=光る肉 19=鎧 20=翼の膜 21=真ちゅう・金 22=ガラス・氷 23=ろう 24=白い焼き物 25=紙 26=ぬれた血 27=影 28=苔

const float EYE = 1.10, FOCAL = 520.0, HORIZON = 118.0, Z = 6.0;

//#common
//#parts

//#creature

vec2 scene(vec3 w)
{
    vec3 p = turn(w - uAt - vec3(0.0, 0.0, Z), uTurn) / uSize;
    begin(); creature(p);
    float bump = (noise(p * 34.0) - 0.5) * 0.006 + (noise(p * 15.0) - 0.5) * 0.010;
    if (S - bump < R.x) { R = vec2(S - bump, sMat); rP = sP; rMark = sMark; rGroove = sGroove; }
    R.x *= uSize;
    return R;
}
float around(vec3 p) { return uWide == 1 ? box(p - uAt - vec3(0.0, 1.30, Z), vec3(2.55, 1.48, 1.75)) : box(p - uAt - vec3(0.0, 0.95, Z), vec3(1.75, 1.10, 1.45)); }
float dist(vec3 p) { float b = around(p); return b > 0.10 ? b : scene(p).x; }

float shadow(vec3 p, vec3 L, float far)
{
    float sh = 1.0, s = 0.03;
    for (int i = 0; i < 32; i++) { float d = dist(p + L * s); sh = min(sh, 9.0 * d / s + 0.1); s += clamp(d, 0.02, 0.2); if (s > far || sh < 0.02) break; }
    return clamp(sh, 0.0, 1.0);
}

/** たいまつ・ランタンの場所（敵のまん中から。背景の lampPos から、敵の立つ x=2.5 を引いたもの） */
vec3 lampAt() { return uFloor == 0 ? vec3(1.55, 1.60, Z + 0.55) : uFloor == 1 ? vec3(-3.2, 1.60, Z - 0.5) : vec3(-3.2, 0.9, Z - 0.3); }
/** 奥の光の向き */
vec3 glowDir() { return normalize(uFloor == 0 ? vec3(-0.75, 0.75, 1.0) : uFloor == 1 ? vec3(-1.0, 0.55, 0.8) : vec3(-0.80, 0.85, 1.0)); }

void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (float(uW) / uRes.x) + vec2(uX, uY);
    vec3 ro = vec3(0.0, EYE, 0.0), rd = normalize(vec3(px.x / FOCAL, (HORIZON - px.y) / FOCAL, 1.0));
    oGeo = oMat = oLit = vec4(0.0);
    float t = uWide == 1 ? 3.3 : 3.8, d = 1.0; vec2 h;
    for (int i = 0; i < 190; i++) { vec3 p = ro + rd * t; float b = around(p); if (b > 0.10) { t += b; } else { h = scene(p); d = h.x; if (d < 0.0009) break; t += d * 0.62; } if (t > 10.0) break; }
    if (t > 10.0 || d > 0.006) return;
    vec3 p = ro + rd * t; h = scene(p); float groove = rGroove, mark = rMark, part = rP;
    vec3 n = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 e = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1, 1, 1); n += e * scene(p + e * 0.0016).x; }
    n = normalize(n);
    float ao = 0.0, k = 1.0; for (int i = 1; i < 6; i++) { float s = 0.022 * float(i); ao += (s - dist(p + n * s)) * k; k *= 0.72; }
    ao = clamp(1.0 - ao * 5.0, 0.0, 1.0);
    vec3 K = normalize(vec3(-0.60, 0.72, -0.62)), G = glowDir(), L = lampAt() - p; float ld = length(L); L /= ld;
    float key = max(dot(n, K), 0.0) * shadow(p + n * 0.01, K, 1.6), back = max(dot(n, G), 0.0) * shadow(p + n * 0.01, G, 1.6);
    float lamp = max(dot(n, L), 0.0) * shadow(p + n * 0.01, L, min(ld, 1.6)) / (0.35 + ld * ld * 0.55);
    oGeo = vec4(n, t); oMat = vec4(h.y + 32.0 * (part + 1.0), ao, mark, groove); oLit = vec4(key, back, lamp, smoothstep(0.45, 0.0, p.y));
}
