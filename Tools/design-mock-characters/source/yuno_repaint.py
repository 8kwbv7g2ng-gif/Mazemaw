"""ユノ：切り抜いた絵の顔・髪・つえを残し、服・手・かばんを、しわの少ないなめらかな布で描き直す
使い方：python3 yuno_repaint.py 切り抜き.npy [確認用.png]（npy は cutout.cut の結果。535×770）"""
import sys, math
sys.dont_write_bytecode=True
import numpy as np, cv2
from PIL import Image
from ink import P, segs, bez
src=np.load(sys.argv[1]);h0,w0=src.shape[:2];W,H=w0*2,h0*2
rgb=cv2.resize(src[...,:3],(W,H),interpolation=cv2.INTER_LANCZOS4);al0=cv2.resize(src[...,3],(W,H),interpolation=cv2.INTER_CUBIC)
C=np.zeros((H,W,3),np.float32);A=np.zeros((H,W),np.float32);rs=np.random.RandomState(4)
grain=cv2.GaussianBlur(rs.standard_normal((H,W)).astype(np.float32),(0,0),1.1);grain/=grain.std()
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);wash=cv2.resize(rs.standard_normal((16,12)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
el=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
WHITE=((46,54,84),(160,156,162),(236,226,208));BLUE=((7,18,42),(24,62,110),(62,116,172));BACK=((6,14,32),(17,42,78),(38,78,126))
LEA=((26,14,9),(86,53,30),(152,102,58));SKIN=((120,66,48),(212,156,118),(250,210,172));WOOD=((26,16,10),(84,54,33),(142,98,60));LINE=(9,10,18)
def curve(p,closed=True):
    q=P(p) if isinstance(p,str) else p;o=[]
    for s in segs(q,closed):o+=[bez(s,k/14) for k in range(14)]
    if not closed:o.append(q[-1][:2])
    return np.array(o,np.float32)
def fill(c):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.round(c*16).astype(np.int32)],255,cv2.LINE_AA,4);return m
def over(m,c):
    m=m[...,None];C[:]=C*(1-m)+c*m
def stroke(c,w,col=LINE,a=1,taper=True,clip=None):
    """入りと抜きのある、なめらかな線"""
    n=len(c);d=np.gradient(c,axis=0);d/=np.linalg.norm(d,axis=1)[:,None]+1e-6;t=np.linspace(0,1,n);k=w/2*(np.minimum(1,np.minimum(t/.3,(1-t)/.45))*.85+.15 if taper else np.ones(n))
    N=np.stack([-d[:,1],d[:,0]],1)*k[:,None];m=fill(np.concatenate([c+N,(c-N)[::-1]])).astype(np.float32)/255*a
    if clip is not None:m*=clip
    over(m*(A>.3),np.array(col,np.float32))
