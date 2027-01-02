// 立体を計算で組み立てて、ペン画風に塗った絵を作る（背景 make-backdrops.mjs と、敵 make-enemies.mjs で使う）。
// 1工程目 shape：向き・奥行き・材質・陰を3枚の表に書き出す。2工程目 paint：その表に、塗りとペンの線をのせる
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const tools = new URL("../", import.meta.url), read = path => readFileSync(new URL(path, tools), "utf-8");

/** tools/ の中の GLSL を読む。「//#common」の行には、共通の計算を入れる */
export function glsl(path) { return read(path).replace("//#common", read("paint3d/common.glsl")); }

export async function openPainter()
{
    const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    await page.evaluate(setup);
    return { browser, page };
}

/** ページの中に、2つの工程を流す道具 openGl を置く */
function setup()
{
    globalThis.openGl = (W, H, shape, paint, ints) =>
    {
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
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
        const maps = [tex(), tex(), tex()], at = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2], fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        maps.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, at[i], gl.TEXTURE_2D, t, 0));
        gl.drawBuffers(at);
        gl.viewport(0, 0, W, H);
        const u = (p, n) => gl.getUniformLocation(p, n), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
        const start = p => { gl.useProgram(p); for (const [n, v] of Object.entries(ints)) gl.uniform1i(u(p, n), v); gl.uniform2f(u(p, "uRes"), W, H); };
        /** 値を渡す：色（文字列）・数・4つ組・3つ組の並び */
        const set = (p, o) => { for (const [n, v] of Object.entries(o)) if (typeof v === "string") gl.uniform3fv(u(p, n), rgb(v)); else if (typeof v === "number") gl.uniform1f(u(p, n), v); else if (v.length === 4) gl.uniform4fv(u(p, n), v); else gl.uniform3fv(u(p, n), v); };
        const a = prog(shape), b = prog(paint);
        start(b); maps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u(b, ["uGeo", "uMat", "uLit"][i]), i); });
        return {
            cv,
            /** 1工程目。一度に描くと重くて止められるので、小さく区切って描く。where＝描く四角の一覧 [x, y, 幅, 高さ]（ほかは空にする） */
            async shape(vals = {}, more = {}, where = null)
            {
                gl.bindFramebuffer(gl.FRAMEBUFFER, fb); start(a); set(a, vals); for (const [n, v] of Object.entries(more)) gl.uniform1i(u(a, n), v);
                gl.enable(gl.SCISSOR_TEST);
                if (where)
                {
                    gl.disable(gl.SCISSOR_TEST); for (let i = 0; i < 3; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]); gl.enable(gl.SCISSOR_TEST);
                    let n = 0; for (const t of where) { gl.scissor(...t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); if (++n % 12 === 0) await new Promise(r => setTimeout(r)); }
                }
                else for (let y = 0; y < H; y += 100) for (let x = 0; x < W; x += 200) { gl.scissor(x, y, 200, 100); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
                gl.disable(gl.SCISSOR_TEST);
            },
            /** 2工程目。cv に描く */
            paint(vals) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(b); set(b, vals); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); },
            /** 描いた絵の色（下の行から並ぶ） */
            pixels() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; },
            /** 1工程目の表の、材質と部品の番号の列（下の行から並ぶ） */
            mats() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(at[1]); const d = new Float32Array(W * H * 4), r = new Float32Array(W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, d); for (let i = 0; i < r.length; i++) r[i] = d[i * 4]; return r; },
            close() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
        };
    };
}

/**
 * 絵を描いて、webp の data URL の一覧を返す。
 * ints＝両方の工程に渡す整数、vals＝1工程目に渡す値、colors＝2工程目に渡す値、shots＝2工程目だけを変えて描く回数ぶんの値（1つにつき1枚）。
 * w・h＝書き出す大きさ、ss＝その何倍で描いてから縮めるか（線のぎざぎざを消す）
 */
export function paint3d(page, job)
{
    return page.evaluate(async ({ shape, paint, ints, vals, colors, shots, w, h, ss, q }) =>
    {
        const P = globalThis.openGl(Math.round(w * ss), Math.round(h * ss), shape, paint, ints);
        await P.shape(vals); P.paint(colors);
        const out = document.createElement("canvas"); out.width = w; out.height = h;
        const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high";
        const res = shots.map(o => { P.paint(o); c2.clearRect(0, 0, w, h); c2.drawImage(P.cv, 0, 0, w, h); return out.toDataURL("image/webp", q); });
        P.close();
        return res;
    }, job);
}

