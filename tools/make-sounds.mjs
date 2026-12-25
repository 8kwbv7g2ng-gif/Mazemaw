// 効果音の案を作り、聞きくらべのページ（Tools/style-samples/sound-look/index.html）に埋め込む。
// 音の中身は tools/sound/list.mjs、重ねる部品は tools/sound/mix.mjs、素材は tools/sound/src/（出どころは docs/assets-licenses.md）。
// 使い方：node tools/make-sounds.mjs   （ffmpeg が要る。WAV も見たいときは WAV=出す場所）
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loudness, mix, SR, wav } from "./sound/mix.mjs";
import { SOUNDS } from "./sound/list.mjs";

const OUT = "Tools/style-samples/sound-look", BARS = 40;
const mp3 = data => execFileSync("ffmpeg", ["-v", "error", "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "96k", "-f", "mp3", "pipe:1"], { input: data });

let bad = 0;
const page = SOUNDS.map(s => ({
    id: s.id, name: s.name, when: s.when,
    takes: s.takes.map((t, i) =>
    {
        const buf = mix(t.layers, s.level), peak = buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0), step = buf.length / BARS;
        const start = Math.abs(buf[0]), db = v => (20 * Math.log10(v)).toFixed(1).padStart(6);
        const wrong = !Number.isFinite(peak) || peak > 0.96 || start > 0.2 || buf.length / SR > 1.4 || loudness(buf) < s.level * 0.6;
        if (wrong) bad++;
        console.log((s.id + (i + 1)).padEnd(9), (buf.length / SR).toFixed(2) + "秒", "最大" + db(peak) + "dB", "大きさ" + db(loudness(buf)) + "dB", wrong ? "← 要確認" : "");
        if (process.env.WAV) { mkdirSync(process.env.WAV, { recursive: true }); writeFileSync(process.env.WAV + "/" + s.id + (i + 1) + ".wav", wav(buf)); }
        const bars = Array.from({ length: BARS }, (_, b) => buf.slice(Math.floor(b * step), Math.floor((b + 1) * step)).reduce((m, v) => Math.max(m, Math.abs(v)), 0));
        return { name: t.name, note: t.note, best: !!t.best, sec: +(buf.length / SR).toFixed(2), bars: bars.map(v => Math.round(v / peak * 100)), src: mp3(wav(buf)).toString("base64") };
    }),
}));
mkdirSync(OUT, { recursive: true });
const html = readFileSync(new URL("./sound/page.html", import.meta.url), "utf-8").replace("/*SOUNDS*/[]", () => JSON.stringify(page));
writeFileSync(OUT + "/index.html", html);
console.log(OUT + "/index.html", Math.round(html.length / 1024) + "KB");
if (bad) { console.error(bad + "個の音がおかしい"); process.exit(1); }
