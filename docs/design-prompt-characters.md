# Claude Design への依頼文：キャラクター20人の見た目（K1〜K5・Issue #40〜#44）

**決めるのはユーザー。この文は Code が書いた下書き。名前・色・数値はすべて仮。**
Design への貼り付けは、下の「貼り付ける文」だけでよい（読み先は、すべて GitHub の URL）。

## 貼り付ける文

```
あなたは Mazemaw の見た目のデザイン担当です。今回の依頼は「キャラクター20人の全身イラスト」です。

【先に読むもの（GitHub）】
1. 決まり：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/docs/design-instructions.md
2. 依頼：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/docs/design-inbox.md
3. 連絡板：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/docs/handoff-board.md
4. キャラの設定（20人。名前・役割・性格・見た目・過去・つながり）：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/data/characters.json
5. いままでの決定：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/docs/shared-decisions.md （「キャラ」「見た目」「絵のタッチ」の行）
6. 見本（キリ。Code が作った仮の絵。方向の参考であって、正解ではありません）：https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/init-mazemaw/docs/kiri-new.html

【ゲームの説明】
Mazemaw は、2人〜4人で遊ぶ協力のデッキ構築ローグライクです。道で別れた仲間と合流し、カードを集めて合成し、約1時間で大ボスを倒します。画面は横向きのスマホ（800×450）。戦闘画面の左に自分のキャラ、右に敵が並びます。

【やってほしいこと】
20人それぞれの「全身のイラスト」と、その見た目の決まり（色・体型・持ち物）を作ってください。役割は5つ（Slayer＝攻め・Guardian＝守り・Tactician＝補助・Cleric＝回復・Wildcard＝運まかせ）で、各4人です。

【絵のタッチ（Slay the Spire のような手描きの強い見た目に寄せる）】
- 太く、少し揺れのある暗い輪郭線（暗い茶〜黒）。線の太さは全員そろえる
- ベタ塗りに、影を1段だけ。細かいグラデーションや写実的な質感は使わない
- 少しデフォルメした体型（4〜5頭身を目安に、頭と手と武器をやや大きく）
- シルエットだけで、誰か・どの役割か分かること（体型・持ち物・髪型・ポーズで差を付ける）
- 背景は生成りの紙色。色は役割ごとの基調色を決め、1人につき差し色を1つまで
- 前かがみ・仁王立ち・斜めなど、キャラの性格が出る「立ち姿のポーズ」を付ける

【守ること（重要）】
- **オリジナルで作る**：寄せるのは「描き方（線・塗り・体型のデフォルメ）」と「役割ごとのシルエットの型」だけです。Slay the Spire をはじめ、既存のゲームのキャラ・敵・服・武器の形・ポーズ・カード枠・UI・ロゴ・配色の組み合わせを、そのまま写してはいけません。迷ったら、独自の方へ寄せてください
- **決定を勝手にしない**：決めるのはユーザーだけです。迷う点は「案 A（推奨）・案 B」にして spec.md か連絡板に書く
- 文字や記号を絵に入れない（名前の表示はゲーム側で行う）
- 素材の出どころ（自作・使った道具）を spec.md に書く
- 実装（TypeScript）は書かない。絵と仕様まで

【進め方】
1回で20人を作らず、まず「最初から使える5人」（キリ・ノア・ヴィオ・ユノ・ジャック）を納品してください。ユーザーが見て直しを伝えたあと、残りの15人を作ります。

【納品物と格納先】
- ブランチ：claude/design-characters
- 置き場所：Tools/design-mock-characters/
  - index.html：一覧（全員の絵・名前・役割。1画面で比べられる）
  - characters/<キャラのid>.svg：1人1ファイル（id は characters.json の id。例：kiri.svg。viewBox は 260×380）
  - spec.md：共通の決まり（線の太さ・頭身・役割ごとの基調色・差し色・影の付け方）、各キャラの絵の意図、決まっていない点（案 A 推奨・B）、素材の出どころ
- 納品したら、docs/handoff-board.md の「Design → Code」欄に1〜2行（日付・Issue #40〜#44・置き場所）。質問は「Design → ユーザー」欄へ
- 終わった依頼は、design-inbox.md の「依頼中」から「済み」へ移す
```

## 置き場所の一覧（Code 向け）

| 内容 | 場所 |
|---|---|
| この依頼文 | `docs/design-prompt-characters.md` |
| 依頼の記録 | `docs/design-inbox.md`（依頼中） |
| キャラの設定 | `data/characters.json` |
| 見本（仮） | `docs/kiri-new.html`、`docs/profiles.html` |
| Design の納品 | `Tools/design-mock-characters/`（ブランチ `claude/design-characters`） |
| 関連 Issue | #40〜#44（K1〜K5 キャラの絵） |
