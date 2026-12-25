//! {"name":"休憩所のたき火","floor":0,"pal":{"lamp":"#ec7a2c"},"crop":[175,0,450,450],"out":"src/client/art","cam":[1.35,620,185,400],"key":[-2.2,4.2,1.8,0.05],"lamps":[[0.0,0.75,3.75,1.5,"#ff9d4d",1.3]],"fog":[400,150,0.05],"motes":["#ffb85c",0.5,1,0.3]}
// 休憩の画面の絵（イベントではない）。まん中の正方形だけを切り出し、枠に入れて見せる。燃えているたき火、荷袋、丸めた寝具、なべ
void flame(vec3 q, float h, float r, float s)      // 炎ひとつ：下がふくらみ、先が細く、ゆらいで曲がる
{
    float t = clamp(q.y / h, 0.0, 1.0); q.x += 0.10 * h * sin(t * 5.0 + s) * t; q.z += 0.05 * h * sin(t * 6.0 + s * 2.0) * t;
    float k = r * (0.55 + 1.5 * t) * pow(1.0 - t, 1.15) * 1.25; add(max(length(q.xz) - k, max(-q.y, q.y - h)) * 0.6, FIRE);
}
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 6.2); columnStone(p - vec3(-2.0, 0, 5.6), 0.36); columnStone(p - vec3(2.0, 0, 5.6), 0.36);
    vec3 c = p - vec3(0.0, 0, 3.9);
    if (near(c, vec3(0, 0.5, 0), 1.2))
    {
        pCampfire(c / 1.15, 0.0);
        flame(c - vec3(0.0, 0.16, 0.0), 0.86, 0.15, 0.4); flame(c - vec3(-0.15, 0.14, 0.05), 0.55, 0.11, 2.2); flame(c - vec3(0.16, 0.14, 0.03), 0.62, 0.11, 4.1); flame(c - vec3(0.04, 0.12, -0.12), 0.40, 0.09, 1.2);
    }
    vec3 s = p - vec3(-1.02, 0, 4.5); if (near(s, vec3(0, 0.3, 0), 0.8)) pSack(rotY(s, 0.6), 1.0, M(0.0, 0.50, 0.40, 0.28));
    vec3 r = p - vec3(0.98, 0, 4.4); if (near(r, vec3(0, 0.2, 0), 0.8)) { add(capsule(r, vec3(-0.30, 0.13, 0.05), vec3(0.34, 0.13, -0.08), 0.13, 0.13), M(0.0, 0.53, 0.26, 0.25)); add(capsule(r, vec3(-0.22, 0.34, 0.12), vec3(0.28, 0.34, 0.02), 0.095, 0.095), M(0.0, 0.25, 0.33, 0.44)); }
    vec3 b = p - vec3(0.72, 0.0, 3.55); if (near(b, vec3(0), 0.5)) pBowl(b, 0.14, IRON);
    return R;
}
