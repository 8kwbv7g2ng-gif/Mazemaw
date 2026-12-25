//! {"name":"天秤の扉","floor":0,"cam":[1.55,560,205,235],"key":[-2.4,4.2,1.4,0.030],"lamps":[[-1.45,1.10,4.6,0.45,"#cf7f45",0.8]],"fog":[240,170,0.05]}
// 扉の前の大きな天秤。片方の皿に、欠けた金貨が一枚
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallArch(p, 6.4, 0.0, 1.35, 1.65, 0.45);
    { vec3 q = p - vec3(0, 0, 6.70); float ar = length(vec2(q.x, max(q.y - 1.65, 0.0))) - 1.33, pl = 0.012 * smoothstep(0.03, 0.0, abs(fract(q.x / 0.30) - 0.5) * 0.30 - 0.0); add(max(abs(q.z) - 0.08 + pl, ar), DARKWOOD); add(max(max(abs(q.z + 0.03) - 0.09, ar), min(abs(q.y - 0.75), abs(q.y - 2.05)) - 0.075), IRON); add(torus((q - vec3(0.0, 1.35, -0.14)).xzy, 0.14, 0.024), IRON); }
    // 天秤：太い柱、うで、2つの皿。左が重い
    vec3 s = p - vec3(0.0, 0, 4.35); float bz = M(1.0, 0.80, 0.58, 0.32); add(disc(s - vec3(0, 0.06, 0), 0.46, 0.05) - 0.012, bz); add(disc(s - vec3(0, 0.16, 0), 0.30, 0.05) - 0.012, bz); add(capsule(s, vec3(0, 0.2, 0), vec3(0, 2.28, 0), 0.075, 0.050), bz); for (int i = 0; i < 3; i++) add(torus(s - vec3(0, 0.55 + 0.62 * float(i), 0), 0.070, 0.026), bz); add(length(s - vec3(0, 2.34, 0)) - 0.095, bz); { vec3 f = s - vec3(0, 2.50, 0); add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.5 : f.y, f.z)) - 0.060, bz); }
    float ti = 0.16; vec3 b = s - vec3(0, 2.20, -0.06); b.xy = rot(b.xy, -ti); add(capsule(vec3(abs(b.x), b.y - 0.05 * sin(abs(b.x) * 3.3), b.z), vec3(0), vec3(0.98, 0, 0), 0.040, 0.026), bz);
    for (int i = 0; i < 2; i++)
    {
        float sg = i == 0 ? -1.0 : 1.0; vec3 e = vec3(sg * 0.98 * cos(ti), 2.20 + sg * 0.98 * sin(ti), -0.06), q = s - e; if (!near(q, vec3(0, -0.6, 0), 1.0)) continue; add(length(q) - 0.045, bz);
        for (int k = 0; k < 3; k++) { float a = float(k) * 2.094 + 0.5; vec3 en = vec3(cos(a) * 0.35, -1.02, sin(a) * 0.35), l = q - en * clamp(dot(q, en) / dot(en, en), 0.0, 1.0); add(length(l) - 0.010 - 0.004 * sin(q.y * 95.0), bz); }
        vec3 d = q - vec3(0, -0.90, 0); add(max(abs(length(d - vec3(0, 0.36, 0)) - 0.52) - 0.012, d.y + 0.02) * 0.9, bz); add(torus(d - vec3(0, -0.02, 0), 0.365, 0.016), bz);
        if (i == 0) { vec3 c = d - vec3(-0.02, 0.07, 0.02); c.yz = rot(c.yz, -1.25); float co = disc(c, 0.135, 0.014) - 0.006; co = max(co, -(length(c.xz - vec2(0.11, 0.09)) - 0.075)); add(co, GOLD); }
    }
    vec3 l = p - vec3(-1.45, 0.0, 4.75); if (near(l, vec3(0, 0.45, 0), 0.95)) { add(rbox(l - vec3(0, 0.36, 0), vec3(0.20, 0.36, 0.20), 0.03) - gRough, 3.0); pCandle(l - vec3(0, 0.72, 0), 0.26, 0.05); pCandle(l - vec3(0.11, 0.72, -0.06), 0.15, 0.04); }
    return R;
}
