# ノアの攻撃（盾で殴って、斬り下ろす）のコマ用マネキン

ユーザーが5案から1番を選び、盾は敵の側（左右を返した絵）と決めた（2026-12-23）。

- `0_noa.png`：左右を返したノアの絵（Muse に渡すキャラの見本。もとは `src/client/art/noa.webp`）
- `guide_A.png`（1〜4）・`guide_B.png`（5〜8）：Muse に渡す姿勢の見本。並びは左上→右上→左下→右下
- `noa_poses.png`：8つの姿勢の一覧（人が見る用）／`overview.png`：選ぶ前の5案の一覧
- `src/`：見本を作ったプログラム。姿勢と時間は `poses.mjs` の1つ目（three.js 0.170 と esbuild でまとめる）。ゲームには入らない
- 橙＝本人の右の手足（手前。剣）、青＝本人の左の手足（奥。盾）

| 番号 | 名前 | 秒 |
|---|---|---|
| 1 | 構え | 0 |
| 2 | ため | 0.17 |
| 3 | 踏み出し | 0.26 |
| 4 | 盾打ち（当たり） | 0.35 |
| 5 | 振り上げ | 0.54 |
| 6 | 振り下ろし | 0.60 |
| 7 | 斬り（当たり。0.90 まで止める） | 0.67 |
| 8 | 引き | 1.18 |

## Muse への依頼文（A と B で同じ文。添付は `0_noa.png` と、`guide_A.png` か `guide_B.png`）

```
Use the two attached images.
Image 1: the character, a huge armored knight (closed blue helmet with glowing pale-blue eyes, worn and rusty blue plate armor, torn pale cloth hanging at the waist, a long sword, and a giant blue tower shield with two gold bands and a broken notch in its top edge). Image 2: a pose guide with 4 wooden mannequins holding a sword and a shield.

Redraw image 2, replacing each mannequin with the knight from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow, knee, hand, foot, sword angle and shield angle. Orange limbs = the knight's right arm and leg (near side). Blue limbs = the knight's left arm and leg (far side). These colors are only labels: do not copy them. All 4 figures face right.
EQUIPMENT: the sword is always in his RIGHT hand, the shield is always on his LEFT arm. The shield is as tall as in the guide and tilted exactly like the guide. Show the sword or shield behind the body wherever the guide does.
CHARACTER: identical in all 4 figures and identical to image 1: same helmet, same armor plates, rust and scratches, same sword, same shield with two gold bands and the broken notch, same heavy, broad build, same colors, same line art and shading. The waist cloth may swing with the movement.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no slash effects, no motion blur.
Do NOT draw: the mannequin, orange limbs, text, numbers, borders, grid lines, extra arms or legs, a second sword or shield. Nothing cropped: the whole body, sword and shield inside the picture, figures must not touch each other.
```

## できた絵と使い方（2026-12-23）

**いまは使っていない。** 向きを「ほぼ真横」に変えて、`Tools/muse/noa-motions/` の見本で描き直した（絵は `Tools/character-src/noa/`、切り分け方は `tools/frame-art/noa.json`）。以下は前の絵の記録。切り分ける道具 `tools/make-frame-art.py` と部品の絵は、2027-01-02 に片づけた（取り出すときは `git show 0163738:<場所>`）。

ユーザーが Muse で作った2枚は `Tools/character-src/noa_attack_a.webp`・`noa_attack_b.webp`。`python3 tools/make-frame-art.py noa` で部品に分け、`src/client/frames.ts` の `NOA` で動かす。姿勢の間は計算でつなぐので、絵は6枚のまま。
1番は足先が浮き、2番は手前の足が上がっていて見本とちがうので、使っていない。構えは、両足が床に着いている8番を使う。
