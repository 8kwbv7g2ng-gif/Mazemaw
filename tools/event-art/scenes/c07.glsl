//! {"name":"めくれる本棚","floor":3,"cam":[1.60,560,225,235],"key":[-1.8,4.4,1.8,0.030],"lamps":[[-0.85,1.35,3.7,0.55,"#e09a50",1],[0.10,2.05,4.2,0.50,"#a8c0ff",0.35]],"fog":[300,170,0.05],"motes":["#d8c8a0",0.12,0.6,0.4]}
// 天井まで続く本棚。何冊もの本が、風もないのにめくれている
void shelf(vec3 q, float W, float seed)
{
    float H = 3.6; vec3 a = vec3(abs(q.x), q.y, q.z); add(rbox(a - vec3(W, H * 0.5, 0), vec3(0.05, H * 0.5, 0.20), 0.01), DARKWOOD); add(q.z > -0.18 ? 0.17 - q.z + 1e-3 : length(vec2(q.z + 0.18, 0.0)) + 0.35, DARKWOOD);
    if (a.x > W + 0.05) return; float sh = 0.52, k = floor((q.y - 0.10) / sh), y = q.y - 0.10 - k * sh; add(max(abs(y - (y > sh * 0.5 ? sh : 0.0)) - 0.025, abs(q.z) - 0.20), DARKWOOD);
    if (k < 0.0 || k > 6.0) return;
    // 本：棚ごとに、幅と高さと色がちがう
    float bw = 0.105, i = floor(q.x / bw), r = h2(vec2(i, k + seed)), hh = mix(0.30, 0.44, h2(vec2(i + 9.0, k + seed))), ti = r > 0.86 ? 0.22 : 0.0; if (r < 0.10 || a.x > W - 0.06) return;
    vec3 b = vec3(q.x - (i + 0.5) * bw, y - 0.025 - hh * 0.5, q.z + 0.02 + 0.05 * h1(i + k * 3.0)); b.xy = rot(b.xy, ti); vec3 c = r < 0.30 ? vec3(0.46, 0.17, 0.14) : r < 0.48 ? vec3(0.20, 0.30, 0.30) : r < 0.66 ? vec3(0.42, 0.33, 0.20) : r < 0.82 ? vec3(0.24, 0.21, 0.34) : vec3(0.52, 0.44, 0.32);
    float bd = rbox(b, vec3(bw * 0.46, hh * 0.5, 0.14), 0.012); add(bd * 0.8, abs(abs(b.y) - hh * 0.34) < 0.012 ? GOLD : M(5.0, c.r, c.g, c.b));
}
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 6.2);
    vec3 q = p - vec3(-0.98, 0, 5.4); q.xz = rot(q.xz, -0.16); if (near(q, vec3(0, 1.8, 0), 2.3)) shelf(q, 0.95, 1.0);
    q = p - vec3(1.02, 0, 5.45); q.xz = rot(q.xz, 0.10); if (near(q, vec3(0, 1.8, 0), 2.3)) shelf(q, 0.95, 5.0);
    q = p - vec3(3.05, 0, 5.3); q.xz = rot(q.xz, 0.30); if (near(q, vec3(0, 1.8, 0), 2.3)) shelf(q, 0.95, 9.0);
    // 宙でめくれている本
    for (int i = 0; i < 5; i++)
    {
        float k = float(i); vec3 o = i == 0 ? vec3(0.10, 1.72, 3.75) : i == 1 ? vec3(-0.62, 2.35, 4.2) : i == 2 ? vec3(0.78, 2.55, 4.4) : i == 3 ? vec3(1.02, 1.28, 4.1) : vec3(-0.05, 0.62, 3.9); vec3 b = p - o; float s = i == 0 ? 0.34 : 0.22; if (!near(b, vec3(0), s * 2.0)) continue;
        b.xz = rot(b.xz, (h1(k + 2.0) - 0.5) * 1.2); b.yz = rot(b.yz, i == 0 ? 0.75 : 0.55 + h1(k) * 0.5); b.xy = rot(b.xy, i == 0 ? 0.0 : (h1(k + 5.0) - 0.5) * 0.9); pOpenBook(b, s, i == 0 ? M(5.0, 0.55, 0.16, 0.14) : LEATHER);
        // めくれる途中の頁
        for (int j = 0; j < 3; j++) { vec3 g = b - vec3(0, 0.05, 0); g.xy = rot(g.xy, -0.75 + 0.62 * float(j)); add((box(g - vec3(0.03 * sin(g.y * 9.0), s * 0.40, 0), vec3(0.003, s * 0.40, s * 0.60)) - 0.002) * 0.7, PAPER); }
    }
    vec3 l = p - vec3(-0.85, 0.0, 3.7); if (near(l, vec3(0, 0.65, 0), 1.0)) { pStool(l, 0.20, 0.72, WOOD); pBook(rotY(l - vec3(0.0, 0.79, 0), 0.4), vec3(0.13, 0.035, 0.17), REDCLOTH); pCandle(l - vec3(-0.02, 0.83, 0), 0.42, 0.038); }
    for (int i = 0; i < 4; i++) { float k = float(i); vec3 b = rotY(p - vec3(0.40 + 0.03 * k, 0.045 + 0.085 * k, 3.6), k * 0.5); if (near(b, vec3(0), 0.4)) pBook(b, vec3(0.15, 0.038, 0.20), i % 2 == 0 ? M(5.0, 0.24, 0.32, 0.30) : LEATHER); }
    return R;
}
