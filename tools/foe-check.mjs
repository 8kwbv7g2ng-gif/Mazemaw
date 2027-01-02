// 敵の絵と動きを、画像で点検する（src/client/foe.ts で組み立てる。CI には含めない）
// 使い方：node tools/foe-check.mjs s1            → 部品の名前と軸の図、動かしてみた図（部品の継ぎ目に穴が空かないか）
//         node tools/foe-check.mjs s1 attack     → その動きを、12こまに並べる（上＝絵、下＝影だけ）。動きの名前は idle・attack・hurt・down・ready・skill
//         node tools/foe-check.mjs s1,s2 attack  → 何体かの動きを、1体1行で並べる（all なら全部）
//         STAGE=1 node tools/foe-check.mjs a1,a2 skill → 戦闘の画面と同じ置き方で、技の光やほこりも重ねて見る（左の影＝狙われたキャラ）
//         node tools/foe-check.mjs all           → 全部の敵を描いて、動かしたときに体の中のすき間が増えた敵を挙げる（腕と体のあいだの自然なすき間も数えるので、挙がった敵は画像で見る）
//         node tools/foe-check.mjs check         → 全部の敵の、全部の動きを、60分の1秒ずつ数字で見る（急に跳ねる・床の下へ出る・床に着けた足がずれる）
// 出力：第3引数のフォルダ（無ければ /tmp/foe-check）。playwright が入っている環境で
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const [id = "s1", motion = "", out = "/tmp/foe-check"] = process.argv.slice(2);
const STAGE = process.env.STAGE === "1", TEST = 14, LOOK = 600;      // 試しに回す角度（度）。すき間がこの画素数より増えたら、画像で見るように知らせる

