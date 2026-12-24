"""ジャックの被ダメージの絵：Muse の絵（Tools/character-src/jack_damage_1.webp〜。どれも 4×2 の8体）を切り抜き、すその色を直す。飛んでいる帽子も、ここで切り出す
使い方：build-hand.py から読む
1枚目：足は8体とも見本どおり。1・2体目はコートのすそが半分透けて、背景の青が混ざっていたので、混ざった青を抜いて、もとの緑に戻した
場所の数字は、どれも1体の升目（500×560）の中。絵は (何枚目, 何体目) で呼ぶ
"""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import stance

HERE=Path(__file__).resolve().parent;ROOT=stance.ROOT;CW,CH=500,560
Z=1.03*10.68/8.9                                              # 待機の立ち絵と大きさをそろえる倍率。帽子を高く上げるので、見本は攻撃（1.03）より引いて描いてある
REAR={1:(218,216,221,216,216.5,215.5,216,214)}                # 後ろ足のまん中の x
SOLE={1:(515,514,516,516,509,512,512,515)}                    # 後ろ足の裏の y
CLEAR={(1,f):[((140,325,204,478),.62,.88),((204,345,300,425),.88,.95)] for f in(1,2)}      # 青を抜く範囲（左・上・右・下）と、もとの布の、青÷緑、明るさ（前後のコマに合わせる）。1つ目がすその外がわ、2つ目が裏地
HAT_OF=(1,5);HAT=[[(62,32),(67,23),(78,15),(93,11),(104,11),(110,14),(114,32),(116,41),(132,41),(140,44),(141,48),(136,54),(123,62),(100,74),(80,81),(68,80),(60,76),(58,68),(61,61),(69,53),(57,53),(42,54),(39,59),(36,69),(30,75),(21,73),(15,60),(17,50),(26,38),(40,31),(52,29),(60,31)]][0]      # 帽子と羽根のふち（升目の (150,10) から）
# 塗り直した絵の帽子：ふちの囲み（背景と接する所は広め）、つばにかかった指の所、指をどけた所に引く、つばのふちの線
HAT_NEW=[(72,53.5),(65.5,58.6),(62.6,62),(61,66),(60.6,70),(61.6,74),(64.4,78),(68.6,80.8),(70,84),(80,84),(92,81),(104,76),(119.5,69),(119.5,65.3),(125,62),(130.5,58.2),(136,54),(139.6,50.4),(141.4,47.8),(147,46),(144,38),(121,36),(114,8),(90,7),(66,18),(57,28),(40,27),(20,39),(11,58),(18,76),(32,79),(39,70),(43,58),(56,56),(66,54.6)]
FINGER=[[(57,71),(62.5,73),(65,72.6),(69.6,73.6),(69.6,81),(57,84)],[(120.5,61),(123.5,58),(128,57.5),(132,54),(137.5,50.3),(141,48.5),(141,66),(120.5,68)]]
RIM=[[(65.5,58.6),(62.6,62),(61,66),(60.6,70),(61.6,74),(64.4,78),(68.6,80.6),(74,81.2)],[(119.5,64.8),(125,62),(130.5,58.2),(136,54),(139.6,50.4),(141.2,47.5)]]
yy,xx=np.mgrid[0:CH,0:CW].astype("float32");ss=stance.ss
new=lambda n:stance.sheet(f"jack_damage_{n}").parent.name=="repaint"    # 塗り直した絵か（Tools/draw-stand/README.md）
def clear(o,raw,box,k,dim,solid):
    """背景 (0,0,255) と布が混ざった所を、布だけの色に戻す。布の青は「緑の k 倍」なので、はみ出した青の量から、混ざった割合が分かる。solid＝塗り直した絵（布は透けていないが、混ざった青は色に残っている）なので、透け具合は変えない"""
    x0,y0,x1,y1=box;m=ss(xx,x0,x0+4)*(1-ss(xx,x1-4,x1))*ss(yy,y0,y0+14)*(1-ss(yy,y1-4,y1));R,G,B=[raw[...,i] for i in range(3)]
    a=np.clip(1-(B-k*G)/255,.05,1);cloth=((G>R+3)|(a<.75))&(a<.97);f=np.dstack([R/a,G/a,np.minimum(B,k*G)/a]).clip(0,255);f=f*(dim+(1-dim)*ss(a,.8,.97))[...,None]*np.clip(150/np.maximum(f.max(2,keepdims=True),1),0,1)      # 明るくなりすぎた所は抑える
    al=o[...,3] if solid else ss(a,.30,.52)*255;n=np.dstack([f*al[...,None]/255,al]);m=(cv2.GaussianBlur((m*cloth).astype("float32"),(0,0),.6))[...,None];return o*(1-m)+n*m