def part(p,col,R=60,folds=(),line=2.5,tone=0,cast=True,shape=None):
    """面：大きな丸みの影と、数本の大きなひだだけ。folds=[(点,幅,濃さ)]"""
    c=curve(p) if shape is None else shape;m8=fill(c);m=m8.astype(np.float32)/255
    if cast:
        u=cv2.GaussianBlur(np.roll(np.roll(m,9,0),5,1),(0,0),9);C[:]*=(1-.5*u*(1-m)*(A>.4))[...,None]
    dt=cv2.distanceTransform((m8>127).astype(np.uint8),cv2.DIST_L2,5);r=min(R,max(dt.max(),1));t=np.clip(dt/r,0,1);z=cv2.GaussianBlur(r*np.sqrt(1-(1-t)**2),(0,0),max(2,r*.16))
    gy,gx=np.gradient(z);n=1/np.sqrt(gx*gx+gy*gy+1);v=np.clip((gx*.50+gy*.58+.64)*n,0,1)*.92+.05+tone+wash*.03-.05-.10*np.clip((yy-700)/800,-.3,1)+.10*np.clip((560-xx)/330,-1,.4)*0-.13*np.clip((430-xx)/200,0,1)-.10*np.clip((xx-640)/130,0,1)*(yy>560)
    for q,w,k in folds:   # ひだ：片側はくっきり、反対側はやわらかく消える影
        f=curve(q,False);d=np.gradient(f,axis=0);d/=np.linalg.norm(d,axis=1)[:,None]+1e-6;N=np.stack([-d[:,1],d[:,0]],1);s=np.linspace(0,1,len(f));b=np.sin(np.clip(s,0,1)*math.pi*.92+.12)[:,None]*w
        for i in range(5):v-=k/5*fill(np.concatenate([f,(f+N*b*(i+1)/5)[::-1]])).astype(np.float32)/255
        v+=k*.34*cv2.GaussianBlur(fill(np.concatenate([f,(f-N*b*.55)[::-1]])).astype(np.float32)/255,(0,0),w*.16+1)
    v=np.clip(cv2.GaussianBlur(v,(0,0),1.3),0,1)
    q=1/(1+np.exp(-(v-.47)*17));v=v*.5+q*.5   # 明るい面と影の面を、ゆるく分ける
    lo,mi,hi=[np.array(x,np.float32) for x in col];v=v[...,None];o=np.where(v<.5,lo+(mi-lo)*v*2,mi+(hi-mi)*(v*2-1))+grain[...,None]*3.4
    over(m,np.clip(o,0,255));A[:]=np.maximum(A,m)
    for q,w,k in folds:stroke(curve(q,False),max(1.6,min(3,w*.08)),tuple(np.array(col[0])*.62),.75,clip=m)
    if line:stroke(np.concatenate([c,c[:2]]),line,LINE,.95,False)
    return m
def keep(m,I):
    over(m,I);A[:]=np.maximum(A,m)
def shadow(p,k=.6,b=8,within=None):
    m=cv2.GaussianBlur(fill(curve(p)).astype(np.float32)/255,(0,0),b)*(A if within is None else within);C[:]*=(1-(1-k)*m)[...,None]
def soft(p,w,k,within):
    c=curve(p,False);m=np.zeros((H,W),np.uint8);cv2.polylines(m,[np.round(c*16).astype(np.int32)],False,255,int(w),cv2.LINE_AA,4);m=cv2.GaussianBlur(m,(0,0),w*.42).astype(np.float32)/255*within;C[:]*=(1+k*m)[...,None]
