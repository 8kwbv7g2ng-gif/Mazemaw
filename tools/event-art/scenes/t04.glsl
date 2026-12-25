//! {"name":"傭兵団の隠し荷","floor":3,"cam":[1.40,620,215,235],"key":[-1.8,3.6,1.6,0.045],"lamps":[[-0.85,0.50,3.45,0.55,"#cf7f45",1],[0.0,1.55,5.0,0.35,"#cf8f55",0]],"fog":[240,200,0.02],"mark":["#150c08",0]}
// 壁の穴に隠された木箱。傭兵団の印が焼きつけてある
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.92, 0.42); floorStone(p); float g, an = atan(p.y - 1.25, p.x - 0.05), ho = length((p.xy - vec2(0.05, 1.25)) * vec2(0.88, 1.1)) - 0.90 - 0.14 * floor(noise(vec3(cos(an) * 3.0, sin(an) * 3.0, 2.0)) * 5.0) * 0.4 + 0.10; float f = 4.9 - p.z - stoneFace(p.xy, 9.0, g); addG(min(max(f, -ho), 6.2 - p.z - gRough * 2.0), f > -ho ? 2.0 : 3.0, f > -ho ? g : 0.0); add(max(ho * 0.0 + 0.0, 0.0) + max(0.52 - p.y, max(4.95 - p.z, -9.0)) > 0.0 ? 9.0 : 9.0, 3.0);
    if (p.z > 4.85) add(max(p.y - 0.47 - gRough, 4.85 - p.z), 3.0);
    // 木箱と、焼き印（牙と剣の印）
    vec3 b = p - vec3(0.10, 0.88, 5.40); b.xz = rot(b.xz, 0.16); pCrate(b, vec3(0.50, 0.36, 0.34)); if (R.y == WOOD && b.z < -0.30 && abs(b.y) < 0.36) { vec2 u = b.xy / 0.23; float m = min(abs(length(u) - 1.0), min(seg(u, vec2(-0.55, -0.60), vec2(0.55, 0.60)), seg(u, vec2(0.55, -0.60), vec2(-0.55, 0.60)))); m = min(m, min(seg(u, vec2(-0.72, 0.30), vec2(-0.36, 0.62)), seg(u, vec2(0.72, 0.30), vec2(0.36, 0.62)))); float tr = min(min(seg(u, vec2(-0.20, 0.72), vec2(0, 0.25)), seg(u, vec2(0.20, 0.72), vec2(0, 0.25))), seg(u, vec2(-0.20, 0.72), vec2(0.20, 0.72))); gMark = smoothstep(0.14, 0.07, min(m, tr)); }
    pCrate(rotY(p - vec3(-0.52, 0.72, 5.55), -0.3), vec3(0.17, 0.20, 0.20)); vec3 s = p - vec3(0.72, 0.48, 5.35); if (near(s, vec3(0, 0.2, 0), 0.6)) pSack(s, 0.62, M(0.0, 0.52, 0.42, 0.28));
    // 外された石と、バール
    vec3 o = p - vec3(0.75, 0.17, 4.15); add(rbox(rotY(o, 0.4), vec3(0.38, 0.18, 0.20), 0.05) - gRough, 3.0); o = p - vec3(-0.35, 0.16, 4.25); add(rbox(rotY(o, -0.6), vec3(0.32, 0.16, 0.20), 0.05) - gRough, 3.0); add(rbox(rotZ(rotY(p - vec3(0.62, 0.48, 4.18), -0.2), 0.12), vec3(0.30, 0.13, 0.17), 0.04) - gRough, 3.0);
    add(capsule(p, vec3(-0.10, 0.04, 3.55), vec3(0.72, 0.04, 3.72), 0.018, 0.018), IRON); vec3 l = vec3(-0.85, 0.30, 3.55); if (near(p, l, 0.8)) { vec2 k = lantern(p, l, 1.15); add(k.x, k.y); }
    return R;
}
