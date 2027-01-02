#!/usr/bin/env python3
"""film.mjs で撮った動画（音なし）に、ゲームと同じ効果音を重ねる。映像は、そのまま写す（作り直さない）。
使い方：python3 -I Tools/puppet/film/sound.py <撮った動画の場所> <出す場所> [kiri_attack,noa_magic]     名前を書かなければ、全部（1本1秒くらい。4本ずつ同時に）
  動画のとなりの <id>_<動き>.json（こまごとの [動きの名前, 秒]）を見て、動きの秒を、動画の秒に直す。鳴らす音は src/client/cues.ts、音は src/client/sfx/。
  音の大きさは、設定のはじめの値（全体の音 8・効果音 8）。音が無い動画（待機など）は、そのまま写す。esbuild と ffmpeg が要る。
  出す場所の rings.json に、どの動画で、何秒に鳴り始め、何秒にいちばん大きくなるかも書く（[始まり, 山, 音]。確認ページで、鳴った音の言葉を光らせるため）。
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[3]
RATE = 48000
VOL, ROOM, KNEE = 0.64, 3, 0.6        # 大きさと、割れないように丸める所（sfx.ts の startSfx と同じ）

JS = """
import { ringsFor, SOUNDS } from "./src/client/cues";
const jobs = JSON.parse(require("fs").readFileSync(0, "utf8"));
console.log(JSON.stringify({ sounds: SOUNDS, rings: jobs.map(([id, move, herd]) => ringsFor(id, move, herd)) }));
"""


def tell(jobs):
    """音の表（cues.ts）に、だれの・どの動きの音を聞く"""
    with tempfile.TemporaryDirectory() as tmp:
        js = pathlib.Path(tmp) / "a.cjs"
        subprocess.run([ROOT / "node_modules/.bin/esbuild", "--bundle", "--platform=node", "--format=cjs", "--log-level=error", "--loader=ts", f"--outfile={js}"], input=JS, text=True, check=True, cwd=ROOT)
        return json.loads(subprocess.run(["node", js], input=json.dumps(jobs), text=True, check=True, capture_output=True).stdout)


def wave(name, memo={}):
    """音の波（頭の無音を除いた所から）"""
    if name not in memo:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", ROOT / f"src/client/sfx/{name}.mp3", "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], check=True, capture_output=True).stdout
        y = np.frombuffer(raw, np.float32)
        memo[name] = y[int(np.argmax(np.abs(y) > 0.02)):]
    return memo[name]


def takes(log):
    """こまの記録を、動きごとに分ける：[動きの名前, 始まりのこま, こまごとの秒]"""
    out = []
    for i, (name, t) in enumerate(log):
        if out and out[-1][0] == name and t >= out[-1][2][-1]:
            out[-1][2].append(t)
        else:
            out.append([name, i, [t]])
    return [q for q in out if q[0]]


def mix(plays, sec):
    """[秒, 音, 大きさ, 高さ] を混ぜる"""
    y = np.zeros(int(sec * RATE) + 1)
    for at, name, vol, rate in plays:
        w = wave(name)
        q = np.interp(np.arange(0, len(w) - 1, rate), np.arange(len(w)), w) * vol
        i = int(round(at * RATE))
        q, i = (q[-i:], 0) if i < 0 else (q, i)
        n = min(len(q), len(y) - i)
        if n > 0:
            y[i:i + n] += q[:n]
    y *= VOL
    a, k = np.abs(y), 1 - KNEE
    return np.where(a <= KNEE, y, np.sign(y) * (KNEE + k * np.tanh((a - KNEE) / k)))


def main():
    src, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
    names = sys.argv[3].split(",") if len(sys.argv) > 3 else sorted(p.stem for p in src.glob("*.mp4"))
    out.mkdir(parents=True, exist_ok=True)
    logs = {n: json.loads((src / f"{n}.json").read_text()) for n in names}
    parts = [(n, *q) for n in names for q in takes(logs[n]["log"])]
    told = tell([[n.split("_")[0], move, logs[n].get("herd", [])] for n, move, _, _ in parts])
    plays, peaks = {n: [] for n in names}, {n: [] for n in names}
    for (n, _, first, ts), rings in zip(parts, told["rings"]):
        fps = logs[n]["fps"]
        for r in rings:
            k = next((k for k, t in enumerate(ts) if t >= r["at"]), None)      # 音のいちばん大きい所が来るこま。倒れたまま止まっていれば、起き上がってから来る
            if k is not None:
                peak = (first + k) / fps - (ts[k] - r["at"])
                plays[n].append([peak - (r["at"] - r["start"]), r["name"], r["vol"], r["rate"]])
                peaks[n].append([round(max(0.0, peak - (r["at"] - r["start"])), 2), round(peak, 2), r["name"]])
    for name in sorted({q[1] for p in plays.values() for q in p}):
        wave(name)

    def one(n):
        if not plays[n]:
            shutil.copyfile(src / f"{n}.mp4", out / f"{n}.mp4")
            return f"{n}　音なし"
        y = mix(plays[n], len(logs[n]["log"]) / logs[n]["fps"])
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src / f"{n}.mp4", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", out / f"{n}.mp4"],
                       input=y.astype(np.float32).tobytes(), check=True)
        return f"{n}　{len(plays[n])}音　いちばん大きい所 {np.abs(y).max():.2f}"

    book = out / "rings.json"
    told = json.loads(book.read_text()) if book.exists() else {}
    book.write_text(json.dumps({**told, **{n: sorted(q) for n, q in peaks.items()}}))
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(one, names):
            print(line)


main()
