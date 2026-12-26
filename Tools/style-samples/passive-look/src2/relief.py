# 紋章の形（crests.mjs の白黒の絵）に、彫った金属の質感を付ける。iron_N＝冷えた鉄（選んでいない）、hot_N＝焼けた金（選んでいる）、blade_N＝紋章を彫った大きな刃（N＝灯っている番号。0はなし）
# 使い方：python3 Tools/style-samples/passive-look/src2/relief.py <素材の場所> [crest] [blade]
import sys
import numpy as np
from PIL import Image

DIR = sys.argv[1]; WHAT = sys.argv[2:] or ["crest", "blade"]
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255

def dist(mask):
    """形のふちからの距離（px）。縦と横に分けて、総当たりで求める"""
    big = np.float32(1e8)
    def axis(f):
        n = f.shape[1]; i = np.arange(n, dtype=np.float32); out = np.empty_like(f); q = (i[:, None] - i[None, :]) ** 2
        for y in range(f.shape[0]): out[y] = (q + f[y][None, :]).min(1) if f[y].min() < big else big
        return out
    return np.sqrt(axis(axis(np.where(mask, big, np.float32(0))).T).T)

def blur(a, r):
    if r <= 0: return a
    k = np.exp(-0.5 * (np.arange(-int(r * 3) - 1, int(r * 3) + 2) / r) ** 2).astype(np.float32); k /= k.sum(); p = len(k) // 2
    def one(x): return np.apply_along_axis(lambda v: np.convolve(np.pad(v, p, mode="edge"), k, "valid"), 1, x)
    return one(one(a).T).T.astype(np.float32)

def noise(h, w, cells, seed, stretch=1.0):
    """なめらかな雑音を4段重ねる"""
    r = np.random.default_rng(seed); s = np.zeros((h, w), np.float32); a = 0.5
    for o in range(4):
        g = r.random((max(2, int(h / cells)) + 2, max(2, int(w / cells / stretch)) + 2)).astype(np.float32)
        s += a * np.asarray(Image.fromarray(g).resize((w, h), Image.BICUBIC)); a *= 0.5; cells = max(2, cells / 2)
    return s / 0.9375

