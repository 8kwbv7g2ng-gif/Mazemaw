//! {"name":"姉の稽古","floor":3,"cam":[1.60,640,95,235],"key":[-2.2,4.2,2.0,0.030],"lamps":[],"fog":[240,60,0.05],"beams":[[60,-50,250,330,44,130,0.20,"#c8ccd8"],[150,-50,330,310,20,60,0.10,"#c8ccd8"]],"motes":["#d8d4c8",0.16,0.6,0.5]}
// 木剣が二本落ちた、静かな石の間
void woodSword(vec3 q) { float t = q.x; add(box(q - vec3(0.12, 0.012 * cos(t * 2.0), 0), vec3(0.46, 0.016, 0.034 * (1.0 - smoothstep(0.46, 0.60, t) * 0.7))) - 0.010, M(5.0, 0.78, 0.58, 0.36)); add(rbox(q - vec3(-0.36, 0, 0), vec3(0.020, 0.028, 0.085), 0.008), WOOD); add(capsule(q, vec3(-0.37, 0, 0), vec3(-0.66, 0, 0), 0.026, 0.026) + 0.003 * sin(t * 110.0), M(0.0, 0.50, 0.24, 0.20)); }
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.15, 0.55); floorStone(p); wallStone(p, 7.0); columnStone(p - vec3(-2.35, 0, 6.3), 0.34); columnStone(p - vec3(2.35, 0, 6.3), 0.34);
    woodSword(rotY(p - vec3(-0.22, 0.09, 3.75), 0.38)); woodSword(rotY(p - vec3(0.36, 0.09, 4.35), -0.75));
    // 打ちこみの的：わらを巻いた柱
    vec3 d = p - vec3(0.10, 0, 5.75); if (near(d, vec3(0, 0.95, 0), 1.35)) { add(capsule(d, vec3(0), vec3(0, 1.95, 0), 0.085, 0.080), WOOD); add((length(d.xz) - 0.175 - 0.018 * abs(sin(d.y * 34.0)) - 0.012 * noise(d * vec3(30.0, 8.0, 30.0)) + max(abs(d.y - 1.15) - 0.52, 0.0) * 4.0) * 0.35, M(3.0, 0.76, 0.62, 0.36)); add(capsule(d, vec3(-0.50, 1.50, -0.02), vec3(0.50, 1.50, -0.02), 0.045, 0.045), WOOD); for (int i = 0; i < 3; i++) add(torus(d - vec3(0, 0.78 + 0.36 * float(i), 0), 0.19, 0.020), LINEN); add(rbox(d - vec3(0, 0.05, 0), vec3(0.34, 0.06, 0.10), 0.02), WOOD); add(rbox(d - vec3(0, 0.05, 0), vec3(0.10, 0.06, 0.34), 0.02), WOOD); }
    // 小さなリボンと、水のおけ
    vec3 b = p - vec3(-1.10, 0, 5.1); pBarrel(b, 0.23, 0.38); add(disc(b - vec3(0, 0.33, 0), 0.19, 0.01), M(4.0, 0.32, 0.46, 0.54)); vec3 r = p - vec3(0.06, 0.07, 3.35); add((box(vec3(r.x, r.y - 0.03 * sin(r.x * 16.0), r.z - 0.05 * sin(r.x * 9.0)), vec3(0.24, 0.004, 0.028)) - 0.005) * 0.6, REDCLOTH);
    return R;
}
