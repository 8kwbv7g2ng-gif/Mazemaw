"""回転の中心と、5つの動きの見本。値は見本用で、ゲームの決定ではない
姿勢 = {部品: (回転°, 右へ, 下へ[, 横ずれ°, 濃さ, 長さの倍率])}。単位は 260×380 の絵の中の長さ。body は腰から上の全部、rig は全身"""
import math
# 回転の中心（切り抜いた絵の画素の座標）
PIVOT={
 'kiri':dict(head=(345,175),arm_front=(243,238),arm_back=(428,235),leg_front=(300,480),leg_back=(395,480),weapon=(465,550),sway=(373,468),sway_back=(225,215),sway_head=(290,90),body=(348,450)),
 'noa':dict(head=(392,205),arm_front=(285,215),arm_back=(505,245),leg_front=(325,520),leg_back=(485,530),weapon=(615,395),sway=(415,508),sway_back=(412,470),sway_head=(375,70),body=(412,470)),
 'vio':dict(head=(228,190),arm_front=(140,250),arm_back=(300,255),leg_front=(205,455),leg_back=(262,455),weapon=(210,385),sway=(235,470),sway_back=(235,470),sway_head=(178,62),body=(235,440)),
 'yuno':dict(head=(258,300),arm_front=(260,410),arm_back=(260,410),leg_front=(225,600),leg_back=(285,600),weapon=(260,410),sway=(255,330),sway_back=(250,600),sway_head=(165,220),body=(255,590)),
 'jack':dict(head=(278,205),arm_front=(172,262),arm_back=(350,245),leg_front=(315,500),leg_back=(312,510),weapon=(520,37),sway=(225,500),sway_back=(320,500),sway_head=(215,50),body=(310,480))}
F=dict
def wave(a,cloth):   # 揺れるもの：a=大きさ
    return F({n:((0,0,0,a*k) if n in cloth else (a*k*.8,0,0)) for n,k in(('sway',1),('sway-back',-.8),('sway-head',1.3))})
CLOTH={'kiri':(),'noa':('sway',),'vio':('sway','sway-back'),'yuno':('sway-back',),'jack':('sway','sway-back')}
def m(*d):
    o={}
    for x in d:o.update(x)
    return o
