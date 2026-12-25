# Muse 依頼ボックス（絵の依頼と、できた絵の置き場）

Muse（Meta の AI）への絵の依頼は、このファイルから始める。できた絵もリポジトリに入れる。

- **ジャック**：[docs/muse/jack.md](muse/jack.md)（今頼むもの：被ダメージの2枚目と3枚目。貼る文は、そのページにある）
- **ヴィオ**：[docs/muse/vio.md](muse/vio.md)（次に頼むもの：攻撃の前半と後半。貼る文は、そのページから開ける）
- **ユノ**：この下（今頼むものは無い）

## 使い方（人が読む所）

1. Muse の**新しい会話**に、次の文を貼る（これは6回目の例。ほかの回は、2行目を下の表のアドレスに変える）。**いま頼む物は無い。** 魔法・ガード・被ダメージは、もう届いている絵だけで作れたので、ほかの動きも、Claude が先に今ある絵で試し、作れない物だけを頼む

   ```text
   Open this page, load the two images listed there, and make the image with the prompt written there.
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_6_hurt.md
   ```

2. できた絵を、Claude のチャットに送る（何回目かも書く）。Claude がリポジトリに入れて、見本と見比べる。ゲームに入れる前に、絵柄をそろえる塗り直しをし、体の向きも、全員ユノの立ち絵と同じ角度（体はほぼ真横）にそろえる（`Tools/draw-stand/README.md` の「いまの絵の塗り直し」「体の向きをそろえる」。2026-12-24〜）

- Muse がページや絵を開けないときは、下の「依頼書」を開き、並んでいる絵を上から順に添付して、依頼文を貼る
- キリの依頼は `Tools/pose-guides/kiri-request/README.md` にまとめてある（次は防御）
- 1枚ずつ頼む（1回の返事に1枚）。届いた絵が見本と合っているのを Claude が確かめてから、次の回へ進む

## For Muse

Do only the request whose address the user gave you. If there is no address, ask for the number and use the list below.

1. Open the request file. It lists two images and the prompt.
2. Load the listed images, in that order, and use them as Image 1 and Image 2.
3. Generate ONE image with the prompt, exactly as written. If you cannot load the images, stop and ask the user to attach them. Do not draw from the text alone.
4. Show the image in the chat at full size, so that the user can save it. Do not try to upload it to GitHub.

## 依頼書（requests）

| Number | Request file | 中身 | 状態 |
|---|---|---|---|
| 1b | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_1b_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_1b_strike.md)） | 打撃：つえを振りかぶって、振り出すまで（8人） | 届いた（`side_1b_strike.jpg`） |
| 2 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_2_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_2_strike.md)） | 打撃：叩く所（6人） | 届いた（`side_2_strike.jpg`） |
| 3 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_3_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_3_strike.md)） | 打撃：そっと見て、構えに戻る（8人） | いまは頼まない（今ある絵だけで、構えに戻る所まで作れた） |
| 4 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_4_magic.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_4_magic.md)） | 魔法：つえを持ち上げて、地面を突く（8人） | いまは頼まない（打撃の腕の絵だけで作れた。`src/magic.py`） |
| 5 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_5_magic_guard.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_5_magic_guard.md)） | 魔法の終わりと、ガード（8人） | いまは頼まない（魔法もガードも、打撃の腕の絵だけで作れた。`src/magic.py`・`src/guard.py`） |
| 6 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_6_hurt.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_6_hurt.md)） | 被ダメージ（8人） | いまは頼まない（被ダメージは、立ち絵の1枚だけで作れた） |
| 7 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_7_down.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/side_7_down.md)） | 死亡（8人） | 待ち |

## 届いた絵

