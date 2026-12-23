// 階ごとの戦闘の背景を作る。絵はコードで描く方針なので、素材は使わない。
// 1つの階に2枚：bg_floor1.webp＝奥の光が弱いとき、bg_floor1_lit.webp＝強いとき。ゲームで2枚を行き来させて、光をゆらす（src/client/backdrop.ts）。
// 立体を計算で組み立て（tools/backdrop/shape.glsl）、塗りとペンの線をのせる（paint.glsl）。
// 使い方：node tools/make-backdrops.mjs   （playwright が入っている環境で。1枚だけなら FLOOR=2、下書きは SCALE=1 SS=1 OUT=場所）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

// SCALE＝舞台（800×450）の何倍で書き出すか。SS＝その何倍で描いてから縮めるか（線のぎざぎざを消す）
const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1.5), OUT = process.env.OUT || "src/client/art", QUALITY = 0.82;

// 階ごとの色。暗い所は、画面の地（skin.ts の paper #1e1a24・dark #14111a）に近づける。
// stain（さび・土の汚れ）は、キャラの革・真ちゅう・さびの茶に合わせた色。キャラと背景に同じ色があると、同じ世界に見える。
// lamp（たいまつ・ランタン）は、画面の金（押せる・自分の印 #ffb85c）と紛れないように、赤茶に寄せて暗くする。赤（危険）は使わない
const LAMP = "#cf7f45";
const FLOORS = [
    { name: "石の回廊", shade: "#13111a", mid: "#443f4a", light: "#968e8c", glow: "#a9c2cc", accent: "#46553c", stain: "#6b442c", lamp: LAMP },
    { name: "あばらの通路", shade: "#131015", mid: "#42363a", light: "#8c7763", glow: "#86c6b2", accent: "#d0bf99", stain: "#5f3d28", lamp: LAMP },
    { name: "心臓の間", shade: "#120d1a", mid: "#35254a", light: "#735080", glow: "#fb9aae", accent: "#7f2b4c", stain: "#54302c", lamp: LAMP },
];

const dir = new URL("./backdrop/", import.meta.url), shape = readFileSync(new URL("shape.glsl", dir), "utf-8"), paint = readFileSync(new URL("paint.glsl", dir), "utf-8");
const only = process.env.FLOOR ? [Number(process.env.FLOOR)] : FLOORS.map((_, i) => i + 1);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    for (const no of only)
    {
        const t0 = Date.now();
        const urls = await page.evaluate(async ({ shape, paint, floor, f, w, h, ss, q }) =>
        {
            const W = w * ss, H = h * ss, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
            if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
            const prog = src =>
            {
                const p = gl.createProgram();
                for (const [type, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]])
                {
                    const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o);
                    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
                    gl.attachShader(p, o);
                }
                gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
                return p;
            };
            const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
            const g = tex(), m = tex(), l = tex(), fb = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, m, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, l, 0);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
            gl.viewport(0, 0, W, H);
            const u = (p, n) => gl.getUniformLocation(p, n);
            // 1工程目。一度に描くと重くて止められるので、小さく区切って描く
            const a = prog(shape); gl.useProgram(a); gl.uniform1i(u(a, "uFloor"), floor); gl.uniform2f(u(a, "uRes"), W, H);
            gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < H; y += 100) for (let x = 0; x < W; x += 200) { gl.scissor(x, y, 200, 100); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST);
            // 2工程目
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const b = prog(paint); gl.useProgram(b); gl.uniform1i(u(b, "uFloor"), floor); gl.uniform2f(u(b, "uRes"), W, H);
            const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
            for (const [n, c] of [["uShade", f.shade], ["uMid", f.mid], ["uLight", f.light], ["uGlow", f.glow], ["uAccent", f.accent], ["uStain", f.stain], ["uLamp", f.lamp]]) gl.uniform3fv(u(b, n), rgb(c));
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); gl.uniform1i(u(b, "uGeo"), 0);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m); gl.uniform1i(u(b, "uMat"), 1);
            gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, l); gl.uniform1i(u(b, "uLit"), 2);
            const out = document.createElement("canvas"); out.width = w; out.height = h;
            const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high";
            const res = [0, 1].map(pow => { gl.uniform1f(u(b, "uPow"), pow); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); c2.drawImage(cv, 0, 0, w, h); return out.toDataURL("image/webp", q); });
            gl.getExtension("WEBGL_lose_context")?.loseContext();
            return res;
        }, { shape, paint, floor: no - 1, f: FLOORS[no - 1], w: 800 * SCALE, h: 450 * SCALE, ss: SS, q: QUALITY });
        urls.forEach((url, i) =>
        {
            const data = Buffer.from(url.split(",")[1], "base64"), path = OUT + "/bg_floor" + no + (i ? "_lit" : "") + ".webp";
            writeFileSync(path, data);
            console.log(path, FLOORS[no - 1].name, Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
        });
    }
}
finally { await browser.close(); }
