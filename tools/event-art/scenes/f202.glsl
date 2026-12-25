//! {"name":"胞子の花畑","floor":1,"cam":[1.70,560,140,235],"key":[0.8,4.6,7.5,0.020],"lamps":[[-0.8,0.7,4.2,0.60,"#5fd0b0",0.2],[0.8,0.8,5.6,0.70,"#5fd0b0",0.2]],"fog":[260,110,0.07],"motes":["#a8ffe0",0.62,1.2,1.0]}
// 背骨の上に広がる光る花畑。青緑の胞子が、雪のように舞う
vec2 scene(vec3 p)
{
    begin(p); wallDirt(p, 8.6); sideDirt(p, -3.9);
    // 横たわる大きな背骨：左手前から右奥へ
    vec3 b = p - vec3(0.2, 0.05, 5.0); b.xz = rot(b.xz, -0.62); float y = 0.18 * cos(b.x * 0.6), sp = 0.92, id = floor(b.x / sp), s = b.x - (id + 0.5) * sp; vec3 v = vec3(s, b.y - y, b.z); float d = rbox(v, vec3(0.36, 0.36, 0.50), 0.16) - gRough; d = smin(d, capsule(v, vec3(0, 0.25, 0), vec3(0.12, 0.82, 0), 0.12, 0.05), 0.10); d = smin(d, capsule(vec3(v.x, v.y, abs(v.z)), vec3(0, 0.05, 0.4), vec3(0.10, -0.10, 1.05), 0.12, 0.07), 0.10); add(d * 0.75, BONE); add((length(v.yz) - 0.30) * 0.8, M(7.0, 0.45, 0.36, 0.30)); floorDirt(p);
    // 花：地面と骨の上に。光る傘と、花びら
    for (int k = 0; k < 2; k++)
    {
        float cs = k == 0 ? 0.44 : 0.36; vec2 q = p.xz / cs, i0 = floor(q - 0.5); if (p.y > 1.35 || p.z < 2.3) continue;
        for (int j = 0; j < 4; j++) { vec2 c = i0 + vec2(j % 2, j / 2); if (h2(c + float(k) * 13.0) > 0.80) continue; vec2 e = (c + 0.5 + (vec2(h2(c + 2.0), h2(c + 7.0)) - 0.5) * 0.5) * cs; vec3 bb = vec3(e.x - 0.2, 0, e.y - 5.0); bb.xz = rot(bb.xz, -0.62); float gr = max(0.42 * smoothstep(0.72, 0.35, abs(bb.z)), 0.02) ; vec3 f = p - vec3(e.x, gr, e.y); float h = 0.16 + 0.24 * h2(c + 11.0), r = 0.085 + 0.05 * h2(c + 17.0); pFlower(f, h, r, h2(c + 23.0) < 0.75 ? M(2.0, 0.36, 0.92, 0.76) : M(2.0, 0.78, 0.96, 0.80), M(2.0, 0.12, 0.34, 0.28)); }
    }
    if (p.y > 1.35) R.x = min(R.x, p.y - 1.15);
    return R;
}
