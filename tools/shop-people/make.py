"""店の商人5人の絵（src/client/art/shop_<商人>_<階>.webp）を作る。

商人をキャラと同じ絵柄にするため、キャラの大きな元絵（Tools/character-src/）を材料にする（2026-12-25 ユーザーが描き直しを決めた）。
  1. 元絵の背景を抜き、胸から上にそろえる
  2. 線と明暗はそのままに、服・髪・肌の色を塗りかえ、羽根・つえなど、その人の印になる物を外す
  3. 別人になる所（顔・ひげ・面・頭巾・持ち物）を描き足す（people.js）
  4. 店の景色に置き、階ごとの光の色を合わせる
使い方：python3 tools/shop-people/make.py（要る物：Pillow・NumPy・Playwright。約30秒）
"""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import io, subprocess, tempfile
import numpy as np
HERE=Path(__file__).resolve().parent; ROOT=HERE.parent.parent
R=str(ROOT/'Tools/character-src')+'/'; A=str(ROOT/'src/client/art')+'/'; D=tempfile.mkdtemp(prefix='shop-people-')+'/'
# 店の景色（棚・炉・舞台など）は、前の絵の右側を使う。できた絵を重ねて読まないよう、描き直す前の版から取る
SCENERY='01b1742'

# ---- 1. 背景を抜いて、大きさをそろえる ----
def cut(f,key,box,s,at,out):
    a=np.asarray(Image.open(R+f).convert('RGB').crop(box)).astype(float)
    k={'g':1,'b':2}[key]; o=[i for i in range(3) if i!=k]; m=np.maximum(a[...,o[0]],a[...,o[1]]); ex=a[...,k]-m
    al=1-np.clip((ex-20)/110,0,1); a[...,k]=np.minimum(a[...,k],m+(6 if key=='g' else 14))
    # 背景の色が混ざったふちを、混ざる前の色へ戻す（黒っぽく沈むのを防ぐ）
    al2=np.maximum(al,.02)[...,None]; a=np.where(al[...,None]<1,np.clip(a/al2,0,255)*al[...,None]+a*(1-al[...,None]),a)
    im=Image.fromarray(np.dstack([a,al*255]).clip(0,255).astype('uint8'),'RGBA')
    im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); c=Image.new('RGBA',(1000,1000)); c.paste(im,at); c.save(D+out)
cut('kiri_side.webp','g',(330,120,1500,1300),.94,(-80,40),'kiri.png')
cut('vio/key.png','g',(60,140,1000,1000),1.25,(-190,20),'vio.png')
cut('jack_stance.webp','b',(150,20,1000,620),1.7,(-60,10),'jack.png')
cut('yuno/0_side_3.png','g',(0,60,410,900),2.3,(110,-290),'yuno.png')

# ---- 2. 塗りかえる ----
# 囲みの座標は、方眼を引いた確認用の絵（1000 を 966 に縮めたもの）で測ったので、1.035 倍して使う
def load(n): return np.asarray(Image.open(D+n+'.png')).astype(float)
def poly(pts,blur=1.2,k=1.035):
    m=Image.new('L',(1000,1000)); ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in pts],fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur))).astype(float)/255
def hsv(a):
    r,g,b=a[...,0]/255,a[...,1]/255,a[...,2]/255; mx=np.max(a[...,:3],2)/255; mn=np.min(a[...,:3],2)/255; d=mx-mn+1e-6
    h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60; return h,(d/(mx+1e-6)),mx
def step(x,a,b): return np.clip((x-a)/(b-a),0,1)
def lum(a): return (a[...,0]*.3+a[...,1]*.59+a[...,2]*.11)/255
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
def tint(a,m,cols,lo,hi,gam=1):
    """明るさ lo〜hi を、cols（暗い順）の色の坂へ移す"""
    t=np.clip((lum(a)-lo)/(hi-lo),0,1)**gam; c=np.array([hexc(x) for x in cols]); p=t*(len(c)-1); i=np.minimum(p.astype(int),len(c)-2); f=(p-i)[...,None]
    a[...,:3]=a[...,:3]*(1-m[...,None])+(c[i]*(1-f)+c[i+1]*f)*m[...,None]
def erase(a,m): a[...,3]*=1-m
def save(a,n):
    im=Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA').getchannel('A'); e=np.asarray(im.filter(ImageFilter.MinFilter(23 if n=='c_ito' else 11))).astype(float)/255; h,s,v=hsv(a); g=(1-e)*((h>55)*(h<215)+(n=='c_karan')*(h>=215)*(h<320))*step(s,.12,.25); L=lum(a)*255*.45
    for k in range(3): a[...,k]=a[...,k]*(1-g)+L*[1,.85,.95][k]*g
    Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA').save(D+n+'.png')
