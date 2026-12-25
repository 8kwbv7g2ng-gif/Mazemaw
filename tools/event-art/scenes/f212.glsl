//! {"name":"酸の池","floor":1,"cam":[1.65,560,140,235],"key":[0.4,4.4,7.0,0.024],"lamps":[[-0.6,0.45,4.2,0.75,"#a8d040",0.15],[1.0,0.45,5.8,0.85,"#a8d040",0.15],[-0.4,0.5,6.8,0.7,"#a8d040",0]],"fog":[250,120,0.07],"motes":["#d0f070",0.22,1.0,0.9],"mist":["#7f9a3a",0.55,0.75,1.3],"pal":{"glow":"#b0d060"}}
// 黄緑に泡立つ池。骨の柱だけが、水面から出ている
vec2 scene(vec3 p)
{
    begin(p); wallDirt(p, 9.0); sideDirt(p, -3.6);
    // 池：まるい泡がわく
    float b = 0.0; vec2 g = p.xz * 2.1; for (int k = 0; k < 4; k++) { vec2 i = floor(g - 0.5) + vec2(k % 2, k / 2); if (h2(i + 3.0) > 0.36) continue; vec2 e = g - i - 0.5 - (vec2(h2(i), h2(i + 9.0)) - 0.5) * 0.7; float r = 0.12 + 0.24 * h2(i + 5.0); b = max(b, sqrt(max(r * r - dot(e, e), 0.0)) * 0.44); }
    float wv = 0.018 * sin(p.x * 5.0 + 2.0 * noise(p * 1.5)) * sin(p.z * 3.6); add((p.y - 0.02 - wv - b) * 0.65, b > 0.015 ? M(6.0, 0.70, 0.88, 0.26) : M(4.0, 0.58, 0.78, 0.16));
    // 手前の岸
    float sh = p.z - 2.75 - 0.32 * sin(p.x * 1.9 + 0.5) - 0.2 * noise(p * 2.0); addS(max(sh, p.y - 0.14 - gRough) * 0.7, 5.0, 0.12);
    // 骨の柱：背骨の節をつんだ形
    for (int i = 0; i < 6; i++) { vec4 c = i == 0 ? vec4(-0.62, 3.9, 0.42, 0.27) : i == 1 ? vec4(0.10, 4.7, 0.62, 0.27) : i == 2 ? vec4(-0.50, 5.8, 0.80, 0.25) : i == 3 ? vec4(0.55, 6.7, 1.0, 0.27) : i == 4 ? vec4(-1.45, 6.4, 2.6, 0.30) : vec4(1.65, 5.4, 2.9, 0.30); vec3 q = p - vec3(c.x, 0, c.y); if (!near(q, vec3(0, c.z * 0.5, 0), c.z * 0.5 + 0.75)) continue; float y = mod(q.y, 0.34) - 0.17, d = max(length(q.xz) - c.w * (0.78 + 0.28 * smoothstep(0.04, 0.15, abs(y))), q.y - c.z); d = smin(d, max(capsule(vec3(abs(q.x), y, q.z), vec3(0.1, 0, 0), vec3(c.w + 0.22, 0.05, 0.02), 0.06, 0.03), q.y - c.z), 0.06); add((d - gRough * 0.6) * 0.8, BONE); add(torus(q - vec3(0, 0.03, 0), c.w + 0.05, 0.022), M(2.0, 0.80, 0.95, 0.45)); }
    // とけかけの靴と盾
    vec3 h = p - vec3(0.75, 0.10, 3.35); h.xy = rot(h.xy, 0.5); if (near(h, vec3(0), 0.6)) { add(max(ball(h, vec3(0.30, 0.30, 0.06)), 0.0 - 9.0), RUST); add(torus(h.xzy, 0.29, 0.022), IRON); }
    return R;
}
