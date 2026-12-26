//! {"name":"手当てと弔い","floor":3,"cam":[1.45,600,205,235],"key":[-0.9,5.0,2.6,0.030],"keyCol":"#8a92b8","lamps":[[-0.62,0.42,3.75,0.32,"#cf7f45",1]],"fog":[240,170,0.05],"beams":[[238,-60,236,360,40,120,0.22,"#c0c8dc"]],"mist":["#8c94b0",60,0.24,1.0],"motes":["#dce4f4",0.22,0.7,0.7],"mark":["#0d0b12",0]}
// 名もない石碑に、そなえられた白い花
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallStone(p, 7.0); columnStone(p - vec3(-2.4, 0, 6.2), 0.30); columnStone(p - vec3(2.4, 0, 6.2), 0.30);
    // 石碑：背の高い、字のない石。ひび
    vec3 s = p - vec3(0.02, 0, 5.0); add(rbox(s - vec3(0, 0.10, 0), vec3(1.10, 0.10, 0.52), 0.03) - gRough, 3.0); add(rbox(s - vec3(0, 0.27, 0.04), vec3(0.82, 0.08, 0.38), 0.03) - gRough, 3.0); vec3 q = s - vec3(0, 0.34, 0.08); float cr = abs(q.x - 0.22 - 0.10 * sin(q.y * 5.0) - 0.05 * sin(q.y * 17.0)); add(max(max(abs(q.x) - 0.52 + 0.03 * q.y, length(vec2(q.x, max(q.y - 1.18, 0.0) * 1.15)) - 0.50), abs(q.z) - 0.14 + 0.05 * smoothstep(0.03, 0.0, cr) * step(0.55, q.y)) - 0.02 - gRough * 0.7, 4.0); if (R.y == 4.0 && q.z < -0.09) gMark = max(smoothstep(0.022, 0.008, cr) * step(0.55, q.y) * 0.8, smoothstep(0.018, 0.008, abs(max(abs(q.x) - 0.40, length(vec2(q.x, max(q.y - 1.12, 0.0) * 1.15)) - 0.40))) * step(0.08, q.y) * 0.6);
    // 白い花の束と、散った花
    float wh = M(2.0, 0.80, 0.82, 0.86), gr = M(0.0, 0.34, 0.46, 0.30); vec3 b = s - vec3(-0.06, 0.40, -0.42); if (near(b, vec3(0, 0.05, 0), 0.75)) { for (int i = 0; i < 9; i++) { float k = float(i), a = (k - 4.0) * 0.17; vec3 e = vec3(sin(a) * 0.42 - 0.12, 0.05 + 0.10 * h1(k), -0.12 + 0.14 * h1(k + 4.0)); add(capsule(b, vec3(0.34, -0.02, 0.0), e, 0.008, 0.008), gr); vec3 f = b - e; float an = atan(f.y, f.x + 0.3 * f.z), r = length(f); add((r - 0.050 - 0.022 * abs(sin(an * 2.5 + k))) * 0.65, wh); add(length(f - vec3(0, 0.01, -0.055)) - 0.018, M(0.0, 0.90, 0.72, 0.30)); } add((box(b - vec3(0.24, 0.0, 0), vec3(0.030, 0.05, 0.05)) - 0.02), LINEN); }
    for (int i = 0; i < 9; i++) { float k = float(i); vec3 e = p - vec3(mix(-0.95, 1.05, h1(k)), 0.05, mix(3.5, 4.3, h1(k + 5.0))); float an = atan(e.z, e.x), r = length(e * vec3(1.0, 1.6, 1.0)); add((r - 0.045 - 0.020 * abs(sin(an * 2.5 + k))) * 0.6, wh); }
    for (int i = 0; i < 2; i++) { vec3 c = p - vec3(-0.62 + 1.28 * float(i), 0, 3.95 + 0.15 * float(i)); pCandle(c, i == 0 ? 0.26 : 0.17, 0.045); }
    vec3 w = p - vec3(0.62, 0.20, 4.60); pBowl(w, 0.11, SILVER); add(disc(w - vec3(0, 0.09, 0), 0.09, 0.004), M(4.0, 0.42, 0.52, 0.62));
    return R;
}
