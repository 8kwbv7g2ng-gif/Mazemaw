"""描き方の見本（5案）を ../styles/ に書き出す"""
import pathlib, ink, chars
V={
'1':dict(line=1.3,out=12),
'2':dict(line=.62,out=4.6),
'3':dict(sh=2.4,dark=.5),
'4':dict(line=.7,out=8.5,wob=2.6,off=(-3.6,3)),
'5':dict(line=.75,out=6,sh=2,wob=1.4,hatch=True,mute=.16,dark=.74),
}
out=pathlib.Path(__file__).resolve().parent.parent/'styles';out.mkdir(exist_ok=True)
for k,v in V.items():
    ink.ST.clear();ink.ST.update(ink.ST0,**v)
    for c in('kiri','yuno'):(out/f'{c}-{k}.svg').write_text(chars.ALL[c](),encoding='utf-8')
