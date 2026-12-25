# 紋章の形（白黒の絵）に、彫った金属の質感を付ける。iron＝冷えた鉄（選んでいない）、hot＝焼けた金（選んでいる）
# tools/make-crest-art.mjs から呼ぶ。使い方：python3 tools/crest-art/relief.py <白黒の絵の場所> <出す場所> <出す大きさ> <id>…
import sys
import numpy as np
from PIL import Image

SRC, OUT, SIZE, IDS = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4:]
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
IRON = [(0, "#0d0b11"), (0.28, "#2b2730"), (0.55, "#5d5660"), (0.8, "#a39a98"), (1, "#efe6d6")]
HOT = [(0, "#5a1a08"), (0.22, "#b8460f"), (0.48, "#ff8f36"), (0.72, "#ffc56b"), (0.9, "#ffeab4"), (1, "#fffbe8")]


def dist(mask):
    """形のふちからの距離（px）。縦と横に分けて、総当たりで求める（scipy が無くても動くように）"""
    big = np.float32(1e8)

    def axis(f):
        i = np.arange(f.shape[1], dtype=np.float32); q = (i[:, None] - i[None, :]) ** 2; out = np.empty_like(f)
        for y in range(f.shape[0]):
            out[y] = (q + f[y][None, :]).min(1) if f[y].min() < big else big
        return out
    return np.sqrt(axis(axis(np.where(mask, big, np.float32(0))).T).T)


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-int(r * 3) - 1, int(r * 3) + 2) / r) ** 2).astype(np.float32); k /= k.sum(); p = len(k) // 2
    one = lambda x: np.apply_along_axis(lambda v: np.convolve(np.pad(v, p, mode="edge"), k, "valid"), 1, x)
    return one(one(a).T).T.astype(np.float32)


def noise(n, cells, seed):
    r = np.random.default_rng(seed); s = np.zeros((n, n), np.float32); a = 0.5
    for _ in range(4):
        m = max(2, int(n / cells)) + 2; s += a * np.asarray(Image.fromarray(r.random((m, m)).astype(np.float32)).resize((n, n), Image.BICUBIC)); a *= 0.5; cells = max(2, cells / 2)
    return s / 0.9375


def ramp(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]; cs = np.stack([rgb(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)


def save(c, a, path):
    im = np.concatenate([np.clip(c, 0, 1), np.clip(a, 0, 1)[..., None]], -1)
    Image.fromarray((im * 255 + 0.5).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS).save(path, quality=80, alpha_quality=85, method=6)


for id in IDS:
    seed = sum(map(ord, id)); g = np.asarray(Image.open(f"{SRC}/{id}.png").convert("L"), np.float32) / 255; n = g.shape[0]; u = n / 230
    d = dist(g > 0.5); H = blur(np.minimum(d, 5.2 * u), u * 0.23); grain = noise(n, 5.4 * u, seed) - 0.5; fine = noise(n, 1.05 * u, seed + 9) - 0.5; H = H + (fine * 0.31 + grain * 0.63) * u
    gy, gx = np.gradient(H); L = np.sqrt(gx * gx + gy * gy + 1); nrm = np.stack([-gx / L, -gy / L, 1 / L], -1)
    lit = lambda v: np.clip(nrm @ (np.array(v, np.float32) / np.linalg.norm(v)).astype(np.float32), 0, 1)
    a, b, spec = lit((-0.55, -0.75, 0.55)), lit((0.8, 0.5, 0.35)), lit((-0.32, -0.5, 0.8)) ** 26
    X = np.linspace(-1, 1, n, dtype=np.float32)[None, :]; Y = X.T; edge = np.clip(1 - d / (0.9 * u), 0, 1)
    wide = np.clip((d / u - 5) / 12, 0, 1)      # 盾のような広い面のまん中。のっぺりしないよう、少し沈めて、焼けむらを強くする
    save(ramp(0.06 + a * 0.62 + b * 0.10 + spec * 0.35 + grain * 0.22 - Y * 0.08, IRON) * (1 - 0.55 * edge[..., None]), g, f"{OUT}/{id}_iron.webp")
    save(ramp(0.02 + np.clip(d / (5.5 * u), 0, 1) ** 0.75 * 0.37 + a * 0.42 + spec * 0.16 + np.exp(-(X * X + Y * Y) * 1.5) * 0.12 + grain * (0.18 + 0.42 * wide) - wide * 0.13, HOT), g, f"{OUT}/{id}_hot.webp")
