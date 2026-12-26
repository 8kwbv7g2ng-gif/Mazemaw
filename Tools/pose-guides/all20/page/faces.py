"""確認ページに置く、20人の小さな絵を作る。もとはゲームの立ち絵（src/client/art/<id>.webp。どれも 3.515px＝1cm）。
使い方：python3 page/faces.py <ページを出す場所>"""
import json, os, re, sys
from PIL import Image
root = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../..")); out = os.path.join(sys.argv[1], "img"); os.makedirs(out, exist_ok=True)
size, stands = {}, open(os.path.join(root, "src/client/art/stands.ts"), encoding="utf8").read()
for c in json.load(open(os.path.join(root, "data/characters.json"), encoding="utf8"))["characters"]:
    im = Image.open(os.path.join(root, "src/client/art", c["id"] + ".webp")).convert("RGBA")
    # 体の真ん中（足と顔の間）。武器の分だけ片側へ長い絵を、体の場所でそろえて並べるため
    g = [json.loads("[" + v + "]") for v in re.search(r"^    " + c["id"] + r": \{ url: \w+, at: \[([^\]]*)\].*?feet: \[\[([^\]]*)\], \[([^\]]*)\]\], face: \[([^\]]*)\]", stands, re.M).groups()]
    mid = ((g[1][0] + g[2][0]) / 2 + g[3][0]) / 2; mid = (mid - g[0][0]) / g[0][2] * im.width
    box = im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox(); mid = (mid - box[0]) / (box[2] - box[0]); im = im.crop(box); cm = im.height / 3.515
    im.resize((round(im.width / 3.515 * 1.7), round(cm * 1.7)), Image.LANCZOS).save(os.path.join(out, c["id"] + ".webp"), quality=84, method=6); size[c["id"]] = [round(cm, 1), round(mid, 3)]
json.dump(size, open(os.path.join(sys.argv[1], ".size.json"), "w")); print(len(size), "人", max(size.values()), size)
