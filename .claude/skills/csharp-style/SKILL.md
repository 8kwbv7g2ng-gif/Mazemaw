---
name: csharp-style
description: このプロジェクトの C# の書き方（命名・Allman・sealed/partial・日本語コメント・定数の置き場）。.cs ファイルを新規作成・編集するときに読む
---

CLAUDE.md から移した規約。ゲームごとに、例の名前だけ書き換える。

- クラス・構造体・enum・public メンバー、定数・`static readonly`：PascalCase（`GameSim`、`MaxStackSize`）
- インスペクターに出すフィールド：`[SerializeField] private` + camelCase（`_` なし）。例：`[SerializeField] private bool useIcons = true;`
- それ以外の private フィールド：`_camelCase`（`_fxLayer`）。ローカル変数・引数：camelCase（`itemCount`）
- 中かっこは改行して書く（Allman スタイル）。中身が1行の `if` / `foreach` は `{}` を省いてよい
- 継承しないクラスは `sealed`、状態を持たないものは `static class` にする。大きいクラスは `partial` でファイルを分ける（「クラス名.機能.cs」）。`var` は使ってよい
- コメントと `/// <summary>` は日本語で書き、「何をしているか」より「なぜそうしたか」を書く。数値や色を変えたときは `(変更前 0.80)` のように前の値を残す
- 数値の調整値は定数か `*Defs` 系の定義にまとめ、処理の途中に直接書かない
- C# 10 以降の書き方（file-scoped namespace、global using）は、Core（netstandard2.1 / C# 9）では使わない
- 時間の進行は `Update` から Core のシミュレーションを進める形に合わせる（コルーチン・async を使うなら、ここに方針を書く）
