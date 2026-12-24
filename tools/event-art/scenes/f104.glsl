//! {"name":"ねずみの行列","floor":0,"cam":[1.25,860,60,215],"key":[-1.6,2.6,1.2,0.07],"lamps":[[-1.35,0.75,4.4,0.35,"#cf7f45",0]],"fog":[430,160,0.10]}
// 回廊の壁ぞいを進む、ねずみの長い列。光る物をくわえている
void rat(vec3 q, float k, float s)
{
    q /= s; q.y -= 0.012 * abs(sin(k * 2.0)); vec3 a = vec3(q.x, q.y, abs(q.z)); float fu = 0.006 * (noise(q * vec3(40.0, 90.0, 90.0)) - 0.5);
    // 進む向きは +x
    float d = smin(ball(q - vec3(-0.10, 0.135, 0), vec3(0.210, 0.120, 0.115)), ball(q - vec3(0.12, 0.150, 0), vec3(0.115, 0.090, 0.085)), 0.08); d = smin(d, capsule(q, vec3(0.16, 0.150, 0), vec3(0.275, 0.120, 0), 0.055, 0.020), 0.04); d = smin(d, max(ball(a - vec3(0.105, 0.245, 0.062), vec3(0.018, 0.048, 0.042)), -1.0), 0.012);
    d = smin(d, min(capsule(a, vec3(0.08, 0.08, 0.055), vec3(0.11 + 0.04 * sin(k * 3.0), 0.012, 0.060), 0.022, 0.014), capsule(a, vec3(-0.17, 0.09, 0.070), vec3(-0.15 - 0.05 * sin(k * 3.0), 0.012, 0.080), 0.032, 0.016)), 0.02); add((d - fu) * 0.8 * s, M(3.0, 0.42, 0.37, 0.36));
    add(tube(q, vec3(-0.29, 0.10, 0), vec3(-0.42, 0.02, 0.02), vec3(-0.58, 0.08 + 0.06 * sin(k), 0.0), 0.016, 0.005) * s, M(0.0, 0.62, 0.42, 0.40)); add((length(a - vec3(0.175, 0.178, 0.044)) - 0.013) * s, M(6.0, 0.06, 0.04, 0.05)); add((length(q - vec3(0.292, 0.118, 0)) - 0.012) * s, M(0.0, 0.66, 0.40, 0.40));
    vec3 c = q - vec3(0.325, 0.085, 0); int t = int(mod(k, 4.0)); if (t == 0) { c.xy = rot(c.xy, 0.3); add((disc(c.xzy, 0.062, 0.006) - 0.003) * s, GOLD); } else if (t == 1) add((length(vec2(length(c.xy) - 0.040, c.z)) - 0.009) * s, SILVER); else if (t == 2) add((abs(c.x) + abs(c.y) * 0.8 + abs(c.z) - 0.055) * 0.55 * s, M(6.0, 0.30, 0.75, 0.62)); else { add((min(length(vec2(length(c.xy) - 0.026, c.z)) - 0.007, capsule(c, vec3(0.03, 0, 0), vec3(0.15, 0.0, 0), 0.008, 0.008))) * s, GOLD); }
}
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.80, 0.34); floorStone(p); wallStone(p, 5.0);
    // 壁の下の、ねずみの穴
    vec2 h = p.xy - vec2(1.30, 0.16); float ho = length(vec2(h.x, max(h.y, 0.0))) - 0.19; if (p.z > 4.6) R.x = max(R.x, -max(ho, -0.5)); add(p.z > 4.6 ? 5.7 - p.z : 1e3, M(0.0, 0.03, 0.02, 0.04));
    float an = p.z; for (int i = 0; i < 6; i++) { float k = float(i), t = k / 5.0; vec3 o = vec3(mix(-0.72, 1.12, t), 0.03, mix(3.25, 4.85, t) + 0.06 * sin(k * 2.6)); vec3 q = p - o; if (!near(q, vec3(-0.06, 0.13, 0), 0.62)) continue; q.xz = rot(q.xz, -0.62 + 0.15 * sin(k * 1.9)); rat(q, k, 0.86 + 0.12 * h1(k)); }
    pCoins(p, vec3(0.15, 0.0, 3.10), 0.22, 3.0, 4.0);
    vec3 b = p - vec3(-0.78, 0.0, 4.60); if (near(b, vec3(0, 0.3, 0), 0.65)) add(jar(b, 0.24, 0.55, 0.12) - gRough * 0.2, M(7.0, 0.62, 0.42, 0.30));
    return R;
}
