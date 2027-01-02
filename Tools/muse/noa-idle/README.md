# ノアの待機（剣を肩にかつぐ）を Muse に頼む

> **送らなくてよい。** 待機は、新しい立ち絵1枚を動かした動き（`src/`）に決まった。下の依頼は、描き直したくなったときの控え。

下の文を、そのまま Muse に貼って送る。画像のリンクが入っているので、添付はいらない。
Muse が「リンクを開けない」と答えたら、下の2枚を保存して添付し、同じ文を送る。

```
Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me; do not guess.
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-idle/1_character.png
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/Tools/muse/noa-idle/2_pose.png

Image 1: the finished character, a huge armored knight. Image 2: a rough draft of 4 animation frames of the same knight, made by bending image 1. Some areas behind the sword arm are blurry.

Redraw image 2 cleanly in the quality of image 1. Make ONE 16:9 image with 4 full-body figures in one row, same positions, same size, same camera as image 2.

POSE: keep every figure's pose exactly as in image 2. All 4 figures face right, almost a side view, as in image 1. Do not turn them toward the viewer.
FEET: both feet stay on the ground in the same place in all 4 figures. Never lift a foot, never step.
FIGURES, from left to right:
- 1: relaxed stance, the sword rests on his right shoulder, blade pointing up and back to the upper left, shield upright in front of him.
- 2: breathing in: chest, shoulders and head slightly higher, the sword still on the shoulder.
- 3: the right hand bounces the sword a little off the shoulder, so the blade stands steeper.
- 4: the sword has dropped back onto the shoulder, the blade lies flatter, the knees give a little.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, armor plates, rust and scratches, same sword in the near (right) hand, same tall shield on the far (left) arm with two gold bands and the broken notch, same broad build, same colors, line art and shading. The waist cloth may swing a little.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no motion blur.
Do NOT draw: text, numbers, borders, extra arms or legs, a second sword or shield. Nothing cropped; figures must not touch each other.
```

## 1. キャラの見本（新しい立ち絵。元の画像は Tools/character-src/noa/stand.webp）

![キャラの見本](1_character.png)

## 2. 姿勢の見本（左から、構え・息を吸う・剣をはねる・のせ直す）

![姿勢の見本](2_pose.png)

## src/：立ち絵1枚から待機を作る試作

- `cut.py`：立ち絵を、剣の腕・盾・体に切り分け、隠れていた所を塗り足す（numpy・OpenCV・Pillow が要る）
- `idle.ts`・`run.cjs`：関節を動かして、動画と静止画にする。ゲームの `src/client/frames.ts` の仕組みを使う（`between` を公開した写しを使った）。`frames.ts` と `tools/make-frame-art.py` は 2027-01-02 に片づけた（取り出すときは `git show 0163738:<場所>`）。
