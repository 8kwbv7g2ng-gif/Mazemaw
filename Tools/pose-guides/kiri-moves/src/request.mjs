// 画像AIへの依頼一式を作る：お手本8枚（待機・防御・被ダメージ・死亡の2枚と、3連撃の3枚）、キリの見本、1枚ごとの依頼文
// 使い方：先に ../kiri-combo/src/build.mjs を流してから、THREE_DIR=… node Tools/pose-guides/kiri-moves/src/request.mjs [出力フォルダ（既定 .tmp/kiri-request）]
// 出力：番号つきの画像と、依頼文をコピーできるページ（kiri-request.html）。このリポジトリには guide_*.png と REQUEST.md を残す。
// リポジトリの画像を見せて頼む分は ../../kiri-request/ に出す（いまは待機だけ。大きく写すため、横に4人並べた形）
import { build } from "esbuild";
import { createRequire } from "node:module";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), top = join(here, ".."), out = resolve(process.argv[2] ?? ".tmp/kiri-request"); mkdirSync(out, { recursive: true });

/** ユーザーが選んだ案（2026-12-23：防御1・被ダメージ1・待機5・死亡4）。[種類, 案の番号−1, ファイル名, 描く瞬間（無ければ moves.ts の draw）, 横に4人並べるか]。死亡は動きが大きく、4枚では足りない（count.mjs で数えた）ので、間の4枚を足す */
const PICK = [["idle", 4, "../kiri-request/1-idle.png", undefined, true], ["guard", 0, "guide_guard.png"], ["hurt", 0, "guide_hurt.png"], ["down", 3, "guide_down.png"], ["down", 3, "guide_down2.png", [0.333, 0.5, 0.6, 0.8]]];
const POS = ["TOP-LEFT", "TOP-RIGHT", "BOTTOM-LEFT", "BOTTOM-RIGHT"], ROW = ["FAR LEFT", "CENTER-LEFT", "CENTER-RIGHT", "FAR RIGHT"];
/** 外から画像を開くときの場所。このブランチを既定のブランチに取り込んだら、名前を書き換えて作り直す */
const RAW = "https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/", share = join(top, "../kiri-request"); mkdirSync(share, { recursive: true });
/** 名前・日本語の説明・お手本・4人の姿勢（英語） */
const SHEETS = [
    { name: "待機", ja: "刀に手を添えて立つ → 刀を抜く → 立てて持つ → 輪に指を通して回す", file: join(share, "1-idle.png"), row: true, id: "1-idle", title: "calm ready stance, he draws one kunai and spins it", same: "The head, body, both legs, both feet and the LEFT arm are the same in all 4 figures. Only the RIGHT arm and the right kunai change.", fig: [
        "standing calmly, right hand resting on the handle of the kunai at his right hip, left hand held out in front. Both kunai are at the belt.",
        "same stance. The right hand has just pulled the right kunai out of the belt, blade pointing down and out to the left of the picture.",
        "same stance. The right hand holds the kunai upright in front of his right shoulder, blade pointing up and slightly to the left of the picture.",
        "same stance. His right index finger is through the RING of the kunai and the kunai is spinning: at this moment it sticks out horizontally to the left of the picture. Nothing overlaps the blade."] },
    { name: "防御", ja: "両手を刀にかける → 抜く → 刃を十字に組む → 押されてこらえる", file: join(top, "guide_guard.png"), title: "he draws both kunai and blocks an attack coming from the right", fig: [
        "knees bent, both hands gripping the handles of the two kunai at his hips.",
        "both kunai just drawn and swinging forward, both blades pointing to the right of the picture.",
        "low wide stance, the two kunai crossed in an X in front of him on the right side, blades pointing up. The X does not cover his face.",
        "same crossed block, pushed back a little by the impact: upper body leaning slightly to the left of the picture, gritting his teeth."] },
    { name: "被ダメージ", ja: "打たれる → 大きくのけぞる → 戻り始める → 前にふらつく", file: join(top, "guide_hurt.png"), title: "he is knocked back by a hit from the right, then recovers", fig: [
        "the moment of the hit: chest pushed back to the left of the picture, arms thrown loose.",
        "the farthest point: upper body and head bent far back to the left of the picture, eyes squeezed shut in pain.",
        "coming back up, still leaning a little to the left of the picture.",
        "staggering slightly forward, right hand returning to the kunai at his hip."] },
    { name: "死亡", ja: "足の力が抜ける → 両ひざをつく → 座り込む → 頭が落ちる", file: join(top, "guide_down.png"), title: "exhausted, his legs give way, he sinks to his knees and his head drops", fig: [
        "his knees are buckling, body still upright, arms loose.",
        "down on both knees, arms hanging at his sides.",
        "sitting on the floor on folded legs, knees apart, arms hanging, hands near the floor.",
        "same sitting pose, back rounded, head hanging down, eyes closed, completely out of strength. No blood, no wounds."] },
    { name: "3連撃の1枚目", ja: "両手を刀へ → ため → 1撃目（斬り上げ） → 振り抜き", file: join(top, "../kiri-combo/guide_A.png"), title: "first slash of a three-hit attack toward the right", fig: [
        "body lowered, both hands on the handles of the two kunai at his hips.",
        "deeper crouch, winding up, both hands still on the kunai.",
        "lunging to the right, the right arm slashes upward: right kunai pointing up and to the right. The left hand stays on the kunai at his hip.",
        "follow-through: both kunai drawn and raised in front of him, blades pointing up."] },
    { name: "3連撃の2枚目", ja: "2撃目（斬り下ろし） → 振り抜き → 振り上げる途中 → 大きく振りかぶる", file: join(top, "../kiri-combo/guide_B.png"), title: "second slash, then he raises both kunai overhead", fig: [
        "lunging to the right, the LEFT arm slashes down to the right. The right hand holds its kunai low behind him.",
        "follow-through, body sinks lower, left kunai pointing down to the right.",
        "both arms on the way up: left arm already high, right arm lower, both blades pointing to the right.",
        "both arms raised high above his head, both blades pointing up, chest open."] },
    { name: "3連撃の3枚目", ja: "3撃目（両手で斬り下ろす） → 振り抜き → 止め → 下がって納める", file: join(top, "../kiri-combo/guide_C.png"), title: "third slash with both kunai, then he returns to his stance", fig: [
        "deep lunge to the right, both arms slash down together, both blades pointing to the right and slightly down.",
        "follow-through: body low and leaning to the right, both blades pointing down to the right.",
        "holding the end of the slash, very low.",
        "stepping back up, both kunai returned to the hips, both hands on their handles."] },
    { name: "死亡の2枚目", ja: "4番の間に入る4つ：ひざが落ちる途中 → 両ひざをつく → 腰が下がる → 座って頭が下がり始める", file: join(top, "guide_down2.png"), title: "in-between moments of the same collapse: his legs give way and he sinks down to sit on the floor", fig: [
        "falling onto his knees: both knees bent deeply, feet leaving the floor behind him, body upright.",
        "on both knees, body upright, arms hanging at his sides.",
        "still on both knees, hips sinking down toward his heels.",
        "sitting on the floor on folded legs, knees apart, head just starting to tilt down, eyes half closed."] },
];
const prompt = s => `Use the two attached images.
IMAGE 1: the character, a young ninja with messy brown hair, blue eyes and a black face mask. The small close-up on the right side of image 1 only shows the design of his weapon (kunai); do not draw that close-up.
IMAGE 2: a pose guide with 4 wooden mannequins.

TASK: redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image, as large as possible, with ${s.row ? "the same layout: 4 full-body figures standing side by side in ONE row, feet on the same level," : "the same 2x2 layout: 4 full-body figures"} in the same places as the mannequins.

THE 4 FIGURES (${s.title}):
${s.fig.map((f, i) => `${i + 1}. ${(s.row ? ROW : POS)[i]}: ${f}`).join("\n")}${s.same ? "\n" + s.same : ""}

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. The chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap and both shoulders are visible, and both eyes are visible whenever his face is not turned down.
POSE: copy each mannequin exactly: body lean, head tilt, every elbow, knee, hand, foot and blade angle. Orange limbs = his right arm and leg (left side of the picture). Blue limbs = his left arm and leg (right side of the picture). These colors are only labels: do not copy them.
SIZE: same size as the mannequins. His head is the same size in all 4 figures. Do not enlarge crouching or sitting figures.
WEAPONS: exactly two black kunai with a ring at the end of the handle. Each one is either in his hand or hanging at that side of his belt (handle up, blade down), as on the mannequin. No other weapons.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, colors, line art and shading. Hair, scarf and clothes may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
DO NOT DRAW: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture. Figures must not touch each other.`;