def cut(n):
    im=Image.open(stance.sheet(f"jack_damage_{n}")).convert("RGB");k=stance.key(im);k=np.dstack([k[...,:3]*k[...,3:]/255,k[...,3]]).astype("float32");r=np.asarray(im).astype("float32");c=lambda a,i:a[i//4*CH:i//4*CH+CH,i%4*CW:i%4*CW+CW]
    return [(c(k,i),c(r,i)) for i in range(8)]
def cells(n,side=True):
    """n 枚目の直した8体。色に透明度を掛けた形。[(コマの番号, 何体目, 絵)]。番号は 1〜24（時間の順）。side＝体の向きを、ユノの立ち絵と同じ角度にそろえる"""
    order=json.loads((HERE.parent/"frames.json").read_text())["damage"]["order"][n*8-8:n*8];out=[]
    for i,(o,r) in enumerate(cut(n)):
        for box,k,dim in CLEAR.get((n,i+1),[]): o=clear(o,r,box,k,dim,new(n))
        if side: o=stance.side(f"jack_damage_{n}",i+1,o)
        out.append((order[i],i+1,o))
    return out
def place(o,n,f,z,size,at):                                   # 後ろ足の裏を at に置き、z 倍にする
    M=np.float32([[z,0,at[0]-z*REAR[n][f-1]],[0,z,at[1]-z*SOLE[n][f-1]]]);return cv2.warpAffine(o,M,size,flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC).clip(0,255)
def hat(k):
    """飛んでいる帽子（PNG の形）と、まん中。もとは5体目が持ち上げた帽子で、つばにかかった指は、まわりの色で埋める"""
    n,f=HAT_OF;o,_=cut(n)[f-1];q=8;a=np.asarray(stance.png(o).crop((150,10,310,110))).astype("float32");y,x=np.mgrid[0:100,0:160]
    def draw(*L,w=0):                                         # w＝0 なら囲んだ中、それ以外は太さ w の線。0〜1
        m=np.zeros((100*q,160*q),"uint8");P=[np.int32(np.array(p)*q) for p in L]
        cv2.polylines(m,P,False,255,round(w*q),cv2.LINE_AA) if w else cv2.fillPoly(m,P,255);return cv2.resize(m,(160,100),interpolation=cv2.INTER_AREA)/255.
    if new(n): m=draw(HAT_NEW);gap=(draw(*FINGER)>0)*(m>0);hide=gap|((m<.9)&(cv2.dilate(gap.astype("uint8"),np.ones((9,9)))>0))      # 指の所と、そのすぐ外は使わずに、つばの色だけで埋める
    else:
        m=draw(HAT);gap=(a[...,0]>a[...,1]+14)&(a[...,1]>a[...,2]+8)&(a[...,0]>95)&(x>57)&((x<74)|(x>118))&(y>42)&(m>0);hide=gap=(cv2.dilate(gap.astype("uint8"),np.ones((3,3),"uint8"))*(m>0))>0
    rgb=cv2.inpaint(a[...,:3].astype("uint8"),hide.astype("uint8"),4,cv2.INPAINT_TELEA);al=np.where(gap,255,a[...,3])*m
    if new(n): w=draw(*RIM,w=2)[...,None];rgb=rgb*(1-w)+8*w;al=np.maximum(al,w[...,0]*255)
    im=Image.fromarray(np.dstack([rgb,al]).astype("uint8"),"RGBA");im=im.crop((10,6,146,86));return im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
DONE=[n for n in (1,2,3) if n in REAR and (ROOT/f"Tools/character-src/jack_damage_{n}.webp").exists()]
