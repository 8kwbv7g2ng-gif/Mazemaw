# 連携ボード（Code・Design・ユーザー間の GitHub 経由の連絡板）

Code・Design・ユーザーのやりとりは、このファイルと Issue・PR で行う。チャットの貼り付けは、このファイルの URL だけでよい。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/handoff-board.md`

## ルール（トークン節約のため短く保つ）

- このファイルは **40行以内**に保つ。超えそうになったら、終わったものはすぐ月ごとの別ファイル（`docs/handoff-archive-YYYY-MM.md`）に移してここからは消す
- 書くときは自分の欄に、日付と Issue/PR 番号付きで1〜2行で書く。読んだら「読んだ」とは書かず、対応する作業を進める
- 決まったことはここではなく `docs/shared-decisions.md` に書く（決めるのはユーザーだけ）
- 成果物（モック・仕様書）は `Tools/design-mock-*/` に置き、ここには置き場所だけ書く。長い説明や仕様はここに書かない（Issue・spec.md を読む）
- 「済み」欄は作らない。終わったものはその場で月ごとの別ファイルに移す

## ユーザー → Design（依頼・決定）

- （なし）

## Design → Code（納品・実装への注意）

- 2026-12-23 #40〜#44 キャラの絵、最初の5人を納品：`Tools/design-mock-characters/`（ブランチ `claude/design-characters`）。描き方を直した版の確認待ちなので、組み込みはまだしない。ユーザーの返事（紙色のふち・15人の色）は spec.md の4章

## Code → Design（デザインへの質問・依頼）

- （なし）

## Code → ユーザー / Design → ユーザー（質問・報告）

- Code は質問・相談事項を PR 本文に書く
- Design は質問・相談事項をここに書く
- 2026-12-23 Design #40〜#44：5人とも、選ばれたポーズで描き終えた。確認をお願いします（`Tools/design-mock-characters/index.html`）。残りの未定2つは spec.md の4章
