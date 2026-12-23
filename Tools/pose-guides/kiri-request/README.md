# キリの描き直し：リポジトリの画像を見せて、画像AIに頼む

立ち絵を、もっと敵の方（画面の右）へ向ける。向きは [angles.png](angles.png) の5「ほぼ横向き」（ユーザーが決めた）。
先に**新しい立ち絵を1枚**作り、よければ、それを見本にして、待機から順に頼む。

| 番号 | 絵 | 画像AIが読む指示 | お手本 | 状態 |
|---|---|---|---|---|
| 0 | 立ち絵 | [0-stand.md](0-stand.md) | [0-stand.png](0-stand.png) | **いまここ**。絵を待っている |
| 1 | 待機 | [1-idle.md](1-idle.md) | [1-idle.png](1-idle.png) | 使わない。前の向き（体20度）のまま。立ち絵が決まったら作り直す |

キリの見本：[character.png](character.png)（向きは前のまま。服・顔・色の見本として使う）

## 画像AIに貼り付ける文（0. 立ち絵）

```
Please make one image by following the request in my public GitHub repository.

Instructions (read all of it first):
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/0-stand.md
IMAGE 1, the character:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/character.png
IMAGE 2, the pose guide:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/0-stand.png

Open both images and look at them before drawing. If you cannot open any of these links, do not draw from guesswork: tell me which link failed.

Result: ONE portrait 3:4 image, as large as possible, with ONE full-body figure of the character in the exact pose and direction of the pose guide: almost a side view, facing the RIGHT edge of the picture. Take only his design from IMAGE 1, not its direction. Flat pure green #00FF00 background.
```

リンクを開けないと言われたら：`character.png` と `0-stand.png` を保存して添付し、`0-stand.md` の「Instructions」から下を貼る。

## 作り直すとき

- `0-stand.png`：`../kiri-moves/src/stand.mjs`。`angles.png`：`../kiri-moves/src/angles.mjs`。どちらも `THREE_DIR=<three 0.170 を入れた node_modules> node …`
- `character.png`・`1-idle.*`：`../kiri-moves/src/request.mjs`
- URL はブランチ名を含むので、取り込んだら書き換える
