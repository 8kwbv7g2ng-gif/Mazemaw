// イベントの背景を作る。絵はコードで描く方針なので、素材は使わない（1つのイベントに1枚）。
// 形は tools/event-art/scenes/<id>.glsl、共通の部品は lib.glsl、塗りとペンの線は paint.glsl。場面ごとの目の位置と光は、下の SCENES。
// 使い方：node tools/make-event-art.mjs   （1枚だけなら ID=f105、下書きは SCALE=1 SS=1 OUT=場所。
// LOOKS=1 で、絵の感じを5通りに変えた比べる絵も作る）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1.5), OUT = process.env.OUT || "Tools/style-samples/event-look", QUALITY = 0.82;

// 階ごとの色は、戦闘の背景（tools/make-backdrops.mjs）と同じ
const LAMP = "#cf7f45";
const FLOORS = [
    { shade: "#13111a", mid: "#443f4a", light: "#968e8c", glow: "#a9c2cc", accent: "#46553c", stain: "#6b442c", lamp: LAMP },
    { shade: "#131015", mid: "#42363a", light: "#8c7763", glow: "#86c6b2", accent: "#d0bf99", stain: "#5f3d28", lamp: LAMP },
    { shade: "#120d1a", mid: "#35254a", light: "#735080", glow: "#fb9aae", accent: "#7f2b4c", stain: "#54302c", lamp: LAMP },
];
// cam＝目の高さ・拡大・地平線（px）・主役の横の位置（px）。key＝主な光の場所と弱まり方。lamps＝灯りの場所と強さ。fog＝もやの中心（px）と濃さ。
// beam＝さしこむ光のすじ（上の点・下の点・上と下の太さ・強さ・灯りの色の割合。無くてもよい）
const SCENES = {
    f105: { name: "首なしの騎士像", floor: 0, cam: [1.55, 585, 190, 240], key: [-1.9, 3.7, 0.7, 0.026], lamps: [], fog: [235, 150, 0.10], beam: [70, -40, 262, 330, 46, 150, 0.17, 0] },
    f209: { name: "壁の眼", floor: 1, cam: [1.45, 560, 222, 240], key: [-1.6, 3.6, 1.2, 0.045], lamps: [[-1.18, 0.30, 3.45, 0.9]], fog: [240, 200, 0.02] },
    f306: { name: "七つの椅子", floor: 2, cam: [2.05, 530, 124, 262], key: [0.55, 3.9, 5.0, 0.05], lamps: [[-0.52, 0.99, 4.65, 0.95]], fog: [330, 90, 0.05], beam: [318, -30, 262, 262, 20, 62, 0.20, 0.55] },
};

// 絵の感じ：暗さ・傷と斜線の量・色のこさ（paint.glsl の uLook）。1番が、ふつう
const LOOKS = [[1, 1, 1], [1.32, 1.1, 0.9], [0.76, 0.9, 1.08], [0.94, 0.15, 1.05], [0.90, 1.7, 0.28]];
const looks = process.env.LOOKS ? LOOKS : LOOKS.slice(0, 1);

const read = f => readFileSync(new URL("./event-art/" + f, import.meta.url), "utf-8"), lib = read("lib.glsl"), main = read("main.glsl"), paint = read("paint.glsl");
const ids = process.env.ID ? process.env.ID.split(",") : Object.keys(SCENES);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    const page = await browser.newPage(); page.setDefaultTimeout(0);
    for (const id of ids)
    {
        const t0 = Date.now(), s = SCENES[id];
        const urls = await page.evaluate(async ({ shape, paint, s, f, w, h, ss, q, looks }) =>
        {
            const W = w * ss, H = h * ss, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
            if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
            const prog = src =>
            {
                const p = gl.createProgram();
                for (const [type, t] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]])
                {
                    const o = gl.createShader(type); gl.shaderSource(o, t); gl.compileShader(o);
                    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
                    gl.attachShader(p, o);
                }
                gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
                return p;
            };
            const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
            const lamps = new Float32Array(12); s.lamps.forEach((l, i) => lamps.set(l, i * 4));
            const common = p => { const u = n => gl.getUniformLocation(p, n); gl.useProgram(p); gl.uniform2f(u("uRes"), W, H); gl.uniform4fv(u("uCam"), s.cam); gl.uniform4fv(u("uLamps"), lamps); return u; };
            const g = tex(), m = tex(), l = tex(), fb = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            [g, m, l].forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
            gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, W, H);
            // 1工程目。一度に描くと重くて止められるので、小さく区切って描く
            const u = common(prog(shape)); gl.uniform3fv(u("uKey"), s.key.slice(0, 3)); gl.uniform1f(u("uKeyDrop"), s.key[3]);
            gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < H; y += 75) for (let x = 0; x < W; x += 150) { gl.scissor(x, y, 150, 75); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST);
            // 2工程目
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const v = common(prog(paint)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
            gl.uniform1i(v("uFloor"), s.floor); gl.uniform3fv(v("uFog"), s.fog); const bm = s.beam ?? [0, 0, 0, 1, 1, 1, 0, 0]; gl.uniform4fv(v("uBeam"), bm.slice(0, 4)); gl.uniform4fv(v("uBeamW"), bm.slice(4));
            for (const k of ["shade", "mid", "light", "glow", "accent", "stain", "lamp"]) gl.uniform3fv(v("u" + k[0].toUpperCase() + k.slice(1)), rgb(f[k]));
            [["uGeo", g], ["uMat", m], ["uLit", l]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(v(n), i); });
            const res = [];
            for (const k of looks)
            {
                gl.uniform3fv(v("uLook"), k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
                const out = document.createElement("canvas"); out.width = w; out.height = h;
                const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h);
                res.push(out.toDataURL("image/webp", q));
            }
            gl.getExtension("WEBGL_lose_context")?.loseContext();
            return res;
        }, { shape: lib + read("scenes/" + id + ".glsl") + main, paint, s, f: FLOORS[s.floor], w: 800 * SCALE, h: 450 * SCALE, ss: SS, q: QUALITY, looks });
        urls.forEach((url, i) =>
        {
            const data = Buffer.from(url.split(",")[1], "base64"), path = OUT + "/" + id + (i ? "-look" + (i + 1) : "") + ".webp";
            writeFileSync(path, data);
            console.log(path, s.name, Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
        });
    }
}
finally { await browser.close(); }
