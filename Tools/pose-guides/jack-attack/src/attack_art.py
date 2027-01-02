"""ジャックの攻撃の絵：Muse の絵（Tools/character-src/jack_attack_1.webp〜。どれも 4×2 の8体）を切り抜き、足とコートを直す
使い方：jack-moves/src/build-hand.py から読む。python3 attack_art.py だけで動かすと、直した8体を並べた ../finished_1.jpg・finished_2.jpg を書き出す（続きを頼むときの見本）
1枚目：2〜6体目は前の足のつま先が上がり、2・3体目は後ろ足が左へずれていた。どれも、ひざから下（足先は足首から下）を回すと、見本のマネキンと同じ形になる
2枚目：足は見本どおり。3・4体目はコートのすそが細く、前後のコマとつなぐと一瞬すぼまって見えるので、同じ足の形の5体目のすそに替えた
3枚目：1体目だけ、浮いた前の足のつま先を下げた。1回目に届いた絵（jack_attack_3a.webp）は、2体目のほかが2枚目の写しだったので使わない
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
FRONT={(1,2):((320,375),(372,470),40,-9,285),(1,3):((317,372),(366,468),35,-5,285),(1,4):((303,382),(338,482),17,2,281),(1,5):((295,386),(312,482),0,10,290),(1,6):((299,373),(328,462),22,0,278),(3,1):((285,375),(276,468),0,10,255)}
BACK={(1,2):11,(1,3):7,(3,5):4,(3,6):6}
REAR={1:(154,140.5,143,150,151,150.5,152.5,150.5),2:(155,148,148.5,147.5,153.5,150.5,155.5,152.5),3:(147,144.5,145.5,146,148.5,148.5,154,152.5)}      # 直したあとの、後ろ足のまん中の x
SOLE={1:(527,527,529,527,525,525,526,529),2:(526,527,527,527,525,525,527,530),3:(531,525,527,527,530,529,529,531)}                        # 後ろ足の裏の y
COIN={(1,2):(444,147),(3,2):(459,138),(1,8):(359,168)}                        # 手の中のコインの中心（向きをそろえる前の絵で）
HEM={(1,5):-12,(2,2):-18,(2,6):14}                            # すその左端を動かす画素（前後のコマとの差が大きい所だけ）
# すそを替える絵：もらう絵、ずらす量、消す所（コートの左がわ。脚と長ぐつは入れない）。GIVE＝もらう所、GAP＝もらったすそと脚のすき間（裏地のかげの黒でうめる）
COAT={3:((2,5),(-2,8),((100,285),(180,285),(177,304),(173,318),(174,325),(178,340),(184,355),(190,370),(196,385),(196,394),(199,399),(188,402),(182,409),(172,418),(168,424),(168,430),(161,437),(155,447),(151,456),(148,464),(146.5,469),(144,471.5),(136,472),(100,440))),
      4:((2,5),(-3,8),((100,285),(180,285),(177,304),(173,318),(174,330),(179,345),(184,360),(189,375),(191,385),(190,392),(192,399),(183,401),(176,410),(168,417),(163.5,424),(164.5,430),(160,436),(156,444),(152,452),(148.5,461),(146.5,466),(144,468),(134,468),(100,440)))}
GIVE=((85,285),(182,285),(181,300),(180,315),(181,330),(184,345),(188,358),(192,370),(195,380),(195,388),(192,395),(184,398),(180,404),(175,409),(172,410.5),(160,404.5),(152.5,397),(152.5,391),(148.5,390.5),(147.5,400),(146,415),(145.5,440),(146,460),(144,464),(138,464),(124,456),(110,441),(106,426),(92,411),(86,391),(86,368))
GAP=((165,312),(190,312),(195,340),(205,380),(205,398),(192,402),(186,404),(186,395),(180,370),(172,340))
ss=stance.ss;yy,xx=np.mgrid[0:CH,0:CW].astype("float32")
def turn(x,y,c,a): a=np.radians(a);X,Y=x-c[0],y-c[1];return c[0]+X*np.cos(a)+Y*np.sin(a),c[1]-X*np.sin(a)+Y*np.cos(a)   # 時計回りに a 回した先から、もとの点へ戻す
def remap(o,x,y): return cv2.remap(o,x.astype("float32"),y.astype("float32"),cv2.INTER_CUBIC,borderValue=0).clip(0,255)
def fix(o,n,f):
    if (n,f) in BACK: o=remap(o,xx-BACK[n,f]*ss(yy,430,495)*(1-ss(xx,205,225)),yy)
    if (n,f) in FRONT:
        K,A,a,b,edge=FRONT[n,f];v=np.array(A,float)-K;v/=np.hypot(*v);x,y=xx,yy
        for _ in range(12):                                   # 重みは、もとの場所で決まるので、くり返して求める
            w1=ss((x-K[0])*v[0]+(y-K[1])*v[1],-14,26);w2=ss((x-A[0])*v[0]+(y-A[1])*v[1],-12,12);X,Y=turn(xx,yy,K,a*w1);x,y=turn(X,Y,A,b*w2)
        m=((xx>=edge)&(yy>=345))[...,None];leg=remap(np.where(m,o,0).astype("float32"),x,y);rest=np.where(m,0,o);o=leg+rest*(1-leg[...,3:]/255)     # 足だけを切り離して回し、上に重ねる
    return o
def area(p):                                                  # 囲んだ中が1、ふちは1画素ぼかす
    m=np.zeros((CH*4,CW*4),"uint8");cv2.fillPoly(m,[np.int32(np.array(p)*4)],255);return cv2.resize(m,(CW,CH),interpolation=cv2.INTER_AREA)[...,None]/255
def coat(o,give,move,old):
    y0,y1=311,321;up=lambda a,b:a+b*(1-a[...,3:]/255)         # 継ぎ目は、ボタンとボタンの間
    body=o*(1-area(old)*ss(yy,y0,y1)[...,None])               # もとのすそを消す。上はなじませる
    pull=18*(1-ss(yy,y0,y0+60))*(1-ss(xx-move[0],140,176));d=remap((give*area(GIVE)).astype("float32"),xx-move[0]-pull,yy-move[1])*ss(yy,y0-1.5,y0+1.5)[...,None]         # 継ぎ目の幅を、もとの上半分に合わせる
    return up(body,up(d,area(GAP)*np.array([6,8,9,255])))     # 脚 → もらったすそ → かげ、の順に重ねる
def cut(n):
    im=stance.key(Image.open(stance.sheet(f"jack_attack_{n}")));im=np.dstack([im[...,:3]*im[...,3:]/255,im[...,3]]).astype("float32");return [im[i//4*CH:i//4*CH+CH,i%4*CW:i%4*CW+CW] for i in range(8)]
def cells(n,side=True):
    """n 枚目の直した8体。色に透明度を掛けた形。[(コマの番号, 何体目, 絵)]。番号は 1〜24（時間の順）。side＝体の向きを、ユノの立ち絵と同じ角度にそろえる"""
    raw=cut(n);order=json.loads((HERE.parents[1]/"jack-moves/frames.json").read_text())["attack"]["order"];order=order[n*8-8:n*8];out=[]
    for i,o in enumerate(raw):
        f=i+1
        o=fix(o,n,f)
        if n==2 and f in COAT: (_,g),mv,e=COAT[f];o=coat(o,raw[g-1],mv,e)
        if (n,f) in HEM: o=remap(o,xx-HEM[n,f]*ss(yy,300,390)*(1-ss(xx,108,162)),yy)
        if side: o=stance.side(f"jack_attack_{n}",f,o)
        out.append((order[i],f,o))
    return out
def place(o,n,f,z,size,at):                                   # 後ろ足の裏を at に置き、z 倍にする
    M=np.float32([[z,0,at[0]-z*REAR[n][f-1]],[0,z,at[1]-z*SOLE[n][f-1]]]);return cv2.warpAffine(o,M,size,flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC).clip(0,255)
def spot(n,f,k):
    """コインの場所（ゲームの座標。flip.ts の JACK の hand・c に書く）。コインは奥の腕が持つので、向きをそろえるときに腕をずらした分を足す"""
    by=stance.SIDE[f"jack_attack_{n}"][str(f)]["far"][0]["by"][0];return [round((COIN[n,f][0]+by-REAR[n][f-1])*Q*k,1),round((COIN[n,f][1]-SOLE[n][f-1])*Q*k,1)]
DONE=[n for n in (1,2,3) if (ROOT/f"Tools/character-src/jack_attack_{n}.webp").exists()]
if __name__=="__main__":
    for n in DONE:
        s=Image.new("RGBA",(CW*4,CH*2),"#0000ff")
        for _,f,o in cells(n): s.alpha_composite(stance.png(o),((f-1)%4*CW,(f-1)//4*CH))
        s.convert("RGB").save(HERE.parent/f"finished_{n}.jpg",quality=92)
    print("コイン",spot(3,2,.75),spot(1,8,.75))
