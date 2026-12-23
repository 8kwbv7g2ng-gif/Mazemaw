"""Muse（絵を描く AI）への依頼書を作る。docs/muse-inbox.md（入口）と、docs/muse/<名前>.md（1枚につき1つ）を書き出す。
使い方：python3 tools/make-muse-requests.py [ブランチ名]   （省くと、今のブランチ。既定のブランチに入ったあとは HEAD を渡す）
待機は動画で頼む（画像だと、Muse がもとの絵の姿を8回写してしまい、コートも固まったため）。
できた絵を Tools/character-src/<名前>.webp に置いてもう一度動かすと、「できた」に変わり、次の依頼書が出る
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = "8kwbv7g2ng-gif/Mazemaw"
REF = sys.argv[1] if len(sys.argv) > 1 else subprocess.check_output(["git", "branch", "--show-current"], cwd=ROOT, text=True).strip()
RAW, PAGE = f"https://raw.githubusercontent.com/{REPO}/{REF}/", f"https://github.com/{REPO}/blob/{REF}/"

G = "Tools/pose-guides/"
CHAR, PROMPT = G + "jack-attack/0_jack.png", G + "jack-attack/muse-prompt.txt"
START, VIDEO = G + "jack-moves/idle_start.png", G + "jack-moves/muse-prompt-idle-video.txt"
MOVES = [("attack", "攻撃", "jack-attack/guide_", 3), ("damage", "被ダメージ", "jack-moves/guide_damage_", 3),
         ("guard", "ガード", "jack-moves/guide_guard_", 2), ("down", "死亡", "jack-moves/guide_down_", 3)]
FIRST = "jack_idle_video"   # 顔と線の基準。これができるまで、ほかは頼まない


def art(name):
    return f"Tools/character-src/{name}.webp"


def message(name, links, kind):
    return "\n".join([f"Read this request and make the {kind} exactly as written: {RAW}docs/muse/{name}.md",
                      *[f"Image {i + 1}: {RAW}{p}" for i, (_, p) in enumerate(links)],
                      "If you cannot open any of these links, do not make anything. Tell me which link failed."])


def request(name, title, links, prompt=PROMPT, kind="image"):
    text = (ROOT / prompt).read_text().strip()
    pics = "\n\n".join(f"**Image {i + 1}**（{t}）\n\n![Image {i + 1}]({RAW}{p})" for i, (t, p) in enumerate(links))
    (ROOT / f"docs/muse/{name}.md").write_text(f"""# {title}（{name}）

For the {kind} AI: follow only the "Request" section below. The rest is a note for people.

## 1. Museに貼る文

右上のコピーの印を押して、そのままMuseに貼る。画像を付けなくてよい。

```
{message(name, links, kind)}
```

## 2. 「開けない」と言われたら

下の画像を長押しで保存し、**この順番で**Museに付けて、「Request」の文を貼る。

{pics}

## Request

```
{text}
```
""")
    return message(name, links, kind)


def state(name, ready, now):
    return "できた" if (ROOT / art(name)).exists() else "**今はこれ**" if now and now[0] == name else "頼める" if ready else "まだ（待機ができてから）"


base = (ROOT / art(FIRST)).exists()
first = ("ジャック　待機（コインを投げて受ける）　動画", request(FIRST, "ジャック　待機（コインを投げて受ける）　動画", [("最初の1コマ", START), ("キャラの見本", CHAR)], VIDEO, "video"))
now = None if base else (FIRST, *first)
rows = [f"| 待機（コインを投げて受ける） | 動画5秒 | {state(FIRST, True, now)} | [依頼書]({PAGE}docs/muse/{FIRST}.md) |"]
for key, ja, path, count in MOVES:
    for q in range(count):
        name, title = f"jack_{key}_{q + 1}", f"ジャック　{ja}　{q + 1}枚目"
        if base:
            msg = request(name, title, [("キャラの見本", CHAR), ("姿勢の見本", f"{G}{path}{'ABC'[q]}.png"), ("先にできた絵", art(FIRST))])
            if now is None and not (ROOT / art(name)).exists():
                now = (name, title, msg)
        rows.append(f"| {ja} {q + 1}枚目 | {q * 8 + 1}〜{q * 8 + 8} | {state(name, base, now)} | " + (f"[依頼書]({PAGE}docs/muse/{name}.md) |" if base else "|"))

head = f"""# Muse への依頼ボックス

絵を描く AI（Muse）への依頼は、ここから出す。このファイルと `docs/muse/` は、`tools/make-muse-requests.py` が書き出す（手で直さない）。

"""
if now:
    head += f"""## 今頼むもの：{now[1]}

1. 下の文を、右上のコピーの印でコピーする
2. Museに貼って送る（画像は付けなくてよい）
3. できたもの（{'動画' if now[0] == FIRST else '絵'}）を、Claude Code のチャットに送る

```
{now[2]}
```

Museに「開けない」と言われたら、[依頼書]({PAGE}docs/muse/{now[0]}.md) の「2.」のとおりに、画像を付けて頼む。

"""
(ROOT / "docs/muse-inbox.md").write_text(head + "## 一覧\n\n| 頼むもの | コマ | 進み具合 | 依頼書 |\n|---|---|---|---|\n" + "\n".join(rows) + """

## できた絵が届いたら（Claude Code の仕事）

1. 見本と重ねて、姿勢・大きさ・コインの有無・背景・コートの動きを1コマずつ点検する（8コマが同じ絵になっていないか、必ず測る）
2. `Tools/character-src/<依頼書の名前>.webp` に置き（動画は、使うコマを並べた1枚にする）、`python3 tools/make-muse-requests.py` で次の依頼書を出す
3. 動きにして、ユーザーに動画で見せる
""")
print("今頼むもの：", now and now[0], "／ 参照：", REF)
