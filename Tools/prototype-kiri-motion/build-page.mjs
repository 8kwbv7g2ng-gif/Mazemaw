// 動きを見るためのページ（kiri-motion.html）と、12場面の一覧（kiri-sheet.webp）を作る。Playwright が要る。
// 使い方：node Tools/prototype-kiri-motion/build-page.mjs [出力フォルダ]
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2] ?? ".tmp/kiri-motion");
mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: [join(here, "view.ts")], bundle: true, write: false, minify: true, format: "iife", loader: { ".webp": "dataurl" } })).outputFiles[0].text;
const browser = await chromium.launch(), page = await browser.newPage();
page.on("pageerror", e => { console.error("NG", e.message); process.exitCode = 1; });
await page.setContent("<body></body>"); await page.addScriptTag({ content: js });
const r = await page.evaluate(async side =>
{
    const im = new Image(); im.src = side; await im.decode();
    const Z = 600, W = 3, PAD = 20, TOP = 100, CAP = 104, { SCENES } = K, rig = await K.make(Z * 2, [-50, -112, 520, 520]);
    const c = document.createElement("canvas"); c.width = PAD + (Z + PAD) * W; c.height = TOP + (Z + CAP) * SCENES.length / W;
    const g = c.getContext("2d"); g.fillStyle = "#15121c"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#f5e6c8"; g.font = "bold 42px 'Noto Sans CJK JP',sans-serif"; g.fillText("キリ：くないの3連撃（元の斜め前向き・約1.2秒）", PAD, 64);
    rig.play("attack"); let t = 0; const thumbs = [];
    SCENES.forEach(([q, name, note], i) =>
    {
        while (t < q - 1e-6) { const d = Math.min(1 / 480, q - t); rig.step(d); t += d; }
        rig.draw();
        const x = PAD + i % W * (Z + PAD), y = TOP + Math.floor(i / W) * (Z + CAP);
        g.fillStyle = "#3a3448"; g.fillRect(x, y, Z, Z); g.fillStyle = "#4a4259"; g.fillRect(x, y + Z * 0.9, Z, Z * 0.1); g.drawImage(rig.canvas, x, y, Z, Z);
        g.fillStyle = "#f0a848"; g.font = "bold 30px 'Noto Sans CJK JP',sans-serif"; g.fillText(`${i + 1}. ${name}`, x + 4, y + Z + 38);
        g.fillStyle = "#d8d0c4"; g.font = "20px 'Noto Sans CJK JP',sans-serif"; g.fillText(`${q.toFixed(2)}秒　${note}`, x + 4, y + Z + 70);
        const s = document.createElement("canvas"); s.width = 252; s.height = 449;                  // 見比べる用の、前の絵（横向き）
        const wide = i === 5; s.getContext("2d").fillStyle = "#00f800"; s.getContext("2d").fillRect(0, 0, 252, 449);
        if (wide) s.getContext("2d").drawImage(im, 1205, 1377, 558, 694, 0, 68, 252, 313); else s.getContext("2d").drawImage(im, [56, 644, 1232][i % 3], [167, 1275, 2383, 3491][Math.floor(i / 3)], 504, 898, 0, 0, 252, 449);
        thumbs.push(s.toDataURL("image/webp", 0.7));
    });
    return { sheet: c.toDataURL("image/webp", 0.88), thumbs };
}, "data:image/webp;base64," + readFileSync(join(here, "kiri-side.webp")).toString("base64"));
await browser.close();
writeFileSync(join(out, "kiri-sheet.webp"), Buffer.from(r.sheet.split(",")[1], "base64"));
writeFileSync(join(out, "kiri-motion.html"), `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>キリの3連撃（斜め前向き）</title>
<style>*{box-sizing:border-box}body{margin:0;background:#15121c;color:#efe6d0;font:16px/1.6 "Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif}main{max-width:640px;margin:auto;padding:12px 16px 28px}h1{font-size:19px;margin:0 0 8px}
#v{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:linear-gradient(#3a3448 90%,#4a4259 90%)}#v canvas{position:absolute;inset:0;width:100%;height:100%}#v img{position:absolute;left:8px;top:8px;width:23%;border-radius:6px;opacity:.95}#v img[hidden]{display:none}
#cap{min-height:56px;margin:8px 0}#cap b{color:#ffb85c;font-size:18px}.k{color:#b9b0a0;font-size:14px}.row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
button{flex:1 1 90px;min-height:48px;border:1px solid #6a5f55;border-radius:10px;background:#2a2435;color:inherit;font:inherit;cursor:pointer}button[aria-pressed=true],#play{background:#4a3a20;border-color:#ffb85c}button:focus-visible{outline:3px solid #7fe3ff}input{width:100%;height:36px;accent-color:#ffb85c}</style>
<main><h1>キリの3連撃（元の斜め前向き）</h1><div id="v"><img id="side" alt="前の絵（横向き）"></div><div id="cap"></div>
<input id="s" type="range" min="0" max="72" value="0" aria-label="時間">
<div class="row"><button id="prev">◀ 1コマ戻る</button><button id="play">止める</button><button id="next">1コマ進む ▶</button></div>
<div class="row" id="sp"><button data-v="1">ふつう</button><button data-v="0.5">半分の速さ</button><button data-v="0.2">スロー</button><button id="d" aria-pressed="true">前の絵も出す</button></div>
<div class="k">左上の小さい絵は、前に作った横向きの絵です。同じ場面で見比べられます。</div></main><script>${js}</script><script>
(async()=>{const T=${JSON.stringify(r.thumbs)},{SCENES:S,LEN}=K,$=i=>document.getElementById(i),REST=0.9,rig=await K.make(960,[-50,-112,520,520]);$("v").prepend(rig.canvas);
let run=true,v=.5,last=performance.now(),t=0,cur=-1;                         // t：0〜LEN が攻撃、その後 REST 秒は待機
const cap=()=>{const idle=t>=LEN;let i=0;S.forEach((s,k)=>{if(t>=s[0]-.02)i=k});if(idle)i=0;if(cur!==i+(idle?100:0)){cur=i+(idle?100:0);$("side").src=T[i];$("cap").innerHTML=idle?"<b>待機</b><br>手前の手をくないに添えて、ゆっくり呼吸する":"<b>"+(i+1)+". "+S[i][1]+"</b><br>"+S[i][2]}$("s").value=Math.min(72,Math.round(t*60))};
const go=d=>{for(;d>1e-6;d-=1/240)rig.step(Math.min(d,1/240))};
const jump=n=>{run=false;$("play").textContent="再生";while(rig.busy)rig.step(1/240);go(.3);t=Math.max(0,Math.min(LEN-.001,n/60));rig.play("attack");go(t);rig.draw();cap()};
const tick=n=>{const d=Math.min(.05,(n-last)/1000)*v;last=n;if(run){if(t+d>=LEN+REST){t=0;rig.play("attack")}t+=d;go(d);rig.draw();cap()}requestAnimationFrame(tick)};
rig.play("attack");requestAnimationFrame(tick);
$("play").onclick=()=>{run=!run;$("play").textContent=run?"止める":"再生"};$("prev").onclick=()=>jump(+$("s").value-1);$("next").onclick=()=>jump(+$("s").value+1);$("s").oninput=e=>jump(+e.target.value);
const B=[...document.querySelectorAll("[data-v]")],sp=()=>B.forEach(b=>b.setAttribute("aria-pressed",+b.dataset.v===v));B.forEach(b=>b.onclick=()=>{v=+b.dataset.v;sp()});sp();
$("d").onclick=()=>{const i=$("side");i.hidden=!i.hidden;$("d").setAttribute("aria-pressed",!i.hidden)};window.jump=jump;window.ready=1})();</script></html>`);
console.log("できた：" + out);
