# Muse が描いた待機の1枚目（jack_idle_1.webp）から、背景を消し、コートの揺れを小さくする。腰から下を、足の形が同じで、すそが下がっている別のコマに差し替え、すその広がりを少しずつ変える
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[4];SRC=ROOT/"Tools/character-src"
im=Image.open(SRC/"jack_idle_1.webp").convert("RGB")
a=np.asarray(im).astype(float);bg=np.median(a[:16].reshape(-1,3),0);S=bg[2]-max(bg[0],bg[1])
k=np.clip((a[...,2]-np.maximum(a[...,0],a[...,1]))/S,0,1);al=np.clip((.80-k)/(.80-.14),0,1)
rgb=np.where(al[...,None]>.02,(a-bg*(1-al[...,None]))/np.maximum(al,.02)[...,None],0);rgb[...,2]=np.minimum(rgb[...,2],np.maximum(rgb[...,0],rgb[...,1])+4)
# ふちに残る青を消す：ふちの2画素ほどは、青さを、すぐ内側の色の割合に合わせる
inn=np.asarray(Image.fromarray(((al>.97)*255).astype("uint8")).filter(ImageFilter.MinFilter(7))).astype(float)/255
def bl(x,r=9):   # 箱形のぼかしを2回
    for _ in range(2):
        for ax in(0,1):
            c=np.cumsum(np.pad(x,[(r+1,r) if q==ax else (0,0) for q in(0,1)]),ax);n=x.shape[ax];t=np.take(c,range(2*r+1,2*r+1+n),ax)-np.take(c,range(0,n),ax);x=t/(2*r+1)
    return x
