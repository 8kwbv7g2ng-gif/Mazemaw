import math, random, re
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
from shapely import affinity
INK='#1c1714'; PAPER='#ece4d0'
OUT=7.6; LW=4.0   # 外側の縁（この半分が見える）／内側の線
# 描き方の設定。line=内側の線の倍率 out=外側の縁 sh=影の広さの倍率 dark=影の濃さ
# wob=揺れ off=縁のずれ（線の強弱） hatch=影を斜線で描く mute=色を紙に近づける割合
ST0=dict(line=.78,out=7.4,sh=2.75,dark=.36,wob=3.1,off=(-2.7,2.4),hatch=False,mute=.1,jit=1.05,sketch=1.1,
         deep=.17,feather=5,hi=.42,lit=.1,face=.5,brush=1)
# deep=いちばん奥の影の濃さ feather=影の境目のペン目の間隔 hi=光の当たる縁の明るさ lit=面の明るさの底上げ face=顔の影の濃さ brush=はけの跡
BG='#1e1a24';FLOOR='#37303f'   # 夜の迷宮の黒い紙と床
ST=dict(ST0)
def col(h):
    m=ST['mute']
    if not m or h==INK:return h
    c=[int(h[i:i+2],16) for i in(1,3,5)];g=sum(c)/3;p=(104,104,72)
    return '#%02x%02x%02x'%tuple(int((v*.74+g*.26)*(1-m)+q*m) for v,q in zip(c,p))
def warm(h,k=(.56,.55,.62)): return '#%02x%02x%02x'%tuple(int(int(h[i:i+2],16)*q) for i,q in zip((1,3,5),k))   # 白い服の影
def light(h,k): return '#%02x%02x%02x'%tuple(int(int(h[i:i+2],16)*(1-k)+q*k) for i,q in((1,255),(3,246),(5,222)))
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
def poly_d(g,tol=.2):
    if g.is_empty: return ''
    d=''
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon' or p.area<1.2: continue
        p=p.simplify(tol)
        for r in [p.exterior,*p.interiors]:
            c=[(round(x*10),round(y*10)) for x,y in list(r.coords)[:-1]];a,b=c[0];o=[]
            for x,y in c[1:]:
                if (x,y)!=(a,b):o+=[(x-a)/10,(y-b)/10];a,b=x,y
            q=''
            for v in o:
                v=f(v).replace('0.','.',1) if abs(v)<1 else f(v);q+=('' if v[0]=='-' or not q else ' ')+v
            d+=f'M{f(c[0][0]/10)} {f(c[0][1]/10)}l{q}Z'
    return d
def dark(h,k=None):
    k=k or ST['dark']
    r,g,b=(int(h[i:i+2],16) for i in(1,3,5))
    return '#%02x%02x%02x'%(int(r*k*.97),int(g*k*.95),min(255,int(b*k*1.08)))
