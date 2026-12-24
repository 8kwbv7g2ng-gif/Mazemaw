// 武器・防具の絵を作る。絵はコードで描く方針なので、外の素材は使わない（背景の make-backdrops.mjs と同じ作り方）。
// 立体を計算で組み立て（tools/gear-art/shape.glsl。レアは rare.glsl、特殊効果は special.glsl、ノーマルは normal.glsl）、塗りとペンの線をのせる（paint.glsl）。背景は透明。
// 絵柄・線の太さ・マスの中での大きさは、アイテムとレリックの絵（tools/make-item-art.mjs）に合わせる（ユーザーが決めた）。
// 使い方：node tools/make-gear-art.mjs   （playwright が入っている環境で。1つだけなら ONLY=w1、下書きは SS=1 OUT=場所）
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

// SIZE＝書き出す大きさ、FILL＝マスの中で絵が占める割合、QUALITY＝画質。3つとも、アイテムの絵と同じ値。SS＝その何倍で描いてから縮めるか（線のぎざぎざを消す）
const SIZE = 256, FILL = 0.94, QUALITY = 0.9, SS = Number(process.env.SS || 3), OUT = process.env.OUT || "src/client/art";

// id は data/gear.json と同じ。shape は shape.glsl の番号。wear は傷みの強さ（強い装備ほど、きれいに）
// 「仮」の2つは、まだ絵を作っていない武器・防具（キャラごとの専用など）に使う。中が何か分からないよう、布で包んである
const ITEMS = [
    { id: "w1", name: "鉄の剣", shape: 0, wear: 0.50 },
    { id: "w2", name: "鋼の剣", shape: 1, wear: 0.05 },
    { id: "w3", name: "古びた短剣", shape: 2, wear: 1.00 },
    { id: "a1", name: "革の鎧", shape: 3, wear: 0.60 },
    { id: "a2", name: "鋼の鎧", shape: 4, wear: 0.22 },
    { id: "a3", name: "木の盾", shape: 5, wear: 0.55 },
    // ノーマル（形は tools/gear-art/normal.glsl）
    { id: "w4", name: "墨塗りの小刀", shape: 38, wear: 0.05 },
    { id: "w5", name: "引きずり傷の大刀", shape: 39, wear: 0.28 },
    { id: "w6", name: "朱塗りの鉄こぶし", shape: 40, wear: 0.30 },
    { id: "w7", name: "鍋かけ跡の槍", shape: 41, wear: 0.12 },
    { id: "w8", name: "傷のない長剣", shape: 42, wear: 0.00 },
    { id: "w9", name: "先の減った指示棒", shape: 43, wear: 0.10 },
    { id: "w10", name: "白い柄の細剣", shape: 44, wear: 0.03 },
    { id: "w11", name: "土のついたシャベル", shape: 45, wear: 0.32 },
    { id: "w12", name: "羽根つき投げナイフ", shape: 46, wear: 0.03 },
    { id: "w13", name: "芝居用のおもちゃ剣", shape: 47, wear: 0.03 },
    { id: "w14", name: "負け札の短剣", shape: 48, wear: 0.04 },
    { id: "a4", name: "裏が赤紫の胴着", shape: 49, wear: 0.10 },
    { id: "a5", name: "すその短い外套", shape: 50, wear: 0.10 },
    { id: "a6", name: "青い塗りの肩当て", shape: 51, wear: 0.18 },
    { id: "a7", name: "星縫いの紫ローブ", shape: 52, wear: 0.10 },
    { id: "a8", name: "小瓶だらけの前かけ", shape: 53, wear: 0.10 },
    { id: "a9", name: "腕章つきの白衣", shape: 54, wear: 0.10 },
    { id: "a10", name: "水草色の長い布", shape: 55, wear: 0.10 },
    { id: "a11", name: "黒染めの見習い服", shape: 56, wear: 0.10 },
    { id: "a12", name: "つぎはぎの上着", shape: 57, wear: 0.10 },
    // 特殊効果（形は tools/gear-art/special.glsl）
    { id: "w15", name: "のこぎり刃の鎌", shape: 18, wear: 0.12 },
    { id: "w16", name: "刃の欠けた突撃剣", shape: 19, wear: 0.45 },
    { id: "w17", name: "殴り跡の大盾", shape: 20, wear: 0.30 },
    { id: "w18", name: "ひび入りの水晶玉", shape: 21, wear: 0.03 },
    { id: "w19", name: "量り売りの毒針", shape: 22, wear: 0.03 },
    { id: "w20", name: "涙じみの杖", shape: 23, wear: 0.10 },
    { id: "w21", name: "かじり跡の木笛", shape: 24, wear: 0.10 },
    { id: "w22", name: "裏返しの黒い本", shape: 25, wear: 0.10 },
    { id: "w23", name: "金色の重い財布", shape: 26, wear: 0.10 },
    { id: "a13", name: "綿底の黒い布ぐつ", shape: 27, wear: 0.10 },
    { id: "a14", name: "巻きなおした包帯", shape: 28, wear: 0.10 },
    { id: "a15", name: "とげ打ちの胸当て", shape: 29, wear: 0.18 },
    { id: "a16", name: "世話焼きの丸兜", shape: 30, wear: 0.18 },
    { id: "a17", name: "夕焼けと雲の羽織", shape: 31, wear: 0.10 },
    { id: "a18", name: "地図裏地の藍外套", shape: 32, wear: 0.10 },
    { id: "a19", name: "片そでの白羽織", shape: 33, wear: 0.10 },
    { id: "a20", name: "夜番の黒外套", shape: 34, wear: 0.10 },
    { id: "a21", name: "札つきの緑外套", shape: 35, wear: 0.10 },
    { id: "a22", name: "鈴なしの道化帽", shape: 36, wear: 0.10 },
    { id: "a23", name: "長すぎるマフラー", shape: 37, wear: 0.10 },
    // レア（形は tools/gear-art/rare.glsl）
    { id: "w24", name: "片割れの小太刀", shape: 8, wear: 0.03 },
    { id: "w25", name: "二つのにぎり跡の大剣", shape: 9, wear: 0.30 },
    { id: "w26", name: "二つの筆跡の羽根ペン", shape: 10, wear: 0.10 },
    { id: "w27", name: "三本ひもの白い杖", shape: 11, wear: 0.10 },
    { id: "w28", name: "二人芝居の仕掛け杖", shape: 12, wear: 0.03 },
    { id: "a24", name: "背中合わせの陣羽織", shape: 13, wear: 0.10 },
    { id: "a25", name: "師の教えの盾", shape: 14, wear: 0.16 },
    { id: "a26", name: "二人縫いの白い胴着", shape: 15, wear: 0.10 },
    { id: "a27", name: "左右ちがいの黒外套", shape: 16, wear: 0.10 },
    { id: "a28", name: "羽根のない緑の帽子", shape: 17, wear: 0.10 },
    { id: "weapon_tmp", name: "仮の武器", shape: 6, wear: 0.4 },
    { id: "armor_tmp", name: "仮の防具", shape: 7, wear: 0.4 },
];

