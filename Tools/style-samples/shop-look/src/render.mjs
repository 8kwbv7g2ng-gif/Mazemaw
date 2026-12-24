// 商人と店の見本を描く。絵はコードで描く（素材は使わない）。戦闘の背景（tools/backdrop/shape.glsl）の広間を、そのまま後ろに使う。
// 使い方：node Tools/style-samples/shop-look/src/render.mjs 1 5 6   （番号は1〜10。SCALE=0.5 で下書き、SS=線をなめらかにする倍率、OUT=書き出す場所。
// FLOOR=1〜3 で、後ろの広間をその階にする。書き出す名前は scene番号_f階.webp）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = new URL("./", import.meta.url), root = new URL("../../../../", import.meta.url);
const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1), OUT = process.env.OUT || fileURLToPath(new URL("../", here));
const nums = process.argv.slice(2).map(Number); if (!nums.length) nums.push(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);

// 広間の階（0=石の回廊 1=あばらの通路 2=心臓の間）
const FL = Number(process.env.FLOOR || 0), HALL = [0, 0, 0, 1, 2, 0, 2, 1, 1, 0].map(h => FL ? FL - 1 : h);
const LAMP = "#d98a4c";
const FLOORS = [
    { shade: "#13111a", mid: "#443f4a", light: "#968e8c", glow: "#a9c2cc", accent: "#46553c", stain: "#6b442c" },
    { shade: "#131015", mid: "#42363a", light: "#8c7763", glow: "#86c6b2", accent: "#d0bf99", stain: "#5f3d28" },
    { shade: "#120d1a", mid: "#35254a", light: "#735080", glow: "#fb9aae", accent: "#7f2b4c", stain: "#54302c" },
];
// 材質 20〜49 の色［暗い色, 明るい色］。商人の服は、キャラ5人（黒・青・紺・白・緑）と重ならない「からし色」にそろえる
const COLORS = {
    20: ["#7a5620", "#d8a748"], 21: ["#33261f", "#7d6350"], 22: ["#54331c", "#b07a48"], 23: ["#9a6446", "#e8b88e"], 24: ["#3f5c41", "#96b57c"], 25: ["#5c3b22", "#b58455"],
    26: ["#7c5620", "#f0c468"], 27: ["#3f3229", "#a08a72"], 28: ["#6e2a26", "#c0605a"], 29: ["#6e5138", "#d6b98a"], 30: ["#4e1f35", "#a4506a"], 31: ["#8b7a5c", "#efe2c0"], 33: ["#8d7650", "#e8d5a6"],
    34: ["#2c4a3c", "#7fb08c"], 35: ["#5c1f2a", "#c65a56"], 36: ["#7c7468", "#e6dccb"], 37: ["#232d4e", "#56699a"], 38: ["#0c0a10", "#1c1722"], 39: ["#c8a850", "#fff0b8"],
    40: ["#84662f", "#dcbf7c"], 41: ["#c06a2c", "#ffd27a"], 42: ["#6a5a4c", "#c9b395"], 43: ["#7a2f48", "#d5788a"],
    32: ["#5a4238", "#97725c"], 44: ["#3b363f", "#908a8c"], 45: ["#12121c", "#4d5678"], 46: ["#5a2a1a", "#b4613a"], 47: ["#4a5260", "#dfe6ec"], 48: ["#9b8468", "#f0dcb8"], 49: ["#b03c18", "#ffb85c"],
};
const table = i => Array.from({ length: 30 }, (_, k) => (COLORS[20 + k] || ["#000000", "#ffffff"])[i]);
const cam = "const float EYE = 1.50, FOCAL = 520.0, HORIZON = 150.0;";
const hall = readFileSync(new URL("tools/backdrop/shape.glsl", root), "utf-8"), more = readFileSync(new URL("more.glsl", here), "utf-8"), shop = readFileSync(new URL("shop.glsl", here), "utf-8").replace("// ---- 全体 ----", () => more + "\n// ---- 全体 ----"), paint = readFileSync(new URL("paint.glsl", here), "utf-8");
// 使うのは、広間の形と、ランタン・剣の形まで（props から後ろは、店のものに置きかえる）
const base = hall.slice(0, hall.indexOf("vec2 props(")).replace(/const float EYE[^\n]*/, cam), lampFn = shop.match(/vec4 shopLamp\(int i\)\n\{[\s\S]*?\n\}/)[0];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    for (const no of nums)
    {
        const t0 = Date.now(), k = no - 1, page = await browser.newPage(); page.setDefaultTimeout(0);
        const fix = s => s.replace("uniform int uShop;", `const int uShop = ${k};`).replace("uniform int uFloor;", `const int uFloor = ${HALL[k]};`);
        const f = FLOORS[HALL[k]], cols = { uShade: f.shade, uMid: f.mid, uLight: f.light, uGlow: f.glow, uAccent: f.accent, uStain: f.stain, uLamp: LAMP };
        const url = await page.evaluate(async ({ shape, paint, cols, dark, light, w, h, ss }) =>
        {
            const W = Math.round(w * ss), H = Math.round(h * ss), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false }); if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
            const prog = src =>
            {
                const p = gl.createProgram();
                for (const [type, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]])
                {
                    const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
                }
                gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
            };
            const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
            const T = [tex(), tex(), tex()]; gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
            T.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(T.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, W, H);
            const a = prog(shape), at = (p, n) => gl.getUniformLocation(p, n); gl.useProgram(a); gl.uniform2f(at(a, "uRes"), W, H); gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < H; y += 100) for (let x = 0; x < W; x += 200) { gl.scissor(x, y, 200, 100); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const b = prog(paint); gl.useProgram(b); gl.uniform2f(at(b, "uRes"), W, H);
            const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
            for (const [n, c] of Object.entries(cols)) gl.uniform3fv(at(b, n), rgb(c));
            gl.uniform3fv(at(b, "uDarkC"), dark.flatMap(rgb)); gl.uniform3fv(at(b, "uLightC"), light.flatMap(rgb));
            ["uGeo", "uMat", "uLit"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[i]); gl.uniform1i(at(b, n), i); });
            gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
            const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h); return out.toDataURL("image/webp", 0.86);
        }, { shape: fix(base + shop), paint: paint.replace("//CONST", cam + `\nconst int FLOOR = ${HALL[k]};`).replace("//LAMP", `const int uShop = ${k};\n` + lampFn), cols, dark: table(0), light: table(1), w: Math.round(800 * SCALE), h: Math.round(450 * SCALE), ss: SS });
        const data = Buffer.from(url.split(",")[1], "base64"); writeFileSync(OUT + "/scene" + no + (FL ? "_f" + FL : "") + ".webp", data);
        console.log("scene" + no + (FL ? "_f" + FL : ""), Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒"); await page.close();
    }
}
finally { await browser.close(); }
