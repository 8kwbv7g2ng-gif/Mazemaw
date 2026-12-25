//! {"name":"影の物まね師","floor":3,"cam":[1.45,560,205,235],"key":[-1.3,3.6,6.6,0.040],"lamps":[[-1.45,2.05,6.0,1.1,"#cf7f45",1],[1.55,2.05,6.0,0.9,"#cf7f45",1]],"fog":[240,170,0.05],"motes":["#1a1420",0.0,1,0]}
// たいまつの前の広間。自分と同じ形の影が、床から立ち上がる
void torch(vec3 t) { if (near(t, vec3(0), 0.7)) { add(capsule(t, vec3(0, -0.30, 0.20), vec3(0, 0.12, -0.10), 0.030, 0.050), WOOD); add(torus(t - vec3(0, 0.05, -0.07), 0.055, 0.014), IRON); vec3 f = t - vec3(0, 0.26, -0.12); f.x += 0.02 * sin(f.y * 16.0); add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.38 : f.y, f.z)) - 0.090, FIRE); } }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.95, 0.44); floorStone(p); wallArch(p, 6.4, 0.05, 0.95, 1.5, 9.0); columnStone(p - vec3(-2.25, 0, 5.6), 0.34); columnStone(p - vec3(2.35, 0, 5.6), 0.34);
    torch(p - vec3(-1.45, 1.80, 6.10)); torch(p - vec3(1.55, 1.80, 6.10));
    float ink = M(4.0, 0.10, 0.07, 0.15);
    // 床を流れてくる影のたまり
    vec2 u = p.xz - vec2(0.05, 3.7); float a = atan(u.y, u.x), pl = length(u * vec2(1.0, 1.25)) - 0.85 - 0.28 * sin(a * 5.0 + 1.0) * noise(vec3(a * 1.2, 1.0, 4.0)); pl = min(pl, max(abs(u.x + 0.08 * sin(u.y * 5.0)) - 0.20 - 0.10 * u.y * 0.3, max(u.y, -u.y - 3.0)));
    float pd = max(pl, abs(p.y - 0.02) - 0.040);
    vec3 q = p - vec3(0.05, 0.0, 4.0); if (near(q, vec3(0, 1.0, 0), 1.75))
    {
        // 影の人：剣を構えた姿。足もとは、とけている
        vec3 n = q; n.x += 0.05 * sin(q.y * 7.0) * smoothstep(0.9, 0.0, q.y); vec3 m = vec3(abs(n.x), n.y, n.z); float d = smin(ball(n - vec3(0, 1.22, 0), vec3(0.24, 0.30, 0.16)), ball(n - vec3(0, 0.90, 0), vec3(0.18, 0.20, 0.14)), 0.12); d = smin(d, ball(n - vec3(0.0, 1.72, -0.02), vec3(0.125, 0.155, 0.135)), 0.05); d = smin(d, capsule(m, vec3(0.12, 0.85, 0), vec3(0.24, 0.02, 0.0), 0.10, 0.17 + 0.05 * sin(n.x * 20.0)), 0.10);
        d = smin(d, capsule(n, vec3(-0.25, 1.40, 0), vec3(-0.46, 1.12, -0.20), 0.080, 0.062), 0.05); d = smin(d, capsule(n, vec3(-0.46, 1.12, -0.20), vec3(-0.30, 1.22, -0.50), 0.060, 0.050), 0.03); d = smin(d, capsule(n, vec3(0.25, 1.40, 0), vec3(0.50, 1.18, -0.05), 0.080, 0.062), 0.05); d = smin(d, capsule(n, vec3(0.50, 1.18, -0.05), vec3(0.62, 1.46, -0.22), 0.060, 0.050), 0.03);
        for (int i = 0; i < 4; i++) { float k = float(i); vec3 s = vec3((k - 1.5) * 0.10, 1.80, 0.0); d = smin(d, capsule(n, s, s + vec3((k - 1.5) * 0.06, 0.12 + 0.06 * h1(k), 0.05), 0.040, 0.008), 0.03); }
        add(smin(d, pd, 0.30) * 0.85, ink); vec3 s = q - vec3(0.64, 1.55, -0.24); s.xy = rot(s.xy, -0.55); s.yz = rot(s.yz, -0.15); if (near(s, vec3(0, 0.4, 0), 0.9)) pSword(s, 0.98, 0.050, ink, ink);
        vec3 e = vec3(abs(n.x) - 0.050, n.y - 1.735, n.z + 0.150); e.xy = rot(e.xy, -0.30); add(ball(e, vec3(0.032, 0.013, 0.02)), M(2.0, 0.85, 0.90, 1.0));
    }
    else R.x = min(R.x, max(pd * 0.8, 0.02));
    if (pd < 0.01 && length(q - vec3(0,1.0,0)) >= 1.75) R = vec2(pd, ink);
    return R;
}
