# キリの3連撃のコマ用マネキン（斜め前向き）

前の12枚の絵は、真横向きのマネキン（`Tools/prototype-kiri-motion/frames.webp`）を見本にしたので、横を向きすぎた。体を元の絵に近い斜め前へ向け直した見本。姿勢は Claude が決めた案で、ユーザーの確認待ち。

- `overview.png`：12の姿勢の一覧（人が見る用。番号つき）
- `guide_A.png`（1〜4）・`guide_B.png`（5〜8）・`guide_C.png`（9〜12）：絵を作る AI に渡す見本。並びは左上→右上→左下→右下
- キャラの見本は `Tools/character-src/kiri_body.webp`、くないの見本は `Tools/prototype-kiri-motion/kiri-side.webp`
- `src/`：見本を作ったプログラム。姿勢は `Tools/prototype-kiri-motion/combo.ts` の数値を使う。体の向きは `main.ts` の `BODY`（数字が大きいほど横を向く）、顔は `FACE`
- 橙＝本人の右の手足（手前）、青＝本人の左の手足（奥）。金の丸＝帯の留め金、茶の線＝胸の革ひも（体の正面の目印）

| 番号 | 名前 | 秒 |
|---|---|---|
| 1 | 構え | 0 |
| 2 | 奥の手もくないへ | 0.13 |
| 3 | ため | 0.21 |
| 4 | 1撃目：斬り上げ（当たり） | 0.29 |
| 5 | 斬り上げの振り抜き | 0.36 |
| 6 | 2撃目：斬り下ろし（当たり） | 0.44 |
| 7 | 斬り下ろしの振り抜き | 0.51 |
| 8 | 大きく振りかぶる | 0.65 |
| 9 | 3撃目：両手で斬り下ろす（当たり） | 0.73 |
| 10 | 振り抜き | 0.77 |
| 11 | 止め | 0.90 |
| 12 | 下がって納める | 1.04 |

## 依頼文（A・B・C で同じ文。添付は、キリの絵と、`guide_A.png`・`guide_B.png`・`guide_C.png` のどれか1枚）

```
Use the two attached images.
Image 1: the character (young ninja with messy brown hair, blue eyes, black face mask). Image 2: a pose guide with 4 wooden mannequins.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

VIEW ANGLE (most important): three-quarter FRONT view, the same as image 1. NOT a side view, NOT a profile. In all 4 figures the chest and belly are turned toward the viewer: the gold belt buckle is near the center of the belt, the whole brown chest strap is visible, both shoulders are visible, and BOTH eyes are visible. Only the arms and legs reach to the right.
POSE: copy each mannequin's pose exactly: body lean, twist, every elbow, knee, hand, foot and blade angle. Orange limbs = the character's right arm and leg (left side of the picture). Blue limbs = the character's left arm and leg (right side of the picture). These colors are only labels: do not copy them.
WEAPONS: black kunai with a ring at the end of the handle, one in each hand, pointing exactly where the mannequin's blade points. If a mannequin's hand is empty, the character's hand is empty too. Same two kunai in all 4 figures.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, black mask, scarf, dark clothes, brown strap, belt with gold buckle, pouches, leg wraps, split-toe shoes, same proportions, same colors, same line art and shading. Clothes, scarf and hair may swing naturally with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs. Nothing cropped: whole body and both blades inside the picture, figures must not touch each other.
```
