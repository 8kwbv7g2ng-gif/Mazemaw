//! {"name":"あの日の分かれ道","floor":3,"cam":[1.55,500,205,225],"key":[0.0,3.4,2.4,0.045],"lamps":[[-1.15,1.5,6.2,1.1,"#cf8f55",0],[0.0,1.5,2.4,0.25,"#a8aed0",0]],"fog":[120,210,0.03],"mark":["#0d0b10",0],"beams":[[118,215,60,470,16,90,0.12,"#d8a060"]]}
// 二つに分かれた石の道。片方だけ、暗く崩れている
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.95, 0.44); floorStone(p); float g;
    // 左右2つの通り道を開けた壁。まん中に、くさび形の柱
    vec2 a = vec2(p.x + 1.18, p.y - 1.55), b = vec2(p.x - 1.22, p.y - 1.55); float la = length(vec2(a.x, max(a.y, 0.0))) - 0.92, lb = length(vec2(b.x, max(b.y, 0.0))) - 0.92, op = min(la, lb), f = 4.9 - p.z - stoneFace(p.xy, 9.0, g); addG(max(f, -op), 2.0, g);
    for (int i = 0; i < 2; i++) { vec2 q = i == 0 ? a : b; float l = i == 0 ? la : lb, an = atan(q.y, q.x), sg = q.y > 0.0 ? abs(fract(an * 2.86) - 0.5) / 2.86 * 1.1 : abs(fract(p.y / 0.42) - 0.5) * 0.42; float rim = length(vec2(max(abs(l - 0.13) - 0.13, 0.0), max(abs(p.z - 4.80) - 0.22, 0.0))) - 0.035 - 0.05 * smoothstep(0.0, 0.05, 0.19 - sg) - gRough; add(rim, 3.0); }
    if (p.z > 5.0) { float g2, t1 = 0.98 - length(vec2(a.x + 0.10 * (p.z - 4.9), max(a.y, 0.0))) - stoneFace(vec2(p.z, atan(a.x, max(a.y, 0.01))), 4.0, g2), t2 = 0.98 - length(vec2(b.x - 0.14 * (p.z - 4.9), max(b.y, 0.0))) - stoneFace(vec2(p.z, atan(b.x, max(b.y, 0.01))), 6.0, g2) - gRough * 3.0; addG(max(t1, t2) * 0.8, 2.0, g2); }
    add(12.0 - p.z, M(0.0, 0.10, 0.08, 0.08));
    // 左の道の奥の、あたたかい灯り
    vec3 t = p - vec3(-1.95, 1.65, 8.0); add(length(vec3(t.x, t.y > 0.0 ? t.y * 0.42 : t.y, t.z)) - 0.11, FIRE);
    // 右：くずれた石で、ふさがりかけ
    rubble(p, vec3(1.30, 0, 5.5), 1.05, 1.55, 3.0); rubble(p, vec3(0.95, 0, 4.4), 0.65, 0.40, 8.0); vec3 k = p - vec3(1.35, 1.55, 5.2); k.xy = rot(k.xy, -0.7); add(rbox(k, vec3(0.95, 0.16, 0.18), 0.04) - gRough, 3.0);
    // まん中の柱：木の道しるべと、炭の印
    vec3 s = p - vec3(0.02, 0, 4.35); add(capsule(s, vec3(0), vec3(0.03, 1.75, 0), 0.045, 0.040), WOOD); vec3 s1 = s - vec3(-0.18, 1.52, -0.05); s1.xy = rot(s1.xy, -0.08); float ar = max(rbox(s1, vec3(0.38, 0.10, 0.018), 0.008), (-s1.x + abs(s1.y) * 1.3) - 0.38); add(ar, WOOD); if (R.y == WOOD && abs(s1.y) < 0.12 && ar < 0.02) gMark = smoothstep(0.026, 0.014, min(seg(s1.xy, vec2(-0.20, 0), vec2(0.24, 0)), min(seg(s1.xy, vec2(-0.20, 0), vec2(-0.12, 0.05)), seg(s1.xy, vec2(-0.20, 0), vec2(-0.12, -0.05)))));
    vec3 s2 = s - vec3(0.22, 1.22, -0.05); s2.xy = rot(s2.xy, 0.42); add(max(max(rbox(s2, vec3(0.36, 0.10, 0.018), 0.008), (s2.x + abs(s2.y) * 1.3) - 0.36), s2.x - 0.24 - 0.05 * sin(s2.y * 40.0)), DARKWOOD);
    return R;
}
