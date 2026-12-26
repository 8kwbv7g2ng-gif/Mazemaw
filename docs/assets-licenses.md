# 素材とライセンスの一覧（工程8）

**素材を入れる前に、この表に1行書く。** 出どころ・ライセンスが分からないものは使わない。確認するのはユーザー（権利の最終判断は Claude がしない）。

## 決まり

- 既存のゲーム・キャラクター・ロゴ・音・セリフに寄せない（オリジナルで作る）
- ライセンスの条文を確認し、「商用利用」「改変」「クレジット表記」の可否を表に書く
- AI で作った素材は、使ったサービスと、その利用規約での扱い（商用可否）を「メモ」に書く
- フォント・音・絵・コードのライブラリ（NuGet・プラグイン）も同じ表に書く
- 素材を差し替えたら、古い行は消さずに「差し替え済み（日付）」と書く

## 素材の用意の方針（2026-12-22、ユーザーが決定）

- 絵：私（Claude）がコードと図形で描く（ペン画風）。AI で作った絵は、下書きとして見るだけにし、完成品は描き直す
- 音：AI で作る、または無料で商用できる素材を使う。**使ったものは、使う前にこの表へ1行書く**（サービス名・利用規約での商用の扱い・日付）
- カードや敵の名前・文章：オリジナルで作る。既存のゲームの名前や台詞に寄せない
- 公開前に、絵を描ける人へ頼む選択も残す（見た目の質を上げたいとき）

## 一覧

