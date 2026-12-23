# Mazemaw — Claude Code 向けルール

作業前にこのファイルを読むこと。

## 新しいゲームを始める前に

- 制作（Issue の実装）に入る前に、`docs/preproduction.md` の8工程を、skill `pre-production` で進める。進み具合は `docs/preproduction-status.md`。ゲートを通すと決めるのはユーザーだけ
- ユーザーへの確認は、誰でも分かる言葉で、**5つの選択肢**（おすすめに印）にして出す

## 仕様の正

- 決まったこと全般：`docs/shared-decisions.md` が最優先。Issue 本文や README と食い違ったらこちらが正
- 企画：`docs/design.md`、数値の骨組み：`docs/balance.md`、フォルダ構成・ビルド・テスト：`README.md`、画面の見た目：`Tools/design-mock-*`（Claude Design 納品物）
- 決定が変わったら `docs/shared-decisions.md` を先に直す。決めるのはユーザーのみ。Claude が勝手に決定として書き足さない
- 役割：実装＝Claude Code、UI デザイン＝Claude Design、仕様・Issue・PR レビュー＝ユーザー。Code と Design は記憶を共有していないので、共有したいことはリポジトリに書く

## 環境

- Web（TypeScript）。ブラウザで動かす。PC 向け（あとで Steam 版はブラウザを包んで出す案）。Node 22、`npm run check` で型・テスト・ビルドを通す
- Unity などへ**移せる形**にしておく（2026-12-21 決定）。そのために、ルールとデータと照合データを分ける（下の「最重要ルール」）
- ブラウザの動作確認は、Claude が Playwright で行える。実機（スマホ）や本物の仲間との確認は、ユーザーが行う。変更したら「確かめてほしいこと」を PR に書く

## フォルダ構成

- `src/core/`：ゲームのルール。画面（`document` など）にも Node の機能にも頼らない純粋な TypeScript。`tsconfig.json`（DOM なし）で型を確かめるので、書き間違えると止まる
- `src/client/`：ブラウザの画面と入力。`tsconfig.json`（DOM あり）
- `data/`：カード・敵・数値（JSON）。コードに数値を書かず、ここに置く。他のエンジンへ移すときも、そのまま読む
- `fixtures/`：照合データ（`npm run fixtures` で作る。中身は読まず、変化は `git diff --stat` で見る）
- `tests/`：テスト（vitest）、`tools/`：照合データを作る道具、`Tools/`：試算（`balance_sim.py`）・試作（`prototype-*`）・デザインのモック
- `docs/`：仕様と決定事項

## 最重要ルール

1. **`src/core/` に `document`・`window`・`fetch`・Node の機能（`fs` など）を書かない。** ルールと数値の計算は core に置き、client は表示と入力だけにする。通信も、core は「何が起きたか」を返すだけにして、送受信は別の層に置く
2. **core を変えたら必ず `npm run check` を通す。** 新しいルールを足したらテストも `tests/core/` に足す
3. **数値は `data/*.json` に置き、試算スクリプトと一緒に直す。** `Tools/balance_sim.py` と `data/floors.json` は同じ数値（テストが照合する）。ルールや数値を変えたら照合データを作り直してコミットする
   ```bash
   npm run fixtures
   ```
4. **セーブ・通信の形を変えるときは古いデータが読めるようにする。** 版の番号を上げ、移行の処理を足し、その版で何が変わったかをコメントに書く。版を上げるのは、ほかの変更とまとめて1回にする
5. **乱数は `Rng`（種つき）だけを使う。** `Math.random()` を core で使わない（同じ種で同じ結果にならず、照合・通信・再現ができなくなる）

## TypeScript の書き方

- 詳細は skill `ts-style`（.ts を書く前に読む）。要点：型は厳しく（`strict`）、コメントは日本語で「なぜ」、調整値は `data/` に置く、core は状態を JSON にできる形（関数とただのデータ）にする

## 画面と文字

- 詳細は skill `ui-rules`（画面を触る前に読む）。【書く：工程6で決める】

## 作業の進め方

- `main` に直接コミットせず、`claude/<内容>` のブランチを切って PR を出す
- コミットメッセージと PR のタイトルは日本語で、何が変わったかを1行で書く。関係する Issue があれば番号を付ける（例：`Lv1の設備を空き枠から直接買えるように (#177)`）
- 仕様があいまいなとき、`docs/shared-decisions.md` と食い違うときは、実装する前にユーザーに質問する。既存の設計と違うやり方にしたいときは、勝手に変えず提案する
- 大きな変更は小さく分け、それぞれでテストが通る状態にする

## 連携ボード（Code・Design・ユーザー間の連絡）

- やりとりは `docs/handoff-board.md` で行う。作業前に読むこと
- Design への質問・依頼は「Code → Design」欄に書く。ユーザーへの質問・相談事項は PR 本文に書く
- Design からの納品・注意は「Design → Code」欄を見る。成果物は `Tools/design-mock-*/` に置かれる
- 決まったことはボードではなく `docs/shared-decisions.md` に書く（決めるのはユーザーだけ）

## 読み方のコツ（トークン節約）

- 仕様書（`docs/shared-decisions.md`・`docs/design.md` など）は大きくなる。全文を読まず、`Grep` や `Tools/spec-section.sh` で該当の章だけ読む
- 大きい .ts も同様に、`Grep` と範囲指定の `Read` を使う
- 照合データ（`fixtures/*.json`）と `node_modules/`・`dist/` の中身は読まない
- 自動化：`.claude/hooks/`（core のルール違反を止める・終了時にテスト）、`/pr-check`、`/finish-issue`、`ui-rules-reviewer`、skill `ts-style`・`ui-rules`・`game-plugins`・`character-motion`（キャラの動きを作る・直す前に読む。点検は `node tools/motion-check.mjs`）