const js = (await build({ entryPoints: [join(here, "guide.ts")], bundle: true, write: false, format: "iife", nodePaths: process.env.THREE_DIR ? [process.env.THREE_DIR] : [] })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; }); await p.setContent("<body></body>"); await p.addScriptTag({ content: js });
for (const [key, i, file, times, row] of PICK)
{
    const s = await p.evaluate(([key, i, times, row]) =>
    {
        const m = KINDS.find(k => k.key === key).moves[i], c = document.createElement("canvas"); c.width = 2000; c.height = 1120; const g = c.getContext("2d");
        if (row)
        {
            // 1人ずつ大きく描き、刀も含めた幅の真ん中を、4つに分けた枠の真ん中に合わせる
            g.fillStyle = "#ececec"; g.fillRect(0, 0, 2000, 1120); const q = document.createElement("canvas"); q.width = 1000; q.height = 1120; const o = q.getContext("2d", { willReadFrequently: true }); let up;
            (times ?? m.draw).forEach((t, n) =>
            {
                o.drawImage(plain(m, t, 1000, 1120, 16.9), 0, 0); const d = o.getImageData(0, 0, 1000, 1120).data; let l = 1000, r = 0, a = 1120, b = 0;
                for (let y = 0; y < 1120; y++) for (let x = 0; x < 1000; x++) { const k = (y * 1000 + x) * 4; if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 40) { l = Math.min(l, x); r = Math.max(r, x); a = Math.min(a, y); b = Math.max(b, y); } }
                up ??= Math.round(560 - (a + b) / 2); g.drawImage(q, l - 4, a - 4, r - l + 8, b - a + 8, Math.round(n * 500 + 250 - (r - l) / 2) - 4, a - 4 + up, r - l + 8, b - a + 8);
            });
            return c.toDataURL("image/png").split(",")[1];
        }
        (times ?? m.draw).forEach((t, n) => g.drawImage(plain(m, t, 1000, 560), n % 2 * 1000, Math.floor(n / 2) * 560)); return c.toDataURL("image/png").split(",")[1];
    }, [key, i, times, row]);
    writeFileSync(join(top, file), Buffer.from(s, "base64"));
}
// キリの見本：もとの絵に、刀の拡大を小さく添える
const uri = (f, t) => `data:image/${t};base64,` + readFileSync(join(top, "../..", f)).toString("base64");
const ref = await p.evaluate(async ([body, side]) =>
{
    const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }, [A, B] = [await load(body), await load(side)], c = document.createElement("canvas"); c.width = 2000; c.height = 1120; const g = c.getContext("2d"); g.fillStyle = "#00ff00"; g.fillRect(0, 0, 2000, 1120); g.drawImage(A, 0, 0, 2000, 1120);
    g.imageSmoothingQuality = "high"; g.drawImage(B, 962, 1415, 100, 112, 1560, 150, 340, 381); return c.toDataURL("image/png").split(",")[1];
}, [uri("character-src/kiri_body.webp", "webp"), uri("prototype-kiri-motion/kiri-side.webp", "webp")]);
for (const f of [join(out, "0_キリの見本.png"), join(share, "character.png")]) writeFileSync(f, Buffer.from(ref, "base64")); await b.close();
SHEETS.forEach((s, i) => copyFileSync(s.file, join(out, `${i + 1}_${s.name}.png`)));

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), img = f => "data:image/png;base64," + readFileSync(f).toString("base64");
writeFileSync(join(top, "REQUEST.md"), `# キリの描き直し：画像AIへの依頼文（8枚）

\`src/request.mjs\` が書き出したもの。直すときは、そちらを直して作り直す。1回に添付するのは2枚：キリの見本（\`0_キリの見本.png\`。もとは \`Tools/character-src/kiri_body.webp\`）と、お手本1枚。
4人の順番は、左上 → 右上 → 左下 → 右下（待機だけは横1列で、左から順）。

${SHEETS.map((s, i) => `## ${i + 1}. ${s.name}\n\n${s.ja}。お手本：\`${relative(top, s.file)}\`\n\n\`\`\`\n${prompt(s)}\n\`\`\`\n`).join("\n")}`);
writeFileSync(join(out, "kiri-request.html"), `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>キリの描き直し：画像AIへの依頼</title>
<style>*{box-sizing:border-box}body{margin:0;background:#15121c;color:#efe6d0;font:16px/1.6 "Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif}main{max-width:760px;margin:auto;padding:12px 14px 40px}h1{font-size:20px;margin:0 0 6px}h2{font-size:18px;color:#ffb85c;margin:0}ol{padding-left:1.4em;margin:6px 0 14px}section{background:#241f2e;border:1px solid #4a4259;border-radius:12px;padding:12px;margin:12px 0}img{width:100%;border-radius:8px;margin:8px 0;display:block}p{margin:4px 0}
button{width:100%;min-height:52px;border:1px solid #ffb85c;border-radius:10px;background:#4a3a20;color:inherit;font:inherit;font-weight:bold;cursor:pointer}button.ok{background:#2c5a3a;border-color:#7fd89a}:focus-visible{outline:3px solid #7fe3ff}textarea{width:100%;height:120px;margin-top:8px;background:#15121c;color:#cfc6b4;border:1px solid #4a4259;border-radius:8px;font:12px/1.5 monospace;padding:8px}</style>
<main><h1>キリの描き直し（8枚）</h1><ol><li>下の「キリの見本」と、作りたい番号のお手本の、<b>2枚</b>を画像AIに添付する（絵を長押し、または右クリックで保存）</li><li>「依頼文をコピー」を押して、貼り付けて送る</li><li>まず<b>1番だけ</b>作って、よければ残りも作る</li></ol>
<section><h2>0. キリの見本（毎回つける）</h2><img alt="キリの見本" src="${img(join(out, "0_キリの見本.png"))}"></section>
${SHEETS.map((s, i) => `<section><h2>${i + 1}. ${s.name}</h2><p>${s.ja}</p><img alt="${s.name}のお手本" src="${img(s.file)}"><button data-i="${i}">依頼文をコピー</button><textarea id="t${i}" readonly aria-label="${s.name}の依頼文">${esc(prompt(s))}</textarea></section>`).join("\n")}
</main><script>document.querySelectorAll("button").forEach(b=>b.onclick=async()=>{const t=document.getElementById("t"+b.dataset.i);let ok=true;try{await navigator.clipboard.writeText(t.value)}catch{t.focus();t.select();t.setSelectionRange(0,t.value.length);ok=document.execCommand("copy")}b.textContent=ok?"コピーしました":"下の文を長押しでコピーしてください";b.className=ok?"ok":"";setTimeout(()=>{b.textContent="依頼文をコピー";b.className=""},2500)})</script></html>`);
// リポジトリの画像を見せて頼む分：画像AIが読む指示（英語）。画像はURLで見せる
for (const s of SHEETS.filter(q => q.id)) writeFileSync(join(share, s.id + ".md"), `# Image request: ${s.name} (${s.id})

IMAGE 1 (character): ${RAW}character.png

![IMAGE 1](${RAW}character.png)

IMAGE 2 (pose guide): ${RAW}${s.id}.png

![IMAGE 2](${RAW}${s.id}.png)

Open and look at both images before drawing. If you cannot open one of them, do not guess: say which link failed.

## Instructions

${prompt(s).replace("Use the two attached images.", "Use the two images above.")}
`);
console.log("できた：" + out);
