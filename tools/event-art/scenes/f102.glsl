//! {"name":"日のさす中庭","floor":0,"cam":[1.75,560,150,240],"key":[-0.7,6.6,3.8,0.004],"keyCol":"#ffe0a0","lamps":[[0.0,1.6,4.6,0.30,"#ffe4b0",0]],"fog":[250,60,0.05],"beams":[[190,-60,248,345,60,150,0.34,"#e8d8b0"],[262,-60,300,330,16,54,0.16,"#e8d8b0"]],"motes":["#fff0c8",0.22,0.8,0.8],"look":[1.18,1.05,1.0]}
// 割れた天井から落ちる光の柱。石畳のすき間に、白い小さな花
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 7.6); sideStone(p, -3.0);
    for (int i = 0; i < 3; i++) { vec3 c = p - vec3(-2.15 + 2.3 * float(i) * (i == 2 ? 1.1 : 1.0), 0, 6.7); if (i == 1) { c.x -= 0.0; float cut = c.y - 2.0 - 0.35 * noise(c * 3.0); vec2 k = R; float kg = gGroove; columnStone(c, 0.36); R.x = k.x < R.x ? k.x : max(R.x, cut); if (k.x < R.x) { R = k; gGroove = kg; } } else columnStone(c, 0.36); }
    // 割れた天井。ふちは、ぎざぎざ
    vec2 h = p.xz - vec2(-0.15, 4.9); float a = atan(h.y, h.x), ho = length(h) - 1.25 - 0.35 * noise(vec3(cos(a) * 2.2, sin(a) * 2.2, 3.0)); { float g, d = 3.55 - p.y - stoneFace(p.xz, 2.0, g) * 1.3; addG(max(d, -ho) , 2.0, g); } add(max(7.0 - p.y, ho - 0.6), M(2.0, 1.0, 0.95, 0.80));
    // 花：光の当たる所に集まる
    for (int k = 0; k < 2; k++) { float cs = k == 0 ? 0.40 : 0.33; vec2 i0 = floor(p.xz / cs); for (int y = -1; y <= 0; y++) for (int x = -1; x <= 0; x++) { vec2 id = i0 + vec2(x, y) + (fract(p.xz / cs) .x > 0.5 ? vec2(1, 0) : vec2(0)) + (fract(p.xz / cs).y > 0.5 ? vec2(0, 1) : vec2(0)), ce = (id + 0.5 + (vec2(h2(id), h2(id + 3.0)) - 0.5) * 0.5) * cs; float dd = length((ce - vec2(0.02, 4.35)) * vec2(1.0, 0.9)); if (h2(id + 8.0 + float(k)) > 1.05 - 0.62 * dd) continue; if (p.y > 0.42) { R.x = min(R.x, p.y - 0.30); continue; } pFlower(p - vec3(ce.x, 0.0, ce.y), 0.12 + 0.16 * h2(id + 5.0), 0.105 + 0.035 * h2(id + 6.0), M(2.0, 0.86, 0.86, 0.80), M(2.0, 0.24, 0.38, 0.18)); } }
    { float d = p.y - 0.045 * smoothstep(1.6, 0.4, length(p.xz - vec2(0.0, 4.4))) * noise(p * 11.0) - 0.02; add(d, M(3.0, 0.30, 0.46, 0.22)); if (length(p.xz - vec2(0.0, 4.4)) > 1.7) { } }
    rubble(p, vec3(-1.35, 0, 5.3), 0.55, 0.40, 2.0); rubble(p, vec3(1.35, 0, 5.4), 0.55, 0.35, 6.0);
    return R;
}