w=bl(inn)+1e-4;ib=bl(inn*rgb[...,2])/w;im_=bl(inn*np.maximum(rgb[...,0],rgb[...,1]))/w;edge=(al>0)&(inn<.5)&(w>.02)
lim=np.maximum(rgb[...,0],rgb[...,1])*np.clip(ib/np.maximum(im_,1),0,1)*1.3;rgb[...,2]=np.where(edge,np.minimum(rgb[...,2],lim),rgb[...,2])
C=np.dstack([np.clip(rgb,0,255),al*255]).astype("uint8")
K=C.astype(float);H,W=560,560;FY=545
X=[(97,373),(621,866),(1110,1372),(1577,1900),(53,398),(614,861),(979,1383),(1525,1866)];Y=[(32,533),(583,1094)]
def load(q):                                   # 560×520 の枠に、両足の中央の下を (300, 545) に合わせて置く
    a,b=X[q];y0,y1=Y[q//4];c=K[y0:y1,a:b];al=c[...,3];low=np.where((al[-56:]>128).any(0))[0];g=np.where(np.diff(low)>6)[0];f1,f2=low[:g[0]+1],low[g[-1]+1:]
    ox=round((f1.min()+f2.max())/2);oy=np.where((al[:,f1.min():f1.max()+1]>128).any(1))[0].max();o=np.zeros((H,W,4));x=300-ox;y=FY-oy
    o[max(0,y):y+c.shape[0],x:x+c.shape[1]]=c[max(0,-y):][:H-max(0,y)];return o
P=lambda c:np.dstack([c[...,:3]*c[...,3:]/255,c[...,3]])   # 透明をかけた色で比べる
def shift(c,dx,dy):
    o=np.zeros_like(c);h,w=c.shape[:2];o[max(0,dy):h+min(0,dy),max(0,dx):w+min(0,dx)]=c[max(0,-dy):h-max(0,dy),max(0,-dx):w-max(0,dx)];return o
def match(u,l):                                # 上半身 u を動かして、腰まわり（手・小物入れ・ベルト）を l に合わせる
    U,L=P(u),P(l)[275:350,260:400];return min((np.abs(U[275-dy:350-dy,260-dx:400-dx]-L).mean(),dx,dy) for dx in range(-24,25) for dy in range(-30,31))
def squash(c,d):                               # 腰（y=290）を d 画素下げる。足の裏は動かさず、間を少しだけ縮める
    y=np.arange(H,dtype=float);src=np.where(y>290+d,FY-(FY-y)*(FY-290)/(FY-290-d),y-d);i=np.clip(np.floor(src).astype(int),0,H-2);f=(src-i)[:,None,None];q=P(c);q=q[i]*(1-f)+q[i+1]*f;q[y>FY]=P(c)[y>FY]
    a=np.maximum(q[...,3:],1e-3);return np.dstack([q[...,:3]*255/a,q[...,3]])
def join(u,l,lo=276,hi=358,drop=None):                   # 一番目立たない切れ目をたどって、上 u と下 l をつなぐ
    d=np.abs(P(u)-P(l)).sum(-1)[lo:hi].T;D=d.copy();B=np.zeros(d.shape,int)
    for x in range(1,W):
        c=np.stack([np.pad(D[x-1],(s,s),constant_values=1e9)[s+k:s+k+d.shape[1]]+abs(k)*3 for s in (2,) for k in range(-2,3)]);B[x]=c.argmin(0)-2;D[x]+=c.min(0)
    y=int(D[-1].argmin());cut=np.zeros(W,int)
    for x in range(W-1,-1,-1): cut[x]=y+lo;y=int(np.clip(y+B[x][y],0,d.shape[1]-1))
    m=np.clip((np.arange(H)[:,None]-cut[None]+1.5)/3,0,1)[...,None]
    if drop:                                   # 体の傾きがちがう 7 番だけ：下の絵の手を上の手に重ね、手から下のコートを、なだらかにもとの位置へ戻す
        U,L=P(u),P(l);y0,y1,x0,x1=268,312,206,246;e,hx,hy=min((np.abs(U[y0:y1,x0:x1]-L[y0+b:y1+b,x0+a:x1+a]).mean(),a,b) for a in range(-14,15) for b in range(-6,34));print("  手のずれ",hx,hy,round(e,1))
        yy=np.arange(H,dtype=float);w=np.clip((440-yy)/(440-314),0,1);w=w*w*(3-2*w);sy=np.clip(yy+hy*w,0,H-2);x=np.arange(W);l2=np.zeros_like(L)
        for y in range(H):
            a=int(sy[y]);f=sy[y]-a;row=L[a]*(1-f)+L[a+1]*f
            for ch in range(4): l2[y,:,ch]=np.interp(x+hx*w[y],x,row[:,ch])
        bx=np.clip((262-x)/12,0,1)[None,:,None];mix=l2*bx+L*(1-bx);a=np.maximum(mix[...,3:],1e-3);l=np.dstack([mix[...,:3]*255/a,mix[...,3]])
        g=Image.new("L",(W,H));ImageDraw.Draw(g).polygon(drop,fill=255);k=Image.fromarray((((u[...,0]>u[...,1]+22)&(u[...,0]>120))*255).astype("uint8")).filter(ImageFilter.MaxFilter(3))
        z=((np.asarray(g)>0)&(np.asarray(k)==0)).astype(float);z=np.asarray(Image.fromarray((z*255).astype("uint8")).filter(ImageFilter.GaussianBlur(.7)))/255;m=np.maximum(m,z[...,None])
    pu,pl=P(u),P(l);o=pu*(1-m)+pl*m;a=np.maximum(o[...,3:],1e-3);return np.dstack([o[...,:3]*255/a,o[...,3]]),cut,d[np.arange(W),cut-lo].mean()
def flare(c,left,wave=0,ph=0):                             # すそだけを左右に広げる・狭める。足の左のふちは動かさず、下ほど、左ほど大きく動かす
    al=c[...,3]>128;leg=(c[...,0]>c[...,1]-4)&al                      # 茶色い足（緑でない所）
    y0,y1=340,510;e=np.full(H,-1.)
    for y in range(y0-10,y1+12):
        r=np.where(leg[y,225:330])[0];run=[x for x in r if leg[y,225+x:225+x+10].all()] if len(r) else [];e[y]=225+run[0] if run else np.nan
    v=np.flatnonzero(~np.isnan(e[y0-10:y1+12]))+y0-10;e=np.interp(np.arange(H),v,e[v]);e=np.convolve(np.pad(e,12,mode="edge"),np.ones(25)/25,"valid")-3
    xs=np.where(al[y0:y1].any(0))[0].min();yh=np.where(al[y0:y1,xs:xs+6].any(1))[0].mean()+y0;s=(e[int(yh)]-left)/(e[int(yh)]-xs);o=P(c);q=o.copy();x=np.arange(W)
    for y in range(y0,H):
        u=min(1,(y-y0)/(yh-y0))**1.2;k=1+(s-1)*u+wave*np.sin(ph+3.2*u)*u
        if y>yh+45: k=1+(k-1)*max(0,1-(y-yh-45)/40)
        sx=np.where(x<e[y],e[y]-(e[y]-x)/k,x)
        for ch in range(4): q[y,:,ch]=np.interp(sx,x,o[y,:,ch])
    a=np.maximum(q[...,3:],1e-3);return np.dstack([q[...,:3]*255/a,q[...,3]]),round(s,2)
if __name__=="__main__":
    F=[load(q) for q in range(8)];ext=lambda c:int(np.where((c[...,3]>128).any(0))[0].min())-300
    # 番号：（下半身のもと、腰を下げる量、すその左端、波の大きさ、波の進み）。すその左端は 1→8 でゆっくり行って戻る
    PLAN={4:(3,0,-180,.05,3.6),5:(3,10,-186,.07,2.4),6:(0,17,-184,.07,1.2),7:(0,0,-170,.05,.2)};R=list(F);print("もとの左端",[ext(c) for c in F])
    for q,(s,d,left,wv,ph) in PLAN.items():
        l=squash(F[s],d) if d else F[s];e,dx,dy=match(F[q],l);c,cut,sd=join(shift(F[q],dx,dy),l,drop=[(176,286),(208,280),(222,296),(233,307),(241,309),(233,328),(176,328)] if q==6 else None);c,k=flare(c,300+left,wv,ph);R[q]=c
        print(q+1,f"下は{s+1}番、上を({dx},{dy})、腰の差{e:.1f}、切れ目の差{sd:.1f}、広げる{k}→左端",ext(c),"頭の上",int(np.where((c[...,3]>128).any(1))[0].min()))
    out=[]
    for c in R:                                # 小さなごみを消す（体とつながっていない点）
        m=c[...,3]>40;keep=np.zeros_like(m);st=[(300,300)];keep[300,300]=True
        while st:
            y,x=st.pop()
            for v,u in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if 0<=v<H and 0<=u<W and m[v,u] and not keep[v,u]: keep[v,u]=True;st.append((v,u))
        near=np.asarray(Image.fromarray((keep*255).astype("uint8")).filter(ImageFilter.MaxFilter(5)))>0;c=c.copy();c[...,3]*=near;out.append(Image.fromarray(np.clip(c,0,255).astype("uint8"),"RGBA"))
    s=Image.new("RGBA",(4*W,2*H));blue=Image.new("RGB",(2000,1125),(0,0,255))   # 1つ目＝ゲームに入れる元（透明）、2つ目＝次の依頼に付ける見本（青い背景、もとの並び）
    for q,i in enumerate(out): s.paste(i,(q%4*W,q//4*H));blue.paste(i,(q%4*500+250-300,(533 if q<4 else 1094)-2-FY),i)
    s.save(SRC/"jack_idle_1_coat.webp",quality=95,method=6);blue.save(ROOT/"Tools/pose-guides/jack-moves/finished_idle.jpg",quality=94)
