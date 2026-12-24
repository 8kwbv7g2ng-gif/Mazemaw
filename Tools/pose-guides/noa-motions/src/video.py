import json,subprocess,sys; from PIL import Image,ImageDraw,ImageFont
W="/tmp/claude-0/s/827564729091/scratchpad/mq/noa2/"; I=json.load(open(W+"info.json")); F=lambda n:ImageFont.truetype("/usr/share/fonts/truetype/fonts-japanese-gothic.ttf",n)
T={"idle":("待機","くり返し流れる動き"),"guard":("防御","赤い印＝敵の攻撃"),"hurt":("ダメージ","赤い印＝敵の攻撃"),"death":("死亡","最後の姿で止まる")}
s=sys.argv[1]; L=I[s]; cw,ch,bar=540,386,50; H=(ch+bar)*3
idle=s=="idle"; hold=0 if idle else (.9 if s=="death" else .45)
total=9.0 if idle else (max(m["len"] for m in L)+hold)
cache=[[Image.open(W+f"f/v_{s}{i}_{n:03}.jpg").convert("RGB") for n in range(round(m["len"]*30)+1)] for i,m in enumerate(L)]
base=Image.new("RGB",(cw*2,H),"#2f2838"); d=ImageDraw.Draw(base); d.text((cw*1.5,H-ch/2-40),T[s][0],font=F(84),fill="#ffb85c",anchor="mm"); d.text((cw*1.5,H-ch/2+36),T[s][1],font=F(30),fill="#fff",anchor="mm")
for i,m in enumerate(L):
    x,y=i%2*cw,i//2*(ch+bar); t=f"{i+1}　{m['name']}"; n=30
    while F(n).getlength(t)>cw-24: n-=1
    d.text((x+12,y+bar/2),t,font=F(n),fill="#ffb85c",anchor="lm")
def frame(t,slow):
    S=base.copy(); d=ImageDraw.Draw(S)
    if slow: d.text((cw*1.5,H-ch/2+90),"ゆっくり再生",font=F(30),fill="#9fd0ff",anchor="mm")
    for i,m in enumerate(L):
        x,y=i%2*cw,i//2*(ch+bar)+bar; f=cache[i]; u=t%m["len"] if idle else min(t,m["len"]); S.paste(f[min(len(f)-1,int(u*30+.5))],(x,y))
        h=m["hit"]
        if h is not None and 0<=t-h<.16:
            q=(t-h)/.16; r=26+34*q; cx,cy=x+cw*.80,y+ch*.46
            d.line((cx+90,cy,cx+20,cy),fill="#e0402c",width=round(14*(1-q))+3); d.ellipse((cx-r,cy-r,cx+r,cy+r),outline="#e0402c",width=round(12*(1-q))+2)
    return S.tobytes()
seq=[(n/30,0) for n in range(round(total*30))]
if not idle: seq=seq*3+[(n/75,1) for n in range(round(total*75))]
p=subprocess.Popen(f"ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s {cw*2}x{H} -r 30 -i - -pix_fmt yuv420p -crf 21 -preset veryfast -movflags +faststart {W}noa_{s}.mp4".split(),stdin=subprocess.PIPE)
for t,sl in seq: p.stdin.write(frame(t,sl))
p.stdin.close(); p.wait()
