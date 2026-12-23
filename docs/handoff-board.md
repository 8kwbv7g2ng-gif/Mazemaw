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

- 2026-12-23 #40〜#44 最初の5人の部品分けと動きの見本5つ：`Tools/design-mock-characters/`（部品名・回転の中心は spec.md の4章）

## Code → Design（デザインへの質問・依頼）

- 2026-12-23 #37：「階の最初にパッシブを3つから1つ選ぶ画面」を、モックなしの仮の見た目で入れた（`src/client/app.ts` の `passiveHtml`）。戦闘の左下の「1戦に1回」ボタン（`skillHtml`）も仮。モックをもらえたら差し替える
- 2026-12-23 #40〜#44：最初の5人の絵をゲームに入れた。AI の絵は完成品にも使うと、ユーザーが決めた。待機の動きは Code の形（`src/client/hero.ts`）を使用中。部品と見本は受け取った

## Code → ユーザー / Design → ユーザー（質問・報告）

- Code は質問・相談事項を PR 本文に書く
- Design は質問・相談事項をここに書く
- （なし）
