//! {"name":"忘れられた武器棚","floor":3,"cam":[1.45,560,215,235],"key":[-2.2,4.2,1.8,0.035],"lamps":[[-0.12,1.55,4.35,0.22,"#b8c8d8",0.55]],"fog":[250,170,0.05]}
// 壁ぎわの長い武器棚。さびた武器の中に、一本だけ光る剣
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 5.6);
    vec3 r = p - vec3(0.35, 0, 5.05);
    add(min(rbox(vec3(r.x, r.y - 0.55, r.z), vec3(2.3, 0.055, 0.16), 0.02), rbox(vec3(r.x, r.y - 1.75, r.z - 0.10), vec3(2.3, 0.055, 0.07), 0.02)) + 0.004 * sin(r.x * 40.0), DARKWOOD);
    vec3 s = r; s.x = abs(r.x + 0.1) - 2.0; add(rbox(s - vec3(0, 1.05, 0.05), vec3(0.075, 1.06, 0.11), 0.02), DARKWOOD); add(rbox(vec3(r.x + 0.1, r.y - 1.05, r.z - 0.05) - vec3(1.0, 0, 0), vec3(0.06, 1.05, 0.10), 0.02), DARKWOOD);
    for (int i = 0; i < 9; i++)
    {
        if (i == 4) continue; float k = float(i), x = -1.72 + k * 0.40, ti = (h1(k + 4.0) - 0.5) * 0.16; vec3 q = p - vec3(x + 0.35, 0.62, 4.93); if (!near(q, vec3(0, 0.75, 0), 1.15)) continue; q.yz = rot(q.yz, 0.09); q.xy = rot(q.xy, ti);
        int t = i % 3; if (t == 0) { vec3 e = q - vec3(0, 1.22, 0); e.y = -e.y; pSword(e, 1.02, 0.045, RUST, RUST); } else if (t == 1) pAxe(q, 1.32, RUST); else pSpear(q, 1.45, RUST);
    }
    // 一本だけ、よく手入れされた剣
    vec3 q = p - vec3(-0.12, 1.88, 4.78); q.y = -q.y; if (near(q, vec3(0, 0.5, 0), 1.1)) pSword(q, 1.28, 0.062, SILVER, GOLD);
    // 落ちた盾と、折れたやり
    vec3 h = p - vec3(-1.35, 0.42, 4.55); h.yz = rot(h.yz, -1.25); if (near(h, vec3(0), 0.75)) { add(max(ball(h, vec3(0.46, 0.10, 0.46)), -h.y - 0.02), RUST); add(ball(h - vec3(0, 0.09, 0), vec3(0.11, 0.07, 0.11)), IRON); add(torus(h, 0.45, 0.025), IRON); }
    add(capsule(p, vec3(0.5, 0.03, 3.7), vec3(1.5, 0.03, 4.2), 0.020, 0.018), WOOD);
    return R;
}