/**
 * 部品に分かれた絵を描いて、1枚にまとめた webp と、部品の一覧を返す。
 * 全体を1回、部品だけを1回ずつ描く。部品 k の絵は「全体の絵で k が見えている所」＋「手前の部品に隠れている所（k だけの絵から）」。
 * だから、動かさずに重ねると全体の絵と同じになり、動かしても穴があかない。
 * ups[k]＝その部品が付いている親の番号（無ければ −1）、low＝足もとの幅を測る高さ（絵の高さの割合）。
 * grips＝にぎられている部品の番号。手（奥に重ねる部品）に隠れた所は、上の絵に入らないので、手の奥に重ねる別の部品（番号は N＋k）として書き出す。手から落ちたときに、2つに切れて見えない
 * marks[k]＝その部品の軸と先の場所 [x, y, x, y]（書き出す絵の中の割合 0〜1。つなぎ目に線を描かないために使う）。null＝使わない番号。そこに絵があれば、表の書きもらしなので止まる
 * still＝床に散らばった石など、体といっしょに動かない部品の番号（無ければ −1）。足もとの幅を測るときに、数えない
 * rear＝体の奥にある部品 [番号, 明るさ]（背負った鐘・のどの光など）。下の数え方では手前にされてしまうので、いちばん先に描く。体の影が焼きついていると、揺れたときに変に見えるので、その部品だけの絵を使う
 */