def motions(c):
    w=lambda a:(lambda q:(q.pop('sway'),q)[1] if c=='yuno' else q)(wave(a,CLOTH[c]))
    both=lambda r,x=0,y=0:{'arm-front':(r,x,y),'arm-back':(r,x,y),'weapon':(r,x,y)}   # ユノ：両手とつえを一緒に
    A=lambda f,b:both((f+b)/2) if c=='yuno' else {'arm-front':(f,0,0),'arm-back':(b,0,0)}
    M={}
    M['idle']=(3.4,[(0,{}),(25,m({'body':(.3,0,.8)},w(1.4))),(50,m({'body':(.7,0,1.6),'head':(-1.4,0,.3)},A(1.6,-1.6),w(.2),{'weapon':(0,0,-5)} if c=='jack' else {})),(75,m({'body':(.3,0,.8)},w(-1.4))),(100,{})])
    M['damage']=(2,[(0,{}),(7,m({'rig':(-2,-16,0),'body':(-11,0,0),'head':(-9,0,0)},A(16,-16) if c!='yuno' else both(-5),w(6))),(13,m({'rig':(-1,-11,0),'body':(-8,0,0),'head':(5,0,0)},A(10,-9) if c!='yuno' else both(-3),w(-3))),(19,m({'rig':(-2,-15,0),'body':(-9,0,0),'head':(-3,0,0)},A(12,-11) if c!='yuno' else both(-4),w(3))),(48,{}),(100,{})])
    lie={'kiri':-34,'noa':-78,'vio':-42,'yuno':-62,'jack':-46}[c]
    L=m({'rig':(-88,152,lie,0,1),'head':(-6,0,0)},A(-14,14) if c!='yuno' else both(4),w(0))
    if c=='kiri':L.update({'sway-back':(-38,0,0),'arm-front':(-10,0,0),'arm-back':(-6,0,0)})
    if c=='noa':L.update({'arm-front':(7,22,0),'arm-back':(34,0,0),'weapon':(112,0,0)})
    if c=='jack':L.update({'sway':(0,0,0,16),'arm-back':(30,0,0),'weapon':(90,-125,-33)})
    if c=='vio':L.update({'arm-back':(38,0,0)})
    B=dict(L);B['rig']=(-84,150,lie-5,0,1)
    M['down']=(4.4,[(0,{}),(10,m({'rig':(-7,-6,0),'body':(-6,0,0),'head':(8,0,0)},w(5))),(17,m({'rig':(-12,0,0),'body':(-4,0,0),'head':(10,0,0)},w(4))),(31,L),(35,B),(39,L),(84,L),(90,m(L,{'rig':L['rig'][:4]+(0,)})),(90.01,{'rig':(0,0,0,0,0)}),(97,{}),(100,{})])
    if c=='kiri':
        a=[(0,{}),(14,m({'rig':(0,-12,0),'body':(-7,0,3),'head':(4,0,0),'arm-back':(24,0,0),'arm-front':(-34,0,0),'leg-front':(6,0,0),'leg-back':(-3,0,0)},w(-4))),(22,m({'rig':(3,34,2),'body':(13,0,2),'head':(-8,0,0),'arm-back':(-100,0,0),'arm-front':(42,0,0),'leg-front':(19,0,0),'leg-back':(-17,0,0),'sway-back':(24,0,0),'sway':(14,0,0)})),(34,m({'rig':(3,36,2),'body':(14,0,2),'head':(-8,0,0),'arm-back':(-97,0,0),'arm-front':(38,0,0),'leg-front':(19,0,0),'leg-back':(-17,0,0),'sway-back':(16,0,0),'sway':(8,0,0)})),(58,{}),(100,{})]
        g=m({'rig':(0,-8,0),'body':(-6,0,3),'head':(5,0,0),'arm-front':(-112,0,0,0,1,.74),'arm-back':(-124,0,0,0,1,.74),'leg-front':(7,0,0),'leg-back':(-7,0,0)},w(3))
    if c=='noa':
        a=[(0,{}),(16,m({'rig':(0,-6,0),'body':(-5,0,0),'arm-back':(-34,0,0),'weapon':(-12,0,0),'arm-front':(3,0,0)},w(-3))),(25,m({'rig':(1,26,0),'body':(8,0,1),'head':(-3,0,0),'arm-back':(48,0,0),'weapon':(26,0,0),'arm-front':(-5,-6,0),'leg-front':(6,0,0),'leg-back':(-6,0,0)},w(6))),(38,m({'rig':(1,27,0),'body':(9,0,1),'head':(-3,0,0),'arm-back':(52,0,0),'weapon':(28,0,0),'arm-front':(-5,-6,0),'leg-front':(6,0,0),'leg-back':(-6,0,0)},w(1))),(64,{}),(100,{})]
        g=m({'rig':(0,-4,0),'body':(-2,0,2),'head':(3,0,3),'arm-front':(-5,38,-4),'arm-back':(16,-4,0)},w(2))
    if c=='vio':
        a=[(0,{}),(16,m({'body':(-4,0,0),'arm-back':(-9,0,0),'head':(-2,0,0),'arm-front':(3,0,0)},w(-3))),(25,m({'rig':(0,10,0),'body':(4,0,0),'arm-back':(72,3,0),'head':(3,0,0),'arm-front':(-5,0,0),'leg-back':(-4,0,0)},w(5))),(42,m({'rig':(0,10,0),'body':(4,0,0),'arm-back':(68,3,0),'head':(3,0,0),'arm-front':(-4,0,0),'leg-back':(-4,0,0)},w(-1))),(66,{}),(100,{})]
        g=m({'rig':(0,-8,0),'body':(-5,0,0),'head':(4,0,0),'arm-front':(-24,10,0),'arm-back':(8,0,0)},w(4))
    if c=='yuno':
        a=[(0,{}),(18,m({'body':(-4,0,0),'head':(-3,0,0)},both(-6,0,-2),w(-2))),(27,m({'rig':(0,10,0),'body':(5,0,0),'head':(3,0,0)},both(10,3,2),w(3))),(42,m({'rig':(0,10,0),'body':(5,0,0),'head':(3,0,0)},both(8,3,2),w(-1))),(66,{}),(100,{})]
        g=m({'rig':(0,-7,0),'body':(-4,0,0),'head':(4,0,0)},both(-5,2,-3),w(3))
    if c=='jack':
        a=[(0,{}),(16,m({'body':(-5,0,0),'arm-back':(14,0,0),'head':(-3,0,0),'weapon':(-120,-10,24)},w(-4))),(23,m({'rig':(0,8,0),'body':(6,0,0),'arm-back':(-10,0,0),'head':(3,0,0),'weapon':(80,0,0),'arm-front':(5,0,0)},w(6))),(34,m({'rig':(0,8,0),'body':(6,0,0),'arm-back':(24,0,0),'head':(3,0,0),'weapon':(720,150,120),'arm-front':(5,0,0)},w(1))),(35,m({'rig':(0,8,0),'body':(6,0,0),'arm-back':(24,0,0),'head':(3,0,0),'weapon':(720,320,160)},w(1))),(56,{'weapon':(720,0,-120)}),(66,{'weapon':(720,0,0)}),(100,{'weapon':(720,0,0)})]
        g=m({'rig':(0,-10,0),'body':(-8,0,0),'head':(6,0,0),'arm-back':(38,0,0),'arm-front':(-20,0,0),'weapon':(0,-6,-6)},w(5))
    M['attack']=(2.4,a)
    h=dict(g);h['rig']=(g['rig'][0],g['rig'][1]-3,0)
    M['guard']=(2.6,[(0,{}),(16,g),(34,g),(38,h),(43,g),(68,g),(88,{}),(100,{})])
    P={'head':(0,0,-46),'arm-front':(0,-74,0),'arm-back':(0,74,0),'leg-front':(0,-34,28),'leg-back':(0,34,28),'sway-head':(0,-34,-8),'sway':(0,0,52),'sway-back':(0,-104,70),'weapon':(0,40,10)}
    if c=='noa':P.update({'arm-front':(0,-96,-16),'weapon':(0,10,-54),'arm-back':(0,64,10),'leg-front':(0,-60,22),'leg-back':(0,40,28)})
    if c=='vio':P.update({'weapon':(0,-62,36),'sway':(0,0,0),'sway-back':(0,170,0),'leg-front':(0,8,28),'leg-back':(0,20,28),'arm-front':(0,-70,-20)})
    if c=='yuno':P.update({'sway-back':(0,0,36),'arm-front':(0,-120,-10),'arm-back':(0,64,40),'weapon':(0,92,-10),'sway':(0,90,-84),'head':(0,0,-40)})
    if c=='jack':P.update({'weapon':(0,20,-24),'sway':(0,-60,16),'sway-back':(0,104,24),'leg-front':(0,16,30),'leg-back':(0,-18,30)})
    M['parts']=(0,[(0,P)])
    return M
