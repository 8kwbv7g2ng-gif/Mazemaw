//! {"name":"ひかり苔の寝床","floor":3,"cam":[1.75,560,150,235],"key":[0.0,3.9,4.2,0.10],"lamps":[[-0.6,0.55,4.4,0.75,"#58b8c8",0.35],[0.9,0.5,5.4,0.7,"#58b8c8",0.3]],"fog":[250,190,0.04],"motes":["#8fe0e0",0.30,0.9,1.0],"beams":[[262,-30,258,330,7,12,0.22,"#a8d8e8"]],"water":["#3f8fa0",-0.05]}
// 丸い小部屋の床一面に、青白く光る苔。天井から細い水
vec2 scene(vec3 p)
{
    begin(p); vec3 c = p - vec3(0.2, 0, 5.0); vec2 e0 = vec2((c.x - max(c.x, 0.0) * 0.45), c.z); float r = length(e0), g, an = atan(e0.x, e0.y);
    float w = 2.75 - r - stoneFace(vec2(an * 2.75, p.y), 9.0, g); addG(p.z > 3.0 ? w : w + 9.0, 2.0, g);
    vec2 u = c.xz - vec2(0.05, 0.10); float pool = length(u * vec2(1.0, 1.25)) - 0.72 - 0.10 * noise(vec3(atan(u.y, u.x) * 1.4, 1.0, 2.0));
    // 苔：こんもりした、いくつもの盛り上がり。水の所はくぼむ
    float m = 0.0; for (int k = 0; k < 2; k++) { float sc = k == 0 ? 2.6 : 5.2; vec2 q = p.xz * sc + float(k) * 4.0, i = floor(q), f = fract(q) - 0.5; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 e = f - o - (vec2(h2(i + o), h2(i + o + 9.0)) - 0.5) * 0.7; float ra = 0.45 + 0.35 * h2(i + o + 4.0); m = max(m, sqrt(max(ra * ra - dot(e, e), 0.0)) * (k == 0 ? 0.42 : 0.22)); } }
    float moss = p.y - m * smoothstep(-0.05, 0.55, pool) - 0.012 * noise(p * 40.0) + 0.45 * smoothstep(0.02, -0.35, pool);
    float lum = smoothstep(0.10, 0.26, m) * smoothstep(0.0, 0.3, pool); add(moss * 0.6, pool < 0.02 ? 3.0 : lum > 0.62 + 0.3 * noise(p * 9.0) ? M(2.0, 0.42, 0.80, 0.80) : M(3.0, 0.20, 0.52, 0.52));
    // 壁にも、少しはい上がる
    float wm = w - 0.05 - 0.10 * noise(p * 5.0); if (p.y < 0.5 + 0.7 * noise(vec3(an * 5.0, 1.0, 3.0)) && p.z > 3.0) add(wm * 0.7, M(3.0, 0.18, 0.44, 0.46));
    add(capsule(p, vec3(0.25, 0, 5.1), vec3(0.23, 5.0, 5.1), 0.016, 0.022) + 0.006 * sin(p.y * 13.0), M(2.0, 0.50, 0.74, 0.82));
    for (int i = 0; i < 6; i++) { float k = float(i); vec3 o = vec3(mix(-1.7, 1.5, h1(k + 2.0)), 0.10, mix(3.5, 4.5, h1(k + 8.0))), q = p - o; if (length(q) > 0.5) { R.x = min(R.x, length(q) - 0.38); continue; } float h = 0.10 + 0.14 * h1(k); add(capsule(q, vec3(0), vec3(0, h, 0), 0.020, 0.016), M(0.0, 0.70, 0.80, 0.76)); add(smax(ball(q - vec3(0, h, 0), vec3(0.085, 0.060, 0.085)), -(q.y - h + 0.01), 0.02), M(2.0, 0.55, 0.88, 0.86)); }
    return R;
}
