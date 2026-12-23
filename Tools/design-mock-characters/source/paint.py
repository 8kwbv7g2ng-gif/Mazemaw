"""chars.py の形に、光を計算して塗る。形ごとに丸み・しわ・材質を付け、後ろからの光で縁を光らせる"""
import math, base64, io, numpy as np, cv2
from PIL import Image
from ink import *
import ink
Z=4; W,Hh=260*Z,380*Z
hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)
# 元の色 → (新しい色, 材質)。'@色' は首から下だけに使う
PAL=dict(
kiri={'#3a3a45':('#20273a','cloth'),'#50515f':('#1c2233','cloth'),'#9a9c9b':('#283147','wrap'),'#e0913a':('#7d572b','leather'),'#c9ccc6':('#6b7690','metal'),'#8a5f3c':('#5c3c22','leather'),'#e3b98f':('#dba27a','skin'),'#2b2a33':('#1a2032','hair')},
noa={'#5b84a8':('#2f5f9e','metal'),'#48698a':('#264d80','metal'),'#e3bd58':('#9a6d30','brass'),'#d9a679':('#d69c70','skin'),'@#d9a679':('#6e4a30','leather'),'#5a3d2b':('#6a3f24','hair'),'#3d4452':('#3b2a20','cloth'),'#8a5f3c':('#5e3d24','leather'),'#c9a24a':('#b5873a','brass'),'#c9ccc6':('#b0863f','brass')},
vio={'#414b8c':('#1e2a49','cloth'),'#5d68ab':('#26355c','cloth'),'#d8694c':('#a3211f','feather'),'#ecc6a2':('#e2b08a','skin'),'#8d7b66':('#231f2b','hair'),'#ddc48f':('#c9b184','paper'),'#34343f':('#262833','cloth'),'#8a5f3c':('#33302f','leather'),'#ead8ab':('#d3bd8c','paper'),'#f3ecda':('#2a3a6a','cloth'),'#c9ccc6':('#b98d3c','brass'),'#b99a55':('#c39a48','brass'),'#b89a62':('#9a7f50','paper')},
yuno={'#f4eedf':('#e6dfd2','cloth'),'#f3ecda':('#ebe5d8','wrap'),'#5fa08f':('#2b5a8e','cloth'),'#dc8a8c':('#6d35bd','gem'),'#f0cba9':('#f0c3a0','skin'),'#a9744a':('#7d5232','hair'),'#8a5f3c':('#5f432c','leather'),'#a87a50':('#7a5232','leather'),'#7c9a78':('#4b6fa0','leather'),'#c9ccc6':('#b98d3c','brass'),'#d9d0b8':('#d8d0c0','cloth')},
jack={'#7f9e3a':('#2f5231','cloth'),'#5f7a2c':('#27442b','cloth'),'#b8436b':('#7b2239','cloth'),'#e0ab7e':('#dba279','skin'),'#c98a3c':('#8d5a2e','hair'),'#4a3b46':('#322b38','cloth'),'#8a5f3c':('#54371f','leather'),'#a87a50':('#76502e','leather'),'#6d4a30':('#3f2918','leather'),'#c9ccc6':('#c39a48','brass'),'#e8c763':('#d8a83e','brass'),'#c9a24a':('#c39a48','brass'),'#f3ecda':('#cfc3ab','cloth'),'#a08a4a':('#6b5a2e','cloth')})
GLOW=dict(kiri='#e0a048',noa='#6f9cff',vio='#e8ab4c',yuno='#58b8cf',jack='#9cc85a')
PANEL=dict(kiri='#1a1412',noa='#15142c',vio='#1a1310',yuno='#08222e',jack='#101a10')
MAT=dict( #   しわ 丸み つや  ひび 縁の線
 cloth=(1.75,24,0,.42,1.2),wrap=(1.5,18,0,.42,1.15),leather=(.9,13,.3,.4,1.15),metal=(.12,22,1.1,0,1.2),brass=(.2,9,.85,.1,1.1),skin=(.1,11,.12,0,.8),hair=(1.3,14,.35,.5,.95),paper=(.8,9,0,.3,1.05),feather=(1.6,8,.15,.6,1.0),gem=(.5,7,1.1,.1,1.1))