VIEW={'parts':'-170 -80 600 500'}
def css(c,piv,glow):
    """piv：部品 → 回転の中心（絵の中の座標）"""
    f=lambda v:('%.2f'%v).rstrip('0').rstrip('.') if v else '0'
    sel=lambda n:'.body' if n=='body' else '#'+n
    o=[''.join(f'{sel(n)}{{transform-origin:{f(x)}px {f(y)}px}}' for n,(x,y) in piv.items())]
    o.append('view:target~image,view:target~use,view:target~path{display:none}'+f'view:target~#rig{{filter:drop-shadow(0 0 5px {glow}88)}}')
    for k,(sec,K) in motions(c).items():
        names=[n for n in piv if any(any(p.get(n,(0,))) or len(p.get(n,()))>4 for _,p in K)]
        for n in names:
            sk=any(len(p.get(n,()))>3 and p[n][3] for _,p in K)
            def tr(p):
                q=p.get(n,(0,0,0));z=[]
                if any(len(p.get(n,()))>2 and any(p[n][1:3]) for _,p in K):z.append(f'translate({f(q[1])}px,{f(q[2])}px)')
                if any(p.get(n,(0,))[0] for _,p in K):z.append(f'rotate({f(q[0])}deg)')
                if sk:z.append(f'skewX({f(q[3] if len(q)>3 else 0)}deg)')
                if any(len(p.get(n,()))>5 for _,p in K):z.append(f'scaleY({f(q[5]) if len(q)>5 else 1})')
                return 'transform:'+' '.join(z)+(f';opacity:{q[4] if len(q)>4 else 1}' if any(len(p.get(n,()))>4 for _,p in K) else '')
            if not sec:o.append(f'#{k}:target~#rig {sel(n)}{{{tr(K[0][1])}}}');continue
            s=[]
            for i,(t,p) in enumerate(K):
                v=tr(p)
                if s and s[-1][1]==v and i<len(K)-1 and s[-1][1]==tr(K[i+1][1]):continue
                s.append((t,v))
            d={}
            for t,v in s:d.setdefault(v,[]).append(f(t)+'%')
            o.append(f'@keyframes {c}-{k}-{n}{{'+''.join(','.join(t)+'{'+v+'}' for v,t in d.items())+'}')
            tgt=f'#{k}:target~#rig' if n=='rig' else f'#{k}:target~#rig {sel(n)}'
            o.append(f'{tgt}{{animation:{c}-{k}-{n} {f(sec)}s ease-in-out infinite}}')
    return ''.join(o)