// 絵を借りている敵（小こけ玉など）も、借りた絵で点検する
const entry = `import { FoeActor } from "./src/client/foe"; import { FOE_ART } from "./src/client/art/foe"; import { motionsOf, styleOf } from "./src/client/foes"; import { drawFx } from "./src/client/foe-fx"; import { FIELD, HUD } from "./src/client/skin"; import { allFoeDefs } from "./src/core/enemies";
const load=u=>new Promise((r,x)=>{const i=new Image();i.onload=()=>r(i);i.onerror=x;i.src=u}); window.art={...FOE_ART,...Object.fromEntries(allFoeDefs().filter(f=>f.art).map(f=>[f.id,{...FOE_ART[f.art],name:f.name}]))}; window.motionsOf=motionsOf; window.styleOf=styleOf; window.drawFx=drawFx; window.skin={FIELD,HUD};
window.make=async(id,m)=>new FoeActor(id,await load(window.art[id].url),m); window.ok=1;`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, loader: { ".webp": "dataurl", ".mp3": "empty" }, logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch(), page = await browser.newPage();
page.on("pageerror", e => { console.log("NG  " + e.message); process.exitCode = 1; });
await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); await page.waitForFunction("window.ok");
const r = await page.evaluate(async ({ id, motion, TEST, STAGE }) =>
{
    const copy = c => { const d = document.createElement("canvas"); d.width = c.width; d.height = c.height; d.getContext("2d").drawImage(c, 0, 0); return d; };
    const sheet = (cells, cols) =>
    {
        const w = Math.max(...cells.map(c => c.width)), h = Math.max(...cells.map(c => c.height)), s = document.createElement("canvas"); s.width = w * cols; s.height = h * Math.ceil(cells.length / cols);
        const g = s.getContext("2d"); g.fillStyle = "#3a3244"; g.fillRect(0, 0, s.width, s.height); cells.forEach((c, i) => g.drawImage(c, i % cols * w, Math.floor(i / cols) * h)); return s.toDataURL("image/png");
    };
    /** 試しの姿勢：全部の部品を、少しずつ回す */
    const pose = (a, d) => ({ test: { len: 9, keys: [{ t: 0, ease: "line", p: Object.fromEntries(a.parts.filter(p => p.n !== "torso").map((p, i) => [p.n, { r: d * (i % 2 ? 1 : -1) }])) }, { t: 9, ease: "line", p: Object.fromEntries(a.parts.filter(p => p.n !== "torso").map((p, i) => [p.n, { r: d * (i % 2 ? 1 : -1) }])) }] } });
    const shot = async (id, m, t) => { const f = await window.make(id, m); if (t !== null) { f.play(Object.keys(m)[0]); f.step(t); f.bt = 9; } f.draw(); return f.canvas; };
    /** 体に囲まれた、すき間の広さ（外とつながっていない透明な所） */
    const holes = c =>
    {
        const w = c.width, h = c.height, d = c.getContext("2d").getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h), q = [0]; seen[0] = 1;
        while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && d[j * 4 + 3] < 250) { seen[j] = 1; q.push(j); } }
        let n = 0; for (let i = 0; i < w * h; i++) if (!seen[i] && d[i * 4 + 3] < 128) n++; return n;
    };
    const lengthOf = m => m.loop ? m.len : m.len + Math.max(0, ...Object.values(m.lag ?? {}));
    if (id === "check")
    {
        // 1こま（60分の1秒）で動いてよい距離。攻撃は速くてよい（長い剣や鉄球の先）。DEEP＝立ち姿のいちばん下（飛んでいる・ぶら下がっている敵は、足もとの線）より、出てよい量。SLIP＝足のずれ（どれも舞台の値）
        const FAST = { idle: 4, ready: 6, hurt: 40, down: 70, attack: 100, skill: 140 }, DEEP = 8, SLIP = 7, bad = [];
        for (const [k, a] of Object.entries(window.art)) for (const [name, m] of Object.entries(window.motionsOf(k)))
        {
            const f = await window.make(k, { [name]: m }), move = f.motions[name], { feet, pins, size } = window.styleOf(k), corners = p => [[p.x, p.y], [p.x + p.w / a.k, p.y], [p.x, p.y + p.h / a.k], [p.x + p.w / a.k, p.y + p.h / a.k]];
            const at = (w, [x, y]) => [w[0] * x + w[2] * y + w[4], w[1] * x + w[3] * y + w[5]], base = Math.max(0, ...a.parts.flatMap(p => corners(p).map(c => c[1]))), worst = { "跳ねる": [0], "床の下": [0], "足のずれ": [0] };
            const note = (what, v, part, t) => { if (v > worst[what][0]) worst[what] = [v, part, t]; };
            let before = null; f.motion = move; f.from = null; f.dropped.clear();
            for (let t = 0; t <= lengthOf(move); t += 1 / 60)
            {
                f.mt = t; const pose = f.pose(), w = f.place([1, 0, 0, 1, 0, 0], pose), now = a.parts.map((p, i) => corners(p).map(c => at(w[i], c)));
                now.forEach((c, i) => { if (before) c.forEach((q, j) => note("跳ねる", Math.hypot(q[0] - before[i][j][0], q[1] - before[i][j][1]), a.parts[i].n, t)); note("床の下", c.map(q => q[1]).sort((x, y) => y - x)[1] - base, a.parts[i].n, t); });      // 箱の角は絵より外にあるので、2番目に低い角で見る
                if (!pose.root && !m.lie) for (const [, low, foot] of feet) { const i = a.parts.findIndex(p => p.n === low), e = a.parts[i]?.end; if (!e) continue; if (move.loose?.[low]) continue; const [x, y] = at(w[i], e); note("足のずれ", Math.hypot(x - e[0] - (pose[foot]?.x ?? 0), y - e[1] - (pose[foot]?.y ?? 0)), low, t); }
                if (!pose.root && !m.lie) for (const [leg, foot] of pins) { const i = a.parts.findIndex(p => p.n === leg), j = a.parts.findIndex(p => p.n === foot && p.n !== leg), e = a.parts[i]?.end; if (!e || move.loose?.[leg]) continue; const [x, y] = at(w[i], e), [X, Y] = j >= 0 ? at(w[j], e) : [e[0] + (pose[foot]?.x ?? 0), e[1] + (pose[foot]?.y ?? 0)]; note("足のずれ", Math.hypot(x - X, y - Y), leg, t); }
                before = now;
            }
            const lim = { "跳ねる": FAST[name] ?? 75, "床の下": DEEP, "足のずれ": SLIP };
            for (const [what, [v, part, t]] of Object.entries(worst)) if (v > lim[what] * Math.max(1, size)) bad.push(k + " " + name + "：" + what + " " + v.toFixed(0) + "（" + part + "、" + t.toFixed(2) + "秒）");
        }
        return { bad };
    }
    if (motion && STAGE)
    {
        // 戦闘の画面と同じ場所に置いて、光ごと見る。左の影は、狙われたキャラの場所
        const { FIELD, HUD } = window.skin, X0 = 50, W = 750, H = 290, S = 0.52, N = 5, foot = 205, hero = [HUD.heroMid - 5, 142], ids = id === "all" ? Object.keys(window.art) : id.split(","), cells = [];
        for (const k of ids)
        {
            const m = window.motionsOf(k)[motion], a = window.art[k]; if (!m) continue;
            const f = await window.make(k, { [motion]: m }), [l = 0, t = 0, r = 0, b = 0] = f.area, z = Math.min(1, 284 / (a.box[2] - a.box[0]), 150 / -a.box[1]), fx = (m.fx ?? []).map(q => ({ ...q })), end = Math.max(lengthOf(m), ...fx.map(q => q.t + q.d)), hit = m.hit ?? end * 0.4;
            const at = m.hit ? [0.35, 0.7, 0.92].map(v => v * hit).concat([hit + 0.02, hit + 0.07, hit + 0.14, hit + 0.22, hit + 0.34, (hit + end) / 2, end - 0.06]) : Array.from({ length: 10 }, (_, i) => (end - 0.01) * i / 9);
            for (const [i, sec] of at.entries())
            {
                const c = document.createElement("canvas"); c.width = W * S; c.height = H * S; const g = c.getContext("2d"); g.fillStyle = "#3a3244"; g.fillRect(0, 0, c.width, c.height); g.setTransform(S, 0, 0, S, -X0 * S, 0); g.fillStyle = "#57506a"; g.fillRect(X0, foot + 6, W, 2);
                g.beginPath(); g.ellipse(hero[0], hero[1] - 8, 30, 66, 0, 0, 7); g.fill();
                f.play(motion); f.from = null; f.mt = Math.min(sec, m.stay ? 99 : lengthOf(m) - 0.001); f.draw(); g.drawImage(f.canvas, FIELD.one.x + l * z, foot + t * z, (r - l) * z, (b - t) * z);
                window.drawFx(g, fx, sec, { self: [FIELD.one.x, foot + a.box[1] * z / 2], hero, floor: 214, foot, k: z });
                g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = m.hit && i === 3 ? "#ff8a6a" : "#ffb85c"; g.font = "13px sans-serif"; g.fillText((i ? "" : k + " " + a.name + " ") + sec.toFixed(2), 5, 14); g.strokeStyle = "#14111a"; g.strokeRect(0, 0, c.width, c.height); cells.push(c);
            }
        }
        return { png: sheet(cells, N) };
    }
    if (motion && (id === "all" || id.includes(",")))
    {
        const N = 8, rows = [];
        for (const k of id === "all" ? Object.keys(window.art) : id.split(","))
        {
            const m = window.motionsOf(k)[motion]; if (!m) continue;
            const f = await window.make(k, { [motion]: m }), [l, t, r, b] = f.area, S = 1.5, w = Math.ceil((r - l) * S), h = Math.ceil((b - t) * S), row = document.createElement("canvas"); row.width = w * N; row.height = h; const g = row.getContext("2d");
            for (let i = 0; i < N; i++)
            {
                // 攻撃は、当たる前後を細かく見る
                const len = lengthOf(m), at = m.hit ? (m.hit > 0.36 || motion === "skill" ? [0, 0.3, 0.6, 0.8, 1].map(v => v * m.hit).concat([m.hit + 0.08, (m.hit + len) / 2, len - 0.12]) : [0, 0.1, 0.17, 0.26, m.hit, 0.45, 0.7, len - 0.001])[i] : m.stay ? Math.min(len, len * i / (N - 1)) : Math.min(len - 0.001, len * i / (N - 1));
                f.play(motion); f.from = null; f.mt = at; f.draw(); g.drawImage(f.canvas, i * w, 0, w, h);
                g.strokeStyle = "#ffffff30"; g.beginPath(); g.moveTo(i * w, (0 - t) * S); g.lineTo(i * w + w, (0 - t) * S); g.stroke(); g.fillStyle = "#ffb85c"; g.font = "14px sans-serif"; g.fillText((i ? "" : k + " ") + at.toFixed(2), i * w + 6, 16);
            }
            rows.push(row);
        }
        const s = document.createElement("canvas"); s.width = Math.max(...rows.map(r => r.width)); s.height = rows.reduce((n, r) => n + r.height, 0); const g = s.getContext("2d"); g.fillStyle = "#3a3244"; g.fillRect(0, 0, s.width, s.height); let y = 0; for (const r of rows) { g.drawImage(r, 0, y); y += r.height; }
        return { png: s.toDataURL("image/png") };
    }
    if (id === "all") { const rows = []; for (const [k, a] of Object.entries(window.art)) rows.push({ id: k, name: a.name, parts: a.parts.length, rest: holes(await shot(k, {}, null)), moved: Math.max(holes(await shot(k, pose(a, TEST), 0.01)), holes(await shot(k, pose(a, -TEST), 0.01))) }); return { rows }; }
    const a = window.art[id];
    if (motion)
    {
        const m = window.motionsOf(id)[motion]; if (!m) return { none: Object.keys(window.motionsOf(id)) };
        const cells = []; for (let i = 0; i < 12; i++) { const c = copy(await shot(id, { [motion]: m }, Math.min(m.len * i / 11, m.len - 0.001))); cells.push(c); }
        const dark = cells.map(c => { const d = copy(c), g = d.getContext("2d"); g.globalCompositeOperation = "source-in"; g.fillStyle = "#e8dcc0"; g.fillRect(0, 0, d.width, d.height); return d; });
        cells.forEach((c, i) => { const g = c.getContext("2d"); g.fillStyle = "#ffb85c"; g.font = "28px sans-serif"; g.fillText((m.len * i / 11).toFixed(2) + "秒", 12, 34); });
        return { png: sheet([...cells.slice(0, 6), ...dark.slice(0, 6), ...cells.slice(6), ...dark.slice(6)], 6), motion: { len: m.len, hit: m.hit ?? null } };
    }
    const rest = copy(await shot(id, {}, null)), g = rest.getContext("2d"), f = await window.make(id, {}); g.font = "20px sans-serif"; g.textBaseline = "middle";
    a.parts.forEach(p => { const x = (f.ox + p.at[0]) * a.k, y = (f.oy + p.at[1]) * a.k; g.fillStyle = "#7fe3ff"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.strokeStyle = "#14111a"; g.lineWidth = 4; g.strokeText(p.n, x + 8, y); g.fillText(p.n, x + 8, y); });
    return { png: sheet([rest, copy(await shot(id, pose(a, TEST), 0.01)), copy(await shot(id, pose(a, -TEST), 0.01))], 3), names: a.parts.map(p => p.n + (p.up < 0 ? "" : "（親 " + a.parts[p.up].n + "）")) };
}, { id, motion, TEST, STAGE });
await browser.close();
if (r.bad) { console.log(r.bad.map(x => "画像で見る " + x).join("\n") || "OK  跳ねる・床の下・足のずれは、どの動きにも無い"); }
else if (r.rows) for (const x of r.rows) console.log((x.moved - x.rest > LOOK ? "画像で見る " : "OK  ") + x.id + " " + x.name + "：" + x.parts + "部品、囲まれたすき間 " + x.rest + " → 動かすと " + x.moved);
else if (r.none) { console.log("動き「" + motion + "」は、まだ foes.ts に無い（ある動き：" + (r.none.join("・") || "なし") + "）"); process.exitCode = 1; }
else
{
    mkdirSync(out, { recursive: true }); const path = out + "/" + id.replaceAll(",", "-") + (motion ? "_" + motion : "") + (STAGE ? "_stage" : "") + ".png"; writeFileSync(path, Buffer.from(r.png.split(",")[1], "base64")); console.log(path);
    if (r.names) console.log("部品（奥から手前の順）：" + r.names.join("、"));
    if (r.motion) console.log(r.motion.len + "秒、当たるまで " + (r.motion.hit ?? "なし"));
}
