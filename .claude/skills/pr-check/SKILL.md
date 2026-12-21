---
name: pr-check
description: PR を出す前に CLAUDE.md のルール違反を一括点検する
disable-model-invocation: true
---

PR 前の点検。差分（`git diff main...HEAD`）だけを対象にし、全文は読まない。

- [ ] Core に `using UnityEngine` が無い
- [ ] Core を変えたら、ビルドとテストが通り、テストも足してある（dotnet が無ければ「未確認」と書く）
- [ ] 数値の試算スクリプトを持つゲームなら、数値を変えたとき試算スクリプトと照合データも更新済み（持たないなら対象外）
- [ ] セーブの形を変えたなら、版を上げ、移行処理とコメントがある
- [ ] C# 10 以降の書き方（file-scoped namespace・global using）が無い
- [ ] 画面の変更は `ui-rules-reviewer` エージェントで点検した
- [ ] コミットメッセージと PR タイトルが日本語1行で、Issue 番号が付いている
- [ ] PR 本文に「Editor で確かめてほしいこと」がある（Unity 側を変えた場合）
- [ ] 凍結中のコード・セーブ・実績・プロフィールに触っていない（凍結したものがあれば）

結果は項目ごとに OK / NG / 未確認で短く報告する。ゲーム固有のルールが増えたら、ここに足す。
