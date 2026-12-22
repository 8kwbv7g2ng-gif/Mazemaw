"""ユーザーから受け取った画像からキャラクターを切り抜き、characters/<id>.svg にする
使い方：python3 cutout.py [--h 高さ] 画像 id 名前 左 上 右 下 [id 名前 左 上 右 下 …]
--h は、1人だけの大きな画像のとき。キャラの高さ（260×380 の絵の中での値。ユノは 347）に合わせて縮める
要 pip install "rembg[cpu]" opencv-python-headless shapely"""
import sys, io, base64, pathlib
sys.dont_write_bytecode=True
import numpy as np, cv2
from PIL import Image
from rembg import new_session, remove
import paint
OUT=pathlib.Path(__file__).resolve().parent.parent/'characters'
S=[new_session(m) for m in('isnet-anime','isnet-general-use')]
K=260/535   # もとの札の幅を 260 に合わせる
def cut(im,box):
    c=im.crop(box);a,b=[np.asarray(remove(c,session=s,only_mask=True),np.float32)/255 for s in S]
    m=np.maximum(a,np.where(cv2.dilate((a>.5).astype(np.uint8),np.ones((61,61)))>0,b,0));m=np.clip((m-.42)/.38,0,1)
    # はなれた切れはしと、中の小さな穴を直す
    n,l,st,_=cv2.connectedComponentsWithStats((m>.3).astype(np.uint8));keep=st[:,4]>220;keep[0]=False;m*=cv2.dilate(keep[l].astype(np.uint8),np.ones((3,3)))
    n,l,st,_=cv2.connectedComponentsWithStats((m<.5).astype(np.uint8));
    for i in range(1,n):
        if st[i,4]<90:m[l==i]=1
    return np.dstack([np.asarray(c),(m*255).astype(np.uint8)])
def b64(p,q):
    f=io.BytesIO();p.save(f,'WEBP',quality=q,method=6,alpha_quality=90);return base64.b64encode(f.getvalue()).decode()
def svg(id,name,rgba):
    a=rgba[...,3];ys,xs=np.where(a>128);x0,x1,y1=xs.min(),xs.max()+1,ys.max()+1;y0=ys.min()
    rgba=rgba[max(0,y0-2):y1+2,max(0,x0-2):x1+2];h,w=rgba.shape[:2];W,H=w*K,h*K;X=130-W/2;Y=357-H
    Z=paint.Z;big=np.zeros((paint.Hh,paint.W,4),np.uint8);r=cv2.resize(rgba,(int(W*Z),int(H*Z)));px,py=int(X*Z),int(Y*Z);big[py:py+r.shape[0],px:px+r.shape[1]]=r
    s=paint.Paint.__new__(paint.Paint);s.id=id;fx=np.where((big[int(330*Z):,:,3]>128).any(0))[0]/Z;gx=(fx.min()+fx.max())/2
    bg=Image.fromarray(s.back(gx,(fx.max()-fx.min())/2+8,big)).resize((520,760),Image.LANCZOS)
    cs,_=cv2.findContours((big[...,3]>127).astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    d=''.join('M'+'L'.join(f'{x/Z:.1f} {y/Z:.1f}' for x,y in cv2.approxPolyDP(c,2.2,True)[:,0])+'Z' for c in cs if cv2.contourArea(c)>60)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 380" role="img" aria-label="{name}"><style>#{id}-clear:target,#{id}-sil:target~*{{display:none}}</style>'
      f'<image id="{id}-clear" width="260" height="380" href="data:image/webp;base64,{b64(bg,74)}"/><filter id="{id}-b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter><use href="#{id}-sil" style="fill:{paint.GLOW[id]}" opacity=".5" filter="url(#{id}-b)"/><path id="{id}-sil" fill-rule="evenodd" d="{d}"/>'
      f'<image x="{X:.1f}" y="{Y:.1f}" width="{W:.1f}" height="{H:.1f}" href="data:image/webp;base64,{b64(Image.fromarray(rgba),86)}"/></svg>')
if __name__=='__main__':
    a=sys.argv[1:];hh=None
    if a[0]=='--h':hh=float(a[1]);a=a[2:]
    im=Image.open(a[0]).convert('RGB');v=a[1:]
    for i in range(0,len(v),6):
        id,name=v[i:i+2];box=tuple(map(int,v[i+2:i+6]));p=im.crop(box)
        if hh:   # 1あたり3ピクセルになる大きさへ
            m=np.asarray(remove(p,session=S[0],only_mask=True));y=np.where((m>128).sum(1)>2)[0];s=hh*3/(y.max()-y.min()+1);p=p.resize((round(p.width*s),round(p.height*s)),Image.LANCZOS);K=1/3
        t=svg(id,name,cut(p,(0,0,*p.size)));(OUT/f'{id}.svg').write_text(t,encoding='utf-8');print(id,len(t))
