//! {"name":"迷宮の乳歯","floor":1,"cam":[1.35,560,190,230],"key":[-2.0,3.0,1.0,0.045],"lamps":[[0.1,1.7,5.8,0.7,"#86c6b2",0],[-0.9,1.5,2.3,0.95,"#c8a888",0],[0.6,1.9,2.9,0.60,"#c8a888",0]],"fog":[240,190,0.07]}
// 骨の通路に落ちた、ひと抱えもある白い歯。上に、生えかけの歯
vec2 scene(vec3 p)
{
    begin(p); hallBone(p, 0.15, 2.0, 3.3, 2.9);
    // 上あご：天井から下がる歯ぐきと歯。1本ぶん、すき間がある
    vec3 g = p - vec3(0.1, 2.95, 4.6); float an = atan(g.x, -g.z + 1.2), rr = length(vec2(g.x, g.z - 1.2)); addS(length(vec2(rr - 1.75, g.y * 0.85)) - 0.30 - gRough, 17.0, 0.15);
    for (int i = 0; i < 7; i++) { float a = (float(i) - 3.0) * 0.36; vec3 c = p - vec3(0.1 + sin(a) * 1.75, 2.52, 5.8 - cos(a) * 1.75); if (!near(c, vec3(0, -0.3, 0), 0.85)) continue; c.xz = rot(c.xz, a); c.y = -c.y; float s = i == 3 ? 0.36 : 0.62; add(tooth(vec3(c.x, c.y / s + (i == 3 ? 0.55 : 0.30), c.z) / vec3(s, 1.0, s)) * s * 0.75, M(0.0, 0.96, 0.91, 0.78)); }
    // 落ちた歯
    vec3 t = p - vec3(-0.05, 0.36, 3.75); if (near(t, vec3(0), 1.05)) { t.xz = rot(t.xz, 0.5); t.xy = rot(t.xy, -1.15); t.y += 0.42; float s = 1.12, d = tooth(t / s) * s; add(d - gRough * 0.12, t.y < 0.26 + 0.05 * sin(atan(t.z, t.x) * 5.0) ? M(0.0, 0.86, 0.56, 0.44) : M(0.0, 1.0, 0.95, 0.82)); }
    add(length(vec3(p.x + 0.75, (p.y - 0.02) * 4.0, p.z - 3.55) * vec3(1.0, 1.0, 1.4)) * 0.3 - 0.075, M(4.0, 0.50, 0.12, 0.12));
    for (int i = 0; i < 4; i++) { float k = float(i); vec3 c = p - vec3(mix(0.7, 1.7, h1(k)), 0.06, mix(3.3, 4.6, h1(k + 3.0))); add(rbox(rotY(c, k), vec3(0.07, 0.05, 0.05), 0.02), M(7.0, 0.90, 0.86, 0.74)); }
    return R;
}
