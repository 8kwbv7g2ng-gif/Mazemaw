# ジャックの攻撃（コインを指ではじいて、撃つ）のコマ用マネキン

ユーザーが5案から1番を選んだ（2026-12-23）。待機・被ダメージ・ガード・死亡は `../jack-moves/`。

- `0_jack.png`：Muse に渡すキャラの見本（もとは `src/client/art/jack.webp`。まわりの光とコインの軌跡の線を消した）
- `guide_A.png`（1〜4）・`guide_B.png`（5〜8）：Muse に渡す姿勢の見本。並びは左上→右上→左下→右下
- `jack_poses.png`：8つの姿勢の一覧（人が見る用）／`overview.png`：選ぶ前の5案の一覧
- `src/`：見本を作ったプログラム。姿勢と時間は `poses.mjs` の1つ目（three.js 0.170 と esbuild でまとめ、ブラウザで `shot(番号, 秒, 幅, 高さ)`。`check()` は足の滑りと床もぐりの点検）。ゲームには入らない
- 橙＝本人の右の手足（手前。腰の手）、青＝本人の左の手足（奥。コインの手）。緑の布は、コートのすその揺れ方の見本

| 番号 | 名前 | 秒 | コイン |
|---|---|---|---|
| 1 | 構え | 0 | 手 |
| 2 | 引き | 0.11 | 手 |
| 3 | ねらい | 0.22 | 手 |
| 4 | はじく（0.33 に当たる） | 0.27 | 手（このあと飛ぶ） |
| 5 | 反動 | 0.36 | 無し（飛んでいる） |
| 6 | 帽子に手 | 0.66 | 無し |
| 7 | 引く足 | 0.88 | 無し |
| 8 | 受け止め | 1.04 | 手 |

飛んでいるコインは、ゲームの側で別に描く。

## 背景は青（ノアと違う）

ジャックは帽子とコートが緑なので、緑の背景だと切り抜くときに服まで消える。背景は青 `#0000FF` で頼む。`tools/make-frame-art.py` の `key()` は緑だけなので、絵が届いたら、青も消せるように直してから切り抜く。

## Muse への依頼文（ジャックの6枚すべてで同じ文）

添付は `0_jack.png` と、見本1枚（ここの `guide_A.png`・`guide_B.png`、`../jack-moves/` の `guide_idle.png`・`guide_damage.png`・`guide_guard.png`・`guide_down.png`）。見本1枚につき、絵を1枚作る。

```
Use the two attached images.
Image 1: the character, a cheerful gambler (wavy brown hair, blue-green eyes, confident smile, tall green hat with a rose-pink band and a large rose-pink feather, long open green coat with brass buttons, rose-pink scarf and vest, dark trousers, brown leather boots, one gold coin). Image 2: a pose guide with 4 wooden mannequins.

Redraw image 2, replacing each mannequin with the gambler from image 1. Make ONE 16:9 image with the same 2x2 layout: 4 full-body figures, same positions, same size, same camera.

POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow, wrist, knee, hand and foot. Orange limbs = his right arm and leg (near side). Blue limbs = his left arm and leg (far side). These colors are only labels: do not copy them. Standing figures face right. If a mannequin is falling backward or lying on its back, draw him falling or lying on his back in exactly the same way, head on the left. Both feet are exactly where the guide puts them.
HAT: draw the hat exactly where the guide shows it: on his head, held in his hands, or resting on his face. If a mannequin has no hat, draw his bare head with wavy brown hair and draw no hat anywhere in that figure.
COIN: draw the gold coin only where the mannequin holds one, in his LEFT hand. If the mannequin holds no coin, draw no coin.
CARDS: if the mannequin holds a red fan, draw a fan of playing cards (dark red backs, thin white borders) in his LEFT hand, same size and same opening as the guide. If there is no fan, draw no cards.
COAT: the pale green cloth on the mannequin shows only how far the coat tails swing. Draw his full long green coat, open at the front, knee length.
CHARACTER: identical in all 4 figures and identical to image 1: same face, hair, hat, feather on the back side of the hat, scarf, coat, vest, belt chain, boots, same proportions, same colors, same line art and shading. Feather, scarf and coat tails may swing with the movement.
BACKGROUND: flat pure blue #0000FF everywhere. No floor, no shadow, no glow around the body, no motion trails, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms, legs or fingers, a second hat, a second coin. Nothing cropped: the whole body, hat and feather inside the picture, figures must not touch each other.
```