def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.stack([rgb(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)

def light(H, d, amb=0.0):
    gy, gx = np.gradient(H); L = np.sqrt(gx * gx + gy * gy + 1); n = np.stack([-gx / L, -gy / L, 1 / L], -1); d = np.array(d, np.float32); d /= np.linalg.norm(d)
    return np.clip((n * d).sum(-1), 0, 1) + amb, n

def save(c, a, path, q=90):
    im = np.concatenate([np.clip(c, 0, 1), np.clip(a, 0, 1)[..., None]], -1); Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(path, quality=q, method=5)

IRON = [(0, "#0d0b11"), (0.28, "#2b2730"), (0.55, "#5d5660"), (0.8, "#a39a98"), (1, "#efe6d6")]
HOT = [(0, "#5a1a08"), (0.22, "#b8460f"), (0.48, "#ff8f36"), (0.72, "#ffc56b"), (0.9, "#ffeab4"), (1, "#fffbe8")]

if "crest" in WHAT:
    for i in (1, 2, 3):
        g = np.asarray(Image.open(f"{DIR}/mask_{i}.png").convert("L"), np.float32) / 255; h, w = g.shape; u = w / 230
        d = dist(g > 0.5); H = blur(np.minimum(d, 5.2 * u), 1.1); grain = noise(h, w, 26, i) - 0.5; fine = noise(h, w, 5, i + 9) - 0.5; H2 = H + fine * 1.5 + grain * 3
        a, n = light(H2, (-0.55, -0.75, 0.55)); b, _ = light(H2, (0.8, 0.5, 0.35)); spec = np.clip(n @ (np.array([-0.32, -0.5, 0.80], np.float32)), 0, 1) ** 26
        edge = np.clip(1 - d / (0.9 * u), 0, 1); y = np.linspace(0, 1, h, dtype=np.float32)[:, None]
        t = 0.06 + a * 0.62 + b * 0.10 + spec * 0.35 + grain * 0.22 + (0.5 - y) * 0.16
        save(ramp(t, IRON) * (1 - 0.55 * edge[..., None]), g, f"{DIR}/iron_{i}.webp")
        X = np.linspace(-1, 1, w, dtype=np.float32)[None, :]; Y = np.linspace(-1, 1, h, dtype=np.float32)[:, None]; core = np.exp(-(X * X + Y * Y) * 1.5)
        inner = np.clip(d / (5.5 * u), 0, 1) ** 0.75
        t = 0.04 + inner * 0.40 + a * 0.40 + spec * 0.16 + core * 0.16 + grain * 0.16
        save(ramp(t, HOT), g, f"{DIR}/hot_{i}.webp")
        print("紋章", i, flush=True)

if "blade" in WHAT:
    # 舞台の幅いっぱいに横たわる刃（1600×900 の絵）。右が切っ先。紋章は 150・400・650 の列に彫る
    W, HH = 1600, 900; S = 2.0
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32) / S, np.arange(HH, dtype=np.float32) / S)
    tilt = np.tan(np.radians(-2.6)); cy = 178 + (X - 400) * tilt
    v = Y - cy
    # 上がまっすぐな峰、下が反った刃。切っ先へ向けて細くなる
    end = np.clip((X - 640) / 230, 0, 1); top = -66 + 60 * end ** 2.6; bot = 72 - 74 * np.clip((X - 560) / 310, 0, 1) ** 1.9
    rag = (noise(HH, W, 60, 5, 2.0) - 0.5) * 3
    mask = (v > top + rag * 0.5) & (v < bot + rag) & (X > -20)
    d = dist(mask) / S; fromBot = np.where(mask, bot - v, 0); fromTop = np.where(mask, v - top, 0)
    H = np.minimum(fromBot * 0.42, 9.5) + np.minimum(fromTop, 3.5) * 0.8     # 刃の面は、下のふちへ向けて薄くなる
    crest = np.zeros((HH, W), np.float32); cs = []
    for i, cx in enumerate((150, 400, 650)):
        q = 110 if i < 2 else 104; m = Image.open(f"{DIR}/mask_{i + 1}.png").convert("L").resize((int(q * 1.17 * S), int(q * 1.17 * S)), Image.LANCZOS).rotate(2.6, Image.BICUBIC)
        layer = Image.new("L", (W, HH)); yy = 178 + (cx - 400) * tilt + (-3 if i < 2 else -8); layer.paste(m, (int(cx * S - m.width / 2), int(yy * S - m.height / 2))); c = np.asarray(layer, np.float32) / 255; cs.append(c); crest = np.maximum(crest, c)
    brushed = noise(HH, W, 7, 21, 26.0) - 0.5; big = noise(HH, W, 150, 22, 1.6) - 0.5; pit = noise(HH, W, 5, 23) - 0.5
    scratch = np.zeros((HH, W), np.float32); r = np.random.default_rng(4)
    from PIL import ImageDraw
    si = Image.new("L", (W, HH)); sd = ImageDraw.Draw(si)
    for _ in range(70):
        x, y, l, a = r.integers(0, W), r.integers(140, 560), r.integers(30, 190), np.radians(r.normal(-24, 16)); sd.line((x, y, x + l * np.cos(a), y + l * np.sin(a)), fill=int(r.integers(40, 170)), width=1)
    scratch = np.asarray(si, np.float32) / 255
    H = blur(H, 1.0) * S - blur(crest, 1.3) * 7.5 + brushed * 0.22 + pit * 0.12 - scratch * 0.8 + big * 7
    a, n = light(H, (-0.35, -0.9, 0.6)); spec = np.clip(n @ np.array([-0.18, -0.55, 0.815], np.float32), 0, 1) ** 40
    STEEL = [(0, "#07060a"), (0.25, "#1d1b24"), (0.5, "#4a4854"), (0.75, "#8f8c98"), (0.92, "#d6d3da"), (1, "#ffffff")]
    fall = np.exp(-((X - 400) / 460) ** 2)
    edge = np.clip(1 - np.abs(fromBot - 1.2) / 1.6, 0, 1) * mask; spine = np.clip(1 - np.abs(fromTop - 1.0) / 1.2, 0, 1) * mask
    hamon = 1 / (1 + np.exp((fromBot - 21 - 4 * np.sin(X / 13) - 3 * np.sin(X / 5.3 + 1)) / 0.9))
    shine = np.exp(-((v + 34 + 10 * big) / 17) ** 2) + 0.6 * np.exp(-((v - 26 + 12 * big) / 9) ** 2)
    wave = 0.5 + 0.5 * np.sin(X / 95 + v / 60 + 0.6)
    base = 0.10 + a * 0.38 + spec * 0.20 + shine * 0.24 + wave * 0.12 + big * 0.30 + brushed * 0.07 + hamon * 0.30 + edge * 0.50 + spine * 0.30 - blur(crest, 1.0) * 0.26
    cool = ramp(base * (0.55 + 0.45 * fall), STEEL)
    ink = np.clip(1 - np.abs(d - 0.2) / 0.8, 0, 1)[..., None]; cool = cool * (1 - 0.7 * ink * (1 - edge[..., None]))
    A = blur(mask.astype(np.float32), 0.6)
    for sel in range(4):
        c = cool.copy(); al = A.copy()
        if sel:
            m = cs[sel - 1]; g1, g2, g3 = blur(m, 5), blur(m, 18), blur(m, 60); inner = blur(m, 2.2) * m
            c = c * (1 - 0.35 * (1 - np.clip(g3 * 3, 0, 1)))[..., None]
            c += (g1 * 0.55)[..., None] * rgb("#ff8a3c") + (g2 * 0.55 * (0.4 + a))[..., None] * rgb("#ff7a2a") + (g3 * 0.9 * a)[..., None] * rgb("#d8602a")
            hot = ramp(0.30 + inner * 0.62 + pit * 0.3, HOT); c = c * (1 - m[..., None]) + hot * m[..., None]
        save(c, al, f"{DIR}/blade_{sel}.webp")
    print("刃", flush=True)

