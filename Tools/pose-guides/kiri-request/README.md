# キリの描き直し：リポジトリの画像を見せて、画像AIに頼む

**いまは止めている**：立ち絵をもっと敵の方へ向けることになった（ユーザーが決めた）。向きを [angles.png](angles.png) の5つから選んでもらい、新しい立ち絵を1枚作ってから、それを見本にしてお手本と指示を作り直す。下の貼り付ける文は、それまで使わない。

待機から始める（ユーザーが決めた）。残りの動きは、待機の結果を見てから、同じ大きさのお手本にして足す。お手本と依頼文の下書きは `../kiri-moves/REQUEST.md`。

| 番号 | 動き | 画像AIが読む指示 | お手本 | 状態 |
|---|---|---|---|---|
| 1 | 待機 | [1-idle.md](1-idle.md) | [1-idle.png](1-idle.png) | 立ち絵の向きが決まるのを待っている |

キリの見本（毎回同じ）：[character.png](character.png)

## 画像AIに貼り付ける文（1. 待機）

```
Please make one image by following the request in my public GitHub repository.

Instructions (read all of it first):
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/1-idle.md
IMAGE 1, the character:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/character.png
IMAGE 2, the pose guide:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/1-idle.png

Open both images and look at them before drawing. If you cannot open any of these links, do not draw from guesswork: tell me which link failed.

Result: ONE 16:9 image, as large as possible, with 4 full-body figures of the character side by side in one row, copying the 4 poses of the pose guide exactly. Three-quarter FRONT view like IMAGE 1, not a side view. Flat pure green #00FF00 background.
```

リンクを開けないと言われたら：`character.png` と `1-idle.png` を保存して添付し、`1-idle.md` の「Instructions」から下を貼る。

## 作り直すとき

`../kiri-moves/src/request.mjs` が、この3つ（見本・お手本・指示）を書き出す。URL はブランチ名を含むので、取り込んだら `RAW` を直して作り直す。
