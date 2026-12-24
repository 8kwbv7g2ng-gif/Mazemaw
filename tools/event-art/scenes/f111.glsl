//! {"name":"ささやく回廊","floor":0,"cam":[1.50,480,205,232],"key":[0.0,2.6,10.5,0.030],"lamps":[[-0.2,1.7,1.9,0.75,"#8a9cb8",0],[0.0,1.6,4.2,0.75,"#8a9cb8",0],[0.0,1.1,8.5,0.9,"#a9c2cc",0]],"fog":[232,205,0.10],"mist":["#5c6874",0.40,0.9,1.2]}
// 耳の形の彫刻が並ぶ、暗く長い回廊
float ear(vec3 q)
{
    // 正面は -z。高さ約1
    vec2 u = q.xy; float an = atan(u.y - 0.05, u.x), out1 = ellipse(u - vec2(0.02, 0.04), vec2(0.33, 0.47)); float d = max(out1, abs(q.z) - 0.10); d = smin(d, ball(q - vec3(-0.04, -0.42, 0), vec3(0.17, 0.17, 0.12)), 0.08);
    d = smax(d, -max(ellipse(u - vec2(0.01, 0.07), vec2(0.23, 0.35)), q.z + 0.02), 0.05); d = smin(d, length(vec2(abs(ellipse(u - vec2(-0.02, 0.02), vec2(0.15, 0.24))) , q.z + 0.03)) - 0.040 - 0.016 * step(0.0, u.y), 0.04); d = smin(d, capsule(q, vec3(-0.21, -0.03, -0.06), vec3(-0.18, -0.14, -0.08), 0.055, 0.05), 0.05);
    return max(d, -(length(u - vec2(-0.05, -0.05)) - 0.070 + max(q.z - 0.3, 0.0)));
}
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.1, 0.5); hallStone(p, 0.0, 1.70, 2.95, 5.2);
    // 壁から張り出した柱の正面に、大きな耳
    for (int s = 0; s < 2; s++)
    {
        float sg = s == 0 ? -1.0 : 1.0, per = 1.55, id = clamp(floor((p.z - 2.45) / per), 0.0, 5.0), r = h1(id + float(s) * 9.0); vec3 q = p - vec3(sg * 1.28, 0, 2.45 + (id + 0.5) * per); add(rbox(q - vec3(sg * 0.12, 1.3, 0.28), vec3(0.48, 1.45, 0.16), 0.03) - gRough, 3.0);
        for (int j = 0; j < 2; j++) { vec3 c = q - vec3(0, j == 0 ? 0.86 : 1.92, 0.06); c.x *= -sg; if (!near(c, vec3(0), 0.75)) continue; c.xy = rot(c.xy, (h1(id * 2.0 + float(j) + r) - 0.5) * 0.4); add((ear(c / 0.98) - gRough * 0.2) * 0.72, 4.0); }
    }
    add(12.5 - p.z, M(0.0, 0.03, 0.03, 0.05));
    return R;
}
