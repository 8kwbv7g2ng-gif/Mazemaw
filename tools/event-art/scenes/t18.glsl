//! {"name":"笛のお礼","floor":3,"cam":[1.75,560,115,235],"key":[0.4,3.6,7.4,0.032],"keyCol":"#7a98a4","lamps":[[0.05,0.55,5.4,0.75,"#5fc4d0",0],[-0.9,1.2,2.8,0.75,"#c8c4c0",0],[0.9,1.4,2.8,0.60,"#c8c4c0",0]],"fog":[240,110,0.06],"water":["#2f7f92",0.02],"mist":["#7fc4c8",50,0.14,1.0],"motes":["#a8f0e8",0.30,0.9,1.0]}
// 光る水辺に集まる、大小の獣たち
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.1, 0.5); vec2 u = p.xz - vec2(0.15, 5.6); float a = atan(u.y, u.x), l = length(u * vec2(0.62, 1.0)) - 1.30 - 0.10 * sin(a * 3.0) - 0.05 * sin(a * 7.0); wallStone(p, 8.6);
    addS((p.y - 0.10 + 0.55 * smoothstep(0.12, -0.45, l) - 0.05 * noise(p * 2.2) - gRough) * 0.75, 5.0, 0.0); for (int i = 0; i < 16; i++) { float k = float(i), b = k * 0.3927 + 0.1; vec2 c = vec2(cos(b) / 0.62, sin(b)) * (1.36 + 0.10 * sin(b * 3.0)); vec3 q = p - vec3(0.15 + c.x, 0.08, 5.6 + c.y); if (abs(q.x) > 0.6 || abs(q.z) > 0.6) continue; add((ball(q, vec3(0.24, 0.14, 0.17) * (0.8 + 0.5 * h1(k)))) * 0.8 - gRough * 0.5, 3.0); }
    // 水の中で光る花
    for (int i = 0; i < 6; i++) { float k = float(i); vec3 q = p - vec3(-0.9 + 0.42 * k, 0.03, 5.3 + 0.75 * h1(k + 2.0)); float an = atan(q.z, q.x); add((length(q * vec3(1.0, 1.5, 1.0)) - 0.075 - 0.030 * abs(sin(an * 2.5))) * 0.6, M(2.0, 0.62, 0.95, 0.88)); }
    // 獣たち：大きい2匹、中くらい、子ども
    float br = M(3.0, 0.46, 0.36, 0.30), gy = M(3.0, 0.48, 0.48, 0.54), wh = M(3.0, 0.74, 0.70, 0.64), rd = M(3.0, 0.58, 0.34, 0.22); vec3 q;
    q = p - vec3(-1.12, 0.10, 5.0); if (near(q, vec3(0, 0.55, 0), 1.35)) pBeast(rotY(q, -0.75), 1.25, gy, 0.45); q = p - vec3(1.12, 0.10, 5.1); if (near(q, vec3(0, 0.5, 0), 1.25)) pBeast(rotY(q, 0.80), 1.05, br, 1.0); q = p - vec3(-0.35, 0.10, 3.75); if (near(q, vec3(0, 0.3, 0), 0.85)) pBeast(rotY(q, -2.4), 0.62, rd, 0.55); q = p - vec3(0.42, 0.10, 3.60); if (near(q, vec3(0, 0.3, 0), 0.75)) pBeast(rotY(q, 2.6), 0.48, wh, 1.0); q = p - vec3(0.95, 0.10, 3.95); if (near(q, vec3(0, 0.2, 0), 0.65)) pBeast(rotY(q, 2.0), 0.38, gy, 0.45); q = p - vec3(-1.15, 0.10, 3.95); if (near(q, vec3(0, 0.2, 0), 0.65)) pBeast(rotY(q, -2.0), 0.36, br, 1.0);
    // 岩の上に置かれた、笛
    vec3 s = p - vec3(0.05, 0.12, 3.15); add(ball(s, vec3(0.32, 0.12, 0.18)) * 0.8 - gRough * 0.6, 3.0); add(max(length(rotY(s - vec3(0, 0.15, 0), 0.3).yz) - 0.020, abs(rotY(s - vec3(0, 0.15, 0), 0.3).x) - 0.24), M(5.0, 0.80, 0.62, 0.36));
    return R;
}
