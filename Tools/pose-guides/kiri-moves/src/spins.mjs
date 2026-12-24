// クナイ回しの5案を並べた動画を作る。使い方：THREE_DIR=… node Tools/pose-guides/kiri-moves/src/spins.mjs
// 出力：.tmp/kiri-request/クナイ回し5案.mp4
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(".tmp/kiri-request"), FPS = 60, SEC = 7, N = Math.round(FPS * SEC), PART = 4; mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: [join(here, "guide.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), shots = [];
await Promise.all(Array.from({ length: PART }, async (_, k) =>
{
    const p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
    for (let i = k; i < N; i += PART) shots[i] = Buffer.from(await p.evaluate(t =>
    {
        const w = 600, h = 640, c = window.sheet ??= Object.assign(document.createElement("canvas"), { width: w * 3, height: h * 2 }), g = c.getContext("2d"); g.fillStyle = "#ececec"; g.fillRect(0, 0, c.width, c.height);
        SPINS.forEach((m, n) =>
        {
            const x = n < 3 ? n * w : w / 2 + (n - 3) * w, y = n < 3 ? 0 : h; g.drawImage(shoot(m, t % m.clip.len, w, h - 90, 0.16, true), x, y + 78);
            g.fillStyle = "#2b2438"; g.font = "bold 34px IPAGothic, sans-serif"; g.fillText(`${m.id}  ${m.name}`, x + 24, y + 48); g.font = "22px IPAGothic, sans-serif"; g.fillStyle = "#6a6278"; g.fillText(m.note, x + 24, y + 80);
            g.strokeStyle = "#cfcbd6"; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
        });
        return c.toDataURL("image/jpeg", 0.92).split(",")[1];
    }, i / FPS), "base64");
}));
await b.close();
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(out, "クナイ回し5案.mp4")], { stdio: ["pipe", "inherit", "inherit"] }), done = new Promise(r => ff.on("close", r));
for (const f of shots) ff.stdin.write(f); ff.stdin.end(); await done;
