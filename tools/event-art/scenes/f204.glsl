//! {"name":"のまれた馬車","floor":1,"cam":[1.60,560,185,235],"key":[-2.2,4.2,1.2,0.032],"lamps":[[-0.72,1.52,3.55,0.45,"#cf7f45",0.9],[1.2,1.5,6.8,0.7,"#86c6b2",0]],"fog":[420,140,0.08]}
// 骨の間にはさまった、ほろ馬車。こぼれた木箱と布
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 7.6);
    vec3 q = p - vec3(0.15, 0.05, 4.95); q.xz = rot(q.xz, -0.42); q.xy = rot(q.xy, 0.13);
    if (near(q, vec3(0, 1.0, 0), 2.1))
    {
        // 荷台・ほろ（骨組みとやぶれ）・車輪
        add(rbox(q - vec3(0, 0.78, 0), vec3(1.15, 0.05, 0.58), 0.02), WOOD); vec3 a = vec3(q.x, q.y, abs(q.z)); add(rbox(a - vec3(0, 0.98, 0.58), vec3(1.17, 0.19, 0.030), 0.01) + 0.006 * smoothstep(0.9, 1.0, abs(sin(q.y * 22.0))), WOOD); add(rbox(q - vec3(-1.15, 0.95, 0), vec3(0.03, 0.16, 0.58), 0.01), WOOD);
        vec2 u = vec2(q.z / 0.62, (q.y - 1.12) / 0.92); float ho = length(vec2(u.x, max(u.y, 0.0))) - 1.0, wv = 0.035 * cos(q.x * 9.2) + 0.012 * noise(q * 12.0); float d = max(max(abs(ho * 0.62 + wv) - 0.014, abs(q.x) - 1.08 - 0.06 * noise(q * 5.0)), 1.06 - q.y); float hole = length((q - vec3(0.35, 1.55, -0.60)) * vec3(1.0, 1.25, 0.8)) - 0.30 - 0.12 * noise(q * 9.0); add(max(d, -hole) * 0.62, M(0.0, 0.74, 0.67, 0.52));
        for (int i = 0; i < 4; i++) add(max(length(vec2((ho - 0.0) * 0.62 + 0.035, q.x + 1.02 - 0.68 * float(i))) - 0.022, 1.0 - q.y) * 0.8, DARKWOOD);
        for (int i = 0; i < 2; i++) { vec3 w = a - vec3(i == 0 ? -0.72 : 0.72, 0.46, 0.72); if (i == 1 && q.z < 0.0) { w = q - vec3(1.22, 0.32, -0.98); w.yz = rot(w.yz, 0.55); } float r = length(w.xy), an = atan(w.y, w.x); add(length(vec2(r - 0.42, w.z)) - 0.038, DARKWOOD); add(max(abs(abs(fract(an / 0.7854) - 0.5) * 0.7854 * r - 0.3927 * r) - 0.018, max(abs(w.z) - 0.016, r - 0.42)), WOOD); add(max(r - 0.075, abs(w.z) - 0.07), IRON); }
        add(capsule(q, vec3(-1.1, 0.72, 0.25), vec3(-1.95, 0.40, 0.25), 0.035, 0.03), WOOD);
    }
    // 上からはさむ、あばら骨
    add((tube(p, vec3(-1.55, -0.2, 5.4), vec3(-1.9, 2.6, 5.0), vec3(-0.25, 3.35, 4.7), 0.17, 0.11) - gRough * 0.6) * 0.85, BONE); add((tube(p, vec3(1.75, -0.2, 5.6), vec3(2.3, 2.5, 5.2), vec3(0.60, 3.35, 4.7), 0.18, 0.11) - gRough * 0.6) * 0.85, BONE); add((tube(p, vec3(-2.6, -0.2, 6.6), vec3(-2.9, 2.9, 6.3), vec3(-1.2, 4.1, 6.0), 0.18, 0.12) - gRough * 0.6) * 0.85, BONE); add((tube(p, vec3(3.2, -0.2, 6.2), vec3(3.7, 2.7, 6.0), vec3(1.9, 4.0, 5.7), 0.18, 0.12) - gRough * 0.6) * 0.85, BONE);
    // こぼれた荷
    pCrate(rotY(p - vec3(-0.75, 0.24, 3.60), 0.35), vec3(0.23, 0.21, 0.21)); vec3 c = p - vec3(-0.20, 0.17, 3.25); c.xz = rot(c.xz, -0.5); pCrate(rotZ(c, 0.0), vec3(0.18, 0.15, 0.16)); { vec3 l = vec3(-0.72, 0.56, 3.55); vec2 a = lantern(p, l, 0.85); add(a.x, a.y); }
    add((ball(p - vec3(0.45, 0.08, 3.25), vec3(0.42, 0.13, 0.25)) - 0.035 * sin(p.x * 21.0 + p.z * 13.0)) * 0.6, REDCLOTH); vec3 bb = p - vec3(0.98, 0.17, 3.55); pBarrel(rotX(rotY(bb, 0.7), 1.5708) + vec3(0, 0.24, 0), 0.18, 0.48);
    return R;
}
