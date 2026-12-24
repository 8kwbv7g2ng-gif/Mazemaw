
void main()
{
    vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (800.0 / uRes.x);
    vec3 ro = vec3(0.0, uCam.x, 0.0), rd = normalize(vec3((px.x - uCam.w) / uCam.y, (uCam.z - px.y) / uCam.y, 1.0));
    float t = 0.5; vec2 r = vec2(1.0, 0.0);
    for (int i = 0; i < 240; i++) { r = scene(ro + rd * t); if (r.x < 0.0005 * t || t > 32.0) break; t += r.x * 0.72; }
    if (t > 32.0) { oGeo = vec4(0.0, 0.0, -1.0, 32.0); oMat = vec4(0.0, 1.0, 0.0, 0.0); oLit = vec4(0.0); return; }
    vec3 p = ro + rd * t; r = scene(p); float groove = gGroove, mark = gMark;
    vec2 e = vec2(0.0010 * t + 0.0008, 0.0);
    vec3 n = normalize(vec3(scene(p + e.xyy).x - scene(p - e.xyy).x, scene(p + e.yxy).x - scene(p - e.yxy).x, scene(p + e.yyx).x - scene(p - e.yyx).x));
    float ao = 0.0, w = 1.0;
    for (int i = 1; i <= 6; i++) { float d = 0.035 * float(i * i) * 0.5; ao += w * max(d - scene(p + n * d).x, 0.0); w *= 0.66; }      // 物が近いので、戦闘の背景より細かい陰にする
    ao = clamp(1.0 - ao * 2.2, 0.0, 1.0);
    // 主な光（やわらかい影つき）
    vec3 L = uKey - p; float ld = length(L); L /= ld;
    float sh = 1.0, s = 0.06;
    for (int i = 0; i < 60; i++) { float d = scene(p + n * 0.02 + L * s).x; sh = min(sh, 10.0 * d / s + 0.04); s += clamp(d, 0.03, 0.5); if (s > ld - 0.2 || sh < 0.02) break; }
    float key = clamp(sh, 0.0, 1.0) * max(dot(n, L), 0.0) / (1.0 + ld * ld * uKeyDrop), q3[3]; q3[0] = q3[1] = q3[2] = 0.0;
    for (int i = 0; i < 3; i++)
    {
        if (uLamps[i].w <= 0.0) continue;
        vec3 M = uLamps[i].xyz - p; float md = length(M); M /= md;
        float q = 1.0, u = 0.06;
        for (int k = 0; k < 32; k++) { if (u > md - 0.26) break; float d = scene(p + n * 0.02 + M * u).x; q = min(q, 9.0 * d / u + 0.05); u += clamp(d, 0.03, 0.4); if (q < 0.02) break; }
        q3[i] = uLamps[i].w * clamp(q, 0.0, 1.0) * (max(dot(n, M), 0.0) * 0.85 + 0.12) / (0.30 + md * md * 0.55);
    }
    oLit = vec4(key, q3[0], q3[1], q3[2]); oGeo = vec4(n, t); oMat = vec4(r.y, ao, mark, groove);
}
