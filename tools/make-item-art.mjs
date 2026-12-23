// アイテムのイラストを作る。絵はコードで描く方針なので、素材は使わない。
// 立体を計算で組み立て（tools/item-art/shape.glsl）、塗りとペンの線をのせる（paint.glsl）。階の背景（make-backdrops.mjs）と同じ作り方。
// 出来るもの：src/client/art/items.webp（全部を並べた1枚）と items.json（どのマスがどのアイテムか）。
// 使い方：node tools/make-item-art.mjs   （playwright が入っている環境で。1つだけの下書きは ONLY=i1 OUT=場所）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

// CELL＝1つの絵の大きさ。カードの絵は舞台で約60px、大きい画面やスマホで3〜4倍に拡大されるので 256。SS＝その何倍で描いてから縮めるか
const CELL = 256, SS = Number(process.env.SS || 3), COLS = 4, OUT = process.env.OUT || "src/client/art", QUALITY = 0.9;
const FILL = 0.94;         // マスの中で、絵が占める割合（ふちの線がはみ出さないように、少し空ける）

// data/gear.json の id。並びの番号が、shape.glsl・paint.glsl の ITEM の番号になる
const ITEMS = ["i1", "b1", "b2", "b3", "b4", "m1", "m6", "m7", "m8", "m3", "m4", "m12", "m9", "m10", "m5", "m11"];

const names = new Map(JSON.parse(readFileSync("data/gear.json", "utf-8")).items.map(d => [d.id, d.name]));
const dir = new URL("./item-art/", import.meta.url), shape = readFileSync(new URL("shape.glsl", dir), "utf-8"), paint = readFileSync(new URL("paint.glsl", dir), "utf-8");
const only = process.env.ONLY ? process.env.ONLY.split(",") : ITEMS;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try
{
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    await page.evaluate(({ shape, paint, cell, ss, fill, cols, rows }) =>
    {
        const VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}";
        const sheet = document.createElement("canvas"); sheet.width = cols * cell; sheet.height = rows * cell;
        /** 1つを W×W で描いて、canvas を返す。fit＝絵の中心と半分の幅 */
        const draw = async (no, W, fit) =>
        {
            const cv = document.createElement("canvas"); cv.width = cv.height = W;
            const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
            if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
            const prog = src =>
            {
                const p = gl.createProgram();
                for (const [type, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, src.replace("#define ITEM 0", "#define ITEM " + no)]])
                {
                    const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o);
                    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("ITEM " + no + "\n" + gl.getShaderInfoLog(o));
                    gl.attachShader(p, o);
                }
                gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
                return p;
            };
            const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            const tex = [0, 1, 2].map(i =>
            {
                const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, W, 0, gl.RGBA, gl.FLOAT, null);
                for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
                for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
                return t;
            });
            gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, W, W);
            const a = prog(shape); gl.useProgram(a); gl.uniform2f(gl.getUniformLocation(a, "uRes"), W, W); gl.uniform3fv(gl.getUniformLocation(a, "uFit"), fit);
            // 一度に描くと重くて止められるので、小さく区切って描く
            gl.enable(gl.SCISSOR_TEST);
            for (let y = 0; y < W; y += 128) for (let x = 0; x < W; x += 128) { gl.scissor(x, y, 128, 128); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
            gl.disable(gl.SCISSOR_TEST);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const b = prog(paint); gl.useProgram(b); gl.uniform2f(gl.getUniformLocation(b, "uRes"), W, W); gl.uniform3fv(gl.getUniformLocation(b, "uFit"), fit);
            ["uGeo", "uMat", "uLoc"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform1i(gl.getUniformLocation(b, n), i); });
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
            const out = document.createElement("canvas"); out.width = out.height = W; out.getContext("2d").drawImage(cv, 0, 0);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
            return out;
        };
        window.makeItem = async (no, slot) =>
        {
            // 1回目は小さく描いて、絵がどこにあるかを調べる。2回目に、マスいっぱいになる大きさで描く
            const T = 192, H = 1.75, d = (await draw(no, T, [0, 0.15, H])).getContext("2d").getImageData(0, 0, T, T).data;
            let x0 = T, x1 = 0, y0 = T, y1 = 0;
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (d[(y * T + x) * 4 + 3] > 140) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
            const U = 2 * H / T, fit = [(x0 + x1 - T) / 2 * U, 0.15 - (y0 + y1 - T) / 2 * U, Math.max(x1 - x0, y1 - y0) / 2 * U / fill];
            const big = await draw(no, cell * ss, fit), c = sheet.getContext("2d"), X = slot % cols * cell, Y = Math.floor(slot / cols) * cell;
            c.imageSmoothingQuality = "high"; c.clearRect(X, Y, cell, cell); c.drawImage(big, X, Y, cell, cell);
            return { edge: x0 <= 1 || y0 <= 1 || x1 >= T - 1 || y1 >= T - 1, fit };
        };
        window.sheetUrl = q => sheet.toDataURL("image/webp", q);
    }, { shape, paint, cell: CELL, ss: SS, fill: FILL, cols: COLS, rows: Math.ceil(only.length / COLS) });
    for (const [slot, id] of only.entries())
    {
        const t0 = Date.now(), r = await page.evaluate(([n, s]) => window.makeItem(n, s), [ITEMS.indexOf(id), slot]);
        console.log(id, names.get(id) ?? "（gear.json に無い）", r.edge ? "★はみ出している" : "", "幅" + r.fit[2].toFixed(2), ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    }
    const data = Buffer.from((await page.evaluate(q => window.sheetUrl(q), QUALITY)).split(",")[1], "base64");
    writeFileSync(OUT + "/items.webp", data);
    writeFileSync(OUT + "/items.json", JSON.stringify({ cols: COLS, rows: Math.ceil(only.length / COLS), ids: only }) + "\n");
    console.log(OUT + "/items.webp", Math.round(data.length / 1024) + "KB");
}
finally { await browser.close(); }
