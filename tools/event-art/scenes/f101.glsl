//! {"name":"灯火隊の道しるべ","floor":0,"cam":[1.50,560,215,235],"key":[-2.2,3.6,1.8,0.040],"lamps":[[-1.05,0.42,3.75,0.80,"#cf7f45",1],[2.7,1.6,7.2,0.9,"#cf7f45",0]],"fog":[420,190,0.07],"mark":["#0d0b10",0]}
// 石の回廊の曲がり角。壁に、炭で書いた矢印とランタンの印
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p);
    // 正面の壁は x=1.5 で終わり、右の奥へ道が曲がる
    float g, d = max(5.0 - p.z - stoneFace(p.xy, 9.0, g), p.x - 1.45 - gRough); addG(d, 2.0, g); float g2, e = max(p.x - 1.45 - stoneFace(p.zy, 3.0, g2), 5.0 - p.z); addG(e, 2.0, g2);
    wallStone(p, 9.5); sideStone(p, 3.9);
    float qu = abs(fract(p.y / 0.46) - 0.5) * 0.46; add(rbox(p - vec3(1.40, 1.9, 5.02), vec3(0.17 + 0.05 * step(0.5, fract(p.y / 0.92)), 1.95, 0.16), 0.02) - 0.03 * smoothstep(0.0, 0.04, 0.23 - qu) - gRough, 3.0);
    if (R.y == 2.0 && p.z < 5.3 && p.x < 1.3)      // 炭の字と印
    {
        vec2 q = p.xy; float m = chalk(q, emblem((q - vec2(-0.72, 2.02)) / 0.42) * 0.42, 0.034);
        vec2 a = q - vec2(0.38, 1.98); m = max(m, chalk(q, min(seg(a, vec2(-0.55, -0.02), vec2(0.52, 0.02)), min(seg(a, vec2(0.52, 0.02), vec2(0.24, 0.24)), seg(a, vec2(0.52, 0.02), vec2(0.26, -0.22)))), 0.044));
        for (int i = 0; i < 2; i++) for (int k = 0; k < 9; k++) { vec2 c = q - vec2(-0.85 + float(k) * 0.19 + 0.02 * h1(float(k)), 1.36 - 0.24 * float(i)); if (abs(c.x) > 0.12 || (i == 1 && k > 5)) continue; float s = float(k + i * 11), t = 1.0; for (int j = 0; j < 4; j++) { vec2 b1 = (vec2(h1(s + float(j) * 3.1), h1(s + float(j) * 5.3 + 2.0)) - 0.5) * 0.14, b2 = (vec2(h1(s + float(j) * 7.7 + 4.0), h1(s + float(j) * 2.9 + 6.0)) - 0.5) * 0.15; if (j % 2 == 0) b2.y = b1.y + 0.01; else b2.x = b1.x + 0.02; t = min(t, seg(c, b1, b2)); } m = max(m, chalk(q, t, 0.014)); }
        gMark = m;
    }
    vec3 l = vec3(-1.05, 0.42, 3.75); if (near(p, l - vec3(0, 0.05, 0), 0.62)) { vec2 a = lantern(p, l - vec3(0, 0.12, 0), 1.3); add(a.x, a.y); }
    add(capsule(p, vec3(-0.55, 0.03, 3.8), vec3(-0.40, 0.03, 3.72), 0.030, 0.022), M(0.0, 0.10, 0.09, 0.10));
    rubble(p, vec3(1.75, 0, 5.9), 0.35, 0.20, 3.0);
    return R;
}
