"""受け取った画像の3人（キリ・ノア・ヴィオ）と、Design が描いたジャックを、ユノの絵のなめらかさに寄せる
　ざらつきを落として縮める → イラスト向けの高画質化で描線を引き直す → 目を描き直す → 明るさを合わせる → 切り抜く
使い方：python3 refine.py モデルのフォルダ 4人の一覧の画像 [id…]
モデル：Real-ESRGAN（BSD-3-Clause）の realesrgan-x4plus-anime（ncnn 版）。要 pip install ncnn "rembg[cpu]" opencv-python-headless"""
import sys, subprocess, pathlib
sys.dont_write_bytecode=True
import ncnn, numpy as np, cv2
from PIL import Image
M=sys.argv[1].rstrip('/')+'/'
N={}
def net(n):
    if n not in N:
        x=ncnn.Net();x.opt.num_threads=2;x.opt.use_fp16_packed=False;x.opt.use_fp16_storage=False;x.opt.use_fp16_arithmetic=False;x.load_param(M+n+'.param');x.load_model(M+n+'.bin');N[n]=x
    return N[n]
def up(img,name='realesrgan-x4plus-anime',tile=160,pad=12):
    """RGB uint8 → 4倍"""
    h,w=img.shape[:2];o=np.zeros((h*4,w*4,3),np.uint8);x=net(name);p=np.pad(img,((pad,pad),(pad,pad),(0,0)),'reflect')
    for y in range(0,h,tile):
        for q in range(0,w,tile):
            b,c=min(tile,h-y),min(tile,w-q);t=p[y:y+b+2*pad,q:q+c+2*pad].astype(np.float32).transpose(2,0,1)/255
            buf=np.ascontiguousarray(t);mat=ncnn.Mat(buf);e=x.create_extractor();e.input('data',mat);r,m=e.extract('output');z=np.array(m).transpose(1,2,0)
            o[y*4:(y+b)*4,q*4:(q+c)*4]=(np.clip(z[pad*4:(pad+b)*4,pad*4:(pad+c)*4],0,1)*255).astype(np.uint8)
    return o
def patch(I,box,fn,s=6):
    """I=3倍の絵。box=元の座標。6倍に広げて描き、戻す"""
    x,y,X,Y=[v*3 for v in box];r=cv2.resize(I[y:Y,x:X],None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC).astype(np.float32);k=3*s
    q=lambda *p:np.round((np.array(p,np.float32)-(box[0],box[1]))*k).astype(np.int32)
    def fill(m,c,a=1):r[:]=r*(1-m[...,None]*a)+np.array(c,np.float32)*m[...,None]*a
    def poly(p,c,a=1,b=.15):
        m=np.zeros(r.shape[:2],np.uint8);cv2.fillPoly(m,[p if isinstance(p,np.ndarray) else q(*p)],255);fill(cv2.GaussianBlur(m,(0,0),b*k+.5).astype(np.float32)/255,c,a)
    def el(cx,cy,rx,ry,c,a=1,b=.1,w=0,clip=None):
        m=np.zeros(r.shape[:2],np.uint8);cv2.ellipse(m,tuple(int(v) for v in q((cx,cy))[0]),(int(rx*k),int(ry*k)),0,0,360,255,-1 if not w else max(1,int(w*k)));m=cv2.GaussianBlur(m,(0,0),b*k+.5).astype(np.float32)/255
        if clip is not None:n=np.zeros(r.shape[:2],np.uint8);cv2.fillPoly(n,[clip],255);m*=n/255.
        fill(m,c,a)
    def curve(p,w0,w1,c,a=1):   # 入り抜きのある線
        p=np.array(p,np.float32);n=60;t=np.linspace(0,1,n);d=np.linspace(0,1,len(p));f=np.polyfit(d,p,min(len(p)-1,3)) ;P=np.stack([np.polyval(f[:,i],t) for i in(0,1)],1)
        g=np.gradient(P,axis=0);g/=np.linalg.norm(g,axis=1)[:,None]+1e-6;N=np.stack([-g[:,1],g[:,0]],1);w=(w0+(w1-w0)*np.sin(np.pi*np.minimum(1,t*1.05))**.8)[:,None]/2;poly(q(*np.concatenate([P+N*w,(P-N*w)[::-1]])),c,a,.08)
    fn(poly,el,curve,q);o=cv2.resize(r,(X-x,Y-y),interpolation=cv2.INTER_AREA);I[y:Y,x:X]=np.clip(o,0,255)
