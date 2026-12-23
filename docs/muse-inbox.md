# 絵の依頼ボックス（Muse への依頼と、できた絵の置き場所）

キャラの動きの絵を Muse に頼むときは、依頼文・見本・できた絵を、すべてこのリポジトリに置く（2026-12-23 ユーザーが決めた）。チャットには、このファイルの URL だけを書く。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/docs/muse-inbox.md`（取り込んだら、URL のブランチの名前を直す）

## 使い方

1. Claude が「依頼中」に、見本・依頼文・できた絵の置き場所を書く
2. ユーザーが Muse で絵を作り、[ここから置く](https://github.com/8kwbv7g2ng-gif/mazemaw/upload/claude/bold-heisenberg-zl0dn8/Tools/character-src/vio)（GitHub の「ファイルを置く」画面。絵を入れて、緑の「Commit changes」を押す）
3. 名前は見本と同じにする（例：`sheet2_attack.png`。`.webp`・`.jpg` でもよい）。名前を変えられないときは、そのまま置けば Claude が直す
4. 置いたら、Claude に「置いた」と伝える。Claude が見本と並べて動かし、下の表の「状態」を直す

## 依頼中：ヴィオの動き（54コマ、7枚）#40

どの絵も、付ける画像は2枚。キャラの絵 [`0_vio.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/0_vio.png)（毎回同じ）と、表の見本1枚。依頼文は7枚とも同じ。

| 順 | 動き | 人数 | 見本 | できた絵の置き場所 | 状態 |
|---|---|---|---|---|---|
| 1 | 攻撃（前半） | 8人 | [`sheet2_attack.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet2_attack.png) | `Tools/character-src/vio/sheet2_attack.png` | **最初にこれだけ** |
| 2 | 攻撃（後半） | 8人 | [`sheet3_attack.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet3_attack.png) | `Tools/character-src/vio/sheet3_attack.png` | 1枚目の確認待ち |
| 3 | 待機 | 8人 | [`sheet1_idle.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet1_idle.png) | `Tools/character-src/vio/sheet1_idle.png` | 1枚目の確認待ち |
| 4 | ガード | 8人 | [`sheet4_guard.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet4_guard.png) | `Tools/character-src/vio/sheet4_guard.png` | 1枚目の確認待ち |
| 5 | 被ダメージ | 8人 | [`sheet5_damage.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet5_damage.png) | `Tools/character-src/vio/sheet5_damage.png` | 1枚目の確認待ち |
| 6 | 死亡（前半） | 8人 | [`sheet6_down.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet6_down.png) | `Tools/character-src/vio/sheet6_down.png` | 1枚目の確認待ち |
| 7 | 死亡（後半） | 6人 | [`sheet7_down.png`](https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet7_down.png) | `Tools/character-src/vio/sheet7_down.png` | 1枚目の確認待ち |

### 依頼文（そのまま貼る）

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

### 置く前に見る所

- 見本と同じ人数で、全員が右を向いている。手足は2本ずつ
- どの人も、帽子が1つ、地図が2本。顔・眼鏡・服が全員同じ
- 背景が緑一色。文字や線が入っていない。体や持ち物が、絵の端で切れていない

## 済み

- 2026-12-23 ノアの攻撃（8コマ、2枚）：依頼文は `Tools/pose-guides/noa-attack/README.md`、絵は `Tools/character-src/noa_attack_a.webp`・`noa_attack_b.webp`
