# ジャックの攻撃（コインを指ではじいて、撃つ）のコマ用マネキン

ユーザーが5案から1番を選んだ（2026-12-23）。待機・被ダメージ・ガード・死亡は `../jack-moves/`。

- `0_jack.png`：Muse に渡すキャラの見本（もとは `src/client/art/jack.webp`。まわりの光とコインの軌跡の線を消した）
- `guide_A.png`（1〜8）・`guide_B.png`（9〜16）・`guide_C.png`（17〜24）：Muse に渡す姿勢の見本。横4×縦2で、並びは左上から右へ、次に下の段
- `overview.png`：選ぶ前の5案の一覧
- `src/`：見本を作ったプログラム。姿勢と時間は `poses.mjs` の1つ目（three.js 0.170 と esbuild でまとめ、ブラウザで `shot(番号, 秒, 幅, 高さ)`。`check()` は足の滑りと床もぐりの点検、`pick()` はコマの時刻を選ぶ、`gap()` はコマの間に動く距離）。ゲームには入らない
- 橙＝本人の右の手足（手前。腰の手）、青＝本人の左の手足（奥。コインの手）。緑の布は、コートのすその揺れ方の見本

24コマ（構えは、待機の1番を使う）。時刻は `../jack-moves/frames.json`。一覧の絵は `../jack-moves/poses.png`。0.33 秒に当たる。コインは 1〜6 と 22〜24 だけ手にある。

飛んでいるコインは、ゲームの側で別に描く。

## 背景は青（ノアと違う）

ジャックは帽子とコートが緑なので、緑の背景だと切り抜くときに服まで消える。背景は青 `#0000FF` で頼む。`tools/make-frame-art.py` の `key()` は緑だけなので、絵が届いたら、青も消せるように直してから切り抜く。

## Muse への依頼文（ジャックの14枚すべてで同じ文）

添付は `0_jack.png`、見本1枚（ここの `guide_A`〜`C.png`、`../jack-moves/` の11枚）、できていれば先に描いた絵1枚（待機の1枚目。顔・大きさ・線をそろえるため）。見本1枚につき、絵を1枚作る。

```
Use the attached images.
Image 1: the character, a cheerful gambler (wavy brown hair, blue-green eyes, confident smile, tall green hat with a rose-pink band and a large rose-pink feather, long open green coat with brass buttons, rose-pink scarf and vest, dark trousers, brown leather boots, one gold coin). Image 2: a pose guide with 8 wooden mannequins, 4 columns x 2 rows. Image 3 (only if attached): finished frames of the same character. Match its face, proportions, line thickness, colors and shading exactly, but take the poses and the figure size only from image 2.

Redraw image 2, replacing each mannequin with the gambler from image 1. Make ONE 16:9 image with the same 4x2 layout: 8 full-body figures, same positions, same size, same camera.

ANIMATION: these are 8 consecutive frames of one hand-drawn animation, read left to right, top row first. Neighboring poses differ only a little. Change only what the guide changes, and keep everything else exactly the same. The head size, body size, face, hat and line thickness must stay exactly the same in all 8 frames, so that the animation does not flicker.
POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow, wrist, knee, hand and foot. Orange limbs = his right arm and leg (near side). Blue limbs = his left arm and leg (far side). These colors are only labels: do not copy them. Standing figures face right. If a mannequin is falling backward or lying on its back, draw him falling or lying on his back in exactly the same way, head on the left. Both feet are exactly where the guide puts them.
HAT: draw the hat exactly where the guide shows it: on his head, held in his hands, or resting on his face. If a mannequin has no hat, draw his bare head with wavy brown hair and draw no hat anywhere in that frame.
COIN: draw the gold coin only where the mannequin holds one, in his LEFT hand. If the mannequin holds no coin, draw no coin.
CARDS: if the mannequin holds red cards, draw playing cards (dark red backs, thin white borders) in his LEFT hand, same size and same opening of the fan as the guide. If there are no cards, draw no cards.
COAT: the pale green cloth on the mannequin shows only how far the coat tails swing. Draw his full long green coat, open at the front, knee length.
CHARACTER: identical in all 8 frames and identical to image 1: same face, hair, hat, feather on the back side of the hat, scarf, coat, vest, belt chain, boots, same proportions, same colors, same line art and shading. Feather, scarf and coat tails swing smoothly from frame to frame.
BACKGROUND: flat pure blue #0000FF everywhere. No floor, no shadow, no glow around the body, no motion trails, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms, legs or fingers, a second hat, a second coin. Nothing cropped: the whole body, hat and feather inside the picture, figures must not touch each other.
```