# ── くつ
part("385,1440 400,1415 470,1412 492,1450 486,1478! 372,1478! 368,1462",LEA,22);part("560,1440 576,1412 645,1415 668,1448 676,1476! 556,1478!",LEA,22)
# ── 青い上着の後ろ
part("400,740 380,880 340,1040 286,1210 226,1378! 300,1428 390,1412! 760,1412! 772,1390! 756,1220 746,1050 738,860 640,740",BACK,46,[("352,1050 312,1200 270,1370",34,.30),("712,1040 738,1200 752,1370",26,.28)])
# ── 白いすそ（大きなひだだけ）
HEM="262,1346! 340,1392 430,1352! 520,1400 612,1356! 690,1388 744,1336!"
sk=part("430,930 372,1060 318,1200 "+HEM+" 716,1180 686,1040 650,900 540,880",WHITE,120,[("440,1080 412,1220 372,1376",46,.46),("505,1010 498,1190 478,1366",40,.42),("566,1060 574,1220 566,1366",42,.44),("628,1000 650,1190 660,1362",40,.42),("372,1130 340,1240 304,1350",28,.32)])
part("262,1346! 340,1392 430,1352! 520,1400 612,1356! 690,1388 744,1336! 764,1396! 694,1444 616,1410! 522,1456 430,1408! 340,1450 236,1398!",BLUE,30,[("404,1366 398,1390 394,1420",16,.3),("560,1382 562,1405 562,1432",16,.3)])
for q,w,k in(("410,1120 380,1250 340,1370",22,-.28),("470,1150 452,1260 430,1350",20,-.24),("536,1010 530,1190 524,1390",24,-.28),("604,1130 616,1250 618,1350",20,-.26),("690,1060 706,1220 712,1350",26,-.34),("488,1080 478,1220 462,1340",12,.16),("590,1130 594,1240 590,1340",12,.16)):soft(q,w,k,sk)
stroke(curve("254,1364! 340,1408 430,1368! 520,1416 612,1372! 692,1404 750,1354!",False),2.4,(150,186,220),.75,False)
# ── 青い前あわせと、たれた帯
part("488,560 616,560 636,700 640,860 600,960 500,966 478,800",BLUE,50,[("560,640 566,760 556,880",26,.28)])
part("540,672! 536,632! 584,588! 594,628!",LEA,14)
part("434,930! 508,950! 506,1040 500,1150! 470,1112! 436,1136! 428,1030",BLUE,34,[("470,960 470,1030 464,1100",18,.26)]);part("562,950! 640,920! 648,1010 650,1118! 612,1086! 574,1124! 566,1040",BLUE,34,[("606,950 610,1020 606,1076",18,.26)])
for q in("440,1118 470,1096 498,1130","580,1106 612,1070 644,1100"):stroke(curve(q,False),2.2,(150,186,220),.7,False)
# ── 顔・髪・つえは元の絵
hard=(al0>128).astype(np.uint8)*255;sm=cv2.morphologyEx(cv2.morphologyEx(hard,cv2.MORPH_CLOSE,el(5)),cv2.MORPH_OPEN,el(15));sm=np.clip((cv2.GaussianBlur(sm,(0,0),3).astype(np.float32)-112)/36,0,1)
def zone(p,b=2):
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.array(p,np.int32)],255);return cv2.GaussianBlur(m,(0,0),b).astype(np.float32)/255
wd=cv2.bilateralFilter(cv2.bilateralFilter(cv2.morphologyEx(rgb,cv2.MORPH_CLOSE,el(3)),0,20,4),0,20,4).astype(np.float32)
edge=np.clip(1-cv2.distanceTransform((sm>.5).astype(np.uint8),cv2.DIST_L2,5)/9,0,1)[...,None];wd=wd*(1-edge)+cv2.GaussianBlur(cv2.morphologyEx(rgb,cv2.MORPH_OPEN,el(11)),(0,0),1.5).astype(np.float32)*edge
gem=zone([(795,268),(905,268),(905,440),(795,440)],2)[...,None];wd=wd*(1-gem)+cv2.bilateralFilter(rgb,0,18,3).astype(np.float32)*gem
part("722,690 760,690 758,900 754,1200 750,1468! 726,1468! 726,1200 722,900",WOOD,13,[("742,1020 740,1120 742,1240",7,.3),("734,1250 738,1340 734,1430",7,.3)])
keep(sm*zone([(640,30),(910,30),(910,450),(800,450),(790,712),(690,712),(655,300)]),wd)
hd=al0.astype(np.float32)/255*zone([(345,200),(690,200),(690,440),(612,480),(560,520),(470,520),(395,490),(345,440)]);keep(hd,rgb.astype(np.float32))
# ── 奥のそで
part("596,560 640,584 684,650 716,712! 706,784! 660,790 626,770 608,690 598,620",WHITE,46,[("622,600 650,670 676,770",24,.38)])
part("682,704! 716,700! 722,780! 690,794!",BLUE,16)
# ── 手：つえを包むなめらかな指
def hand(x,y,s=1,flip=1):
    q=lambda t:' '.join(f'{x+a*s*flip:.1f},{y+b*s:.1f}'+'!'*c for a,b,c in P(t))
    part(q("-42,-26 -20,-38 14,-40 36,-30 42,0 36,30 10,42 -22,40 -42,24"),SKIN,26)
    for i,(a,b,l) in enumerate(((-26,-1,1),(-9,3,1),(8,2,1),(24,-3,.9))):
        part(q(f"{-22+b},{a-9} {8},{a-10} {34*l+b},{a-8} {40*l+b},{a} {34*l+b},{a+8} {8},{a+9} {-22+b},{a+8} {-27+b},{a}"),SKIN,10,line=1.5,cast=False)
    part(q("-40,-20 -26,-36 -4,-42 14,-38 16,-28 0,-25 -14,-16 -24,-2 -38,0"),SKIN,12,line=1.7)
