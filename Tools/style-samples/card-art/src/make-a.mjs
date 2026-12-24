// 案A（道具）の5枚と、案Bで使う地の5枚を作る。使い方：node make-a.mjs（OUT＝出す場所、SCALE＝98×84 の何倍か、SS＝その何倍で描いて縮めるか）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const SCALE = Number(process.env.SCALE || 7), SS = Number(process.env.SS || 1.5), OUT = process.env.OUT || new URL("..", import.meta.url).pathname, TMP = process.env.TMP_ART || new URL("../../../../.tmp/card-art", import.meta.url).pathname;
// 役割ごとの色（仮）。暗い地・役割の色・光の色。金は「押せる・自分」の印なので、役割の色には使わない
export const ROLES = [
    { id: "slayer", deep: "#1c0f18", role: "#b04a48", pale: "#ffd9b8" },
    { id: "guardian", deep: "#0e1526", role: "#4a7cb4", pale: "#dcecff" },
    { id: "tactician", deep: "#171030", role: "#7560b4", pale: "#e6dcff" },
    { id: "cleric", deep: "#0c1f26", role: "#4f9a96", pale: "#e4fff2" },
    { id: "wildcard", deep: "#0f1f18", role: "#5a9a62", pale: "#f2ffc8" },
];
const read = f => readFileSync(new URL(f, import.meta.url), "utf-8"), shape = read("shape.glsl"), paint = read("paint.glsl");
const only = process.env.SCENE ? [Number(process.env.SCENE)] : [0, 1, 2, 3, 4];
mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    const page = await browser.newPage(); page.setDefaultTimeout(0);
    for (const no of only)
    {
        const t0 = Date.now(), R = ROLES[no];
        const urls = await page.evaluate(async ({ shape, paint, no, R, w, h, ss }) =>
        {
            const W = Math.round(w * ss), H = Math.round(h * ss), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
            if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
            const prog = src => { const p = gl.createProgram(); for (const [ty, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]]) { const o = gl.createShader(ty); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
            const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
            const g = tex(), m = tex(), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, m, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
            gl.viewport(0, 0, W, H); const u = (p, n) => gl.getUniformLocation(p, n);
            const a = prog(shape); gl.useProgram(a); gl.uniform1i(u(a, "uScene"), no); gl.uniform2f(u(a, "uRes"), W, H);
            gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < H; y += 120) for (let x = 0; x < W; x += 200) { gl.scissor(x, y, 200, 120); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const b = prog(paint); gl.useProgram(b); gl.uniform1i(u(b, "uScene"), no); gl.uniform2f(u(b, "uRes"), W, H);
            const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
            for (const [n, c] of [["uDeep", R.deep], ["uRole", R.role], ["uPale", R.pale]]) gl.uniform3fv(u(b, n), rgb(c));
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); gl.uniform1i(u(b, "uGeo"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m); gl.uniform1i(u(b, "uMat"), 1);
            const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high";
            const res = [0, 1, 2].map(k => { gl.uniform1i(u(b, "uBare"), k === 1 ? 1 : 0); gl.uniform1i(u(b, "uCut"), k === 2 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); c2.clearRect(0, 0, w, h); c2.drawImage(cv, 0, 0, w, h); return out.toDataURL("image/webp", 0.86); });
            gl.getExtension("WEBGL_lose_context")?.loseContext(); return res;
        }, { shape, paint, no, R, w: 98 * SCALE, h: 84 * SCALE, ss: SS });
        // a_＝案Aの絵、_ground_＝地だけ、_cut_＝道具だけの切り抜き（_ の付く2つは案Bの材料。リポジトリには入れない）
        urls.forEach((url, i) => writeFileSync((i ? TMP : OUT) + "/" + ["a_", "_ground_", "_cut_"][i] + R.id + ".webp", Buffer.from(url.split(",")[1], "base64")));
        console.log(R.id, ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    }
}
finally { await browser.close(); }
