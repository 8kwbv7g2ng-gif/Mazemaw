# ノアの絵を、AIらしさを減らして背景になじませる見本5つ（ユーザーは1番「光だけ合わせる」を選んだ。ゲームの中では src/client/relight.ts が同じ光を当てる）。opencv・numpy・Pillow が要る
# 2027-01-02：読み込んでいる tools/make-frame-art.py は片づけた。動かすときは git show 0163738:tools/make-frame-art.py で取り出す
import sys,numpy as np,cv2
import importlib.util as U
from PIL import Image,ImageDraw,ImageFont
import os; D=os.path.dirname(os.path.abspath(__file__))+"/"      # 背景は bg1〜3.webp の名前でここに置く（別ブランチ claude/nice-rubin-5mcbkw の src/client/art/bg_floor*_lit.webp）
s=U.spec_from_file_location("m",os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../../tools/make-frame-art.py")); m=U.module_from_spec(s); s.loader.exec_module(m)
G=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
sm=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
def load():
    im=Image.open(os.path.join(D,"../../character-src/noa/stand.webp")).convert("RGB"); im=im.resize((1400,round(1400*im.height/im.width)),Image.LANCZOS)
    rgb,al=m.key(im); al=al*m.biggest(al>.5); ys,xs=np.where(al>.02); p=24
    y0,y1,x0,x1=max(ys.min()-p,0),ys.max()+p,max(xs.min()-p,0),xs.max()+p
    al=np.pad(al,p)[y0+p-0:y1+p,x0+p:x1+p]; rgb=np.pad(rgb,((p,p),(p,p),(0,0)))[y0+p:y1+p,x0+p:x1+p]
    al=al.astype(np.float32); rgb=(rgb/255).clip(0,1).astype(np.float32)
    # ふちの外側へ色をのばす（ぼかしで黒がにじまないように）
    w=al>.95; f=np.where(w[...,None],rgb,0); q=w.astype(np.float32)
    for r in(2,5,12,30):
        n=G(f,r)/np.maximum(G(q,r),1e-4)[...,None]; f=np.where((q>.5)[...,None],f,n); q=np.maximum(q,(G(q,r)>.02).astype(np.float32))
    return np.where(w[...,None],rgb,f),al
def kuwahara(a,r):
    """細かい傷やつぶつぶを消し、筆で置いたような面にまとめる"""
    best=None; bv=None
    for i in range(8):
        t=i*np.pi/4; n=2*r+1; yy,xx=np.mgrid[-r:r+1,-r:r+1]; ang=np.arctan2(yy,xx); d=np.abs(np.arctan2(np.sin(ang-t),np.cos(ang-t)))
        k=((d<=np.pi/8*1.35)&(np.hypot(xx,yy)<=r+.3)).astype(np.float32); k[r,r]=1; k/=k.sum()
        mu=cv2.filter2D(a,-1,k); v=(cv2.filter2D(a*a,-1,k)-mu*mu).sum(2).clip(1e-6); w=v**-4
        best=mu*w[...,None] if best is None else best+mu*w[...,None]; bv=w if bv is None else bv+w
    return best/bv[...,None]
lum=lambda a:a@np.array([.3,.59,.11],np.float32)
def steps(a,edges,vals,soft):
    """明るさを数段にまとめる（影の形をはっきりさせる）"""
    l=lum(a); o=np.full_like(l,vals[0])
    for e,p,v in zip(edges,vals,vals[1:]): o+= (v-p)*sm(e-soft,e+soft,l)
    return a*(o/np.maximum(l,.02))[...,None],o
def lines(a,al,s,lo,hi):
    """絵の中の線（暗いすじ）と形の境目を取り出す"""
    l=lum(a); g=G(l,s)-G(l,s*2.2); return sm(lo,hi,-g)*al
def crease(a,al,r,s,lo,hi,small):
    """よろいの継ぎ目の線。まわりより急に暗い所を線にし、小さな傷は捨てる"""
    q=np.where((al>.5)[...,None],a,.5).astype(np.float32); l=lum(kuwahara(q,r)); n=G(al,s); e=sm(lo,hi,1-l/np.maximum(G(l*al,s)/np.maximum(n,.05),.02))*al
    k,lab,st,_=cv2.connectedComponentsWithStats((e>.35).astype(np.uint8),connectivity=8); keep=np.zeros(k,np.float32); keep[1:]=st[1:,4]>=small
    return e*cv2.dilate(keep[lab],np.ones((3,3)))
def eyes(b,a,al):
    """目の光は残す"""
    H,W=al.shape; g=(a[...,2]>.62)&(a[...,1]>.55)&(a[...,0]<a[...,2]-.05); m=np.zeros_like(al); m[int(H*.08):int(H*.24),int(W*.56):int(W*.74)]=1; k=G(g*m,1.2).clip(0,1); return b*(1-k[...,None])+a*k[...,None]
def outline(al,w): return sm(.1,.6,cv2.dilate(al,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*w+1,2*w+1))))
def noise(sh,sx,sy,seed,ang=0):
    r=np.random.default_rng(seed).random((sh[0]*2,sh[1]*2)).astype(np.float32); r=cv2.GaussianBlur(r,(0,0),sigmaX=sx,sigmaY=sy)
    M=cv2.getRotationMatrix2D((sh[1],sh[0]),ang,1); r=cv2.warpAffine(r,M,(sh[1]*2,sh[0]*2),borderMode=cv2.BORDER_REFLECT)[sh[0]//2:sh[0]//2+sh[0],sh[1]//2:sh[1]//2+sh[1]]; return (r-r.mean())/r.std()
INK=np.array([.055,.05,.07],np.float32)
def sat(a,k): l=lum(a)[...,None]; return l+(a-l)*k
def style(n,a,al):
    if n==0: return a,al
    if n==1: return a,al
    if n==2:                                   # 筆の面
        b=kuwahara(kuwahara(a,5),4); b=b*.9+a*.1; e=lines(a,al,1.6,.03,.09); b=b*(1-e*.55)[...,None]; return sat(b,.9),al
    if n==3:                                   # ペン画に淡い色
        b=kuwahara(kuwahara(a,6),5); b,o=steps(b,[.13,.25,.40],[.15,.30,.46,.64],.03); b=sat(b,.72)*.93+.05
        l=G(lum(kuwahara(a,5)),2); H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]; wob=noise(al.shape,30,30,3)*1.6
        h1=sm(.25,.75,np.sin((xx+yy*.9+wob)*2*np.pi/8.5)*.5+.5); h2=sm(.3,.8,np.sin((xx-yy*.8+wob)*2*np.pi/9.5)*.5+.5)
        ink=np.maximum(h1*sm(.19,.11,l)*.7,h2*sm(.10,.06,l)*.7); e=np.maximum(crease(a,al,2,7,.24,.42,26),ink*.85); O=outline(al,3); inside=sm(.4,.9,cv2.erode(al,np.ones((3,3))))
        b=b*(1-e[...,None]*.92)+INK*e[...,None]*.92; return b*inside[...,None]+INK*(1-inside[...,None]),O
    if n==4:                                   # 太い線とベタ塗り
        b=kuwahara(kuwahara(kuwahara(a,8),7),5); b=np.dstack([G(b[...,i],2.2) for i in range(3)]); b,o=steps(b,[.17,.34],[.16,.31,.50],.02); b=sat(b,.9)
        e=sm(.2,.6,G(crease(a,al,3,9,.24,.36,90),1.3)); O=outline(al,4); inside=sm(.4,.9,cv2.erode(al,np.ones((3,3))))
        b=b*(1-e[...,None])+INK*e[...,None]; return b*inside[...,None]+INK*(1-inside[...,None]),O
    if n==5:                                   # 背景と同じ筆あと
        b=kuwahara(kuwahara(a,5),4); st=noise(al.shape,11,1.5,5,-28)*(.45+.55*sm(-.4,.8,noise(al.shape,26,26,21))); st2=noise(al.shape,10,1.3,9,38)*(.35+.65*sm(-.2,.9,noise(al.shape,24,24,22))); l=lum(b)
        b=b*(1+.10*st+.045*st2)[...,None]; mark=sm(1.5,2.3,st)*sm(.12,.35,l); b=b+mark[...,None]*.10; dark=sm(1.6,2.4,st2); b=b*(1-.4*dark)[...,None]
        e=lines(a,al,1.6,.022,.065); O=outline(al,2); inside=sm(.4,.9,cv2.erode(al,np.ones((3,3)))); b=sat(b,.82)*(1-e*.75)[...,None]
        return b*inside[...,None]+INK*(1-inside[...,None]),O
