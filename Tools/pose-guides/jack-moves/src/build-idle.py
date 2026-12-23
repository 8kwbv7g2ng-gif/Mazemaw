"""ジャックの待機24コマを、Muse の3枚から作る。使い方：python3 build-idle.py   （numpy・Pillow・opencv-python-headless が要る）
もと：Tools/character-src/ の jack_idle_1_coat（1枚目。small-coat.py でコートを直したもの）、jack_idle_2、jack_idle_3（Muse の絵そのまま）
出力：Tools/character-src/jack_idle_24.webp（560×560 を 6×4。透明。時間の順。両足の中央の下が 300,545）。今のゲームの絵は、描き直した立ち絵から build-hand.py で作るので、これは使っていない
直していること：
- 2枚目は、足が左右に約12画素ずつ広く、コートも決めの絵とつながらない → 腰から上だけを使い、腰から下は1枚目・3枚目の絵（前後の絵を変形させて間を作る）に替える
- 3枚目の5〜8体目は、決めの絵とほとんど同じ → 使わず、前後の絵から間を作る
- 緑の明るさのわずかな差と、指のすき間に残った背景の青
"""
import importlib.util
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT=Path(__file__).resolve().parents[4];SRC=ROOT/"Tools/character-src";W=H=560;FY=545
_=json.loads((ROOT/"Tools/pose-guides/jack-moves/frames.json").read_text())["idle"];TT=_["times"];ORDER=[i-1 for i in _["order"]]
def bl(x,r=9):
    for _ in range(2):
        for ax in(0,1):
            c=np.cumsum(np.pad(x,[(r+1,r) if q==ax else (0,0) for q in(0,1)]),ax);n=x.shape[ax];x=(np.take(c,range(2*r+1,2*r+1+n),ax)-np.take(c,range(0,n),ax))/(2*r+1)
    return x
def key(im):
    a=np.asarray(im.convert("RGB")).astype(float);bg=np.median(a[:14].reshape(-1,3),0);S=bg[2]-max(bg[0],bg[1])
    k=np.clip((a[...,2]-np.maximum(a[...,0],a[...,1]))/S,0,1);al=np.clip((.80-k)/.66,0,1);rgb=np.where(al[...,None]>.02,(a-bg*(1-al[...,None]))/np.maximum(al,.02)[...,None],0).clip(0,255)
    rgb[...,2]=np.minimum(rgb[...,2],np.maximum(rgb[...,0],rgb[...,1])+4);inn=np.asarray(Image.fromarray(((al>.97)*255).astype("uint8")).filter(ImageFilter.MinFilter(7)))/255.
    w=bl(inn)+1e-4;ib=bl(inn*rgb[...,2])/w;mx=np.maximum(rgb[...,0],rgb[...,1]);im_=bl(inn*mx)/w;e=(al>0)&(inn<.5)&(w>.02);rgb[...,2]=np.where(e,np.minimum(rgb[...,2],mx*np.clip(ib/np.maximum(im_,1),0,1)*1.3),rgb[...,2])
    return np.dstack([rgb,al*255])
def feet(al,y1):
    low=np.where((al[y1-55:y1+1]>128).any(0))[0];g=np.where(np.diff(low)>6)[0];return low[:g[0]+1],low[g[-1]+1:]
