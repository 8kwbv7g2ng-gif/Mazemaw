import json; from PIL import Image,ImageDraw,ImageFont
W="/tmp/claude-0/s/827564729091/scratchpad/mq/noa2/"; I=json.load(open(W+"info.json")); F=lambda n:ImageFont.truetype("/usr/share/fonts/truetype/fonts-japanese-gothic.ttf",n)
T={"idle":"待機","guard":"防御","hurt":"ダメージ","death":"死亡"}
for s,L in I.items():
    n=max(len(m["keys"]) for m in L); cw,ch=300,225; S=Image.new("RGB",(cw*n,(ch+40)*5),"#ececec"); d=ImageDraw.Draw(S)
    for i,m in enumerate(L):
        y=i*(ch+40); d.rectangle((0,y,cw*n,y+38),fill="#2f2838"); d.text((12,y+19),f"{T[s]}{i+1}　{m['name']}",font=F(25),fill="#ffb85c",anchor="lm")
        for j,(t,nm) in enumerate(m["keys"]): S.paste(Image.open(W+f"f/k_{s}{i}_{j}.jpg").resize((cw,ch)),(j*cw,y+40)); d.text((j*cw+8,y+45),nm,font=F(20),fill="#222")
    S.save(W+f"noa_{s}.png")
