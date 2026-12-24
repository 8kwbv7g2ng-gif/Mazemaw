//! {"name":"隊長の傷","floor":3,"cam":[1.60,560,165,235],"key":[-2.2,4.0,1.4,0.036],"lamps":[[0.92,1.20,4.6,0.45,"#cf7f45",0.8]],"fog":[240,120,0.05],"mark":["#b03a34",0]}
// 灯火隊の救護所の跡。折りたたみの寝台と、薬の棚
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 6.2);
    // 寝台：ばってんの足と、布の面、毛布
    vec3 b = p - vec3(-0.15, 0, 4.25); b.xz = rot(b.xz, -0.18); if (near(b, vec3(0, 0.4, 0), 1.45)) { vec3 a = vec3(abs(b.x), b.y, b.z); add(capsule(vec3(b.x, b.y - 0.56, abs(b.z) - 0.40), vec3(-1.05, 0, 0), vec3(1.05, 0, 0), 0.032, 0.032), WOOD); for (int i = 0; i < 2; i++) { vec3 c = vec3(a.x - 0.72, b.y, b.z * (i == 0 ? 1.0 : -1.0)); add(capsule(c, vec3(0, 0.56, -0.40), vec3(0, 0.0, 0.34), 0.028, 0.026), WOOD); } add((box(b - vec3(0, 0.54 + 0.10 * b.z * b.z * 4.0 - 0.06, 0), vec3(1.0, 0.012, 0.39)) - 0.012) * 0.8, M(0.0, 0.66, 0.60, 0.48)); add((rbox(b - vec3(0.42, 0.60, -0.02), vec3(0.50, 0.055, 0.45), 0.04) - 0.018 * sin(b.x * 15.0 + b.z * 6.0)) * 0.7, M(0.0, 0.40, 0.44, 0.46)); add(max(rbox(b - vec3(0.42, 0.40, -0.45), vec3(0.48, 0.21, 0.020 + 0.012 * sin(b.x * 18.0)), 0.015), -(b.y - 0.24 - 0.05 * sin(b.x * 9.0))) * 0.7, M(0.0, 0.40, 0.44, 0.46)); add(ball(b - vec3(-0.74, 0.62, 0), vec3(0.24, 0.10, 0.30)) - 0.01 * noise(b * 14.0), LINEN); if (R.y == LINEN) gMark = smoothstep(0.13, 0.08, length(b.xz - vec2(-0.66, -0.12)) - 0.04 * noise(b * 18.0)) * 0.6; }
    // 薬の棚
    vec3 s = p - vec3(0.95, 0, 5.70); if (near(s, vec3(0, 0.95, 0), 1.45)) { add(min(rbox(vec3(abs(s.x) - 0.52, s.y - 0.95, s.z), vec3(0.035, 0.95, 0.20), 0.01), rbox(s - vec3(0, 0.95, 0.19), vec3(0.52, 0.95, 0.02), 0.01)), DARKWOOD); float y = s.y - 0.22, sh = 0.42, k = clamp(floor(y / sh + 0.5), 0.0, 4.0); add(rbox(vec3(s.x, y - k * sh, s.z), vec3(0.52, 0.022, 0.20), 0.006), DARKWOOD); float i = clamp(floor((s.x + 0.46) / 0.155), 0.0, 5.0), kk = clamp(floor(y / sh), 0.0, 3.0), h = h2(vec2(i, kk)); if (h > 0.22) { vec3 q = s - vec3(-0.46 + (i + 0.5) * 0.155, 0.24 + kk * sh, -0.04); vec3 c = h < 0.45 ? vec3(0.28, 0.48, 0.42) : h < 0.65 ? vec3(0.60, 0.36, 0.20) : h < 0.8 ? vec3(0.52, 0.22, 0.24) : vec3(0.40, 0.44, 0.52); pBottle(q, 0.052 + 0.014 * h, 0.17 + 0.12 * h1(h * 40.0), M(6.0, c.r, c.g, c.b)); } }
    // 灯火隊の印のついた木箱
    vec3 c = p - vec3(0.72, 0.25, 3.80); c.xz = rot(c.xz, 0.25); pCrate(c, vec3(0.30, 0.24, 0.22)); if (R.y == WOOD && c.z < -0.2 && length(c) < 0.45) gMark = smoothstep(0.09, 0.05, emblem(c.xy / 0.15 + vec2(0, 0.05))); pCandle(c - vec3(0.12, 0.25, 0.05), 0.24, 0.04); vec3 r = c - vec3(-0.12, 0.33, -0.02); add(max(length(r.xy) - 0.075, abs(r.z) - 0.07), LINEN);
    add(capsule(p, vec3(-1.45, 0.0, 5.3), vec3(-1.35, 1.75, 6.05), 0.028, 0.028), WOOD); add(rbox(rotZ(p - vec3(-1.35, 1.76, 6.02), 0.05), vec3(0.16, 0.030, 0.035), 0.015), WOOD);
    return R;
}
