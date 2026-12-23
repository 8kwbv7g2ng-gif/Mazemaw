# キリの描き直し：リポジトリの画像を見せて、画像AIに頼む

立ち絵を、もっと敵の方（画面の右）へ向ける。向きは [angles.png](angles.png) の5「ほぼ横向き」（ユーザーが決めた）。
できた立ち絵を見本にして、待機から順に、同じ向きで頼む。

| 番号 | 絵 | 画像AIが読む指示 | お手本 | 状態 |
|---|---|---|---|---|
| 0 | 立ち絵 | [0-stand.md](0-stand.md) | [0-stand.png](0-stand.png) | 絵を受け取った（`Tools/character-src/kiri_side.webp`） |
| 1 | 待機（クナイ回し） | [1-idle-hip.md](1-idle-hip.md) | [1-idle-hip.png](1-idle-hip.png) | 絵を受け取った（`Tools/character-src/kiri_idle_spin.webp`）。立ち絵と合わせて5枚で動かした（`Tools/prototype-kiri-idle/`） |
| 2 | 防御（刃を十字に組む） | [2-guard.md](2-guard.md) | [2-guard.png](2-guard.png) | 依頼するところ |

キリの見本：[character-side-look.png](character-side-look.png)（受け取った立ち絵の、目線を敵の方へ向け、目つきを鋭くしたもの。2 から使う）。[character-side.png](character-side.png) は直す前（目がこちらを見ている）で、1 だけに使った。[character.png](character.png) は前の向きの見本で、0 だけに使った

## 画像AIに貼り付ける文（2. 防御：刃を十字に組む）

```
Please make one image by following the request in my public GitHub repository.

Instructions (read all of it first):
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/2-guard.md
IMAGE 1, the character:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/character-side-look.png
IMAGE 2, the pose guide:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/2-guard.png

Open both images and look at them before drawing. If you cannot open any of these links, do not draw from guesswork: tell me which link failed.

Result: ONE 16:9 image, as large as possible, with 4 full-body figures of the character from IMAGE 1 side by side in one row, in the exact poses of the 4 mannequins in IMAGE 2. Same direction as IMAGE 1 in all 4: almost a side view, facing the RIGHT edge of the picture, his sharp eyes looking to the RIGHT, never at the viewer. In figure 2 each index finger goes THROUGH the ring of its kunai. In figures 3 and 4 two closed fists hold the two kunai with the blades pointing UP, crossed like a big X in front of his face. Flat pure green #00FF00 background.
```

リンクを開けないと言われたら：`character-side-look.png` と `2-guard.png` を保存して添付し、`2-guard.md` の「Instructions」から下を貼る。

## 前に使った文（1. 待機：クナイ回し）

```
Please make one image by following the request in my public GitHub repository.

Instructions (read all of it first):
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/1-idle-hip.md
IMAGE 1, the character:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/character-side.png
IMAGE 2, the pose guide:
https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/fervent-dijkstra-ryzuya/Tools/pose-guides/kiri-request/1-idle-hip.png

Open both images and look at them before drawing. If you cannot open any of these links, do not draw from guesswork: tell me which link failed.

Result: ONE 16:9 image, as large as possible, with 4 full-body figures of the character from IMAGE 1 side by side in one row, in the exact poses of the 4 mannequins in IMAGE 2. Same direction as IMAGE 1 in all 4: almost a side view, facing the RIGHT edge of the picture. Only the two arms and the two kunai change between the figures. In figures 2 and 3 each index finger goes THROUGH the ring of its kunai. Flat pure green #00FF00 background.
```

リンクを開けないと言われたら：`character-side.png` と `1-idle-hip.png` を保存して添付し、`1-idle-hip.md` の「Instructions」から下を貼る。

## 作り直すとき

- `0-stand.png`：`../kiri-moves/src/stand.mjs`。`angles.png`：`../kiri-moves/src/angles.mjs`。`character-side.png`・`1-idle-hip.*`・`2-guard.*`：`../kiri-moves/src/side-request.mjs`（後ろに `2-guard` のように書くと、それだけ作る。動きは `side.ts`。5案の見比べ動画は `spins.mjs`）。どれも `THREE_DIR=<three 0.170 を入れた node_modules> node …`
- `../kiri-moves/` の `guide_*.png` と `REQUEST.md` は、前の向き（体20度）のまま。被ダメージ・死亡・3連撃は、横向きのお手本ができるまで頼まない
- `character-side-look.png` は `../../prototype-kiri-idle/parts.py` の `look` で作った
- URL はブランチ名を含むので、取り込んだら書き換える
- お手本を直したら、ファイル名も変える（GitHub の配信に、同じ名前の古い画像が数分残るため）
