// 新しい立ち絵（ほぼ横向き）を見本にした、画像AIへの依頼を作る。使い方：THREE_DIR=… node Tools/pose-guides/kiri-moves/src/side-request.mjs [番号の名前。例：2-guard]（書かなければ全部）
// 出力：../../kiri-request/ に、お手本（<番号>.png）・画像AIが読む指示（<番号>.md）。.tmp/kiri-request/ に、動きを見る動画
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), share = join(here, "../../kiri-request"), out = resolve(".tmp/kiri-request"); mkdirSync(out, { recursive: true });
/** 外から画像を開くときの場所。取り込み先のブランチなので、新しいお手本は、取り込むまで開けない（急ぐときは、作業中のブランチの名前に変えて作り直す） */
const RAW = "https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/init-mazemaw/Tools/pose-guides/kiri-request/", ROW = ["FAR LEFT", "CENTER-LEFT", "CENTER-RIGHT", "FAR RIGHT"];
/** move＝side.ts の動き。aim＝お手本の刃の向き（度。書かなければ動きのまま）。fig＝左から順の姿勢（英語）。same＝4人で同じ所。char＝見せるキリの見本（書かなければ、目線を直した character-side-look.png。../../../prototype-kiri-idle/parts.py の look で作る）。rest＝動画で、1回ごとに止めて見せる秒。fov＝お手本に写す広さ（足を開く動きは広くする） */
const CHAR = "character-side-look.png";
const SHEETS = [
    { id: "1-idle-hip", char: "character-side.png", move: "idle", aim: [, { R: -62, L: -18 }, { R: -62, L: -62 }], ja: "待機（両手のクナイ回し）", title: "DOUBLE KUNAI SPIN: he puts both hands on his two kunai, pulls them out by their rings, twirls one on each index finger, then catches both by the handles",
        same: "The head, face, scarf, body, both legs and both feet are the same in all 4 figures and the same as in IMAGE 1. Only the two ARMS and the two kunai change. In figures 2, 3 and 4 both kunai are in his hands, so there is NO kunai left at his belt.", fig: [
            "both kunai are still in the belt. The right hand rests on the handle of the kunai at his right hip, exactly as in IMAGE 1. The left arm now hangs down in front of his belly, elbow slightly bent, and the left hand holds the handle of the kunai at his left hip, beside the belt buckle.",
            "he has just pulled both kunai out by their RINGS. Both hands are close to his body at BELT height, both at the SAME height, the left hand farther to the right of the picture. The right elbow is still bent behind him. Each index finger is stretched forward THROUGH the ring of its kunai. The right kunai points steeply down to the right; the left kunai swings ahead of it, pointing to the right and a little down. The hands do not hold the handles.",
            "both kunai are spinning around his index fingers. Both hands stay LOW, at BELT height, both at the SAME height, close in front of his hips; the left hand is farther to the right of the picture. The left arm reaches down and forward from the shoulder, almost straight; the right elbow is bent just behind his body, forearm sloping slightly down to the hand. Each index finger is stretched forward THROUGH the ring, the other fingers curled. At this moment both kunai point steeply DOWN to the right, parallel to each other: ring at the finger, blade tip lowest. The hands do not hold the handles. There is empty background between the two kunai.",
            "the hands are at the same places, but now he has caught both kunai: two closed fists, each around the MIDDLE of a handle, both hands still at BELT height and at the SAME height, both blades pointing forward and diagonally down to the right, parallel to each other, the rings sticking out above and behind the fists."] },
    { id: "2-guard", move: "guard", rest: 0.7, fov: 14.6, aim: [, { R: -52, L: -4 }], ja: "防御（刃を十字に組む）", title: "GUARD: he whips his two kunai out of the belt by their rings, crosses the blades in front of him like an X, and blocks an enemy attack that comes from the right",
        same: "The direction of the body and the head, the face, clothes, belt and scarf are the same in all 4 figures and the same as in IMAGE 1. The arms, the legs, the lean of the body and the kunai change. In figures 2, 3 and 4 both kunai are in his hands, so there is NO kunai left at his belt.", fig: [
            "getting ready. Knees a little more bent than in IMAGE 1, upper body leaning slightly forward to the right. Both kunai are still in the belt, blades pointing down. The right hand holds the handle of the kunai at his right hip, right elbow behind his back. The left arm hangs down in front of his belly and the left hand holds the handle of the kunai at his left hip, beside the belt buckle.",
            "he has just pulled both kunai out by their RINGS. Feet farther apart, knees bent. Both hands are in front of his belly, the left hand farther to the right of the picture and a little higher. Each index finger is stretched forward THROUGH the ring of its kunai, the other fingers curled; the hands do not hold the handles. The left kunai points straight to the right; the right kunai points diagonally down to the right. The two kunai do not touch each other.",
            "THE GUARD. Feet wide apart, front foot far to the right, both knees bent, hips low. Both fists are raised in front of his chest, the left fist farther to the right of the picture, both elbows bent and pointing down. Each fist is closed around the MIDDLE of a handle, thumb side toward the blade; the ring sticks out BELOW the fist. Both blades point UP and CROSS each other like a big X in front of his face, seen clearly against the empty background: the right blade leans to the right, the left blade leans to the left. The X does not cover his face.",
            "the enemy's hit has just been blocked. The feet stay exactly where they are in figure 3. He is pushed back to the left: hips farther back and lower, upper body leaning BACK to the left, front leg stretched more, chin down. The arms are pushed closer to his body, but the two blades still make the same X in front of his face."] },
];
const text = s => `# Image request: ${s.ja} (${s.id})

IMAGE 1 (character): ${RAW}${s.char ?? CHAR}

![IMAGE 1](${RAW}${s.char ?? CHAR})

IMAGE 2 (pose guide): ${RAW}${s.id}.png

![IMAGE 2](${RAW}${s.id}.png)

Open and look at both images before drawing. If you cannot open one of them, do not guess: say which link failed.

## Instructions

IMAGE 1: the character, a young ninja, already drawn in the correct direction, style, colors and proportions.
IMAGE 2: a pose guide with 4 wooden mannequins standing side by side.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with 4 full-body figures side by side in ONE row, feet on the same level, in the same places as the mannequins.

THE 4 FIGURES (${s.title}):
${s.fig.map((f, i) => `${i + 1}. ${ROW[i]}: ${f}`).join("\n")}
${s.same}

DIRECTION (most important): the same as IMAGE 1 in all 4 figures: almost a side view, facing the RIGHT edge of the picture. Do not turn him toward the viewer.
EYES: sharp, narrow eyes looking straight ahead at the enemy, who is beyond the RIGHT edge of the picture, exactly as in IMAGE 1. He never looks at the viewer.
POSE: copy each mannequin exactly: every elbow, hand and blade angle. Orange limbs = his right arm and leg (nearer to us). Blue limbs = his left arm and leg (farther from us). These colors are only labels: do not copy them.
SIZE: same height as the mannequins. The head is the same size in all 4 figures; a figure with bent knees is lower, not smaller.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf with one loose end behind him, dark clothes, brown strap, belt with gold buckle and hanging cloth, pouch, leg wraps, split-toe shoes, same line art and shading.
WEAPONS: exactly TWO black kunai per figure, one for each hand, with a ring at the end of the handle, the same shape and size as in image 1. No other weapons.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no motion lines, no blur.
DO NOT DRAW: the mannequins, orange or blue limbs, text, numbers, borders, grid lines, extra arms, hands or legs. Nothing cropped: whole bodies and whole blades inside the picture. Figures must not touch each other.
`;
const js = (await build({ entryPoints: [join(here, "guide.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), page = async () => { const p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js }); return p; };
const want = process.argv.slice(2), todo = SHEETS.filter(s => !want.length || want.includes(s.id)); if (!todo.length) throw new Error("その名前の依頼は無い：" + want);
if (todo.some(s => s.char)) { const p = await page(); writeFileSync(join(share, "character-side.png"), Buffer.from(await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = 1500; c.height = 2000; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, 1500, 2000); return c.toDataURL("image/png").split(",")[1]; }, "data:image/webp;base64," + readFileSync(join(here, "../../../character-src/kiri_side.webp")).toString("base64")), "base64")); }
await Promise.all(todo.map(async s =>
{
    const q = await page();
    // お手本：1人ずつ大きく描き、間を同じ幅にして横に並べる。足の高さはそろえる
    const png = await q.evaluate(([move, aim, fov]) =>
    {
        const m = SIDE[move], W = 2000, H = 1120, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#ececec"; g.fillRect(0, 0, W, H);
        const cut = m.draw.map((t, n) =>
        {
            const o = document.createElement("canvas"); o.width = 1200; o.height = H; const k = o.getContext("2d", { willReadFrequently: true }); k.drawImage(plain(m, t, 1200, H, fov, 0.95, aim?.[n]), 0, 0); const d = k.getImageData(0, 0, 1200, H).data; let l = 1200, r = 0, a = H, z = 0;
            for (let y = 0; y < H; y++) for (let x = 0; x < 1200; x++) { const i = (y * 1200 + x) * 4; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 40) { l = Math.min(l, x); r = Math.max(r, x); a = Math.min(a, y); z = Math.max(z, y); } } return { o, l, r, a, z };
        });
        const gap = (W - cut.reduce((n, q) => n + q.r - q.l, 0)) / 5, up = Math.round(H / 2 - (cut[0].a + cut[0].z) / 2); let x = gap * 1.25; if (gap < 60) throw new Error("人と人の間がせまい：" + Math.round(gap)); if (cut.some(q => q.a < 4 || q.z > H - 5 || q.l < 4 || q.r > 1195)) throw new Error("枠からはみ出した");
        for (const q of cut) { g.drawImage(q.o, q.l - 4, q.a - 4, q.r - q.l + 8, q.z - q.a + 8, Math.round(x) - 4, q.a - 4 + up, q.r - q.l + 8, q.z - q.a + 8); x += q.r - q.l + gap * 0.94; }
        return c.toDataURL("image/png").split(",")[1];
    }, [s.move, s.aim, s.fov ?? 13.6]);
    writeFileSync(join(share, s.id + ".png"), Buffer.from(png, "base64")); writeFileSync(join(share, s.id + ".md"), text(s));
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "60", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(out, `${s.id}.mp4`)], { stdio: ["pipe", "inherit", "inherit"] }), done = new Promise(r => ff.on("close", r));
    // 人が見る動画：ふつうの速さで3回。rest があるときは、止めを入れて2回 → ゆっくり（5分の1）1回
    const len = await q.evaluate(m => SIDE[m].clip.len, s.move), n = Math.round(len * 60), film = (slow, note) => q.evaluate(async ([m, n, slow, note]) =>
    {
        const out = [], c = document.createElement("canvas"); c.width = 720; c.height = 900; const g = c.getContext("2d");
        for (let i = 0; i < n * slow; i++) { const t = i / 60 / slow; g.fillStyle = "#ececec"; g.fillRect(0, 0, 720, 900); g.drawImage(shoot(SIDE[m], t, 720, 900, 0.1, true), 0, 0); burst(g, SIDE[m], t, 0, 90, 720); if (note) { g.fillStyle = "#2b2438"; g.font = "26px IPAGothic, sans-serif"; g.fillText(note, 24, 44); } out.push(c.toDataURL("image/jpeg", 0.92).split(",")[1]); }
        return out;
    }, [s.move, n, slow, note]).then(a => a.map(f => Buffer.from(f, "base64")));
    const put = (a, hold = 0) => { for (const f of a) ff.stdin.write(f); for (let i = 0; i < hold * 60; i++) ff.stdin.write(a[0]); }, one = await film(1, s.rest ? "ふつうの速さ" : "");
    if (s.rest) { put(one.slice(0, 1), 0.5); put(one, s.rest); put(one, s.rest); put(await film(5, "ゆっくり（5分の1）"), 0.5); } else for (let k = 0; k < 3; k++) put(one);
    ff.stdin.end(); await done;
}));
await b.close();
