# キリの攻撃（二連斬り）のコマ用マネキン

Muse に、キリを8つの姿勢で描いてもらうための見本。姿勢は Claude が決めた案で、ユーザーの確認待ち。

- `overview.png`：8つの姿勢の一覧（人が見る用。番号つき）
- `guide_A.png`（1〜4）・`guide_B.png`（5〜8）：Muse に渡す見本。並びは左上→右上→左下→右下
- キャラの見本は `Tools/character-src/kiri_body.webp`
- `src/`：見本を作ったプログラム。`poses.mjs` の数値を変えて three.js（0.170）と esbuild でまとめ、ブラウザで `shot(番号, 幅, 高さ)` を呼ぶと画像になる。ゲームには入らない

色の意味：橙＝本人の右の手足（手前側）、青＝本人の左の手足（奥側）。

| 番号 | 名前 | 秒 |
|---|---|---|
| 1 | 構え | 0 |
| 2 | ため | 0.14 |
| 3 | 踏み込み | 0.24 |
| 4 | 一の太刀（当たり） | 0.32 |
| 5 | 振り抜き | 0.42 |
| 6 | 切り返し | 0.56 |
| 7 | 二の太刀（当たり） | 0.66 |
| 8 | 跳びのき | 0.90 |

## Muse への依頼文
A と B で同じ文を使う。添付は、キリの絵と、`guide_A.png`（2回目は `guide_B.png`）の2枚。

```
Use the two attached images.
Image 1: the character (young ninja with messy brown hair, blue eyes, black face mask). Image 2: a pose guide with 4 wooden mannequins.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow, knee, hand, foot and blade angle. Orange limbs = the character's right arm and leg (near side). Blue limbs = the character's left arm and leg (far side). All 4 figures face right.
WEAPONS: one short ninja sword in each hand, gripped firmly, pointing exactly where the mannequin's blade points. Same two swords in all 4 figures.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, same colors, same line art and shading. Clothes, scarf and hair may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture, figures must not touch each other.
```
