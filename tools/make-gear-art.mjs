// 武器・防具の絵を作る。絵はコードで描く方針なので、外の素材は使わない（背景の make-backdrops.mjs と同じ作り方）。
// 立体を計算で組み立て（tools/gear-art/shape.glsl）、素材の色・傷・光をのせる（paint.glsl）。斜めから見たリアルな絵（ユーザーが決めた）。背景は透明。
// 使い方：node tools/make-gear-art.mjs   （playwright が入っている環境で。1つだけなら ONLY=w1、下書きは SS=1 OUT=場所）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

// SIZE＝書き出す大きさ。SS＝その何倍で描いてから縮めるか（線のぎざぎざを消す）
const SIZE = 384, SS = Number(process.env.SS || 3), OUT = process.env.OUT || "src/client/art", QUALITY = 0.86;

// id は data/gear.json と同じ。shape は shape.glsl の番号。wear は傷みの強さ（強い装備ほど、きれいに）
// 「仮」の2つは、まだ絵を作っていない武器・防具（キャラごとの専用など）に使う。中が何か分からないよう、布で包んである
const ITEMS = [
    { id: "w1", name: "鉄の剣", shape: 0, wear: 0.62, cloth: "#6f6457", wrap: "#5a3420" },
    { id: "w2", name: "鋼の剣", shape: 1, wear: 0.26, cloth: "#6f6457", wrap: "#26406e" },
    { id: "w3", name: "古びた短剣", shape: 2, wear: 1.00, cloth: "#9a8a70", wrap: "#5a3420" },
    { id: "a1", name: "革の鎧", shape: 3, wear: 0.80, cloth: "#6f6457", wrap: "#5a3420" },
    { id: "a2", name: "鋼の鎧", shape: 4, wear: 0.28, cloth: "#6f6457", wrap: "#26406e" },
    { id: "a3", name: "木の盾", shape: 5, wear: 0.80, cloth: "#6f6457", wrap: "#5a3420" },
    { id: "weapon_tmp", name: "仮の武器", shape: 6, wear: 0.4, cloth: "#746c7c", wrap: "#5a3420" },
    { id: "armor_tmp", name: "仮の防具", shape: 7, wear: 0.4, cloth: "#746c7c", wrap: "#5a3420" },
];

const dir = new URL("./gear-art/", import.meta.url), shape = readFileSync(new URL("shape.glsl", dir), "utf-8"), paint = readFileSync(new URL("paint.glsl", dir), "utf-8");
const items = ITEMS.filter(i => !process.env.ONLY || process.env.ONLY.split(",").includes(i.id));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    for (const it of items)
    {
        const t0 = Date.now();
        const url = await page.evaluate(async ({ shape, paint, it, size, ss, q }) =>
        {
            const W = size * ss, cv = document.createElement("canvas"); cv.width = cv.height = W;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: true, premultipliedAlpha: true });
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
            const tex = i =>
            {
                const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, W, 0, gl.RGBA, gl.FLOAT, null);
                for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
                for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
            };
            gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
            [0, 1, 2].forEach(tex);
            gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i));
            gl.viewport(0, 0, W, W);
            const u = (p, n) => gl.getUniformLocation(p, n);
            // 1工程目。一度に描くと重くて止められるので、小さく区切って描く
            const a = prog(shape.replace("#version 300 es\n", "#version 300 es\n#define ITEM " + it.shape + "\n")); gl.useProgram(a); gl.uniform2f(u(a, "uRes"), W, W);
            gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < W; y += 128) for (let x = 0; x < W; x += 128) { gl.scissor(x, y, 128, 128); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST);
            // 2工程目
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const b = prog(paint); gl.useProgram(b); gl.uniform2f(u(b, "uRes"), W, W); gl.uniform1f(u(b, "uWear"), it.wear);
            const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
            gl.uniform3fv(u(b, "uCloth"), rgb(it.cloth)); gl.uniform3fv(u(b, "uWrap"), rgb(it.wrap));
            ["uGeo", "uMat", "uLoc"].forEach((n, i) => gl.uniform1i(u(b, n), i));
            gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
            // 半分ずつ縮める（一度に縮めると、細い線がとぎれる）
            let src = cv;
            for (let s = W; s > size;)
            {
                s = Math.max(size, Math.ceil(s / 2)); const c = document.createElement("canvas"); c.width = c.height = s;
                const c2 = c.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(src, 0, 0, s, s); src = c;
            }
            const res = src.toDataURL("image/webp", q);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
            return res;
        }, { shape, paint, it, size: SIZE, ss: SS, q: QUALITY });
        const data = Buffer.from(url.split(",")[1], "base64"), path = OUT + "/gear_" + it.id + ".webp";
        writeFileSync(path, data);
        console.log(path, it.name, Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    }
}
finally { await browser.close(); }
