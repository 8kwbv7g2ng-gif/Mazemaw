//! {"name":"迷宮が見る夢","floor":2,"cam":[1.45,560,225,235],"key":[-1.4,3.6,2.4,0.09],"lamps":[[0.0,1.9,4.3,0.75,"#88c0e0",0],[0.1,0.5,4.4,0.35,"#a0c080",0]],"fog":[238,170,0.02],"mark":["#ffffff",0],"motes":["#c8e8ff",0.12,0.8,0.9]}
// 脈打つ壁に映る、青い空と草原。遠くに、小さな獣の群れ（絵は、面の色として直に作る）
vec2 scene(vec3 p)
{
    begin(p); vec2 q = p.xy - vec2(0.02, 1.62); float n = fbm(p * 1.2), an = atan(q.y, q.x), r = length(q * vec2(0.80, 1.05)) - 1.32 - 0.07 * sin(an * 5.0 + 1.0) - 0.04 * sin(an * 11.0), v = max(1.0 - abs(noise(vec3(p.x * 1.1, p.y * 0.9, 2.0)) - 0.5) * 10.0, 0.0);
    float w = 5.6 - p.z - (n - 0.5) * 0.55 * smoothstep(-0.2, 0.4, r) - 0.26 * exp(-pow(r * 5.0, 2.0)) - v * 0.09 * step(0.0, r) - 0.04 * sin(r * 14.0) * exp(-max(r, 0.0) * 2.0) * step(0.0, r); w = smax(w, r < 0.35 ? 0.10 * 0.0 + w - 0.0 : w, 0.01);
    if (r > 0.0) addG(w * 0.7, v > 0.4 ? 7.5 : 7.0, v);
    else
    {
        // 夢の中のけしき：空・雲・丘・草原・獣
        vec2 u = q; vec3 c = mix(vec3(0.62, 0.82, 0.92), vec3(0.20, 0.45, 0.78), smoothstep(-0.2, 1.2, u.y)); float cl = smoothstep(0.50, 0.68, fbm(vec3(u.x * 1.5, u.y * 3.4, 4.0)) + 0.10 * smoothstep(0.2, 0.7, u.y)); c = mix(c, vec3(0.96, 0.97, 0.95), cl * 0.85 * smoothstep(0.0, 0.3, u.y));
        c = mix(c, vec3(1.0, 0.95, 0.72), smoothstep(0.17, 0.13, length(u - vec2(0.62, 0.72)))); float h1a = 0.02 + 0.13 * sin(u.x * 1.7 + 0.6), h2a = -0.18 + 0.09 * sin(u.x * 2.3 + 2.4); if (u.y < h1a) c = mix(vec3(0.34, 0.55, 0.52), vec3(0.44, 0.64, 0.50), (h1a - u.y) * 3.0); if (u.y < h2a) { float g = noise(vec3(u.x * 30.0, u.y * 9.0, 1.0)); c = mix(vec3(0.46, 0.66, 0.28), vec3(0.24, 0.46, 0.20), clamp((h2a - u.y) * 0.9, 0.0, 1.0)) * (0.82 + 0.36 * g); }
        for (int i = 0; i < 7; i++) { float k = float(i), s = 0.055 + 0.02 * h1(k); vec2 b = u - vec2(-0.75 + 0.20 * k + 0.05 * h1(k + 2.0), -0.30 - 0.10 * h1(k + 4.0)); float d = min(ellipse(b, vec2(s, s * 0.55)), min(length(b - vec2(s * 0.95, s * 0.50)) - s * 0.36, min(seg(b, vec2(-s * 0.6, 0), vec2(-s * 0.65, -s * 1.05)), seg(b, vec2(s * 0.5, 0), vec2(s * 0.55, -s * 1.05))) - s * 0.12)); if (d < 0.0) c = vec3(0.25, 0.17, 0.15); }
        float ed = smoothstep(0.0, -0.22, r); c = mix(c * vec3(0.75, 0.45, 0.55), c, ed); add((w + 0.05 * sin(q.x * 3.0) * sin(q.y * 4.0)) * 0.7, M(2.0, dot(c, vec3(0.22)) * 0.30 + c.r * 0.60, dot(c, vec3(0.22)) * 0.30 + c.g * 0.60, dot(c, vec3(0.22)) * 0.30 + c.b * 0.62));
    }
    floorFlesh(p); vessel(p, vec3(-3.0, 0.2, 5.0), vec3(-1.5, 0.3, 4.9), vec3(-1.45, 1.2, 5.5), 0.17, 0.10); vessel(p, vec3(3.4, 0.0, 5.2), vec3(2.0, 0.6, 4.9), vec3(1.65, 1.7, 5.5), 0.18, 0.10); vessel(p, vec3(-2.6, 4.2, 5.4), vec3(-1.2, 3.7, 5.0), vec3(-0.5, 2.95, 5.5), 0.17, 0.09); vessel(p, vec3(2.8, 4.2, 5.4), vec3(1.6, 3.6, 5.1), vec3(0.9, 2.85, 5.5), 0.17, 0.09);
    return R;
}
