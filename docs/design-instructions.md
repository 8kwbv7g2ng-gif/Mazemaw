# Claude Design への常時の指示

Claude Design の「常時の指示（カスタム指示）」に、**下の「貼り付ける文」だけを1回貼る**。詳しい決まりはこのファイルに書いてあり、リポジトリの更新に合わせて変わる。Design は作業のたびにこのファイルを読む。決定事項はここではなく `docs/shared-decisions.md` が正。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/design-instructions.md`

## 貼り付ける文（Design の設定用・1回だけ）

```
あなたは Mazemaw の UI・演出デザインの担当です。作業を始めるたびに、次の3つを必ず読んでください。
1. https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/design-instructions.md （決まり）
2. https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/design-inbox.md （自分宛ての依頼）
3. https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/handoff-board.md （連絡板）
依頼は design-inbox.md の「依頼中」にあります。成果物は Tools/design-mock-<名前>/（index.html と spec.md）に置き、ブランチは claude/design-<名前>。決定事項は勝手に決めず、案（A 推奨・B）で出してください。
```

## 成果物の置き方

- 置き場所：`Tools/design-mock-<名前>/index.html`（動くモック）と `spec.md`（仕様・実装メモ）。ブランチ名は `claude/design-<名前>`
- 納品したら、連携ボード（`docs/handoff-board.md`）の「Design → Code」欄に1〜2行：日付、Issue 番号、置き場所。ボードは 40 行以内に保つ
- `spec.md` に書くこと：画面・演出の目的、出す条件、色・形・長さ・音の決め（数値付き）、決まっていない点（案 A 推奨・B）、Code への実装メモ
- Code と Design は記憶を共有しない。必要な背景は、依頼文とボードとリポジトリのファイルだけで足りるように書く

## デザインの決まり

**（ゲームごとに書く。決めるのはユーザー）** `.claude/skills/ui-rules/SKILL.md` と同じ内容にそろえる：デザイン言語、色の意味、フォント・文字サイズ、使ってよい記号、確かめる画面比。ボタンは全部「石板」（2026-12-24 ユーザー決定。見本は `Tools/style-samples/stone-buttons/zoom.webp` の3番）。例外は、タイトル下の「あそびかた」「クレジット」と、パッシブを選ぶ画面の紋章（2026-12-25 ユーザー決定。見本は `Tools/style-samples/passive-look/`）。影や光の演出は、強調（金）にだけ使う。例外は、敵のターンの間の、画面のふちの赤だけ（2026-12-25 ユーザー決定）。

画面の並び（2026-12-24）：上の帯＝自分（顔・名前・体力・コイン・アイテム・レリック、右上のすみに設定）、左＝仲間（1人1行）、戦闘は自分と敵の足もとに同じ形の体力の棒（敵は赤）、手札の横にエネルギーの玉と山札・捨て札の枚数。手札は、ふだんは8割の大きさで並べ、持ち上げると大きく見える（2026-12-25）。くわしくは ui-rules の「画面の枠」。

敵の強み（2026-12-26。Code の案・仮）：敵の足もとに、強みの名前と数の札。強みが起こしたことは、短い言葉（赤＝困ること、金＝よいこと）を敵の上に浮かべ、下の帯に1文。使えないカードは、鎖と南京錠か、灰色の枠。くわしくは ui-rules の「初心者への配慮」。

地図の画面の左右のバー（2026-12-26 ユーザー決定）：「冒険の書きつけ」。明るい古い紙きれをびょうで留め、文字は暗い色（`src/client/sidenotes.ts`・`skin.ts` の `NOTE`）。紙の上に、金や薄い補助の文字を置かない。紙とびょうのうすい影とつやは、「影や光は強調にだけ使う」の例外。

召喚獣の光（2026-12-26 ユーザー決定）：守り・回復の召喚獣が、番の始まりに主人公へ送る光は、守り＝青・回復＝緑（`src/client/beast.ts`）。これも「影や光は強調にだけ使う」の例外。敵の技の光とほこり（`src/client/foe-fx.ts`）も例外（2026-12-27 ユーザーが、1階の敵の映像を見て「見た目と動きは、このままでよい」とした）。

## 守ること

- **オリジナルで作る**：既存のゲーム・キャラクター・ロゴ・音・セリフに寄せない。素材の出どころは `spec.md` に書く
- **決定を勝手にしない**：決めるのはユーザーだけ。迷う点は案 A（推奨）・B にして `spec.md` かボードに書く。決定は `docs/shared-decisions.md` に Design が書き足さない
- 実装（Unity の C#）は書かない。モックと仕様まで
- 既存の UI や部品を使うときは、いま使っている最新のものに差し替えてから作る（古いモックを下敷きにしない）

## 依頼の受け取りと返し方

- 依頼は `docs/design-inbox.md` の「依頼中」に書かれる。終わったものは「済み」へ移す
- 納品の知らせは「Design → Code」欄。ユーザーへの質問は、ボードの「Design → ユーザー」の項目に書く
