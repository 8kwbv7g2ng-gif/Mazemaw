// カードの絵を作る。絵はコードで描く方針なので、素材は使わない。
// 立体の部品（tools/card-art/parts.glsl）を、カードごとの置き方（tools/card-art/cards-*.mjs）で組み合わせ、塗り・ペンの線・演出（paint.glsl）をのせる。
// 使い方：node tools/make-card-art.mjs        全部を作り直す
//         IDS=k1,k2 node tools/make-card-art.mjs   その絵だけ（書き直しの確認に。OUT＝別の場所に出す）
// 出すもの：src/client/art/cards/<カードの id>.webp と index.json（絵のある id と、中身のしるし。しるしが変わると、ブラウザが新しい絵を読み直す）
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

// 98×84＝カードの内側の幅×絵の高さ（舞台の目盛り）。3倍で書き出す（スマホの細かい画面で約2.6倍、フルHDのPCで約2.4倍なので）
const SCALE = Number(process.env.SCALE || 3), SS = Number(process.env.SS || 2), QUALITY = 0.82, WORKERS = 4;
const dir = new URL("./card-art/", import.meta.url), OUT = process.env.OUT || new URL("../src/client/art/cards", import.meta.url).pathname;
const read = f => readFileSync(new URL(f, dir), "utf-8"), parts = read("parts.glsl"), paint = read("paint.glsl"), f = n => { const s = String(+n.toFixed(4)); return s.includes(".") ? s : s + ".0"; };

