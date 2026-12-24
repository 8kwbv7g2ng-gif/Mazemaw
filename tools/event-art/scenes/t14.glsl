//! {"name":"薬売りと墓守","floor":3,"cam":[1.65,520,170,232],"key":[-1.6,4.0,1.8,0.042],"lamps":[[-0.62,0.50,3.20,0.50,"#cf7f45",1],[0.0,1.6,7.4,0.75,"#a8b0d0",0]],"fog":[240,170,0.015],"mist":["#8c94b0",36,0.13,1.0],"look":[1.12,1.1,0.9],"mark":["#0d0b12",0]}
// 小さな墓石が並ぶ回廊。どの墓の前にも、空の薬びん
void grave(vec3 q, float k) { if (!near(q, vec3(0, 0.35, 0), 0.72)) return; vec3 r = q; r.xy = rot(r.xy, (h1(k) - 0.5) * 0.16); float w = 0.20 + 0.03 * h1(k + 2.0), h = 0.44 + 0.12 * h1(k + 3.0); add(max(max(abs(r.x) - w, length(vec2(r.x, max(r.y - h, 0.0))) - w), abs(r.z) - 0.065) - 0.015 - gRough * 0.5, 4.0); if (R.y == 4.0 && r.z < -0.04) { float l = abs(fract(r.y / 0.075) - 0.5) * 0.075; gMark = max(smoothstep(0.018, 0.008, l) * step(abs(r.x), w * 0.62) * step(0.16, r.y) * step(r.y, 0.38) * step(0.30, noise(vec3(r.x * 34.0, floor(r.y / 0.075), k))), smoothstep(0.018, 0.009, min(seg(r.xy, vec2(0, h - 0.02), vec2(0, h + 0.12)), seg(r.xy, vec2(-0.05, h + 0.07), vec2(0.05, h + 0.07))))) * 0.8; } add(rbox(q - vec3(0, 0.03, -0.02), vec3(w + 0.07, 0.045, 0.14), 0.02) - gRough * 0.5, 3.0); }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.95, 0.44); hallStone(p, 0.12, 1.95, 3.1, 2.6); add(12.5 - p.z, M(2.0, 0.34, 0.37, 0.46));
    // 墓石：左右に、奥まで
    for (int s = 0; s < 2; s++) { float sg = s == 0 ? -1.0 : 1.0, sp = 0.92, i = clamp(floor((p.z - 3.5) / sp + 0.5), 0.0, 7.0), k = i + 11.0 * float(s); vec3 q = p - vec3(0.12 + sg * 1.12, 0, 3.5 + i * sp + (s == 0 ? 0.35 : 0.0)); q.xz = rot(q.xz, sg * 0.42); grave(q, k); vec3 b = q - vec3(-sg * 0.02 + 0.12 * (h1(k + 7.0) - 0.5), 0.0, -0.27); float ty = h1(k + 8.0); if (near(b, vec3(0, 0.12, 0), 0.4)) { if (ty > 0.72) { b = rotZ(b - vec3(-0.08, 0.055, 0), -1.52); } pBottle(b, 0.055, 0.23, ty < 0.4 ? M(6.0, 0.34, 0.60, 0.48) : M(6.0, 0.64, 0.42, 0.24)); } }
    // 手前の灯り
    vec3 l = vec3(-1.05, 0.30, 3.05); l = vec3(-0.62, 0.30, 3.35); if (near(p, l, 0.7)) { vec2 k = lantern(p, l, 1.05); add(k.x, k.y); }
    return R;
}
