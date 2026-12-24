//! {"name":"つかない決着","floor":3,"cam":[1.75,540,130,235],"key":[-1.0,3.4,2.2,0.022],"lamps":[[-1.62,1.75,5.7,0.85,"#cf7f45",1],[1.75,1.75,5.7,0.80,"#cf7f45",1]],"fog":[240,80,0.04],"beams":[[240,-60,238,360,60,150,0.12]],"mark":["#0b0910",0]}
// 刃の跡だらけの、丸い広間
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); vec3 c = p - vec3(0.1, 0, 4.4); vec2 e = vec2(c.x - max(c.x, 0.0) * 0.35, c.z); float r = length(e), an = atan(e.x, e.y), g;
    // 刃の跡：太くて長い傷と、細くて速い傷の2種類
    float cu = 0.0; vec2 u = vec2(an * 3.1, p.y); for (int i = 0; i < 20; i++) { float k = float(i); bool big = i < 7; vec2 o = vec2(mix(-2.6, 2.4, h1(k + 1.0)), mix(0.5, 2.9, h1(k + 9.0))); float a = big ? mix(0.5, 1.0, h1(k + 5.0)) * (i % 2 == 0 ? 1.0 : -1.0) : mix(-0.35, 0.35, h1(k + 5.0)), L = big ? 0.62 : 0.34; vec2 d = vec2(cos(a), sin(a)) * L; float s = seg(u, o - d, o + d), w = max((big ? 0.060 : 0.022) * (1.0 - 0.8 * abs(dot(u - o, d)) / (L * L)), 0.004); cu = max(cu, smoothstep(w, w * 0.3, s) * (big ? 1.0 : 0.7)); if (!big) { s = seg(u, o - d + vec2(0.02, 0.09), o + d + vec2(0.02, 0.09)); cu = max(cu, smoothstep(w, w * 0.3, s) * 0.7); } }
    float w = 3.1 - r - stoneFace(vec2(an * 3.1, p.y), 9.0, g) + cu * 0.09; addG(p.z > 2.6 ? w * 0.8 : 9.0, 2.0, g); if (R.y == 2.0) gMark = cu * 0.92; 
    { float g2, fr = length(c.xz), fa = atan(c.x, c.z), ring = floor(fr / 0.62), cu2 = 0.0; for (int i = 0; i < 8; i++) { float k = float(i) + 30.0; vec2 o = vec2(mix(-1.5, 1.7, h1(k)), mix(-0.9, 1.3, h1(k + 3.0))); float a = h1(k + 7.0) * 3.1; vec2 d = vec2(cos(a), sin(a)) * 0.40; cu2 = max(cu2, smoothstep(0.040, 0.012, seg(c.xz, o - d, o + d))); } float jt = min(abs(fract(fr / 0.62) - 0.5) < 0.0 ? 1.0 : min(fract(fr / 0.62), 1.0 - fract(fr / 0.62)) * 0.62, ring < 1.0 ? 1.0 : abs(fract(fa * (3.0 + ring * 2.0) / 6.2832 * 2.0 + ring * 0.4) - 0.5) * 6.2832 / (6.0 + ring * 4.0) * fr); addG(p.y + 0.05 * smoothstep(0.06, 0.0, jt) + cu2 * 0.04 - gRough * 0.5, 1.0, 1.0 - smoothstep(0.02, 0.07, jt)); if (R.y == 1.0) gMark = cu2 * 0.85; }
    for (int i = 0; i < 2; i++) { vec3 t = p - vec3(i == 0 ? -1.62 : 1.75, 1.52, 6.2); if (!near(t, vec3(0), 0.7)) continue; add(capsule(t, vec3(0, -0.30, 0.45), vec3(0, 0.10, -0.08), 0.030, 0.050), WOOD); vec3 f = t - vec3(0, 0.26, -0.10); add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.4 : f.y, f.z)) - 0.090, FIRE); }
    // 床に刺さった、折れた大剣と小刀
    vec3 s = p - vec3(-0.28, 0.62, 4.3); s.y = -s.y; s.xy = rot(s.xy, 0.22); if (near(s, vec3(0, 0.2, 0), 1.15)) pSword(s, 1.05, 0.105, STEEL, IRON); s = p - vec3(0.42, 0.42, 4.0); s.y = -s.y; s.xy = rot(s.xy, -0.30); if (near(s, vec3(0, 0.1, 0), 0.75)) pSword(s, 0.55, 0.034, SILVER, IRON);
    return R;
}