// 部品を包む、おおよその形。ここから遠い所では、細かい形を調べない（刀を11本並べても重くならないように）。書いていない部品は、いつも細かく調べる
const SWORD = "cap(q, vec3(-0.60, 0.0, 0.0), vec3(2.62, 0.12, 0.0), 0.32, 0.32)", BALL = "length(q) - ";
const BOUND = { die: BALL + "0.92", hdie: BALL + "0.92", coin: BALL + "0.52", stack: "cap(q, vec3(0.0), vec3(0.0, 0.98, 0.0), 0.60, 0.60)", clover: BALL + "1.08", pcard: BALL + "0.92", torn: BALL + "0.92", hat: BALL + "1.12", jester: BALL + "1.32", clown: BALL + "0.80", suzu: BALL + "1.12", omamori: BALL + "1.02", ema: BALL + "1.10", garapon: BALL + "1.45", horseshoe: BALL + "0.95", roulette: BALL + "1.12", pig: BALL + "1.22", maneki: BALL + "1.02", purse: BALL + "0.98", chest: BALL + "1.55", heap: BALL + "1.18", lots: BALL + "1.12", dcup: BALL + "0.92", springbox: BALL + "1.35", buffoon: BALL + "1.62", daruma: BALL + "0.94", deed: BALL + "1.12", bouncer: BALL + "1.62", pushhand: BALL + "2.75", jcup: BALL + "1.32", bud: BALL + "1.30", wand: "cap(q, vec3(-0.95, 0.0, 0.0), vec3(0.95, 0.0, 0.0), 0.08, 0.08)", ball: BALL + "0.51", hheart: BALL + "0.80", lantern: BALL + "1.55", shovel: "cap(q, vec3(-1.56, 0.0, 0.0), vec3(1.30, 0.0, 0.0), 0.32, 0.45)", scythe: BALL + "1.98", bell: BALL + "1.0", tomb: BALL + "1.12", staff: "cap(q, vec3(-2.1, 0.0, 0.0), vec3(0.95, 0.0, 0.0), 0.10, 0.75)", bandage: BALL + "1.75", lyre: BALL + "1.25", leaf: BALL + "1.12", sprout: BALL + "1.25", beads: BALL + "1.75", halo: BALL + "0.86", tome: BALL + "1.12", openbook: BALL + "1.38", syringe: "cap(q, vec3(-1.3, 0.0, 0.0), vec3(1.62, 0.0, 0.0), 0.48, 0.10)", flute: BALL + "1.62", whistle: BALL + "1.25", wolf: BALL + "1.12", eagle: BALL + "1.95", turtle: BALL + "1.42", chick: BALL + "1.20", branch: "cap(q, vec3(-1.9, 0.0, 0.0), vec3(1.6, 0.2, 0.0), 0.60, 0.62)", stag: BALL + "1.72", paw: BALL + "1.75", piece: "cap(q, vec3(0.0, -0.55, 0.0), vec3(0.0, 0.88, 0.0), 0.46, 0.28)", chart: BALL + "1.55", baton: "cap(q, vec3(-1.10, 0.0, 0.0), vec3(1.15, 0.0, 0.0), 0.18, 0.07)", quill: "cap(q, vec3(0.0), vec3(1.85, 0.25, 0.0), 0.08, 0.38)", gunbai: BALL + "1.62", saihai: "cap(q, vec3(-1.70, 0.0, 0.0), vec3(0.35, 0.0, 0.0), 0.16, 1.15)", drum: BALL + "1.25", compassp: BALL + "1.28", spyglass: "cap(q, vec3(-1.25, 0.0, 0.0), vec3(1.18, 0.0, 0.0), 0.26, 0.38)", hourglass: BALL + "1.12", flask: BALL + "1.0", oflask: BALL + "1.0", plate: BALL + "1.02", spoon: "cap(q, vec3(-1.10, 0.0, 0.0), vec3(0.80, 0.0, 0.0), 0.16, 0.34)", notedmap: BALL + "1.55", dipped: SWORD, tie: BALL + "0.92", vial: BALL + "0.95", crystal: BALL + "1.02", gem: BALL + "0.66", star5: BALL + "0.92", armillary: BALL + "1.75", palm: BALL + "1.55", tarot: BALL + "1.05", teacup: BALL + "1.0", candle: BALL + "1.10", ironball: BALL + "0.85", cuff: BALL + "0.68", mortar: BALL + "1.32", mushroom: BALL + "0.98", bow: BALL + "1.38", glasses: BALL + "1.45", sensu: BALL + "1.75", links: BALL + "1.0", needle: "cap(q, vec3(-1.70, 0.0, 0.0), vec3(1.25, 0.0, 0.0), 0.30, 0.10)", buckler: BALL + "0.95", spiked: BALL + "1.25", tower: "cap(q, vec3(0.0, -0.9, 0.0), vec3(0.0, 0.75, 0.0), 0.62, 0.70)", cannon: BALL + "1.30", maul: "cap(q, vec3(-2.25, 0.0, 0.0), vec3(0.0), 0.16, 0.85)", haft: "cap(q, vec3(-2.3, 0.0, 0.0), vec3(0.0), 0.16, 0.12)", stake: "cap(q, vec3(-1.0, 0.0, 0.0), vec3(1.0, 0.0, 0.0), 0.17, 0.05)", spear: "cap(q, vec3(-2.2, 0.0, 0.0), vec3(1.65, 0.0, 0.0), 0.16, 0.24)", ironfist: "cap(q, vec3(0.1, 0.0, 0.0), vec3(-1.15, 0.0, 0.0), 0.50, 0.32)", haori: BALL + "1.55", visor: BALL + "0.95", urchin: BALL + "1.15", crown: BALL + "1.25", pot: BALL + "1.30", boot: BALL + "1.0", cuirass: BALL + "1.20", thornmail: BALL + "1.60", warhorn: BALL + "1.60", mirror: BALL + "0.95", scales: BALL + "1.60", arrow: "cap(q, vec3(-1.4, 0.0, 0.0), vec3(0.0), 0.18, 0.12)", banner: BALL + "1.75", abacus: BALL + "1.30", thorns: BALL + "1.10", knot: BALL + "1.15", ram: "cap(q, vec3(-2.2, 0.0, 0.0), vec3(0.9, 0.0, 0.0), 0.42, 0.42)", katana: SWORD, katanaBlood: SWORD, katanaRust: SWORD, bladeOnly: SWORD, greatsword: "cap(q, vec3(-0.60, 0.0, 0.0), vec3(2.72, 0.0, 0.0), 0.66, 0.30)", sheathed: "cap(q, vec3(-0.60, 0.0, 0.0), vec3(3.70, 0.45, 0.0), 0.50, 0.50)", kunai: "cap(q, vec3(-0.70, 0.0, 0.0), vec3(1.25, 0.0, 0.0), 0.22, 0.22)", skull: BALL + "0.85", mask: BALL + "1.35", helm: BALL + "1.55", maw: BALL + "1.45", fangs: BALL + "1.15", heart: BALL + "0.90", drop: BALL + "0.80", goblet: BALL + "1.0", blossom: BALL + "1.0", bird: BALL + "1.45", shield: BALL + "1.55", anvil: BALL + "1.35", scroll: BALL + "1.45", axe: "cap(q, vec3(-0.70, 0.0, 0.0), vec3(1.65, 0.0, 0.0), 0.12, 1.0)", snapped: "cap(q, vec3(-0.60, 0.0, 0.0), vec3(2.72, 0.0, 0.0), 0.66, 0.30)", claws: "cap(q, vec3(-1.15, 0.0, 0.0), vec3(1.85, 0.0, 0.0), 0.36, 0.62)", fist: "cap(q, vec3(0.1, 0.0, 0.0), vec3(-1.15, 0.0, 0.0), 0.50, 0.32)" };

