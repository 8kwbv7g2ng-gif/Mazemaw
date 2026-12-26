//! {"name":"とげの床","floor":0,"cam":[1.70,560,135,225],"key":[-2.0,4.4,2.0,0.028],"lamps":[[0.35,1.9,7.0,0.85,"#cf7f45",0.7]],"fog":[270,110,0.06]}
// 石畳から、いっせいにせり上がるとげ。奥に安全な段
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallArch(p, 8.2, 0.3, 0.9, 2.1, 6.0); sideStone(p, -2.7);
    // 奥の安全な段
    for (int i = 0; i < 3; i++) add(rbox(p - vec3(0.4, 0.12 + 0.24 * float(i), 7.8 + 0.42 * float(i)), vec3(2.2, 0.13, 0.72), 0.04) - gRough, 3.0);
    vec3 f = p - vec3(0.35, 1.72, 7.0); if (near(f, vec3(0), 0.6)) { add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.45 : f.y, f.z)) - 0.085, FIRE); add(capsule(f, vec3(0, -1.2, 0), vec3(0, -0.10, 0), 0.05, 0.03), IRON); add(torus(f - vec3(0, -0.10, 0), 0.10, 0.025), IRON); }
    // とげ：ますごとに1本。根もとに穴
    float cs = 0.46; vec2 g = p.xz / cs, i0 = floor(g); if (p.z > 1.9 && p.z < 6.9 && p.y < 1.35)
    {
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 id = i0 + vec2(x, y); if (id.y < 5.0 || id.y > 13.0) continue; vec2 c = (id + 0.5 + (vec2(h2(id), h2(id + 5.0)) - 0.5) * 0.35) * cs; float h = mix(0.55, 1.10, h2(id + 9.0)) * (h2(id + 2.0) < 0.10 ? 0.2 : 1.0); vec3 q = p - vec3(c.x, 0, c.y); q.xy = rot(q.xy, (h2(id + 4.0) - 0.5) * 0.12); add(max((length(q.xz) - 0.062 * (1.0 - q.y / h)) * 0.96, q.y - h) * 0.85, h2(id + 6.0) < 0.35 ? RUST : STEEL); add((length(vec2(length(q.xz) - 0.105, q.y - 0.02)) - 0.035 - 0.02 * sin(atan(q.z, q.x) * 5.0)) * 0.7, 3.0); }
    }
    else R.x = min(R.x, p.y > 1.35 ? max(p.y - 1.2, 0.12) : max(min(abs(p.z - 1.9), abs(p.z - 6.9)), 0.10));
    // しずんだ石と、骨
    vec3 k = p - vec3(-0.92, 0.10, 3.05); if (near(k, vec3(0), 0.4)) pSkull(rotY(k, 0.4), 0.95, BONE);
    return R;
}
