"""決まった立ち絵を、動かすための部品に色分けする（部品の番号の絵を作る）。ゲームには入らない道具
python cut.py <id> <SAM 2.1 の場所> <絵の下ごしらえを置く場所> [確かめる絵の出力先.png]   （要 torch・transformers・SciPy・Pillow。1人 40秒ほど、2回目からは10秒ほど）
SAM 2.1 hiera large（Apache 2.0）に、枠と点で「ここが手」と教えて、形を取ってもらう。指定は parts/<id>.json：
  art＝決まった立ち絵、hidden＝腕と武器を消して描いた絵（隠れた体を描き足した絵。立ち絵と同じ場所に重なる）。どちらも Tools/character-src から
  over＝腕・手・持ち物（立ち絵から取る）、body＝体と服（腕を消した絵から取る）。どちらも、手前の物から順に書く
    box＝囲む枠、in・out＝中・外の点、pick＝3つの候補の番号、poly・cut・clip＝形に足す・引く・これだけ残す多角形、loose＝形のすぐ外を何画素まで（初めは 2）、ink＝ふちの黒い線を何画素まで（初めは 5）自分の物にするか
出力（Tools/character-src/parts/）：<id>_over.png・<id>_body.png（部品の番号。0＝何もない、1から、書いた順）。このあと tools/make-rig-art.py が、これを使って部品の絵を作る"""
import hashlib
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageDraw
from scipy import ndimage as nd

from layers import under

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "character-src"
MEAN, STD, GRAY = np.array([.485, .456, .406], np.float32), np.array([.229, .224, .225], np.float32), (150, 140, 158)
HUES = np.array([[230, 60, 60], [60, 140, 240], [60, 200, 90], [240, 190, 40], [190, 80, 230], [40, 200, 210], [250, 120, 30], [130, 130, 250], [200, 230, 60], [240, 90, 170], [120, 80, 40], [20, 120, 80]], float)


class Seg:
    """SAM に聞く。絵の下ごしらえ（1枚 15秒ほど）は、とっておいて使い回す"""
    net = None

    def __init__(self, im, model, cache):
        self.im, self.model, (w, h) = im, model, im.size
        self.k = (1024 / w, 1024 / h)
        rgb = Image.new("RGB", im.size, GRAY)
        rgb.paste(im, (0, 0), im)
        x = (np.asarray(rgb.resize((1024, 1024), Image.BILINEAR)).astype(np.float32) / 255 - MEAN) / STD
        keep = Path(cache) / (hashlib.md5(x.tobytes()).hexdigest() + ".pt")
        if keep.exists():
            self.emb = torch.load(keep)
        else:
            with torch.inference_mode():
                self.emb = self.load().get_image_embeddings(torch.from_numpy(x).permute(2, 0, 1)[None])
            keep.parent.mkdir(parents=True, exist_ok=True)
            torch.save([e.clone() for e in self.emb], keep)

    def load(self):
        if Seg.net is None:
            from transformers import Sam2Model
            Seg.net = Sam2Model.from_pretrained(self.model).eval()
        return Seg.net

    def ask(self, q):
        """0〜1 の形"""
        at, pts, args = lambda p: [p[0] * self.k[0], p[1] * self.k[1]], q.get("in", []) + q.get("out", []), {}
        if pts:
            args.update(input_points=torch.tensor([[[at(p) for p in pts]]], dtype=torch.float32), input_labels=torch.tensor([[[1] * len(q.get("in", [])) + [0] * len(q.get("out", []))]]))
        if "box" in q:
            args.update(input_boxes=torch.tensor([[at(q["box"][:2]) + at(q["box"][2:])]], dtype=torch.float32))
        with torch.inference_mode():
            o = self.load()(image_embeddings=self.emb, multimask_output="pick" in q or (len(pts) < 2 and "box" not in q), **args)
            m = torch.nn.functional.interpolate(o.pred_masks[0].float(), (1024, 1024), mode="bilinear", align_corners=False)
            m = torch.nn.functional.interpolate(m, (self.im.height, self.im.width), mode="bilinear", align_corners=False)[0]
        score = o.iou_scores[0, 0].tolist()
        i = q["pick"] if "pick" in q else int(np.argmax(score))
        return torch.sigmoid(m[i]).numpy(), score[i]


def poly(size, polys):
    m = Image.new("L", size)
    for p in polys if isinstance(polys[0][0], list) else [polys]:
        ImageDraw.Draw(m).polygon([tuple(q) for q in p], fill=255)
    return np.asarray(m) > 0