export function paintParts(page, job)
{
    return page.evaluate(async ({ shape, paint, ints, vals, colors, marks, ups, grips = [], rear = [], still = -1, low, w, h, ss, q }) =>
    {
        const W = Math.round(w * ss), H = Math.round(h * ss), N = marks.length, P = globalThis.openGl(W, H, shape, paint, ints), size = W * H;
        await P.shape(vals, { uPart: -1 }); P.paint({ ...colors, uJoint: [-9, -9, -9, -9] });
        const all = P.pixels(), own = Int8Array.from(P.mats(), v => Math.floor(v / 32) - 1);      // その点に見えている部品
        const lost = new Set(own.filter(k => k >= 0 && !marks[k])); if (lost.size) throw new Error("部品の表に無い番号に、絵がある：" + [...lost].join("・"));
        // 体の外にはみ出した線は、いちばん近い部品のものにする
        let edge = []; for (let i = 0; i < size; i++) if (own[i] < 0 && all[i * 4 + 3] > 0) edge.push(i);
        const around = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1];
        for (let n = 0; n < 12 && edge.length; n++) { const hit = []; edge = edge.filter(i => { for (const d of around) { const o = own[i + d]; if (o >= 0) { hit.push([i, o]); return false; } } return true; }); for (const [i, o] of hit) own[i] = o; }
        // 部品だけの絵は、体のある所だけ描けばよい
        const tw = 80, th = 56, where = []; for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) { let any = false; for (let j = y; j < Math.min(H, y + th) && !any; j++) for (let i = x; i < Math.min(W, x + tw); i++) if (own[j * W + i] >= 0) { any = true; break; } if (any) where.push([x, y, tw, th]); }
        const solo = [], behind = marks.map(() => new Float64Array(N));      // behind[a][b]＝部品 a が、部品 b を隠している点の数
        for (let k = 0; k < N; k++)
        {
            if (!marks[k]) { solo.push(null); continue; }
            await P.shape(vals, { uPart: k }, where); const m = P.mats(); P.paint({ ...colors, uJoint: marks[k] });
            const px = P.pixels(); let any = false;
            for (let i = 0; i < size; i++) if (px[i * 4 + 3] > 0) { any = true; const o = own[i]; if (o >= 0 && o !== k && m[i] > 0) behind[o][k]++; }
            solo.push(any ? px : null);
        }
        // 重ねる順番：ほかの部品を隠していないものから先に描く。親が子の付け根を隠しているのは、つなぎ目が重なっているだけなので、ほとんど数えない（数えると、腕が胴より奥になり、腕を動かしたときに胴が欠ける）
        const over = (a, b) => { for (let u = ups[b]; u >= 0; u = ups[u]) if (u === a) return 0.05; return 1; };
        const order = rear.map(r => r[0]).filter(k => solo[k]), rest = new Set(marks.map((_, i) => i).filter(i => !order.includes(i) && (solo[i] || own.includes(i))));
        while (rest.size) { let best = -1, low = Infinity; for (const a of rest) { let s = 0; for (const b of rest) if (b !== a) s += behind[a][b] * over(a, b) - behind[b][a] * over(b, a) * 0.001; if (s < low) { low = s; best = a; } } order.push(best); rest.delete(best); }
        // 奥の部品が体に食いこんで、体より手前に見えている所は、体の方を見せる（奥の部品が揺れたときに、体に穴があいて見えないように）
        const deep = new Set(rear.map(r => r[0])), swap = new Uint8Array(size);
        if (rear.length) for (let i = 0; i < size; i++) if (deep.has(own[i])) { let k = own[i]; for (const c of order) if (!deep.has(c) && solo[c] && solo[c][i * 4 + 3] > 200) k = c; own[i] = k; swap[i] = 1; }
        for (const [k, dim] of rear) for (let i = 0; i < size * 4; i++) if (i % 4 < 3 && solo[k]) solo[k][i] *= dim;
        const rank = marks.map((_, i) => order.indexOf(i)), near = Math.ceil(ss * 2), full = document.createElement("canvas"), small = document.createElement("canvas");
        full.width = W; full.height = H; small.width = w; small.height = h;
        const fc = full.getContext("2d", { willReadFrequently: true }), sc = small.getContext("2d", { willReadFrequently: true }); sc.imageSmoothingQuality = "high";
        const put = keep => { const im = fc.createImageData(W, H); for (let i = 0; i < size; i++) { const s = keep(i); if (!s) continue; const al = s[i * 4 + 3]; if (!al) continue; const j = ((H - 1 - Math.floor(i / W)) * W + i % W) * 4; for (let c = 0; c < 3; c++) im.data[j + c] = Math.min(255, s[i * 4 + c] * 255 / al); im.data[j + 3] = al; } fc.putImageData(im, 0, 0); sc.clearRect(0, 0, w, h); sc.drawImage(full, 0, 0, w, h); };
        const cut = () => { const d = sc.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) return null; const c = document.createElement("canvas"); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1; c.getContext("2d").drawImage(small, -x0, -y0); return { x: x0, y: y0, c }; };
        const cuts = [];
        for (const k of order)
        {
            // k のすぐ外がわ（手前の部品の下）まで、全体の絵の色を少しだけのばす。縮めたときに、継ぎ目がすけない
            const mine = new Uint8Array(size); for (let i = 0; i < size; i++) if (own[i] === k) mine[i] = 1;
            for (let n = 0; n < near; n++) { const add = []; for (let i = W; i < size - W; i++) if (!mine[i] && own[i] >= 0 && rank[own[i]] > rank[k] && (mine[i - 1] || mine[i + 1] || mine[i - W] || mine[i + W])) add.push(i); for (const i of add) mine[i] = 1; }
            put(i => own[i] === k ? (swap[i] ? solo[k] : all) : own[i] >= 0 && rank[own[i]] > rank[k] && solo[k]?.[i * 4 + 3] ? solo[k] : mine[i] ? all : null);
            const c = cut(); if (c) cuts.push({ k, ...c });
        }
        for (const k of grips)
        {
            if (!solo[k] || !order.includes(k)) continue;
            const hid = new Uint8Array(size); let n = 0, first = N;
            for (let i = 0; i < size; i++) if (own[i] >= 0 && rank[own[i]] < rank[k] && solo[k][i * 4 + 3] > 200) { hid[i] = 1; n++; first = Math.min(first, rank[own[i]]); }
            if (n < 60 * ss * ss) continue;
            for (let r = 0; r < near * 2; r++) { const add = []; for (let i = W; i < size - W; i++) if (!hid[i] && solo[k][i * 4 + 3] && (hid[i - 1] || hid[i + 1] || hid[i - W] || hid[i + W])) add.push(i); for (const i of add) hid[i] = 1; }      // 継ぎ目が、少し重なるように
            put(i => hid[i] ? solo[k] : null);
            const c = cut(), at = cuts.findIndex(d => d.k < N && rank[d.k] >= first); if (c) cuts.splice(at < 0 ? 0 : at, 0, { k: N + k, ...c });
        }
        put(() => all); const whole = small.toDataURL("image/png"); if (still >= 0) put(i => own[i] === still ? null : all);
        const foot = sc.getImageData(0, Math.round(low * h), w, h - Math.round(low * h)).data; let l = w, r = 0; for (let i = 0; i < foot.length / 4; i++) if (foot[i * 4 + 3] > 100) { l = Math.min(l, i % w); r = Math.max(r, i % w); }
        P.close();
        // 1枚の紙に、背の高い順に並べる
        const gap = 2, room = [...cuts].sort((a, b) => b.c.height - a.c.height), area = cuts.reduce((s, c) => s + (c.c.width + gap) * (c.c.height + gap), 0), sheetW = Math.max(Math.ceil(Math.sqrt(area) * 1.08), ...cuts.map(c => c.c.width + gap));
        let x = 0, y = 0, tall = 0; for (const c of room) { if (x + c.c.width + gap > sheetW) { x = 0; y += tall; tall = 0; } c.u = x; c.v = y; x += c.c.width + gap; tall = Math.max(tall, c.c.height + gap); }
        const sheet = document.createElement("canvas"); sheet.width = sheetW; sheet.height = y + tall; const g = sheet.getContext("2d"); for (const c of cuts) g.drawImage(c.c, c.u, c.v);
        return { sheet: sheet.toDataURL("image/webp", q), whole, ground: [l, r], parts: cuts.map(c => ({ k: c.k, x: c.x, y: c.y, w: c.c.width, h: c.c.height, u: c.u, v: c.v })) };
    }, job);
}
