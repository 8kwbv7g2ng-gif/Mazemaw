"""ポーズを選ぶためのラフ（1人5案）を ../poses/ に書き出す。顔は chars.py の絵をそのまま使う"""
import pathlib, re, sys
sys.dont_write_bytecode=True
import ink, chars
from ink import *
SRC=pathlib.Path(chars.__file__).read_text(encoding='utf-8')
END=dict(kiri='# 手前の腕',noa='# 右の肩当て',vio='# 腕から床まで',yuno='# うで',jack='# 前の腕')
SC=dict(kiri=.94,noa=.78,vio=.9,yuno=.85,jack=.95)
def parts(id):
    b=SRC.split(f'def {id}():')[1].split('\ndef ')[0].split('\n')
    i=next(k for k,l in enumerate(b) if 'pl=lambda' in l);j=next(k for k in range(i,len(b)) if END[id] in b[k])
    cut=next((k for k in range(i,j) if '# 帽子' in b[k]),j)
    u=lambda ls:'\n'.join(l[4:] for l in ls)
    return b[1][4:],u(b[i+1:cut]),u(b[cut:j])
class Fig:
    def __init__(s,id,seed,top,leg,boot,skin,w):
        s.id=id;s.S=Scene(seed,id);s.c=(top,leg,boot,skin);s.w=w;s.pal,s.hd,s.ht=parts(id)
    def head(s,x,y,rot=0,flip=False,hat=True,face=True):
        g=dict(vars(chars));exec(s.pal,g);g['S']=s.S;g['pl']=lambda q:place(q,x,y,rot,SC[s.id],flip)
        if face:exec(s.hd,g)
        if hat:exec(s.ht,g)
    def arm(s,sh,e,h,c=None,hand=True,cuff=None):
        w=s.w[0];s.S.limb([(*sh,w),(*e,w*.92),(*h,w*.66)],c or s.c[0],sh=6)
        if cuff:
            m=((e[0]+h[0])/2,(e[1]+h[1])/2);s.S.limb([(*m,w*.86),(*h,w*.72)],cuff,sh=3,lw=3)
        if hand:s.hand(*h,math.degrees(math.atan2(h[1]-e[1],h[0]-e[0])))
    def hand(s,x,y,r=0):
        a=math.radians(r);s.S.shape(place("-9,-8 2,-10 10,-7 12,1 9,8 0,10 -9,8",x+math.cos(a)*8,y+math.sin(a)*8,r,s.w[3]),s.c[3],sh=3)
    def palm(s,x,y,r=0):
        s.S.shape(place("-8,8! -10,-4 -17,-14! -12,-17! -6,-9! -8,-25! -2,-26! 1,-10! 4,-27! 10,-25! 8,-9! 14,-20! 19,-17! 13,-3 8,8!",x,y,r,.9*s.w[3]),s.c[3],sh=3)
    def leg(s,h,k,a,d=1,r=0,boot=True):
        w=s.w[1];s.S.limb([(*h,w),(*k,w*.85),(*a,w*.52)],s.c[1],sh=6)
        if boot:
            z=w/18;s.S.limb([(k[0]*.45+a[0]*.55,k[1]*.45+a[1]*.55,w*.72),(*a,w*.6)],s.c[2],sh=4)
            s.S.shape(place("-11,-8! 11,-8! 15,6 31,13 33,22! -13,22! -15,8",a[0],a[1]+4,r,z,d<0),s.c[2],sh=4)
    def body(s,n,h,c=None):
        w=s.w[2];s.S.limb([(n[0],n[1]+2,w*.72),(n[0]*.7+h[0]*.3,n[1]*.7+h[1]*.3,w),(n[0]*.25+h[0]*.75,n[1]*.25+h[1]*.75,w*.82),(h[0],h[1]+14,w*.86)],c or s.c[0],sh=8)
    def neck(s,x,y,c,z=1):s.S.shape(place("-28,-4 -14,-15 16,-14 28,0 14,13 -14,12",x,y,0,z),c,sh=5);s.S.fold(place("-20,-2 0,5 20,0",x,y,0,z),2.4)
    def out(s,sx,sw,dx=0):return s.S.svg((sx,sw),s.id,dx=dx)
ST_=chars.STEEL;LE=chars.LEATHER;WH=chars.WHITE;MP='#ead8ab'
def crate(S,x,y,w,h):
    S.shape(f"{x},{y}! {x+w},{y}! {x+w},{y+h}! {x},{y+h}!",LE,sh=8);S.ink(f"{x},{y+h*.33} {x+w},{y+h*.33}",2.4,taper=(1,1));S.ink(f"{x},{y+h*.67} {x+w},{y+h*.67}",2.4,taper=(1,1))
