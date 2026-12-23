# Muse 依頼ボックス（絵の依頼と、できた絵の置き場）

Muse（Meta の AI）への絵の依頼は、このファイルから始める。できた絵もリポジトリに入れる。

## 使い方（人が読む所）

1. Muse に、次の文を貼る

   ```text
   Open this page, read "For Muse", and do the one request marked NOW:
   https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/docs/muse-inbox.md
   ```

2. Muse がページや絵を開けないときは、下の「今の依頼」の依頼書を開き、絵を添付して、依頼文を貼る
3. Muse がリポジトリに入れられなかったときは、できた絵を保存して、[ここから入れる](https://github.com/8kwbv7g2ng-gif/mazemaw/upload/claude/sharp-babbage-f0cyud/Tools/character-src/yuno)（絵を選んで、緑の「Commit changes」を押す。名前はそのままでよい）
4. Claude に「入れた」と伝える。Claude が名前をそろえ、見本と見比べて、次の依頼に進めるかを伝える

- 一度に頼むのは1つだけ。1回目の絵が、2回目からの顔と服の基準になる
- Muse に GitHub をつなぐときは、使えるリポジトリをこの1つだけにする

## For Muse

Do only the request marked **NOW** in the list below.

1. Open its request file. It lists the images, the prompt and the file name.
2. Load the listed images, in that order, and use them as Image 1, Image 2 (and Image 3).
3. Generate ONE image with the prompt, exactly as written. If you cannot load the images, stop and ask the user to attach them. Do not draw from the text alone.
4. If you can write to this GitHub repository, commit the image as one new PNG file, with the exact path and branch written in the request file. Do not change or delete any other file. Do not open or merge a pull request.
5. If you cannot write to the repository, show the image in the chat at full size and say that it was not saved, so that the user can upload it.

## 今の依頼（requests）

| 状態 | 依頼書 | 中身 |
|---|---|---|
| **NOW** | https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1_idle.md （[見やすい表示](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/sharp-babbage-f0cyud/Tools/pose-guides/yuno/requests/1_idle.md)） | ユノ 1回目：待機（8人） |

## 待っている依頼（not yet. Do not do these）

1回目の絵を確かめたら、上から順に「今の依頼」へ移す。

- ユノ 2回目：打撃 つえを振りかぶって、振り出すまで（`2_strike`）
- ユノ 3回目：打撃 叩く所（`3_strike`）
- ユノ 4回目：打撃 そっと見て、構えに戻る（`4_strike`）
- ユノ 5回目：魔法 つえを持ち上げて、地面を突く（`5_magic`）
- ユノ 6回目：魔法の終わりと、ガード（`6_magic_guard`）
- ユノ 7回目：被ダメージ（`7_hurt`）
- ユノ 8回目：死亡（`8_down`）

## 届いた絵

- （まだなし）

## Claude への覚え書き

- 依頼書は `Tools/pose-guides/yuno/sheets.js` から作る（`node Tools/pose-guides/yuno/src/requests.mjs`）
- URL はブランチ名を含む。ブランチが変わったら、`requests.mjs` の `BRANCH` とこのファイルの URL を直す
- 絵が届いたら：名前を依頼書のとおりに直す → 見本と見比べる → 「届いた絵」に1行足す → 次の依頼を「今の依頼」へ移す → `docs/assets-licenses.md` に足す
