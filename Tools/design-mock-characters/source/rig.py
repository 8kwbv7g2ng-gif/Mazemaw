"""切り抜いた絵を部品に分け、隠れた所を描き足す。部品の分け目は parts.py"""
import sys,ctypes,pathlib,subprocess
sys.dont_write_bytecode=True
import numpy as np,cv2
from PIL import Image
from parts import P
H=pathlib.Path(__file__).resolve().parent
NAMES=['torso','head','arm-front','arm-back','leg-front','leg-back','weapon','sway','sway-back','sway-head']
def lib():
    so=pathlib.Path('/tmp/fill.so')
    if not so.exists() or so.stat().st_mtime<(H/'fill.c').stat().st_mtime:subprocess.run(['gcc','-O3','-march=native','-ffast-math','-shared','-fPIC','-o',str(so),str(H/'fill.c'),'-lm'],check=True)
    return ctypes.CDLL(str(so))
def poly(q,sh):
    m=np.zeros(sh,np.uint8);cv2.fillPoly(m,[np.array(q,np.int32)],1);return m>0
def order(z,under=()):   # 奥から手前へ
    o=[]
    for e in z:
        for n in(e[1] if isinstance(e,tuple) else [e]):
            a,_,b=n.partition('/')
            if not b:o.append(a)
            elif b=='weapon' or b in under:o+=[b,a]
            else:o+=[a,b]
    return o
def labels(id,im):
    p=P[id];a=im[...,3];sh=a.shape;L=np.ones(sh,np.int32)
    for n,q in p['part']:L[poly(q,sh)]=NAMES.index(n)+1
    # 分け目を、近くの描線に合わせる
    M=np.zeros(sh,np.int32);k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7));A=(a>40)
    for i in range(1,len(NAMES)+1):
        r=((L==i)&A).astype(np.uint8);e=cv2.erode(np.where(A,r,1).astype(np.uint8),k)&r
        n,l=cv2.connectedComponents(r)
        for j in range(1,n):
            c=l==j
            if not(e[c]).any():e[c]=1
        M[e>0]=i
    M[~A]=len(NAMES)+1;g=cv2.bilateralFilter(im[...,:3][...,::-1].copy(),7,30,5);cv2.watershed(g,M)
    while (M<=0).any():
        b=M<=0;d=cv2.dilate(np.where(b,0,M).astype(np.float32),np.ones((3,3)));M=np.where(b,d.astype(np.int32),M)
    M=np.where((M>len(NAMES)),L,M)
    # 分け目をなめらかにする
    W=np.stack([cv2.GaussianBlur(((M==i)&A).astype(np.float32),(0,0),1.8) for i in range(1,len(NAMES)+1)]);W[NAMES.index('weapon')]*=1.15;S=W.argmax(0)+1;M=np.where(W.max(0)>.02,S,M)
    # 1つの部品からはなれた小さな切れはしは、となりの部品に入れる
    for i in range(1,len(NAMES)+1):
        n,l,st,_=cv2.connectedComponentsWithStats(((M==i)&A).astype(np.uint8))
        for j in range(1,n):
            if st[j,4]<(60 if NAMES[i-1]=='weapon' else 420):
                c=l==j
                for s in(5,15,41):
                    d=cv2.dilate(c.astype(np.uint8),np.ones((s,s)))>0;v=M[d&~c&A];v=v[v!=i]
                    if len(v):M[c]=np.bincount(v).argmax();break
    return M
def cut(id,im):
    p=P[id];sh=im.shape[:2];A=im[...,3];M=labels(id,im);Z=order(p['z'],p.get('under',()));f=lib();out={}
    V={n:(M==NAMES.index(n)+1)&(A>0) for n in NAMES};todo=Z[:]
    if 'mirror' in p:todo.remove(p['mirror'][0]);todo.append(p['mirror'][0])
    for n in todo:
        v=V[n];r=np.zeros((*sh,4),np.uint8);r[v]=im[v]
        if not v.any():out[n]=None;continue
        up=np.zeros(sh,bool)
        for m in Z[Z.index(n)+1:]:up|=V[m]&(A>=250)
        up=(cv2.erode((up|v).astype(np.uint8),np.ones((3,3)))>0)&~v;same=np.zeros(sh,bool)
        for q in p.get('same',{}).get(n,[]):same|=poly(q,sh)
        raw=np.zeros(sh,bool)
        for m in Z[Z.index(n)+1:]:raw|=V[m]
        same&=raw&up;r[same]=im[same];hid=cv2.dilate(v.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))>0
        for q in p.get('hide',{}).get(n,[]):hid|=poly(q,sh)
        hid&=up&~v&~same;kn=((v|same)&(r[...,3]>=250));c=r[...,:3].astype(np.float32).copy()
        if 'mirror' in p and p['mirror'][0]==n:   # 反対の足の絵を裏返して借りる
            _,s,(a0,b0),(a1,b1)=p['mirror'];a0,b0,a1,b1=map(np.array,(a0,b0,a1,b1));u=complex(*(b0-a0));w=complex(*(b1-a1));k=w/(-u.conjugate())
            # x -> k*(-conj(x-a0))+a1
            T=np.float32([[-k.real,-k.imag,0],[-k.imag,k.real,0]]);T[:,2]=a1-T[:,:2]@a0
            g=cv2.warpAffine(out[s],T,(sh[1],sh[0]),flags=cv2.INTER_CUBIC);b=hid&(g[...,3]>=250);c[b]=g[...,:3][b];kn|=b;r[b]=g[b];hid&=~b&(cv2.dilate((v|b).astype(np.uint8),np.ones((9,9)))>0)
        if hid.any():
            src=cv2.erode((v&(A>=250)).astype(np.uint8),np.ones((9,9)),borderValue=0)
            if n in p.get('src',{}):
                q=np.zeros(sh,bool)
                for k in p['src'][n]:q|=poly(k,sh)
                src=src*q
                if not src.any():raise SystemExit(f'{id} {n}: src')
            ys,xs=np.where(hid|v);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
            s=(slice(y0,y1),slice(x0,x1));cc=np.ascontiguousarray(c[s]);kk=np.ascontiguousarray(kn[s].astype(np.uint8));tt=np.ascontiguousarray(hid[s].astype(np.uint8));ss=np.ascontiguousarray(src[s])
            pt=lambda x:x.ctypes.data_as(ctypes.c_void_p);f.fill(pt(cc),pt(kk),pt(tt),pt(ss),*cc.shape[:2],70)
            c[s]=cc;h=hid&(np.pad(kk,((y0,sh[0]-y1),(x0,sh[1]-x1)))>0)
            r[h]=np.dstack([np.clip(c,0,255).astype(np.uint8),np.full(sh,255,np.uint8)])[h]
        # 描き足した所の外がわに、描線を引く
        S=cv2.copyMakeBorder((r[...,3]>100).astype(np.uint8),1,1,1,1,cv2.BORDER_CONSTANT);d=cv2.distanceTransform(S,cv2.DIST_L2,3)[1:-1,1:-1]
        new=(r[...,3]>0)&~v&~same;e=np.clip(1-(d-1)/2.2,0,1)*.8*new;r[...,:3]=(r[...,:3]*(1-e[...,None])).astype(np.uint8)
        out[n]=r
    return out,Z,V
def over(L):
    o=np.zeros((*L[0].shape[:2],4),np.float32)
    for r in L:
        a=r[...,3:]/255.;o[...,:3]=r[...,:3]*a+o[...,:3]*(1-a);o[...,3:]=a+o[...,3:]*(1-a)
    return o