def label(im, spec, seg):
    """部品の番号の絵。手前の物から順に場所を取り、ふちの黒い線は、手前の物に付ける"""
    a = np.asarray(im).astype(np.float32)
    solid, dark, lab, masks = a[..., 3] > 40, (a[..., :3] @ np.float32([.299, .587, .114]) < 62), np.zeros((im.height, im.width), np.uint8), []
    for n, q in spec.items():
        m, score = seg.ask(q) if "box" in q or "in" in q else (np.zeros(lab.shape), 1)
        m = m > .5
        if "poly" in q:
            m |= poly(im.size, q["poly"])
        if "clip" in q:
            m &= poly(im.size, q["clip"])
        if "cut" in q:
            m &= ~poly(im.size, q["cut"])
        if "box" in q or "in" in q:                              # 小さな穴と、離れた小さなかけらを消す
            m = nd.binary_fill_holes(m) if q.get("full", True) else m
            tag, k = nd.label(m)
            if k > 1:
                size = nd.sum(m, tag, range(1, k + 1))
                m = np.isin(tag, 1 + np.flatnonzero(size > max(60, size.max() * q.get("bits", .03))))
        masks.append(m & solid)
        if "box" in q or "in" in q:
            print(f"  {n} {score:.2f}", end="")
    print()
    free = solid & ~np.any(masks, axis=0)                        # どの形にも入らなかった所
    for i, (m, (n, q)) in enumerate(zip(masks, spec.items())):
        lab[m & (lab == 0)] = i + 1
        for _ in range(q.get("loose", 2)):                       # 形のすぐ外の細い所（ふちの線の手前に残る、明るいすき間など）も、自分の物にする
            lab[nd.binary_dilation(lab == i + 1) & free & (lab == 0)] = i + 1
        ink = q.get("ink", 5)                                    # となりの黒い線を、少しずつ自分の物にする（もう手前の物が取った所は、取らない）
        for _ in range(ink):
            lab[nd.binary_dilation(lab == i + 1) & dark & solid & ((lab == 0) | (lab > i + 1))] = i + 1
    return lab


def rest(lab, solid, far=40):
    """どの部品にも入らなかった所を、いちばん近い部品に入れる"""
    left = solid & (lab == 0)
    if left.any() and (lab > 0).any():
        d, idx = nd.distance_transform_edt(lab == 0, return_indices=True)
        lab = np.where(left & (d < far), lab[tuple(idx)], lab)
    return lab


def show(im, lab, spec):
    a = np.asarray(im).astype(float)
    base = a[..., :3] * a[..., 3:] / 255 + np.array(GRAY) * (1 - a[..., 3:] / 255)
    m = (lab > 0)[..., None] * .5
    v = Image.fromarray((base * (1 - m) + HUES[(lab.astype(int) - 1) % 12] * m).clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(v)
    for i, (n, q) in enumerate(spec.items()):
        ys, xs = np.nonzero(lab == i + 1)
        if len(xs):
            d.text((float(np.median(xs)) - 10, float(np.median(ys)) - 5), n, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
        for p, c in [(p, (0, 255, 0)) for p in q.get("in", [])] + [(p, (255, 0, 0)) for p in q.get("out", [])]:
            d.ellipse((p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3), fill=c)
    return v


if __name__ == "__main__":
    who, model, cache = sys.argv[1:4]
    t, spec, out = time.time(), json.loads((HERE / "parts" / f"{who}.json").read_text()), SRC / "parts"
    art = Image.open(SRC / spec["art"]).convert("RGBA")
    solid = np.asarray(art)[..., 3] > 40
    over = rest(label(art, spec["over"], Seg(art, model, cache)), solid, 0)
    hid = Image.open(SRC / spec["hidden"]).convert("RGBA")
    b = under(art, hid, over, spec)
    body = rest(label(b, spec["body"], Seg(b, model, cache)), np.asarray(b)[..., 3] > 40)
    out.mkdir(exist_ok=True)
    for k, lab in (("over", over), ("body", body)):
        p = Image.fromarray(lab, "P")
        p.putpalette([int(v) for v in np.vstack([[[0, 0, 0]], np.tile(HUES, (21, 1))]).ravel()][:768])
        p.save(out / f"{who}_{k}.png", optimize=True)
    if len(sys.argv) > 4:
        v = Image.new("RGB", (art.width * 3, art.height))
        clean = Image.new("RGB", b.size, GRAY)
        clean.paste(b, (0, 0), b)
        for i, one in enumerate((show(art, over, spec["over"]), show(b, body, spec["body"]), clean)):
            v.paste(one, (art.width * i, 0))
        v.save(sys.argv[4])
    print(who, art.size, round(time.time() - t), "秒")
