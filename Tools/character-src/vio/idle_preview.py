"""ヴィオの待機（8コマ＋呼吸）を動画にして確かめる。ゲームに入れるときは、下の PLAY と warp の式を src/client/frames.ts に写す。

使い方：python3 Tools/character-src/vio/idle_preview.py <出力先のフォルダ> [full | battle <キャラを消した戦闘画面の絵> | power]
　full＝1周全体を大きく（何も書かないときはこれ）、battle＝戦闘画面に置いて並べる、power＝呼吸の大きさ3通り
決めたこと（2026-12-23 ユーザー）：1周は約20秒。地図を出すとき以外は、少し呼吸している感じにする。呼吸の大きさは「ふつう」（下の数）
"""
import contextlib, importlib.util, io, subprocess, sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
FPS, LOOP, BREATH, WIND = 25, 20.0, 4.0, 5.0        # 1周・息・風の長さ（秒）。1周は、息と風のちょうど何回分かにして、つなぎ目を出さない
# [見せ始める秒, コマ]。16.3秒までは構え（1番）で呼吸だけ。そのあと地図を出して指さし、しまって、眼鏡を上げる
PLAY = [(0, 1), (16.2, 2), (16.33, 3), (16.46, 4), (16.59, 5), (16.72, 6), (17.2, 7), (18.75, 6), (18.88, 5), (19.0, 4), (19.1, 3), (19.2, 2), (19.3, 8), (19.92, 1)]
RISE, CHEST, FEATHER, HAIR, HEM = 8, 2.5, 6, 3, 5   # 動く大きさ（画素。立った背が約680画素の絵で）。順に、肩と頭の上下、胸のふくらみ、羽根、髪、コートのすそ


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def warp(im, ox, oy, t, power=1.0):
    """息と風で、絵を少しだけゆがめる。x＝後ろ足からの横、h＝床からの高さ（画素）。床の近くは動かさないので、足はすべらない"""
    H, W = im.shape[:2]
    power, ox, oy, z = power * SIZE, ox / SIZE, oy / SIZE, SIZE          # 下の数は、立った背が約680画素のときのもの
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, h, p = xx / z - ox, oy - yy / z, t / BREATH % 1
    b = ss(0, .4, p) if p < .4 else 1 - ss(.4, 1, p)                       # 吸うのは速め、吐くのはゆっくり
    w, w2 = np.sin(t / WIND * 2 * np.pi), np.sin(t / WIND * 2 * np.pi - 1.1)
    up = RISE * b * ss(360, 500, h) + FEATHER * w * ss(0, 110, 42 - x) * ss(570, 600, h)
    side = CHEST * b * np.exp(-((h - 430) / 50) ** 2) * np.clip((x - 60) / 50, -1, 1)
    side = side + HAIR * w2 * ss(0, 60, 10 - x) * ss(400, 440, h) * (1 - ss(500, 560, h)) + HEM * w2 * ss(0, 70, -x) * (1 - ss(90, 330, h))
    sx, sy = np.clip(xx - side * power, 0, W - 1.001), np.clip(yy + up * power, 0, H - 1.001)
    i, j = sy.astype(int), sx.astype(int)
    a, c = (sy - i)[..., None], (sx - j)[..., None]
    return (im[i, j] * (1 - a) + im[i + 1, j] * a) * (1 - c) + (im[i, j + 1] * (1 - a) + im[i + 1, j + 1] * a) * c


def frames():
    spec = importlib.util.spec_from_file_location("art", ROOT / "tools/make-frame-art.py")
    art = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(art)
    art.METRE *= SIZE
    with contextlib.redirect_stdout(io.StringIO()):
        return {o["n"]: (np.asarray(o["im"].convert("RGBa")).astype(np.float32), o["ox"], o["oy"]) for o in art.sheets(art.SETS["vio"]) if o["n"] <= 8}


MODE = sys.argv[2] if len(sys.argv) > 2 else "full"
SIZE = 1.34 if MODE == "full" else 1              # full は、Muse の絵の細かさのまま見せる
FR = frames()
POWERS = [(.5, "ひかえめ"), (1, "ふつう"), (1.8, "大きめ")]
STAGE = Path(sys.argv[3]) if MODE == "battle" else None      # 戦闘画面の絵（キャラを消した 1500×845）
START = 12.2                                                 # full は、4秒の呼吸のあとに地図が出る所から始める
SCENES = [(0, "呼吸"), (16.2, "手を下ろす"), (16.59, "地図を引き出す"), (17.2, "地図を指さす"), (18.75, "地図をしまう"), (19.3, "眼鏡を上げる"), (19.92, "呼吸")]


