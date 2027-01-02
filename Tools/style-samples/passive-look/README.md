# パッシブを選ぶ画面の見た目の案（2026-12-25）

階のはじめに、パッシブを3つから1つ選ぶ画面（`src/client/app.ts` の `passiveHtml`）は、文字だけの石板3枚の「仮」だった。「文字だけじゃ寂しい」というユーザーの希望を受けて作った案。**2回目の1番「焼けた紋章」に、2026-12-25 ユーザーが決めた。** ゲームに入れたのは `src/client/passiveview.ts`、使える5人の45個の紋章は `tools/make-crest-art.mjs` が作る。入れたあとの画面は `game.webp`、45個の紋章の一覧は `crests.webp`。

1回目の5案は、2026-12-25 にユーザーが「ださい」とし、2回目の5案を作り直した。どの案も、上の帯・決めるボタン・下のひとことは本物の画面のまま。中身は、キリの1階の3つ（手数の達人・先手の連撃・軽業）。

## 2回目：黒を広く使い、主役を1つにしぼった5案

飾りや小物を減らし、名前を大きくし、金の光は「選んだ物」だけに使う。並べた絵は `five2.webp`。

| 案 | 画像 | 考え方 | 弱いところ |
|---|---|---|---|
| **1 焼けた紋章（決定）** | `b1.webp` | 闇に、鉄の紋章が3つ。選ぶと、火の色に焼けて光る | キャラが出ない |
| 2 背中の紋章 | `b2.webp` | キャラの背に、選んだ力の紋章が大きく燃え上がる。右に3つの名前 | 選んでいない2つの紋章は小さい |
| 3 刃に刻む | `b3.webp` | 大きな刃に3つの紋章が彫ってあり、選ぶと灯る | 刃はキリの物なので、キャラごとに別の物（盾・杖など）が要る |
| 4 月と影 | `b4.webp` | 大きな月の前に、キャラの影。名前は縦書き。選ぶと月が明るく広がる | 影なので細かい違いは見えない。みんなで遊ぶときは細くなる |
| 5 一枚絵 | `b5.webp` | 選んだ技をキャラが画面いっぱいに出す。名前も大きくなる | キャラの姿がパッシブの数だけ要る（一番手間がかかる） |

## 1回目：迷宮の物で見せる5案

並べた絵は `five.webp`。

| 案 | 画像 | 考え方 | 弱いところ |
|---|---|---|---|
| 1 牙のくぼみ | `1.webp` | 牙の生えた石のくぼみに、パッシブを表す物。選ぶと、そのくぼみに火がともる | 動きは少ない。報酬画面で選ばれなかった「壁のくぼみ」に近い |
| 2 差し出す手 | `2.webp` | 迷宮の床から生えた骨の手が、物を差し出す。選ぶと、手が開いて光る | 手が目立ち、物は小さめ。少しこわい |
| 3 壁の影 | `3.webp` | ランタンの前に立つキャラの影が、力を得た姿に変わって壁にうつる | 影だけでは、何の力か分かりにくい |
| 4 技のコマ | `4.webp` | マンガのコマの中で、キャラがその技を使っている。選ぶと、コマが広がって明るくなる | 幅を全部使うので、みんなで遊ぶときは、左の仲間の行のぶん、コマを細くする |
| 5 大きな絵札 | `5.webp` | たて長の大きな絵札が3枚。選ぶと、まっすぐに起きて光る | 戦闘の手札と似ていて、「カードをもらう」と間違えやすい |

どの案でも、入れるときはパッシブ1つずつの絵が要る（いま使える5人で45個。全部で180個）。

## 作り直し

リポジトリの一番上で行う（playwright が要る）。`<絵>` は素材を置く空のフォルダ。素材は全部コードで描いていて、外の絵は足していない。

```bash
npm run build
```

```bash
SCALE=6 SS=1.25 node Tools/style-samples/passive-look/src/make-objects.mjs <絵>
```

```bash
node Tools/style-samples/passive-look/src/make-poses.mjs <絵>
```

```bash
SCALE=2 SS=1 node Tools/style-samples/passive-look/src/make-scenes.mjs <絵>
```

```bash
node Tools/style-samples/passive-look/src/run.cjs <絵> <出す場所>
```

- `src/make-objects.mjs`：物・絵札・コマの下地（`tools/card-art/` の道具を使う）
- `src/make-poses.mjs`：キリの姿（`src/client/rig.ts` の骨組みを使う。2026-12-26 にゲームのキリの絵が替わったので、作り直すと、見本とは違う新しい絵のキリになる）。`rig.ts`・`rigs.ts` は 2027-01-02 に片づけた（取り出すときは `git show 0163738:<場所>`）。
- `src/make-scenes.mjs` と `src/scenes/`：背景（`tools/make-event-art.mjs` の道具を使う）
- `src/samples.ts`：5案の画面の組み立て。`src/run.cjs`：本物の画面に重ねて撮る

### 2回目の5案

`<絵2>` も素材を置く空のフォルダ。紋章の形は `src2/crests.mjs`、金属の質感・刃・煙・筆あとは `src2/relief.py`（numpy と Pillow が要る）、画面の組み立ては `src2/samples2.ts`。キャラは `make-poses.mjs` の絵と、ゲームの `src/client/art/kiri.webp`（`front.png` に変える）。

```bash
node Tools/style-samples/passive-look/src/make-poses.mjs <絵2> && python3 -c "from PIL import Image; Image.open('src/client/art/kiri.webp').save('<絵2>/front.png')"
```

```bash
node Tools/style-samples/passive-look/src2/crests.mjs <絵2> && python3 Tools/style-samples/passive-look/src2/relief.py <絵2> crest blade smoke brush
```

```bash
SRC=../src2/samples2.ts node Tools/style-samples/passive-look/src/run.cjs <絵2> <出す場所>
```
