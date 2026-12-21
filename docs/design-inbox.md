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

- （なし）

## 済み

- （なし）
