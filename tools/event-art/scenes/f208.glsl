//! {"name":"骨さいころの番人","floor":1,"cam":[1.50,640,185,238],"key":[-1.2,3.6,1.6,0.06],"lamps":[[-0.72,1.42,3.35,0.60,"#cf7f45",1]],"fog":[240,130,0.08],"mark":["#15101a",0]}
// 骨の机をはさんで座る骸骨。手の中に、大きなさいころ
void die(vec3 q, float s)
{
    float d = rbox(q, vec3(s), s * 0.28); vec3 a = abs(q); vec2 u = a.x > a.y && a.x > a.z ? q.yz : a.y > a.z ? q.xz : q.xy; float n = a.x > a.y && a.x > a.z ? (q.x > 0.0 ? 3.0 : 4.0) : a.y > a.z ? (q.y > 0.0 ? 5.0 : 2.0) : (q.z < 0.0 ? 6.0 : 1.0); u /= s; vec2 m = abs(u);
    float e = 9.0; if (n == 1.0 || n == 3.0 || n == 5.0) e = length(u); if (n >= 4.0) e = min(e, length(m - 0.50)); if (n == 6.0) e = min(e, length(vec2(m.x - 0.50, u.y))); if (n == 2.0 || n == 3.0) e = min(e, length(u.x * u.y > 0.0 ? m - 0.50 : m + 9.0)); add(d + 0.006 * smoothstep(0.22, 0.14, e), M(0.0, 0.95, 0.90, 0.76)); if (d < R.x + 0.02) gMark = smoothstep(0.20, 0.15, e);
}
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 6.6); ribArch(p - vec3(0.05, 0, 5.6), 1.85, 3.4, 0.16);
    vec3 q = p - vec3(0.02, 0.0, 4.35);
    if (near(q, vec3(0, 1.35, 0), 1.35))
    {
        vec3 a = vec3(abs(q.x), q.y, q.z); vec3 s = q - vec3(0.0, 1.92, -0.12); s.yz = rot(s.yz, -0.18); s.xy = rot(s.xy, 0.10); pSkull(s, 1.55, BONE); add(length(vec3(abs(s.x) - 0.090, s.y - 0.115, s.z + 0.200)) - 0.022, M(2.0, 0.55, 1.0, 0.80));
        add(capsule(q, vec3(0, 0.8, 0.12), vec3(0, 1.72, 0.0), 0.050, 0.040) + 0.012 * sin(q.y * 60.0), BONE); for (int i = 0; i < 5; i++) { float k = float(i), y = 1.50 - 0.125 * k, w = 0.27 - 0.018 * abs(k - 1.5); vec3 r = q - vec3(0, y, -0.02); r.y -= 0.16 * (r.z + 0.1) - 0.05; add(max(length(vec2(length(r.xz * vec2(1.0, 1.25)) - w, r.y)) - 0.024, -(abs(r.x) - 0.022 + step(0.0, r.z))) * 0.85, BONE); } add(capsule(q, vec3(0, 1.56, -0.235), vec3(0, 1.18, -0.225), 0.034, 0.026), BONE);
        add(capsule(a, vec3(0.03, 1.62, -0.10), vec3(0.34, 1.64, 0.0), 0.028, 0.032), BONE); add(ball(q - vec3(0, 0.88, 0.05), vec3(0.24, 0.12, 0.16)), BONE);
        // 背中のぼろ布
        float fo = 0.02 * sin(q.x * 26.0); add(max(max(abs(length(q.xz - vec2(0, -0.06)) - 0.43 - fo + 0.08 * (q.y - 1.6)) - 0.012, q.y - 1.72 + 0.6 * q.x * q.x), max(-q.z - 0.02 + 0.05 * noise(q * 9.0), 0.6 - q.y)) * 0.7, M(0.0, 0.32, 0.22, 0.30));
        add(capsule(a, vec3(0.35, 1.62, 0.0), vec3(0.50, 1.22, -0.20), 0.038, 0.030), BONE);
    }
    vec3 a = vec3(abs(p.x - 0.02), p.y, p.z); add(capsule(p, vec3(-0.48, 1.22, 4.15), vec3(-0.20, 1.18, 3.60), 0.028, 0.024), BONE); add(capsule(p, vec3(0.52, 1.22, 4.15), vec3(0.42, 1.03, 3.55), 0.028, 0.024), BONE);
    // 手と、さいころ
    for (int i = 0; i < 4; i++) { float k = float(i); add(min(capsule(p, vec3(-0.17 + 0.030 * k, 1.17, 3.57), vec3(-0.13 + 0.050 * k, 1.15, 3.40), 0.016, 0.014), capsule(p, vec3(-0.13 + 0.050 * k, 1.15, 3.40), vec3(-0.11 + 0.050 * k, 1.25, 3.31), 0.014, 0.010)), BONE); add(capsule(p, vec3(0.38 + 0.026 * k, 1.00, 3.52), vec3(0.34 + 0.045 * k, 0.965, 3.30), 0.016, 0.011), BONE); }
    die(rotX(rotY(p - vec3(-0.04, 1.29, 3.42), 0.55), 0.35), 0.105); die(rotY(p - vec3(0.20, 1.02, 3.08), 0.35), 0.080);
    // 骨の机
    vec3 t = p - vec3(0.05, 0, 3.40); add(rbox(t - vec3(0, 0.90, 0), vec3(1.0, 0.035, 0.42), 0.03) - 0.012 * sin(t.x * 21.0) * sin(t.z * 9.0) - gRough * 0.3, BONE); add((min(capsule(t, vec3(-1.0, 0.88, -0.42), vec3(1.0, 0.88, -0.42), 0.055, 0.055), min(length(t - vec3(-1.03, 0.90, -0.42)), length(t - vec3(1.03, 0.90, -0.42))) - 0.09)), BONE); vec3 b = vec3(abs(t.x), t.y, t.z); add(min(capsule(b, vec3(0.80, 0.88, -0.30), vec3(0.62, 0.0, 0.25), 0.050, 0.055), capsule(b, vec3(0.62, 0.88, 0.25), vec3(0.80, 0.0, -0.30), 0.050, 0.055)), BONE);
    pCandle(p - vec3(-0.74, 0.94, 3.38), 0.34, 0.040); pCoins(p, vec3(0.66, 0.95, 3.25), 0.17, 8.0, 3.0); vec3 k = p - vec3(-0.76, 0.0, 4.6);
    return R;
}