# ───── キリ
def K():
    F=Fig('kiri',3,'#3a3a45','#3a3a45','#3a3a45','#e3b98f',(14,20,30,1));F.G='#9a9c9b';F.A='#e0913a';return F
def kn(F,x,y,r,L=56):
    F.S.shape(place(f"-5,0! -6,{-L*.62}! 1,{-L}! 6,{-L*.55}! 5,0!",x,y,r),ST_,sh=4);F.S.shape(place("-9,-3! 9,-3! 9,4! -9,4!",x,y,r),F.A,sh=0,lw=3)
def fan(F,x,y,rs):
    for r in rs:kn(F,x,y,r,52)
def belt(F,x,y,r=0,w=30):F.S.shape(place(f"{-w},-8! 0,-3 {w},-8! {w},8! 0,13 {-w},8!",x,y,r),F.A,sh=4)
def scarf(F,p):F.S.shape(p,F.G,sh=6)
def kb(F,n,h,r=0):F.body(n,h);belt(F,h[0],h[1]+6,r)
def k1():   # 低く構える：前の小刀は顔の前、後ろの小刀は腰に引く
    F=K();scarf(F,"126,168 96,150 62,142 18,116! 30,140 16,158! 58,168 94,178 124,190");fan(F,88,240,(-96,-118,-140));F.arm((156,170),(192,204),(214,172),cuff=F.G);F.leg((106,240),(74,280),(44,328));kb(F,(140,162),(116,232),18);F.leg((122,244),(176,262),(176,328));F.neck(148,160,F.G);F.head(162,117,8);kn(F,224,168,150,54);F.hand(212,170,-50);kn(F,58,214,-122);F.arm((124,174),(92,206),(70,206),cuff=F.G);return F.out(118,104,2)
def k2():   # 二本の小刀を顔の前で交差
    F=K();scarf(F,"122,150 96,140 60,150 20,134! 34,156 20,174! 60,176 96,170 124,172");fan(F,96,226,(-70,-94,-118));F.arm((156,160),(200,180),(214,146),cuff=F.G);kn(F,218,136,-30,62);F.leg((112,228),(88,276),(68,328));kb(F,(136,146),(120,220),12);F.leg((126,232),(166,268),(164,328));F.neck(142,142,F.G);F.head(152,99,4);kn(F,194,146,36,62);F.arm((120,158),(140,204),(186,158),cuff=F.G);return F.out(118,90)
def k3():   # 前の手を開いて間合いを測り、小刀は後ろへ振りかぶる
    F=K();scarf(F,"118,166 90,176 60,206 24,210! 40,226 34,246! 72,232 102,206 126,186");fan(F,96,248,(-86,-110,-134));F.arm((156,170),(194,182),(220,158),hand=False,cuff=F.G);F.palm(228,146,20);F.leg((108,244),(76,284),(46,328));kb(F,(140,164),(116,236),16);F.leg((124,248),(174,268),(172,328));F.neck(146,160,F.G);F.head(158,117,4);kn(F,94,96,58,64);F.arm((122,170),(82,152),(86,104),cuff=F.G);return F.out(116,104)
def k4():   # 腰の小刀に手をかけ、抜く直前
    F=K();scarf(F,"136,186 100,164 72,126 30,104! 44,128 32,148! 64,154 92,190 130,208");F.arm((162,192),(196,222),(224,214),cuff=F.G);F.leg((98,254),(62,284),(32,328));kb(F,(148,184),(108,246),30);F.leg((114,258),(176,266),(186,328));F.neck(156,182,F.G);F.head(174,142,10);fan(F,92,250,(-72,-94,-116,-138));F.arm((128,190),(82,196),(76,240),cuff=F.G);return F.out(120,108)
def k5():   # 投げる構え：指のあいだに小刀を三本
    F=K();scarf(F,"118,152 92,162 66,190 28,190! 44,208 36,228! 74,214 100,190 126,174");F.arm((154,158),(194,156),(228,150),cuff=F.G);F.leg((110,230),(86,280),(60,328));kb(F,(136,148),(116,222),12);F.leg((124,234),(162,272),(170,328));F.neck(142,144,F.G);F.head(154,101,2)
    for r in(-78,-52,-26):kn(F,62,92,r,54)
    F.arm((118,158),(76,152),(68,106),cuff=F.G);return F.out(118,92)
