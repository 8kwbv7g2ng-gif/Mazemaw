"""ジャックの待機（ゲームに入れる形）：体は1枚の絵のまま（息はゲームの側で付ける）、ひじから先だけで、コインを軽くはじいて受ける。ユーザーが「体は呼吸だけ、手はコイントス」と決めた（2026-12-23）
使い方：python3 build-hand.py   （numpy・Pillow・scipy・opencv-python-headless が要る）
もと：Tools/character-src/jack_stance.webp の左（コインを持つ手。体もこれ）と右（開いた手）。向きと頭身は stance.py で決める
出力：src/client/art/jack_frames.webp と .json。体1枚＋腕だけの小さな絵＋攻撃のコマ（../../jack-attack/src/attack_art.py）＋被ダメージのコマと飛ぶ帽子（damage_art.py）。腕の動きの時刻とコインの飛び方も、json の idle に入る
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0,str(Path(__file__).parent))
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"jack-attack/src"))
import attack_art                                             # noqa: E402
import damage_art                                             # noqa: E402
import flip_art as art                                         # noqa: E402
import stance                                                 # noqa: E402
import turn                                                   # noqa: E402

ROOT,W,H,png=stance.ROOT,stance.W,stance.H,stance.png
P=stance.point
# 体と奥の腕は、べつの絵にする。体の向きをユノの立ち絵とそろえると、ひじがえりまきの後ろに少しかくれるので、腕だけを動かして、体を上に重ねる
S=lambda k,*draw:stance.side("jack_stance",k+1,stance.frame(k),draw).astype("float32")
BODY,HOLD,OPEN=S(0,"body","near"),S(0,"far"),S(1,"far")
DX,_=[stance.SIDE["jack_stance"][k]["far"][0]["by"][0] for k in "12"];assert DX==_,"2つの構えで、腕をずらす量が違う"
A=lambda x,y:P(x,y)+[DX,0]                                    # 腕の上の点。向きをそろえるときに、腕をずらした分を足す
EDGE=A(608,0)[0]                                              # 腕の付け根。これより右だけが、ひじの上がりについて動く
yy,xx=np.mgrid[0:H,0:W].astype("float32");ss=lambda v,a,b:(lambda u:u*u*(3-2*u))(np.clip((v-a)/(b-a),0,1))
I,O_=A(621,378),A(640,453);n=np.array([O_[1]-I[1],I[0]-O_[0]])/np.hypot(*(O_-I));PIV=(I+O_)/2;WR={0:A(693,322),1:A(691,322)}     # ひじの内と外、手首
d=lambda x,y:(x-I[0])*n[0]+(y-I[1])*n[1]                       # ひじの折れ目からの距離。＋が手の側
def rot(x,y,c,a): a=np.radians(a);X,Y=x-c[0],y-c[1];return c[0]+X*np.cos(a)+Y*np.sin(a),c[1]-X*np.sin(a)+Y*np.cos(a)   # 時計回りに a 動かした先から、もとの点へ戻す
def arm(op,th,ph,up):
    """腕だけの絵。th＝ひじから先の傾き、ph＝手首の傾き（度。＋で外へ倒れる）、up＝ひじの上がり"""
    src=OPEN if op else HOLD;x,y=xx.copy(),yy.copy()
    for _ in range(5):                                         # 重みは、もとの場所で決まるので、くり返して求める
        u=ss(x,EDGE,EDGE+19);fw=ss(d(x,y),-5,20);X,Y=xx,yy+up*u;X,Y=rot(X,Y,PIV,th*fw)
        c=WR[op];hw=ss((x-c[0])*.42-(y-c[1])*.9,-8,14);X,Y=rot(X,Y,c,ph*hw);x,y=X.astype("float32"),Y.astype("float32")
    o=cv2.remap(src,x,y,cv2.INTER_CUBIC,borderValue=0).clip(0,255)
    if op:                                                     # そでの途中までは1番の絵のまま
        b=cv2.remap(HOLD,*[v.astype("float32") for v in back(th,up)],cv2.INTER_CUBIC,borderValue=0).clip(0,255);m=ss(d(x,y),4,14)[...,None];o=b*(1-m)+o*m
    return o
def back(th,up):
    x,y=xx.copy(),yy.copy()
    for _ in range(5): u=ss(x,EDGE,EDGE+19);X,Y=xx,yy+up*u;x,y=rot(X,Y,PIV,th*ss(d(x,y),-5,20))
    return x,y

# ---------- 動き ----------
REST,FPS=2.6,30                                               # 次に投げるまで、じっとしている秒数
KEYS=[(0,0,0,0,0),(.20,0,7,8,-4),(.30,0,-4,-9,5),(.31,1,-8,-10,5),(.36,1,-8,-8,5),(.62,1,0,0,0),(.92,2,0,0,0),(.99,2,6,6,-5),(1.06,2,5,5,-4),(1.07,0,5,7,-3),(1.40,0,0,0,0)]   # 秒、手（0＝持つ、1＝開く、2＝開いた手にコイン）、arm の th・ph・up
OUT,LEN,UP=.30,4.25,84                                        # 手を離れる秒、1周、上がる高さ（ゲームの座標）
COIN,PALM=A(707,221),A(729,279)                               # コインの中心：持つ手、開いた手のひら
GLOW=(134,158,84)                                             # ふちの光の色
AT,K,PAD=P(370,1068),.75,16                                     # 左の足の接地した所（原点）、縮める割合
def fwd(p,op,th,ph,up):                                       # 絵の中の点が、動いたあとに来る所
    x,y=rot(*p,WR[op],-ph);x,y=rot(x,y,PIV,-th);return x,y-up
def at(t):
    a=[q for q in KEYS if q[0]<=t+1e-6][-1];b=next((q for q in KEYS if q[0]>t+1e-6),a);u=(t-a[0])/(b[0]-a[0]) if b is not a else 0
    if a[1]!=b[1]: u=0
    u=u*u*(3-2*u);return (a[1],*[round(a[q]+(b[q]-a[q])*u,2) for q in(2,3,4)])
def coin(w,h):                                                # 1番の手が持つコインの面を写し、ふちを描き足す（もとの絵では、少し横を向いているため）
    n=192;c=Image.new("RGBA",(n,n));d=ImageDraw.Draw(c);x,y=707,221;im=Image.open(stance.SRC).convert("RGBA")      # もとの絵の中のコイン
    d.ellipse([0,0,n-1,n-1],fill=(84,56,16,255));d.ellipse([10,10,n-11,n-11],fill=(240,196,72,255))
    f=im.crop((x-11,y-15,x+11,y+15)).resize((n-56,n-56),Image.BICUBIC);m=Image.new("L",f.size);ImageDraw.Draw(m).ellipse([0,0,f.width-1,f.height-1],fill=255);c.paste(f,(28,28),m)
    return c.resize((w,h),Image.LANCZOS)
small=lambda o:o.resize((round(W*K),)*2,Image.LANCZOS)
def full(p):
    """腕だけの絵。手のひらのコインも入れる"""
    o=png(arm(min(p[0],1),*p[1:]))
    if p[0]==2:                                               # 手のひらに乗ったコイン。斜め上から見るので、平たくする
        c=coin(26,15).rotate(24+p[1]*-1-p[2],expand=True,resample=Image.BICUBIC);x,y=fwd(PALM,1,*p[1:]);o.alpha_composite(c,(round(x-c.width/2),round(y-c.height/2-3)))
    return small(o)
if __name__=="__main__":
    seq=[(0,at(0))]
    for i in range(1,round(KEYS[-1][0]*FPS)+1):
        p=at(i/FPS)
        if p!=seq[-1][1]: seq.append((i/FPS,p))
    uniq=list(dict.fromkeys(p for _,p in seq));ims=[small(png(BODY)),*(full(p) for p in uniq)]
    b=[i.getchannel("A").point(lambda v:255 if v>40 else 0).getbbox() for i in ims];around=lambda b:(min(q[0] for q in b)-PAD,min(q[1] for q in b)-PAD,max(q[2] for q in b)+PAD,max(q[3] for q in b)+PAD);box=around(b)
    body,*arms=[i.crop(box) for i in ims];al=lambda i:np.asarray(i)[...,3]
    # 体のふちの光は、腕と重なる所には付けない（腕の上に、うすい線が出るため）。体の後ろに深くかくれた腕は消す（残像がうすく重なって見えるため）
    over=np.max([al(i) for i in arms],0)>100;lit=np.where(over[...,None],np.asarray(body),np.asarray(art.halo(body,GLOW)));deep=np.asarray(Image.fromarray(((al(body)>250)*255).astype("uint8")).filter(ImageFilter.MinFilter(7)))>0
    out=[{"n":1,"im":Image.fromarray(lit),"ox":AT[0]*K-box[0],"oy":AT[1]*K-box[1]}]
    b=around(b[1:]);b=(max(0,b[0]-box[0]),max(0,b[1]-box[1]),b[2]-box[0],b[3]-box[1])
    for q,i in enumerate(arms): out.append({"n":f"arm{q}","im":Image.fromarray(np.where(deep[...,None],0,np.asarray(art.halo(i,GLOW))).astype("uint8")).crop(b),"ox":b[0],"oy":b[1]})   # 腕の絵の ox・oy は、体の絵の中の場所。体より先に描く（flip.ts）
    for base,A_,z,n,f,o,m in [(b,a,z,*c,m) for b,a,z in((100,attack_art,attack_art.Q),(200,damage_art,damage_art.Z)) for m in a.DONE for c in a.cells(m)]:      # 名前は、攻撃が 100、被ダメージが 200＋時間の順の番号（1〜24）
        at=(220,570);i=png(A_.place(o,m,f,z*K,(480,600),at));b=i.getchannel("A").point(lambda v:255 if v>40 else 0).getbbox();b=(b[0]-PAD,b[1]-PAD,b[2]+PAD,b[3]+PAD)
        out.append({"n":base+n,"im":art.halo(i.crop(b),GLOW),"ox":at[0]-b[0],"oy":at[1]-b[1]})
    c=coin(20,20);out.append({"n":"coin","im":c,"ox":c.width/2,"oy":c.height/2})
    h=damage_art.hat(damage_art.Z*K);c=Image.new("RGBA",(h.width+2*PAD,h.height+2*PAD));c.paste(h,(PAD,PAD));out.append({"n":"hat","im":art.halo(c,GLOW),"ox":c.width/2,"oy":c.height/2})
    g=lambda p:[round((p[0]-AT[0])*K,1),round((p[1]-AT[1])*K,1)];A=fwd(COIN,0,*[q for q in KEYS if q[0]==OUT][0][2:]);B=fwd(PALM,1,0,0,0)
    idle={"len":LEN,"shots":[[0,"arm0"]]+[[round(REST+t,3),f"arm{uniq.index(p)}"] for t,p in seq[1:]],"toss":{"t":[round(REST+next(t for t,p in seq if p[0]==k),3) for k in(1,2)],"a":g(A),"b":g(B),"up":UP,"turns":3}}
    big=art.pack("jack",out,14,{"feet":{str(o["n"]):art.feet(o["im"],o["ox"],o["oy"]) for o in out if isinstance(o["n"],int)},"idle":idle},2).size;assert max(big)<=4096,big      # これより大きい画像を読めない端末がある。横に並べる数は、縦横が近くなるように決めた
    print("腕の絵",len(uniq),"体の枠",box,"体のまん中の x",round(turn.moved([P(470,400)],stance.SIDE["jack_stance"]["1"]["move"])[0][0]*K-box[0]))