hand(744,748,1.0)
part("704,872! 742,866 770,872! 772,940 768,1012! 738,1018 706,1012! 702,940",WHITE,26,[("706,914 736,906 768,888",12,.3),("705,950 736,942 769,924",12,.3),("706,986 738,978 769,960",12,.3)])
# ── 手前の大きなそで
sl=part("408,548 392,640 384,730 402,820 440,896 500,958! 556,936 594,862 606,784! 566,744 534,676 512,600 470,548",WHITE,92,[("452,600 440,720 476,850",44,.34),("410,700 432,812 496,916",36,.40),("520,700 534,780 520,880",30,.30)])
for q,w,k in(("418,790 452,870 506,944",34,-.42),("468,640 458,740 492,840",22,-.18),("560,770 552,840 520,900",22,-.24),("440,590 424,680 428,760",16,.12)):soft(q,w,k,sl)
part("602,780! 700,764! 686,830 650,902 596,956 502,962! 556,916 590,850",BLUE,34,[("640,790 622,860 570,926",22,.28)])
stroke(curve("686,782 672,834 638,894 590,940 530,950",False),2.6,(150,186,220),.8,False)
hand(716,824,1.0)
# ── かばんと、丸めた包帯
part("392,770! 414,764! 420,900! 398,900!",LEA,10)
part("300,846 312,814 346,804 380,816 390,850 380,884 312,888",WHITE,36);stroke(curve("326,850 338,832 360,836 364,856 346,866 338,852 348,846",False),2.4,(92,96,116),.85)
part("276,880! 414,876! 420,960 414,1048 392,1062 300,1060 276,1046 270,960",LEA,34)
part("414,936! 456,930! 460,994 416,1002!",LEA,18)
part("270,876! 418,872! 416,944 384,968 346,978 304,968 272,942",LEA,30,tone=.06);stroke(curve("280,936 308,958 346,967 382,958 408,936",False),2,(206,160,104),.7,False)
part("334,958! 358,958! 358,990! 334,990!",((92,62,24),(190,142,66),(244,208,132)),9,line=2.4)
# ── えりまき：太い流れが3本だけ
part("404,496 440,474 488,484 534,502 584,488 624,504 646,552 624,592 560,600 492,586 432,574 394,544",WHITE,34,[("414,520 480,548 556,552 632,528",26,.36),("408,552 470,572 540,582 610,580",18,.28),("470,490 520,518 580,512",16,.24)])
shadow("440,470 600,470 590,500 520,512 450,496",.72,7)
# ── 輪郭の光（元の絵と同じ青い逆光）
a8=(A>.5).astype(np.uint8);d=cv2.distanceTransform(a8,cv2.DIST_L2,5);body=1-np.clip(hd+gem[...,0],0,1);C+=(np.exp(-((d-4.2)/2)**2)*(A>.5)*body*(.62+.2*wash))[...,None]*np.array([92,160,190],np.float32)*1.0
out=np.dstack([np.clip(C,0,255),A*255]).astype(np.uint8);
if __name__=='__main__':
    import cutout
    s=Image.fromarray(out).resize((int(w0*1.5),int(h0*1.5)),Image.LANCZOS);cutout.K/=1.5
    (cutout.OUT/'yuno.svg').write_text(cutout.svg('yuno','ユノ',np.asarray(s)),encoding='utf-8')
    if len(sys.argv)>2:v=out[...,:3]*(out[...,3:]/255.)+np.array([18,58,78])*(1-out[...,3:]/255.);Image.fromarray(v.astype(np.uint8)).save(sys.argv[2])