def still(t, power=1.0):
    n = [k for s, k in PLAY if s <= t % LOOP + 1e-6][-1]
    im, ox, oy = FR[n]
    pad = np.pad(im, ((20, 0), (8, 8), (0, 0)))                # 上へ動いた羽根が切れないように、すき間を足す
    return Image.fromarray(warp(pad, ox + 8, oy + 20, t, power).clip(0, 255).astype(np.uint8), "RGBa"), ox + 8, oy + 20


def put(bg, body, x, y, z):
    im, ox, oy = body
    im = (im if z == 1 else im.resize((round(im.width * z), round(im.height * z)), Image.Resampling.LANCZOS)).convert("RGBA")
    bg.paste(im.convert("RGB"), (round(x - ox * z), round(y - oy * z)), im.getchannel("A"))


def main_frame(k):
    c = Image.new("RGB", (520, 760), "#1e1a24")
    body = still(k / FPS)
    put(c, body, 205, 728, 1)
    if STAGE:
        s = Image.open(STAGE).convert("RGB")
        put(s, body, 342, 402, 258 / 678)
        both = Image.new("RGB", (520 + 1348, 760))
        both.paste(c, (0, 0)); both.paste(s.resize((1348, 760), Image.Resampling.LANCZOS), (520, 0))
        c = both
    return c.size, c.tobytes()


def full_frame(k):
    t = (START + k / FPS) % LOOP
    c = Image.new("RGB", (720, 1120), "#1e1a24")
    put(c, still(t), 278, 965, 1)
    d = ImageDraw.Draw(c)
    font = lambda s: ImageFont.truetype(next(str(p) for p in Path("/usr/share/fonts").rglob("*pag.ttf")), s)
    d.rectangle((0, 1000, 720, 1120), fill="#2e2838")
    d.text((360, 1032), [n for s, n in SCENES if s <= t + 1e-6][-1], font=font(32), fill="#f0b45c", anchor="mm")
    at = lambda s: 40 + 640 * ((s - START) % LOOP) / LOOP      # 目盛り：明るい所＝地図を出す場面
    d.rounded_rectangle((40, 1070, 680, 1080), 5, fill="#5a5068")
    d.rounded_rectangle((at(16.2), 1070, at(19.92), 1080), 5, fill="#c79a4e")
    d.ellipse((at(t) - 9, 1066, at(t) + 9, 1084), fill="#ffffff")
    d.text((680, 1102), f"{k / FPS:4.1f} / 20秒", font=font(20), fill="#cfc8da", anchor="rm")
    return c.size, c.tobytes()


def power_frame(k):
    c = Image.new("RGB", (1260, 660), "#1e1a24")
    d = ImageDraw.Draw(c)
    d.rectangle((0, 0, 1260, 44), fill="#2e2838")
    f = ImageFont.truetype(next(str(p) for p in Path("/usr/share/fonts").rglob("*pag.ttf")), 26)
    for i, (p, name) in enumerate(POWERS):
        put(c, still(k / FPS, p), i * 420 + 168, 630, .84)
        d.text((i * 420 + 210, 23), name, font=f, fill="#f0b45c", anchor="mm")
    return c.size, c.tobytes()


def film(job, count, path):
    with Pool() as pool:
        ff = None
        for size, raw in pool.imap(job, range(count), 8):
            ff = ff or subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % size, "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-movflags", "+faststart", str(path)], stdin=subprocess.PIPE)
            ff.stdin.write(raw)
        ff.stdin.close()
        ff.wait()


if __name__ == "__main__":
    job, seconds, name = {"full": (full_frame, LOOP, "vio_idle_full.mp4"), "battle": (main_frame, LOOP, "vio_idle.mp4"), "power": (power_frame, 8, "vio_idle_power.mp4")}[MODE]
    film(job, round(seconds * FPS), Path(sys.argv[1]) / name)
