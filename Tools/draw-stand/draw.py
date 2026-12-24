"""15人の立ち絵を、この環境の中の画像AI（FLUX.2 [klein] 4B、Apache 2.0）で描く。使い方と用意は README.md
python3 draw.py <モデルの場所> <出力の場所> [id,id] [--seed 3]   1回目：形と服。1人 2〜4分（CPU 4つ・メモリ15GB のとき）
python3 draw.py <モデルの場所> <出力の場所> [id,id] --rich        2回目：描きこみ（しわ・きず・ふちの光）を足す。先に finish.py を動かし、<id>_base.png を作っておく
1回目の見本は2枚：形＝Tools/muse/stand15 のマネキン、画風＝いまの5人のうち1人（who.json の style）"""
import argparse
import gc
import json
import time
from pathlib import Path

import numpy as np
import torch
from diffusers import AutoencoderKLFlux2, Flux2KleinPipeline, Flux2Transformer2DModel, FlowMatchEulerDiscreteScheduler
from PIL import Image
from transformers import AutoTokenizer, Qwen3ForCausalLM

HERE = Path(__file__).resolve().parent
GUIDE = HERE.parent / "muse/stand15"
WHO = json.loads((HERE / "who.json").read_text())
PLACE = json.loads((GUIDE / "src/place.json").read_text())
PAD, TALL, MOST = 60, 1184, 1_400_000                        # 絵のまわりの空き・高さ・画素の上限
STYLE_X = {"noa": (10, 720), "kiri": (730, 1220), "jack": (1230, 1775), "vio": (1785, 2262), "yuno": (2270, 2690)}   # style.jpg の中の場所


def even(n):
    return round(n / 16) * 16


def doll(i):
    """マネキンの見本を1人ぶん切り出す。返す k は、見本の1画素が何画素になったか（仕上げの大きさ合わせで使う）"""
    sheet = next(s for s, p in PLACE.items() if i in p["box"])
    im = Image.open(GUIDE / f"{sheet}.png").convert("RGB")
    l, t, r, b = PLACE[sheet]["box"][i]
    w, h, H = r - l, b - t + 30, TALL
    k = (H - 2 * PAD) / h
    W = max(even(w * k + 2 * PAD), 640)
    if W * H > MOST:
        q = (MOST / (W * H)) ** .5
        W, H = even(W * q), even(H * q)
        k = min((H - 2 * PAD) / h, (W - 2 * PAD) / w)
    bg = tuple(int(WHO["who"][i]["bg"].split("#")[1][j:j + 2], 16) for j in (0, 2, 4))
    if bg != im.getpixel((2, 2)):                            # 服と近い色の背景なら、見本の背景を別の色に変える
        a = np.asarray(im).astype(float)
        m = np.clip((a[..., 2] - a[..., :2].max(2) - 90) / 165, 0, 1)[..., None]
        im = Image.fromarray((a * (1 - m) + np.array(bg) * m).clip(0, 255).astype(np.uint8))
    c = Image.new("RGB", (W, H), bg)
    d = im.crop((l - 6, t - 6, r + 6, b + 24))
    d = d.resize((round(d.width * k), round(d.height * k)), Image.LANCZOS)
    c.paste(d, ((W - d.width) // 2, (H - d.height) // 2))
    return c, k * PLACE[sheet]["perMeter"]


def style(n):
    x0, x1 = STYLE_X[n]
    im = Image.open(GUIDE / "style.jpg").convert("RGB").crop((x0, 30, x1, 1170))
    return im.resize((even(im.width * 720 / im.height), 720), Image.LANCZOS)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("model"), p.add_argument("out"), p.add_argument("ids", nargs="?"), p.add_argument("--seed", type=int), p.add_argument("--rich", action="store_true")
    o = p.parse_args()
    ids = o.ids.split(",") if o.ids else list(WHO["who"])
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    # 文を読むモデルと絵を描くモデルは、メモリに同時に入らないので、順に使う
    tok = AutoTokenizer.from_pretrained(f"{o.model}/tokenizer")
    te = Qwen3ForCausalLM.from_pretrained(f"{o.model}/text_encoder", dtype=torch.bfloat16, low_cpu_mem_usage=True).eval()
    with torch.inference_mode():
        def read(text):
            return Flux2KleinPipeline._get_qwen3_prompt_embeds(te, tok, text, dtype=torch.bfloat16, device="cpu").clone()
        rich = {i: read(WHO["rich"].replace("{mat}", w["rich"][0]).replace("{col}", w["rich"][1]).replace("{bg}", w["bg"].split(" ")[-2])) for i, w in WHO["who"].items() if o.rich and i in ids}
        emb = {} if o.rich else {i: read(WHO["frame"].replace("{who}", WHO["who"][i]["text"]).replace("{bg}", WHO["who"][i]["bg"])) for i in ids}
        again = {i: read(WHO["who"][i]["edit"]) for i in ids if "edit" in WHO["who"][i] and not o.rich}
    del te
    gc.collect()
    tr = Flux2Transformer2DModel.from_pretrained(f"{o.model}/transformer", torch_dtype=torch.bfloat16, low_cpu_mem_usage=True).eval()
    vae = AutoencoderKLFlux2.from_pretrained(f"{o.model}/vae", torch_dtype=torch.bfloat16).eval()
    pipe = Flux2KleinPipeline(FlowMatchEulerDiscreteScheduler.from_pretrained(f"{o.model}/scheduler"), vae, None, None, tr, is_distilled=True)
    for i in ids:
        a, w, seed = time.time(), WHO["who"][i], WHO["who"][i]["seed"] if o.seed is None else o.seed
        if o.rich:
            im = Image.open(out / f"{i}_base.png").convert("RGB")
            with torch.inference_mode():
                im = pipe(image=[im], prompt_embeds=rich[i], width=im.width, height=im.height, guidance_scale=1.0, num_inference_steps=4, generator=torch.Generator("cpu").manual_seed(w.get("richSeed", 1) if o.seed is None else o.seed)).images[0]
            im.save(out / f"{i}_rich.png")
            print(i, "描きこみ", im.size, round(time.time() - a), "秒", flush=True)
            continue
        big, _ = doll(i)
        small = big.resize((even(big.width * w.get("doll", .5)), even(big.height * w.get("doll", .5))), Image.LANCZOS)
        with torch.inference_mode():
            im = pipe(image=[small, style(w["style"])], prompt_embeds=emb[i], width=even(big.width * w.get("size", 1)), height=even(big.height * w.get("size", 1)), guidance_scale=1.0, num_inference_steps=4, generator=torch.Generator("cpu").manual_seed(seed)).images[0]
            if i in again and o.seed is None:                # 描けた絵の一部だけを、もう一度直させる
                im.save(out / f"{i}_before.png")
                im = pipe(image=[im], prompt_embeds=again[i], width=im.width, height=im.height, guidance_scale=1.0, num_inference_steps=4, generator=torch.Generator("cpu").manual_seed(1)).images[0]
        im.save(out / f"{i}.png")
        print(i, "seed", seed, im.size, round(time.time() - a), "秒", flush=True)


if __name__ == "__main__":
    main()
