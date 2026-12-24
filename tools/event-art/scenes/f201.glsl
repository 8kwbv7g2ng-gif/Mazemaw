//! {"name":"歌うあばら骨","floor":1,"cam":[1.45,500,240,235],"key":[0.6,3.4,10.0,0.018],"lamps":[[0.1,1.4,6.5,1.1,"#5fb8a0",0],[-1.4,0.9,3.0,0.40,"#7fc8b0",0]],"fog":[240,205,0.09],"beams":[[-30,120,420,210,20,40,0.13,"#86c6b2"],[-30,330,420,236,26,34,0.11,"#86c6b2"]],"motes":["#a5dcc4",0.32,0.8,0.8],"mist":["#4f8c7c",0.35,0.9,1.2]}
// 高いあばらのすき間を抜ける、青緑の風。骨がふるえている
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); float r, X = p.x - 0.1; float d = (3.4 - length(vec2(X, max(p.y - 2.2, 0.0))) - dirtFace(vec2(p.z, atan(X, max(p.y - 0.6, 0.05)) * 1.6), r)) * 0.7; addG(d, r > 0.4 ? 5.5 : 5.0, r);
    float per = 1.35; for (int k = -1; k <= 1; k++) { float id = floor(p.z / per) + float(k); if (id < 1.0 || id > 8.0) continue; vec3 q = vec3(X, p.y, p.z - (id + 0.5) * per); q.x += 0.025 * sin(q.y * 9.0 + id) ; q.z += 0.10 * sin(q.y * 1.4 + id * 2.0); ribArch(q, 1.72, 3.55, 0.125 + 0.03 * h1(id)); }
    vec3 s = vec3(X, p.y - 3.60, mod(p.z, 0.68) - 0.34); add(rbox(s, vec3(0.24, 0.17, 0.26), 0.08) - gRough * 0.5, BONE); add(capsule(s, vec3(0, -0.1, 0), vec3(0, -0.36, 0.08), 0.06, 0.02), BONE);
    add(13.0 - p.z, M(2.0, 0.42, 0.72, 0.62));
    // 風にたなびく、すじ
    for (int i = 0; i < 5; i++) { float k = float(i); vec3 q = p; float y = 0.75 + 0.42 * k + 0.16 * sin(p.z * 1.6 + k * 2.0), x = 0.1 + 0.9 * sin(p.z * 0.75 + k * 1.7); if (p.z > 2.6 && p.z < 9.0) add((length(vec2(p.x - x, p.y - y)) - 0.012 - 0.008 * sin(p.z * 5.0 + k)) * 0.6, M(2.0, 0.55, 0.86, 0.76)); }
    return R;
}
