//! {"name":"書き直す作戦","floor":3,"cam":[2.05,600,60,240],"key":[-1.6,4.2,2.0,0.038],"lamps":[[-0.92,1.42,4.05,0.52,"#cf7f45",1]],"fog":[240,40,0.05],"mark":["#3a241c",0]}
// 大きな机に広げた作戦図。七つの駒が、倒れたまま
void pawn(vec3 q, float m) { add(min(disc(q - vec3(0, 0.018, 0), 0.058, 0.018) - 0.004, min(capsule(q, vec3(0, 0.03, 0), vec3(0, 0.16, 0), 0.040, 0.020), min(torus(q - vec3(0, 0.155, 0), 0.026, 0.012), length(q - vec3(0, 0.205, 0)) - 0.040))), m); }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallStone(p, 7.2); vec3 t = p - vec3(0.05, 0, 3.95); pTable(t, vec3(1.18, 0, 0.72), 0.86, WOOD);
    // 作戦図：迷宮の道すじと、ばつ印
    vec3 m = t - vec3(0.06, 0.905, 0.0); m.xz = rot(m.xz, 0.10); float cu = 0.05 * smoothstep(0.78, 0.98, abs(m.x)); float d = (box(m - vec3(0, 0.006 + cu + 0.006 * sin(m.x * 7.0) * sin(m.z * 9.0), 0), vec3(0.94, 0.004, 0.55)) - 0.003) * 0.7;
    if (d < R.x) { add(d, PAPER); vec2 u = m.xz; float l = 9.0; vec2 a = vec2(-0.78, -0.38); for (int i = 0; i < 9; i++) { float k = float(i); vec2 b = vec2(-0.78 + 0.18 * (k + 1.0), 0.40 * sin(k * 1.9 + 0.6)); l = min(l, abs(seg(u, a, b) - 0.032)); if (i % 3 == 1) { vec2 r = abs(u - b) - vec2(0.095, 0.075); l = min(l, abs(max(r.x, r.y))); } a = b; } float x = min(seg(u, vec2(0.50, -0.02), vec2(0.66, 0.14)), seg(u, vec2(0.66, -0.02), vec2(0.50, 0.14))); gMark = max(smoothstep(0.013, 0.006, l) * 0.85, max(smoothstep(0.030, 0.016, x), smoothstep(0.010, 0.005, abs(max(abs(u.x) - 0.90, abs(u.y) - 0.51))) * 0.7)); }
    // 七つの駒：1つだけ立ちかけ、ほかは倒れている
    for (int i = 0; i < 7; i++) { float k = float(i); vec2 c = i == 0 ? vec2(0.05, -0.02) : vec2(-0.62 + 0.21 * k + 0.05 * sin(k * 4.0), 0.30 * sin(k * 2.4 + 1.0) - 0.06); vec3 q = m - vec3(c.x, 0.012, c.y); if (!near(q, vec3(0, 0.08, 0), 0.36)) continue; q.xz = rot(q.xz, k * 1.7); q -= vec3(0, 0.055, 0); q.xy = rot(q.xy, 1.52); q.y += 0.10; pawn(q, i == 0 ? GOLD : i == 3 ? M(5.0, 0.60, 0.20, 0.16) : M(5.0, 0.72, 0.56, 0.38)); }
    // ろうそく・インク・羽根ペン・本
    pCandle(t - vec3(-0.98, 0.895, 0.12), 0.36, 0.045); pCandle(t - vec3(-0.86, 0.895, 0.30), 0.18, 0.045); vec3 k = t - vec3(0.98, 0.895, 0.30); add(jar(k, 0.070, 0.12, 0.030), M(6.0, 0.16, 0.18, 0.30)); add(capsule(k, vec3(0, 0.08, 0), vec3(0.13, 0.42, 0.05), 0.006, 0.004), LINEN); vec3 fe = k - vec3(0.09, 0.32, 0.035); fe.xy = rot(fe.xy, 0.36); add(ball(fe, vec3(0.035, 0.135, 0.008)) * 0.7, LINEN); pBook(rotY(t - vec3(0.92, 0.935, -0.30), 0.4), vec3(0.13, 0.036, 0.18), M(5.0, 0.26, 0.24, 0.40)); pBook(rotY(t - vec3(0.93, 1.005, -0.29), -0.2), vec3(0.12, 0.030, 0.16), REDCLOTH);
    for (int i = 0; i < 2; i++) { vec3 c = p - vec3(i == 0 ? -0.55 : 0.75, 0, 5.15); if (near(c, vec3(0, 0.62, 0), 0.95)) pChair(rotY(c, i == 0 ? 0.25 : -0.35), 1.05, WOOD); }
    return R;
}
