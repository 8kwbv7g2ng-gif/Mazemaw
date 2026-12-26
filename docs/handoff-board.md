# 連携ボード（Code・Design・ユーザー間の GitHub 経由の連絡板）

Code・Design・ユーザーのやりとりは、このファイルと Issue・PR で行う。チャットの貼り付けは、このファイルの URL だけでよい。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/main/docs/handoff-board.md`

## ルール（トークン節約のため短く保つ）

- このファイルは **40行以内**に保つ。超えそうになったら、終わったものはすぐ月ごとの別ファイル（`docs/handoff-archive-YYYY-MM.md`）に移してここからは消す
- 書くときは自分の欄に、日付と Issue/PR 番号付きで1〜2行で書く。読んだら「読んだ」とは書かず、対応する作業を進める
- 決まったことはここではなく `docs/shared-decisions.md` に書く（決めるのはユーザーだけ）
- Muse への絵の依頼は `docs/muse-inbox.md` に書き、できた絵は `Tools/character-src/` に置く
- 成果物（モック・仕様書）は `Tools/design-mock-*/` に置き、ここには置き場所だけ書く。長い説明や仕様はここに書かない（Issue・spec.md を読む）
- 「済み」欄は作らない。終わったものはその場で月ごとの別ファイルに移す

## ユーザー → Design（依頼・決定）

- （なし）

## Design → Code（納品・実装への注意）

- 2026-12-23 #40〜#44 最初の5人の部品分けと動きの見本5つ：`Tools/design-mock-characters/`（部品名・回転の中心は spec.md の4章）

## Code → Design（デザインへの質問・依頼）

- 2026-12-23 #37：「階の最初にパッシブを3つから1つ選ぶ画面」は、2026-12-25 にユーザーが見本から「焼けた紋章」に決め、Code が入れた（`src/client/passiveview.ts`。モックは要らない）。戦闘の「1戦に1回」ボタン（`skillHtml`）も仮（2026-12-24 左下にエネルギーの玉が入ったので、仲間の行の下へ移した）。モックをもらえたら差し替える。2026-12-24 キャラを選ぶ画面（`src/client/charselect.ts`）も、同じくモックなしの仮で入れた
- 2026-12-23 #40〜#44：最初の5人の絵をゲームに入れた。AI の絵は完成品にも使うと、ユーザーが決めた。待機の動きは Code の形（`src/client/hero.ts`）を使用中。部品と見本は受け取った
- 2026-12-23 #11 階ごとの戦闘の背景を、Code がコードで描いて入れた（仮：`src/client/art/bg_floor*.webp`。光のゆれと舞うチリは `src/client/backdrop.ts`）。世界観はユーザーがOK。キャラには背景の光を当てている（`src/client/relight.ts`）。ふつうの敵30体の絵も、Code がコードで描いて入れた（仮：`src/client/art/foe/`。待機・攻撃・ダメージは共通、大技と倒れ方は1体ずつの動き付き。技の光・技の名前の帯・大技の効果の表示（主人公の左の札）・敵の頭の上の印（次の行動。`src/client/intent.ts`）も Code の仮。ボスは元の仮の絵）。Design への依頼はまだ無い
- 2026-12-23 #11 カードの絵を、Code がコードで描いて入れた（案A「道具」とユーザーが決めた。全役割の各66枚。カードの形は `src/client/cardview.ts` と `style.css` の `.play`）。Design への依頼は無し
- 2026-12-23 地図の画面を、手描きの迷宮の地図にした（部屋の形は `src/client/mapshape.ts`、紙と下絵は `mapsheet.ts`、手描きのマークは `marks.ts`）。色は「夜の古地図」にユーザーが決めた（見本は `Tools/style-samples/map-look/` の1番）
- 2026-12-23 #11 武器・防具の絵6つと、布で包んだ「仮の武器」「仮の防具」を、Code がコードで描いて入れた（仮：`src/client/art/gear_*.webp`。作る道具は `tools/make-gear-art.mjs`）。2026-12-24 アイテムとレリックの絵に合わせて描き直した。2026-12-24 キャラが持っていたと考えられる50種を足した（一覧は `docs/gear.md`）。50種とも、Code が同じ描き方で絵を入れた（仮。形は `tools/gear-art/rare.glsl`・`special.glsl`・`normal.glsl`）。「仮の武器」「仮の防具」は、あとから足した物に絵が無いときだけ出す。「くわしく見る」画面は仮の見た目（店では、右の品書きの絵を押すと開く）。Design への依頼はまだ無い
- 2026-12-24 タイトル画面を「迷宮の口」にした（ユーザーが5案から決定。`src/client/title.ts`、ボタンはゲーム全体で「石板」になり `stone.ts`、ロゴは `logo.ts` で仮）。Design への依頼はまだ無い。ゲーム中の設定画面を、5つの見本からユーザーが選んだ「手札」の形で、Code が入れた（`src/client/settingsview.ts`。見本は `Tools/style-samples/settings-look/`）。プレイヤーの表記も、上の帯＝自分・左＝仲間に変えた（`src/client/hud.ts`）。敵の体力も同じ形の棒にし、山札と捨て札の枚数を足した。古いモックの「上に4つの枠」は、使わない
- 2026-12-24 #13 #11 戦闘に、合成の動き（錬金のように。レシピのカードは虹の光で格上に。ユーザーの希望）・エネルギーが増えたときの動き・敵の状態異常のマーク（出血・毒・弱体・しびれ・隙）を、Code が仮の見た目で入れた（動きは `src/client/battlefx.ts`、錬成陣は `alchemy.ts`、マークは `marks.ts`・`ailmarks.ts`、色は `skin.ts` の `ail`）。2026-12-25 ラウンドと、敵・自分のターンの区切りの帯も、仮の見た目で入れた（`turnband.ts`）。2026-12-25 #11 戦闘の手札を、ふだんは小さく、持ち上げると大きく見える形にした（ユーザーの指示。並べ方 `src/client/handfan.ts`、引く・出る動き `handfx.ts`、持ち上げる操作と矢印 `handdrag.ts`、数字は `skin.ts` の `HAND`）。見た目は仮。Design への依頼はまだ無い
- 2026-12-24 #28 商人の店を「迷宮の露店」にし（`src/client/shopview.ts`）、布の奥に、商人5人のだれかが立つようにした（どちらもユーザーが見本から決定）。宝箱の画面も、同じ作りにそろえた（`chestview.ts`）。品物の絵は上の決まりのもの。敷き布・宝箱は Code がコードで描いた（`inkart.ts`）。商人の絵は仮：清書したら `src/client/art/shop_<商人>_<階>.webp`（1600×900。商人は左から3分の1の所）を同じ名前で差し替える
- 2026-12-24 戦いのあとの報酬画面を、ユーザーが選んだ「床に落ちた物」で作った（絵は `src/client/loot.ts`、画面は `app.ts` の `rewardHtml`、見本は `Tools/style-samples/reward-look/` の E）。レリックの絵は、#28 のイラストを使う。2026-12-25 #76 ボスに勝ったあと、合成したカードを1枚残す画面も、モックなしの仮の見た目で足した（`src/client/keepview.ts`）
- 2026-12-26 #37 攻めの新しい8枚の絵、コストの「X」（残りのエネルギーを全部使うカード）、山札から勝手に出たカードをまん中に並べる見せ方（`src/client/handfx.ts` の `showAuto`）を、モックなしの仮の見た目で足した。Design への依頼はまだ無い

## Code → ユーザー / Design → ユーザー（質問・報告）

- Code は質問・相談事項を PR 本文に書く
- Design は質問・相談事項をここに書く
- （なし）
