# ヴィオの動きのマネキン（待機・攻撃・ガード・被ダメージ・死亡）

5つとも、ユーザーが決めた（2026-12-23）。攻撃は5案（`ideas.png`・`ideas.mp4`）の1番。次は、Muse で絵にする（ユーザー）。

- `motions.png`：5つの動きの姿勢の一覧／`motions.mp4`：動き（ふつうの速さ2回とゆっくり1回。待機は2周）
- `0_vio.png`：Muse に渡すキャラの見本（もとは `src/client/art/vio.webp`）
- `guide_A.png`〜`guide_D.png`：Muse に渡す姿勢の見本。並びは左上→右上→左下→右下
- `src/`：見本を作ったプログラム。姿勢と時間は `poses.mjs`、見本の並びは `guides.mjs`、描くのは `main.js`、書き出すのは `render.mjs`（three.js 0.170 と esbuild でまとめる）。ゲームには入らない
- 橙＝本人の右の手足（手前。地図の束）、青＝本人の左の手足（奥。眼鏡）。持ち方と向きは、今の絵と同じ
- 動画の柱・玉・光は、敵の場所と当たる瞬間の目印。見本には出ない

| 動き | 中身 | 長さ |
|---|---|---|
| 待機 | 息をしながら眼鏡に手をやり、ときどき地図を見て、道をなぞる（くり返し） | 4.8秒 |
| 攻撃 | 地図を広げて、敵を指さす。0.33秒で当たり、光が落ちる | 1.45秒 |
| ガード | 束を立てて盾にする（0.16秒）。攻撃を受けると後ろへ押され、踏みとどまる | 1.55秒 |
| 被ダメージ | のけぞって帽子が浮き、一歩下がって帽子を押さえる | 1.0秒 |
| 死亡 | よろめいて、ひざをつき、前へ倒れる。帽子と地図が床に落ちる。倒れた形で止まる | 1.75秒 |

## 見本の番号

| 見本 | 左上 | 右上 | 左下 | 右下 |
|---|---|---|---|---|
| A（攻撃） | 1 構え | 2 眼鏡を上げる | 3 地図を広げる | 4 指さし |
| B | 5 巻き戻す（攻撃の終わり） | 6 地図を見る（待機） | 7 ガード | 8 ガードで受ける |
| C | 9 のけぞる（被ダメージ） | 10 帽子を押さえる | 11 よろめく（死亡） | 12 ひざをつく |
| D | 13 うなだれる（死亡） | 14 前へ倒れる | 15 倒れた | 16 眼鏡を上げる（待機） |

## Muse への依頼文（A〜D で同じ文。添付は `0_vio.png` と、`guide_A.png`〜`guide_D.png` のどれか1枚）

```
Use the two attached images.
Image 1: the character, a tall, slim, calm strategist (long straight dark hair, round glasses, a wide-brimmed navy hat with a gold star and a big red feather, a long navy coat with gold trim and gold star ornaments, navy vest, dark brown trousers, tall laced brown boots, and a bundle of two old rolled parchment maps, the lower one partly unrolled with a torn edge). Image 2: a pose guide with 4 wooden mannequins wearing the hat and carrying the maps.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow, knee, hand and foot, and the angle of the maps and the hat. Orange limbs = the character's right arm and leg (near side). Blue limbs = the character's left arm and leg (far side). These colors are only labels: do not copy them. All 4 figures face right.
PROPS: keep the maps, the unrolled sheet and the hat exactly where the guide shows them: in the hand, in the air or on the floor. If the hat is off the head in the guide, draw the bare head with the same long dark hair. Always exactly one hat and two maps.
CHARACTER: identical in all 4 figures and identical to image 1: same face, same glasses, same hair, same coat, same gold stars, same boots, same slim build, same colors, same line art and shading. The coat tails, hair and feather may swing with the movement, but both boots must stay visible.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second hat. No blood, no wounds. Nothing cropped: the whole body and every prop inside the picture, figures must not touch each other.
```

## このあと

できた絵を `tools/make-frame-art.py` で切り抜き、`src/client/frames.ts` で動かす（ノアと同じ）。指さしの光は、絵ではなく画面側で描く。
ゲームが今呼んでいるのは攻撃だけ（`src/client/app.ts`）。ガード・被ダメージ・死亡は、呼び出しと、倒れた形で止める仕組みを足す必要がある。
