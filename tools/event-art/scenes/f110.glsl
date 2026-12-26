//! {"name":"落ちない砂時計","floor":0,"cam":[1.55,560,210,235],"key":[-2.4,4.2,1.6,0.030],"lamps":[[0.0,1.42,4.0,0.30,"#e0c080",0.25]],"fog":[240,170,0.06]}
// 人の背より高い砂時計。止まった砂の中に、古い指輪
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallArch(p, 6.4, 0.0, 1.55, 1.55, 0.6);
    vec3 q = p - vec3(0.0, 0, 4.7); add(disc(q - vec3(0, 0.12, 0), 1.0, 0.11) - 0.03 - gRough, 3.0);
    float bz = M(1.0, 0.72, 0.52, 0.30); add(disc(q - vec3(0, 0.36, 0), 0.74, 0.075) - 0.02, bz); add(disc(q - vec3(0, 2.72, 0), 0.74, 0.075) - 0.02, bz); add(torus(q - vec3(0, 0.46, 0), 0.60, 0.04), bz); add(torus(q - vec3(0, 2.62, 0), 0.60, 0.04), bz);
    for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + 0.52; vec3 c = q - vec3(cos(a) * 0.66, 0, sin(a) * 0.66); float r = 0.040 + 0.012 * sin(q.y * 26.0) * step(0.0, 0.3 - abs(q.y - 1.54)) ; add(max(length(c.xz) - r, abs(q.y - 1.54) - 1.14) * 0.8, bz); add(length(c - vec3(0, 1.54, 0)) - 0.075, bz); }
    // ガラス：くびれた形。中の砂は、ガラスの面にそのまま色を付けて見せる
    float y = q.y - 1.54, ay = abs(y), pr = 0.055 + 0.50 * pow(smoothstep(0.0, 0.62, ay), 0.85) * (1.0 - 0.30 * smoothstep(0.75, 1.08, ay)), gl = max(length(q.xz) - pr, ay - 1.06) * 0.62; float an = atan(q.z, q.x);
    float top = 0.62 + 0.05 * sin(an * 2.0), bot = -0.66 + 0.10 * cos(an + 1.2); bool sand = (y > 0.0 && y < top) || y < bot; vec2 rg = q.xy - vec2(-0.02, 1.94); float ring = abs(length(rg * vec2(1.0, 1.25)) - 0.125) - 0.022;
    if (gl < R.x) { bool on = q.z < 0.0 && ring < 0.0; add(gl - (on ? 0.008 : 0.0), on ? GOLD : q.z < 0.0 && length(rg - vec2(0, 0.135)) < 0.042 ? M(6.0, 0.62, 0.16, 0.20) : sand ? M(0.0, 0.86, 0.68, 0.40) : M(6.0, 0.34, 0.42, 0.46)); }
    // 宙で止まった砂つぶ
    for (int i = 0; i < 4; i++) { float k = float(i); add(length(q - vec3(0.02 * sin(k * 3.0), 1.38 - k * 0.12, -0.09 - 0.05 * k)) - 0.016, M(0.0, 0.95, 0.78, 0.46)); }
    rubble(p, vec3(1.5, 0, 4.6), 0.4, 0.25, 2.0);
    return R;
}
