"""ジャックの攻撃の絵：Muse の絵（Tools/character-src/jack_attack_1.webp〜。どれも 4×2 の8体）を切り抜き、足とコートを直す
使い方：jack-moves/src/build-hand.py から読む。python3 attack_art.py だけで動かすと、直した8体を並べた ../finished_1.jpg・finished_2.jpg を書き出す（続きを頼むときの見本）
1枚目：2〜6体目は前の足のつま先が上がり、2・3体目は後ろ足が左へずれていた。どれも、ひざから下（足先は足首から下）を回すと、見本のマネキンと同じ形になる
2枚目：足は見本どおり。3・4体目はコートのすそが細く、前後のコマとつなぐと一瞬すぼまって見えるので、同じ足の形の5体目のすそに替えた
3a枚目：3枚目の1回目。2体目（撃つ瞬間）だけが新しい絵で、ほかは2枚目の写しだったので使わない。3枚目を頼み直した絵が届いたら、jack_attack_3.webp に置く
場所の数字は、どれも1体の升目（500×560）の中。絵は (何枚目, 何体目) で呼ぶ
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[3];sys.path.insert(0,str(HERE.parents[1]/"jack-moves/src"))
import stance                                                 # noqa: E402

CW,CH=500,560;Q=1.03                                          # 1体の升目。待機の立ち絵と、頭の大きさをそろえる倍率
# 前の足：ひざ、足首、ひざから下を回す角度、足首から先を回す角度（度。＋で時計回り）、これより左は触らない x。後ろ足：右へずらす画素
FRONT={2:((320,375),(372,470),40,-9,285),3:((317,372),(366,468),35,-5,285),4:((303,382),(338,482),17,2,281),5:((295,386),(312,482),0,10,290),6:((299,373),(328,462),22,0,278)}
BACK={(1,2):11,(1,3):7,("3a",2):20}
REAR={1:(154,140.5,143,150,151,153,152.5,150.5),2:(155,148,148.5,147.5,153.5,150.5,155.5,152.5),"3a":(0,151)}      # 直したあとの、後ろ足のまん中の x
SOLE={1:(527,527,529,527,525,525,526,529),2:(526,527,527,527,525,525,527,530),"3a":(0,529)}                        # 後ろ足の裏の y
COIN={(1,2):(444,147),("3a",2):(462,138),(1,8):(359,168)}                        # 手の中のコインの中心
HEM={(1,5):-12,(2,2):-18,(2,6):14}                            # すその左端を動かす画素（前後のコマとの差が大きい所だけ）
# すそを替える絵：もらう絵、ずらす量、すその前のふち（上から下へ。これより左がコートの前身ごろ）
EDGE=((186,280),(180,300),(166,345),(160,390),(154,430),(154,474));COAT={3:((2,5),(-2,8),EDGE),4:((2,5),(-3,8),((183,280),(178,300),(167,345),(162,390),(158,430),(156,474)))};GIVE=((181,280),(176,298),(164,335),(152,385),(146,425),(147,466))
ss=stance.ss;yy,xx=np.mgrid[0:CH,0:CW].astype("float32")
def turn(x,y,c,a): a=np.radians(a);X,Y=x-c[0],y-c[1];return c[0]+X*np.cos(a)+Y*np.sin(a),c[1]-X*np.sin(a)+Y*np.cos(a)   # 時計回りに a 回した先から、もとの点へ戻す
def remap(o,x,y): return cv2.remap(o,x.astype("float32"),y.astype("float32"),cv2.INTER_CUBIC,borderValue=0).clip(0,255)
def fix(o,n,f):
    if (n,f) in BACK: o=remap(o,xx-BACK[n,f]*ss(yy,430,495)*(1-ss(xx,205,225)),yy)
    if n==1 and f in FRONT:
        K,A,a,b,edge=FRONT[f];v=np.array(A,float)-K;v/=np.hypot(*v);x,y=xx,yy
        for _ in range(12):                                   # 重みは、もとの場所で決まるので、くり返して求める
            w1=ss((x-K[0])*v[0]+(y-K[1])*v[1],-14,26);w2=ss((x-A[0])*v[0]+(y-A[1])*v[1],-12,12);X,Y=turn(xx,yy,K,a*w1);x,y=turn(X,Y,A,b*w2)
        m=((xx>=edge)&(yy>=345))[...,None];leg=remap(np.where(m,o,0).astype("float32"),x,y);rest=np.where(m,0,o);o=leg+rest*(1-leg[...,3:]/255)     # 足だけを切り離して回し、上に重ねる
    return o
def left(e,soft=1.5): return np.clip((np.interp(yy,[p[1] for p in e],[p[0] for p in e])-xx)/soft+.5,0,1)          # ふちより左が1
def green(o): return ((o[...,1]>o[...,0]+4)&(o[...,3]>60)).astype("float32")
def coat(o,give,move,edge):
    y0,y1=311,321;                                            # 継ぎ目は、ボタンとボタンの間
    low=ss(yy,y0,y1)[...,None];brown=((o[...,0]>o[...,1]+6)&(yy>436)&(xx>120)).astype("float32")      # 長ぐつは残す
    own=left(edge)*(1-brown);own=own[...,None]*low             # もとの前身ごろを消す。上はなじませる
    m=np.maximum(left(GIVE),cv2.GaussianBlur(green(give)*(xx<212),(0,0),.7));d=np.where((yy>290)[...,None],give*m[...,None],0)
    pull=14*(1-ss(yy,y0,y0+60))*(1-ss(xx-move[0],140,176));d=remap(d.astype("float32"),xx-move[0]-pull,yy-move[1])*ss(yy,y0-1.5,y0+1.5)[...,None]         # 継ぎ目の幅を、もとの上半分に合わせる
    body=o*(1-own);back=body*(green(o)*(xx<212)*(yy>y0+8))[...,None];front=body-back                                 # 裏地 → もらったすそ → 足、の順に重ねる
    return front+(d+back*(1-d[...,3:]/255))*(1-front[...,3:]/255)
def cut(n):
    im=stance.key(Image.open(ROOT/f"Tools/character-src/jack_attack_{n}.webp"));im=np.dstack([im[...,:3]*im[...,3:]/255,im[...,3]]).astype("float32");return [im[i//4*CH:i//4*CH+CH,i%4*CW:i%4*CW+CW] for i in range(8)]
ONLY={"3a":(2,)}                                              # 一部だけを使う絵
def cells(n):
    """n 枚目の直した8体。色に透明度を掛けた形。[(コマの番号, 何体目, 絵)]。番号は 1〜24（時間の順）"""
    raw=cut(n);order=json.loads((HERE.parents[1]/"jack-moves/frames.json").read_text())["attack"]["order"];k=int(str(n)[0]);order=order[k*8-8:k*8];out=[]
    for i,o in enumerate(raw):
        f=i+1
        if n in ONLY and f not in ONLY[n]: continue
        o=fix(o,n,f)
        if n==2 and f in COAT: (_,g),mv,e=COAT[f];o=coat(o,raw[g-1],mv,e)
        if (n,f) in HEM: o=remap(o,xx-HEM[n,f]*ss(yy,300,390)*(1-ss(xx,108,162)),yy)
        out.append((order[i],f,o))
    return out
def place(o,n,f,z,size,at):                                   # 後ろ足の裏を at に置き、z 倍にする
    M=np.float32([[z,0,at[0]-z*REAR[n][f-1]],[0,z,at[1]-z*SOLE[n][f-1]]]);return cv2.warpAffine(o,M,size,flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC).clip(0,255)
def spot(n,f,k): return [round((COIN[n,f][0]-REAR[n][f-1])*Q*k,1),round((COIN[n,f][1]-SOLE[n][f-1])*Q*k,1)]          # コインの場所（ゲームの座標）
DONE=[n for n in (1,2,"3a",3) if (ROOT/f"Tools/character-src/jack_attack_{n}.webp").exists()]
if __name__=="__main__":
    for n in DONE:
        if n in ONLY: continue
        s=Image.new("RGBA",(CW*4,CH*2),"#0000ff")
        for _,f,o in cells(n): s.alpha_composite(stance.png(o),((f-1)%4*CW,(f-1)//4*CH))
        s.convert("RGB").save(HERE.parent/f"finished_{n}.jpg",quality=92)
    print("コイン",spot("3a",2,.75),spot(1,8,.75))
