import json; from PIL import Image,ImageDraw,ImageFont
W="/tmp/claude-0/s/827564729091/scratchpad/mq/cmp/"; T=json.load(open(W+"times.json")); F=lambda n:ImageFont.truetype("/usr/share/fonts/truetype/fonts-japanese-gothic.ttf",n)
n=0; rows=[]
for s in ["idle","attack","guard","hurt","death"]:
    P=[Image.open(W+f"f/g_{s}_{i}.jpg").convert("RGB") for i in range(len(T[s]))]
    for k in range(0,len(P),4):
        n+=1; G=Image.new("RGB",(2000,1120),"#ececec")
        for i in range(4): G.paste(P[k+i],(i%2*1000,i//2*560))
        G.save(W+f"guide_{n:02}_{s}.png"); rows.append((n,s,P[k:k+4],T[s][k:k+4]))
S=Image.new("RGB",(2080,5*310),"#ececec"); d=ImageDraw.Draw(S)
for q,(n,s,P,ts) in enumerate(rows):
    x,y=q%2*1040,q//2*310; d.text((x+10,y+20),f"{n} {s}",font=F(26),fill="#a33",anchor="lm")
    for i,p in enumerate(P): S.paste(p.crop((60,0,860,560)).resize((258,180)),(x+i*260,y+60)); d.text((x+i*260+8,y+50),str(ts[i]),font=F(18),fill="#222")
S.save(W+"guides.png")
