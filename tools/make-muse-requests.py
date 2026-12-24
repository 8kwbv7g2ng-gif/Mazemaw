"""ジャックの絵を Muse（絵を描く AI）に頼む依頼書を作る。docs/muse/jack.md（一覧と、今頼むもの）と、docs/muse/<名前>.md（1枚につき1つ）を書き出す。どのキャラの依頼も、入口は docs/muse-inbox.md（手で書く）。
使い方：python3 tools/make-muse-requests.py [ブランチ名]   （省くと、今のブランチ。既定のブランチに入ったあとは HEAD を渡す）
どの依頼も画像で頼む（動画では頼まない）。見本を Image 1 にするのは、キャラの絵を先に置くと、Muse がその姿を8回写してしまったため。
8体の説明（cells.json）がまだ無い絵は、依頼書を出さない。説明なしで頼むと、同じ姿が並びやすいため（待機の1回目の失敗）
できた絵を Tools/character-src/<名前>.webp に置いてもう一度動かすと、「できた」に変わり、次の依頼書が出る
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO = "8kwbv7g2ng-gif/Mazemaw"
REF = sys.argv[1] if len(sys.argv) > 1 else subprocess.check_output(["git", "branch", "--show-current"], cwd=ROOT, text=True).strip()
RAW, PAGE = f"https://raw.githubusercontent.com/{REPO}/{REF}/", f"https://github.com/{REPO}/blob/{REF}/"

G = "Tools/pose-guides/"
CHAR, PROMPT = G + "jack-attack/0_jack.png", G + "jack-attack/muse-prompt.txt"
CELLS = json.loads((ROOT / G / "jack-moves/cells.json").read_text())   # 8体それぞれの様子。まだ書いていない絵は None
MOVES = [("idle", "待機", "jack-moves/guide_idle_", 3), ("attack", "攻撃", "jack-attack/guide_", 3), ("damage", "被ダメージ", "jack-moves/guide_damage_", 3),
         ("guard", "ガード", "jack-moves/guide_guard_", 2), ("down", "死亡", "jack-moves/guide_down_", 3)]
FIRST = "jack_idle_1"   # 顔と線の基準になる絵。これができたら待機の残りを、待機が3枚そろったら、ほかの動きを頼む
LOOK = G + "jack-moves/jack_look.png"   # 待機のあとの動きに付ける、キャラの見本（描き直した立ち絵。ななめ右・7.5頭身。stance.py で書き出したもの）
STANCE = "jack_stance"   # 立ち絵の描き直し（敵の方へ向ける）。2体だけの絵なので、8コマの依頼とは別の文を使う
DONE = G + "jack-moves/finished_idle.jpg"   # 2枚目からの依頼に付ける、できあがりの見本（コートの揺れを小さく直したもの）


def art(name):
    return f"Tools/character-src/{name}.webp"


def ver(data):
    """中身が変わると URL も変わるようにする印。Muse が、前に開いた古い絵や文を使い回さないため"""
    return "?v=" + hashlib.sha1(data).hexdigest()[:6]


def raw(path):
    return RAW + path + ver((ROOT / path).read_bytes())


def message(name, links, text):
    return "\n".join([f"Read this request and make the image exactly as written: {RAW}docs/muse/{name}.md{ver(text.encode())}",
                      *[f"Image {i + 1}: {raw(p)}" for i, (_, p) in enumerate(links)],
                      "If you cannot open any of these links, do not make anything. Tell me which link failed."])


def request(name, title, guide, cells, note):
    links = [("姿勢の見本", guide), ("キャラの見本", CHAR)] + ([("先にできた絵", DONE)] if name != FIRST else [])
    text = (ROOT / PROMPT).read_text().strip()
    if not name.startswith("jack_idle"):
        links = [("姿勢の見本", guide), ("キャラの見本", LOOK)]
        if name == "jack_attack_2":      # 3枚目には付けない。似た姿勢の絵を付けると、Muse がそのまま写してしまった（jack_attack_3a.webp）
            links.append(("先にできた絵", G + "jack-attack/finished_1.jpg"))      # 足の置き方を直した1枚目（attack_art.py）
    if name == STANCE:
        links = [("姿勢の見本", guide), ("今の立ち絵", G + "jack-moves/jack_now.png")]
        text = (ROOT / G / "jack-moves/stance-prompt.txt").read_text().strip()
    if cells:
        text += ("\n\n" + note if note else "") + "\n\nTHE 8 FRAMES (top row left to right, then bottom row):\n" + "\n".join(f"{i + 1}. {c}" for i, c in enumerate(cells))
        text += "\nBefore you finish, compare the 8 figures. If two of them have the same arm, legs or coat hem, redraw them from image 1."
    pics = "\n\n".join(f"**Image {i + 1}**（{t}）\n\n![Image {i + 1}]({raw(p)})" for i, (t, p) in enumerate(links))
    (ROOT / f"docs/muse/{name}.md").write_text(f"""# {title}（{name}）

