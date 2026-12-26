// 見本に使う絵を、背景なしで描き出す。形と塗りは、カードの絵（tools/card-art）と同じものを使う。ゲームには入れない。
// 鷲は左向きに描く（左上の光がよく当たる）。見本では、左右を返して右を向かせる。
// 使い方：node Tools/style-samples/summon-look/sprites.mjs <出す場所>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const OUT = process.argv[2], art = new URL("../../../tools/card-art/", import.meta.url), read = f => readFileSync(new URL(f, art), "utf-8"), f = n => Number(n).toFixed(4);
const SCALE = Number(process.env.SCALE || 2.6), SS = 2, HEAL = { deep: "#0f2b2e", role: "#3f8f8a", pale: "#a9e6dc" }, LUCK = { deep: "#16301a", role: "#5f9a55", pale: "#d6f0b0" };
// 羽ばたき：体から遠い所ほど、上下に動かす（形の式は変えずに、調べる場所のほうを曲げる）
const FLAP = "vec3 flapped(vec3 q, float a) { float x = max(abs(q.x) - 0.16, 0.0); q.y -= a * x * (0.75 + 0.35 * x); q.z += abs(a) * 0.10 * x; return eagle(q); }\n";
const eagle = (a, rz = 0, ry = -0.55, rx = 0, s = 0.80, y = -0.22) => [`flapped(q, ${f(a)})`, 0, y, 0, rz, ry, rx, s];
const JOBS = {
    // 羽ばたきの1周（上 → 下 → 上）。8コマ
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ["fly" + i, { c: HEAL, o: [eagle(0.62 * Math.cos(i / 8 * Math.PI * 2) + 0.06, 0.05)] }])),
    dive: { c: HEAL, o: [eagle(-0.72, 1.85, -0.30, 0.15, 0.80, 0.0)] },          // 羽を後ろへ流して、頭からつっこむ
    claw: { c: HEAL, o: [eagle(0.72, 0.42, -0.60, -0.45, 0.80, -0.22)] },        // 羽を上げ、つめを前へ
    hat: { c: LUCK, o: [["hat(q)", 0, -0.2, 0, Math.PI + 0.06, 0.3, 0.42, 0.98]] }, dove: { c: LUCK, o: [["chick(q)", 0, 0, 0, 0.1, 0, 0, 1.1]] }, coin: { c: LUCK, o: [["coin(q)", 0, 0, 0, 0, 0, 0, 1.7]] },
};
const place = ([call, x, y, z, rz, ry, rx, s]) => `q = p - vec3(${f(x)}, ${f(y)}, ${f(z)}); q.xy = rot(${f(rz)}) * q.xy; q.xz = rot(${f(ry)}) * q.xz; q.yz = rot(${f(rx)}) * q.yz; q /= ${f(s)}; h = ${call}; h.x *= ${f(s)}; r = U(r, h);\n`;
const shape = o => { const s = read("parts.glsl"), i = s.lastIndexOf("vec3 map("); return (s.slice(0, i) + FLAP + s.slice(i)).replace("/*MAP*/", o.map(place).join("")); };
const paint = (() => { const s = read("paint.glsl"), i = s.lastIndexOf("void main()"); return s.slice(0, i) + `void main()
{
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x); vec4 g = geo(p), m = mat_(p); float hit = g.w < 90.0 ? 1.0 : 0.0, l = line_(p, g) * 0.95;
    vec3 col = hit > 0.5 ? body(p, g, m) : INK; col = mix(col, INK, l); col *= 1.0 + (f2(p * 2.6) - 0.5) * 0.14; float a = max(hit, l); o = vec4(clamp(col, 0.0, 1.0) * a, a);
}`; })();

async function draw({ shape, paint, c, w, h, ss })
{
    const W = w * ss, H = h * ss, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false }); gl.getExtension("EXT_color_buffer_float");
    const prog = src => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    const g = tex(), m = tex(); gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, m, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, W, H);
    const u = (p, n) => gl.getUniformLocation(p, n), a = prog(shape); gl.useProgram(a); gl.uniform2f(u(a, "uRes"), W, H); gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < H; y += 84) for (let x = 0; x < W; x += 196) { gl.scissor(x, y, 196, 84); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const b = prog(paint), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255); gl.useProgram(b); gl.uniform2f(u(b, "uRes"), W, H);
    gl.uniform3fv(u(b, "uDeep"), rgb(c.deep)); gl.uniform3fv(u(b, "uRole"), rgb(c.role)); gl.uniform3fv(u(b, "uPale"), rgb(c.pale)); gl.uniform2fv(u(b, "uC"), [49, 41]); gl.uniform1f(u(b, "uGlow"), 1); gl.uniform4fv(u(b, "uLamp"), [0, 0, 0, 0]); gl.uniform3fv(u(b, "uLampCol"), [1, 0.55, 0.28]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); gl.uniform1i(u(b, "uGeo"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m); gl.uniform1i(u(b, "uMat"), 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h); gl.getExtension("WEBGL_lose_context")?.loseContext(); return out.toDataURL("image/webp", 0.86);
}
mkdirSync(OUT, { recursive: true });
const want = process.env.IDS?.split(","), queue = Object.entries(JOBS).filter(([n]) => !want || want.includes(n)), browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () =>
    {
        const page = await browser.newPage(); page.setDefaultTimeout(0);
        for (let j; (j = queue.shift());) writeFileSync(OUT + "/" + j[0] + ".webp", Buffer.from((await page.evaluate(draw, { shape: shape(j[1].o), paint, c: j[1].c, w: Math.round(98 * SCALE), h: Math.round(84 * SCALE), ss: SS })).split(",")[1], "base64"));
    }));
}
finally { await browser.close(); }