/** 道具の置き方を、GLSL の文にする */
const place = ([call, x, y, z, rz = 0, ry = 0, rx = 0, s = 1]) =>
    `    q = p - vec3(${f(x)}, ${f(y)}, ${f(z)});` + (rz ? ` q.xy = rot(${f(rz)}) * q.xy;` : "") + (ry ? ` q.xz = rot(${f(ry)}) * q.xz;` : "") + (rx ? ` q.yz = rot(${f(rx)}) * q.yz;` : "") + ` q /= ${f(s)}; ` + (b => b ? `h.x = ${b}; if (h.x > 0.2) h.yz = vec2(0.0); else h = ${call};` : `h = ${call};`)(BOUND[call.match(/(\w+)\(q/)[1]]) + ` h.x *= ${f(s)}; r = U(r, h);\n`;

const jobs = [], want = process.env.IDS?.split(",");
for (const file of readdirSync(dir).filter(n => /^cards-.*\.mjs$/.test(n)).sort())
{
    const { color, cards } = await import(new URL(file, dir));
    for (const [id, c] of Object.entries(cards)) if (!want || want.includes(id)) jobs.push({ id, color: { ...color, ...(c.deep ? c : {}) }, c, shape: parts.replace("/*MAP*/", c.o.map(place).join("")), paint: paint.replace("/*BACK*/", "    " + (c.back || "")).replace("/*FRONT*/", "    " + (c.front || "")) });
}

/** ブラウザの中で1枚描く */
async function draw({ job, w, h, ss, q })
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
            if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(job.id + "\n" + gl.getShaderInfoLog(o));
            gl.attachShader(p, o);
        }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        return p;
    };
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    const g = tex(), m = tex(); gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, m, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, W, H);
    const u = (p, n) => gl.getUniformLocation(p, n), a = prog(job.shape); gl.useProgram(a); gl.uniform2f(u(a, "uRes"), W, H);
    // 一度に描くと重くて止められるので、小さく区切って描く
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < H; y += 84) for (let x = 0; x < W; x += 196) { gl.scissor(x, y, 196, 84); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const b = prog(job.paint), c = job.c, rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255); gl.useProgram(b); gl.uniform2f(u(b, "uRes"), W, H);
    gl.uniform3fv(u(b, "uDeep"), rgb(job.color.deep)); gl.uniform3fv(u(b, "uRole"), rgb(job.color.role)); gl.uniform3fv(u(b, "uPale"), rgb(job.color.pale));
    gl.uniform2fv(u(b, "uC"), c.c ?? [49, 41]); gl.uniform1f(u(b, "uGlow"), c.glow ?? 1); gl.uniform4fv(u(b, "uLamp"), c.lamp ?? [0, 0, 0, 0]); gl.uniform3fv(u(b, "uLampCol"), c.lampCol ?? [1.0, 0.55, 0.28]);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); gl.uniform1i(u(b, "uGeo"), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, m); gl.uniform1i(u(b, "uMat"), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    const out = document.createElement("canvas"); out.width = w; out.height = h; const c2 = out.getContext("2d"); c2.imageSmoothingQuality = "high"; c2.drawImage(cv, 0, 0, w, h);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return out.toDataURL("image/webp", q);
}

mkdirSync(OUT, { recursive: true });
const t0 = Date.now(), index = existsSync(OUT + "/index.json") ? JSON.parse(readFileSync(OUT + "/index.json", "utf-8")) : {};
const save = (id, url) => { const data = Buffer.from(url.split(",")[1], "base64"); writeFileSync(OUT + "/" + id + ".webp", data); index[id] = createHash("md5").update(data).digest("hex").slice(0, 6); count++; return data.length; };
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let bytes = 0, count = 0; const bad = [], queue = [...jobs];
try
{
    await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () =>
    {
        const page = await browser.newPage(); page.setDefaultTimeout(0);
        for (let job; (job = queue.shift());)
        {
            try { const url = await page.evaluate(draw, { job, w: 98 * SCALE, h: 84 * SCALE, ss: SS, q: QUALITY }); bytes += save(job.id, url); }
            catch (e) { bad.push(job.id + "：" + String(e.message).slice(0, 400)); }
        }
    }));
}
finally { await browser.close(); }
writeFileSync(OUT + "/index.json", JSON.stringify(Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))), null, 0).replace(/,/g, ",\n") + "\n");
console.log(count + "枚", Math.round(bytes / 1024) + "KB", ((Date.now() - t0) / 1000).toFixed(1) + "秒");
if (bad.length) { console.error("描けなかった絵：\n" + bad.join("\n")); process.exit(1); }
