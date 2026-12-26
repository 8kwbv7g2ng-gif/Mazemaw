// イベントの背景を作る。絵はコードで描く方針なので、素材は使わない（1つのイベントに1枚）。
// 場面：tools/event-art/scenes/<id>.glsl（1行目の //! が、目の位置・光・霧などの設定。その下が形）
// 共通：lib.glsl（計算と置き方）・props.glsl（部屋・家具・人・獣）・main.glsl（光の計算）・paint.glsl（塗りとペンの線）
// 使い方：node tools/make-event-art.mjs   （一部だけなら ID=f105,f209、下書きは SCALE=1 SS=1 OUT=場所、同時に描く数は JOBS=4。
// LOOKS=1 で、絵の感じを5通りに変えた比べる絵も作る）
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const SCALE = Number(process.env.SCALE || 2), SS = Number(process.env.SS || 1.25), JOBS = Number(process.env.JOBS || 4), OUT = process.env.OUT || "src/client/art/events", QUALITY = 0.82;

// 階ごとの色は、戦闘の背景（tools/make-backdrops.mjs）と同じ。4つめは、どの階でも出るイベントの色（石の、少し青むらさき）
const LAMP = "#cf7f45";
const FLOORS = [
    { shade: "#13111a", mid: "#443f4a", light: "#968e8c", glow: "#a9c2cc", accent: "#46553c", stain: "#6b442c", lamp: LAMP },
    { shade: "#131015", mid: "#42363a", light: "#8c7763", glow: "#86c6b2", accent: "#d0bf99", stain: "#5f3d28", lamp: LAMP },
    { shade: "#120d1a", mid: "#35254a", light: "#735080", glow: "#fb9aae", accent: "#7f2b4c", stain: "#54302c", lamp: LAMP },
    { shade: "#11111a", mid: "#3e3d4d", light: "#8f8c98", glow: "#a8aed0", accent: "#474a58", stain: "#5c4236", lamp: LAMP },
];
// 絵の感じ：暗さ・傷と斜線の量・色のこさ（paint.glsl の uLook）。1番めが、ゲームで使う感じ（2026-12-24 ユーザーが「もっと暗く、こわく」に決めた）
const LOOKS = [[1.32, 1.1, 0.9], [1, 1, 1], [0.76, 0.9, 1.08], [0.94, 0.15, 1.05], [0.90, 1.7, 0.28]];
const looks = process.env.LOOKS ? LOOKS : LOOKS.slice(0, 1);

const read = f => readFileSync(new URL("./event-art/" + f, import.meta.url), "utf-8");
const lib = read("lib.glsl") + read("props.glsl"), main = read("main.glsl"), paint = read("paint.glsl");
const ids = process.env.ID ? process.env.ID.split(",") : readdirSync(new URL("./event-art/scenes/", import.meta.url)).map(f => f.replace(".glsl", "")).sort();
mkdirSync(OUT, { recursive: true });

// 場面の設定を、描く工程へ渡す数に直す。書かなかった物は、ふつうの値にする
//   cam＝目の高さ・拡大・地平線（px）・主役の横の位置（px）。key＝主な光の場所と弱まり方。keyCol＝主な光の色。fog＝もやの中心（px）と濃さ
//   lamps＝[x,y,z,強さ,色,にじみ]。beams＝[上の点, 下の点（px）, 上の太さ, 下の太さ, 強さ, 色]。mist＝[色,高さ,こさ,むらの細かさ]
//   crop＝[左,上,幅,高さ]（px。一部だけを切り出して出す）。out＝置き場所（イベントの背景ではない絵）
//   motes＝[色,量,大きさ,ぼけ]。mark＝[落書きの色,光る強さ]。water＝[色,水面の高さ]。pal＝階の色の上書き。look＝絵の感じの上書き
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), pad = (a, n) => [...a, ...Array(n).fill(0)].slice(0, n);
function uniforms(s)
{
    const f = { ...FLOORS[s.floor], ...s.pal }, L = s.lamps ?? [], B = s.beams ?? [], u = { uFloor: ["1i", s.floor % 3], uCam: ["4fv", s.cam], uFog: ["3fv", s.fog ?? [240, 180, 0.06]] };
    for (const k of ["shade", "mid", "light", "glow", "accent", "stain", "lamp"]) u["u" + k[0].toUpperCase() + k.slice(1)] = ["3fv", rgb(f[k])];
    u.uKey = ["3fv", s.key.slice(0, 3)]; u.uKeyDrop = ["1f", s.key[3]]; u.uKeyCol = ["3fv", s.keyCol ? rgb(s.keyCol) : [0, 0, 0]];
    u["uLamps[0]"] = ["4fv", pad(L.flatMap(l => l.slice(0, 4)), 12)]; u["uLampCol[0]"] = ["3fv", pad(L.flatMap(l => rgb(l[4] ?? LAMP)), 9)]; u["uHalo[0]"] = ["1fv", pad(L.map(l => l[5] ?? 1), 3)];
    u["uBeam[0]"] = ["4fv", pad(B.flatMap(b => b.slice(0, 4)), 8)]; u["uBeamW[0]"] = ["3fv", pad(B.flatMap(b => b.slice(4, 7)), 6)]; u["uBeamCol[0]"] = ["3fv", pad(B.flatMap(b => rgb(b[7] ?? f.glow)), 6)];
    const mi = s.mist ?? ["#000000", 1, 0, 1], mo = s.motes ?? ["#000000", 0, 1, 0], mk = s.mark ?? ["#0d0b10", 0], wa = s.water ?? ["#000000", -90];
    u.uMistCol = ["3fv", rgb(mi[0])]; u.uMist = ["3fv", mi.slice(1)]; u.uMoteCol = ["3fv", rgb(mo[0])]; u.uMote = ["3fv", mo.slice(1)];
    u.uMarkCol = ["3fv", rgb(mk[0])]; u.uMarkGlow = ["1f", mk[1]]; u.uWaterCol = ["3fv", rgb(wa[0])]; u.uWater = ["1f", wa[1]];
    return u;
}