HEADK=[(300,70),(700,70),(700,340),(610,335),(600,322),(545,322),(500,312),(478,330),(420,372),(330,300)]
MASKK=[(483,306),(520,320),(560,323),(606,316),(612,332),(577,404),(545,406),(512,382),(490,352)]
SCARFK=[(345,360),(405,350),(420,300),(470,300),(490,330),(515,385),(560,405),(600,445),(598,525),(565,556),(520,543),(470,492),(395,433),(330,424),(240,492),(185,540),(142,592),(104,652),(60,685),(-10,660),(-10,600),(98,540),(102,490),(150,452),(250,444),(320,400)]
def kiri(hair,cloth,scarf,strap,eye):
    a=load('kiri'); h,s,v=hsv(a); H=poly(HEADK); skin=step(v,.62,.75)*step(s,.2,.3)
    hm=H*(1-step(v,.60,.72))*(1-(step(h,180,200)*step(260-h,0,20)*step(s,.25,.4)*step(v,.3,.4)))
    M=poly(MASKK); S=np.maximum(poly(SCARFK)*(1-H),0); warm=((h<45)*step(s,.45,.6)*step(v,.2,.3))
    body=(1-H)*(1-S)*(1-M)*(1-warm)*(1-step(v,.5,.6))
    blue=poly([(515,265),(605,265),(605,312),(515,312)])*step(h,170,190)*step(255-h,0,20)*step(s,.18,.3)
    if hair: tint(a,hm,hair,.05,.42)
    tint(a,body,cloth,.03,.27); tint(a,np.clip(S+M,0,1)*(1-warm*(1-H)),scarf,.03,.27)
    if strap: tint(a,warm*(1-H)*step(np.tile(np.arange(1000)[:,None],(1,1000))*1.0,440,460)*(1-skin),strap,.03,.5)
    tint(a,blue,eye,.2,.75); return a
# ホムラ：赤い髪、生成りの服、からし色の首まき
save(kiri(['#2a0a10','#7e2718','#c8562a','#f2a25a'],['#2b2024','#6d5a50','#a8937a','#cdb999'],['#2e1410','#7a3d1c','#b8742c','#dda04a'],None,['#3a1c08','#b8741e','#ffd070']),'c_homura')
# アギト：葡萄酒色の布、灯りの色の目
a=kiri(None,['#0d060b','#2c121b','#4d1f2b','#74343c'],['#12070c','#3a1520','#602733','#8a4248'],['#1a100c','#4a3222','#8a6844'],['#ff9a30','#ffc860','#fff2c0'])
save(a,'c_agito')
def vio(coat,hair,trim,skin,only=False):
    a=load('vio'); h,s,v=hsv(a); f=poly([(80,20),(460,20),(492,140),(482,222),(330,216),(300,200),(80,240)])*((h<30)|(h>340))*step(s,.45,.6)*step(v,.12,.2); erase(a,np.clip(poly([(80,20),(470,20),(488,120),(484,215),(420,212),(330,212),(290,232),(80,270)]),0,1)*(1-((h>200)&(h<260))*step(s,.2,.3)*step(v,.1,.15)*poly([(300,205),(486,150),(500,260),(290,262)])))
    H=np.maximum(poly([(428,292),(500,292),(480,420),(440,470),(400,520),(350,570),(310,650),(255,790),(200,790),(165,600),(260,440)]),poly([(460,290),(560,300),(600,330),(575,332),(560,400),(552,440),(590,470),(570,600),(545,610),(505,570),(462,505)]))
    dark=(1-step(v,.36,.46))*(1-step(s*v,.12,.17)); hm=H*np.where(((h>195)&(h<265)&(s>.38)),0,1)*dark
    navy=((h>170)&(h<300))*step(s,.06,.16)*(1-hm); HAND=np.maximum(poly([(655,345),(790,340),(800,440),(760,480),(700,470),(660,420)]),poly([(480,860),(600,860),(600,985),(490,985)])); gold=(1-HAND)*(h>20)*(h<60)*step(s,.35,.5)*step(v,.3,.45)*(1-poly([(490,300),(700,300),(700,480),(560,480),(480,410)]))
    tint(a,np.clip(navy,0,1),coat,.03,.32); tint(a,hm,hair,.03,.33); tint(a,gold*(1-hm)*(1-navy)*poly([(0,0),(1000,0),(1000,1000),(720,1000),(520,1000),(500,690),(330,770),(0,850)]),trim,.1,.8); star=np.maximum(poly([(300,590),(420,590),(420,740),(270,740)]),poly([(780,540),(880,540),(880,660),(780,660)]))*(h>15)*(h<60)*step(s,.3,.45); tint(a,star*(1-hm),coat[:3],.1,1.1)
    if skin: tint(a,HAND*(h<60)*step(v,.3,.45)*step(s,.15,.25),skin,.2,.85)
    if skin: tint(a,poly([(490,300),(700,300),(700,480),(560,480),(480,410)])*(h<50)*step(s,.2,.3)*step(v,.4,.55)*(1-hm),skin,.25,.85)
    if only: a[...,3]*=hm
    return a