def fbm(rs,sx,sy,ang=0):
    """向きのあるむら。sx,sy=絵の単位での粒の大きさ"""
    D=int(math.hypot(W,Hh))+8;o=np.zeros((D,D),np.float32);a=1
    for k in range(3):
        w=max(4,int(D/Z/sx*2**k));h=max(4,int(D/Z/sy*2**k));w,h=min(w,D),min(h,D)
        o+=a*cv2.resize(rs.standard_normal((h,w)).astype(np.float32),(D,D),interpolation=cv2.INTER_CUBIC);a*=.5
    M=cv2.getRotationMatrix2D((D/2,D/2),ang,1);M[:,2]+=((W-D)/2,(Hh-D)/2)
    return cv2.GaussianBlur(cv2.warpAffine(o,M,(W,Hh),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT),(0,0),1.5)
def ramp(v,c,lo=.13,hi=1.55,add=26,cool=(4,7,18)):
    v=v[...,None];d=c*lo+np.array(cool,np.float32);m=c*.92;l=np.minimum(255,c*hi+add)
    return np.where(v<.5,d+(m-d)*(v*2),m+(l-m)*(v*2-1))
class Paint(Scene):
    def __init__(s,seed,id,wob=.8):
        super().__init__(seed,id);s.rs=np.random.RandomState(seed*7+1);s.C=np.zeros((Hh,W,3),np.float32);s.A=np.zeros((Hh,W),np.float32)
        s.fo=[fbm(s.rs,26,5.2,a) for a in range(0,180,30)];s.fi=[fbm(s.rs,11,2.3,a) for a in range(0,180,30)];s.n=fbm(s.rs,4,4);s.big=fbm(s.rs,60,60)
        # 筆を置いたような、面のかたまり
        yy,xx=np.mgrid[0:Hh,0:W].astype(np.float32);a,b=fbm(s.rs,9,9),fbm(s.rs,9,9)
        ix=((xx/Z+a*3.4+yy/Z*.5)/9.5).astype(int)%64;iy=((yy/Z+b*3.4)/7).astype(int)%64;T=s.rs.uniform(-1,1,(64,64,2)).astype(np.float32);s.fc=cv2.GaussianBlur(T[iy,ix],(0,0),1.3)
        s.st=cv2.GaussianBlur(s.rs.standard_normal((256,1024)).astype(np.float32),(0,0),sigmaX=2.2,sigmaY=16);s.st/=s.st.std()
        s.pal=PAL[id];s.lid=False;s.sk=np.zeros((Hh,W),np.float32);s.li=np.array([.52,-.62,.59],np.float32)
    def look(s,raw):
        if raw==INK:return INK,'cloth'
        if s.hs==1 and '@'+raw in s.pal:return s.pal['@'+raw]
        return s.pal.get(raw,(raw,'cloth'))
    def roi(s,g,pad=6):
        x0,y0,x1,y1=g.bounds;a=max(0,int((x0-pad)*Z));b=max(0,int((y0-pad)*Z));c=min(W,int((x1+pad)*Z)+1);d=min(Hh,int((y1+pad)*Z)+1);return a,b,c,d
    def mask(s,g,R):
        a,b,c,d=R;m=np.zeros((max(1,d-b),max(1,c-a)),np.uint8)
        for p in (g.geoms if hasattr(g,'geoms') else [g]):
            if p.geom_type!='Polygon' or p.is_empty:continue
            f=lambda r:np.round((np.array(r.coords)*Z-(a,b))*16).astype(np.int32)
            cv2.fillPoly(m,[f(p.exterior)]+[f(r) for r in p.interiors],255,cv2.LINE_AA,4)
        return m
    def over(s,R,m,c):
        a,b,x,y=R;m=m[...,None];s.C[b:y,a:x]=s.C[b:y,a:x]*(1-m)+c*m
    def shape(s,pts,fill,sh=6,lw=LW,sil=True,shc=None,parts=(),tear=0):
        pts=s.wobble(s.mp(pts));g=s.geom(pts);R=s.roi(g);a,b,x,y=R
        if x-a<3 or y-b<3:return s
        m8=s.mask(g,R);m=m8.astype(np.float32)/255;c,mat=s.look(fill);col=hx(c);s.last=(g,fill);s.lm=(R,m);s.lf=fill
        amp,rad,sp,crk,ew=MAT[mat];face=s.hs<1
        if face and mat!='hair':amp*=.6
        if mat in('cloth','wrap','leather','feather') and g.area>120:   # 布と革のふちを少し毛羽立たせる
            n=s.n[b:y,a:x];dx=cv2.GaussianBlur(n,(0,0),1.2)*Z*.42;yy,xx=np.mgrid[0:y-b,0:x-a].astype(np.float32)
            m=cv2.remap(m,xx+dx,yy+np.roll(dx,7,1),cv2.INTER_LINEAR);m8=(m*255).astype(np.uint8)
        if fill==INK:
            s.over(R,m,np.array([14,12,14],np.float32));s.A[b:y,a:x]=np.maximum(s.A[b:y,a:x],m);return s
        dt=cv2.distanceTransform((m8>127).astype(np.uint8),cv2.DIST_L2,5)/Z
        r=min(max(dt.max(),1),rad);t=np.clip(dt/r,0,1);h=r*np.sqrt(np.clip(1-(1-t)**2,0,1))*.95
        q=g.minimum_rotated_rectangle.exterior.coords;e=max(((q[1][0]-q[0][0],q[1][1]-q[0][1]),(q[2][0]-q[1][0],q[2][1]-q[1][1])),key=lambda v:math.hypot(*v))
        ax=(-math.degrees(math.atan2(e[1],e[0])))%180;along=mat in('hair','feather','metal') or g.area>5200
        ang=ax if along else ax+62;i=int(round((ang%180)/30))%6
        F=s.fo[i][b:y,a:x];f2=s.fi[i][b:y,a:x];f3=s.fi[(i+1)%6][b:y,a:x]
        if mat=='hair' and max(math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1]))<1.75*min(math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),math.hypot(q[2][0]-q[1][0],q[2][1]-q[1][1])):
            # 髪：つむじから流れる束
            u0,w0,u1,w1=g.bounds;yy,xx=np.mgrid[b:y,a:x].astype(np.float32);px=xx/Z-(u0*.5+u1*.5);py=yy/Z-(w0+(w1-w0)*.12);rr=np.hypot(px,py);th=np.arctan2(py,px)
            f2=cv2.remap(s.st,((th/math.pi+1)*400+rr*1.6).astype(np.float32),(rr*2.2+20).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)*.8;F=cv2.remap(s.st,((th/math.pi+1)*170+rr*.8).astype(np.float32),(rr*1.4+90).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)*.8;f3=f2+9
        k=np.clip(dt/3,0,1);h=h+amp*(F*.9+f2*.34)*k
        h=cv2.GaussianBlur(h,(0,0),1.6 if mat!='skin' else 3)
        gy,gx=np.gradient(h);nx,ny=-gx*Z*.62,-gy*Z*.62;nz=1/np.sqrt(nx*nx+ny*ny+1);nx*=nz;ny*=nz
        fk={'metal':.10,'brass':.12,'leather':.16,'cloth':.11,'wrap':.10,'skin':.05,'gem':.4,'paper':.1}.get(mat,.05);nx=nx+s.fc[b:y,a:x,0]*fk;ny=ny+s.fc[b:y,a:x,1]*fk
        L=s.li;d=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1)
        v=d*.98-.12+s.big[b:y,a:x]*.03+np.clip((np.arange(a,x)[None,:]/Z-126)/60,-1,1)*.07
        yy=np.arange(b,y)[:,None]/Hh;v=v*(1.06-.22*yy)
        if mat=='skin':v=v*.8+.22
        # なかば段になった塗り。境目はむらで崩す
        n4=s.n[b:y,a:x];st=5 if mat!='skin' else 4;qz=np.floor(v*st+n4*.22+f2*.12)/st+.5/st;qz=cv2.GaussianBlur(qz.astype(np.float32),(0,0),.8);pz=.24 if mat in('metal','brass') else .5;v=np.clip(v*(1-pz)+qz*pz,0,1)
        o=ramp(v,col,*(((.14,1.5,20) if col.mean()<150 else (.34,1.12,8)) if mat not in('metal','brass','gem') else (.1,1.6,40)),cool=(4,7,18) if mat!='skin' else (34,14,14))
        if sp:
            hh=np.clip(nx*.30+ny*-.52+nz*.80,0,1);S=np.clip((hh**(26 if mat!='hair' else 14)-.35)*1.7,0,1)*sp*(.35+.65*np.clip(f2*.6+n4*.35+.5,0,1))*(.8 if mat=='metal' else 1)
            o=o+S[...,None]*(np.array([205,222,250],np.float32) if mat in('metal','gem') else np.array([235,205,150],np.float32))*.62
        if mat in('metal','brass','leather'):   # 板のふちの照り
            bv=np.exp(-((dt-1.9)/.55)**2)*np.clip((nx*L[0]+ny*L[1])*1.9-.25,0,1);o=o+bv[...,None]*np.array([150,170,200] if mat=='metal' else [150,120,70],np.float32)*(.9 if mat!='leather' else .4)
        if crk:   # 細いしわ・ひびの線
            z=np.minimum(np.abs(f2),np.abs(f3+.25)*1.25);ln=np.clip(1.25-z/(.13 if mat!='hair' else .3),0,1)*np.clip(F*.8+.55,0,1)*np.clip(dt/1.4,0,1)
            ln=cv2.GaussianBlur(ln.astype(np.float32),(0,0),.9);o=o*(1-crk*ln[...,None]);lt=np.clip(1-np.abs(f2-.2)/.06,0,1)*np.clip(v*1.6-.55,0,1)*.24;o=o+lt[...,None]*(col*.6+50)
        w=ew*(.75+.35*np.clip(n4,-1,1.4))*(.72 if face else 1)*(1 if lw>=3 else .8)
        ed=np.clip((w-dt)*Z*.55+.3,0,1);o=o*(1-ed[...,None]*.93)+np.array([9,8,12],np.float32)*ed[...,None]*.93
        # 下の物へ落ちる影
        u=cv2.GaussianBlur(np.roll(np.roll(m,int(2.6*Z),0),-int(2.2*Z),1),(0,0),2.1*Z*(.5 if face else 1));s.C[b:y,a:x]*=(1-.62*u*(1-m)*(s.A[b:y,a:x]>.5))[...,None]
        s.over(R,m,np.clip(o,0,255));s.A[b:y,a:x]=np.maximum(s.A[b:y,a:x],m);s.sil.append(g)
        s.sk[b:y,a:x]=s.sk[b:y,a:x]*(1-m)+m*(mat=='skin' and face)
        return s
    def tone(s,g,k,blur=.8,clip=True):
        """直前の面の中だけ明るさを変える"""
        R,lm=s.lm;m=s.mask(g,R).astype(np.float32)/255;m=cv2.GaussianBlur(m,(0,0),blur*Z)*(lm if clip else 1);a,b,x,y=R
        kk=np.array([k*1.18,k*.94,k*.88] if s.hs<1 and k<1 and s.last[1] in s.pal and s.look(s.last[1])[1]=='skin' else [k]*3,np.float32);s.C[b:y,a:x]=np.clip(s.C[b:y,a:x]*(1+(kk-1)*m[...,None]),0,255)
    def shade(s,pts,c=None):
        if s.last[1]==INK:return s
        s.tone(s.geom(s.mp(pts)),.52 if s.hs<1 else .42,.55);return s
    def poly(s,g,c,al=1,blur=0):
        if g.is_empty:return
        R=s.roi(g,4);m=s.mask(g,R).astype(np.float32)/255
        if m.size<4:return
        if blur:m=cv2.GaussianBlur(m,(0,0),blur*Z)
        a,b,x,y=R;s.over(R,m*al*(s.A[b:y,a:x]>.4),hx(c) if isinstance(c,str) else c)
    def flat(s,pts,c):
        g=s.geom(s.mp(pts))
        if c in s.pal:c=s.look(c)[0]
        elif s.hs<1 and c!=INK:s.poly(g,c,.42,.45);return s
        s.poly(g,c,.9 if c==INK else .5,.25);return s
    def ink(s,pts,w=4,c=INK,taper=(.15,.15)):
        n=len(s.el);col0=c;mm=s.mp(pts);mx,my=[int(np.clip(sum(p[i] for p in mm)/len(mm)*Z,0,l-1)) for i,l in((0,W),(1,Hh))];sk=s.hs<1 and col0==INK and not s.lid and s.sk[my,mx]>.5;lw_=hx(s.look(s.last[1])[0]).mean()>150 and s.hs==1;super().ink(pts,w*(.62 if s.hs==1 else .5 if sk else .72),c,taper);p=s.el[n:];del s.el[n:]
        for e in p:
            d=e.split('d="')[1].split('"')[0];q=_abs(d)
            for z in q:
                if len(z)>2:
                    g=Polygon(z);g=g if g.is_valid else g.buffer(0);s.poly(g,('#3a1712' if sk else '#3b3644' if lw_ else '#0b0a0e') if col0==INK else (s.look(c)[0] if c in s.pal else c),.9 if col0==INK else (.85 if s.hs<1 and w>2.5 else .42))
        return s
    def fold(s,pts,w=3.4,side=1,k=2.6):
        pts=P(pts) if isinstance(pts,str) else pts
        if s.last[1]!=s.lf:return s.ink(pts,w*.8)
        q=s.mp(pts);g=s.geom2(q,w*1.5)
        s.tone(affinity.translate(g,-1.6*side,1.1),.42,.6);s.tone(affinity.translate(g,1.9*side,-1.2),1.5,.6);return s.ink(pts,w*.8)
    def geom2(s,q,w):
        c=[]
        for z in segs(q,False):c+=[bez(z,k/8) for k in range(8)]
        c.append(q[-1][:2]);return LineString(c).buffer(w/2,2)
    def stitch(s,pts,c='#d8b98a',w=1.5,dash=''):
        return s
    def dot(s,x,y,r,c=INK,ry=None):
        x,y=s.mp([(x,y,0)])[0][:2];s.poly(Point(x,y).buffer(r*s.hs,5),c if c not in s.pal else s.look(c)[0]);return s
    def rivet(s,x,y,r,c):
        x,y=s.mp([(x,y,0)])[0][:2];r*=s.hs;g=s.look(c)[0]
        s.poly(Point(x,y).buffer(r+.9,5),'#0b0a0e');s.poly(Point(x,y).buffer(r,5),dark(g,.75));s.poly(Point(x+r*.15,y-r*.2).buffer(r*.7,5),light(g,.15));s.poly(Point(x+r*.3,y-r*.35).buffer(r*.32,4),'#fff0cf');return s
    def wire(s,pts,w,c='#1a1614'):
        q=s.mp(pts);g=Polygon([p for z in segs(q,True) for p in [bez(z,k/8) for k in range(8)]]);w*=s.hs*.8
        s.poly(g,'#dfeaf2',.16);s.poly(g.exterior.buffer(w/2),c);s.poly(affinity.translate(g.exterior.buffer(w*.16),.15,-.25),'#d8b06a',.8);return s
    def finish(s,ground,dx,dy):
        gl=hx(GLOW[s.id]);A=s.A;a8=(A>.5).astype(np.uint8);d=cv2.distanceTransform(a8,cv2.DIST_L2,5)/Z
        n=s.n*.5+s.fi[1]*.35;gy,gx=np.gradient(cv2.GaussianBlur(A,(0,0),2.2*Z));up=np.clip(-gx*0-(-gy)*-1*0+1,0,1)
        # 逆光：輪郭のすぐ内側に、とぎれとぎれの光
        side=np.clip(.62+(-gy*0+gy)*34+np.abs(gx)*26,0,1.25)
        rim=np.exp(-((d-1.05)/.62)**2)*np.clip(.62+n*.75,0,1.3)*side*(A>.5);wide=np.exp(-(d/3.6)**1.3)*(A>.5)*np.clip(.28+n*.2,0,.6)
        s.C=s.C+rim[...,None]*(gl*.75+70)*1.05+wide[...,None]*gl*.42
        A2=cv2.morphologyEx(A,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)));s.C=np.where((A2>A+.3)[...,None],np.array([12,11,15],np.float32),s.C);A=s.A=np.maximum(A,A2)
        # 足もとを少し暗く、全体の明暗を締める
        c=np.clip(s.C,0,255)/255;c=np.clip(c*1.06,0,1);c=c*c*(3-2*c)*.25+c*.75;gm=c.mean(2,keepdims=True);c=gm+(c-gm)*.92
        rgba=np.dstack([np.clip(c*255,0,255),A*255]).astype(np.uint8);M=np.float32([[1,0,dx*Z],[0,1,dy*Z]])
        return cv2.warpAffine(rgba,M,(W,Hh),flags=cv2.INTER_LINEAR)
    def back(s,gx,gw,rgba):
        """背景：キャラの後ろの光、暗い壁、ひび割れた地面"""
        rs=np.random.RandomState(len(s.id)*31+5);yy,xx=np.mgrid[0:Hh,0:W].astype(np.float32);X=xx/Z;Y=yy/Z;c0=hx(PANEL[s.id]);gl=hx(GLOW[s.id])
        a=rgba[...,3].astype(np.float32)/255;halo=cv2.GaussianBlur(cv2.resize(a,(W//8,Hh//8)),(0,0),4.2);halo=cv2.resize(halo,(W,Hh),interpolation=cv2.INTER_CUBIC);h2=cv2.resize(cv2.GaussianBlur(cv2.resize(a,(W//8,Hh//8)),(0,0),13),(W,Hh),interpolation=cv2.INTER_CUBIC)
        r=np.exp(-(((X-gx)/96)**2+((Y-185)/138)**2));g=halo*.36+h2*.40+r*.13
        o=c0*(.75+.25*r[...,None])+g[...,None]*gl*.88
        gr=cv2.GaussianBlur(rs.standard_normal((Hh,W)).astype(np.float32),(0,0),1.6);o+=gr[...,None]*9
        H0=306;t=np.clip((Y-H0)/(380-H0),0,1)
        n=cv2.resize(rs.standard_normal((90,60)).astype(np.float32),(W,Hh*2),interpolation=cv2.INTER_CUBIC);n2=cv2.resize(rs.standard_normal((240,110)).astype(np.float32),(W,Hh*2),interpolation=cv2.INTER_CUBIC)
        mapy=(np.clip(t,0,1)**.62*Hh*.55).astype(np.float32);sq=(.55+.45*t);mapx=((xx-W/2)/(.62+.6*t)*.62+W/2).astype(np.float32)
        G=cv2.remap(n,mapx,mapy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT);G2=cv2.remap(n2,mapx,mapy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
        cr=np.clip(1-np.minimum(np.abs(G),np.abs(G2)*.8)/.17,0,1);lit=np.exp(-(((X-gx)/98)**2+((Y-342)/30)**2))
        e=np.clip(np.gradient(G+G2*.6,axis=0)*-9,-.5,1);soil=hx('#4a3626')*(.32+.95*lit[...,None])*(1+.42*e[...,None])+gl*lit[...,None]*.13;soil*=(1-.72*cr[...,None])
        w=np.clip((Y-H0)/22+gr*.18,0,1)[...,None]*.94;o=o*(1-w)+soil*w
        sh=np.exp(-(((X-gx)/(gw*.98))**2+((Y-353)/7.5)**2)*1.15);o*=(1-.72*sh)[...,None]
        vg=np.clip(1.12-(((X-130)/178)**2+((Y-190)/255)**2)*.62,.25,1);return np.clip(o*vg[...,None],0,255).astype(np.uint8)
    def svg(s,ground,name,paper=True,dx=0,dy=0):
        im=s.finish(ground,dx,dy);bg=s.back(ground[0]+dx,ground[1],im);k=s.id;s.out=(im,bg)
        def b64(a,sc,q):
            w,h=int(260*sc),int(380*sc);p=Image.fromarray(a).resize((w,h),Image.LANCZOS);f=io.BytesIO();p.save(f,'WEBP',quality=q,method=6,alpha_quality=80);return base64.b64encode(f.getvalue()).decode()
        cs,_=cv2.findContours((im[...,3]>127).astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
        d=''.join('M'+'L'.join(f'{x/Z:.1f} {y/Z:.1f}' for x,y in cv2.approxPolyDP(c,2.2,True)[:,0])+'Z' for c in cs if cv2.contourArea(c)>60)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 380" role="img" aria-label="{name}"><style>#{k}-clear:target,#{k}-sil:target~*{{display:none}}</style>'
          f'<image id="{k}-clear" width="260" height="380" href="data:image/webp;base64,{b64(bg,2,74)}"/><filter id="{k}-b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter><use href="#{k}-sil" style="fill:{GLOW[s.id]}" opacity=".5" filter="url(#{k}-b)"/><path id="{k}-sil" fill-rule="evenodd" d="{d}"/>'
          f'<image width="260" height="380" href="data:image/webp;base64,{b64(im,3,80)}"/></svg>')
def _abs(d):
    """相対座標のパスを点の列へ"""
    import re
    o=[]
    for z in d.split('Z'):
        if not z:continue
        m,l=z[1:].split('l');x,y=map(float,m.split());c=[(x,y)];v=[float(q) for q in re.findall(r'-?(?:\d+\.\d+|\.\d+|\d+)',l)]
        for i in range(0,len(v)-1,2):x+=v[i];y+=v[i+1];c.append((x,y))
        o.append(c)
    return o
def eye(S,pl,x,y,w,h,iris,look=0,lid=3,side=1,skin='',lidc=INK):
    """目：まぶたの影・白目・瞳・光"""
    q=lambda t:[(x+a*side,y+b,c) for a,b,c in P(t)];G=lambda t:S.geom(S.mp(pl(q(t))))
    S.poly(G(f'{-w*1.35},{.3*h} {-w*.7},{-h*1.8} {w*.7},{-h*1.8} {w*1.3},0 {w*.6},{h*1.5} {-w*.6},{h*1.6}'),'#3a1c18',.34,.7)
    g=G(f'{-w},{.4*h} {-w*.4},{-h*.85} {w*.4},{-h*.95} {w},{.1*h} {w*.4},{h*.8} {-w*.5},{h*.85}');S.poly(g,'#e9e6e0');S.poly(affinity.translate(g,0,-h*.75*S.hs).intersection(g),'#7d7480',.55,.15)
    cx,cy=S.mp(pl([(x+look,y-.05*h,0)]))[0][:2];z=math.dist(pl([(0,0,0)])[0][:2],pl([(1,0,0)])[0][:2])*S.hs
    c=lambda r,a=0,b=0:Point(cx+a*z,cy+b*z).buffer(r*z,8).intersection(g)
    S.poly(c(h*.98),dark(iris,.35));S.poly(c(h*.8,0,h*.1),iris);S.poly(c(h*.5,0,h*.42),light(iris,.45),.8,.1);S.poly(c(h*.42),'#08070c');S.poly(c(h*.27,h*.36,-h*.36),'#ffffff')
    S.lid=True;S.ink(pl(q(f'{-w*1.2},{.7*h} {-w*.5},{-h*.8} {w*.4},{-h} {w*1.12},{.1*h}')),lid*1.15,INK,(.3,.35));S.lid=False;S.ink(pl(q(f'{-w*.7},{h*.8} 0,{h*1.05} {w*.8},{h*.5}')),1.4,'#5a2f26');S.ink(pl(q(f'{-w*.9},{-h*.8} 0,{-h*1.8} {w},{-h*1.15}')),1.3,'#5a2f26')
def star(S,x,y,rot,s,c,th=''):
    """ヴィオ：羅針盤の形の金の飾り"""
    if S.id!='vio':return
    s*=2.1;pts=[(math.cos(k*math.pi/8)*(9.5 if k%4==0 else 6 if k%2==0 else 2),math.sin(k*math.pi/8)*(9.5 if k%4==0 else 6 if k%2==0 else 2),True) for k in range(16)]
    S.shape(place(pts,x,y,rot,s),'#b99a55',lw=2)
