//! {"name":"灯火隊の野営跡","floor":3,"cam":[1.60,560,200,235],"key":[-2.4,4.6,1.6,0.028],"lamps":[],"fog":[330,150,0.10],"beams":[[150,-40,215,330,40,130,0.13]],"mark":["#e8b25a",0]}
// 石の広間。しぼんだ天幕と、消えたたき火。ランタンの印の旗
vec2 scene(vec3 p)
{
    begin(p); floorStone(p); wallStone(p, 7.0); columnStone(p - vec3(-2.9, 0, 6.2), 0.42); columnStone(p - vec3(2.7, 0, 6.2), 0.42);
    // 旗ざおと旗
    vec3 f = p - vec3(-0.75, 0, 5.3); f.xy = rot(f.xy, 0.05); add(capsule(f, vec3(0), vec3(0, 2.95, 0), 0.040, 0.030), WOOD); add(capsule(f, vec3(-0.10, 2.80, -0.03), vec3(1.05, 2.80, -0.03), 0.026, 0.022), WOOD);
    vec3 g = f - vec3(0.50, 2.79, -0.03); float fl = flag(g, 0.42, 1.25); if (fl < R.x) { add(fl, REDCLOTH); gMark = smoothstep(0.085, 0.055, emblem((g.xy - vec2(0, -0.58)) / 0.27)); }
    // しぼんだ天幕：傾いた支柱に、布がかぶさる
    vec3 t = p - vec3(0.95, 0, 5.0);
    if (near(t, vec3(0, 0.5, 0), 1.75))
    {
        float rd = length(t.xz / vec2(1.25, 0.85)), h = 1.15 * exp(-pow(length((t.xz - vec2(-0.25, 0.1)) / vec2(0.42, 0.45)), 1.3)) + 0.55 * exp(-pow(length((t.xz - vec2(0.55, 0.05)) / vec2(0.45, 0.5)), 1.5)) + 0.10;
        float an = atan(t.z, t.x + 0.25), fo = 0.055 * sin(an * 10.0 + noise(t * 2.0) * 4.0) * smoothstep(0.05, 0.5, rd) + 0.05 * (noise(t * 3.5) - 0.5); float d = max(t.y - h - fo, (rd - 1.0 - 0.05 * sin(an * 13.0)) * 0.85); add(d * 0.5, M(0.0, 0.66, 0.58, 0.44));
        add(capsule(t, vec3(-0.27, 0, 0.1), vec3(-0.21, 1.52, 0.08), 0.030, 0.026), WOOD);
    }
    vec3 c = p - vec3(-0.35, 0, 3.75); if (near(c, vec3(0, 0.1, 0), 0.85)) pCampfire(c, 0.0);
    vec3 s = p - vec3(-1.25, 0, 4.35); if (near(s, vec3(0, 0.3, 0), 0.75)) { pSack(rotY(s, 0.6), 0.95, M(0.0, 0.50, 0.40, 0.28)); add(capsule(s, vec3(-0.30, 0.09, -0.28), vec3(0.26, 0.09, -0.36), 0.095, 0.095), M(0.0, 0.36, 0.40, 0.42)); }
    vec3 b = p - vec3(0.45, 0.0, 3.55); if (near(b, vec3(0), 0.5)) pBowl(rotZ(b, 0.5) - vec3(0, 0.03, 0), 0.13, IRON);
    return R;
}
