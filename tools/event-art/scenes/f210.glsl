//! {"name":"ぬわれた扉","floor":1,"cam":[1.50,560,215,235],"key":[-2.3,4.0,1.4,0.034],"lamps":[[-1.42,0.55,4.0,0.65,"#cf7f45",1]],"fog":[240,200,0.03]}
// 骨の枠にはまった扉。口のように、太い糸でぬわれている
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 5.9);
    // 骨の枠：左右2本ずつと、上の頭骨
    vec3 q = p - vec3(0.0, 0, 5.15), a = vec3(abs(q.x), q.y, q.z); add((tube(a, vec3(1.18, -0.2, 0), vec3(1.55, 1.7, -0.05), vec3(0.05, 3.10, 0), 0.19, 0.14) - gRough * 0.6) * 0.85, BONE); add((tube(a, vec3(1.50, -0.2, 0.15), vec3(1.95, 1.9, 0.1), vec3(0.30, 3.45, 0.15), 0.13, 0.08) - gRough * 0.6) * 0.85, BONE); vec3 s = q - vec3(0, 3.02, -0.15); if (near(s, vec3(0), 0.75)) pSkull(s, 1.9, BONE);
    // 扉：革のような肉の板。まん中が、縦にとじた口
    float w = 1.22 * (1.0 - pow(clamp(q.y / 3.05, 0.0, 1.0), 2.6)) + 0.05, seam = q.x - 0.05 * sin(q.y * 3.4), bl = 0.13 * exp(-seam * seam * 9.0) * smoothstep(0.1, 0.5, q.y) * smoothstep(2.75, 2.2, q.y); float d = rbox(q - vec3(0, 1.45, 0.12), vec3(max(w, 0.1), 1.6, 0.10), 0.05) - bl - 0.030 * sin(abs(seam) * 26.0 + noise(q * 4.0) * 3.0) * smoothstep(0.9, 0.15, abs(seam)); d = smax(d, -(length(vec2(seam, q.z + 0.12)) - 0.030), 0.05); add((d - gRough * 0.4) * 0.65, 17.0);
    // 太い糸：ばってんと、横のぬい目
    for (int i = 0; i < 8; i++) { float y = 0.40 + 0.29 * float(i), sg = i % 2 == 0 ? 1.0 : -1.0, x0 = 0.05 * sin(y * 3.4), L = 0.27 - 0.012 * float(i); if (abs(q.y - y) > 0.6) continue; add(tube(q, vec3(x0 - L, y - 0.085 * sg, -0.03), vec3(x0, y, -0.24), vec3(x0 + L, y + 0.085 * sg, -0.03), 0.026, 0.026) + 0.004 * sin((q.x + q.y) * 130.0), LINEN); add(min(length(q - vec3(x0 - L, y - 0.085 * sg, -0.03)), length(q - vec3(x0 + L, y + 0.085 * sg, -0.03))) - 0.040, M(0.0, 0.34, 0.12, 0.12)); }
    add(tube(q, vec3(0.05, 0.36, -0.2), vec3(0.20, 0.20, -0.30), vec3(0.12, 0.02, -0.38), 0.022, 0.014), LINEN);
    // 内側からたたく、こぶしのふくらみ
    vec3 f = q - vec3(-0.62, 1.55, 0.02); addS((ball(f, vec3(0.20, 0.17, 0.17)) - 0.02 * sin(f.x * 50.0) * step(0.0, f.y)) * 0.7, 17.0, 0.16);
    vec3 l = vec3(-1.38, 0.36, 4.15); vec2 k = lantern(p, l, 1.3); if (length(p - l) < 1.0) add(k.x, k.y); else R.x = min(R.x, length(p - l) - 0.6);
    return R;
}
