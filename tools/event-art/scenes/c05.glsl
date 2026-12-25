//! {"name":"息をする壁","floor":3,"cam":[1.45,560,215,235],"key":[-2.4,3.8,1.4,0.035],"lamps":[[-0.05,1.55,4.75,0.55,"#e0a050",0.8]],"fog":[240,200,0.02]}
// ふくらんで縮む石の壁。目地のすき間の奥に、小さな光
vec2 scene(vec3 p)
{
    begin(p); floorStone(p);
    vec2 q = p.xy - vec2(-0.05, 1.55); float r = length(q * vec2(0.80, 1.0)), bul = 1.25 * exp(-r * r * 0.62), wv = 0.05 * sin(r * 9.0) * exp(-r * 0.7);
    // ふくらんだ所ほど、石のすき間が開く
    float g, row = floor(p.y / 0.36), jit = h1(row + 9.0) * 0.7; vec2 c = vec2(p.x / 0.80 + mod(row, 2.0) * 0.5 + jit, p.y / 0.36), f = (fract(c) - 0.5) * vec2(0.80, 0.36), e = vec2(0.40, 0.18) - abs(f); float gap = min(e.x, e.y), op = 0.085 * exp(-r * r * 1.1);
    float d = 6.1 - bul - wv - p.z - stoneFace(p.xy, 9.0, g) + 0.55 * smoothstep(op, op * 0.35, gap) * step(0.012, op); addG(d * 0.62, 2.0, g * (1.0 - smoothstep(0.02, 0.05, op)));
    // 奥の光
    add(max(6.1 - bul + 0.30 - p.z, r - 0.85), M(2.0, 0.98, 0.68, 0.32));
    // はき出された砂と小石
    for (int i = 0; i < 8; i++) { float k = float(i); vec3 o = vec3(mix(-1.3, 1.5, h1(k + 1.0)), 0.06, mix(3.4, 4.2, h1(k + 7.0))); add(rbox(rotY(p - o, k), vec3(0.05 + 0.08 * h1(k), 0.05, 0.07), 0.02) - gRough * 0.5, 3.0); }
    return R;
}
