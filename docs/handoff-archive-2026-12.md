# 連携ボードの記録（2026年12月）

終わったものを、`docs/handoff-board.md` から移した。

## Code → Design

- 2026-12-24 #28 #11 アイテム・レリックの絵（`claude/charming-goldberg-e5gkab`）と、武器・防具の絵を、`claude/trusting-cannon-gizgsw` で1つにまとめた。店も持ち物も、両方の表示を残してある
- 2026-12-24 #28 アイテム16種とレリック11種のイラストを、Code がコードで描いて、店・持ち物・相手を選ぶ画面に入れた（`src/client/art/items.webp`・`relics.webp`。絵はユーザーが決定）
- 2026-12-23 #11 カードの絵を、Code がコードで描いて入れた（案A「道具」とユーザーが決めた。全役割の各66枚。カードの形は `src/client/cardview.ts` と `style.css` の `.play`）。Design への依頼は無し
- 2026-12-23 地図の画面を、手描きの迷宮の地図にした（部屋の形は `src/client/mapshape.ts`、紙と下絵は `mapsheet.ts`、手描きのマークは `marks.ts`）。色は「夜の古地図」にユーザーが決めた（見本は `Tools/style-samples/map-look/` の1番）
