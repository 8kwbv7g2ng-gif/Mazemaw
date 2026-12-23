"""確定した5枚の画像から、部品に分けた characters/<id>.svg を作る
使い方：python3 build_rig.py 画像の置き場所 [kiri noa vio yuno jack]
置き場所には <id>.webp（ユーザーから受け取った画像）を置く。要 rembg[cpu] opencv-python-headless pillow gcc"""
import sys,io,re,base64,pathlib,json
sys.dont_write_bytecode=True
import numpy as np,cv2
from PIL import Image
import rig,motion
OUT=rig.H.parent/'characters'
SRC={'kiri':('キリ',322,(0,0,1280,1895)),'noa':('ノア',320,(0,0,1344,1792)),'vio':('ヴィオ',322,(0,0,1296,1904)),'yuno':('ユノ',347,(0,0,1296,1885)),'jack':('ジャック',326,(0,0,1232,1792))}
def source(id,d):   # 切り抜いた絵（1あたり3ピクセル）。1度作ったら <id>.png を使い回す
    q=pathlib.Path(d)/f'{id}.png'
    if not q.exists():
        import cutout;from rembg import remove
        _,hh,b=SRC[id];p=Image.open(pathlib.Path(d)/f'{id}.webp').convert('RGB').crop(b)
        m=np.asarray(remove(p,session=cutout.S[0],only_mask=True));y=np.where((m>128).sum(1)>2)[0];s=hh*3/(y.max()-y.min()+1);p=p.resize((round(p.width*s),round(p.height*s)),Image.LANCZOS)
        r=cutout.fix(id,cutout.cut(p,(0,0,*p.size)),s);a=r[...,3];ys,xs=np.where(a>128);r=r[max(0,ys.min()-2):ys.max()+3,max(0,xs.min()-2):xs.max()+3];Image.fromarray(r).save(q)
    return np.asarray(Image.open(q))
def b64(r):
    f=io.BytesIO();Image.fromarray(r).save(f,'WEBP',quality=86,method=6,alpha_quality=90);return base64.b64encode(f.getvalue()).decode()
def build(id,d):
    im=source(id,d);h,w=im.shape[:2];X,Y=130-w/6,357-h/3;parts,Z,V=rig.cut(id,im);n2=lambda v:('%.2f'%v).rstrip('0').rstrip('.')
    old=(OUT/f'{id}.svg').read_text(encoding='utf-8')   # 背景・影絵・光は、前のファイルのまま使う
    bg=re.search(r'<image id="%s-clear".*?/>'%id,old).group(0);fl=re.search(r'<filter.*?</filter>',old).group(0);glow=re.search(r'<use .*?/>',old).group(0);sil=re.search(r'<path id="%s-sil".*?/>'%id,old).group(0);col=re.search(r'fill:(#\w+)',glow).group(1)
    piv={k.replace('_','-'):(X+x/3,Y+y/3) for k,(x,y) in motion.PIVOT[id].items()};piv['rig']=(130,354)
    def g(n,inner=''):
        r=parts.get(n);s=''
        if r is not None:
            ys,xs=np.where(r[...,3]>0);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1;c=r[y0:y1,x0:x1];s=f'<image x="{n2(X+x0/3)}" y="{n2(Y+y0/3)}" width="{n2((x1-x0)/3)}" height="{n2((y1-y0)/3)}" href="data:image/webp;base64,{b64(c)}"/>'
        a,b=(inner,s) if inner and (n!='head' or 'sway-head' in rig.P[id].get('under',())) else (s,inner)
        return f'<g id="{n}">{a}{b}</g>\n'
    seen=set();o=''
    for e in rig.P[id]['z']:
        if isinstance(e,tuple):
            t=''
            for n in e[1]:
                a,_,b=n.partition('/');t+=g(a,g(b) if b else '');seen|={a,b}
            o+=f'<g class="body" id="{e[0]}">\n{t}</g>\n'
        else:o+=g(e);seen.add(e)
    for n in rig.NAMES:
        if n not in seen:o=o.replace('<g class="body" id="body-back">\n',f'<g class="body" id="body-back">\n<g id="{n}"></g>\n')
    views=''.join(f'<view id="{k}" viewBox="{motion.VIEW.get(k,"-120 -50 500 440")}"/>' for k in('idle','attack','guard','damage','down','parts'))
    t=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 380" role="img" aria-label="{SRC[id][0]}"><style>#{id}-clear:target,#{id}-sil:target~*{{display:none}}{motion.css(id,piv,col)}</style>\n{views}\n{bg}{fl}{glow}{sil}\n<g id="rig">\n{o}</g></svg>')
    (OUT/f'{id}.svg').write_text(t,encoding='utf-8');print(id,len(t),'css',len(motion.css(id,piv,col)));return {k:[round(a,1),round(b,1)] for k,(a,b) in piv.items()}
if __name__=='__main__':
    print(json.dumps({k:build(k,sys.argv[1]) for k in sys.argv[2:] or SRC},ensure_ascii=False))
