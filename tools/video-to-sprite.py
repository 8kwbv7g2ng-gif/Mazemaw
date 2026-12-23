#!/usr/bin/env python3
"""緑一色の背景の動画を、背景を消したコマの一覧（1枚の WebP）と、並びの情報（json）に変える。
使い方：python3 tools/video-to-sprite.py 動画 出力の名前 [--fps 12] [--start 0] [--end 秒] [--height 330]
  例：python3 tools/video-to-sprite.py kiri_idle.mp4 src/client/art/kiri_idle --fps 12
要るもの：ffmpeg・Pillow・NumPy"""
import argparse, json, os, subprocess
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("out")
ap.add_argument("--fps", type=float, default=12)
ap.add_argument("--start", type=float, default=0); ap.add_argument("--end", type=float)
ap.add_argument("--height", type=int, default=330, help="最初のコマの、キャラの身長（画素）。動画ごとに身長がずれないようにそろえる")
ap.add_argument("--quality", type=int, default=80)
A = ap.parse_args()

size = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", A.video],
                      check=True, capture_output=True, text=True).stdout.strip().strip(",").split(",")
w, h = int(size[0]), int(size[1])
cut = ["-ss", str(A.start)] + (["-to", str(A.end)] if A.end else [])
raw = subprocess.run(["ffmpeg", "-v", "error", *cut, "-i", A.video, "-vf", f"fps={A.fps}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                     check=True, capture_output=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)

# 背景の緑は、動画に変えると少しずれる。四すみの色から測る
m = max(4, h // 40)
corners = np.concatenate([frames[:, y, x].reshape(-1, 3) for y in (slice(0, m), slice(-m, None)) for x in (slice(0, m), slice(-m, None))])
bg = np.median(corners, axis=0)
bg_green = float(bg[1] - max(bg[0], bg[2]))
if bg_green < 60: raise SystemExit(f"背景が緑ではないようです（四すみの色 {bg.astype(int).tolist()}）")
CLEAR, SOLID = 0.80, 0.12        # 緑の強さが背景の 80% 以上なら透明、12% 以下ならキャラ。間はふち

def key(f):
    f = f.astype(np.float32)
    other = np.maximum(f[..., 0], f[..., 2])
    alpha = np.clip((CLEAR - (f[..., 1] - other) / bg_green) / (CLEAR - SOLID), 0, 1)
    a = alpha[..., None]
    rgb = np.where(a > 0.02, (f - bg * (1 - a)) / np.maximum(a, 0.02), 0)      # 半透明のふちから、混ざった背景の色を引く
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))  # 残った緑のにじみを消す
    return np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)

keyed = [key(f) for f in frames]

def box(k):
    solid = k[..., 3] > 128
    ys, xs = np.where(solid.sum(1) > 1)[0], np.where(solid.sum(0) > 1)[0]
    if not len(ys) or not len(xs): raise SystemExit("キャラが見つからないコマがあります")
    return xs[0], ys[0], xs[-1] + 1, ys[-1] + 1

boxes = np.array([box(k) for k in keyed])
x0, y0 = np.maximum(boxes[:, :2].min(0) - 4, 0); x1, y1 = np.minimum(boxes[:, 2:].max(0) + 4, (w, h))
first = boxes[0]; s = A.height / (first[3] - first[1])
fw, fh = round((x1 - x0) * s), round((y1 - y0) * s)
cols = max(1, min(len(keyed), 4096 // fw)); rows = -(-len(keyed) // cols)      # スマホで扱える画像は、1辺 4096 まで
if rows * fh > 4096: raise SystemExit("コマが多すぎます。--fps か --height を下げてください")
sheet = Image.new("RGBA", (cols * fw, rows * fh))
for i, k in enumerate(keyed):
    sheet.paste(Image.fromarray(k[y0:y1, x0:x1], "RGBA").resize((fw, fh), Image.LANCZOS), (i % cols * fw, i // cols * fh))
sheet.save(A.out + ".webp", quality=A.quality, method=6)
foot_x = ((first[0] + first[2]) / 2 - x0) * s
info = {"frames": len(keyed), "fps": A.fps, "cols": cols, "w": fw, "h": fh, "footX": round(float(foot_x), 1), "footY": round(float((first[3] - y0) * s), 1), "body": A.height}
json.dump(info, open(A.out + ".json", "w"), indent=2)
gap = np.abs(keyed[0].astype(int) - keyed[-1].astype(int)).mean()
step = np.mean([np.abs(a.astype(int) - b.astype(int)).mean() for a, b in zip(keyed, keyed[1:])]) if len(keyed) > 1 else 0
print(info); print(f"大きさ {os.path.getsize(A.out + '.webp') // 1024}KB／最初と最後の差 {gap:.2f}（となりのコマの差の平均 {step:.2f}）")
