"""ジャックの攻撃の絵：Muse の絵（Tools/character-src/jack_attack_1.webp。4×2 の8体）を切り抜き、足の置き方を直す
使い方：jack-moves/src/build-hand.py から読む。python3 attack_art.py だけで動かすと、直した8体を1枚に並べた ../finished_1.jpg を書き出す（2・3枚目を頼むときの見本）
直す所：2〜6体目は前の足のつま先が上がり、2・3体目は後ろ足が左へずれていた。どれも、ひざから下（足先は足首から下）を回すと、見本のマネキンと同じ形になる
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
BACK={2:11,3:7}
REAR={1:154,2:140.5,3:143,4:150,5:151,6:153,7:152.5,8:150.5} # 直したあとの、後ろ足のまん中の x
SOLE={1:527,2:527,3:529,4:527,5:525,6:525,7:526,8:529}        # 後ろ足の裏の y
COIN={2:(444,147),8:(359,168)}                                # 手の中のコインの中心
ss=stance.ss;yy,xx=np.mgrid[0:CH,0:CW].astype("float32")
def turn(x,y,c,a): a=np.radians(a);X,Y=x-c[0],y-c[1];return c[0]+X*np.cos(a)+Y*np.sin(a),c[1]-X*np.sin(a)+Y*np.cos(a)   # 時計回りに a 回した先から、もとの点へ戻す
def remap(o,x,y): return cv2.remap(o,x.astype("float32"),y.astype("float32"),cv2.INTER_CUBIC,borderValue=0).clip(0,255)
def fix(o,f):
    if f in BACK: o=remap(o,xx-BACK[f]*ss(yy,430,495)*(1-ss(xx,205,225)),yy)
    if f in FRONT:
        K,A,a,b,edge=FRONT[f];v=np.array(A,float)-K;v/=np.hypot(*v);x,y=xx,yy
        for _ in range(12):                                   # 重みは、もとの場所で決まるので、くり返して求める
            w1=ss((x-K[0])*v[0]+(y-K[1])*v[1],-14,26);w2=ss((x-A[0])*v[0]+(y-A[1])*v[1],-12,12);X,Y=turn(xx,yy,K,a*w1);x,y=turn(X,Y,A,b*w2)
        m=((xx>=edge)&(yy>=345))[...,None];leg=remap(np.where(m,o,0).astype("float32"),x,y);rest=np.where(m,0,o);o=leg+rest*(1-leg[...,3:]/255)     # 足だけを切り離して回し、上に重ねる
    return o
def cells(n=1):
    """直した8体。色に透明度を掛けた形。[(コマの番号, 絵)]。番号は 1〜24（時間の順）"""
    im=stance.key(Image.open(ROOT/f"Tools/character-src/jack_attack_{n}.webp"));im=np.dstack([im[...,:3]*im[...,3:]/255,im[...,3]]).astype("float32");order=json.loads((HERE.parents[1]/"jack-moves/frames.json").read_text())["attack"]["order"][n*8-8:n*8]
    return [(order[i],i+1,fix(im[i//4*CH:i//4*CH+CH,i%4*CW:i%4*CW+CW],i+1)) for i in range(8)]
def place(o,f,z,size,at):                                     # 後ろ足の裏を at に置き、z 倍にする
    M=np.float32([[z,0,at[0]-z*REAR[f]],[0,z,at[1]-z*SOLE[f]]]);return cv2.warpAffine(o,M,size,flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC).clip(0,255)
def spot(f,k): return [round((COIN[f][0]-REAR[f])*Q*k,1),round((COIN[f][1]-SOLE[f])*Q*k,1)]     # コインの場所（ゲームの座標）
if __name__=="__main__":
    s=Image.new("RGBA",(CW*4,CH*2),"#0000ff")
    for _,f,o in cells(): s.alpha_composite(stance.png(o),((f-1)%4*CW,(f-1)//4*CH))
    s.convert("RGB").save(HERE.parent/"finished_1.jpg",quality=92);print("コイン",spot(2,.75),spot(8,.75))
