import sys,json,shutil,html; D="/tmp/claude-0/s/827564729091/scratchpad/mq/cmp/"; sys.path.insert(0,D); from prompts import *
from PIL import Image
names=[f"guide_{i+1:02}_{s[0]}.png" for i,s in enumerate(SHEETS)]
for f in names: shutil.copy(D+f,D+"page/"+f)
shutil.copy(D+"../noa/0_noa.png",D+"page/0_noa.png")
z=Image.open(D+"../noa/0_noa.png").convert("RGB")
cards="".join(f'''<article id="s{i+1}"><header><b>{i+1}</b><div><h2>{s[1]}</h2><p>{s[2]}</p></div><label><input type="checkbox" id="c{i+1}">できた</label></header>
<img src="{names[i]}" alt="{s[1]}の姿勢の見本。4体のマネキン" width="2000" height="1120" loading="lazy"><ol>{"".join(f"<li>{q}</li>" for q in s[3])}</ol>
<button data-t="t{i+1}">依頼文をコピー</button><details><summary>依頼文を見る</summary><textarea id="t{i+1}" readonly rows="12">{html.escape(text(s))}</textarea></details></article>''' for i,s in enumerate(SHEETS))
open(D+"page/index.html","w").write('''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>ノアの絵の依頼</title>
<meta name="claude:search" content="騎士のキャラクターの動きの絵を、画像生成AIに10回に分けて頼むための手順ページ。姿勢の見本の画像、依頼文のコピーボタン、できた印のチェックが並ぶ。暗い紫の地に金色の文字。モーション、コマ送り、プロンプト集。">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Yusei+Magic&family=Zen+Maru+Gothic:wght@500;700&display=swap">
<style>
:root{color-scheme:dark;--bg:#1e1a24;--card:#2f2838;--ink:#f6ecd6;--gold:#ffb85c;--line:#5a4d68;--blue:#8fc0f0}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.7 "Zen Maru Gothic",sans-serif;overflow-x:clip}
h1,h2,b{font-family:"Yusei Magic","Zen Maru Gothic",sans-serif;font-weight:400;line-height:1.15;margin:0}h1{font-size:clamp(32px,6vw,50px);color:var(--gold)}p{margin:0}
main,.top>div{max-width:1240px;margin:auto;padding:0 max(4vw,16px)}.top{background:var(--card)}.top>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;align-items:center;padding-block:28px}
.top img{width:100%;height:auto;border-radius:10px;display:block}.steps{padding-left:1.3em;margin:14px 0 0}.steps li{margin:6px 0}.steps strong{color:var(--gold)}
figure{margin:0}figcaption{color:var(--blue);margin-top:6px}
nav{position:sticky;top:0;background:var(--bg);border-bottom:2px solid var(--line);z-index:2}nav p{max-width:1240px;margin:auto;padding:10px max(4vw,16px);color:var(--gold)}progress{width:100%;height:8px;accent-color:var(--gold);display:block}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:24px;padding-block:24px}
article{background:var(--card);border-radius:12px;padding:16px;scroll-margin-top:70px}header{display:flex;gap:14px;align-items:center;margin-bottom:12px}header b{font-size:44px;color:var(--gold)}header div{flex:1}h2{font-size:25px}
label{display:flex;gap:8px;align-items:center;min-height:44px;cursor:pointer}input{width:24px;height:24px;accent-color:var(--gold)}
article img{width:100%;height:auto;border-radius:8px;display:block}ol{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin:10px 0 14px;padding-left:1.4em}.steps{display:block}
button{width:100%;min-height:52px;border:0;border-radius:10px;background:var(--gold);color:#241d2b;font:700 18px "Zen Maru Gothic",sans-serif;cursor:pointer}button:focus-visible,summary:focus-visible,input:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
details{margin-top:8px}summary{min-height:44px;display:flex;align-items:center;color:var(--blue);cursor:pointer}textarea{width:100%;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:10px;font:16px/1.5 sans-serif}
article.ok{opacity:.6}@media(max-width:700px){.top>div{grid-template-columns:minmax(0,1fr)}}
</style></head><body>
<div class="top"><div><div><h1>ノアの絵の依頼</h1><ol class="steps"><li><strong>キャラの見本</strong>（この画像）を、長押しして保存する。10回とも使う</li><li>番号の順に、<strong>姿勢の見本</strong>を長押しして保存する</li><li>Muse に<strong>2枚を添付</strong>する。1枚目がキャラ、2枚目が姿勢</li><li>「依頼文をコピー」を押して、<strong>貼り付けて送る</strong></li><li>できた絵を保存して、Claude に番号と一緒に送る</li></ol></div>
<figure><img src="0_noa.png" alt="キャラの見本。緑の背景に立つ、青いよろいと大盾の騎士" width="2000" height="1200"><figcaption>1枚目に添付する画像（毎回同じ）</figcaption></figure></div></div>
<nav><p><span id="n">0</span>／10 できた</p><progress id="bar" max="10" value="0"></progress></nav><main>'''+cards+'''</main>
<script>{
const $=q=>[...document.querySelectorAll(q)],boxes=$("input"),KEY="noa-order";let done=[];try{done=JSON.parse(localStorage.getItem(KEY))||[]}catch{}
const show=()=>{let n=0;for(const b of boxes){n+=b.checked;b.closest("article").classList.toggle("ok",b.checked)}document.getElementById("n").textContent=n;document.getElementById("bar").value=n};
for(const b of boxes){b.checked=done.includes(b.id);b.onchange=()=>{show();try{localStorage.setItem(KEY,JSON.stringify(boxes.filter(x=>x.checked).map(x=>x.id)))}catch{}}}show();
for(const b of $("button"))b.onclick=async()=>{const t=document.getElementById(b.dataset.t);try{await navigator.clipboard.writeText(t.value);b.textContent="コピーした";setTimeout(()=>b.textContent="依頼文をコピー",2000)}catch{t.closest("details").open=true;t.focus();t.select();b.textContent="下の文を長押しでコピーしてください"}};
}</script></body></html>''')
