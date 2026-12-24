//! {"name":"閉じるあばら","floor":1,"cam":[1.45,480,215,232],"key":[0.0,2.4,9.5,0.025],"lamps":[[-0.2,1.7,1.8,0.55,"#c89068",0],[0.0,1.2,7.4,1.1,"#86c6b2",0]],"fog":[232,215,0.10],"beams":[[232,215,232,470,14,120,0.13,"#86c6b2"]],"motes":["#c8bfa0",0.16,0.7,0.5]}
// 両側からせまる、大きなあばら骨。細くなっていく道
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); float r, d = (2.9 - length(vec2(p.x, max(p.y - 1.8, 0.0))) - dirtFace(vec2(p.z, atan(p.x, max(p.y - 0.6, 0.05)) * 1.6), r)) * 0.7; addG(d, r > 0.4 ? 5.5 : 5.0, r);
    // 左右から、指のように曲がってせまる骨。奥ほど、すき間がせまい
    for (int s = 0; s < 2; s++)
    {
        float sg = s == 0 ? -1.0 : 1.0, per = 0.92, z0 = p.z - (s == 0 ? 0.0 : 0.46);
        for (int k = -1; k <= 1; k++) { float id = floor(z0 / per) + float(k); if (id < 2.0 || id > 9.0) continue; float z = (id + 0.5) * per, gap = mix(1.02, 0.16, clamp((z - 1.8) / 7.0, 0.0, 1.0)); vec3 q = vec3(p.x * sg, p.y, z0 - z); float hh = 0.55 + 0.5 * h1(id + float(s) * 5.0);
            add((tube(q, vec3(2.5, 3.0, 0.1), vec3(gap + 0.55, 2.35 + hh, 0), vec3(gap, 1.25 + 0.5 * hh, -0.05), 0.22, 0.13) - gRough * 0.5) * 0.85, BONE); add((tube(q, vec3(gap, 1.25 + 0.5 * hh, -0.05), vec3(gap - 0.10, 0.75, -0.05), vec3(gap + 0.10, 0.18, -0.12), 0.13, 0.025) - gRough * 0.4) * 0.85, BONE); }
    }
    add(11.5 - p.z, M(2.0, 0.42, 0.72, 0.62));
    // 折れてつぶれた、荷車の車輪と杖
    vec3 w = p - vec3(-0.55, 0.12, 3.1); w.yz = rot(w.yz, 1.2); if (near(w, vec3(0), 0.6)) { float l = length(w.xy), a = atan(w.y, w.x); add(max(length(vec2(l - 0.34, w.z)) - 0.032, -(w.x + w.y * 0.4 - 0.2)), WOOD); add(max(max(abs(abs(fract(a / 0.7854) - 0.5) * 0.7854 * l - 0.3927 * l) - 0.015, max(abs(w.z) - 0.014, l - 0.33)), -(w.x + w.y * 0.4 - 0.2)), WOOD); }
    return R;
}
