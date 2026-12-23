# デザイン依頼ボックス（Design への指示置き場）

Claude Design への指示と、ユーザーからの決定はここに書く。Code と Design の連携は GitHub 経由で行う。

## 使い方

- 新しい依頼があるときは、ユーザー（または Code の `design-request` スキル）が下の「依頼中」に追記する（終わったものは「済み」に移す）
- Design への貼り付けは、このファイルの URL だけでよい：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/design-inbox.md`
- Design はこのファイルを読んで作業し、成果物（モック・仕様書）は `Tools/design-mock-*/` に置く
- ユーザーの決定もここに書く。決まるまでは `docs/shared-decisions.md` には書かない
- Code はこのファイルと `docs/shared-decisions.md` を読んで実装する

## 依頼の書き方（1件ぶん）

- `日付 Issue #番号：何の画面・演出か（1行）`
  - 背景：Code は記憶を共有していないので、必要な背景は全部ここに書く
  - 決まっていること／未定（Design の案を求める点）
  - 守るルール：`ui-rules` スキルの内容
  - 成果物：`Tools/design-mock-<名前>/`（`index.html` と `spec.md`）、ブランチ `claude/design-<名前>`

## 依頼中

- 2026-12-22 Issue #40〜#44：キャラクター20人の全身イラスト（役割ごとに4人）
  - 依頼文の全文：`docs/design-prompt-characters.md`（Design はこれを読む）
  - 背景：絵のタッチは「手描きの太い線・ベタ塗り・少しデフォルメ」（描き方と役割ごとのシルエットの型だけを借り、形は独自）。キャラの設定は `data/characters.json`、見本（仮）は `docs/kiri-new.html`
  - 進み具合：2026-12-23 最初の5人は確定し、部品分けと動きの見本も納品した。残り15人が終わったら「済み」へ移す
  - 進め方：まず最初の5人（キリ・ノア・ヴィオ・ユノ・ジャック）を納品 → ユーザーが確認 → 残り15人
  - 成果物：`Tools/design-mock-characters/`（`index.html`・`characters/<id>.svg`・`spec.md`）、ブランチ `claude/design-characters`

## 済み

- 2026-12-23 Issue #40〜#44：キャラのモーション（絵の部品分けと、動きの見本4つ。待機は Code が作った）。まずキリ1人
  - 依頼文の全文：`docs/design-prompt-motion.md`
  - 成果物：`Tools/design-mock-characters/characters/`、ブランチ `claude/design-characters`
  - 2026-12-23 最初の5人ぶんを納品（SVG の中で部品に分かれた形）