// 1つのブラウザは、絵を CPU 1つ分でしか描かない。だから、同時に描く数だけブラウザを開く
const open = () => chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = 0;
async function draw(page, id)
{
    const t0 = Date.now(), src = read("scenes/" + id + ".glsl"), s = JSON.parse(src.slice(4, src.indexOf("\n")));
    const urls = await page.evaluate(async ({ shape, paint, u, w, h, crop: [cx, cy, cw, ch], ss, q, looks }) =>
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
                if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o).split("\n").slice(0, 4).map(l => { const n = l.match(/0:(\d+)/); return l + (n ? "  >> " + src.split("\n")[n[1] - 1].trim().slice(0, 200) : ""); }).join("\n"));
                gl.attachShader(p, o);
            }
            gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
            gl.useProgram(p); gl.uniform2f(gl.getUniformLocation(p, "uRes"), W, H);
            for (const [n, [t, v]] of Object.entries(u)) gl["uniform" + t](gl.getUniformLocation(p, n), v);
            return p;
        };
        const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
        const g = tex(), m = tex(), l = tex(), fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        [g, m, l].forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
        gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, W, H);
        // 1工程目（形と光）。一度に描くと重くて止められるので、小さく区切って描く
        prog(shape); gl.enable(gl.SCISSOR_TEST);
        for (let y = 0; y < H; y += 75) for (let x = 0; x < W; x += 150) { gl.scissor(x, y, 150, 75); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
        gl.disable(gl.SCISSOR_TEST);
        // 2工程目（塗りとペンの線）
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const v = prog(paint), res = [];
        [["uGeo", g], ["uMat", m], ["uLit", l]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(v, n), i); });
        for (const k of looks)
        {
            gl.uniform3fv(gl.getUniformLocation(v, "uLook"), k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
            const out = document.createElement("canvas"); out.width = cw; out.height = ch;
            const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, cx * ss, cy * ss, cw * ss, ch * ss, 0, 0, cw, ch);
            res.push(out.toDataURL("image/webp", q));
        }
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return res;
    }, { shape: lib + src + main, paint, u: uniforms(s), w: 800 * SCALE, h: 450 * SCALE, crop: (s.crop ?? [0, 0, 800, 450]).map(n => n * SCALE), ss: SS, q: QUALITY, looks: s.look && !process.env.LOOKS ? [s.look] : looks });
    urls.forEach((url, i) =>
    {
        const data = Buffer.from(url.split(",")[1], "base64"), path = (process.env.OUT || s.out || OUT) + "/" + id + (i ? "-look" + (i + 1) : "") + ".webp";
        writeFileSync(path, data);
        console.log(path, s.name, Math.round(data.length / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
    });
}
const queue = [...ids];
await Promise.all(Array.from({ length: Math.min(JOBS, ids.length) }, async () =>
{
    const browser = await open();
    try
    {
        const page = await browser.newPage(); page.setDefaultTimeout(0);
        for (let id; (id = queue.shift()); ) { try { await draw(page, id); } catch (e) { failed++; console.log("描けなかった：" + id + "\n" + String(e.message).slice(0, 900)); } }
    }
    finally { await browser.close(); }
}));
if (failed) process.exit(1);
