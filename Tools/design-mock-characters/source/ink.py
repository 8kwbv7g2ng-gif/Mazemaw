import math, random, re
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
INK='#1c1714'; PAPER='#ece4d0'
OUT=7.6; LW=4.0   # 外側の縁（この半分が見える）／内側の線
# 描き方の設定。line=内側の線の倍率 out=外側の縁 sh=影の広さの倍率 dark=影の濃さ
# wob=揺れ off=縁のずれ（線の強弱） hatch=影を斜線で描く mute=色を紙に近づける割合
ST0=dict(line=.8,out=8.5,sh=2.2,dark=.52,wob=2.4,off=(-3.2,2.8),hatch=False,mute=0)
ST=dict(ST0)
def col(h):
    m=ST['mute']
    if not m or h==INK:return h
    c=[int(h[i:i+2],16) for i in(1,3,5)];g=sum(c)/3;p=(236,228,208)
    return '#%02x%02x%02x'%tuple(int((v*.72+g*.28)*(1-m)+q*m) for v,q in zip(c,p))
def warm(h): return '#%02x%02x%02x'%tuple(int(int(h[i:i+2],16)*.8) for i in(1,3,5))   # 白い服の影
def P(s):
    r=[]
    for t in s.split():
        c=t.endswith('!'); x,y=t.rstrip('!').split(','); r.append((float(x),float(y),c))
    return r
def place(pts,x=0,y=0,rot=0,s=1,flip=False):
    if isinstance(pts,str): pts=P(pts)
    a=math.radians(rot);o=[]
    for px,py,c in pts:
        px*=s*(-1 if flip else 1);py*=s
        o.append((x+px*math.cos(a)-py*math.sin(a),y+px*math.sin(a)+py*math.cos(a),c))
    return o
def segs(pts,closed):
    """Catmull-Rom→ベジェ。! の点は角"""
    n=len(pts);out=[]
    for i in range(n if closed else n-1):
        p1=pts[i];p2=pts[(i+1)%n]
        p0=pts[i-1] if (closed or i>0) else p1
        p3=pts[(i+2)%n] if (closed or i+2<n) else p2
        L=math.dist(p1[:2],p2[:2])
        def tan(a,b,c,corner):
            if corner: return (0,0)
            d=math.dist(a[:2],c[:2]) or 1
            return ((c[0]-a[0])/d*L/3,(c[1]-a[1])/d*L/3)
        t1=tan(p0,p1,p2,p1[2]);t2=tan(p1,p2,p3,p2[2])
        out.append((p1[:2],(p1[0]+t1[0],p1[1]+t1[1]),(p2[0]-t2[0],p2[1]-t2[1]),p2[:2]))
    return out
def bez(s,t):
    a,b,c,d=s;u=1-t
    return tuple(u**3*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k] for k in(0,1))
f=lambda v:('%.1f'%v).rstrip('0').rstrip('.') if '%.1f'%v not in('-0.0',) else '0'
def poly_d(g,tol=.16):
    if g.is_empty: return ''
    gs=g.geoms if hasattr(g,'geoms') else [g];d=''
    for p in gs:
        if p.geom_type!='Polygon' or p.area<2: continue
        p=p.simplify(tol)
        for r in [p.exterior,*p.interiors]:
            c=list(r.coords)[:-1]
            d+='M'+'L'.join(f(x)+' '+f(y) for x,y in c)+'Z'
    return d
def dark(h,k=None):
    k=k or ST['dark']
    r,g,b=(int(h[i:i+2],16) for i in(1,3,5))
    return '#%02x%02x%02x'%(int(r*k*.97),int(g*k*.95),min(255,int(b*k*1.08)))