const dir = new URL("./gear-art/", import.meta.url), read = f => readFileSync(new URL(f, dir), "utf-8"), shape = read("shape.glsl").replace(/\/\/@(\w+\.glsl)/g, (_, f) => read(f)), paint = read("paint.glsl");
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
        const { url, edge } = await page.evaluate(async ({ shape, paint, it, size, ss, fill, q }) =>
        {
            /** W×W で描いて、canvas を返す。fit＝絵の中心と、半分の幅 */
            const draw = async (W, fit) =>
            {
                const cv = document.createElement("canvas"); cv.width = cv.height = W;
                const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: true, premultipliedAlpha: true });
                if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("この環境の WebGL2 では描けない");
                const prog = src =>
                {
                    const p = gl.createProgram();
                    for (const [type, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}"], [gl.FRAGMENT_SHADER, src]])
                    {
                        const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o);
                        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(it.id + "\n" + gl.getShaderInfoLog(o));
                        gl.attachShader(p, o);
                    }
                    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
                    return p;
                };
                gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
                [0, 1, 2].forEach(i =>
                {
                    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, W, 0, gl.RGBA, gl.FLOAT, null);
                    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
                    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
                    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
                });
                gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i));
                gl.viewport(0, 0, W, W);
                const u = (p, n) => gl.getUniformLocation(p, n);
                // 1工程目。一度に描くと重くて止められるので、小さく区切って描く
                const a = prog(shape.replace("#version 300 es\n", "#version 300 es\n#define ITEM " + it.shape + "\n")); gl.useProgram(a); gl.uniform2f(u(a, "uRes"), W, W); gl.uniform3fv(u(a, "uFit"), fit);
                gl.enable(gl.SCISSOR_TEST);
                for (let y = 0; y < W; y += 128) for (let x = 0; x < W; x += 128) { gl.scissor(x, y, 128, 128); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
                gl.disable(gl.SCISSOR_TEST);
                // 2工程目
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                const b = prog(paint); gl.useProgram(b); gl.uniform2f(u(b, "uRes"), W, W); gl.uniform1f(u(b, "uWear"), it.wear);
                ["uGeo", "uMat", "uLoc"].forEach((n, i) => gl.uniform1i(u(b, n), i));
                gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
                const out = document.createElement("canvas"); out.width = out.height = W; out.getContext("2d").drawImage(cv, 0, 0);
                gl.getExtension("WEBGL_lose_context")?.loseContext();
                return out;
            };
            // 1回目は小さく描いて、絵がどこにあるかを調べる。2回目に、マスいっぱいになる大きさで描く
            const T = 192, H = 1.7, d = (await draw(T, [0, 0, H])).getContext("2d").getImageData(0, 0, T, T).data;
            let x0 = T, x1 = 0, y0 = T, y1 = 0;
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (d[(y * T + x) * 4 + 3] > 140) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
            const U = 2 * H / T, fit = [(x0 + x1 - T) / 2 * U, -(y0 + y1 - T) / 2 * U, Math.max(x1 - x0, y1 - y0) / 2 * U / fill];
            const big = await draw(size * ss, fit), c = document.createElement("canvas"); c.width = c.height = size;
            const c2 = c.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(big, 0, 0, size, size);
            return { url: c.toDataURL("image/webp", q), edge: x0 <= 1 || y0 <= 1 || x1 >= T - 1 || y1 >= T - 1 };
        }, { shape, paint, it, size: SIZE, ss: SS, fill: FILL, q: QUALITY });
        const data = Buffer.from(url.split(",")[1], "base64"), path = OUT + "/gear_" + it.id + ".webp";
        writeFileSync(path, data);
        console.log(path, it.name, edge ? "★はみ出している" : "", Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    }
}
finally { await browser.close(); }
