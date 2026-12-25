//! {"name":"逆さの礼拝堂","floor":2,"cam":[1.95,480,205,235],"key":[-0.7,1.1,2.2,0.050],"keyCol":"#8a78b8","lamps":[[-0.75,2.45,4.9,0.55,"#cf8f55",0.8],[0.85,2.45,4.9,0.55,"#cf8f55",0.8],[0.05,0.9,4.4,1.0,"#9a88e0",0]],"fog":[240,235,0.05],"motes":["#c8a0c0",0.10,0.7,0.6],"look":[1.8,1.08,0.85]}
// 天井に祭壇、床に窓のある礼拝堂。ろうそくの火が、下へのびる（部屋を上下さかさに作る）
vec2 scene(vec3 p0)
{
    // y をひっくり返した部屋。天井の高さは 3.7
    vec3 p = p0; p.y = 3.7 - p0.y; begin(p); gStone = vec2(0.95, 0.44); floorStone(p); wallArch(p, 7.2, 0.05, 1.15, 1.5, 0.5); sideStone(p, -2.9); sideStone(p, 3.4);
    for (int i = 0; i < 4; i++) { vec3 c = p - vec3(i % 2 == 0 ? -1.95 : 2.15, 0, i < 2 ? 4.6 : 6.4); columnStone(c, 0.24); }
    // 祭壇・布・杯（天井からぶら下がる）
    vec3 t = p - vec3(0.05, 0, 5.5); add(rbox(t - vec3(0, 0.12, 0), vec3(1.35, 0.12, 0.75), 0.03) - gRough, 3.0); add(rbox(t - vec3(0, 0.62, 0), vec3(0.85, 0.40, 0.36), 0.04) - gRough * 0.6, 3.0); add(max(rbox(t - vec3(0, 0.90, -0.02), vec3(0.62, 0.16, 0.38 + 0.015 * sin(p.x * 18.0)), 0.02), -(t.y - 0.72 - 0.05 * sin(p.x * 9.0))) * 0.8, REDCLOTH);
    vec3 e = t - vec3(0.0, 1.52, 0.05); add(length(vec2(length(e.xy) - 0.24, e.z)) - 0.035, GOLD); { float ra = 0.5236, sa = floor(atan(e.x, e.y) / ra + 0.5) * ra; vec2 s = rot(e.xy, sa); add(capsule(vec3(s, e.z), vec3(0, 0.30, 0), vec3(0, 0.44, 0), 0.024, 0.006), GOLD); add(length(e * vec3(1.0, 1.0, 1.6)) - 0.095, M(2.0, 0.80, 0.50, 0.30)); add(capsule(e, vec3(0, -0.52, 0), vec3(0, -0.26, 0), 0.032, 0.026), GOLD); }
    for (int i = 0; i < 6; i++) { float k = float(i), x = (k - 2.5) * 0.30; if (abs(x) < 0.2) continue; float h = 0.30 + 0.10 * h1(k); vec3 c = t - vec3(x, 1.02, -0.10); add(disc(c - vec3(0, h * 0.5, 0), 0.040, h * 0.5) - 0.006, LINEN); vec3 f = c - vec3(0, h + 0.10, 0); add(length(vec3(f.x, f.y * 0.36, f.z)) - 0.034, FIRE); }
    // いすの列（天井に）
    for (int i = 0; i < 2; i++) { vec3 b = p - vec3(0.05, 0, 3.55 + 0.75 * float(i)); vec3 a = vec3(abs(b.x) - 0.95, b.y, b.z); add(min(rbox(a - vec3(0, 0.40, 0), vec3(0.62, 0.025, 0.17), 0.01), min(rbox(a - vec3(0, 0.66, -0.17), vec3(0.62, 0.17, 0.022), 0.01), rbox(vec3(abs(a.x) - 0.58, a.y - 0.32, a.z), vec3(0.03, 0.32, 0.19), 0.01))), WOOD); }
    // 床になった天井：格子の窓から、むらさきの光
    vec2 w = p.xz - vec2(0.05, 4.7); float wr = length(w * vec2(1.0, 0.8)), g, up = 3.7 - p.y - stoneFace(p.xz, 2.0, g); if (wr < 1.05) { float an = atan(w.y, w.x), le = min(min(abs(wr - 0.98), abs(wr - 0.48)), abs(fract(an / 0.7854) - 0.5) < 0.0 ? 1.0 : abs(sin(an * 4.0)) * wr * 0.25); float sec = floor(an / 0.7854) + (wr > 0.48 ? 8.0 : 0.0), h = h1(sec); vec3 c = h < 0.33 ? vec3(0.52, 0.42, 0.90) : h < 0.66 ? vec3(0.86, 0.36, 0.52) : vec3(0.90, 0.66, 0.36); add(3.72 - p.y, le < 0.035 ? IRON : M(2.0, c.r, c.g, c.b)); } else addG(up, 1.0, g); add(length(vec2(wr - 1.08, 3.70 - p.y)) - 0.09 - gRough, 3.0);
    return R;
}