D=(22,16,22)
def eye(poly,el,curve,q,sh,lid,cx,cy,r,iris):
    c=q(*sh);poly(c,(238,236,236),1,.12);el(cx,cy,r,r*1.12,[v*.4 for v in iris],1,.1,0,c);el(cx,cy+r*.15,r*.8,r*.9,iris,1,.12,0,c);el(cx,cy+r*.5,r*.55,r*.45,[min(255,v*1.5+30) for v in iris],.8,.2,0,c);el(cx,cy,r*.42,r*.5,(12,12,22),1,.08,0,c);el(cx+r*.35,cy-r*.45,r*.26,r*.26,(255,255,255),1,.05);curve(lid,.3,1.25,D)
def kiri(I):
    def f(poly,el,curve,q):eye(poly,el,curve,q,[(380.8,270),(385,269),(391,268.6),(395,269.2),(391.5,273.4),(386.4,274.2),(382.8,273)],[(379.8,269.4),(385,268.2),(391,267.8),(396,269)],387.2,271.1,2.6,(62,98,132))
    patch(I,(372,258,404,284),f)
def noa(I):
    m=np.zeros(I.shape[:2],np.uint8);cv2.fillPoly(m,[(np.array([(263.5,106.5),(271.5,106.5),(270.5,118),(264.5,118)])*3).astype(np.int32)],255);I[:]=cv2.inpaint(I,m,7,cv2.INPAINT_TELEA)
def vio(I):
    sk=np.median(I[168*3:173*3,257*3:264*3].reshape(-1,3),0);sk2=sk*.97
    def f(poly,el,curve,q):
        el(262.6,158.2,10.2,9.2,sk2,1,.9);el(287,159.8,6.4,8.6,sk*.9,1,.7)
        poly([(251,150),(273,150),(273,154),(262,152.6),(252,155)],sk*.72,.6,1.1)
        eye(poly,el,curve,q,[(255.6,159.4),(258.6,156.6),(263,155.6),(267.4,156.6),(269.8,159.2),(266,161.5),(259.6,161.7)],[(254.6,159.8),(258.6,156),(264.4,155),(270.8,158.8)],263.6,158.2,3.0,(96,126,150))
        eye(poly,el,curve,q,[(282.8,160.6),(285,158.2),(288,157.4),(291,158.6),(292,160.8),(289,162.7),(285,162.7)],[(282,161),(285,157.7),(289,157),(292.8,160.2)],287.8,160,2.7,(96,126,150))
        curve([(257,162.6),(263,163.4),(268.4,161.8)],.1,.45,sk*.45);curve([(284.6,163.6),(288,164.4),(291,163.4)],.1,.4,sk*.45)
        for cx,cy,rx,ry in((262.6,158.6,10.4,9.4),(287,159.8,6.6,8.8)):el(cx,cy,rx,ry,(26,20,20),1,.05,1.25);el(cx,cy-.15,rx,ry,(196,158,92),.95,.05,.5);el(cx-rx*.4,cy-ry*.45,rx*.32,ry*.16,(255,255,255),.28,.35)
        curve([(272.8,157.6),(276.6,156.2),(280.6,157.8)],1,1.3,(26,20,20));curve([(272.8,157.4),(276.6,156),(280.6,157.6)],.3,.5,(196,158,92))
    patch(I,(246,144,300,174),f)
def jack(I):
    def f(poly,el,curve,q):
        g=(96,128,66);eye(poly,el,curve,q,[(228.6,150),(232.4,146),(237.6,144.8),(243,146.2),(245.6,149.6),(240.6,152.4),(233,152.6)],[(227.2,150.6),(232,145.6),(238.4,144),(246.8,149)],238.8,148.4,3.7,g)
        eye(poly,el,curve,q,[(255.4,149.2),(258.4,145.6),(262.6,144.6),(266.4,146.2),(267.6,149),(264,151.8),(258.6,151.6)],[(254.4,149.6),(258.4,144.9),(263,143.8),(268.6,148)],262,147.9,3.3,g)
        curve([(226.6,142.4),(235,139.8),(247,143.2)],.9,3.3,(58,32,18));curve([(253.6,142.8),(260,139.4),(268.6,139.8)],1,3,(58,32,18))
        curve([(232,154.4),(238,155.2),(243,153.8)],.1,.5,(160,98,74));curve([(258,153.6),(262,154),(265.6,153)],.1,.4,(160,98,74))
        curve([(258.4,153),(260.8,158.4),(263.4,163.6),(262.6,166),(257.6,166.6)],.2,.95,(118,62,44),.9)
    patch(I,(222,132,274,172),f)
