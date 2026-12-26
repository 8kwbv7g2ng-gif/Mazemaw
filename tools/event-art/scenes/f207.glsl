//! {"name":"灯火隊の日記","floor":1,"cam":[1.35,760,30,235],"key":[-1.4,3.0,1.6,0.06],"lamps":[[0.62,0.35,3.35,0.20,"#cf7f45",0]],"fog":[250,60,0.05],"mark":["#1a1622",0]}
// 骨のくぼみに落ちた、濡れた日記。かたわらに、割れたランタン
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 5.6);
    // くぼみを囲む骨
    for (int i = 0; i < 5; i++) { float a = -1.25 + 0.62 * float(i); vec3 b = vec3(sin(a) * 1.35, 0.0, 3.6 + cos(a) * 1.15), t = vec3(sin(a) * 1.05, 1.15 + 0.3 * h1(float(i)), 3.75 + cos(a) * 0.95); add((tube(p, b - vec3(0, 0.2, 0), b * vec3(1.35, 0, 1.0) + vec3(0, 0.7, 0.15), t, 0.12, 0.045) - gRough * 0.5) * 0.85, BONE); }
    // 水たまり
    vec2 u = p.xz - vec2(0.10, 3.25); float a = atan(u.y, u.x); add(max(length(u * vec2(1.0, 1.7)) - 0.78 - 0.16 * sin(a * 3.0 + 1.0), abs(p.y - 0.05) - 0.035) * 0.8, M(4.0, 0.16, 0.26, 0.28));
    // 開いた日記
    vec3 q = p - vec3(-0.08, 0.10, 3.22); q.xz = rot(q.xz, 0.32); q.yz = rot(q.yz, 0.28); if (near(q, vec3(0), 0.95))
    {
        pOpenBook(q, 0.46, M(5.0, 0.42, 0.20, 0.14));
        if (R.y == PAPER) { vec2 c = q.xz; float x = abs(c.x) - 0.235, m = 0.0, side = step(0.0, c.x); float l = c.y / 0.058, id = floor(l), f = (fract(l) - 0.5) * 0.058; float wild = side * smoothstep(0.10, -0.25, c.y), w = f + 0.010 * sin(c.x * 95.0 + id * 5.0) * (1.0 + 2.4 * wild) + 0.030 * wild * sin(c.x * 13.0 + id); if (abs(x) < 0.175 - 0.06 * h2(vec2(id, side)) && abs(c.y) < 0.245) m = smoothstep(0.0085, 0.004, abs(w)) * step(0.16, noise(vec3(c.x * 34.0, id, side))); float bl = smoothstep(0.075, 0.05, length(c - vec2(0.27, -0.17)) - 0.02 * noise(vec3(c * 30.0, 1.0))); gMark = max(m, bl * 0.85); }
        add(tube(q, vec3(0.01, 0.05, -0.28), vec3(0.03, 0.06, -0.42), vec3(0.09, -0.03, -0.52), 0.010, 0.010), REDCLOTH);
    }
    // 割れたランタン：横だおし。火は無い
    vec3 l = p - vec3(0.80, 0.17, 3.45); l.xz = rot(l.xz, -0.5); l.xy = rot(l.xy, 1.42); if (near(l, vec3(0), 0.75)) { vec2 k = lantern(l, vec3(0), 1.45); if (k.y == 10.0) k.x = 1.0; add(k.x, k.y); vec2 e = lantern(l, vec3(0, 0.0, 0), 1.45); }
    for (int i = 0; i < 6; i++) { float k = float(i); vec3 g = p - vec3(mix(0.45, 1.05, h1(k)), 0.07, mix(2.95, 3.30, h1(k + 5.0))); g.xz = rot(g.xz, k); g.xy = rot(g.xy, 0.3); add(max(abs(g.y) - 0.006, max(abs(g.x) * 1.5 + g.z, -g.z) - 0.05 - 0.03 * h1(k + 2.0)) * 0.7, M(6.0, 0.55, 0.68, 0.66)); }
    return R;
}
