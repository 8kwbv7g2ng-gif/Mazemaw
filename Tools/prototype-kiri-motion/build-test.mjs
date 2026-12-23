// マネキンの動きを、キリの絵で描いて、コマ送りできる1枚のページ（kiri-test.html）にする。Playwright が要る。使い方：node Tools/prototype-kiri-motion/build-test.mjs <出力フォルダ>
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2] ?? ".tmp/kiri-test"), IDLE = 30, FPS = 30;
mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: [join(here, "rig-test.ts")], bundle: true, write: false, format: "iife", globalName: "T", loader: { ".webp": "dataurl" } })).outputFiles[0].text;
const b = await chromium.launch(), p = await b.newPage();
p.on("pageerror", e => console.error(e.message));
await p.goto(pathToFileURL(join(here, "index.html")).href);
await p.addScriptTag({ content: js });
const r = await p.evaluate(async ([idle, fps]) =>
{
    MODE = "atk";
    const n = Math.floor(ATK * 120), dolls = Array.from({ length: n + 1 }, (_, i) => pose(i / 120)); dolls.push({ ...B });
    const { frames } = await T.renderAll(dolls, B, fps, idle);
    const info = frames.map((_, i) => { const t = (i - idle) / fps; if (t < 0 || t > ATK + 0.02) return ["待機", ""]; const k = near(Math.min(ATK, t)); return [k[2], k[3]]; });
    const c = document.createElement("canvas"); c.width = 330; c.height = 308;
    const doll = frames.map((_, i) =>
    {
        const t = (i - idle) / fps, on = t >= 0 && t <= ATK + 0.02;
        MODE = on ? "atk" : "idle"; draw(c.getContext("2d"), on ? Math.min(ATK, t) : 0, 330, 308);
        return c.toDataURL("image/webp", 0.8);
    });
    return { frames, info, doll };
}, [IDLE, FPS]);
await b.close();
writeFileSync(join(out, "frames.json"), JSON.stringify(r));
const page = `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>キリの絵で試した、待機と小刀の3連撃</title>
<style>*{box-sizing:border-box}body{margin:0;background:#1e1a24;color:#efe6d0;font:16px/1.6 "Hiragino Maru Gothic ProN","Noto Sans CJK JP",sans-serif}main{max-width:660px;margin:auto;padding:14px 16px 28px}h1{font-size:19px;margin:0 0 8px}
canvas{display:block;width:100%;border-radius:10px;background:#14111a}#cap{min-height:58px;margin:8px 0}#cap b{color:#ffb85c;font-size:18px}.row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
button{flex:1 1 90px;min-height:48px;border:1px solid #6a5f55;border-radius:10px;background:#2f2838;color:inherit;font:inherit;cursor:pointer}button[aria-pressed=true],#play{background:#4a3a20;border-color:#ffb85c}button:focus-visible{outline:3px solid #7fe3ff}input{width:100%;height:36px;accent-color:#ffb85c}.k{color:#b9b0a0;font-size:14px}</style>
<main><h1>キリの絵で試した、待機と小刀の3連撃</h1><canvas id="c" width="940" height="940"></canvas><div id="cap"></div><input id="s" type="range" min="0" step="1" value="0" aria-label="コマの位置">
<div class="row"><button id="prev">◀ 1コマ戻る</button><button id="play">再生</button><button id="next">1コマ進む ▶</button></div>
<div class="row" id="sp"><button data-v="1">ふつう</button><button data-v="0.5">半分の速さ</button><button data-v="0.2">スロー</button><button id="d" aria-pressed="true">マネキンも見る</button></div>
<div class="k">小刀とさやは仮の絵です。</div></main><script>
const D=${JSON.stringify(r)},FPS=${FPS},$=i=>document.getElementById(i),g=$("c").getContext("2d"),N=D.frames.length;let f=0,run=false,v=.5,doll=true,last=0,pos=0;
const im=a=>a.map(u=>{const i=new Image();i.src=u;i.onload=()=>show();return i}),A=im(D.frames),M=im(D.doll);
function show(){g.drawImage(A[f],0,0);if(doll){g.drawImage(M[f],14,14,250,233);g.strokeStyle="#6a5f55";g.strokeRect(14,14,250,233)}const k=D.info[f];$("cap").innerHTML="<b>"+k[0]+"</b>　<span class=k>"+(f+1)+" / "+N+" コマ</span><br>"+(k[1]||"小刀に手を添えて、ゆっくり呼吸する");$("s").value=f}
const set=n=>{run=false;$("play").textContent="再生";f=Math.max(0,Math.min(N-1,n));pos=f;show()},tick=t=>{if(!run)return;pos=(pos+(t-last)/1000*FPS*v)%N;last=t;const n=Math.floor(pos);if(n!==f){f=n;show()}requestAnimationFrame(tick)};
$("s").max=N-1;$("s").oninput=e=>set(+e.target.value);$("prev").onclick=()=>set(f-1);$("next").onclick=()=>set(f+1);
$("play").onclick=()=>{if(run)return set(f);run=true;$("play").textContent="止める";last=performance.now();requestAnimationFrame(tick)};
const B=[...document.querySelectorAll("[data-v]")],sp=()=>B.forEach(b=>b.setAttribute("aria-pressed",+b.dataset.v===v));B.forEach(b=>b.onclick=()=>{v=+b.dataset.v;sp()});sp();
$("d").onclick=()=>{doll=!doll;$("d").setAttribute("aria-pressed",doll);show()};</script></html>`;
writeFileSync(join(out, "kiri-test.html"), page);
console.log(r.frames.length, "コマ", Math.round(JSON.stringify(r).length / 1024), "KB");