save(vio(['#120d0b','#3a2b1e','#66503480'[:7],'#94784e'],['#2c2a30','#77737a','#b9b4b3','#eeeae2'],['#1c120c','#5c4426','#9a7844'],['#6d3a28','#b87850','#e0a87a']),'c_bokka')
save(vio(['#120d0b','#3a2b1e','#665034','#94784e'],['#26242e','#6f6d7c','#b3b1be','#f0eef2'],['#1c120c','#5c4426','#9a7844'],None,True),'h_silver')
save(vio(['#120d0b','#3a2b1e','#665034','#94784e'],['#2a0a10','#7e2718','#c8562a','#f2a25a'],['#1c120c','#5c4426','#9a7844'],None,True),'h_red')
def jack():
    a=load('jack'); h,s,v=hsv(a); F=poly([(180,20),(400,20),(440,100),(468,190),(448,216),(385,200),(270,240),(190,220)]); pink=((h>315)|(h<13))*step(s,.24,.34)*step(v,.2,.3); pink=np.maximum(pink,poly([(555,600),(740,680),(740,860),(560,860)])*((h>300)|(h<18))*step(s,.2,.3)*step(v,.2,.3))
    green=(h>65)*(h<195)*step(s,.14,.26); erase(a,F*(1-green*poly([(390,60),(480,60),(480,220),(300,260),(380,190)])))
    scarf=poly([(330,410),(370,400),(480,430),(560,430),(600,500),(660,600),(760,720),(720,840),(600,860),(560,700),(500,600),(420,520),(320,480)]); band=poly([(420,205),(620,230),(640,300),(420,260)])
    tint(a,green,['#08060c','#1c1724','#3b3247','#6b5f78'],.05,.52); tint(a,pink*np.clip(scarf,0,1),['#3a3138','#8b7f80','#cfc4b8','#f7f0e2'],.12,.62); tint(a,pink*(1-np.clip(scarf,0,1)),['#1c060e','#521422','#8a2a36','#b9555a'],.1,.62)
    H=poly([(350,265),(600,285),(645,330),(620,345),(590,335),(560,345),(540,325),(505,330),(500,390),(470,440),(360,440),(345,300)]); hm=H*(h>8)*(h<45)*step(s,.3,.42)*(1-step(v,.66,.8))*(1-green)*(1-pink)
    tint(a,hm,['#2a2733','#76727f','#b9b5c0','#f1eef2'],.07,.55); sk=(1-H*.0)*(h>8)*(h<48)*step(v,.6,.72)*step(s,.15,.25)*poly([(420,300),(640,300),(640,470),(500,480),(420,400)]); tint(a,sk*(1-hm),['#8a6a6e','#c9aca4','#ecdcd0'],.35,.88)
    hand=poly([(840,400),(960,400),(960,600),(840,600)])*(h>8)*(h<48)*step(v,.5,.65); tint(a,hand,['#6d5458','#c9aca4','#ecdcd0'],.25,.88); erase(a,poly([(858+28*np.cos(t),341+36*np.sin(t)) for t in np.linspace(0,6.28,40)])); return a
