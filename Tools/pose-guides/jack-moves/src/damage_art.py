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
yy,xx=np.mgrid[0:CH,0:CW].astype("float32");ss=stance.ss
def clear(o,raw,box,k,dim):
    """背景 (0,0,255) と布が混ざった所を、布だけの色に戻す。布の青は「緑の k 倍」なので、はみ出した青の量から、混ざった割合が分かる"""
    x0,y0,x1,y1=box;m=ss(xx,x0,x0+4)*(1-ss(xx,x1-4,x1))*ss(yy,y0,y0+14)*(1-ss(yy,y1-4,y1));R,G,B=[raw[...,i] for i in range(3)]
    a=np.clip(1-(B-k*G)/255,.05,1);cloth=((G>R+3)|(a<.75))&(a<.97);f=np.dstack([R/a,G/a,np.minimum(B,k*G)/a]).clip(0,255);f=f*(dim+(1-dim)*ss(a,.8,.97))[...,None]*np.clip(150/np.maximum(f.max(2,keepdims=True),1),0,1)      # 明るくなりすぎた所は抑える
    al=ss(a,.30,.52)*255;n=np.dstack([f*al[...,None]/255,al]);m=(cv2.GaussianBlur((m*cloth).astype("float32"),(0,0),.6))[...,None];return o*(1-m)+n*m
def cut(n):
    im=Image.open(ROOT/f"Tools/character-src/jack_damage_{n}.webp").convert("RGB");k=stance.key(im);k=np.dstack([k[...,:3]*k[...,3:]/255,k[...,3]]).astype("float32");r=np.asarray(im).astype("float32");c=lambda a,i:a[i//4*CH:i//4*CH+CH,i%4*CW:i%4*CW+CW]
    return [(c(k,i),c(r,i)) for i in range(8)]
def cells(n):
    """n 枚目の直した8体。色に透明度を掛けた形。[(コマの番号, 何体目, 絵)]。番号は 1〜24（時間の順）"""
    order=json.loads((HERE.parent/"frames.json").read_text())["damage"]["order"][n*8-8:n*8];out=[]
    for i,(o,r) in enumerate(cut(n)):
        for box,k,dim in CLEAR.get((n,i+1),[]): o=clear(o,r,box,k,dim)
        out.append((order[i],i+1,o))
    return out
def place(o,n,f,z,size,at):                                   # 後ろ足の裏を at に置き、z 倍にする
    M=np.float32([[z,0,at[0]-z*REAR[n][f-1]],[0,z,at[1]-z*SOLE[n][f-1]]]);return cv2.warpAffine(o,M,size,flags=cv2.INTER_AREA if z<1 else cv2.INTER_CUBIC).clip(0,255)
def hat(k):
    """飛んでいる帽子（PNG の形）と、まん中。もとは5体目が持ち上げた帽子で、つばにかかった指は、まわりの色で埋める"""
    n,f=HAT_OF;o,_=cut(n)[f-1];q=4;c=stance.png(o).crop((150,10,310,110));m=np.zeros((100*q,160*q),"uint8");cv2.fillPoly(m,[np.int32(np.array(HAT)*q)],255);m=cv2.resize(m,(160,100),interpolation=cv2.INTER_AREA)
    a=np.asarray(c).astype("float32");X=np.mgrid[0:100,0:160][1];skin=((a[...,0]>a[...,1]+14)&(a[...,1]>a[...,2]+8)&(a[...,0]>95)&(X>57)&((X<74)|(X>118))&(np.mgrid[0:100,0:160][0]>42)&(m>0)).astype("uint8")
    skin=cv2.dilate(skin,np.ones((3,3),"uint8"))*(m>0);rgb=cv2.inpaint(a[...,:3].astype("uint8"),skin,4,cv2.INPAINT_TELEA);al=np.where(skin>0,255,a[...,3])*(m/255.)
    im=Image.fromarray(np.dstack([rgb,al]).astype("uint8"),"RGBA");im=im.crop((10,6,146,86));return im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
DONE=[n for n in (1,2,3) if n in REAR and (ROOT/f"Tools/character-src/jack_damage_{n}.webp").exists()]
