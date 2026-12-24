//! {"name":"借金の返し方","floor":3,"cam":[1.75,640,95,235],"key":[-1.8,3.8,1.4,0.042],"lamps":[[-0.55,1.52,3.75,0.50,"#cf7f45",1]],"fog":[240,60,0.05],"mark":["#2c1a14",0]}
// ろうそくの小机に、分厚い帳面と、さいころが二つ
void die(vec3 q, float s)
{
    float d = rbox(q, vec3(s), s * 0.28); vec3 a = abs(q); vec2 u = a.x > a.y && a.x > a.z ? q.yz : a.y > a.z ? q.xz : q.xy; float n = a.x > a.y && a.x > a.z ? (q.x > 0.0 ? 3.0 : 4.0) : a.y > a.z ? (q.y > 0.0 ? 5.0 : 2.0) : (q.z < 0.0 ? 6.0 : 1.0); u /= s; vec2 m = abs(u);
    float e = 9.0; if (n == 1.0 || n == 3.0 || n == 5.0) e = length(u); if (n >= 4.0) e = min(e, length(m - 0.50)); if (n == 6.0) e = min(e, length(vec2(m.x - 0.50, u.y))); if (n == 2.0 || n == 3.0) e = min(e, length(u.x * u.y > 0.0 ? m - 0.50 : m + 9.0)); add(d + 0.006 * smoothstep(0.22, 0.14, e), M(0.0, 0.95, 0.90, 0.76)); if (d < R.x + 0.02) gMark = smoothstep(0.20, 0.15, e);
}
vec2 scene(vec3 p)
{
    begin(p); floorDirt(p); wallDirt(p, 6.6); ribArch(p - vec3(0.05, 0, 5.6), 1.85, 3.4, 0.16);
    vec3 q = p - vec3(0.02, 0.0, 4.35);
    if (near(q, vec3(0, 1.35, 0), 1.35))
vec2 scene(vec3 p)
{
    begin(p); gStone = vec2(0.95, 0.44); floorStone(p); wallStone(p, 5.9); vec3 t = p - vec3(0.03, 0, 3.95); pTable(t, vec3(0.86, 0, 0.52), 0.90, WOOD); t.y -= 0.935;
    // 分厚い帳面：開いてある。びっしりの字
    vec3 b = t - vec3(0.06, 0.02, -0.02); b.xz = rot(b.xz, 0.10); if (near(b, vec3(0, 0.1, 0), 0.85)) { float ax = abs(b.x), th = 0.115 - 0.11 * pow(ax / 0.46, 3.0) - 0.05 * exp(-ax * 22.0); add(rbox(b - vec3(0, 0.0, 0), vec3(0.50, 0.012, 0.335), 0.008), LEATHER); float pg = max(max(b.y - th, -b.y), max(ax - 0.46, abs(b.z) - 0.305)) * 0.75; if (pg < R.x) { add(pg - 0.003 * step(0.0, sin(b.y * 300.0)) * 0.3, PAPER); float l = (b.z + 0.27) / 0.040, id = floor(l), f = (fract(l) - 0.5) * 0.040, x = ax; if (b.y > th - 0.02) { float w = step(0.32, noise(vec3(b.x * 34.0, id * 3.0, 2.0))); gMark = max(smoothstep(0.009, 0.004, abs(f + 0.005 * sin(b.x * 150.0 + id * 2.0))) * step(0.06, x) * step(x, 0.40) * step(0.0, id) * step(id, 13.0) * w, smoothstep(0.005, 0.002, abs(x - 0.30)) * 0.8 * step(abs(b.z), 0.27)); } } add((box(vec3(b.x - 0.02 - 0.02 * sin(b.z * 9.0), b.y - 0.085 + 0.10 * smoothstep(-0.26, -0.40, b.z), b.z + 0.20), vec3(0.016, 0.004, 0.22)) - 0.003) * 0.6, REDCLOTH); }
    // さいころ2つ・金貨の山・財布・羽根ペン
    die(rotY(t - vec3(-0.50, 0.075, -0.30), 0.45), 0.070); die(rotY(t - vec3(-0.30, 0.075, -0.40), -0.35), 0.070); for (int i = 0; i < 3; i++) { float k = float(i); vec3 c = t - vec3(0.66 + 0.09 * sin(k * 2.0), 0, -0.26 + 0.14 * k); float n = 2.0 + 2.0 * k; add(max(length(c.xz) - 0.058 - 0.004 * step(0.0, sin(c.y * 200.0)), max(c.y - n * 0.022, -c.y)) - 0.003, GOLD); } pCoins(t - vec3(0, 0.0, 0), vec3(0.50, 0.012, -0.38), 0.16, 5, 3.0);
    vec3 s = t - vec3(-0.66, 0.0, 0.10); if (near(s, vec3(0, 0.12, 0), 0.4)) pSack(s, 0.34, M(5.0, 0.52, 0.28, 0.20)); pCandle(t - vec3(-0.55, 0.0, 0.24), 0.46, 0.046); pCandle(t - vec3(-0.42, 0.0, 0.34), 0.24, 0.046); vec3 k = t - vec3(0.62, 0.0, 0.34); add(jar(k, 0.060, 0.11, 0.028), M(6.0, 0.16, 0.18, 0.30)); add(capsule(k, vec3(0, 0.08, 0), vec3(0.12, 0.40, 0.03), 0.006, 0.004), LINEN); vec3 fe = k - vec3(0.085, 0.31, 0.02); fe.xy = rot(fe.xy, 0.36); add(ball(fe, vec3(0.034, 0.125, 0.008)) * 0.7, LINEN);
    vec3 st = p - vec3(-0.95, 0, 5.0); if (near(st, vec3(0, 0.35, 0), 0.65)) pStool(st, 0.22, 0.60, WOOD); st = p - vec3(0.85, 0, 5.0); if (near(st, vec3(0, 0.35, 0), 0.65)) pStool(st, 0.22, 0.60, WOOD);
    return R;
}
