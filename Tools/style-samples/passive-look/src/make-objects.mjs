// 見本で使うパッシブの絵3つを作る（キリの1階の3つ）。立体と塗りは、カードの絵の道具（tools/card-art/）をそのまま借りる。
// 1つにつき2枚：obj_<番号>.webp＝物だけ（背景が透明）、card_<番号>.webp＝たて長の絵札（背景つき）
// 使い方（リポジトリの一番上で）：node Tools/style-samples/passive-look/src/make-objects.mjs <出す場所>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const OUT = process.argv[2] || ".", SCALE = Number(process.env.SCALE || 6), SS = Number(process.env.SS || 1.5), dir = new URL("../../../../tools/card-art/", import.meta.url);
const read = f => readFileSync(new URL(f, dir), "utf-8"), f = n => { const s = String(+Number(n).toFixed(4)); return s.includes(".") ? s : s + ".0"; };

// 足りない部品：手札のカード（うずまきの迷路の模様）と、大きな羽根
const MORE = `
vec3 gcard(vec3 q, float m)
{
    float b = box2(q.xy, vec2(0.46, 0.66)) - 0.06, z = q.z + 0.05 * q.y * q.y; vec3 r = vec3(max(b, abs(z) - 0.022) * 0.8, m, 0.0); r = U(r, vec3(max(abs(b + 0.03) - 0.030, abs(z) - 0.034) * 0.8, 8.0, 0.0));
    vec2 u = abs(q.xy); float k = max(u.x, u.y * 0.80), s = min(abs(k - 0.10), min(abs(k - 0.21), abs(k - 0.32))) - 0.022; if (q.x > 0.0 && abs(q.y + 0.02) < 0.05 && k < 0.29) s = 0.05;
    return U(r, vec3(max(s, abs(z) - 0.034) * 0.6, 8.0, 0.0));
}
vec3 plume(vec3 q)
{
    q.y -= 0.16 * q.x * q.x - 0.10 * q.x; float u = clamp((q.x - 0.10) / 1.85, 0.0, 1.0), hw = 0.40 * pow(sin(3.14159 * pow(u, 0.66)), 0.75) + 0.004, nt = 0.07 * smoothstep(0.32, 0.5, abs(fract(q.x * 3.7 - abs(q.y) * 1.7) - 0.5));
    vec3 r = vec3(max(max(abs(q.y) - hw + nt, abs(q.z + 0.14 * q.y) - 0.024), max(0.10 - q.x, q.x - 1.95)) * 0.5, 29.0, 0.0); if (q.x > 1.42 + 0.10 * sin(q.y * 14.0)) r.y = 28.0;
    return U(r, vec3(cap(q, vec3(-0.42, 0.0, -0.01), vec3(1.85, 0.0, -0.02), 0.045, 0.014), 8.0, 0.0));
}
`;
const place = ([call, x, y, z, rz = 0, ry = 0, rx = 0, s = 1]) => `    q = p - vec3(${f(x)}, ${f(y)}, ${f(z)}); q.xy = rot(${f(rz)}) * q.xy; q.xz = rot(${f(ry)}) * q.xz; q.yz = rot(${f(rx)}) * q.yz; q /= ${f(s)}; h = ${call}; h.x *= ${f(s)}; r = U(r, h);\n`;
const N = (x, y, rz, s = 1, z = 0, rx = 0.5, ry = 0) => ["kunai(q)", x, y, z, rz, ry, rx, s];
const color = { deep: "#1c0f18", role: "#b04a48", pale: "#ffd9b8" }, PI = Math.PI;

