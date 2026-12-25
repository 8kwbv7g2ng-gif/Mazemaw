# パッシブを選ぶ画面の見た目の案（2026-12-25）

階のはじめに、パッシブを3つから1つ選ぶ画面（`src/client/app.ts` の `passiveHtml`）は、文字だけの石板3枚の「仮」だった。「文字だけじゃ寂しい」というユーザーの希望を受けて作った5案。**まだ選ばれていない**（選ばれたら、ここと `docs/shared-decisions.md` に書く）。

どの案も、上の帯・決めるボタン・下のひとことは本物の画面のまま。中身は、キリの1階の3つ（手数の達人・先手の連撃・軽業）。並べた絵は `five.webp`。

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
- `src/make-poses.mjs`：キリの姿（`src/client/rig.ts` の骨組みを使う）
- `src/make-scenes.mjs` と `src/scenes/`：背景（`tools/make-event-art.mjs` の道具を使う）
- `src/samples.ts`：5案の画面の組み立て。`src/run.cjs`：本物の画面に重ねて撮る
