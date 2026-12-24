import sys,json,importlib.util; import numpy as np; from PIL import Image,ImageFilter
R="/home/user/mazemaw/"; W="/tmp/claude-0/s/827564729091/scratchpad/mq/cmp/idle/"
sp=importlib.util.spec_from_file_location("m",R+"tools/make-frame-art.py"); m=importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
im=Image.open(R+"Tools/character-src/noa/stand.webp").convert("RGB").resize((2000,1125),Image.LANCZOS)
a=np.asarray(im).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]; o=np.maximum(r,b)
al=np.clip((230-(g-o)*1.6)/150,0,1); al=np.asarray(Image.fromarray((al*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))).astype(float)/255
al=al*m.biggest(al>.4); c=a.copy(); c[...,1]=np.minimum(g,o*1.02+2)
big=np.dstack([c,al*255])
J=dict(hip=[1030,610],neck=[1065,335],top=[1045,195],sh=[975,365],el=[925,530],wr=[990,475],po=[1085,522],ti=[688,100],s0=[1235,245],s1=[1210,940],sw=95,h1=[1000,650],k1=[1005,820],a1=[910,965],t1=[965,1045],h2=[1110,660],k2=[1120,830],a2=[1120,970],t2=[1235,1012],cl=[1110,740])
P=dict(arm=[(675,90),(700,90),(800,205),(868,278),(898,309),(915,328),(946,363),(958,373),(977,391),(990,387),(1013,367),(1013,359),(1028,359),(1029,375),(1017,377),(995,402),(983,417),(1006,406),(1020,409),(1033,427),(1043,441),(1049,458),(1048,472),(1054,480),(1077,503),(1090,508),(1093,514),(1085,520),(1092,529),(1087,532),(1080,524),(1070,530),(1067,520),(1038,487),(1028,493),(1014,507),(993,512),(992,522),(978,543),(950,558),(948,572),(915,570),(886,540),(878,518),(877,500),(886,481),(899,470),(912,464),(952,460),(958,454),(966,450),(968,438),(981,424),(968,423),(951,438),(936,452),(937,461),(921,462),(919,454),(921,448),(932,446),(955,418),(955,409),(939,400),(919,377),(896,352),(868,322),(675,115)],
 shield=[(1160,330),(1192,325),(1194,228),(1215,228),(1264,268),(1274,314),(1294,312),(1292,500),(1270,620),(1250,830),(1214,955),(1192,925),(1180,885),(1172,860),(1168,700),(1172,565),(1152,520),(1156,420)],
 under=[[(925,330),(975,400),(1000,400),(1000,480),(960,470),(900,440),(890,380)],[(985,400),(1060,430),(1095,540),(1040,560),(960,570),(945,560),(960,470)],[(1150,515),(1192,530),(1192,900),(1165,880)]])
parts=m.split(big,P)
import cv2
yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; isblue=(c[...,2]-c[...,0])>34
arm=m.shape((2000,1125),[P["arm"]]); A0=np.asarray(parts["arm"]).copy(); A0[...,3]=(al*arm*255).clip(0,255); parts["arm"]=Image.fromarray(A0)
# 体：腕と剣に隠れた所は、いちばん近い見える所を鏡のように折り返して写す（模様が残るので、ぼやけない）
sh=m.shape((2000,1125),[P["shield"]]); cover=cv2.dilate((arm>.02).astype(np.uint8),np.ones((9,9),np.uint8))>0
B0=np.asarray(parts["body"]).copy().astype(float); inside=m.shape((2000,1125),[[(914,327),(1000,300),(1060,395),(1120,470),(1120,560),(1080,600),(960,596),(948,575),(925,560),(900,500),(888,430),(889,372),(897,351)]])>.5
known=(al>.97)&~cover&(sh<.02)&isblue
_,lab=cv2.distanceTransformWithLabels((~known).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
ky,kx=np.nonzero(known); ly=np.zeros(lab.max()+1,int); lx=ly.copy(); ly[lab[ky,kx]]=ky; lx[lab[ky,kx]]=kx
ny,nx=ly[lab],lx[lab]; ry,rx=np.clip(2*ny-yy,0,1124),np.clip(2*nx-xx,0,1999); ok=known[ry,rx]; ry,rx=np.where(ok,ry,ny),np.where(ok,rx,nx)
T=c-cv2.GaussianBlur(c,(0,0),9); tx=T[430:560,1060:1130] if False else T[600:690,945:1045]; tx=np.vstack([np.hstack([tx,tx[:,::-1]]),np.hstack([tx[::-1],tx[::-1,::-1]])]); tx=np.tile(tx,(7,10,1))[:1125,:2000]; F=cv2.GaussianBlur(m.fill(c,known.astype(float)).astype(np.float32),(0,0),6)+tx*.8
hid=inside&cover&(sh<.02); B0[hid,:3]=F[hid]*.94; B0[hid,3]=255
out_=cover&~inside; B0[out_,3]=0
parts["body"]=Image.fromarray(B0.clip(0,255).astype(np.uint8)); out={}; X=0; H=0; crops=[]
for n,q in parts.items():
    bb=q.getchannel("A").point(lambda v:255*(v>8)).getbbox(); bb=(bb[0]-3,bb[1]-3,bb[2]+3,bb[3]+3); k=q.crop(bb); crops.append((k,X)); out[n]=[X,0,*k.size,bb[0],bb[1]]; X+=k.width+4; H=max(H,k.height)
A=Image.new("RGBA",(X,H)); [A.paste(k,(x,0)) for k,x in crops]; A.save(W+"atlas.png")
json.dump({"size":[X,H],"poses":{"0":{"joints":J,"behind":False,"parts":out}}},open(W+"sheet.json","w"))
B=Image.new("RGBA",A.size,"#a06060"); B.alpha_composite(A); B.convert("RGB").save(W+"atlas_v.png")