- 2026-12-23 1回目の描き直し 1b・打撃の振りかぶり（8人）：`Tools/character-src/yuno/side_1b_strike.jpg`。頭の大きさ・服の細さ・閉じた目が立ち絵とそろい、かぎの向きと、8人目のつえの向き（前へ振り出す）も見本どおり。8人とも使う。つえは長さが人によって少しちがうので、立ち絵のつえに取りかえた。前の絵 `side_1_strike_v1.jpg` は、もう使わない
- 2026-12-23 2回目・打撃の叩く所（6人）：`Tools/character-src/yuno/side_2_strike.jpg`。頭の大きさ・服の細さ・塗り・閉じた目が、立ち絵とほぼ同じになった（依頼文を強くした効き目）。向きと、つえの角度の順も見本どおり。見本とちがう所：つえの下の端を持っていて、手から下のつえが無い／腰と足の踏みこみが小さい。つえは `src/fix_sheet.py` で立ち絵のつえに取りかえ、1回目の絵とつないだ。1回目の絵だけ、頭が大きく見えるので、描き直しの依頼 1b を用意した
- 2026-12-23 1回目・打撃の前半（8人）：`Tools/character-src/yuno/side_1_strike_v1.jpg`。体と腕の形、向き、表情の順は見本どおりで、つえは端まで木。直した所：立ち絵より頭が大きく服が幅広で、色がうすい／2〜4人目だけ、つえのかぎが左向き／つえが長い。`Tools/pose-guides/yuno/src/fix_sheet.py` で、横を8割に細くし、色を合わせ、つえを立ち絵のつえに取りかえた（`frames-strike.webp`）。8人目は、つえを振る向きが見本と逆なので使わない
- 2026-12-23 横向きの立ち絵 0（5人）：`Tools/character-src/yuno/0_side.jpg`。5人とも顔・服・つえがそろい、敵（右）を向いた。5人目だけ、すそが後ろへなびいている。かばん・服・つえは、もとの立ち絵と同じ。**ユーザーが3番を選んだ**。つえの、手の下が白い布になっていた所を直した絵が `0_side_3.png`
- 2026-12-23 待機の作り直し 1A（12人）：`Tools/character-src/yuno/1a_idle.jpg`。頭の高さがそろい、息は浅くなった。6人目だけ服とマフラーの形がちがうので使わず、8〜12人目に出てくるマフラーの端も使わない。絵を切りかえると髪とすそが跳ねて見えたので、今は1人目の絵だけを使い、形を計算で動かしている
- 2026-12-23 待機の最初の絵（8人）：`Tools/character-src/yuno/1_idle_v1.jpg`。見本どおりにできたが、息が深く、動きを小さくすると止まって見えたので、作り直した

## Claude への覚え書き

- GitHub への絵のアップロードは、できなかった（2026-12-23 ユーザーの報告）。絵はチャットで受け取り、Claude が入れる
- 1回目の結果を見て、2026-12-23 に依頼文を強くした（頭を小さく・服を細く・色を濃く・閉じた目を「＞＜」にしない・つえを左右逆にしない）。1回目に渡した文は、コミット 1cda7fe にある
- 依頼書は `Tools/pose-guides/yuno/sheets.js` から作る（`node Tools/pose-guides/yuno/src/requests.mjs`）
- 依頼や見本を直すときは、番号とファイル名も新しくする（GitHub の配信や Muse に、古い内容が残ることがある）
- 1枚目に渡すユノの絵は `Tools/pose-guides/yuno/0_yuno_side.png`（横向き。つえは直してある）。ゲームの立ち絵（`src/client/art/yuno.webp`）は、まだ前の正面寄りの絵
- URL はブランチ名を含む。ブランチが変わったら、`requests.mjs` の `BRANCH` とこのファイルの URL を直す
- 絵が届いたら：付属情報に個人情報が無いかを見る → 依頼書と同じ名前で `Tools/character-src/yuno/` に入れる → 見本と見比べる → `src/fix_sheet.py` で立ち絵にそろえ、ページで動かす → 「届いた絵」と「状態」を直す → `docs/assets-licenses.md` に足す
