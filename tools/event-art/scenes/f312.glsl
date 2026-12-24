//! {"name":"迷宮の問い","floor":2,"cam":[1.95,540,95,235],"key":[0.0,4.0,7.2,0.040],"lamps":[[0.0,0.45,4.0,0.75,"#ff5048",0],[0.0,1.8,8.2,1.4,"#ff6a5c",0]],"fog":[240,85,0.06],"mark":["#ff5a4a",1.0],"motes":["#ff8070",0.16,0.8,1.0]}
// 心臓の間の手前の、広い床。うかび上がる、赤い文字
vec2 scene(vec3 p)
{
    begin(p); roomFlesh(p, vec3(0.3, 1.0, 5.6), vec3(5.2, 4.2, 5.2)); { float ridge = max(1.0 - abs(noise(vec3(p.xz * 0.7, 5.0)) - 0.5) * 8.0, 0.0); float d = p.y - 0.02 - 0.02 * ridge - gRough * 0.4 - (fbm(p * 0.8) - 0.5) * 0.06; if (d < R.x) { R = vec2(d, 1.0); gGroove = 0.0;
        // 文字：円の中に、7つの大きな字
        vec2 u = p.xz - vec2(0.02, 4.15); float l = length(u * vec2(1.0, 0.92)), a = atan(u.x, u.y), m = 0.0; m = max(smoothstep(0.030, 0.012, abs(l - 1.42)), smoothstep(0.016, 0.006, abs(l - 1.52)));
        float st = 0.8976, id = floor(a / st + 0.5); vec2 c = rot(u, id * st); c -= vec2(0.0, 1.02); for (int j = 0; j < 5; j++) { float s = id * 3.7 + 20.0, f = float(j); vec2 b1 = (vec2(h1(s + f * 3.1), h1(s + f * 5.3 + 2.0)) - 0.5) * 0.46, b2 = (vec2(h1(s + f * 7.7 + 4.0), h1(s + f * 2.9 + 6.0)) - 0.5) * 0.46; if (j % 2 == 0) b2.y = b1.y + 0.02; else b2.x = b1.x + 0.03; m = max(m, smoothstep(0.034, 0.014, seg(c, b1, b2))); }
        // まん中：心臓の形
        vec2 h = u / 0.42; h.y = h.y * 1.05 + 0.10; float hx = abs(h.x), he = length(vec2(hx, h.y - 0.78 * sqrt(hx + 0.02))) - 0.82; m = max(m, smoothstep(0.075, 0.03, abs(he))); gMark = m * (0.75 + 0.25 * noise(p * 12.0)); } }
    // 奥の門：骨と肉。むこうで、赤い光が脈打つ
    vec3 q = p - vec3(0.05, 0, 8.4), b = vec3(abs(q.x), q.y, q.z); addS((tube(b, vec3(1.15, -0.2, 0), vec3(1.65, 2.2, 0), vec3(0.0, 3.5, 0), 0.30, 0.22) - gRough) * 0.8, 8.0, 0.2); add(max(length((q.xy - vec2(0, 1.3)) * vec2(1.0, 0.62)) - 1.12, abs(q.z - 0.35) - 0.05), M(2.0, 0.95, 0.34, 0.30));
    for (int i = 0; i < 5; i++) { float k = float(i), x = (k - 2.0) * 0.36; add(capsule(q, vec3(x, 3.05 - 0.5 * abs(x), -0.1), vec3(x, 2.45 - 0.25 * abs(x), -0.1), 0.085, 0.015), BONE); }
    return R;
}
