//! {"name":"たどってきた傷","floor":3,"cam":[1.50,540,205,235],"key":[-1.0,3.0,1.8,0.060],"lamps":[[-0.72,0.85,3.3,0.55,"#cf7f45",0],[0.3,1.6,5.0,0.40,"#a8aed0",0]],"fog":[240,180,0.03],"mark":["#b8b0b0",0]}
// 大剣の深い傷が続く通路の、つきあたり
float gash(vec2 u, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(u - a, d) / dot(d, d), 0.0, 1.0); return smoothstep(0.0, 1.0, (w * sin(t * 3.1416) + 0.004 - length(u - a - d * t) + 0.012 * (noise(vec3(u * 14.0, 1.0)) - 0.5)) / (w * 0.7 + 0.004)); }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.95, 0.44); floorStone(p); float g, c = 0.0; vec2 u = p.xy;
    // つきあたりの壁：大きなばってんと、たくさんの深い傷
    c = max(gash(u, vec2(-0.95, 2.55), vec2(0.85, 0.75), 0.095), gash(u, vec2(0.95, 2.45), vec2(-0.55, 0.60), 0.085)); c = max(c, max(gash(u, vec2(-1.25, 1.55), vec2(-0.45, 0.85), 0.055), gash(u, vec2(0.35, 2.85), vec2(1.25, 2.05), 0.060))); add(1e2, 2.0); float d = 5.6 - p.z - stoneFace(p.xy, 9.0, g) + c * 0.24; addG(d * 0.7, 2.0, g * (1.0 - c)); if (R.y == 2.0) gMark = c * smoothstep(0.65, 0.2, c) * 0.7;
    // 左右の壁：奥へ続く、横の長い傷
    for (int s = 0; s < 2; s++) { float sg = s == 0 ? -1.0 : 1.0; vec2 w = vec2(p.z, p.y); float y = s == 0 ? 1.25 : 1.05, e = max(gash(w, vec2(1.5, y - 0.15), vec2(4.9, y + 0.35), 0.085), gash(w, vec2(2.4, y + 0.75), vec2(4.6, y + 0.45), 0.060)); e = max(e, gash(w, vec2(3.4, y + 1.1), vec2(5.3, y - 0.35), 0.060)); float g2, X = s == 0 ? 1.45 : 1.65, f = X - sg * p.x - stoneFace(p.zy + 0.4, 5.0 + sg, g2) + e * 0.22; if (f * 0.7 < R.x) { addG(f * 0.7, 2.0, g2 * (1.0 - e)); gMark = e * smoothstep(0.65, 0.2, e) * 0.7; } }
    // 根もとに落ちた石のかけらと、大剣のかけら
    rubble(p, vec3(0.2, 0, 5.15), 0.75, 0.32, 2.0); for (int i = 0; i < 8; i++) { float k = float(i); vec3 o = p - vec3(mix(-1.0, 1.2, h1(k)), 0.05, mix(3.2, 4.7, h1(k + 5.0))); add(rbox(rotY(o, k), vec3(0.05 + 0.05 * h1(k), 0.04, 0.05), 0.015) - gRough * 0.4, 3.0); }
    vec3 b = p - vec3(-0.12, 0.07, 3.85); b.xz = rot(b.xz, 0.6); add(max(box(b, vec3(0.24, 0.012, 0.10)) - 0.004, abs(b.x + b.z * 0.8) - 0.22), STEEL);
    add(capsule(p, vec3(-0.72, 0.03, 3.35), vec3(-0.55, 0.05, 3.62), 0.030, 0.045), WOOD); add(length((p - vec3(-0.76, 0.10, 3.30)) * vec3(1.0, 0.7, 1.0)) - 0.065, FIRE);
    return R;
}
