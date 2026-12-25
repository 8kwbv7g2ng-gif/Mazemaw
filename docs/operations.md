# 運用の整理（誰が何をするか）

**作業メモで、決定事項ではない。** 決まったことは `docs/shared-decisions.md`、自動化の許可と上限は `docs/autonomy-policy.md` が正。

## 役割

| 誰 | 役割 | 触れないもの |
|---|---|---|
| ユーザー | 決定、見た目の最終判断、権利の確認、ユーザー専用のマージ（`/merge-pr`）、Design の設定 | — |
| Code（統括＋子） | Issue の実装、PR、（許可された範囲の）自動マージ、Design への依頼の下書き | 決定、画面のマージ、セーブ・名前変更 |
| Claude Design | 画面・演出のモック（`Tools/design-mock-*/`） | 実装 |

## 流れ

1. **選ぶ**：ユーザーが進めたい Issue に、ラベル `実行待ち` を付ける。統括（`orchestrate`）は、そのラベルの Issue を `docs/issue-order.md` の波の順で優先して着手する
2. **取る**：ラベル `作業中` ＋ `統括:A` か `統括:B` を付ける（2アカウントで動かすときの取り合い防止）
3. **作る**：子セッションが `start-issue` → 実装 → `finish-issue`（PR）。質問は PR の「聞きたいこと」に提案式で書く
4. **Design が要るとき**：`design-request` で `docs/design-inbox.md` に依頼 → Design が `Tools/design-mock-*/` に置く → `/mock-shots` で確認
5. **マージ**：`docs/autonomy-policy.md` で許可した範囲だけ `auto-merge`。それ以外はユーザーが `/merge-pr 番号`
6. **報告**：統括が、起こした子・自動マージした PR・ユーザー待ちの一覧を短く出す

## 2アカウントで統括するとき

- 状態は GitHub のラベル（`作業中`・`統括:A`・`統括:B`）だけで共有する。統括を起こす指示に、統括 ID（`A` か `B`）を必ず書く
- 同時に取ったら、ID が辞書順で小さい側が勝つ。24 時間動きが無い `作業中` は、奪わずにユーザーへ報告する
- 上限は両アカウントの合計。定期実行は片方だけに置くのがおすすめ

## 最初に作るラベル

`実行待ち`・`作業中`・`統括:A`・`統括:B`（GitHub の Issues → Labels）

## 今ある道具

| 種類 | 名前 |
|---|---|
| コマンド | `/start-issue`・`/finish-issue`・`/merge-pr`（ユーザー専用）・`/pr-check`・`/issue-triage`・`/mock-shots`・`/game-review`（遊ぶ人の目線の評価・要望・売れるかの判定。報告は `docs/reviews/`） |
| 始める前 | `pre-production`（`docs/preproduction.md`・`preproduction-status.md`） |
| 統括用 | `orchestrate`・`setup-orchestra`・`auto-merge`・`design-request` |
| 参照 | `docs/issue-order.md`・`docs/autonomy-policy.md`・`docs/shared-decisions.md` |
| 自動 | `.claude/hooks/`（Core のルール違反を止める・終了時にテスト） |