# ───── ノア
def N():
    F=Fig('noa',7,'#5b84a8','#5b84a8','#48698a','#d9a679',(18,24,44,1.12));F.A='#e3bd58';return F
def shield(F,x,y,r=0,s=1):
    S=F.S;q=lambda p:place(p,x,y,r,s)
    S.shape(q("-46,-102! -26,-114! -18,-96 2,-94 12,-116! 42,-124! 52,-46 46,46 20,116! 2,122 -24,114! -44,50 -52,-36"),'#5b84a8',sh=8)
    S.shape(q("-36,-86! -22,-90 2,-82 18,-102 34,-108! 40,-44 35,36 12,100! 2,106 -16,98! -32,44 -39,-32"),'#48698a',sh=5,sil=False);S.shape(q("-14,-72! 18,-76! 18,-60! -13,-56!"),INK,sh=0,sil=False)
    S.shape(q("-49,-40! 0,-30 52,-46! 51,-22 0,-5 -48,-16!"),F.A,sh=4,sil=False);S.shape(q("-41,48! 0,57 45,44! 40,67 0,80 -34,71!"),F.A,sh=4,sil=False);S.ink(q("-22,-10 -4,16 12,46"),4);S.ink(q("-10,-14 8,12 23,40"),3.6);S.ink(q("4,-16 19,6 32,30"),3.4)
def cape(F,p):F.S.shape(p,F.A,sh=9)
def tors(F,n,h):
    F.body(n,h);F.S.shape(place("-40,-8! 0,2 40,-8! 40,6! 0,16 -40,6!",h[0],h[1],math.degrees(math.atan2(n[0]-h[0],h[1]-n[1]))),LE,sh=4)
def pad(F,x,y,r=0):F.S.shape(place("-26,14 -24,-10 0,-24 24,-10 28,14! 0,8 -20,26!",x,y,r),'#5b84a8',sh=7)
def n1():   # 盾を前に、拳を引いて構える
    F=N();cape(F,"84,140! 56,190 20,250 8,296! 30,290! 48,308! 74,284! 104,240! 116,160");F.arm((146,154),(168,190),(180,200));F.leg((92,246),(64,286),(38,328));F.leg((128,246),(168,278),(160,328));tors(F,(120,148),(108,228));F.neck(128,132,F.A);F.head(134,99,6);shield(F,192,236,4,.98);F.arm((86,162),(42,192),(34,144));pad(F,82,154,-8);return F.out(118,112)
def n2():   # 盾を斜め上に掲げ、上からの一撃を受ける
    F=N();cape(F,"80,176! 48,220 18,290! 40,304! 64,300! 98,270! 110,196");F.leg((92,264),(60,292),(34,328));F.leg((126,264),(172,284),(168,328));tors(F,(116,182),(108,250));F.neck(120,168,F.A);F.head(116,137,-8);shield(F,184,136,26,.84);F.S.shape('146,150! 140,166 144,182! 158,182 164,166 160,150',F.c[3],sh=3);F.arm((84,192),(104,232),(148,214));pad(F,78,186,-10);return F.out(112,108,-8)
def n3():   # 盾を正面に、両手で支えてどっしり
    F=N();cape(F,"78,138! 50,210 30,296! 56,286! 78,300! 180,298! 204,286! 228,296! 206,210 176,138");F.leg((100,244),(66,282),(56,328),-1);F.leg((156,244),(190,282),(200,328));tors(F,(128,146),(128,228));F.neck(128,128,F.A);F.head(132,96,0);F.arm((172,160),(204,200),(176,232));F.arm((84,160),(52,200),(80,232));shield(F,128,252,0,.86);F.hand(82,232,0);F.hand(172,232,180);pad(F,78,152,-8);pad(F,178,152,8);return F.out(128,108)
def n4():   # 盾を後ろに引いて溜め、殴りかかる直前
    F=N();cape(F,"84,150! 50,170 12,178! 22,200! 8,222! 44,226! 84,216! 112,176");F.arm((152,162),(194,178),(222,150));F.leg((96,248),(62,284),(32,328));F.leg((130,248),(178,272),(178,328));tors(F,(130,152),(112,230));F.neck(138,136,F.A);F.head(146,103,8);shield(F,68,218,-16,.84);F.arm((98,164),(84,212),(70,226),hand=True);pad(F,94,156,-8);return F.out(118,112)
