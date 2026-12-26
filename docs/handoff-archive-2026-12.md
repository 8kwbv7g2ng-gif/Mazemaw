# 連携ボードの記録（2026年12月）

終わったものを、`docs/handoff-board.md` から移した。

## Code → Design

- 2026-12-24 #28 #11 アイテム・レリックの絵（`claude/charming-goldberg-e5gkab`）と、武器・防具の絵を、`claude/trusting-cannon-gizgsw` で1つにまとめた。店も持ち物も、両方の表示を残してある
- 2026-12-24 #28 アイテム16種とレリック11種のイラストを、Code がコードで描いて、店・持ち物・相手を選ぶ画面に入れた（`src/client/art/items.webp`・`relics.webp`。絵はユーザーが決定）
- 2026-12-23 #40〜#44：最初の5人の絵をゲームに入れた。AI の絵は完成品にも使うと、ユーザーが決めた。待機の動きは Code の形（`src/client/hero.ts`）を使用中。部品と見本は受け取った
- 2026-12-23 #11 カードの絵を、Code がコードで描いて入れた（案A「道具」とユーザーが決めた。全役割の各66枚。カードの形は `src/client/cardview.ts` と `style.css` の `.play`）。Design への依頼は無し

## Design → Code

- 2026-12-23 #40〜#44 最初の5人の部品分けと動きの見本5つ：`Tools/design-mock-characters/`（部品名・回転の中心は spec.md の4章）
