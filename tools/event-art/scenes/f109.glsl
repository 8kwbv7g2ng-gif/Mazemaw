//! {"name":"五つのつぼ","floor":0,"cam":[1.60,560,170,235],"key":[-2.3,4.0,1.4,0.030],"lamps":[[-1.55,0.95,4.2,0.40,"#cf7f45",0.8]],"fog":[250,110,0.05],"mark":["#15121a",0]}
// 丸い台に並ぶ、五つの大きなつぼ。壁に、彫られた文字
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 6.3);
    // 文字を彫った石の板
    vec3 b = p - vec3(0.03, 2.38, 6.12); float sl = rbox(b, vec3(1.35, 0.42, 0.10), 0.04) - gRough * 0.6, m = 0.0; if (sl < R.x) { add(sl, 3.0); for (int i = 0; i < 2; i++) for (int k = 0; k < 11; k++) { vec2 c = b.xy - vec2(-1.10 + float(k) * 0.22, 0.17 - 0.33 * float(i)); if (abs(c.x) > 0.13 || (i == 1 && (k < 1 || k > 9))) continue; float s = float(k + i * 13) + 3.0, t = 1.0; for (int j = 0; j < 4; j++) { vec2 b1 = (vec2(h1(s + float(j) * 3.1), h1(s + float(j) * 5.3 + 2.0)) - 0.5) * 0.17, b2 = (vec2(h1(s + float(j) * 7.7 + 4.0), h1(s + float(j) * 2.9 + 6.0)) - 0.5) * 0.18; if (j % 2 == 0) b2.y = b1.y + 0.01; else b2.x = b1.x + 0.02; t = min(t, seg(c, b1, b2)); } m = max(m, smoothstep(0.020, 0.009, t)); } gMark = m; }
    add(disc(p - vec3(0.0, 0.14, 4.6), 1.55, 0.13) - 0.03 - gRough, 3.0); add(disc(p - vec3(0.0, 0.34, 4.6), 1.38, 0.09) - 0.03 - gRough, 3.0);
    for (int i = 0; i < 5; i++)
    {
        float k = float(i), a = mix(-1.15, 1.15, k / 4.0); vec3 q = p - vec3(sin(a) * 1.02, 0.45, 4.95 - cos(a) * 0.72); if (!near(q, vec3(0, 0.42, 0), 0.72)) continue; q.xz = rot(q.xz, k * 1.3); float h = 0.80 + 0.10 * h1(k + 2.0), r = 0.285 + 0.03 * h1(k + 6.0);
        vec3 c = i == 0 ? vec3(0.72, 0.42, 0.28) : i == 1 ? vec3(0.42, 0.52, 0.50) : i == 2 ? vec3(0.74, 0.62, 0.42) : i == 3 ? vec3(0.50, 0.36, 0.46) : vec3(0.62, 0.34, 0.24); add(jar(q, r, h, 0.135) - gRough * 0.12, M(7.0, c.r, c.g, c.b));
        if (R.y >= 64.0) { float an = atan(q.z, q.x), y = q.y / h; float ba = min(abs(y - 0.62), abs(y - 0.30)); gMark = max(smoothstep(0.022, 0.014, ba), smoothstep(0.030, 0.018, abs(y - 0.46 - 0.075 * (i % 2 == 0 ? sin(an * 9.0) : (abs(fract(an * 1.9) - 0.5) * 4.0 - 1.0))))) * 0.8; }
        add(disc(q - vec3(0, h + 0.015, 0), 0.115, 0.022) - 0.008, WOOD);
    }
    vec3 l = p - vec3(-1.62, 0, 4.35); pCandle(l, 0.72, 0.055); pCandle(l - vec3(0.17, 0, -0.08), 0.42, 0.05);
    // 割られたつぼのかけら
    for (int i = 0; i < 7; i++) { float k = float(i); vec3 q = p - vec3(mix(0.7, 1.5, h1(k)), 0.03, mix(3.05, 3.5, h1(k + 4.0))); q.xz = rot(q.xz, k); q.xy = rot(q.xy, 0.25); add(max(abs(length(q - vec3(0, -0.25, 0)) - 0.27) - 0.012, max(abs(q.x) + abs(q.z) * 0.8 - 0.09 - 0.05 * h1(k + 9.0), -q.y - 0.05)) * 0.8, M(7.0, 0.72, 0.42, 0.28)); }
    return R;
}