FX=dict(kiri=kiri,noa=noa,vio=vio,jack=jack)
FACE=dict(jack=(208,122,280,196),kiri=(330,232,408,292),noa=(248,92,315,170),vio=(236,136,312,200))
def merge(k,a,b,gm=.90):
    b=b.astype(np.float32);FX[k](a)
    x,y,X,Y=[v*3 for v in FACE[k]];m=np.zeros(b.shape[:2],np.float32);m[y:Y,x:X]=1;m=cv2.GaussianBlur(m,(0,0),14)[...,None];o=b*(1-m)+a*m
    # 縁や面に散った小さな光の点を消す
    g=o.max(2);op=cv2.morphologyEx(o.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)));t=((g-op.max(2))>45).astype(np.uint8);n,l,s,_=cv2.connectedComponentsWithStats(t)
    big=(s[:,4]<110)&(np.maximum(s[:,2],s[:,3])<22);big[0]=False;w=cv2.GaussianBlur(cv2.dilate(big[l].astype(np.uint8),np.ones((5,5))).astype(np.float32),(0,0),1.2)[...,None]*(1-m);
    if k=='vio':w[:140*3,215*3:345*3]=0
    o=o*(1-w)+op*w
    # ユノの明るさに寄せる：暗部を少し起こす
    v=np.clip(o/255,0,1)**gm;L=v.mean(2,keepdims=True);v=L+(v-L)*1.06;return np.clip(v*255,0,255).astype(np.uint8)

BOX=dict(kiri=(50,2,582,748),noa=(616,2,1151,748),vio=(50,1050,582,1820));NAME=dict(kiri='キリ',noa='ノア',vio='ヴィオ',jack='ジャック')
def redraw(c,k):
    """c=RGB。3倍の絵を2つ返す：そのまま拡大（顔用）と、ざらつきを捨てた版"""
    W,H=c.shape[1]*3,c.shape[0]*3;p=cv2.bilateralFilter(cv2.bilateralFilter(c,0,28,3),0,28,3);d=cv2.resize(p,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
    return cv2.resize(up(c),(W,H),interpolation=cv2.INTER_AREA),cv2.resize(up(d),(W,H),interpolation=cv2.INTER_CUBIC)
if __name__=='__main__':
    import cutout
    cutout.K=1/3
    for k in sys.argv[3:] or list(NAME):
        if k=='jack':
            subprocess.run([sys.executable,'jack_paint.py','/tmp/jack.png'],check=True);i=cv2.imread('/tmp/jack.png',-1)[...,[2,1,0,3]];i=cv2.resize(i,(520,760),interpolation=cv2.INTER_AREA);al=i[...,3:].astype(np.float32)/255
            c=(i[...,:3]*al+np.array([16,26,16])*(1-al)).astype(np.uint8);o=merge(k,*redraw(c,.7),1.0);o=cv2.resize(o,(780,1140),interpolation=cv2.INTER_AREA)
            a=cv2.resize(cv2.imread('/tmp/jack.png',-1)[...,3],(780,1140),interpolation=cv2.INTER_AREA).astype(np.float32);a=np.clip((cv2.GaussianBlur(a,(0,0),1.1)-120)/90,0,1);r=np.dstack([o,(a*255).astype(np.uint8)])
        else:
            x,y,X,Y=BOX[k];c=np.asarray(Image.open(sys.argv[2]).convert('RGB'))[y:Y,x:X];o=merge(k,*redraw(c,.62));z=260/535;o=cv2.resize(o,(round((X-x)*3*z),round((Y-y)*3*z)),interpolation=cv2.INTER_AREA);r=cutout.cut(Image.fromarray(o),(0,0,o.shape[1],o.shape[0]));m=cutout.cut(Image.fromarray(c),(0,0,X-x,Y-y))[...,3];m=cv2.GaussianBlur(cv2.dilate(cv2.resize(m,(o.shape[1],o.shape[0]),interpolation=cv2.INTER_CUBIC),np.ones((3,3))),(0,0),.8);r[...,3]=np.minimum(r[...,3],m)
        t=cutout.svg(k,NAME[k],r);(cutout.OUT/f'{k}.svg').write_text(t,encoding='utf-8');print(k,len(t),flush=True)
