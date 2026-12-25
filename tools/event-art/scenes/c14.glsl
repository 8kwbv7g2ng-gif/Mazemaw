//! {"name":"取り立ての手","floor":3,"cam":[1.50,730,140,240],"key":[-1.9,3.9,1.4,0.035],"lamps":[],"fog":[300,120,0.10]}
// 床から生えた、たくさんの石の手。指の間に、古い金貨
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.1, 0.5); floorStone(p); wallStone(p, 7.4); columnStone(p - vec3(-2.35, 0, 6.4), 0.40); columnStone(p - vec3(2.55, 0, 6.4), 0.40);
    for (int i = 0; i < 13; i++)
    {
        float k = float(i); vec3 o = i == 0 ? vec3(-0.12, 0.62, 3.75) : i == 1 ? vec3(0.62, 0.30, 3.35) : i == 2 ? vec3(-0.92, 0.35, 3.60) : vec3(mix(-1.9, 2.5, h1(k * 1.7 + 0.4)), mix(0.05, 0.55, h1(k + 6.0)), mix(4.0, 6.2, h1(k + 13.0))); float s = i == 0 ? 1.75 : i < 3 ? 1.25 : mix(1.1, 1.6, h1(k + 3.0));
        vec3 q = p - o; if (!near(q, vec3(0, 0.05, 0), 0.66 * s + 0.12)) continue; q.xz = rot(q.xz, i == 0 ? 0.25 : (h1(k + 9.0) - 0.5) * 2.2); q.xy = rot(q.xy, i == 0 ? 0.08 : (h1(k + 17.0) - 0.5) * 0.7); q.yz = rot(q.yz, 0.15); q /= s;
        float cu = i == 0 ? 0.95 : mix(0.4, 1.5, h1(k + 23.0)); add((hand(q, cu) - gRough * 0.25) * 0.8 * s, 4.0);
        if (i < 6) { vec3 c = q - vec3(-0.005, 0.265, -0.105); c.yz = rot(c.yz, 1.15); add((disc(c, 0.060, 0.007) - 0.004) * s, GOLD); }
        // 根もとの、割れた石
        vec3 b = p - vec3(o.x, 0.03, o.z); float a = atan(b.z, b.x); add((length(vec2(length(b.xz) - 0.20 * s, b.y)) - 0.065 - 0.035 * sin(a * 7.0 + k)) * 0.7 - gRough * 0.5, 3.0);
    }
    pCoins(p, vec3(0.15, 0.0, 3.05), 0.75, 8.0, 5.0);
    return R;
}