def cells(path):
    K=key(Image.open(path));h,w=K.shape[:2];out=[]
    for r in range(2):
        R=K[r*h//2:(r+1)*h//2];col=(R[...,3]>100).sum(0)>0;e=np.flatnonzero(np.diff(np.r_[0,col.astype(int),0]));B=[(a,b) for a,b in zip(e[::2],e[1::2]) if b-a>60];assert len(B)==4,B
        for a,b in B:
            c=R[:,max(0,a-3):b+3];ys=np.where((c[...,3]>128).any(1))[0];f1,f2=feet(c[...,3],ys.max());ox=round((f1.min()+f2.max())/2);oy=ys.max();o=np.zeros((H,W,4));x,y=300-ox,FY-oy
            sy=max(0,-y);o[max(0,y):max(0,y)+min(c.shape[0]-sy,H-max(0,y)),x:x+c.shape[1]]=c[sy:][:H-max(0,y)];out.append(o)
    return out
S=Image.open(SRC/"jack_idle_1_coat.webp").convert("RGBA");A=[np.asarray(S.crop((q%4*560,q//4*560,q%4*560+560,q//4*560+560))).astype(float) for q in range(8)]
sp=importlib.util.spec_from_file_location("coat",Path(__file__).with_name("small-coat.py"));co=importlib.util.module_from_spec(sp);sp.loader.exec_module(co)
Z=A+cells(SRC/"jack_idle_2.webp")+cells(SRC/"jack_idle_3.webp");Z={ORDER[i]:Z[i] for i in range(24)}
P=co.P;yy,xx=np.mgrid[0:H,0:W].astype("float32")
def un(o): a=np.maximum(o[...,3:],1e-3);return np.dstack([(o[...,:3]*255/a).clip(0,255),o[...,3]])
def gray(c):
    p=P(c);rgb=p[...,:3]+(255-c[...,3:])*np.array([.9,.2,.9]);return (rgb@np.array([.25,.6,.15])).clip(0,255).astype("uint8")
DIS=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);DIS.setFinestScale(0);DIS.setVariationalRefinementAlpha(40)
def flow(a,b):
    f=DIS.calc(gray(a),gray(b),None);return cv2.GaussianBlur(f,(0,0),3)
def warp(a,f,u):                                # a を、流れ f に沿って u だけ進める
    mx,my=xx.copy(),yy.copy()
    for _ in range(6): mx=xx-u*cv2.remap(f[...,0],mx,my,cv2.INTER_LINEAR);my=yy-u*cv2.remap(f[...,1],mx,my,cv2.INTER_LINEAR)
    return cv2.remap(P(a).astype("float32"),mx,my,cv2.INTER_CUBIC,borderValue=0).clip(0,255)
def morph(a,b,u,mix=.004):                      # 近い方の絵を変形させる（2枚を混ぜると二重に見えるので、混ぜない）
    A_=warp(a,flow(a,b),u);B_=warp(b,flow(b,a),1-u);w=np.clip((u-.5)/(2*mix)+.5,0,1);return un(A_*(1-w)+B_*w)
def tone(c,n):                                  # 緑の布の明るさを1枚目にそろえる
    k={"B":(61/57,92/84,47/44),"C":(61/58,92/87,1.)}[n];g=np.clip((c[...,1]-c[...,0]*1.12)/12,0,1)[...,None];return np.dstack([(c[...,:3]*(1+(np.array(k)-1)*g)).clip(0,255),c[...,3]])
def deblue(c):                                  # 指のすき間・マフラーの先に残った、背景の青を消す
    r,g,b,a=[c[...,q].copy() for q in range(4)];mx=np.maximum(r,g);x=np.arange(W)[None]
    m=(x>345)&(b>mx*.92);b=np.where(m,mx*.72,b);inn=np.asarray(Image.fromarray(((a>247)*255).astype("uint8")).filter(ImageFilter.MinFilter(9)))>0
    m=(r>g*1.25)&(~inn)&(np.arange(H)[:,None]>150);b=np.where(m,np.minimum(b,r*.56),b);return np.dstack([r,g,b,a])
if __name__=="__main__":
    for k,i in enumerate(ORDER):
        Z[i]=deblue(Z[i])
        if k>7: Z[i]=tone(Z[i],"BC"[k//8-1])
    Z[13]=Z[12];Z[12]=Z[10]                      # 3枚目の5体目は決めの絵と同じなので使わない。手を上げ直す途中には、手の高さが合う4体目をもう一度使う
    K=[(TT[i],Z[i]) for i in (0,4,7,8,10,11,14,16,18,22)]+[(2.4,Z[0])]    # 腰から下のもと（足とコートがつながる絵）
    def low(t):
        j=max(q for q in range(len(K)-1) if K[q][0]<=t);a,b=K[j],K[j+1];u=(t-a[0])/(b[0]-a[0]);return a[1] if u<.02 else morph(a[1],b[1],u)
    R=[None]*24
    for i in range(24):
        n="ABC"[ORDER.index(i)//8]
        if n=="A" or i in(8,10): R[i]=Z[i];continue
        if i in(17,20,23): R[i]=low({17:1.2}.get(i,TT[i])) if i!=20 else None;continue     # 決めの絵と同じだったもの：前後の絵の間を作る
        f={1:(0,-148),2:(2,-141),9:(10,-150)}.get(i);l=co.flare(Z[f[0]],300+f[1])[0] if f else low(TT[i]);     # すその形が大きく変わる所は、近い絵のすそを少し動かす
        e,dx,dy=co.match(Z[i],l);c,cut,sd=co.join(co.shift(Z[i],dx,dy),l);R[i]=c;print(i+1,n,"上を",(dx,dy),"腰の差",round(e,1),"切れ目",round(sd,1))
    R[20]=morph(R[19],R[21],.49);s=Image.new("RGBA",(6*W,4*H));[s.paste(Image.fromarray(np.clip(c,0,255).astype("uint8"),"RGBA"),(i%6*W,i//6*H)) for i,c in enumerate(R)];s.save(SRC/"jack_idle_24.webp",quality=95,method=4)
