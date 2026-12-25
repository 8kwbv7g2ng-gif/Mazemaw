//! {"name":"石工の作業場","floor":0,"cam":[1.55,560,190,235],"key":[-2.6,4.2,1.4,0.030],"lamps":[[0.55,1.25,3.65,0.50,"#cf7f45",1]],"fog":[300,130,0.07],"motes":["#c8c0b0",0.14,0.6,0.4]}
// 作りかけの石像が並ぶ部屋。作業台に、のみと砥石
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 6.8);
    // 石像3体：右へ行くほど、まだ四角い石のまま
    for (int i = 0; i < 3; i++)
    {
        vec3 q = p - vec3(-1.20 + 1.30 * float(i), 0, 5.6 + 0.1 * float(i)); if (!near(q, vec3(0, 1.05, 0), 1.45)) continue; add(rbox(q - vec3(0, 0.14, 0), vec3(0.46, 0.14, 0.42), 0.03) - gRough, 3.0); q.y -= 0.28; vec3 m = vec3(abs(q.x), q.y, q.z);
        float d = smin(capsule(q, vec3(0, 0.1, 0), vec3(0, 0.95, 0), 0.25 + 0.02 * sin(atan(q.x, q.z) * 9.0), 0.15), ball(q - vec3(0, 1.22, 0), vec3(0.24, 0.26, 0.16)), 0.12); d = smin(d, ball(q - vec3(0, 1.66, -0.01), vec3(0.115, 0.145, 0.125)), 0.05); d = min(d, ball(m - vec3(0, 1.66, -0.02), vec3(0.135, 0.165, 0.10)) + 0.012);
        d = smin(d, capsule(m, vec3(0.25, 1.36, 0), vec3(0.30, 1.05, -0.05), 0.070, 0.060), 0.04); d = smin(d, capsule(m, vec3(0.30, 1.05, -0.05), vec3(0.03, 1.08, -0.24), 0.058, 0.045), 0.03);
        float raw = rbox(q - vec3(0, 0.86, 0), vec3(0.37, 0.88, 0.33), 0.03) - 0.05 * (noise(q * 5.0) - 0.5), lim = i == 0 ? -1.0 : i == 1 ? 0.95 : 1.62; if (i == 0) add(d - gRough * 0.12, 4.0); else { float cut = q.y - lim - 0.10 * (noise(q * 5.0) - 0.5); add(min(max(d, -9.0), max(raw, cut)) - gRough * 0.2, 4.0); }
    }
    // 作業台と道具
    vec3 t = p - vec3(0.10, 0, 3.75); if (near(t, vec3(0, 0.55, 0), 1.45))
    {
        pTable(t, vec3(0.92, 0, 0.38), 0.80, WOOD); vec3 q = t - vec3(-0.45, 0.87, -0.05); add(rbox(rotY(q, 0.25), vec3(0.23, 0.045, 0.085), 0.012), M(7.0, 0.62, 0.66, 0.66)); add(rbox(rotY(q - vec3(0, -0.035, 0), 0.25), vec3(0.27, 0.02, 0.115), 0.01), DARKWOOD);
        for (int i = 0; i < 4; i++) { vec3 c = rotY(t - vec3(0.00 + 0.115 * float(i), 0.862, -0.12 + 0.03 * h1(float(i))), 1.35 + 0.12 * float(i)); add(capsule(c, vec3(-0.16, 0, 0), vec3(-0.03, 0, 0), 0.022, 0.019), WOOD); add(box(c - vec3(0.09, 0, 0), vec3(0.12, 0.007, 0.012 + 0.010 * smoothstep(0.1, 0.2, c.x))) - 0.003, STEEL); }
        vec3 h = rotY(t - vec3(0.02, 0.88, 0.16), -0.35); add(capsule(h, vec3(-0.30, 0, 0), vec3(0.10, 0, 0), 0.018, 0.018), WOOD); add(rbox(h - vec3(0.13, 0, 0), vec3(0.045, 0.045, 0.095), 0.012), IRON);
        pCandle(t - vec3(0.45, 0.835, 0.10), 0.33, 0.034); vec3 b = t - vec3(-0.68, 0.835, 0.20); pBowl(b, 0.10, M(0.0, 0.50, 0.36, 0.26));
    }
    for (int i = 0; i < 10; i++) { float k = float(i); vec3 o = vec3(mix(-1.8, 1.9, h1(k + 2.0)), 0.05, mix(4.4, 5.1, h1(k + 5.0))); vec3 q = rotY(p - o, k * 2.0); add(rbox(q, vec3(0.05 + 0.08 * h1(k + 8.0), 0.045, 0.06), 0.012) - gRough * 0.4, 4.0); }
    return R;
}