// 1＝手数の達人（扇に開いた、たくさんの小刀）、2＝先手の連撃（いちばん先に抜いた3枚の手札）、3＝軽業（羽根の上にのる小刀）
const fan = (n, spread, r, y0, s) => Array.from({ length: n }, (_, i) => { const a = (i / (n - 1) - 0.5) * spread; return N(Math.sin(a) * r, y0 + Math.cos(a) * r, PI / 2 - a, s, Math.abs(i - (n - 1) / 2) * 0.10, 0.55); });
const cards3 = (dy, s) => [[-0.70, -0.08, 0.34, 0.20], [0.70, -0.08, -0.34, 0.20], [0, 0.10, 0, -0.05]].map(([x, y, a, z], i) => ["gcard(q, " + (i === 2 ? "16.0" : "13.0") + ")", x * s, y * s + dy, z, a, i === 0 ? 0.18 : i === 1 ? -0.18 : 0, 0.10, 1.02 * s]);
const feather = (dy, s) => [["plume(q)", -0.30 * s, -1.02 * s + dy, 0, 1.36, 0, 0.35, 1.0 * s], N(-0.30 * s, 0.84 * s + dy, -0.07, 1.05 * s, -0.3, 0.5)];
const ART = {
    1: { obj: fan(7, 2.35, 0.40, -0.62, 1.0), card: fan(7, 2.15, 0.36, -0.75, 1.05), c: [49, 66], color: {}, wide: "slash(col, p, W(-2.0, 1.7), W(1.9, 0.2), -9.0, 3.4); slash(col, p, W(-2.0, 0.5), W(2.0, 1.5), 8.0, 3.0); slash(col, p, W(-1.9, -0.9), W(2.0, 0.3), -8.0, 2.8); speed(col, p, 0.30, 7.0, 0.5);",
        back: "arcS(col, p, W(0.0, -0.75), 46.0, 2.85, 0.30, 13.0); slash(col, p, W(-1.8, 2.05), W(1.7, 0.95), -7.0, 3.0); slash(col, p, W(-1.7, 0.75), W(1.85, 1.95), 7.0, 2.4);", front: "twinkle(col, p, W(0.0, 0.95), 12.0); cinders(col, p, 4.0, 16.0);" },
    2: { obj: cards3(-0.02, 1.0), card: [...cards3(-0.30, 1.0), N(-1.05, 0.98, 0.42, 0.95, -0.55)], c: [58, 56], color: { deep: "#1f130c", role: "#b8712c", pale: "#ffe6a8" }, wide: "speed(col, p, 0.10, 5.0, 1.0); slash(col, p, W(-2.0, -0.35), W(2.0, 0.25), 3.0, 3.6);",
        back: "speed(col, p, 0.42, 5.0, 0.9); slash(col, p, W(-1.9, 0.55), W(1.85, 2.15), 5.0, 3.2);", front: "spark(col, p, W(0.30, 1.52), 18.0);" },
    3: { obj: feather(0, 1.0), card: feather(0.15, 0.98), c: [49, 70], color: { deep: "#10151d", role: "#5f8290", pale: "#e4f2f4" }, wide: "wind(col, p, W(0.0, -0.9), vec2(50.0, 17.0), -0.12, 3.0, false); wind(col, p, W(0.0, -0.9), vec2(50.0, 17.0), -0.12, 3.0, true); speed(col, p, 1.25, 3.0, 0.55);",
        back: "wind(col, p, W(0.0, -0.45), vec2(40.0, 15.0), -0.12, 3.0, false); wind(col, p, W(0.05, 0.95), vec2(26.0, 9.0), 0.10, 2.0, false);", front: "wind(col, p, W(0.0, -0.45), vec2(40.0, 15.0), -0.12, 3.0, true); twinkle(col, p, W(0.72, 0.72), 12.0);" },
    4: { obj: [["plume(q)", -0.75, 0, 0, 0, 0, 0.35, 1.0]], c: [49, 49] },      // 羽根1枚（影の案で、翼にする）
};
const jobs = Object.entries(ART).flatMap(([k, a]) => [["obj", 98], ["card", 142], ["panel", 98]].map(([kind, H]) =>
{
    const mid = H / 2, clear = kind === "obj";
    const size = s => s.replaceAll("84.0", H.toFixed(1)).replaceAll("43.0", mid.toFixed(1)).replace("vec2(49.0, 42.0)) / vec2(58.0, 50.0)", `vec2(49.0, ${f(mid)})) / vec2(62.0, ${f(H * 0.62)})`);
    let paint = size(read("paint.glsl")).replace("/*BACK*/", clear ? "" : (kind === "panel" ? a.wide : a.back) ?? "").replace("/*FRONT*/", clear || kind === "panel" ? "" : a.front ?? "");
    if (clear) paint = paint.replace("o = vec4(clamp(col, 0.0, 1.0), 1.0);", "float al = g.w < 90.0 ? 1.0 : line_(p, g) * 0.95; o = vec4(clamp(col, 0.0, 1.0) * al, al);").replace(/col \*= mix\(0\.50, 1\.0[^\n]*\n/, "\n");
    return { id: kind + "_" + k, H, shape: size(read("parts.glsl")).replace("vec3 map(vec3 p)", MORE + "vec3 map(vec3 p)").replace("/*MAP*/", (a[kind] ?? []).map(place).join("")), paint, c: kind === "panel" ? [54, 46] : a.c, color: { ...color, ...a.color } };
})).filter(j => ART[j.id.slice(-1)][j.id.split("_")[0] === "panel" ? "wide" : j.id.split("_")[0]] !== undefined).filter(j => !process.env.IDS || process.env.IDS.split(",").includes(j.id));

async function draw({ job, w, h, ss, color })
{
    const W = Math.round(w * ss), H = Math.round(h * ss), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false }); gl.getExtension("EXT_color_buffer_float");
    const prog = src => { const p = gl.createProgram(); for (const [type, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]]) { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(job.id + "\n" + gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    const g = tex(), m = tex(); gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, m, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, W, H);
    const u = (p, n) => gl.getUniformLocation(p, n), a = prog(job.shape); gl.useProgram(a); gl.uniform2f(u(a, "uRes"), W, H); gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < H; y += 84) for (let x = 0; x < W; x += 196) { gl.scissor(x, y, 196, 84); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const b = prog(job.paint), rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255); gl.useProgram(b); gl.uniform2f(u(b, "uRes"), W, H);
    gl.uniform3fv(u(b, "uDeep"), rgb(color.deep)); gl.uniform3fv(u(b, "uRole"), rgb(color.role)); gl.uniform3fv(u(b, "uPale"), rgb(color.pale)); gl.uniform2fv(u(b, "uC"), job.c); gl.uniform1f(u(b, "uGlow"), 1); gl.uniform4fv(u(b, "uLamp"), [0, 0, 0, 0]); gl.uniform3fv(u(b, "uLampCol"), [1, 0.55, 0.28]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); gl.uniform1i(u(b, "uGeo"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m); gl.uniform1i(u(b, "uMat"), 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h); gl.getExtension("WEBGL_lose_context")?.loseContext();
    return out.toDataURL("image/webp", 0.88);
}
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), queue = [...jobs];
await Promise.all([1, 2, 3].map(async () => { const page = await browser.newPage(); page.setDefaultTimeout(0); for (let job; (job = queue.shift());) { try { const url = await page.evaluate(draw, { job, w: 98 * SCALE, h: job.H * SCALE, ss: SS, color: job.color }); writeFileSync(OUT + "/" + job.id + ".webp", Buffer.from(url.split(",")[1], "base64")); console.log(job.id); } catch (e) { console.error(job.id, String(e.message).slice(0, 700)); process.exitCode = 1; } } }));
await browser.close();
