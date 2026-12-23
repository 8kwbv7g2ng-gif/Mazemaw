// 敵の絵と動きを、画像で点検する（src/client/foe.ts で組み立てる。CI には含めない）
// 使い方：node tools/foe-check.mjs s1            → 部品の名前と軸の図、動かしてみた図（部品の継ぎ目に穴が空かないか）
//         node tools/foe-check.mjs s1 attack     → foes.ts に書いた動きを、12こまに並べる（上＝絵、下＝影だけ）
//         node tools/foe-check.mjs all           → 全部の敵を描いて、動かしたときに体の中のすき間が増えた敵を挙げる（腕と体のあいだの自然なすき間も数えるので、挙がった敵は画像で見る）
// 出力：第3引数のフォルダ（無ければ /tmp/foe-check）。playwright が入っている環境で
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const [id = "s1", motion = "", out = "/tmp/foe-check"] = process.argv.slice(2);
const TEST = 14, LOOK = 600;      // 試しに回す角度（度）。すき間がこの画素数より増えたら、画像で見るように知らせる

const entry = `import { FoeActor } from "./src/client/foe"; import { FOE_ART } from "./src/client/art/foe"; import { FOE_MOTIONS } from "./src/client/foes";
const load=u=>new Promise((r,x)=>{const i=new Image();i.onload=()=>r(i);i.onerror=x;i.src=u}); window.art=FOE_ART; window.motions=FOE_MOTIONS;
window.make=async(id,m)=>new FoeActor(id,await load(FOE_ART[id].url),m); window.ok=1;`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, loader: { ".webp": "dataurl" }, logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch(), page = await browser.newPage();
page.on("pageerror", e => { console.log("NG  " + e.message); process.exitCode = 1; });
await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); await page.waitForFunction("window.ok");
const r = await page.evaluate(async ({ id, motion, TEST }) =>
{
    const copy = c => { const d = document.createElement("canvas"); d.width = c.width; d.height = c.height; d.getContext("2d").drawImage(c, 0, 0); return d; };
    const sheet = (cells, cols) =>
    {
        const w = Math.max(...cells.map(c => c.width)), h = Math.max(...cells.map(c => c.height)), s = document.createElement("canvas"); s.width = w * cols; s.height = h * Math.ceil(cells.length / cols);
        const g = s.getContext("2d"); g.fillStyle = "#3a3244"; g.fillRect(0, 0, s.width, s.height); cells.forEach((c, i) => g.drawImage(c, i % cols * w, Math.floor(i / cols) * h)); return s.toDataURL("image/png");
    };
    /** 試しの姿勢：全部の部品を、少しずつ同じ向きに回す */
    const pose = (a, d) => ({ test: { len: 9, keys: [{ t: 0, ease: "line", p: Object.fromEntries(a.parts.filter(p => p.n !== "torso").map((p, i) => [p.n, { r: d * (i % 2 ? 1 : -1) }])) }, { t: 9, ease: "line", p: Object.fromEntries(a.parts.filter(p => p.n !== "torso").map((p, i) => [p.n, { r: d * (i % 2 ? 1 : -1) }])) }] } });
    const shot = async (id, m, t) => { const f = await window.make(id, m); if (t !== null) { f.play(Object.keys(m)[0]); f.step(t); } f.draw(); return f.canvas; };
    /** 体に囲まれた、すき間の広さ（外とつながっていない透明な所） */
    const holes = c =>
    {
        const w = c.width, h = c.height, d = c.getContext("2d").getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h), q = [0]; seen[0] = 1;
        while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && d[j * 4 + 3] < 250) { seen[j] = 1; q.push(j); } }
        let n = 0; for (let i = 0; i < w * h; i++) if (!seen[i] && d[i * 4 + 3] < 128) n++; return n;
    };
    if (id === "all") { const rows = []; for (const [k, a] of Object.entries(window.art)) rows.push({ id: k, name: a.name, parts: a.parts.length, rest: holes(await shot(k, {}, null)), moved: Math.max(holes(await shot(k, pose(a, TEST), 0.01)), holes(await shot(k, pose(a, -TEST), 0.01))) }); return { rows }; }
    const a = window.art[id];
    if (motion)
    {
        const m = { ...window.motions.all, ...window.motions[id] }[motion]; if (!m) return { none: Object.keys({ ...window.motions.all, ...window.motions[id] }) };
        const cells = []; for (let i = 0; i < 12; i++) { const c = copy(await shot(id, { [motion]: m }, Math.min(m.len * i / 11, m.len - 0.001))); cells.push(c); }
        const dark = cells.map(c => { const d = copy(c), g = d.getContext("2d"); g.globalCompositeOperation = "source-in"; g.fillStyle = "#e8dcc0"; g.fillRect(0, 0, d.width, d.height); return d; });
        cells.forEach((c, i) => { const g = c.getContext("2d"); g.fillStyle = "#ffb85c"; g.font = "28px sans-serif"; g.fillText((m.len * i / 11).toFixed(2) + "秒", 12, 34); });
        return { png: sheet([...cells.slice(0, 6), ...dark.slice(0, 6), ...cells.slice(6), ...dark.slice(6)], 6), motion: { len: m.len, hit: m.hit ?? null } };
    }
    const rest = copy(await shot(id, {}, null)), g = rest.getContext("2d"), f = await window.make(id, {}); g.font = "20px sans-serif"; g.textBaseline = "middle";
    a.parts.forEach(p => { const x = (f.ox + p.at[0]) * a.k, y = (f.oy + p.at[1]) * a.k; g.fillStyle = "#7fe3ff"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = "#14111a"; g.lineWidth = 4; g.strokeText(p.n, x + 8, y); g.fillText(p.n, x + 8, y); });
    return { png: sheet([rest, copy(await shot(id, pose(a, TEST), 0.01)), copy(await shot(id, pose(a, -TEST), 0.01))], 3), names: a.parts.map(p => p.n + (p.up < 0 ? "" : "（親 " + a.parts[p.up].n + "）")) };
}, { id, motion, TEST });
await browser.close();
if (r.rows) for (const x of r.rows) console.log((x.moved - x.rest > LOOK ? "画像で見る " : "OK  ") + x.id + " " + x.name + "：" + x.parts + "部品、囲まれたすき間 " + x.rest + " → 動かすと " + x.moved);
else if (r.none) { console.log("動き「" + motion + "」は、まだ foes.ts に無い（ある動き：" + (r.none.join("・") || "なし") + "）"); process.exitCode = 1; }
else
{
    mkdirSync(out, { recursive: true }); const path = out + "/" + id + (motion ? "_" + motion : "") + ".png"; writeFileSync(path, Buffer.from(r.png.split(",")[1], "base64")); console.log(path);
    if (r.names) console.log("部品（奥から手前の順）：" + r.names.join("、"));
    if (r.motion) console.log(r.motion.len + "秒、当たるまで " + (r.motion.hit ?? "なし"));
}
