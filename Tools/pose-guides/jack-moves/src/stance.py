"""ジャックの立ち絵（Tools/character-src/jack_stance.webp。左＝コインを持つ手、右＝開いた手）を読み、頭身を変えて、560×560 の枠に置く
使い方：build-hand.py から読む。python3 stance.py だけで動かすと、頭身の見比べ（../tall_options.jpg）を書き出す
頭身の変え方：頭（帽子ごと）を小さくし、脚と胴を縦に伸ばす。1枚の絵をなめらかに変形するだけなので、線や塗りはそのまま。足の裏は動かさない
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT=Path(__file__).resolve().parents[4]
sys.path.append(str(ROOT/"Tools/draw-stand"))
import turn as _T                                             # noqa: E402

SIDE=json.loads((ROOT/"Tools/draw-stand/turn_cells.json").read_text())
def sheet(name):
    """もとの絵の場所。塗り直した絵（Tools/draw-stand/README.md）が repaint/ にあれば、そちらを使う"""
    new=ROOT/f"Tools/character-src/repaint/{name}.webp";return new if new.exists() else ROOT/f"Tools/character-src/{name}.webp"
SRC=sheet("jack_stance")
TALL=7.5                                                      # 頭身。もとの絵は約6.4
W=H=560;Z=500/1007                                            # 枠と縮める割合（もとの絵の全高 1007 を、前の立ち絵と同じ 500 に）
CROWN,CHIN,SOLE,FEET=142,287,1068,507                         # もとの絵の、頭のてっぺん（帽子の中）・あご・足の裏の y、両足の中央の x
SHIFT=(0,996)                                                 # 2体の左端。右の絵は4画素だけ左にずれているので、体が重なるように切る
ss=lambda v,a,b:(lambda u:u*u*(3-2*u))(np.clip((v-a)/(b-a),0,1))
def blur(x,r=9):
    for _ in range(2):
        for ax in(0,1):
            c=np.cumsum(np.pad(x,[(r+1,r) if q==ax else (0,0) for q in(0,1)]),ax);n=x.shape[ax];x=(np.take(c,range(2*r+1,2*r+1+n),ax)-np.take(c,range(0,n),ax))/(2*r+1)
    return x
def key(im):
    """青い背景を消す。ふちに残る青は、すぐ内側の色に合わせて消す"""
    a=np.asarray(im.convert("RGB")).astype(float);bg=np.median(a[:14].reshape(-1,3),0);S=bg[2]-max(bg[0],bg[1])
    k=np.clip((a[...,2]-np.maximum(a[...,0],a[...,1]))/S,0,1);al=np.clip((.80-k)/.66,0,1);rgb=np.where(al[...,None]>.02,(a-bg*(1-al[...,None]))/np.maximum(al,.02)[...,None],0).clip(0,255)
    rgb[...,2]=np.minimum(rgb[...,2],np.maximum(rgb[...,0],rgb[...,1])+4);inn=np.asarray(Image.fromarray(((al>.97)*255).astype("uint8")).filter(ImageFilter.MinFilter(7)))/255.
    w=blur(inn)+1e-4;ib=blur(inn*rgb[...,2])/w;mx=np.maximum(rgb[...,0],rgb[...,1]);im_=blur(inn*mx)/w;e=(al>0)&(inn<.5)&(w>.02);rgb[...,2]=np.where(e,np.minimum(rgb[...,2],mx*np.clip(ib/np.maximum(im_,1),0,1)*1.3),rgb[...,2])
    return np.dstack([rgb,al*255])
YS=np.arange(-150,1130,.5)
def shape(tall):
    """頭身から、頭の大きさ h と、もとの y → 新しい y の対応 fy を決める"""
    lo,hi=0.,1.3
    for _ in range(30):
        s=(lo+hi)/2;h,l,t=1-.21*s,1+.29*s,1+.09*s;r=1+(t-1)*ss(YS,290,350)*(1-ss(YS,560,620))+(l-1)*ss(YS,590,660)*(1-ss(YS,930,1000))
        n=1+r[(YS>=CHIN)&(YS<SOLE)].sum()*.5/((CHIN-CROWN)*h);lo,hi=(s,hi) if n<tall else (lo,s)
    fy=np.cumsum(r)*.5;return h,fy-(np.interp(SOLE,YS,fy)-SOLE)
def point(x,y,tall=TALL):                                     # もとの絵の点（頭より下）が、560 の枠のどこへ来るか
    return np.array([300+(x-FEET)*Z,545+(np.interp(y,YS,shape(tall)[1])-SOLE)*Z])
_K=None
def frame(k,tall=TALL,z=Z,size=(W,H),at=(300,545)):
    """k＝0 コインを持つ手、1 開いた手。色に透明度を掛けた形で返す"""
    global _K
    if _K is None: _K=key(Image.open(SRC))
    c=_K[:,SHIFT[k]:SHIFT[k]+1000];o=np.dstack([c[...,:3]*c[...,3:]/255,c[...,3]]).astype("float32");h,fy=shape(tall)
    n=3;yy,xx=np.mgrid[0:size[1]*n,0:size[0]*n].astype("float32");sx=FEET+((xx+.5)/n-at[0])/z;sy=np.interp(SOLE+((yy+.5)/n-at[1])/z,fy,YS)      # 3倍の細かさで写してから縮める（じかに縮めると、線がギザギザになる）
    x,y=sx,sy
    for _ in range(6): q=(1/h-1)*(1-ss(y,262,322))*(1-ss(x,604,672));x,y=sx+(sx-478)*q,sy+(sy-292)*q      # 頭は首元を中心に縮める。右の手には、かからないようにする
    o=cv2.remap(o,x.astype("float32"),y.astype("float32"),cv2.INTER_CUBIC,borderValue=0).clip(0,255);return cv2.resize(o,size,interpolation=cv2.INTER_AREA)
def side(name,f,o,draw=("far","body","near")):
    """コマの体の向きを、ユノの立ち絵と同じ角度にそろえる（Tools/draw-stand/turn.py）。どこをどれだけずらすかは turn_cells.json。設定の無いコマは、そのまま返す。draw＝重ねる物（far＝奥の腕）"""
    w=SIDE.get(name,{}).get(str(f),{})
    if "move" not in w: return o
    r=np.asarray(_T.turned(png(o),w,draw)).astype("float32")[:,_T.PAD:-_T.PAD];return np.dstack([r[...,:3]*r[...,3:]/255,r[...,3]])
def png(o): a=np.maximum(o[...,3:],1e-3);return Image.fromarray(np.dstack([(o[...,:3]*255/a).clip(0,255),o[...,3]]).astype("uint8"),"RGBA")
if __name__=="__main__":
    ft=lambda s:ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf",s);N=[6.4,7,7.5,8,8.5,9];S=Image.new("RGB",(3*560,2*800),"#1f1b26");d=ImageDraw.Draw(S)
    for q,t in enumerate(N):
        h=shape(t)[1];full=SOLE-np.interp(62,YS,h);im=png(frame(0,t,640/full,(560,700),(300,690)));X,Y=q%3*560,q//3*800;S.paste(im,(X,Y+80),im)      # 見比べやすいように、背の高さをそろえる
        d.rectangle([X,Y,X+560,Y+62],fill="#2f2838" if q else "#5a5262");d.text((X+18,Y+12),f"{q}　{t:g}頭身" if q else f"届いた絵のまま（約{t:g}頭身）",font=ft(36),fill="#ffb84d" if q else "#ffffff")
    S.save(Path(__file__).resolve().parents[1]/"tall_options.jpg",quality=88)