| # | 種類 | 名前・ファイル | 出どころ（作者・URL） | ライセンス | 商用 | 改変 | 表記が要る | 確認した日・人 | メモ |
|---|---|---|---|---|---|---|---|---|---|
| 1 | ライブラリ（製品に入る） | peerjs 1.5.5 | https://github.com/peers/peerjs | MIT | 可 | 可 | 要（ライセンス文を同梱） | 2026-12-22 Claude が package.json で確認（条文の最終確認はユーザー） | ブラウザ同士の通信。公開の受付係（PeerJS の無料サービス）も使う。その利用条件は未確認 |
| 2 | ライブラリ（peerjs の部品） | @msgpack/msgpack 2.8.0（ISC）、eventemitter3 4.0.7（MIT）、peerjs-js-binarypack 2.1.0（MIT）、webrtc-adapter 9.0.6（BSD-3-Clause）、sdp 3.2.3（MIT） | npm | 左のとおり | 可 | 可 | 要（BSD は表記必須） | 2026-12-22 Claude が確認 | 製品の bundle に入る |
| 3 | 開発の道具（製品には入らない） | typescript（Apache-2.0）、vitest・esbuild・peer（MIT） | npm | 左のとおり | 可 | 可 | 製品に入らないので不要 | 2026-12-22 Claude が確認 | |
| 4 | フォント（モックで使用中。製品にはまだ入れていない） | Yusei Magic（作者表記：Yusei Magic Project Authors）／Zen Maru Gothic（作者：The Zen Maru Gothic Authors） | https://github.com/tanukifont/YuseiMagic ／ https://github.com/googlefonts/zen-marugothic ／ Google Fonts | SIL Open Font License 1.1（Claude が Web 検索で確認、ユーザーが Google Fonts の公式ページで Open Font License を確認：2026-12-22） | 可（文字ファイル単体で売るのは不可） | 可（同じライセンスで） | 要（著作権表示とライセンス文を同梱） | 2026-12-22 ユーザー（Google Fonts のライセンス欄） | 製品に入れるときは、文字ファイルを同梱し、Google に毎回つながない。Yusei Magic の作者表記は、情報源で食い違いがあった（Google Fonts のページで確認） |
| 5 | 外部サービス | PeerJS の公開の受付係（0.peerjs.com） | https://peerjs.com/server/cloud | 利用条件は、公式ページから取れなかった（Claude の Web 検索、2026-12-22） | 無料で使えるが、保証はない | — | — | Claude が検索。ユーザーの確認は未 | 分かったこと：無料・つなぎ始めだけを手伝う・中継（TURN）は無い。公式は、本番では自分で立てることを勧めている。「50接続まで」は本で見た数字のみで未確認。第三者の記事では「寄付で運営・保証なし」。**公開して人が増える前に、自前の受付係（`peer` を動かす）か有料の仕組みへ替える判断が要る** |
| 6 | 絵・音・カードの名前など | （まだ作っていない） | — | — | — | — | — | — | 作るときに、この表へ1行ずつ足す。AI で作る場合は、使ったサービスと利用規約を書く |
| 7 | 絵（2026-12-23 からゲームで使用中：`src/client/art/`） | キャラの絵5人：キリ・ノア・ヴィオ・ユノ・ジャック（`Tools/design-mock-characters/characters/`）。ノアの新しい立ち絵と攻撃の3枚（`Tools/character-src/noa/`）。前の攻撃8コマ（`Tools/character-src/noa_attack_a.webp`・`noa_attack_b.webp`）は、もうゲームでは使っていない。ユノの待機8コマ（`Tools/character-src/yuno/1_idle_v1.jpg`・作り直した12コマ `Tools/character-src/yuno/1a_idle.jpg`、横向きの立ち絵5人 `Tools/character-src/yuno/0_side.jpg` と、その3番のつえを Claude が直した `0_side_3.png`、打撃の振りかぶり8人 `Tools/character-src/yuno/side_1b_strike.jpg`（描き直す前の `side_1_strike_v1.jpg` は使わない）・叩く所6人 `side_2_strike.jpg` と、それを立ち絵にそろえた `Tools/pose-guides/yuno/frames-strike-1.webp`〜`frames-strike-8.webp`。魔法・ガード・被ダメージの `frames-*.webp` も、同じ絵から作った。ゲームには、小さくした物を入れた：`src/client/art/yuno_*.webp`。作る道具は `tools/make-cel-art.py`）。ヴィオの待機（`Tools/character-src/vio/check/idle_1_muse.jpg`・`idle_2a_muse.jpg`・`idle_3b_v1_muse.png`・`idle_3b_v2_muse.png`、`idle_3b.png`、`sheet1a_idle.png`、`sheet1b_map.png`、立ち絵 `key.png`。まだゲームには入れていない）。ジャックの待機（`Tools/character-src/jack_idle_1.webp`。コートを直したものが `jack_idle_1_coat.webp`。2・3枚目が `jack_idle_2.webp`・`jack_idle_3.webp`。直して24コマにそろえたものが `jack_idle_24.webp`。今は使っていない。ゲームで使用中なのは、向きを変えて描き直した `jack_stance.webp`）。ジャックの攻撃（`jack_attack_1.webp`・`jack_attack_2.webp`・`jack_attack_3.webp`、被ダメージ：`jack_damage_1.webp`。足の置き方とコートのすそを直して使用中） | ユーザーが AI の Muse（Meta の Muse Image と受け取った）で作った画像を切り抜いた | Meta の利用規約（条文は未確認。Design からは開けなかった） | 未確認 | 未確認 | 未確認 | 規約は未確認 | 2026-12-23 ユーザーが、完成品にも使うと決めた（`docs/shared-decisions.md`）。2026-12-25 ユーザーが規約を見て、商用利用を禁止する文は特に無かったと確認（「商用可」とはっきり書いた文は見つかっていない。確認した規約の名前・URL・日付は未記入）。骨組み用のキリの絵2枚（`Tools/character-src/`、2026-12-23 にユーザーが Muse で作成）も同じ扱い。ほぼ横向きの新しい立ち絵（`Tools/character-src/kiri_side.webp`、2026-12-23 にユーザーから受け取った。画像AIで作成。絵の付属情報に、作成元 Meta・AI で作成とある。Muse かはユーザーに未確認）と、待機の4人の絵（`Tools/character-src/kiri_idle_spin.webp`、同じ日に受け取った。付属情報は同じ）は、試作だけで使い、まだゲームに入れていない。3連撃の横向きの12枚（`Tools/prototype-kiri-motion/kiri-side.webp`、2026-12-23 にユーザーから受け取った。作った道具は未確認）は、試作だけで使用中。**2026-12-24 から、ゲームで使っているのは、この行の絵を23番のとおり塗り直した絵**（この行の絵は、塗り直しのもととして残してある） |
| 8 | 絵（2026-12-23 からゲームで使用中：`src/client/art/bg_floor1〜3.webp`・`bg_floor1〜3_lit.webp`） | 階ごとの戦闘の背景。1つの階に2枚（光が弱いとき・強いとき。行き来させて光をゆらす）（1階 石の回廊・2階 あばらの通路・3階 心臓の間。名前と見た目は仮） | 自作。Claude Code がコードで描いた（`tools/make-backdrops.mjs`・`tools/backdrop/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23 Claude Code が作成 | 描き直すときは `node tools/make-backdrops.mjs` |
| 9 | 絵（画像ファイルは無く、遊んでいるときにコードで描く：`src/client/mapsheet.ts`・`mapview.ts`・`marks.ts`） | 地図の紙・階ごとの下絵（石の門・あばら骨・心臓）・部屋と通路・マーク・人の駒（2026-12-23 ユーザーが「夜の古地図」に決めた） | 自作。Claude Code がコードで描いた。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23 Claude Code が作成 | 案の見本は `Tools/style-samples/map-look/` |
| 10 | 絵（`src/client/art/items.webp`・`relics.webp` と、同じ名前の `.json`） | アイテム16種とレリック11種のイラスト（それぞれ1枚に並べた画像） | 自作。Claude Code がコードで描いた（`tools/make-item-art.mjs`・`tools/item-art/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23・24 Claude Code が作成 | 描き直すときは `node tools/make-item-art.mjs`（レリックだけなら `SHEET=relics`） |
| 11 | 絵（2026-12-23 からゲームで使用中：`src/client/art/gear_*.webp`） | 武器・防具の絵。鉄の剣・鋼の剣・古びた短剣・革の鎧・鋼の鎧・木の盾と、布で包んだ「仮の武器」「仮の防具」、ノーマル20種（`gear_w4`〜`w14`・`gear_a4`〜`a12`）、特殊効果20種（`gear_w15`〜`w23`・`gear_a13`〜`a23`）、レア10種（`gear_w24`〜`w28`・`gear_a24`〜`a28`。名前と見た目は仮） | 自作。Claude Code がコードで描いた（`tools/make-gear-art.mjs`・`tools/gear-art/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23 Claude Code が作成。2026-12-24 アイテムとレリックの絵に合わせて描き直した（塗り方は `tools/item-art/paint.glsl` と同じ。これも自作）。2026-12-24 レア10種・特殊効果20種・ノーマル20種を足した | 描き直すときは `node tools/make-gear-art.mjs` |
| 12 | 開発の道具（製品には入らない。絵の拡大に使う） | Real-ESRGAN の realesr-animevideov3-x4（PyPI の realesrgan-ncnn-py 2.0.0 に入っているモデル）、ncnn、opencv-python-headless | https://pypi.org/project/realesrgan-ncnn-py/ | 包みは BSD-3-Clause（Claude がパッケージの表示で確認）。モデル自体の条文は未確認 | 未確認 | 未確認 | 製品に入らないので不要の見込み | 2026-12-23 Claude が確認 | ユノの待機の絵の拡大（`Tools/pose-guides/yuno/src/idle-art.py`）。もとの絵は 7 番 |
| 13 | 絵（2026-12-23 からゲームで使用中：`src/client/art/cards/*.webp`） | カードの絵。5つの役割の各67枚（専用58・合成だけ8・最初のデッキだけ1）と、ふつうのカード3枚（`atk.webp`・`def.webp`・`mix.webp`） | 自作。Claude Code がコードで描いた（`tools/make-card-art.mjs`・`tools/card-art/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23 Claude Code が作成 | 描き直すときは `node tools/make-card-art.mjs`。一覧で見るときは `npm run gallery -- attack` |
| 14 | 絵（2026-12-23 からゲームで使用中：`src/client/art/foe/`） | ふつうの敵30体（1つの階に10体。動きを付けられるように、1体を7〜14の部品に分けた。名前と見た目は仮） | 自作。Claude Code がコードで描いた（`tools/make-enemies.mjs`・`tools/enemy/`・`tools/paint3d/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-23 Claude Code が作成 | 描き直すときは `node tools/make-enemies.mjs`（1体だけなら `WHO=s1`）。ボスは今までの仮の絵 |
| 15 | 絵（画像ファイルは無く、遊んでいるときにコードで描く：`src/client/logo.ts`・`stone.ts`） | タイトルのロゴ（仮）と、石板のボタン（全部の画面）。文字は Yusei Magic（4番） | 自作。Claude Code がコードで描いた。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-24 Claude Code が作成 | |
| 16 | 絵（2026-12-24 からゲームで使用中：`src/client/art/shop_*.webp`） | 商人5人（ボッカ・ホムラ・カラン・イト・アギト）の店の絵。後ろの景色ちがいで、1人に3枚（1〜3階）、全部で15枚（名前と見た目は仮。清書したら差し替える） | 自作。Claude Code がコードで描いた（`Tools/style-samples/shop-look/src/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-24 Claude Code が作成 | 描き直し方は `Tools/style-samples/shop-look/README.md` |
| 17 | 絵（画像ファイルは無く、コードで描く：`src/client/inkart.ts`・`shopview.ts`・`chestview.ts`） | 敷き布・宝箱・金貨（2026-12-24 からゲームで使用中）。見本だけで使う品物33種と商人1人の絵は `Tools/style-samples/stall-look/` の `goods.ts`・`merchant.ts` | 自作。Claude Code がコードで描いた。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-24 Claude | 薬の印は、赤十字の印（法律で使えない）を避けてハートにした |
| 18 | 絵（`src/client/art/events/`。？イベントの画面で使用中。見本は `Tools/style-samples/event-look/`） | イベントの背景71枚（50個のイベント＋関係のある2人のイベント21個。1つのイベントに1枚）と、休憩の画面のたき火1枚（`src/client/art/rest.webp`。2026-12-25 に追加） | 自作。Claude Code がコードで描いた（`tools/make-event-art.mjs`・`tools/event-art/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-24 Claude Code が作成 | 描き直すときは `node tools/make-event-art.mjs`（1枚だけなら `ID=f105` を付ける） |
| 19 | 絵（2026-12-25 からゲームで使用中：`src/client/art/crests/`） | パッシブの紋章。使える5人の45個と、紋章の無いパッシブに出す共通の1個。1個に2枚（冷えた鉄・焼けた金） | 自作。Claude Code がコードで描いた（`tools/make-crest-art.mjs`・`tools/crest-art/`）。外の素材・AI の画像は使っていない | 自作 | 可 | 可 | 不要 | 2026-12-25 Claude Code が作成 | 描き直すときは `node tools/make-crest-art.mjs`（1個だけなら後ろに `yuno-2B` のように id を付ける）。癒しの印は、赤十字の印（法律で使えない）を避けて葉にした |
| 20 | 開発の道具（製品には入らない。BGM を作る） | Magenta RealTime 2（magenta-rt 3.0.0 と、モデル mrt2_base・mrt2_small） | Google DeepMind。https://github.com/magenta/magenta-realtime （モデルは Google の公式の置き場所から取得） | プログラムは Apache-2.0、モデルは CC BY 4.0（規約：同じ場所の MODEL-MRT2.md） | 可（CC BY 4.0） | 可 | モデルを配るときは要。ゲームには入れない | 2026-12-25 Claude が規約の文を読んで確認（最終確認はユーザー） | 学習に使ったのは、約7.1万時間のストック音楽（説明書の記載） |
| 21 | 音（2026-12-25 からゲームで使用中：`src/client/music/*.mp3`） | BGM 4曲：タイトル「迷宮の口」・戦闘「鉄の鼓動」・地図「ささやく鉄琴」・ショップ「荷ほどきのワルツ」（ユーザーが、候補20曲から選んだ） | Claude Code が、20番の AI で作った（`tools/make-bgm.py`・`tools/bgm/tracks.json`）。元にした曲は無く、文の指示だけ。曲名・作者名・ゲーム名は指示に入れていない | 規約に「Google は、作った物の権利を主張しない。使う責任は使う人にある。他人の権利を侵す物を作らないこと」とある | 規約に禁止の文は無い | 可 | 規約に求める文は無い（クレジットには、AI で作ったことを載せた） | 2026-12-25 Claude が規約の文を読んで確認（最終確認はユーザー） | 見本は `Tools/style-samples/bgm-look/`。AI だけで作った曲は、著作権で守られない場合がある（国によって扱いが違う）。似た曲が無いかは、まだ確かめていない |
| 22 | 絵（2026-12-26 からゲームで使用中なのはクロエだけ：`src/client/art/kuroe.webp`。ほかの14人は、25番と24番の絵に置きかわった。もとの絵は `Tools/character-src/stand15/`） | 残り15人の立ち絵：ザクロ・カンナ・ザンク・ダリオ・ベルタ・レイ・クロエ・ヨハン・トモエ・カルロ・マリン・ネロ・トビ・ロッタ・ノエル | 画像AI「FLUX.2 [klein] 4B」（Black Forest Labs、https://huggingface.co/black-forest-labs/FLUX.2-klein-4B ）を、Claude Code の作業環境の中で動かして描いた（`Tools/draw-stand/`）。形の見本は Claude Code がコードで描いたマネキン、画風の見本は7番の5人の絵 | AI のモデルは Apache License 2.0（配布ページに、商用に使えると書いてある）。モデル自体は、製品にもリポジトリにも入れていない | 可（配布ページの記述） | 可 | 不要（モデルを配らないため） | 2026-12-24 Claude が配布ページで確認（最終確認はユーザー） | AI で作った絵。Muse ではない。画風の見本に7番の絵を使ったので、7番の条件も合わせて見る。AI で作った絵そのものの権利（著作権があるか）は、国によって考え方がちがう |
| 23 | 絵（2026-12-24 からゲームで使用中：`src/client/art/` のキャラ5人の絵） | いまの5人（キリ・ノア・ヴィオ・ユノ・ジャック）の立ち絵と動きの絵を、見た目は変えずに、22番の15人と同じ絵柄へ塗り直した物（`Tools/character-src/repaint/`） | もとの絵は7番（ユーザーが AI の Muse などで作った絵）。それを、22番と同じ画像AI「FLUX.2 [klein] 4B」に渡して、Claude Code の作業環境の中で塗り直した（`Tools/draw-stand/repaint.py`） | 7番と22番の両方の条件を見る（7番の規約は未確認） | 未確認（7番の絵がもとのため） | 未確認（同じ） | 未確認（同じ） | 2026-12-24 Claude が記入（最終確認はユーザー） | AI で作った絵を、別の AI で塗り直した物。塗り直しに Muse 以外の AI を使ってよいかは、ユーザーに確認中。もとの絵にもどす方法は `Tools/draw-stand/README.md`。体の向きは、AI を使わずに、できた絵をずらして変えた（`Tools/draw-stand/turn.py`。22番の15人も同じ） |
| 24 | 絵（2026-12-26 からゲームで使用中なのはマリンの案1だけ：`src/client/art/marin.webp`。ほかは**ゲームには入れていない案**。`Tools/character-src/ideas/`） | 残り15人（キリも）の立ち絵の案。1人3つ、全部で45枚 | 22番と同じ画像AI「FLUX.2 [klein] 4B」を、Claude Code の作業環境の中で動かして描いた（`Tools/draw-stand/ideas.py`）。絵柄と向きの見本に、23番のノア・ジャック・ヴィオ・ユノの立ち絵のうち1枚を渡した。姿勢と服は、Claude が設定から考えた文 | 22番と同じ。見本に23番の絵を使ったので、23番（と7番）の条件も合わせて見る | 22番と同じ | 22番と同じ | 不要（モデルを配らないため） | 2026-12-25 Claude が記入（最終確認はユーザー） | AI で作った絵。選ばれた物だけを仕上げて、ゲームに入れる。選ばれなかった絵は、消してよい |
| 25 | 絵（2026-12-26 からゲームで使用中：キリ・ザクロ・カンナ・ザンク・ダリオ・ベルタ・レイ・ヨハン（つば広の帽子）・トモエ・カルロ（案2）・ネロ・ジャック・トビ・ロッタ（案3）・ノエルの立ち絵 `src/client/art/<名前>.webp`。選ばれなかった案は入れていない。もとの絵は `Tools/character-src/redraw/`） | ユーザーの答え（2026-12-25）に合わせて描き直した立ち絵：キリ・ザクロ・カンナ・ザンク・ダリオ・ベルタ・レイ・ヨハン・トモエ・ネロ・トビ・ノエル（1枚ずつ）と、カルロ・ロッタ・ヨハンの新しい案（3つずつ）。太さを直したジャックも。ノアは23番、マリンは24番の絵に戻した（使わないことになった直しは `redraw/unused/`） | 22番と同じ画像AI「FLUX.2 [klein] 4B」を、Claude Code の作業環境の中で動かして描いた（`Tools/draw-stand/redraw.py`）。12人は24番の絵（ベルタは22番）を、ロッタの案2は24番のロッタの案1を、下絵にした。カルロの3案とロッタの案1・3は、23番のノア・ユノの立ち絵を絵柄の見本に渡して、Claude が考えた文で描いた。大きくした武器・足した鎧・はかまなど、下絵の一部は Claude がコードで描き足した（`redraw/under/`）。2回目の直し（同じ日の答え）：ヨハンの3案・ザンク・ダリオと、レイの腰から下、マリンの獣、トビの人形、ネロの本は、同じ画像AIで新しく描いた（文は `Tools/draw-stand/again.json`）。カンナの眼帯・ベルタの穂先・ノエルのトランプ・ネロの片眼鏡などは、Claude がコードで線と面を描いて重ねた。ジャックは、23番の絵を部分ごとにずらした物（`Tools/draw-stand/again.py`）。3回目の直し（2026-12-26 の答え）：ヨハンの案2は、仮面を顔に下ろし、けむりを描き直した。ネロの本は向きを直し、舞うページと手のひらを、Claude がコードで描き足した。4回目の直し（同じ日の答え）：ヨハンの頭ぜんぶを覆う仮面（3通り）は、Claude がコードで描いた下絵を、同じ画像AIで仕上げた（文は `Tools/draw-stand/again.json`）。ネロの本は1回目の直しの絵に戻し、表紙の一部と舞うページを、Claude がコードで描き直した | 22番と同じ。23番の絵を見本に使ったので、23番（と7番）の条件も合わせて見る | 22番と同じ | 22番と同じ | 不要（モデルを配らないため） | 2026-12-26 Claude が記入（最終確認はユーザー） | AI で作った絵。ユーザーが選んだ物だけを、身長どおりの大きさにして、ゲームに入れた（`Tools/draw-stand/game.py`） |

## クレジット表記（公開版に載せる文）

2026-12-24 タイトルの「クレジット」（`src/client/title.ts` の `CREDITS`）に、名前とライセンス名を載せた。**ライセンス文の全文は、まだ入れていない**（公開の前に入れる）。一覧の表に足したら、`CREDITS` も直す。

（公開版を作るときに、上の表の「表記が要る」ものをまとめる。peerjs の MIT・webrtc-adapter の BSD-3-Clause は、ライセンス文を同梱する）

## 商標・名前の確認（工程2）

| 名前の案 | 近い既存作・商標 | 検索した日 | 結果 |
|---|---|---|---|
| Mazemaw | Web 検索で同名のゲームは見つからなかった（Claude）。ユーザーが商標などを確認し「近いものは無かった」 | 2026-12-21 | 工程2を通過。**公開前に、もう一度確認する**（特許庁の商標検索と、ストアの検索） |

## 文字ファイルの同梱（2026-12-22）
`@fontsource/yusei-magic` と `@fontsource/zen-maru-gothic`（どちらも SIL Open Font License 1.1）を npm から入れ、ビルドで `dist/assets/` に .woff2 だけを同梱する。公開前に、`node_modules/@fontsource/*/LICENSE` の文面を、ゲーム内の「クレジット」に載せること。

## 開発の手引きに取り込んだ資料（2026-12-23）
`.claude/skills/character-motion/references/` に、keyframe-coach と rig-hero-skill（どちらも MIT）の文書4つを原文のまま入れた。著作権の表示は同じ場所の `LICENSES.txt`。作るときに読むだけで、ゲームには入らない。
