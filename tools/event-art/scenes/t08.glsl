//! {"name":"兄弟子の意地","floor":3,"cam":[1.75,560,110,235],"key":[-1.9,4.6,3.0,0.024],"lamps":[[-1.25,0.95,6.2,0.45,"#cf7f45",1],[1.40,0.95,6.2,0.45,"#cf7f45",1]],"fog":[240,60,0.04],"mark":["#0a0910",0],"beams":[[90,-50,235,340,34,120,0.12]]}
// 古い道場に似た石の間。床に、二人分のすり減った足の跡
float foot(vec2 u) { float d = min(ellipse(u - vec2(0, 0.055), vec2(0.052, 0.075)), ellipse(u + vec2(0.0, 0.085), vec2(0.040, 0.050))); d = min(d, ellipse(u - vec2(-0.012, -0.02), vec2(0.030, 0.09))); for (int i = 0; i < 5; i++) { float k = float(i) - 1.8; d = min(d, length(u - vec2(k * 0.024, 0.150 - 0.010 * k * k * 0.6)) - 0.012); } return d; }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.2, 0.58);
    // 大きな石板の床。足の跡は、くぼんでいる
    vec2 u = p.xz - vec2(0.04, 3.70), t = fract(p.xz / 1.15 + 0.25) - 0.5; float ed = (0.5 - max(abs(t.x), abs(t.y))) * 1.15, m = 1.0; for (int i = 0; i < 2; i++) { float s = i == 0 ? -1.0 : 1.0; vec2 q = u - vec2(s * 0.62, 0.0); q = rot(q, s * 1.35); m = min(m, min(foot((q - vec2(-0.21, 0.12)) / 1.9), foot((rot(q - vec2(0.23, -0.14), -0.45)) / 1.9)) * 1.9); }
    float dn = smoothstep(0.03, -0.03, m); addG(p.y + 0.06 * smoothstep(0.05, 0.0, ed) + 0.030 * dn - gRough * 0.35, 1.0, 1.0 - smoothstep(0.02, 0.06, ed)); if (R.y == 1.0) gMark = dn * 0.62;
    wallStone(p, 7.2); for (int i = 0; i < 3; i++) columnStone(p - vec3(-2.6 + 2.65 * float(i) + (i == 1 ? 9.0 : 0.0), 0, 6.6), 0.30); columnStone(p - vec3(2.75, 0, 6.6), 0.30);
    // 正面：掛け軸のような布と、木剣かけ、2つの灯り
    vec3 b = p - vec3(0.08, 3.05, 6.95); float f = flag(b, 0.42, 1.65); if (f < R.x) { add(f, LINEN); vec2 c = b.xy - vec2(0, -0.78); float an = atan(c.y, c.x), r = length(c); gMark = max(smoothstep(0.055, 0.025, abs(r - 0.24 - 0.012 * sin(an * 3.0)) + 0.10 * smoothstep(2.6, 3.1, abs(an - 0.4))), smoothstep(0.03, 0.01, seg(c, vec2(-0.05, -0.42), vec2(0.03, -0.62)))); } add(capsule(b, vec3(-0.52, 0.01, 0), vec3(0.52, 0.01, 0), 0.028, 0.028), DARKWOOD);
    vec3 k = p - vec3(0.08, 0, 6.75); add(rbox(k - vec3(0, 0.12, 0), vec3(0.85, 0.12, 0.26), 0.03) - gRough, 3.0); vec3 ks = vec3(abs(k.x) - 0.55, k.y, k.z); add(rbox(ks - vec3(0, 0.62, 0), vec3(0.035, 0.40, 0.05), 0.01), DARKWOOD); for (int i = 0; i < 3; i++) add(capsule(k, vec3(-0.78, 0.48 + 0.22 * float(i), -0.09), vec3(0.78, 0.50 + 0.22 * float(i), -0.09), 0.026, 0.020), M(5.0, 0.74, 0.54, 0.33));
    for (int i = 0; i < 2; i++) { vec3 c = p - vec3(i == 0 ? -1.25 : 1.40, 0, 6.35); if (!near(c, vec3(0, 0.45, 0), 0.75)) continue; add(rbox(c - vec3(0, 0.30, 0), vec3(0.13, 0.30, 0.13), 0.02) - gRough * 0.6, 3.0); add(min(rbox(vec3(abs(c.x) - 0.12, c.y - 0.78, abs(c.z) - 0.12), vec3(0.014, 0.19, 0.014), 0.004), rbox(c - vec3(0, 0.98, 0), vec3(0.17, 0.022, 0.17), 0.008)), DARKWOOD); vec3 fl = c - vec3(0, 0.72, 0); add(length(vec3(fl.x, fl.y > 0.0 ? fl.y * 0.5 : fl.y, fl.z)) - 0.065, FIRE); }
    return R;
}
