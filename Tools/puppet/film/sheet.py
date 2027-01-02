"""撮った動画のこまを、1枚の絵に並べる（目で点検するため。1本が1行）。
使い方：python3 Tools/puppet/film/sheet.py <動画の場所> <出す絵.png> <1こまの横> <1行の数> <名前> <秒,秒,…|*こまの数> [<名前> <秒…> …]
例：python3 Tools/puppet/film/sheet.py film film/sheet.png 300 8 kiri_attack "*8" noa_magic .3,.8,1.2"""
import json, subprocess, sys
from PIL import Image, ImageDraw

src, out, wide, per = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
rows = []
for name, when in zip(sys.argv[5::2], sys.argv[6::2]):
    file = f"{src}/{name}.mp4"
    info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,nb_frames,avg_frame_rate", "-of", "json", file], capture_output=True).stdout or "{}").get("streams")
    if not info: print("まだ無い（撮っているとちゅう）：" + name); continue
    info = info[0]
    fps, all_ = eval(info["avg_frame_rate"]), int(info["nb_frames"])
    want = [round(i * (all_ - 1) / (int(when[1:]) - 1)) for i in range(int(when[1:]))] if when[0] == "*" else [min(all_ - 1, round(float(x) * fps)) for x in when.split(",")]
    tall = round(info["height"] * wide / info["width"] / 2) * 2
    # 1本を1回だけ読んで、いるこまを全部取り出す（こまごとに読み直すと、何倍も時間がかかる）
    pick = "+".join(f"eq(n\\,{n})" for n in sorted(set(want)))
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", file, "-vf", f"select='{pick}',scale={wide}:{tall}", "-vsync", "0", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
    size, got = wide * tall * 3, {}
    for i, n in enumerate(sorted(set(want))):
        im = Image.frombytes("RGB", (wide, tall), raw[i * size:(i + 1) * size])
        d = ImageDraw.Draw(im); d.rectangle((0, 0, 150, 14), fill="black"); d.text((3, 2), f"{name} {n / fps:.2f}", fill="white")
        got[n] = im
    rows.append([got[n] for n in want])
talls = [(len(r) + per - 1) // per * r[0].height for r in rows]
sheet = Image.new("RGB", (wide * per, sum(talls)))
for y, r in zip([sum(talls[:i]) for i in range(len(rows))], rows):
    for i, im in enumerate(r):
        sheet.paste(im, (i % per * wide, y + i // per * im.height))
sheet.save(out); print(out, sheet.size)
