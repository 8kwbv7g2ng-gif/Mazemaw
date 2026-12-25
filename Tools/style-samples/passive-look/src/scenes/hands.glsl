//! {"name":"差し出す手","floor":0,"cam":[1.5,600,215,471],"key":[-1.6,4.6,1.8,0.030],"lamps":[[-1.79,1.95,4.85,L1,"#ff9d4d",0.9],[0.0,1.95,4.85,L2,"#ff9d4d",0.9],[1.79,1.95,4.85,L3,"#ff9d4d",0.9]],"fog":[471,120,0.13],"beams":[[471,-40,471,330,120,330,0.15]],"look":[1.32,1.0,1.0]}
// 床を割って出た、大きな石の手が3つ。選んだ手（SEL）だけ、指を開く
float cup(vec3 q, float open)
{
    float d = capsule(q, vec3(0.05, -1.9, 0.10), vec3(0.0, -0.22, 0.0), 0.25, 0.165); d = smin(d, ball(q - vec3(0, -0.02, 0), vec3(0.35, 0.155, 0.30)), 0.16);
    for (int i = 0; i < 5; i++)
    {
        float k = float(i), th = i == 4 ? 1.0 : 0.0, a = i == 4 ? 3.75 : mix(0.02, 2.72, k / 3.0), L = th > 0.5 ? 0.80 : i == 0 || i == 3 ? 0.92 : 1.05, o = open * 0.11;
        vec2 u = vec2(cos(a), sin(a)); float w = 1.0 + th * 0.18;
        vec3 A = vec3(u.x * 0.26, 0.0, u.y * 0.22), B = vec3(u.x * (0.50 + o), 0.24 * L, u.y * (0.42 + o)), C = vec3(u.x * (0.55 + o * 1.8), 0.52 * L, u.y * (0.45 + o * 1.8)), E = vec3(u.x * (0.44 + o * 2.4), 0.76 * L, u.y * (0.35 + o * 2.4));
        float f = min(capsule(q, A, B, 0.092 * w, 0.078 * w), min(capsule(q, B, C, 0.076 * w, 0.064 * w), capsule(q, C, E, 0.063 * w, 0.040 * w))); f = min(f, min(length(q - B) - 0.086 * w, length(q - C) - 0.073 * w)); d = smin(d, f, 0.035);
    }
    return d;
}
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallArch(p, 9.0, 0.0, 2.2, 1.6, 30.0); columnStone(p - vec3(-3.6, 0, 7.8), 0.46); columnStone(p - vec3(3.6, 0, 7.8), 0.46); columnStone(p - vec3(-6.2, 0, 7.8), 0.46);
    for (int i = 0; i < 3; i++)
    {
        vec3 o = vec3((float(i) - 1.0) * 1.79, 1.32, 5.0), q = p - o; bool on = SEL == i + 1; if (on) q.y -= 0.06;
        if (near(q, vec3(0, -0.45, 0), 1.45)) { float cr = 0.012 * smoothstep(0.42, 0.60, noise(q * vec3(5.0, 2.4, 5.0) + float(i) * 7.0)); vec3 r = q; r.xz = rot(r.xz, (float(i) - 1.0) * -0.30); add((cup(r, on ? 1.0 : 0.15) - gRough * 0.40 + cr) * 0.8, 4.0); }
        vec3 b = p - vec3(o.x + 0.05, 0.03, 5.08); float a = atan(b.z, b.x); add((length(vec2(length(b.xz) - 0.42, b.y)) - 0.10 - 0.06 * sin(a * 7.0 + float(i)) - 0.03 * sin(a * 13.0)) * 0.6 - gRough * 0.6, 3.0);
        rubble(p, vec3(o.x - 0.45, 0, 4.75), 0.30, 0.16, float(i) * 3.0 + 1.0);
    }
    return R;
}
