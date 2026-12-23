#!/usr/bin/env python3
"""Design の部品に分かれた SVG から、骨組みで動かすための1枚の画像（部品の詰め合わせ）と、並びの情報を作る。
使い方：python3 tools/make-rig-art.py kiri （要 Pillow）
出力：src/client/art/<id>_rig.webp（部品）、<id>_glow.webp（後ろの光。半分の細かさ）、<id>_rig.json"""
import base64, io, json, pathlib, re, sys
from PIL import Image, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
K, PAD, WIDTH = 2.5, 10, 1024      # K＝絵の座標1あたりの画素数。PAD＝光がはみ出す分の余白（絵の座標）
GLOW_BLUR, GLOW_ALPHA = 4, 0.6
cid = sys.argv[1]
s = (ROOT / f"Tools/design-mock-characters/characters/{cid}.svg").read_text(encoding="utf-8")
color = re.search(r'style="fill:(#[0-9a-f]{6})"', s).group(1)
s = s[s.index('<g id="rig">'):]
parts = []
for m in re.finditer(r'<g[^>]*?id="([\w-]+)"[^>]*>(?:<image([^>]*)>)?', s):
    if not m.group(2): continue
    g = lambda k: float(re.search(r'\b' + k + r'="([\d.]+)"', m.group(2)).group(1))
    im = Image.open(io.BytesIO(base64.b64decode(re.search(r'base64,([^"]+)', m.group(2)).group(1)))).convert("RGBA")
    im = im.resize((round(g("width") * K), round(g("height") * K)), Image.LANCZOS)
    box = Image.new("RGBA", (im.width + round(PAD * K) * 2, im.height + round(PAD * K) * 2)); box.paste(im, (round(PAD * K),) * 2)
    parts.append({"n": m.group(1), "x": g("x") - PAD, "y": g("y") - PAD, "w": g("width") + PAD * 2, "h": g("height") + PAD * 2, "im": box})
x = y = row = 0
for p in sorted(parts, key=lambda p: -p["im"].height):                     # 背の高い順に、左から詰める
    if x + p["im"].width > WIDTH: x, y, row = 0, y + row, 0
    p["at"] = (x, y); x += p["im"].width; row = max(row, p["im"].height)
H = -(-(y + row) // 4) * 4
sheet, glow = Image.new("RGBA", (WIDTH, H)), Image.new("L", (WIDTH, H))
for p in parts:
    sheet.paste(p["im"], p["at"])
    glow.paste(p["im"].getchannel("A").filter(ImageFilter.GaussianBlur(GLOW_BLUR * K)), p["at"])
out = ROOT / "src/client/art"
sheet.save(out / f"{cid}_rig.webp", quality=84, method=6)
g = Image.new("RGBA", (WIDTH, H), color); g.putalpha(glow.point(lambda v: int(v * GLOW_ALPHA)))
g.resize((WIDTH // 2, H // 2), Image.LANCZOS).save(out / f"{cid}_glow.webp", quality=60, method=6)
info = {"parts": [{"n": p["n"], "x": round(p["x"], 2), "y": round(p["y"], 2), "w": round(p["w"], 2), "h": round(p["h"], 2),
                   "uv": [round(v, 5) for v in (p["at"][0] / WIDTH, p["at"][1] / H, p["im"].width / WIDTH, p["im"].height / H)]} for p in parts]}
(out / f"{cid}_rig.json").write_text(json.dumps(info, indent=1) + "\n")
for f in ("rig.webp", "glow.webp", "rig.json"): print(f, (out / f"{cid}_{f}").stat().st_size // 1024, "KB")
print((WIDTH, H), [p["n"] for p in parts])