class Scene:
    def __init__(s,seed,id,wob=.8):
        s.id=id
        s.r=random.Random(seed);s.el=[];s.sil=[];s.last=None;s.wob=wob
    def wobble(s,pts,closed=True):
        o=[];sg=segs(pts,closed)
        for i,q in enumerate(sg):
            L=math.dist(q[0],q[3]);o.append(pts[i]);n=int(L//26)
            for k in range(1,n+1):
                x,y=bez(q,k/(n+1));o.append((x+s.r.uniform(-1,1)*ST['wob'],y+s.r.uniform(-1,1)*ST['wob'],False))
        if not closed:o.append(pts[-1])
        return o
    def geom(s,pts,closed=True):
        sg=segs(pts,closed);c=[]
        for q in sg:
            n=max(3,int(math.dist(q[0],q[3])/3.2))
            c+=[bez(q,k/n) for k in range(n)]
        g=Polygon(c)
        return g if g.is_valid else g.buffer(0)
    def d(s,pts,closed=True):
        sg=segs(pts,closed);d='M'+f(sg[0][0][0])+' '+f(sg[0][0][1])
        for a,b,c,e in sg:
            if a==b and c==e:d+='L'+f(e[0])+' '+f(e[1])
            else:d+='C'+' '.join(f(v) for p in(b,c,e) for v in p)
        return d+('Z' if closed else '')
    def shape(s,pts,fill,sh=6,lw=LW,sil=True,shc=None,parts=()):
        """面＋1段の影＋線。光は右上の前から＝影は左と下。parts=[(pts,色)] は面の中だけに塗る柄"""
        if isinstance(pts,str):pts=P(pts)
        same=lw==LW;lw*=ST['line'];sh*=ST['sh'];fill=col(fill);shc=shc and (col(shc) if ST['dark']>.6 else warm(shc))
        pts=s.wobble(pts);g=s.geom(pts);s.last=(g,fill)
        if sh:   # 細い物が影だけにならないように
            m=g.minimum_rotated_rectangle.exterior.coords;sh=min(sh,.36*min(math.dist(m[0],m[1]),math.dist(m[1],m[2])))
        d=s.d(pts);inn=g.buffer(-lw/2+.5)
        s.el.append(f'<path d="{d}" class="l" fill="{fill}"'+(f' style="stroke-width:{lw}"' if not same else '')+'/>')
        for q,c in parts:
            q=s.geom(P(q) if isinstance(q,str) else q);s.el.append(f'<path d="{poly_d(q.intersection(inn))}" fill="{col(c)}"/>')
        if sh:
            k=g.difference(affinity.translate(g,sh,-sh*.55)).buffer(-.8).buffer(.8).intersection(inn)
            dd=poly_d(k)
            if dd and ST['hatch']:s.hatch(k)
            elif dd:s.el.append(f'<path d="{dd}" '+(f'fill="{INK}" fill-opacity=".32"' if parts else f'fill="{shc or dark(fill)}"')+'/>')
        if sil:s.sil.append(g)
        return s
    def hatch(s,k):
        x0,y0,x1,y1=k.bounds;q=[];h=y1-y0;x=x0-h-(x0-h)%5.5
        while x<x1:q.append(Polygon([(x,y1),(x+1.7,y1),(x+h+1.7,y0),(x+h,y0)]));x+=5.5
        d=poly_d(unary_union(q).intersection(k))
        if d:s.el.append(f'<path d="{d}" fill="{INK}"/>')
    def shade(s,pts,c=None):
        """直前の面の中にだけ影を足す（落ち影）"""
        g=s.geom(P(pts) if isinstance(pts,str) else pts)
        k=poly_d(g.intersection(s.last[0].buffer(-1.6)));
        if k:s.el.append(f'<path d="{k}" fill="{c or dark(s.last[1])}"/>')
        return s
    def flat(s,pts,c):
        s.el.append(f'<path d="{s.d(P(pts) if isinstance(pts,str) else pts)}" fill="{col(c)}"/>');return s
    def ink(s,pts,w=4,c=INK,taper=(.15,.15)):
        """入りと抜きのある線（しわ・髪・目）"""
        pts=P(pts) if isinstance(pts,str) else pts;w*=.5+.5*ST['line'];c=col(c)
        pts=s.wobble(pts,False);sg=segs(pts,False);c0=[]
        for q in sg:
            n=max(3,int(math.dist(q[0],q[3])/5));c0+=[bez(q,k/n) for k in range(n)]
        c0.append(sg[-1][3]);n=len(c0);A=[];B=[]
        for i,(x,y) in enumerate(c0):
            a=c0[max(0,i-1)];b=c0[min(n-1,i+1)];L=math.dist(a,b) or 1
            t=i/(n-1);h=w/2*(taper[0]+(1-taper[0])*min(1,t/.45))*(taper[1]+(1-taper[1])*min(1,(1-t)/.55))
            nx,ny=-(b[1]-a[1])/L*h,(b[0]-a[0])/L*h
            A.append((x+nx,y+ny));B.append((x-nx,y-ny))
        g=Polygon(A+B[::-1]);g=g if g.is_valid else g.buffer(0)
        s.el.append(f'<path d="{poly_d(g,.15)}" fill="{c}"/>');return s
    def limb(s,ch,fill,**k):
        """(x,y,半幅) の列から腕・足・棒を作る"""
        n=len(ch);A=[];B=[]
        for i,(x,y,h) in enumerate(ch):
            a=ch[max(0,i-1)];b=ch[min(n-1,i+1)];L=math.dist(a[:2],b[:2]) or 1
            nx,ny=-(b[1]-a[1])/L*h,(b[0]-a[0])/L*h;e=i in(0,n-1)
            A.append((x+nx,y+ny,e));B.append((x-nx,y-ny,e))
        return s.shape(A+B[::-1],fill,**k)
    def dot(s,x,y,r,c=INK,ry=None):
        s.el.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r)}" ry="{f(ry or r)}" fill="{col(c)}"/>');return s
    def svg(s,ground,id_,paper=True,dx=0,dy=0):
        u=unary_union([g.buffer(.4) for g in s.sil]);k=s.id
        ox,oy=ST['off'];u=unary_union([affinity.translate(u,ox*q,oy*q) for q in(.4,.7,1)])
        d=poly_d(u,.12);gx,gw=ground
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 380" role="img" aria-label="{id_}">'
         f'<style>.l{{stroke:{INK};stroke-width:{LW*ST['line']:.3g}}}#{k}-clear:target{{display:none}}#{k}-sil:target~*{{display:none}}</style>'
         f'<defs><path id="{k}-o" d="{d}"/></defs>'
         f'<rect id="{k}-clear" width="260" height="380" fill="{PAPER}"/>'
         f'<g transform="translate({dx} {dy})" stroke-linejoin="miter" stroke-miterlimit="3" stroke-linecap="round">'
         f'<use href="#{k}-o" fill="none" stroke="{PAPER}" stroke-width="{ST['out']+7.4:.3g}" stroke-linejoin="round"/>'
         f'<ellipse cx="{gx}" cy="{353-dy}" rx="{gw}" ry="9" fill="#bdb29f"/>'
         f'<use id="{k}-sil" href="#{k}-o" fill="{INK}" stroke="{INK}" stroke-width="{ST['out']:.3g}"/>'
         +''.join(s.el)+'</g></svg>')
def fist(S,x,y,rot,skin,s=1,flip=False,sh=4):
    """握った手。棒は手の後ろに先に描く。指の側が +x"""
    S.shape(place("-11,-9 0,-12 10,-9 13,0 11,9 0,12 -11,9 -13,0",x,y,rot,s,flip),skin,sh=sh)
    for q in("12,-4 5,-4 1,-3","13,2 6,2 1,3"):S.ink(place(q,x,y,rot,s,flip),2.6*s)
    S.ink(place("-8,-7 -1,-5 1,1",x,y,rot,s,flip),2.8*s)
