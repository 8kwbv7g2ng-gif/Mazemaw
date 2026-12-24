// 背景（tools/backdrop）と敵（tools/enemy）の絵で、共通に使う計算。「//#common」と書いた所に入る（render.mjs）
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x)
{
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.29 + noise(p * 4.1 + 3.7) * 0.16; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - mix(ra, rb, h); }
float box(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float ellipse(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
/** 近いほう（x=距離、y=材質） */
vec2 opU(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

/** 先に来た冒険者の剣：刃・つば（材質11＝鉄）・にぎり（12＝革）。base に刺さり、dir へのびる */
vec2 sword(vec3 p, vec3 base, vec3 dir)
{
    vec3 u = normalize(dir), s = normalize(cross(u, vec3(0.0, 0.0, 1.0))), q = p - base;
    float h = dot(q, u), x = dot(q, s), z = dot(q, cross(u, s));
    float blade = box(vec3(x, h - 0.32, z), vec3(0.036 - 0.004 * step(0.86, noise(vec3(h * 40.0, x * 9.0, 1.0))), 0.36, 0.006)) - 0.004;
    float guard = box(vec3(x, h - 0.70, z), vec3(0.13, 0.016, 0.022)) - 0.008;
    float grip = capsule(vec3(x, h, z), vec3(0, 0.70, 0), vec3(0, 0.88, 0), 0.021, 0.021), pom = length(vec3(x, h - 0.91, z)) - 0.034;
    vec2 r = vec2(min(blade, min(guard, pom)), 11.0);
    return opU(r, vec2(grip, 12.0));
}

// ---- 平らな絵の上の、むら ----
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.55 + n2(p * 2.1 + 5.0) * 0.28 + n2(p * 4.3 + 9.0) * 0.17; }
float f3(vec3 p) { return noise(p) * 0.6 + noise(p * 2.2 + 4.0) * 0.4; }
/** ひび：もようの境目だけを、細い線にする */
float crack(vec3 p, float w) { return 1.0 - smoothstep(0.0, w, abs(f3(p) - 0.5)); }