FLOOR={1:dict(amb=(.80,.80,.84),back=(.62,.74,.78),torch=(1.0,.62,.30),ground=(.30,.31,.25),dark=(.045,.045,.055)),2:dict(amb=(.88,.80,.66),back=(.45,.80,.70),torch=(1.0,.66,.34),ground=(.30,.22,.15),dark=(.05,.04,.035)),3:dict(amb=(.84,.66,.88),back=(.95,.42,.66),torch=(1.0,.66,.40),ground=(.34,.18,.38),dark=(.06,.035,.075))}
def light(a,al,f):
    """背景の光を当てる：全体の色・奥からの逆光・左のたいまつ・床の照り返し"""
    F={k:np.array(v,np.float32) for k,v in FLOOR[f].items()}; H,W=al.shape; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); y=yy/H
    def rim(dx,dy,s): b=G(al,s); M=np.float32([[1,0,-dx],[0,1,-dy]]); return (al-cv2.warpAffine(b,M,(W,H))).clip(0,1)*al
    b=sat(a,.80)*F["amb"]; b=b*(1.06-.38*sm(.45,1,y))[...,None]
    b=b+F["dark"]*(1-b)*.7
    l=lum(a)[...,None]
    b=b+F["back"]*(rim(-7,5,5)*.55*sm(1,.8,y))[...,None]*(.35+l)            # 右上＝奥の光
    b=b+F["torch"]*(rim(8,1,6)*.55*(1-.5*y))[...,None]*(.3+l)     # 左＝たいまつ
    b=b+F["ground"]*(sm(.75,1,y)*.05)[...,None]
    return b.clip(0,1),al
