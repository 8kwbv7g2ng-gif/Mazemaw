//! {"name":"錬金の釜","floor":3,"cam":[2.30,525,92,235],"key":[-2.4,4.2,1.4,0.044],"lamps":[[0.0,1.55,4.45,1.35,"#6fd8d0",1.2],[0.02,0.12,3.75,1.0,"#e8863c",0.6]],"fog":[240,130,0.04],"mist":["#5fb8b8",0.9,0.10,1.2],"motes":["#9ff0e4",0.35,0.9,0.4],"beams":[[232,190,226,-20,60,110,0.20,"#7fdcd4"]]}
// 石の部屋の、大きな鉄の釜。青白く光る湯から、カードが2枚のぞいている。まわりに、びんと本とろうそく
void potCard(vec3 q, float m) { add(rbox(q, vec3(0.155, 0.225, 0.007), 0.012), LINEN); add(rbox(q - vec3(0, 0, -0.010), vec3(0.128, 0.196, 0.004), 0.008), m); add(rbox(rotZ(q - vec3(0, 0.03, -0.017), 0.785), vec3(0.052, 0.052, 0.004), 0.004), GOLD); }
void flame(vec3 q, float h, float r, float s)      // 炎ひとつ（rest.glsl と同じ形）
{
    float t = clamp(q.y / h, 0.0, 1.0); q.x += 0.10 * h * sin(t * 5.0 + s) * t; q.z += 0.05 * h * sin(t * 6.0 + s * 2.0) * t;
    float k = r * (0.55 + 1.5 * t) * pow(1.0 - t, 1.15) * 1.25; add(max(length(q.xz) - k, max(-q.y, q.y - h)) * 0.6, FIRE);
}
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(1.0, 0.46); floorStone(p); wallArch(p, 6.1, 0.0, 1.35, 1.5, 3.0); sideStone(p, -2.9);
    columnStone(p - vec3(-1.95, 0, 5.7), 0.32); columnStone(p - vec3(1.95, 0, 5.7), 0.32);
    // 釜：丸い胴、厚いふち、3本の足、両わきの輪
    vec3 q = p - vec3(0.0, 0.0, 4.45);
    if (near(q, vec3(0, 0.8, 0), 1.35))
    {
        float r = length(q.xz), an = atan(q.z, q.x);
        float body = length(vec3(q.x, (q.y - 0.86) * 1.12, q.z)) - 0.82, inner = length(vec3(q.x, (q.y - 0.90) * 1.12, q.z)) - 0.74;
        add(max(body, max(q.y - 1.30, -inner)) * 0.85, M(1.0, 0.27, 0.28, 0.33));
        add(torus(q - vec3(0, 1.31, 0), 0.70, 0.062), IRON); add(torus(q - vec3(0, 0.98, 0), 0.815, 0.026), M(1.0, 0.44, 0.34, 0.22));
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.785 + 0.2; add(ball(q - vec3(cos(a) * 0.835, 0.98, sin(a) * 0.835), vec3(0.036)), GOLD); }
        for (int i = 0; i < 3; i++) { float a = float(i) * 2.094 - 1.571 + 0.5; add(capsule(q, vec3(cos(a) * 0.52, 0.34, sin(a) * 0.52), vec3(cos(a) * 0.70, 0.02, sin(a) * 0.70), 0.085, 0.060), IRON); }
        add(torus(rotZ(vec3(abs(q.x) - 0.90, q.y - 0.98, q.z), 1.57), 0.13, 0.028), IRON);
        // 光る湯：うずのしわ
        add(max(r - 0.71, abs(q.y - 1.235 - 0.018 * sin(r * 26.0 - an * 2.0)) - 0.012) * 0.8, M(2.0, 0.42, 0.90, 0.86));
        for (int i = 0; i < 6; i++) { float j = float(i), a = j * 2.4 + 0.4, l = 0.16 + 0.075 * j; add(ball(q - vec3(cos(a) * l, 1.26, sin(a) * l), vec3(0.030 + 0.016 * h1(j))), M(2.0, 0.66, 0.96, 0.92)); }
        // 沈みかけのカード2枚
        potCard(rotZ(rotY(q - vec3(-0.27, 1.47, -0.14), 0.25), 0.30), M(0.0, 0.62, 0.17, 0.15)); potCard(rotZ(rotY(q - vec3(0.27, 1.45, -0.10), -0.30), -0.34), M(0.0, 0.20, 0.32, 0.60));
    }
    // 釜の下の火とまき
    vec3 f = p - vec3(0.0, 0, 4.30); if (near(f, vec3(0, 0.15, 0), 0.75)) { flame(f - vec3(0.0, 0.05, -0.36), 0.44, 0.075, 0.4); flame(f - vec3(-0.20, 0.05, -0.30), 0.36, 0.062, 2.2); flame(f - vec3(0.21, 0.05, -0.30), 0.38, 0.062, 4.1); flame(f - vec3(-0.37, 0.04, -0.20), 0.26, 0.050, 1.2); flame(f - vec3(0.38, 0.04, -0.20), 0.24, 0.050, 3.0); for (int i = 0; i < 4; i++) { float j = float(i); add(capsule(f, vec3(-0.42 + 0.26 * j, 0.05, -0.62), vec3(0.24 - 0.16 * j, 0.09, -0.10), 0.045, 0.045), WOOD); } }
    // 左の台：びん3本と、積んだ本
    vec3 t = p - vec3(-1.42, 0, 4.1); if (near(t, vec3(0, 0.6, 0), 0.95)) { pTable(t, vec3(0.42, 0.0, 0.30), 0.66, DARKWOOD); vec3 s = t - vec3(0, 0.70, 0); pBottle(s - vec3(-0.24, 0, 0.04), 0.085, 0.30, M(6.0, 0.62, 0.24, 0.50)); pBottle(s - vec3(-0.02, 0, 0.10), 0.070, 0.36, M(6.0, 0.36, 0.72, 0.40)); pBook(rotY(s - vec3(0.20, 0.035, -0.02), 0.3), vec3(0.15, 0.035, 0.11), REDCLOTH); pBook(rotY(s - vec3(0.21, 0.10, -0.02), -0.2), vec3(0.13, 0.030, 0.10), M(0.0, 0.24, 0.34, 0.46)); }
    // 右の手前：ろうそくと、こぼれた硬貨
    pCandle(p - vec3(1.12, 0, 3.75), 0.30, 0.055); pCandle(p - vec3(1.30, 0, 3.95), 0.18, 0.050); pCoins(p, vec3(0.95, 0.0, 3.35), 0.35, 5.0, 4.0);
    return R;
}