if "smoke" in WHAT:
    # 何もない闇に、うっすら漂う煙。まん中は少し明るい
    W, HH = 1600, 900; X, Y = np.meshgrid(np.linspace(-1, 1, W, dtype=np.float32), np.linspace(-1, 1, HH, dtype=np.float32))
    n = noise(HH, W, 300, 3, 1.8); q = noise(HH, W, 120, 8, 1.5); v = np.exp(-(((X - 0.15) / 0.95) ** 2 + (Y / 0.85) ** 2)); t = np.clip((n - 0.36) * 1.5 + (q - 0.5) * 0.35, 0, 1) * v
    c = rgb("#0c0a10") * (1 - t[..., None]) + rgb("#3b3340") * t[..., None]; c += (np.random.default_rng(1).random((HH, W, 1)).astype(np.float32) - 0.5) * 0.012
    save(c, np.ones((HH, W), np.float32), f"{DIR}/smoke.webp", 88)

if "brush" in WHAT:
    # かすれた太い筆のひと振り（白い形だけ。色は画面で付ける）
    W, HH = 1800, 360; x = np.linspace(0, 1, W, dtype=np.float32)[None, :]; y = np.linspace(-1, 1, HH, dtype=np.float32)[:, None]
    hair = blur(noise(HH, W, 6, 11, 150.0), 1.2); wide = noise(HH, W, 40, 12, 30.0); mid = 0.10 * np.sin(x * 3.1)
    body = (0.80 * np.maximum(np.sin(np.pi * x ** 0.62), 0) ** 0.45) * (0.82 + 0.30 * (wide - 0.5)) - np.abs(y - mid)
    dry = np.clip((x - 0.42) / 0.58, 0, 1) ** 1.4 * 0.62 + np.clip(0.10 - x, 0, 1) * 3.0 + np.clip(np.abs(y) - 0.45, 0, 1) * 0.55
    a = np.clip(body * 9, 0, 1) * np.clip((hair + (wide - 0.5) * 0.7 - dry - 0.10) * 6, 0, 1)
    save(np.ones((HH, W, 3), np.float32), a, f"{DIR}/brush.webp", 85)
