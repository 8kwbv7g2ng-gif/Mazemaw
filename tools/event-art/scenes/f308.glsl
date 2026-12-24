//! {"name":"願いを聞く口","floor":2,"cam":[1.50,560,220,235],"key":[-2.0,3.8,1.6,0.060],"lamps":[[-1.35,0.75,3.9,0.45,"#cf7f45",1],[0.05,1.4,5.0,0.35,"#e06050",0]],"fog":[240,200,0.02],"mark":["#241820",0]}
// やわらかな壁に開いた、大きな口。まわりに、願いを書いた紙
vec2 scene(vec3 p)
{
    begin(p); vec2 q = p.xy - vec2(0.05, 1.45); float n = fbm(p * 1.3), an = atan(q.y, q.x), v = max(1.0 - abs(noise(vec3(p.x * 1.0, p.y * 0.9, 6.0)) - 0.5) * 10.0, 0.0);
    // 口の形：横長。開いている
    float mo = ellipse(q - vec2(0, 0.05 * cos(q.x * 2.6)), vec2(1.02, 0.50 - 0.05 * cos(q.x * 6.0))), bul = 0.75 * exp(-max(mo, 0.0) * 1.7); float w = 5.7 - bul - p.z - (n - 0.5) * 0.42 - v * 0.09 * smoothstep(0.4, 0.8, mo); w = smax(w, -(mo + 0.04), 0.12); addG(w * 0.68, v > 0.4 && mo > 0.5 ? 7.5 : 7.0, v);
    float lip = length(vec2(mo - 0.02, p.z - 4.92 - 0.10 * q.x * q.x)) - 0.185 - 0.018 * sin(an * 24.0) - 0.05 * exp(-pow(q.x * 3.0, 2.0)) * step(q.y, 0.0); add(lip * 0.72, M(4.0, 0.74, 0.26, 0.32));
    // 歯：上下に並ぶ
    for (int s = 0; s < 2; s++) { float sg = s == 0 ? 1.0 : -1.0, tw = 0.185, id = clamp(floor(q.x / tw + 0.5 * float(s)), -5.0, 4.0 + float(s)), x = (id + 0.5 - 0.5 * float(s)) * tw, yy = sg * (0.37 * sqrt(max(1.0 - x * x / 0.90, 0.02)) - 0.02); vec3 t = vec3(q.x - x, q.y - yy, p.z - 5.02 - 0.10 * x * x); add((rbox(t, vec3(0.080, 0.135 + 0.03 * h1(id + 7.0 * float(s)), 0.06), 0.045) ) * 0.9, M(0.0, 0.95, 0.88, 0.72)); }
    if (mo < 0.0) { add(6.7 - p.z + 0.3 * (n - 0.5), M(4.0, 0.34, 0.07, 0.11)); } add((ball(p - vec3(0.05, 1.03, 5.55), vec3(0.72, 0.22, 0.62)) + 0.03 * exp(-pow((p.x - 0.05) * 9.0, 2.0))) * 0.8, M(4.0, 0.80, 0.34, 0.38));
    floorFlesh(p);
    // 願いの紙：壁に、骨のくぎで留めてある
    for (int i = 0; i < 13; i++)
    {
        float k = float(i), a = i < 9 ? 0.15 + 0.345 * k : 3.55 + (k - 9.0) * 0.78, e = 1.55 + 0.30 * h1(k); vec2 c = vec2(cos(a) * e * 0.98, sin(a) * e * 0.72); float z = 5.7 - 0.75 * exp(-max(ellipse(c, vec2(1.02, 0.5)), 0.0) * 1.7) - 0.30; vec3 t = p - vec3(0.05 + c.x, 1.45 + c.y, z); if (!near(t, vec3(0), 0.55)) continue; t.xy = rot(t.xy, (h1(k + 5.0) - 0.5) * 0.7); t.z += 0.06 * smoothstep(-0.02, -0.20, t.y) + 0.015 * sin(t.x * 20.0);
        float d = (box(t, vec3(0.125, 0.175, 0.004)) - 0.003) * 0.6; if (d < R.x) { add(d, PAPER); float l = (t.y + 0.14) / 0.052, id = floor(l), f = (fract(l) - 0.5) * 0.052; gMark = step(0.0, id) * step(id, 5.0) * smoothstep(0.010, 0.005, abs(f + 0.008 * sin(t.x * 120.0 + id * 3.0))) * step(abs(t.x), 0.095 - 0.04 * h2(vec2(id, k))); } add(length(t - vec3(0, 0.14, -0.012)) - 0.018, BONE);
    }
    for (int i = 0; i < 3; i++) { vec3 c = p - vec3(-1.35 + 0.17 * float(i), 0.02, 4.05 - 0.10 * float(i % 2)); pCandle(c, 0.50 - 0.13 * float(i), 0.05); }
    return R;
}
