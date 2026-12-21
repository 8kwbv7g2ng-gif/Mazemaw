---
name: pr-check
description: PR を出す前に CLAUDE.md のルール違反を一括点検する
disable-model-invocation: true
---

PR 前の点検。差分（`git diff main...HEAD`）だけを対象にし、全文は読まない。

- [ ] `src/core` に画面・Node の機能・`Math.random` が無い
- [ ] core を変えたら、`npm run check` が通り、テストも足してある
- [ ] 数値を変えたなら、`data/*.json` と `Tools/balance_sim.py` が同じで、`npm run fixtures` で照合データを作り直してある
- [ ] セーブの形を変えたなら、版を上げ、移行処理とコメントがある
- [ ] 画面の変更は `ui-rules-reviewer` エージェントで点検した
- [ ] コミットメッセージと PR タイトルが日本語1行で、Issue 番号が付いている
- [ ] PR 本文に「確かめてほしいこと」（実機・ブラウザ・仲間との確認）がある（画面・通信を変えた場合）
- [ ] セーブ・通信の形を変えたなら、版を上げ、移行処理とコメントがある

結果は項目ごとに OK / NG / 未確認で短く報告する。ゲーム固有のルールが増えたら、ここに足す。