def lit(n,a,al,f): b,o=style(n,a,al); c,o=light(b,o,f); return eyes(c,a,al),o
def place(f,items,cols,labels):
    font=ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf",28)
    bg=Image.open(D+f"bg{f}.webp").convert("RGB").resize((1600,900),Image.LANCZOS); tiles=[]
    for (a,al),t in zip(items,labels):
        c=bg.copy(); h=400; k=h/a.shape[0]; w=round(a.shape[1]*k); A=Image.fromarray((np.dstack([a,al])*255).clip(0,255).astype(np.uint8),"RGBA").resize((w,h),Image.LANCZOS); x,yb=300-w//2+30,430
        sh=Image.new("L",c.size,0); d=ImageDraw.Draw(sh); d.ellipse((x+60,yb-30,x+w-10,yb+6),fill=150); sh=sh.filter(__import__("PIL.ImageFilter",fromlist=["x"]).GaussianBlur(7)); c.paste((8,8,12),(0,0),sh)
        c.paste(A,(x,yb-h),A); c=c.crop((60,0,620,480)); d=ImageDraw.Draw(c); d.rectangle((0,0,560,44),fill=(15,13,20)); d.text((12,4),t,font=font,fill=(255,235,200)); tiles.append(c)
    R=(len(tiles)+cols-1)//cols; S=Image.new("RGB",(560*cols,480*R))
    for i,t in enumerate(tiles): S.paste(t,(i%cols*560,i//cols*480))
    return S
if __name__=="__main__":
    a,al=load(); L=["1 光だけ合わせる","2 筆の塗り","3 ペン画に淡い色","4 太い線とベタ塗り","5 背景と同じ筆あと"]
    ST={n:style(n,a,al) for n in range(1,6)}
    def one(n,f): b,o=ST[n]; c,o=light(b,o,f); return eyes(c,a,al),o
    place(1,[(a,al)]+[one(n,1) for n in range(1,6)],2,["今のまま"]+L).save(D+"cmp.png")
    R=[place(f,[(a,al)]+[one(n,f) for n in(2,3,5)],4,["今のまま",L[1],L[2],L[4]]) for f in(1,2,3)]
    Z=Image.new("RGB",(R[0].width,480*3)); [Z.paste(x,(0,480*i)) for i,x in enumerate(R)]; Z.save(D+"floors.png")
