//! {"name":"牙のくぼみ","floor":0,"cam":[1.5,600,215,471],"key":[-2.6,4.2,1.6,0.034],"lamps":[[-2.15,2.02,5.55,L1,"#ff9d4d",0.6],[0.0,2.02,5.55,L2,"#ff9d4d",0.6],[2.15,2.02,5.55,L3,"#ff9d4d",0.6]],"fog":[471,150,0.05],"look":[1.42,1.0,1.0]}
// 壁に、牙のある口のようなくぼみが3つ。下は、名前と説明を彫る石の板。選んだ所だけ、ろうそくに火がつく（SEL＝1〜3）
void niche(vec3 p, float x, bool lit)
{
    vec2 q = vec2(p.x - x, p.y - 1.66); float a = atan(q.y, q.x), ar = length(vec2(q.x, max(q.y, 0.0))) - 0.70, arch = max(ar, 1.10 - p.y);
    // ふちの石
    float sg = q.y > 0.0 ? abs(fract(a * 2.2282) - 0.5) / 2.2282 * 0.86 : abs(fract((p.y - 1.10) / 0.28) - 0.5) * 0.28;
    add(max(length(vec2(max(abs(ar - 0.13) - 0.13, 0.0), max(abs(p.z - 5.92) - 0.20, 0.0))) - 0.028 - 0.04 * smoothstep(0.0, 0.045, (q.y > 0.0 ? 0.175 : 0.14) - sg) - gRough, 1.08 - p.y), 3.0);
    // 棚の石と、下の板
    add(rbox(p - vec3(x, 1.055, 5.86), vec3(1.02, 0.065, 0.34), 0.03) - gRough * 0.6, 3.0);
    vec3 b = p - vec3(x, 0.61, 5.86); add(rbox(b, vec3(1.00, 0.40, 0.17), 0.045) - gRough * 0.22, 3.0);
    // 牙：上から大きく、下から小さく
    for (int i = -2; i <= 2; i++)
    {
        float k = float(i), t = 1.5708 - k * 0.40, L = 0.31 - 0.035 * abs(k) + 0.03 * sin(k * 5.0 + x); vec3 r = p - vec3(x + cos(t) * 0.71, 1.66 + sin(t) * 0.71, 5.76); add(capsule(r, vec3(0, 0.05, 0.02), vec3(-0.02 * k, -L, -0.02), 0.062, 0.006) * 0.9, BONE);
    }
    for (int i = -1; i <= 1; i += 2) { float k = float(i); add(capsule(p - vec3(x + k * 0.52, 1.10, 5.72), vec3(0, -0.02, 0), vec3(-0.03 * k, 0.17, 0.0), 0.055, 0.006) * 0.9, BONE); }
    // ろうそく
    for (int i = -1; i <= 1; i += 2)
    {
        float k = float(i), h = k < 0.0 ? 0.20 : 0.13; vec3 c = p - vec3(x + k * 0.83, 1.12, 5.68); if (!near(c, vec3(0, 0.14, 0), 0.34)) continue;
        if (lit) pCandle(c, h, 0.040); else { add(disc(c - vec3(0, h * 0.5, 0), 0.040, h * 0.5) - 0.006 - 0.006 * noise(c * 30.0), M(0.0, 0.62, 0.56, 0.46)); add(capsule(c, vec3(0, h, 0), vec3(0.004, h + 0.035, 0), 0.005, 0.004), M(0.0, 0.10, 0.08, 0.08)); }
    }
}
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.92, 0.42); floorStone(p);
    float g, g2, f = 6.0 - p.z - stoneFace(p.xy, 9.0, g), hole = 1e3;
    for (int i = -1; i <= 1; i++) hole = min(hole, max(length(vec2(p.x - float(i) * 2.15, max(p.y - 1.66, 0.0))) - 0.70, 1.10 - p.y));
    float inner = 6.72 - p.z - stoneFace(p.xy * 1.6 + 0.3, 4.0, g2) * 0.6, wl = max(f, -hole); addG(min(wl, inner), 2.0, wl < inner ? g : g2);
    niche(p, -2.15, SEL == 1); niche(p, 0.0, SEL == 2); niche(p, 2.15, SEL == 3);
    columnStone(p - vec3(-4.35, 0, 5.7), 0.36);
    rubble(p, vec3(-1.05, 0, 5.2), 0.35, 0.16, 2.0); rubble(p, vec3(3.0, 0, 5.1), 0.4, 0.2, 6.0);
    return R;
}
