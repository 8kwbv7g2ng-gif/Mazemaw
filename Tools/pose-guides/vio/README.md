# ヴィオの動きのマネキン（待機・攻撃・ガード・被ダメージ・死亡）

5つとも、ユーザーが決めた（2026-12-23）。攻撃は5案（`ideas.png`・`ideas.mp4`）の1番。次は、Muse で絵にする（ユーザー）。

- `motions.png`：5つの動きの姿勢の一覧／`motions.mp4`：動き（ふつうの速さ2回とゆっくり1回。待機は2周）
- `0_vio.png`：Muse に渡すキャラの見本（もとは `src/client/art/vio.webp`）
- `sheet1_idle.png`〜`sheet7_down.png`：Muse に渡す姿勢の見本（54コマ、7枚。2048×1152）。1枚に横4人×縦2人（最後だけ横3人×縦2人）。並びは左上から右へ、次に下の段
- `frames.mp4`：実際のコマ数で動かした比べ動画（左＝前の16コマの案、右＝54コマ）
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

## コマの割り振り（54コマ）

2026-12-23 に、ユーザーが「コマ数を増やして、ぬるぬる動くように」と決めた。速く動く所は約24〜30コマ／秒、止まる所は少なくした。秒と出し方は `src/guides.mjs`（`FRAMES`・`PLAY`）が正。

| 見本 | 動き | コマ | 使い回し |
|---|---|---|---|
| sheet1_idle | 待機 | 8 | 1コマ目が、どの動きにも使う「構え」。手を戻すときは、下ろすコマを逆の順で使う |
| sheet2_attack・sheet3_attack | 攻撃 | 16 | 2枚目の最後のコマが指さし（当たり）。3枚目は、地図の揺れと巻き戻し |
| sheet4_guard | ガード | 8 | 上の段＝束を立てる、下の段＝受ける。下ろすときは上の段を逆の順で使う |
| sheet5_damage | 被ダメージ | 8 | |
| sheet6_down・sheet7_down | 死亡 | 14 | 最後のコマ（倒れた形）で止める |

## Muse への依頼文（7枚とも同じ文。添付は `0_vio.png` と、見本のどれか1枚）

```
Use the two attached images.
Image 1: the character, a tall, slim, calm strategist (long straight dark hair, round glasses, a wide-brimmed navy hat with a gold star and a big red feather, a long navy coat with gold trim and gold star ornaments, navy vest, dark brown trousers, tall laced brown boots, and a bundle of two old rolled parchment maps, the lower one partly unrolled with a torn edge). Image 2: a pose guide with wooden mannequins in a grid. They are consecutive frames of ONE smooth animation, read left to right, top row first.

Redraw image 2, replacing every mannequin with the character from image 1. Make ONE 16:9 image with exactly the same grid, the same number of figures, same positions, same size, same camera.

ANIMATION: these frames will be played one after another, so the character must look like one single drawing that moves. Neighbouring figures differ only by the small pose change shown in the guide. Do not redesign, simplify or restyle anything between figures: same head size, same body height, same line thickness, same light direction, same position of every star, button, seam and strap.
POSE: copy each mannequin's pose exactly, even when two poses look almost the same: body lean, twist, head direction, every elbow, knee, hand and foot, and the angle of the maps and the hat. Orange limbs = the character's right arm and leg (near side). Blue limbs = the character's left arm and leg (far side). These colors are only labels: do not copy them. All figures face right.
PROPS: keep the maps, the unrolled sheet and the hat exactly where the guide shows them: in the hand, in the air or on the floor. If the hat is off the head in the guide, draw the bare head with the same long dark hair. Always exactly one hat and two maps per figure.
CHARACTER: identical in all figures and identical to image 1: same face, same glasses, same hair, same coat, same boots, same slim build, same colors, same line art and shading. The coat tails, hair and feather swing a little and change gradually from frame to frame. Both boots must stay visible.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow around the body, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second hat. No blood, no wounds. Nothing cropped: the whole body and every prop inside the picture, figures must not touch each other.
```

## このあと

できた絵を `tools/make-frame-art.py` で切り抜き、`src/client/frames.ts` で動かす（ノアと同じ）。切り抜く道具は今 2×2 の4人だけに対応しているので、4×2・3×2 も読めるようにする。コマどうしの身長・位置・明るさのずれも、ここでそろえる。指さしの光は、絵ではなく画面側で描く。
ゲームが今呼んでいるのは攻撃だけ（`src/client/app.ts`）。ガード・被ダメージ・死亡は、呼び出しと、倒れた形で止める仕組みを足す必要がある。
