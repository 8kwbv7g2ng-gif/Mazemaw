//! {"name":"骨の闘技場","floor":1,"cam":[2.05,520,130,235],"key":[0.0,5.4,4.6,0.022],"lamps":[[-1.75,1.75,5.4,0.7,"#cf7f45",1],[1.85,1.75,5.4,0.7,"#cf7f45",1]],"fog":[240,70,0.05],"beams":[[238,-60,238,350,70,170,0.12,"#c8d8c0"]]}
// あばらに囲まれた丸い広場。骨の観客が、段の上に並ぶ
vec2 scene(vec3 p)
{
    begin(p); vec3 c = p - vec3(0.05, 0, 5.2); float r = length(c.xz * vec2(0.92, 1.0)), an = atan(c.x, c.z);
    floorDirt(p); if (r < 2.4) { float d = p.y - 0.02 - 0.05 * noise(p * 3.0) - gRough * 0.6; add(d, M(7.0, 0.66, 0.56, 0.42)); float cr = min(abs(length(c.xz) - 1.5), 9.0); gMark = 0.0; }
    if (p.z > 3.6)
    {
        // 段：3つ。上に、骨の観客
        for (int i = 0; i < 3; i++) { float k = float(i), R0 = 2.45 + 0.62 * k, H = 0.55 + 0.42 * k; vec2 q = vec2(max(R0 - r, 0.0), max(p.y - H, 0.0)); float d = r > R0 ? p.y - H : length(q); add(d - 0.03 - gRough, k == 0.0 ? BONE : 5.0); }
        for (int i = 0; i < 3; i++)
        {
            float k = float(i), R0 = 2.78 + 0.62 * k, H = 0.58 + 0.42 * k, st = 0.205 - 0.022 * k, id = floor(an / st + 0.5 * k), a = (id + 0.5 - 0.5 * k) * st; if (abs(a) > 1.65) { continue; } vec3 q = c; q.xz = rot(q.xz, a); q -= vec3(0.0, H, R0 / 0.96); float hh = 0.40 + 0.07 * h2(vec2(id, k)); if (abs(q.x) > 0.6) continue;
            vec3 s = q - vec3(0, hh, 0); if (near(s, vec3(0, -0.12, 0), 0.62)) { s.xy = rot(s.xy, (h2(vec2(id, k + 4.0)) - 0.5) * 0.5); pSkull(s, 1.02, BONE); add(capsule(q, vec3(0, 0, 0.03), vec3(0, hh - 0.10, 0.03), 0.030, 0.026), BONE); vec3 b = vec3(abs(q.x), q.y, q.z); add(min(length(vec2(length((b - vec3(0, hh - 0.26, 0.02)).xz * vec2(1.0, 1.4)) - 0.115, b.y - hh + 0.26)), length(vec2(length((b - vec3(0, hh - 0.34, 0.02)).xz * vec2(1.0, 1.4)) - 0.105, b.y - hh + 0.34))) - 0.016, BONE); float up = step(0.6, h2(vec2(id + 2.0, k))); add(capsule(b, vec3(0.13, hh - 0.18, 0), up > 0.5 ? vec3(0.17, hh + 0.14, -0.04) : vec3(0.14, hh - 0.42, -0.08), 0.017, 0.014), BONE); }
        }
    }
    // 広場を囲む、大きなあばら
    for (int i = 0; i < 7; i++) { float a = (float(i) - 3.0) * 0.52; vec3 q = c; q.xz = rot(q.xz, a); add((tube(q, vec3(0, -0.2, 4.55), vec3(0, 3.0, 5.2), vec3(0, 5.0, 2.4), 0.20, 0.12) - gRough * 0.5) * 0.85, BONE); }
    add(7.2 - r + 0.4 * noise(p), 5.0);
    for (int i = 0; i < 2; i++) { vec3 f = p - vec3(i == 0 ? -1.75 : 1.85, 1.55, 5.55); if (!near(f, vec3(0, -0.3, 0), 1.0)) continue; add(length(vec3(f.x, f.y > 0.0 ? f.y * 0.42 : f.y, f.z)) - 0.10, FIRE); add(max(ball(f - vec3(0, -0.10, 0), vec3(0.17, 0.12, 0.17)), f.y + 0.05), IRON); add(capsule(f, vec3(0, -0.2, 0), vec3(0, -1.55, 0), 0.035, 0.045), BONE); }
    vec3 s = p - vec3(0.15, 0.62, 4.55); s.y = -s.y; s.xy = rot(s.xy, 0.16); if (near(s, vec3(0, 0.2, 0), 0.9)) pSword(s, 0.85, 0.05, RUST, IRON); vec3 k = p - vec3(-0.55, 0.12, 4.0); if (near(k, vec3(0), 0.4)) pSkull(rotY(k, 0.5), 0.9, BONE);
    return R;
}