class Scene:
    def __init__(s,seed,id,wob=.8):
        s.id=id;s.map=None;s.hs=1;s.fg=None
        s.r=random.Random(seed);s.el=[];s.sil=[];s.last=None;s.wob=wob
    def figure(s,cx,sx,k,ny,t0,t1,hs):
        """cx=体の中心 sx=横の倍率 k=首から下の縦の倍率 ny=首の高さ t0→t1=上端の高さ hs=頭の倍率"""
        s.fg=(cx,sx,k,ny,t0,t1,hs);s.body()
    def _b(s,x,y):
        cx,sx,k,ny,t0,t1,hs=s.fg;n=356-(356-ny)*k
        return cx+(x-cx)*sx,(356-(356-y)*k if y>=ny else t1+(y-t0)*(n-t1)/(ny-t0))
    def body(s,off=None):
        s.hs=1
        if not s.fg:return
        if off is None:s.map=s._b
        else:
            ox,oy,y0,y1=off   # y1 より上ほど (ox,oy) へ寄せる（頭に触れる手のため）
            def m(x,y):
                q=min(1,max(0,(y0-y)/(y0-y1)));a,b=s._b(x,y);return a+ox*q,b+oy*q
            s.map=m
    def head(s,ax,ay):
        if not s.fg:return   # ポーズのラフでは倍率を使わない
        h=s.fg[6];a,b=s._b(ax,ay);s.hs=h;s.map=lambda x,y:(a+(x-ax)*h,b+(y-ay)*h)
    def mp(s,pts):
        pts=P(pts) if isinstance(pts,str) else pts
        return pts if s.map is None else [(*s.map(x,y),e) for x,y,e in pts]
    def wobble(s,pts,closed=True):
        j=ST['jit']*(.42 if s.hs<1 else 1);wb=ST['wob']*(.35 if s.hs<1 else 1);pts=[(x+s.r.uniform(-j,j),y+s.r.uniform(-j,j),e) for x,y,e in pts];o=[];sg=segs(pts,closed)
        for i,q in enumerate(sg):
            L=math.dist(q[0],q[3]);o.append(pts[i]);n=int(L//26)
            for k in range(1,n+1):
                x,y=bez(q,k/(n+1));o.append((x+s.r.uniform(-1,1)*wb,y+s.r.uniform(-1,1)*wb,False))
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
        pts=s.mp(pts);same=lw==LW and s.hs==1;lw*=ST['line']*(.86 if s.hs<1 else 1);sh*=ST['sh']*s.hs;raw=fill;fill=light(col(fill),ST['lit']) if fill!=INK else INK;dk=ST['face'] if s.hs<1 else ST['dark']
        shc=shc and (col(shc) if ST['dark']>.6 else warm(shc))
        pts=s.wobble(pts);g=s.geom(pts);s.last=(g,fill)
        if sh:   # 細い物が影だけにならないように
            m=g.minimum_rotated_rectangle.exterior.coords;sh=min(sh,.4*min(math.dist(m[0],m[1]),math.dist(m[1],m[2])))
        d=s.d(pts);inn=g.buffer(-lw/2+.5)
        s.el.append(f'<path d="{d}" class="l" fill="{fill}"'+(f' style="stroke-width:{lw}"' if not same else '')+'/>')
        for q,c in parts:
            q=s.geom(s.mp(q));s.el.append(f'<path d="{poly_d(q.intersection(inn))}" fill="{col(c)}"/>')
        if ST['brush'] and raw!=INK and g.area>260 and not parts:s.brush(g,inn,fill)
        if sh:
            k=g.difference(affinity.translate(g,sh,-sh*.55)).buffer(-.8).buffer(.8);k=s.rough(k,1.5*min(1,sh/9)).intersection(inn)
            dd=poly_d(k)
            if dd and ST['hatch']:s.hatch(k)
            elif dd:
                c=shc or dark(fill,dk);s.el.append(f'<path d="{dd}" '+(f'fill="{INK}" fill-opacity=".32"' if parts else f'fill="{c}"')+'/>')
                if not parts:s.feather(k,inn,c,min(1,sh/11))
                e=g.difference(affinity.translate(g,sh*.36,-sh*.2)).buffer(-.7).buffer(.7).intersection(inn);dd=poly_d(e)
                if dd and sh>4 and not parts:s.el.append(f'<path d="{dd}" fill="{dark(fill,ST["deep"]*(1.6 if s.hs<1 else 1)) if not shc else warm(c)}"/>')
            if sh>6 and not parts:s.cross(e.buffer(-.6))
            w=min(5,sh*.4);i2=g.buffer(-lw/2-1.1)
            if sh>3 and not i2.is_empty:
                dd=poly_d(s.rough(i2.difference(affinity.translate(i2,-w,w*.75)).buffer(-.5).buffer(.5),.9).intersection(i2))
                if dd:s.el.append(f'<path d="{dd}" fill="{light(fill,ST["hi"])}"/>')
        z=2.7*(.4 if s.hs<1 else 1)
        if sil and g.area>1500 and s.hs==1:   # 描きなぐった、途中で切れる線をもう一度
            n=len(pts);a=s.r.randrange(n);q=[pts[(a+i)%n] for i in range(max(3,n*2//3))]
            s.el.append(f'<path d="{s.d([(x+s.r.uniform(-z,z)-1,y+s.r.uniform(-z,z)+1,e) for x,y,e in q],False)}" class="k"/>')
        if sil and g.area>500:   # なぞり直したような、ずれた細い線
            s.el.append(f'<path d="{s.d([(x+s.r.uniform(-z,z),y+s.r.uniform(-z,z),e) for x,y,e in pts])}" class="k"/>')
        if sil:s.sil.append(g)
        return s
    def rough(s,k,a):
        """塗りの境目をがたつかせる"""
        o=[]
        for p in (k.geoms if hasattr(k,'geoms') else [k]):
            if p.geom_type!='Polygon' or p.area<14:continue
            L=p.exterior.length;n=max(6,int(L/5.5));c=[p.exterior.interpolate(L*i/n) for i in range(n)]
            q=Polygon([(v.x+s.r.uniform(-a,a),v.y+s.r.uniform(-a,a)) for v in c]);o.append(q if q.is_valid else q.buffer(0))
        return unary_union(o) if o else Polygon()
    def brush(s,g,inn,fill):
        """はけの跡：明るい面と暗い面を、かすれた太い筆で重ねる"""
        x0,y0,x1,y1=g.bounds;n=min(6,2+int(g.area/900));m=1 if s.hs==1 else .5
        for i in range(n):
            w=s.r.uniform(3.5,8)*m;L=s.r.uniform(16,46)*m;cx=s.r.uniform(x0,x1);cy=s.r.uniform(y0,y1);a=math.radians(s.r.uniform(-62,-24))
            A=[];B=[];K=7
            for q in range(K+1):
                u=q/K-.5;e=.35 if q in(0,K) else 1;h=w/2*e
                A.append((u*L+s.r.uniform(-2,2),-h+s.r.uniform(-1,1)*m));B.append((u*L+s.r.uniform(-2,2),h+s.r.uniform(-1,1)*m))
            q=Polygon([(cx+x*math.cos(a)-y*math.sin(a),cy+x*math.sin(a)+y*math.cos(a)) for x,y in A+B[::-1]])
            d=poly_d((q if q.is_valid else q.buffer(0)).intersection(inn),.3)
            if d:s.el.append(f'<path d="{d}" fill="{light(fill,.2*m) if i%2 else dark(fill,1-.24*m)}"/>')
    def cross(s,k):
        """いちばん奥の影に、銅版画のような逆向きの線を重ねる"""
        if k.is_empty:return
        x0,y0,x1,y1=k.bounds;h=y1-y0;d='';x=x0-h*.7
        while x<x1:
            g=LineString([(x,y0),(x+h*.7,y1)]).intersection(k);x+=s.r.uniform(4,6.4)
            for q in (g.geoms if hasattr(g,'geoms') else [g]):
                if q.geom_type=='LineString' and q.length>3:
                    (a,b),(c,e)=q.coords[0],q.coords[-1];d+=f'M{f(a)} {f(b)}l{f(c-a)} {f(e-b)}'
        if d:s.el.append(f'<path d="{d}" class="k"/>')
    def feather(s,k,inn,c,z=1):
        """影の境目に、光の方へ抜ける短いペン目を入れる"""
        d='';lim=inn.buffer(-1.4);b=inn.boundary
        for p in (k.geoms if hasattr(k,'geoms') else [k]):
            if p.geom_type!='Polygon' or p.area<25:continue
            L=p.exterior.length;q=0
            while q<L:
                a=p.exterior.interpolate(q);q+=ST['feather']*s.r.uniform(.6,1.4)
                if b.distance(a)<2:continue
                n=s.r.uniform(4,10.5)*z;x,y=n*.9,-n*s.r.uniform(.42,.62)
                if not lim.contains(Point(a.x+x,a.y+y)):continue
                d+=f'M{f(a.x-x*.2)} {f(a.y-y*.2)}l{f(x*1.2)} {f(y*1.2)}'
        if d:s.el.append(f'<path d="{d}" class="h" stroke="{c}"/>')
    def fold(s,pts,w=3.4,side=1,k=2.6):
        """布のしわ：線のわきに影の面を添える"""
        c=dark(s.last[1],.42)
        q=P(pts) if isinstance(pts,str) else pts
        s.ink([(x-1.6*side,y+1.1,e) for x,y,e in q],w*k,c);return s.ink(q,w)
    def lines(s,ls,w=2,c=INK):
        for q in ls.split('|'):s.ink(q.strip(),w,c)
        return s
    def stitch(s,pts,c='#d8b98a',w=1.5,dash='3.4 3'):
        q=s.mp(pts)
        s.el.append(f'<path d="{s.d(q,False)}" fill="none" stroke="{dark(col(c),.86)}" stroke-width="{w}" stroke-dasharray="{dash}"/>');return s
    def scratch(s,ls,c):
        """金属や革の傷：暗い線のとなりに明るい線"""
        for q in ls.split('|'):
            q=P(q.strip());s.ink(q,1.7);s.ink([(x+1.3,y+1,e) for x,y,e in q],1.5,c)
        return s
    def rivet(s,x,y,r,c):
        return s.dot(x,y,r+1.3).dot(x,y,r,c).dot(x+r*.3,y-r*.35,r*.5,light(c,.85))
    def hatch(s,k):
        x0,y0,x1,y1=k.bounds;q=[];h=y1-y0;x=x0-h-(x0-h)%5.5
        while x<x1:q.append(Polygon([(x,y1),(x+1.7,y1),(x+h+1.7,y0),(x+h,y0)]));x+=5.5
        d=poly_d(unary_union(q).intersection(k))
        if d:s.el.append(f'<path d="{d}" fill="{INK}"/>')
    def shade(s,pts,c=None):
        """直前の面の中にだけ影を足す（落ち影）"""
        g=s.geom(s.mp(pts));k=s.rough(g.intersection(s.last[0].buffer(-1.2)),.7).intersection(s.last[0].buffer(-1.2));k=poly_d(k)
        if k:s.el.append(f'<path d="{k}" fill="{c or dark(s.last[1],ST['face'] if s.hs<1 else ST['dark'])}"/>')
        return s
    def flat(s,pts,c):
        s.el.append(f'<path d="{s.d(s.mp(pts))}" fill="{col(c)}"/>');return s
    def ink(s,pts,w=4,c=INK,taper=(.15,.15)):
        """入りと抜きのある線（しわ・髪・目）"""
        pts=s.mp(pts);w*=(.5+.5*ST['line'])*s.hs**.7;c=col(c)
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
        s.el.append(f'<path d="{poly_d(g,.2)}" fill="{c}"/>');return s
    def wire(s,pts,w):
        s.el.append(f'<path d="{s.d(s.mp(pts))}" fill="none" stroke="{INK}" stroke-width="{w}"/>');return s
    def limb(s,ch,fill,**k):
        """(x,y,半幅) の列から腕・足・棒を作る"""
        n=len(ch);A=[];B=[]
        for i,(x,y,h) in enumerate(ch):
            a=ch[max(0,i-1)];b=ch[min(n-1,i+1)];L=math.dist(a[:2],b[:2]) or 1
            nx,ny=-(b[1]-a[1])/L*h,(b[0]-a[0])/L*h;e=i in(0,n-1)
            A.append((x+nx,y+ny,e));B.append((x-nx,y-ny,e))
        return s.shape(A+B[::-1],fill,**k)
    def dot(s,x,y,r,c=INK,ry=None):
        x,y=s.mp([(x,y,0)])[0][:2];r*=s.hs;ry=ry and ry*s.hs
        s.el.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(r)}" ry="{f(ry or r)}" fill="{col(c)}"/>');return s
    def svg(s,ground,id_,paper=True,dx=0,dy=0):
        u=unary_union([g.buffer(.4) for g in s.sil]);k=s.id
        ox,oy=ST['off'];u=unary_union([affinity.translate(u,ox*q,oy*q) for q in(.4,.7,1)])
        d=poly_d(u,.12);gx,gw=ground
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 380" role="img" aria-label="{id_}">'
         f'<style>.l{{stroke:{INK};stroke-width:{LW*ST['line']:.3g}}}\n.h{{fill:none;stroke-width:1.5}}.k{{fill:none;stroke:{INK};stroke-width:1.1;stroke-linejoin:round}}#{k}-clear:target{{display:none}}#{k}-sil:target~*{{display:none}}</style>'
         f'<defs><path id="{k}-o" d="{d}"/></defs>'
         f'<rect id="{k}-clear" width="260" height="380" fill="{BG}"/>'
         f'<g transform="translate({dx} {dy})" stroke-linejoin="miter" stroke-miterlimit="3" stroke-linecap="round">'
         f'<use href="#{k}-o" fill="none" stroke="{PAPER}" stroke-width="{ST['out']+4.2:.3g}" stroke-linejoin="round"/>'
         f'<ellipse cx="{gx}" cy="{353-dy}" rx="{gw}" ry="9" fill="{FLOOR}"/>'
         f'<use id="{k}-sil" href="#{k}-o" fill="{INK}" stroke="{INK}" stroke-width="{ST['out']:.3g}"/>'
         +''.join(s.el)+'</g></svg>')
def fist(S,x,y,rot,skin,s=1,flip=False,sh=4):
    """握った手。棒は手の後ろに先に描く。指の側が +x"""
    s*=.9
    S.shape(place("-12,-8 -4,-11.5 5,-12! 11,-10 13,-6! 14,-1 13.4,0! 14,5 12,8! 8,12 -2,12 -11,9 -13,0",x,y,rot,s,flip),skin,sh=sh*.7)
    c=dark(skin,.62)
    for q in("13,-6 7,-6.4 3,-5.4","13.6,0 7,0 3,.6","12.6,6 7,6 2,6.4"):S.ink(place(q,x,y,rot,s,flip),2.1*s)
    for q in("4,-9.6 3,-7","5,-3.8 4,-2","5,2.4 4,4.2"):S.ink(place(q,x,y,rot,s,flip),1.8*s,c)
    S.shape(place("-10,-9! -3,-9 3,-5 5,1 2,4 -2,1 -6,-1! ",x,y,rot,s,flip),skin,sh=1.2,lw=2.6,sil=False)
    S.ink(place("1.4,1.8 3.2,0 2.2,-1.6",x,y,rot,s,flip),1.3*s,light(skin,.5))
    S.ink(place("-10,5 -7,6.4 -4,6",x,y,rot,s,flip),1.6*s,c)

def eye(S,pl,x,y,w,h,iris,look=0,lid=3,side=1,skin='#e3b98f',lidc=INK):
    """目：白目・瞳・光・まぶた・二重の線。side=1 は手前の目"""
    q=lambda s:[(x+a*side,y+b,c) for a,b,c in P(s)]
    k=f'{-w},{.4*h} {-w*.4},{-h*.8} {w*.4},{-h*.9} {w},{.1*h} {w*.4},{h*.75} {-w*.5},{h*.8}'
    S.flat(pl(q(f'{-w*1.45},{.3*h} {-w*.7},{-h*1.7} {w*.7},{-h*1.7} {w*1.35},{0} {w*.9},{h*1.5} {-w*.5},{h*1.7}')),dark(skin,.86))
    S.flat(pl(q(f'{-w*1.1},{.9*h} {0},{h*1.2} {w},{h*.9} {w*.5},{h*1.5} {-w*.5},{h*1.6}')),dark(skin,.7))
    S.flat(pl(q(k)),'#ece6d2')
    g=S.geom(S.mp(pl(q(k))));cx,cy=S.mp(pl([(x+look,y-.1*h,0)]))[0][:2];z=math.dist(pl([(0,0,0)])[0][:2],pl([(1,0,0)])[0][:2])*S.hs
    for r,c in((h*.86,iris),(h*.46,INK)):
        S.el.append(f'<path d="{poly_d(Point(cx,cy).buffer(r*z,6).intersection(g),.05)}" fill="{c}"/>')
    
    S.el.append(f'<circle cx="{f(cx+h*.3*z)}" cy="{f(cy-h*.32*z)}" r="{f(h*.24*z)}" fill="#fff8e6"/>')
    S.ink(pl(q(f'{-w*1.2},{.7*h} {-w*.5},{-h*.75} {w*.4},{-h*.95} {w*1.1},{.1*h}')),lid,lidc,(.3,.3))
    S.ink(pl(q(f'{-w*.8},{h*.75} {0},{h*1.05} {w*.8},{h*.5}')),1.5,dark(skin,.45))
    S.ink(pl(q(f'{-w*.9},{-h*.7} {0},{-h*1.75} {w},{-h*1.1}')),1.5,dark(skin,.55))

def J(pl,ls): return '|'.join(' '.join(f'{x:.1f},{y:.1f}' for x,y,_ in pl(q)) for q in ls.split('|'))
def patch(S,x,y,rot,s,c,th='#d8b98a'):
    """つぎ当て：布と、大きめの縫い目"""
    S.shape(place("-8,-9! 8,-7! 9,7! -7,9!",x,y,rot,s),c,sh=2,lw=2.2,sil=False)
    for q in("-10,-5 -5,-5","-10,1 -5,1","-9,6 -4,6","-4,-11 -4,-6","2,-11 2,-6","6,-4 11,-4","6,2 11,2","-2,6 -2,11","4,5 4,10"):S.ink(place(q,x,y,rot,s),1.7,th,(.7,.7))

class Tr:
    """部品をまとめて動かす・傾ける・縮める（線の太さは変えない）"""
    def __init__(s,S,c,to,rot=0,k=1):s.S,s.c,s.t,s.r,s.k=S,c,to,rot,k
    def q(s,p):return place([(x-s.c[0],y-s.c[1],e) for x,y,e in (P(p) if isinstance(p,str) else p)],*s.t,s.r,s.k)
    def m(s,ls):return '|'.join(' '.join(f'{x:.1f},{y:.1f}'+'!'*e for x,y,e in s.q(q)) for q in ls.split('|'))
    def shape(s,p,*a,**k):s.S.shape(s.q(p),*a,**k)
    def shade(s,p,*a):s.S.shade(s.q(p),*a)
    def ink(s,p,*a,**k):s.S.ink(s.q(p),*a,**k)
    def lines(s,p,*a):s.S.lines(s.m(p),*a)
    def scratch(s,p,*a):s.S.scratch(s.m(p),*a)
    def stitch(s,p,*a):s.S.stitch(s.q(p),*a)
    def rivet(s,x,y,*a):s.S.rivet(*s.q([(x,y,0)])[0][:2],*a)
