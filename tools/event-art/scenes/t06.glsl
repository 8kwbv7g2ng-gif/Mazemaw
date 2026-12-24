//! {"name":"ほどけた包帯","floor":3,"cam":[1.50,640,175,235],"key":[-2.0,3.8,1.6,0.045],"lamps":[[0.62,1.42,4.1,0.50,"#cf7f45",1]],"fog":[240,140,0.04]}
// 白い布と薬びんが並ぶ、小さな部屋
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.92, 0.42); floorStone(p); wallStone(p, 5.6); sideStone(p, -2.4);
    // 壁のたな：びんと、たたんだ布
    for (int i = 0; i < 2; i++) { vec3 s = p - vec3(0.05, 1.45 + 0.60 * float(i), 5.25); if (!near(s, vec3(0, 0.15, 0), 1.35)) continue; add(rbox(s, vec3(1.05, 0.028, 0.20), 0.01), WOOD); add(rbox(vec3(abs(s.x) - 0.85, s.y + 0.11, s.z - 0.04), vec3(0.022, 0.10, 0.14), 0.008), DARKWOOD); for (int j = 0; j < 7; j++) { float k = float(j + i * 9), x = -0.88 + 0.29 * float(j); vec3 b = s - vec3(x, 0.03, -0.02); if (abs(b.x) > 0.2) continue; if (h1(k + 2.0) < 0.35) { for (int l = 0; l < 3; l++) add(rbox(b - vec3(0, 0.035 + 0.062 * float(l), 0), vec3(0.115, 0.028, 0.12), 0.025), LINEN); } else { vec3 c = h1(k) < 0.3 ? vec3(0.30, 0.52, 0.44) : h1(k) < 0.6 ? vec3(0.58, 0.36, 0.20) : vec3(0.36, 0.42, 0.56); pBottle(b, 0.068 + 0.02 * h1(k + 5.0), 0.26 + 0.12 * h1(k + 7.0), M(6.0, c.r, c.g, c.b)); } } }
    // 台：広げた白い布、包帯、水のおけ
    vec3 t = p - vec3(0.05, 0, 4.05); pTable(t, vec3(0.95, 0, 0.42), 0.82, WOOD); add(max(rbox(t - vec3(-0.12, 0.80, -0.03), vec3(0.62, 0.075, 0.45 + 0.012 * sin(p.x * 22.0)), 0.02), -(t.y - 0.60 - 0.05 * sin(p.x * 7.0))) * 0.8, LINEN); add(max(rbox(t - vec3(-0.12, 0.74, -0.44), vec3(0.60, 0.15, 0.012 + 0.010 * sin(p.x * 22.0)), 0.01), -(t.y - 0.62 - 0.04 * sin(p.x * 7.0))) * 0.7, LINEN);
    vec3 r = t - vec3(-0.45, 0.955, -0.12); add(max(length(r.yz) - 0.082 - 0.004 * sin(atan(r.y, r.z) * 9.0), abs(r.x) - 0.085), LINEN); add(tube(t, vec3(-0.40, 0.89, -0.20), vec3(0.05, 0.90, -0.42), vec3(0.10, 0.52, -0.50), 0.03, 0.03) * 0.7 + 0.018, LINEN); add((box(vec3(t.x - 0.10 - 0.05 * sin(t.y * 7.0), t.y - 0.42, t.z + 0.50 + 0.03 * sin(t.y * 11.0)), vec3(0.045, 0.44, 0.004)) - 0.004) * 0.6, LINEN);
    // 床に、ほどけて流れる包帯
    float zz = 3.42 + 0.14 * sin(p.x * 4.5 + 0.8); add((max(abs(p.z - zz) - 0.048, max(abs(p.y - 0.045 - 0.022 * sin(p.x * 17.0)) - 0.005, abs(p.x - 0.15) - 0.85)) - 0.004) * 0.6, LINEN);
    pBottle(t - vec3(0.36, 0.855, -0.10), 0.075, 0.27, M(6.0, 0.62, 0.30, 0.22)); pBottle(t - vec3(0.55, 0.855, 0.10), 0.060, 0.32, M(6.0, 0.28, 0.50, 0.42)); vec3 b = t - vec3(0.02, 0.88, 0.12); pBowl(b, 0.14, SILVER); add(disc(b - vec3(0, 0.12, 0), 0.115, 0.005), M(4.0, 0.50, 0.24, 0.24)); pCandle(t - vec3(0.72, 0.855, 0.05), 0.42, 0.038);
    vec3 st = p - vec3(-1.05, 0, 3.75); if (near(st, vec3(0, 0.3, 0), 0.6)) pStool(st, 0.21, 0.50, WOOD);
    return R;
}