def n5():   # 盾を肩に預けた半身。前の手で「来い」と招く
    F=N();shield(F,86,200,-20,.88);F.arm((150,154),(192,176),(222,156),hand=False);F.palm(230,146,14);F.leg((100,244),(80,286),(62,328));F.leg((134,244),(166,282),(166,328));tors(F,(130,146),(120,226));F.neck(134,130,F.A);F.head(142,97,2);F.arm((96,160),(108,204),(70,190));pad(F,92,152,-8);return F.out(118,104)
# ───── ヴィオ
def V():
    F=Fig('vio',11,'#414b8c','#34343f',LE,'#ecc6a2',(13,12,27,.92));F.B2='#5d68ab';return F
def coat(F,p):
    F.S.shape(p,F.c[0],sh=9)
def sheet(F,p,route=()):
    F.S.shape(p,MP,sh=6)
    for i,q in enumerate(route):F.S.ink(q,2.8,'#d8694c' if i==0 else '#6b5330',(.8,.7))
def roll(F,a,b,w=9):F.S.limb([(*a,w),((a[0]+b[0])/2,(a[1]+b[1])/2,w),(*b,w)],'#ddc48f',sh=4)
def vb(F,n,h):F.body(n,h);F.S.shape(place("-25,-6! 0,1 25,-6! 25,5! 0,12 -25,5!",*h),LE,sh=3);F.S.shape(place("-22,-2 0,-16 24,-4 14,14! 2,6! -10,16!",n[0],n[1]),F.B2,sh=4)
# ───── ユノ
def Y():
    F=Fig('yuno',5,'#f4eedf','#f4eedf',LE,'#f0cba9',(12,14,24,.85));F.B='#5fa08f';return F
def staff(F,x,y,r=0,L=250):
    """x,y=石づき、r=傾き"""
    S=F.S;q=lambda p:place(p,x,y,r);S.limb([(*q("0,0")[0][:2],5),(*q(f"1,{-L/2}")[0][:2],5),(*q(f"0,{-L}")[0][:2],5)],LE,sh=3)
    o=-L-58;S.shape(q(f"-6,{o+64}! -16,{o+44} -12,{o+14} 10,{o} 32,{o+12} 34,{o+32}! 26,{o+34}! 22,{o+20} 8,{o+14} -2,{o+24} -4,{o+42} 6,{o+62}!"),LE,sh=4)
    a=q(f"30,{o+36}")[0];S.shape(place("0,0! 10,18 8,30 -1,35 -10,30 -11,18",a[0],a[1]),'#dc8a8c',sh=2.4)
def robe(F,p):F.S.shape(p,F.c[0],sh=12,shc='#c6c0b8')
def bag(F,x,y,r=0):F.S.shape(place("-17,-20! 17,-16! 16,20! -18,16!",x,y,r),LE,sh=4);F.S.ink(place("-17,-4 0,4 16,-1",x,y,r),2.4);F.S.shape(place("-12,-20 -4,-30 8,-27 9,-16!",x,y,r),WH,sh=0,lw=2.8)
def stole(F,p):F.S.shape(p,F.B,sh=4)
def yarm(F,a,e,h,hand=True):F.arm(a,e,h,cuff=F.B,hand=hand)
def ybt(F,*p):
    for x,d in p:F.S.shape(place("-12,-16! 12,-16! 16,2 24,8 24,14! -14,14!",x,342,0,1,d<0),LE,sh=4)
# ───── ジャック
def J():
    F=Fig('jack',9,'#7f9e3a','#4a3b46',LE,'#e0ab7e',(14,16,30,.98));F.B2='#5f7a2c';F.A='#b8436b';return F
def coin(F,x,y,r=0,a=1):F.S.shape(place([(math.cos(t*math.pi/4)*11*a,math.sin(t*math.pi/4)*11,False) for t in range(8)],x,y,r),'#e8c763',sh=2,lw=3.2)
def jb(F,n,h,tail):
    F.S.shape(tail,F.B2,sh=8);return lambda:(F.body(n,h),F.S.limb([(n[0]+8,n[1]+4,9),((n[0]+h[0])/2+12,(n[1]+h[1])/2,11),(h[0]+12,h[1]+12,12)],F.A,sh=4,lw=3))
ALL=dict(kiri=(k1,k2,k3,k4,k5),noa=(n1,n2,n3,n4,n5))
if __name__=='__main__':
    ink.ST.update(sh=1.15,feather=16,hi=0,mute=.1);out=pathlib.Path(__file__).resolve().parent.parent/'poses';out.mkdir(exist_ok=True)
    for k,fs in ALL.items():
        for i,fn in enumerate(fs,1):(out/f'{k}-{i}.svg').write_text(fn(),encoding='utf-8')
