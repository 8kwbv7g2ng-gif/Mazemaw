// 味方20人の動きを、ゲームと同じ描き方で、こまの一覧の絵にして、数字でも点検する。
// 使い方：node tools/motion-check.mjs <人の id> <動き,…|all> [出力先のフォルダ] [こまの数=12]   （playwright が入っている環境で。CI には含めない）
//   動き＝attack・magic・guard・damage・idle・special（マリンは special1〜3）・revive
// 出力：<id>_<動き>.png（上＝絵、下＝影だけ。影だけで、何をしているか分かるか）と、当たるまでの秒・足のすべり・急な飛び・戻りのずれ
// 本物の戦闘の画面での見え方（部屋の光・敵に当たる所）は、ここでは分からない。最後に、ゲームを動かして見る
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { trackAt } from "../src/client/bones.ts";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const [id = "kiri", kind = "attack", out = "/tmp/motion-check", count = "12"] = process.argv.slice(2), ART = `src/client/art/puppet/${id}`, data = JSON.parse(readFileSync(`${ART}_moves.json`, "utf8"));
const names = kind === "all" ? Object.keys(data.moves) : kind.split(","), FPS = 60, H = 260;
const LIFT = 3, SLIP = 20, JUMP = 80, BACK = 1;    // 床から何まで「着いている」とみなすか、許すすべり（足を上げ始める所と、下ろす所の分は出る）、1こま（1/60秒）で手が動いてよい距離、構えとのずれ（どれも、立ち絵の 260×380 の枠の値）
const SLOW = { noa: 0.46, zanku: 0.46, yuno: 0.56 };       // 押してから当たるまでは 0.35 秒以内。重い2人と、ユノだけ長い（ユーザーが決めた）

const entry = `import { Puppet } from "./src/client/puppet"; import { ${id.toUpperCase()} as cast } from "./src/client/acts/${id}"; import moves from "./${ART}_moves.json"; import sheet from "./${ART}_rig.json"; import art from "./${ART}.webp";
const im = new Image(); im.onload = () => { window.make = () => new Puppet(document.createElement("canvas"), cast, sheet, moves, im); window.ok = 1; }; im.src = art;`;
const js = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", loader: { ".webp": "dataurl" }, logLevel: "error" })).outputFiles[0].text;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), page = await browser.newPage();
page.on("pageerror", e => { console.log("NG  " + e.message); process.exitCode = 1; });
await page.setContent("<body></body>"); await page.addScriptTag({ content: js }); await page.waitForFunction("window.ok", null, { timeout: 20000 });
mkdirSync(out, { recursive: true });
for (const name of names)
{
    const png = await page.evaluate(({ name, H, count }) =>
    {
        const p = window.make(), K = 111 / 260, spot = (x, y) => [(x - 166) / K, (y - 62) / K], [x, y] = spot(575, 150), secs = Array.from({ length: count }, (_, i) => p.data.moves[name].len * i / (count - 1));       // 敵は、本物の画面と同じ所に立っている
        const cols = Math.ceil(count / 2), sheet = document.createElement("canvas"), g = sheet.getContext("2d"), tmp = document.createElement("canvas"), h = tmp.getContext("2d");
        p.play(name, ["guard", "damage", "idle", "revive"].includes(name) ? [] : [{ x, y, foot: spot(0, 224)[1], half: 42 / K }]);
        const W = Math.round(H * p.canvas.width / p.canvas.height), rows = W > H * 2 ? count : 2, per = Math.ceil(count / rows);
        sheet.width = (W > H * 2 ? 1 : cols) * W; sheet.height = rows * 2 * H; g.fillStyle = "#4a4352"; g.fillRect(0, 0, sheet.width, sheet.height); g.font = "16px sans-serif"; tmp.width = W; tmp.height = H;
        let t = 0;
        secs.forEach((sec, i) =>
        {
            while (t < sec - 1e-6) { const dt = Math.min(1 / 240, sec - t); p.step(dt); t += dt; }
            p.draw(); const left = i % per * W, top = Math.floor(i / per) * 2 * H;
            g.drawImage(p.canvas, left, top, W, H);
            h.globalCompositeOperation = "source-over"; h.clearRect(0, 0, W, H); h.drawImage(p.canvas, 0, 0, W, H); h.globalCompositeOperation = "source-in"; h.fillStyle = "#e8dcc0"; h.fillRect(0, 0, W, H);
            g.drawImage(tmp, left, top + H); g.fillStyle = "#ffb85c"; g.fillText(sec.toFixed(2) + "秒", left + 8, top + 22);
        });
        p.dispose(); return sheet.toDataURL("image/png");
    }, { name, H, count: Number(count) });
    writeFileSync(`${out}/${id}_${name}.png`, Buffer.from(png.split(",")[1], "base64"));

    const m = data.moves[name], at = (k, sec) => m.tracks[k] ? trackAt(m.tracks[k], sec * 120) : data.rest[k] ?? 0, n = Math.round(m.len * FPS), spot = (k, i) => [at(k + "x", i / FPS), at(k + "y", i / FPS)], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const note = (ok, s) => console.log((ok ? "OK  " : "注意 ") + s);
    console.log(`${id} / ${name}：${m.len}秒、当たるまで ${m.hit ?? "なし"}秒　${out}/${id}_${name}.png`);
    if (name === "attack") note(m.hit <= (SLOW[id] ?? 0.35), `押してから当たるまで ${SLOW[id] ?? 0.35} 秒以内`);
    if (name !== "revive") for (const [k, side] of [["fRa", "手前の足"], ["fLa", "奥の足"]])
    {
        let slip = 0, worst = 0, when = 0;
        for (let i = 1; i <= n; i++) { const a = spot(k, i - 1), b = spot(k, i); if (data.rest[k + "y"] - a[1] > LIFT || data.rest[k + "y"] - b[1] > LIFT) continue; const v = Math.abs(a[0] - b[0]); slip += v; if (v > worst) { worst = v; when = i / FPS; } }
        note(slip <= SLIP, `${side}が床に着いたまま動いた距離 ${slip.toFixed(0)}` + (slip > SLIP ? `（一番ひどいのは ${when.toFixed(2)}秒）` : ""));
    }
    for (const [k, side] of [["Rw", "手前の手"], ["Lw", "奥の手"]])
    {
        let v = 0, when = 0; for (let i = 1; i <= n; i++) { const d = far(spot(k, i), spot(k, i - 1)); if (d > v) { v = d; when = i / FPS; } }
        note(v <= JUMP, `${side}の、1こまで一番大きい動き ${v.toFixed(0)}（${when.toFixed(2)}秒）`);
    }
    const off = Math.max(...["hx", "hy", "pa", "ca", "ha", "Rwx", "Rwy", "Lwx", "Lwy", "fRax", "fRay", "fLax", "fLay"].map(k => Math.abs(at(k, m.len) - (data.rest[k] ?? 0)) % 360));
    note(off < BACK, `最後に構えへ戻る（ずれ ${off.toFixed(1)}）`);
}
await browser.close();