For the image AI: follow only the "Request" section below. The rest is a note for people.

## 1. Museに貼る文

右上のコピーの印を押して、そのままMuseに貼る。画像を付けなくてよい。

```
{message(name, links, text)}
```

## 2. 「開けない」と言われたら

下の画像を長押しで保存し、**この順番で**Museに付けて、「Request」の文を貼る。

{pics}

## Request

```
{text}
```
""")
    return message(name, links, text)


# 頼むのを止めておく理由。立ち絵を描き直すと、どの依頼も見本が変わるため、決まるまで新しい絵を頼まない。頼めるようになったら空にする
HOLD = ""
rows, now, nows = [], None, []
(ROOT / "docs/muse").mkdir(exist_ok=True)
idle = [(ROOT / art(f"jack_idle_{i}")).exists() for i in (1, 2, 3)]
stance = request(STANCE, "ジャック　立ち絵（敵の方へ向ける）", G + "jack-moves/guide_stance.png", None, None)
if not (ROOT / art(STANCE)).exists():
    now = (STANCE, "ジャック　立ち絵（敵の方へ向ける）", stance)
    nows.append(now)
rows.append(f"| 立ち絵の描き直し | 2体（コインを持つ手・開いた手） | {'**今はこれ**' if now else 'できた'} | [依頼書]({PAGE}docs/muse/{STANCE}.md) |")
for key, ja, path, count in MOVES:
    for q in range(count):
        name, title = f"jack_{key}_{q + 1}", f"ジャック　{ja}　{q + 1}枚目"
        cells = CELLS.get(key, [None] * count)[q]
        done, ready = (ROOT / art(name)).exists(), bool(cells) and (name == FIRST or (idle[0] if key == "idle" else all(idle)))
        if ready:
            msg = request(name, title, f"{G}{path}{'ABC'[q]}.png", cells, CELLS["note"].get(key, [None] * count)[q])
            if not done and not HOLD and (now is None or nows[0][0].startswith(f"jack_{key}_") and q):      # 2枚目と3枚目は、いっしょに頼める
                now = (name, title, msg)
                nows.append(now)
        state = "できた" if done else "**今はこれ**" if name in [n[0] for n in nows] else f"止めている（{HOLD}）" if ready and HOLD else "頼める" if ready else "まだ（前の絵ができてから）"
        cut = ("決めの姿8つ（始めから終わりまで）" if q == 0 else "間の8コマ") if key in ("idle", "attack", "damage") else f"{q * 8 + 1}〜{q * 8 + 8}"
        rows.append(f"| {ja} {q + 1}枚目 | {cut} | {state} | " + (f"[依頼書]({PAGE}docs/muse/{name}.md) |" if ready else "|"))

head = f"""# ジャックの絵の依頼

絵を描く AI（Muse）に、ジャックの絵を頼むページ。ほかのキャラは [依頼ボックス](../muse-inbox.md) から。このファイルと、同じフォルダの `jack_*.md` は、`tools/make-muse-requests.py` が書き出す（手で直さない）。

"""
for now in nows:
    head += f"""## 今頼むもの：{now[1]}

1. 下の文を、右上のコピーの印でコピーする
2. Museに貼って送る（画像は付けなくてよい）
3. できた絵を、Claude Code のチャットに送る{'（1枚ごとに、Museの新しい会話で頼む。絵は、そろってから送っても、1枚ずつでもよい）' if len(nows) > 1 else ''}

```
{now[2]}
```

Museに「開けない」と言われたら、[依頼書]({PAGE}docs/muse/{now[0]}.md) の「2.」のとおりに、画像を付けて頼む。

"""
if HOLD and not nows:
    head += f"## 今は頼まない（{HOLD}）\n\n決まったら、ここに貼る文が出る。\n\n"
(ROOT / "docs/muse/jack.md").write_text(head + "## 一覧\n\n| 絵 | コマ | 進み具合 | 依頼書 |\n|---|---|---|---|\n" + "\n".join(rows) + """

## できた絵が届いたら（Claude Code の仕事）

1. 見本と重ねて、姿勢・大きさ・コインの有無・背景・コートの動きを1コマずつ点検する（8コマが同じ絵になっていないか、必ず測る）
2. `Tools/character-src/<依頼書の名前>.webp` に置き、`python3 tools/make-muse-requests.py` で次の依頼書を出す
3. 動きにして、ユーザーに動画で見せる
""")
print("今頼むもの：", [n[0] for n in nows], "／ 参照：", REF)