save(jack(),'c_karan')
K=['#09070d','#1f1926','#40364c','#8b7c96']
save(vio(['#33272a','#927d70','#d2bf9f','#f2e6cc'],K,['#3c1220','#7e1c2a','#c05058'],['#a06a5c','#e8bfa6','#fbe6d6']),'a_ito'); save(vio(['#120d0b']*2,K,['#120d0b']*2,None,True),'h_dark')
def yuno():
    Q=lambda p,b=1.2: poly([(x+58,y-222) for x,y in p],b)
    a=load('yuno'); h,s,v=hsv(a); erase(a,Q([(585,0),(1000,0),(1000,1000),(585,1000)])); H=Q([(240,360),(640,360),(640,560),(545,610),(500,570),(490,600),(470,600),(440,690),(250,690)]); H=Q([(240,360),(610,360),(610,590),(400,590),(410,625),(385,660),(260,690),(230,500)])
    hm=H*(h<48)*step(s,.24,.34)*(1-step(v,.80,.88)*step(.52-s,0,.1)); sc=Q([(280,660),(330,650),(400,690),(480,680),(560,790),(540,850),(470,820),(420,770),(290,790),(270,740)]); w=(1-H)*(1-step(s,.3,.45)); bl=(h>185)*(h<250)*step(s,.35,.5)
    eye=Q([(455,515),(570,515),(570,585),(455,585)])*(h>170)*(h<260)*step(s,.12,.22)
    tint(a,hm,['#09070d','#1f1926','#40364c','#8b7c96'],.12,.72); tint(a,sc*(1-step(s,.4,.5)),['#2a0810','#7e1c2a','#b53a40','#e0776c'],.35,.97); face=Q([(400,540),(600,500),(600,720),(500,720),(400,640)])
    tint(a,w*(1-sc)*(1-face),['#2b2226','#7d6a60','#c4b195','#efe2c6'],.3,.97); tint(a,bl*(1-eye),['#14060c','#3c1220','#6d2432','#9a4a50'],.1,.6); tint(a,eye,['#3a0a1a','#a83050','#f0a0ac'],.15,.85); return a
save(yuno(),'c_ito')

# ---- 3. 描き足す ----
subprocess.run(['node',str(HERE/'draw.mjs'),D],check=True)

# ---- 4. 店の景色に置く ----
def scene(n,f):
    old=subprocess.run(['git','show',f'{SCENERY}:src/client/art/shop_{n}_{f}.webp'],cwd=ROOT,check=True,capture_output=True).stdout
    bg=Image.open(A+f'bg_floor{f}.webp').convert('RGB').resize((1600,900)); st=Image.open(io.BytesIO(old)).convert('RGB')
    # 前の絵の商人の手が、棚のわきまで伸びている2人は、景色の始まりを右へずらす
    x=np.clip((np.arange(1600)-(655 if n in ('karan','agito') else 590))/90,0,1); return Image.composite(st,bg,Image.fromarray((np.tile(x,(900,1))*255).astype('uint8')))
# 階ごとの光の色と影の色（1階＝たいまつ、2階＝青緑の霧、3階＝心臓の赤むらさき）
LIGHT={1:((255,190,120),(40,32,58)),2:((190,235,205),(30,40,44)),3:((255,160,190),(48,20,62))}
def lit(im,f):
    a=np.asarray(im).astype(float); al=a[...,3:]/255; warm,sh=[np.array(c,float) for c in LIGHT[f]]; h,w=a.shape[:2]
    x=np.linspace(0,1,w)[None,:,None]; y=np.linspace(0,1,h)[:,None,None]; dark=np.clip(.36-.55*x,0,.36)+np.clip(y-.45,0,1)*.55; c=a[...,:3]
    c=c*(1-dark*.8)+sh*dark*.45*(c/255+.25); c=c*(1-.10)+c*warm/255*.10*1.15
    # 右上のふちに、細い光
    A8=im.getchannel('A'); s=Image.new('L',A8.size); s.paste(A8,(-5,4)); rim=np.clip(np.asarray(A8.filter(ImageFilter.GaussianBlur(1.2))).astype(float)-np.asarray(s.filter(ImageFilter.GaussianBlur(1.6))).astype(float),0,255)/255
    c=255-(255-c)*(1-warm/255*rim[...,None]*.62); return Image.fromarray(np.dstack([c.clip(0,255),a[...,3]]).astype('uint8'),'RGBA')
# 大きさ・左右の位置・上の位置。頭が画面の上の帯に隠れず、手が吹き出しに隠れない所
AT={'bokka':(.58,312,74),'homura':(.60,300,52),'karan':(.60,286,54),'ito':(.62,322,20),'agito':(.58,306,56)}
def make(n,f):
    im=scene(n,f); s,cx,top=AT[n]; F=Image.open(D+f'm_{n}.png'); F=lit(F,f).resize((int(1000*s),int(1000*s)),Image.LANCZOS)
    # うしろへ落ちる、やわらかい影
    sh=Image.new('L',(1600,900)); sh.paste(F.getchannel('A'),(int(cx-500*s)-14,top+14)); sh=sh.filter(ImageFilter.GaussianBlur(16)).point(lambda v:int(v*.55)); im.paste((8,5,12),(0,0),sh); im.paste(F,(int(cx-500*s),top),F); return im

for n in AT:
    for f in (1,2,3): make(n,f).save(A+f'shop_{n}_{f}.webp',quality=86,method=6)
print('できた：',len(AT)*3,'枚。途中の絵は',D)
