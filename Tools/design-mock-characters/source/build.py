"""絵を作り直す：python3 build.py（要 pip install shapely）。characters/<id>.svg を上書きする。
ゲームには入れない。残り15人を同じ線・影で描くための道具"""
import pathlib, chars
out = pathlib.Path(__file__).resolve().parent.parent / 'characters'
for k, f in chars.ALL.items():
    (out / f'{k}.svg').write_text(f(), encoding='utf-8')
