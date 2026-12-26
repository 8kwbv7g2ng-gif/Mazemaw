// 召喚獣の霊（戦闘で、主人公のうしろに立つ）と、くじの絵柄を作る。形と塗りは、カードの絵（tools/card-art）と同じものを使い、背景なしで描く。素材は使わない。
// 使い方：node tools/make-summon-art.mjs （playwright が入っている環境で。OUT＝別の場所に出す）
// 出すもの：src/client/art/summon/<名前>.webp＝コマを横に COLS 個ずつ並べた1枚。コマの順番は BEASTS の frames（src/client/beast.ts と同じ）、reel.webp＝くじの絵柄を横に3つ
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const OUT = process.env.OUT || new URL("../src/client/art/summon", import.meta.url).pathname, art = new URL("./card-art/", import.meta.url), read = f => readFileSync(new URL(f, art), "utf-8"), f = n => Number(n).toFixed(4);
const SS = 2, COLS = 5, HEAL = { deep: "#0f2b2e", role: "#3f8f8a", pale: "#a9e6dc" }, LUCK = { deep: "#16301a", role: "#5f9a55", pale: "#d6f0b0" };
// 羽ばたき：体から遠い所ほど、上下に動かす（形の式は変えずに、調べる場所のほうを曲げる）
const FLAP = "vec3 flapped(vec3 q, float a) { float x = max(abs(q.x) - 0.16, 0.0); q.y -= a * x * (0.75 + 0.35 * x); q.z += abs(a) * 0.10 * x; return eagle(q); }\n";
// 鷲は左向きに描く（左上の光がよく当たる）。描き終えてから左右を返して、敵のいる右を向かせる
const eagle = (a, rz, rx = 0, x = 0) => [["flapped(q, " + f(a) + ")", x, -0.24, 0, rz, -0.55, rx, 0.82]], FLY = 9;
const JOBS = {
    // frames：0〜8＝羽を上げた姿から下げた姿まで（行って戻ると、羽ばたきの1回）、9＝つめを前に出した姿
    eagle: { c: HEAL, soul: true, scale: 4.2, frames: [...Array.from({ length: FLY }, (_, i) => eagle(0.52 * Math.cos(i / (FLY - 1) * Math.PI) + 0.04, 0.05)), eagle(0.42, 0.40, 0.30, 0.12)] },
    reel: { c: LUCK, soul: false, shine: ["brightness(1.75) saturate(1.25)"], scale: 1.6, frames: [[["coin(q)", 0, 0.0, 0, 0, 0, 0, 1.9]], [["hat(q)", 0, -0.2, 0, Math.PI + 0.06, 0.3, 0.42, 1.0]], [["chick(q)", 0, 0.05, 0, 0.1, 0, 0, 1.15]]] },
};
const place = ([call, x, y, z, rz, ry, rx, s]) => `q = p - vec3(${f(x)}, ${f(y)}, ${f(z)}); q.xy = rot(${f(rz)}) * q.xy; q.xz = rot(${f(ry)}) * q.xz; q.yz = rot(${f(rx)}) * q.yz; q /= ${f(s)}; h = ${call}; h.x *= ${f(s)}; r = U(r, h);\n`;
const shape = o => { const s = read("parts.glsl"), i = s.lastIndexOf("vec3 map("); return (s.slice(0, i) + FLAP + s.slice(i)).replace("/*MAP*/", o.map(place).join("")); };
// 霊：明るさだけを残して、青緑の光に置きかえる。暗い所ほどすける
const paint = soul => { const s = read("paint.glsl"), i = s.lastIndexOf("void main()"); return s.slice(0, i) + `void main()
{
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * (98.0 / uRes.x); vec4 g = geo(p), m = mat_(p); float hit = g.w < 90.0 ? 1.0 : 0.0, l = line_(p, g) * 0.95;
    vec3 col = hit > 0.5 ? body(p, g, m) : INK; col = mix(col, INK, l); col *= 1.0 + (f2(p * 2.6) - 0.5) * 0.14; float a = max(hit, l); ${soul ? `float k = clamp(dot(col, vec3(0.30, 0.59, 0.11)) * 2.1, 0.0, 1.0); col = k < 0.5 ? mix(vec3(0.02, 0.17, 0.19), vec3(0.18, 0.62, 0.62), k * 2.0) : mix(vec3(0.18, 0.62, 0.62), vec3(0.84, 1.0, 0.95), k * 2.0 - 1.0); a *= mix(0.50, 0.95, k);` : ""} o = vec4(clamp(col, 0.0, 1.0) * a, a);
}`; };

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
    const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h); gl.getExtension("WEBGL_lose_context")?.loseContext(); return out.toDataURL("image/png");
}
/** コマを1枚に並べる。flip＝左右を返す、shine＝コマごとの明るさ（コインは、暗い窓の中で金に見えるように上げる） */
async function pack({ urls, cols, flip, shine })
{
    const ims = await Promise.all(urls.map(async u => { const i = new Image(); i.src = u; await i.decode(); return i; })), { width: w, height: h } = ims[0], n = Math.min(cols, ims.length), c = document.createElement("canvas"); c.width = w * n; c.height = h * Math.ceil(ims.length / n); const g = c.getContext("2d");
    ims.forEach((im, i) => { g.save(); g.translate((i % n) * w + (flip ? w : 0), Math.floor(i / n) * h); if (flip) g.scale(-1, 1); if (shine[i]) g.filter = shine[i]; g.drawImage(im, 0, 0); g.restore(); });
    return c.toDataURL("image/webp", 0.76);
}
mkdirSync(OUT, { recursive: true });
const queue = Object.entries(JOBS).flatMap(([n, j]) => j.frames.map((o, i) => ({ n, i, o, j }))), done = {}, browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    await Promise.all(Array.from({ length: 3 }, async () =>
    {
        const page = await browser.newPage(); page.setDefaultTimeout(0);
        for (let q; (q = queue.shift());) (done[q.n] ??= [])[q.i] = await page.evaluate(draw, { shape: shape(q.o), paint: paint(q.j.soul), c: q.j.c, w: Math.round(98 * q.j.scale), h: Math.round(84 * q.j.scale), ss: SS });
    }));
    const page = await browser.newPage();
    for (const [n, urls] of Object.entries(done)) { const d = Buffer.from((await page.evaluate(pack, { urls, cols: COLS, flip: JOBS[n].soul, shine: JOBS[n].shine ?? [] })).split(",")[1], "base64"); writeFileSync(OUT + "/" + n + ".webp", d); console.log(n, urls.length + "コマ", Math.round(d.length / 1024) + "KB"); }
}
finally { await browser.close(); }
