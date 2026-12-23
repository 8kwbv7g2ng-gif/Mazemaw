# Muse 依頼ボックス（絵の依頼と、できた絵の置き場）

Muse（Meta の AI）への絵の依頼は、このファイルから始める。できた絵もリポジトリに入れる。

## 使い方（人が読む所）

1. Muse に、次の文を貼る。**最後の番号**を、作りたい回に変える

   ```text
   Open this page, read "For Muse", and do one request.
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/docs/muse-inbox.md
   Request number: 2
   ```

2. できた絵を、Claude のチャットに送る（何回目かも書く）。Claude がリポジトリに入れて、見本と見比べる

- Muse がページや絵を開けないときは、下の「依頼書」を開き、並んでいる絵を上から順に添付して、依頼文を貼る
- 1枚ずつ頼む（1回の返事に1枚）。待機の 1A は届いた。2 からは、待機の動きが決まってから頼む（決まった待機の絵を、顔と服のお手本にするため）

## For Muse

Do only the request whose number the user gave you. If there is no number, ask for it.

1. Open the request file of that number in the list below. It lists the images and the prompt.
2. Load the listed images, in that order, and use them as Image 1, Image 2 and Image 3.
3. Generate ONE image with the prompt, exactly as written. If you cannot load the images, stop and ask the user to attach them. Do not draw from the text alone.
4. Show the image in the chat at full size, so that the user can save it. Do not try to upload it to GitHub.

## 依頼書（requests）

| Number | Request file | 中身 | 状態 |
|---|---|---|---|
| 1A | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1a_idle.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1a_idle.md)） | 待機：浅い息と、ゆれる布（12人。作り直し） | 済み（動きを確認中） |
| 1B | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1b_idle.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1b_idle.md)） | 待機：1A の間の12枚（12人） | 今は頼まない（1A の絵だけで、間を補えた） |
| 2 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/2_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/2_strike.md)） | 打撃：つえを振りかぶって、振り出すまで（8人） | 待ち |
| 3 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/3_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/3_strike.md)） | 打撃：叩く所（6人） | 待ち |
| 4 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/4_strike.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/4_strike.md)） | 打撃：そっと見て、構えに戻る（8人） | 待ち |
| 5 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/5_magic.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/5_magic.md)） | 魔法：つえを持ち上げて、地面を突く（8人） | 待ち |
| 6 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/6_magic_guard.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/6_magic_guard.md)） | 魔法の終わりと、ガード（8人） | 待ち |
| 7 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/7_hurt.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/7_hurt.md)） | 被ダメージ（8人） | 待ち |
| 8 | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/8_down.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/8_down.md)） | 死亡（8人） | 待ち |

## 届いた絵

- 2026-12-23 待機の作り直し 1A（12人）：`Tools/character-src/yuno/1a_idle.jpg`。頭の高さがそろい、息は浅くなった。6人目だけ服とマフラーの形がちがうので使わず、11人で1周にした。8〜12人目に出てくるマフラーの端は消した
- 2026-12-23 待機の最初の絵（8人）：`Tools/character-src/yuno/1_idle_v1.jpg`。見本どおりにできたが、息が深く、動きを小さくすると止まって見えたので、作り直す。作り直した絵が届くまで、2〜8回目の顔と服の基準に使う

## Claude への覚え書き

- GitHub への絵のアップロードは、できなかった（2026-12-23 ユーザーの報告）。絵はチャットで受け取り、Claude が入れる
- 依頼書は `Tools/pose-guides/yuno/sheets.js` から作る（`node Tools/pose-guides/yuno/src/requests.mjs`）
- 依頼や見本を直すときは、番号とファイル名も新しくする（GitHub の配信や Muse に、古い内容が残ることがある）
- 待機が決まったら、2〜8 の3枚目（顔と服の基準）を 1A の絵に変える。1A は人物が1.3倍に大きいので、見本と同じ大きさに直した絵を作って渡す
- URL はブランチ名を含む。ブランチが変わったら、`requests.mjs` の `BRANCH` とこのファイルの URL を直す
- 絵が届いたら：付属情報に個人情報が無いかを見る → 依頼書と同じ名前で `Tools/character-src/yuno/` に入れる → 見本と見比べる → 「届いた絵」と「状態」を直す → `docs/assets-licenses.md` に足す
