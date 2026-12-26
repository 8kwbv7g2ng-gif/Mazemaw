//! {"name":"脈打つ管","floor":1,"cam":[1.45,560,215,235],"key":[-2.2,3.8,1.2,0.035],"lamps":[[-0.35,1.75,4.0,0.55,"#7fe0c0",0.25],[0.55,0.95,4.2,0.50,"#7fe0c0",0.2]],"fog":[250,180,0.05],"motes":["#8fe8c8",0.10,0.8,0.8]}
// 骨にからむ太い管。中を、光る粒が流れていく
void pipe(vec3 p, vec3 a, vec3 b, vec3 c, float r)
{
    // 曲がった管。s＝管にそった位置（ふくらみと、光る粒に使う）
    float d = 1e5, s = 0.0; vec3 o = a, ax = vec3(0); for (int i = 1; i <= 8; i++) { float t = float(i) / 8.0; vec3 n = mix(mix(a, b, t), mix(b, c, t), t), pa = p - o, ba = n - o; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0), e = length(pa - ba * h); if (e < d) { d = e; s = (float(i) - 1.0 + h) / 8.0; ax = p - o - ba * h; } o = n; }
    float L = length(b - a) + length(c - b), w = s * L, pu = sin(w * 4.2) * 0.5 + 0.5, R1 = r * (0.86 + 0.30 * pu * pu); float g = fract(w * 1.9 + 0.3) - 0.5; bool dot1 = length(vec2(g / 1.9, length(ax.xy + vec2(0.02, -0.02)) - 0.0)) < r * 0.40;
    float vn = smoothstep(0.75, 0.95, abs(sin(atan(ax.y, ax.x) * 3.0 + w * 3.0))); add((d - R1 - 0.012 * vn) * 0.72, dot1 && ax.z < 0.0 ? M(2.0, 0.62, 1.0, 0.84) : vn > 0.6 ? M(4.0, 0.52, 0.16, 0.20) : M(4.0, 0.56, 0.30, 0.30));
}
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 6.6);
    add((tube(p, vec3(-0.75, -0.3, 5.1), vec3(-1.35, 2.0, 4.9), vec3(-0.35, 4.6, 5.0), 0.26, 0.21) - gRough) * 0.85, BONE); add((tube(p, vec3(0.95, -0.3, 5.2), vec3(1.55, 2.0, 5.0), vec3(0.55, 4.6, 5.1), 0.26, 0.21) - gRough) * 0.85, BONE); add((tube(p, vec3(2.9, -0.3, 5.4), vec3(3.4, 2.0, 5.2), vec3(2.3, 4.6, 5.2), 0.26, 0.21) - gRough) * 0.85, BONE);
    pipe(p, vec3(-2.6, 0.5, 5.3), vec3(-0.75, 1.0, 3.5), vec3(0.15, 2.0, 4.75), 0.20); pipe(p, vec3(0.15, 2.0, 4.75), vec3(1.0, 2.9, 5.7), vec3(1.9, 1.9, 4.75), 0.20); pipe(p, vec3(1.9, 1.9, 4.75), vec3(2.7, 1.0, 3.9), vec3(4.2, 1.6, 6.8), 0.20);
    pipe(p, vec3(-1.6, 3.9, 5.2), vec3(-0.9, 2.4, 3.9), vec3(-1.25, 1.5, 6.6), 0.13); pipe(p, vec3(-0.3, -0.25, 4.5), vec3(0.7, 1.4, 3.6), vec3(1.75, 0.6, 6.6), 0.14);
    return R;
}
