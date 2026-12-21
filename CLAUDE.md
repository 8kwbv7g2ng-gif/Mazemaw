# Mazemaw — Claude Code 向けルール

作業前にこのファイルを読むこと。（雛形。`Tools/init-new-game.sh` で名前を入れたあと、`【書く】` の所をゲームに合わせて埋める）

## 新しいゲームを始める前に

- 制作（Issue の実装）に入る前に、`docs/preproduction.md` の8工程を、skill `pre-production` で進める。進み具合は `docs/preproduction-status.md`。ゲートを通すと決めるのはユーザーだけ
- ユーザーへの確認は、誰でも分かる言葉で、**5つの選択肢**（おすすめに印）にして出す

## 仕様の正

- 決まったこと全般：`docs/shared-decisions.md` が最優先。Issue 本文や README と食い違ったらこちらが正
- 企画全体：`docs/design.md`【書く：作ったら】、フォルダ構成・ビルド・テスト：`README.md`、画面の見た目：`Tools/design-mock-*`（Claude Design 納品物）
- 決定が変わったら `docs/shared-decisions.md` を先に直す。決めるのはユーザーのみ。Claude が勝手に決定として書き足さない
- 役割：実装＝Claude Code、UI デザイン＝Claude Design、仕様・Issue・PR レビュー＝ユーザー。Code と Design は記憶を共有していないので、共有したいことはリポジトリに書く

## 環境

- Unity 6000.0.23f1（Unity 6）【書く：バージョンと対象プラットフォーム】
- `Assets/Scripts/Core/` は .NET SDK 8 でビルド・テストできる（netstandard2.1 / C# 9）。C# 10 以降の書き方（file-scoped namespace、global using など）は使わない
- Unity 側（`Assets/Scripts/Unity`）の動作確認はユーザーが Unity Editor で行う。Claude からは確認できないので、変更したら「Editor で確かめてほしいこと」を PR に書く

## ゲーム開発プラグイン（優先で使う）

- ゲーム開発プラグイン集「HermeticOrmus/claude-code-game-development」を入れる。関係する作業では該当プラグインを優先で使う。使い分けは skill `game-plugins`
- プラグインのマニュアルとこのファイル・`docs/shared-decisions.md` が食い違うときは、このファイルと `docs/shared-decisions.md` を優先すること。Unity 公式プラグインと重なる指示は公式を優先すること

## フォルダ構成

- `Assets/Scripts/Core/`：ゲームのルール。UnityEngine を使わない純粋な C#（`Mazemaw.Core`）
- `Assets/Scripts/Unity`：MonoBehaviour・画面・音（`Mazemaw.UnitySide`）、`Assets/Resources/`：背景・アイコン・フォント・効果音など、`Assets/Editor/`：ビルド用スクリプト
- `Core/`：Core ビルド用 csproj（`Assets/Scripts/Core/*.cs` をリンク参照するだけ）、`Tests/`：xUnit テスト、`Tools/`：数値の試算・UI プローブ・デザインのモック、`docs/`：仕様と決定事項
- 【書く：凍結するコードができたら、頼まれない限り直さないと書く】

## 最重要ルール

1. **`Assets/Scripts/Core/` に `using UnityEngine` を書かない。** ルールや数値の計算は Core に置き、Unity 側は表示と入力だけにする
2. **Core を変えたら必ずビルドとテストを通す。** 新しいルールを足したらテストも `Tests/Mazemaw.Core.Tests/` に足す
   ```bash
   dotnet build Core/Mazemaw.Core.csproj
   dotnet test Tests/Mazemaw.Core.Tests
   ```
3. **セーブの形を変えるときは古いデータが読めるようにする。** 版の番号を上げ、移行の処理を足し、その版で何が変わったかをコメントに書く。版を上げるのは、ほかの変更とまとめて1回にする
4. **シーンやプレハブはテキストで編集しない。** UI はコードで組み立てる方式にする（画面の変更もコードで行う）
5. 【書く：数値の試算スクリプトを持つなら「数値は試算スクリプトと C# を一緒に直す。照合データを作り直す」を、前のゲームの CLAUDE.md を参考に足す】

## C# の書き方

- 詳細は skill `csharp-style`（.cs を書く前に読む）。要点：Allman スタイル、private は `_camelCase`、継承しないクラスは `sealed`、コメントは日本語で「なぜ」、調整値は定数か `*Defs` に置く

## 画面と文字

- 詳細は skill `ui-rules`（画面を触る前に読む）。【書く：決まったら要点を3行で】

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
- 60KB を超える .cs も同様に、`Grep` と範囲指定の `Read` を使う
- 照合データ（`Fixtures/*.json`）の中身は読まない。変化は `git diff --stat` で見る
- `Tools/design-mock-*` は画面ごとに増える。作る画面のモックだけを名前で指定して読む
- 自動化：`.claude/hooks/`（Core のルール違反を止める・終了時にテスト）、`/pr-check`、`/finish-issue`、`ui-rules-reviewer`、skill `csharp-style`・`ui-rules`・`game-plugins`
