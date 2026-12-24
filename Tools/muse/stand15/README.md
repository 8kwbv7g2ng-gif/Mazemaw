# 残り15人の立ち絵を Muse に頼む

いまの5人（キリ・ノア・ヴィオ・ユノ・ジャック）と同じ絵の質で、残り15人の立ち絵を作るための依頼。**いまは予備。** 15人の絵は、2026-12-24 に別の画像AIで描いた（`Tools/draw-stand/`、できた絵は `Tools/character-src/stand15/`）。Muse で作り直したくなったときに使う。Muse に頼む文と見本は、画像AIで描くときの見本としても使っている。構えは `Tools/pose-guides/new15/` の案のうち、15人とも1番（おすすめ）を仮に使っている。

## やり方

1. Muse で**新しい会話**を開き、下の「貼る文」を1つ貼って送る（1回で3人ぶん。全部で5回）。画像は付けなくてよい
2. 「リンクを開けない」と答えたら、`style.jpg` と、その回の見本（`1_attack.png` など）を付けて、`ask/` の中の同じ名前の文を貼る
3. できた絵を、そのままチャットで Claude に渡す。1人だけ変な絵になったら、その人だけ「1人だけ描き直すときに貼る文」で頼む

届いたあと、Claude がすること（`numpy`・`scipy`・`Pillow` が要る）：

```bash
python3 Tools/muse/stand15/src/cut.py 1_attack 届いた絵.png                # 3人に切り分ける
python3 Tools/muse/stand15/src/cut.py 1_attack 届いた絵.png --only zanku   # 1人だけ入れかえる
```

`Tools/character-src/stand15/` に、背景を消した絵と、大きさ・床の高さをそろえた絵、いまの5人と並べた `compare.webp` ができる。細かさ・色のこさ・暗い所の数字も、いまの5人とくらべて出る（目安。最後は目で見て決める）。`docs/assets-licenses.md` にも1行足す。

## 中身

- `style.jpg`：絵の質の見本。いまの5人の、横向きのもとの絵を並べた物（ノアは `Tools/character-src/noa/stand.webp`。ほかの4人は、まだ `claude/init-mazemaw` に入っていないブランチの絵：キリ `claude/fervent-dijkstra-ryzuya`、ヴィオ `claude/bold-heisenberg-zl0dn8`、ユノ `claude/sharp-babbage-f0cyud`、ジャック `claude/jolly-hopper-s8rfez` の `Tools/character-src/`）
- `1_attack.png`〜`5_luck.png`：姿勢・持ち物・色・背たけの見本（マネキン）。`src/guide.mjs` で作り直す
- `ask/`：依頼文の全文（英語）。`src/people.mjs`（15人の見た目と姿勢の言葉、使う構えの番号）を直して、`src/prompt.mjs` で書き出し直す
- 背景の色：攻め・守り・補助は緑、回復・運まかせは青（服の色と重ならないほう）

構えを変えるときは、`src/people.mjs` の `PICK` に番号を書き（例：`{ zakuro: 3 }`）、同じファイルの `pose` の文も直してから、`guide.mjs` と `prompt.mjs` を動かす。

## 仮の物

目の色・髪型・服の細かい形・年ごろは、`data/characters.json` の「見た目」に書いていない所を、この依頼で足した（決まった物ではない）。ダリオの鉄こぶし・レイの剣・トビのおもちゃの剣・ノエルの短剣は、仮の装備一覧から借りた。

<!-- ここから下は src/prompt.mjs が書き出す -->

## 貼る文（5回）

### 1. 攻め：ザクロ・カンナ・ザンク

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/1_attack.txt?v=e4f025b
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

![姿勢と色の見本](1_attack.png)

### 2. 守り：ダリオ・ベルタ・レイ

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/2_defense.txt?v=0a25f9a
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

![姿勢と色の見本](2_defense.png)

### 3. 補助：クロエ・ヨハン・トモエ

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/3_support.txt?v=e669198
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

![姿勢と色の見本](3_support.png)

### 4. 回復：カルロ・マリン・ネロ

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/4_heal.txt?v=cb1853b
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

![姿勢と色の見本](4_heal.png)

### 5. 運まかせ：トビ・ロッタ・ノエル

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/5_luck.txt?v=adb8c6b
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

![姿勢と色の見本](5_luck.png)

## 1人だけ描き直すときに貼る文

**ザクロ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/zakuro.txt?v=aeff2f5
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**カンナ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/kanna.txt?v=164bb64
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ザンク**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/zanku.txt?v=5547b45
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ダリオ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/dario.txt?v=b4a5b70
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ベルタ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/berta.txt?v=08c7191
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**レイ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/rei.txt?v=12ebd1a
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**クロエ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/kuroe.txt?v=4a4cfe5
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ヨハン**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/yohan.txt?v=f996b34
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**トモエ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/tomoe.txt?v=84f1b43
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**カルロ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/carlo.txt?v=b75aeb7
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**マリン**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/marin.txt?v=7414d2e
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ネロ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/nero.txt?v=72e1cda
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**トビ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/tobi.txt?v=6eb0aa9
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ロッタ**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/lotta.txt?v=5ff72ba
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```

**ノエル**

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/wonderful-curie-llec16/Tools/muse/stand15/ask/one/noel.txt?v=b309005
If you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.
```
