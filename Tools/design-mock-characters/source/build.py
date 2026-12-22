"""絵を作り直す：python3 build.py [id…]（要 pip install shapely numpy opencv-python-headless pillow）
characters/<id>.svg を上書きする。ゲームには入れない。残り15人を同じ塗りで描くための道具"""
import pathlib, sys
sys.dont_write_bytecode=True
import chars, paint
chars.Scene=paint.Paint;chars.eye=paint.eye;chars.patch=paint.star
out=pathlib.Path(__file__).resolve().parent.parent/'characters'
for k,f in chars.ALL.items():
    if len(sys.argv)<2 or k in sys.argv[1:]:(out/f'{k}.svg').write_text(f(),encoding='utf-8')
