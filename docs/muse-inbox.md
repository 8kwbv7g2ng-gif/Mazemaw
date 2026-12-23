# Muse への依頼ボックス

絵を描く AI（Muse）への依頼は、ここから出す。このファイルと `docs/muse/` は、`tools/make-muse-requests.py` が書き出す（手で直さない）。

## 今頼むもの：ジャック　待機　1枚目

1. 下の文を、右上のコピーの印でコピーする
2. Museに貼って送る（画像は付けなくてよい）
3. できた絵を、Claude Code のチャットに送る

```
Read this request and make the image exactly as written: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/jolly-hopper-s8rfez/docs/muse/jack_idle_1.md?v=c91906
Image 1: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/jolly-hopper-s8rfez/Tools/pose-guides/jack-moves/guide_idle_A.png?v=c167d7
Image 2: https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/claude/jolly-hopper-s8rfez/Tools/pose-guides/jack-attack/0_jack.png?v=980f0d
If you cannot open any of these links, do not make anything. Tell me which link failed.
```

Museに「開けない」と言われたら、[依頼書](https://github.com/8kwbv7g2ng-gif/Mazemaw/blob/claude/jolly-hopper-s8rfez/docs/muse/jack_idle_1.md) の「2.」のとおりに、画像を付けて頼む。

## 一覧

| 絵 | コマ | 進み具合 | 依頼書 |
|---|---|---|---|
| 待機 1枚目 | 決めの姿8つ（1周） | **今はこれ** | [依頼書](https://github.com/8kwbv7g2ng-gif/Mazemaw/blob/claude/jolly-hopper-s8rfez/docs/muse/jack_idle_1.md) |
| 待機 2枚目 | 間の8コマ | まだ（待機の1枚目ができてから） | |
| 待機 3枚目 | 間の8コマ | まだ（待機の1枚目ができてから） | |
| 攻撃 1枚目 | 1〜8 | まだ（待機の1枚目ができてから） | |
| 攻撃 2枚目 | 9〜16 | まだ（待機の1枚目ができてから） | |
| 攻撃 3枚目 | 17〜24 | まだ（待機の1枚目ができてから） | |
| 被ダメージ 1枚目 | 1〜8 | まだ（待機の1枚目ができてから） | |
| 被ダメージ 2枚目 | 9〜16 | まだ（待機の1枚目ができてから） | |
| 被ダメージ 3枚目 | 17〜24 | まだ（待機の1枚目ができてから） | |
| ガード 1枚目 | 1〜8 | まだ（待機の1枚目ができてから） | |
| ガード 2枚目 | 9〜16 | まだ（待機の1枚目ができてから） | |
| 死亡 1枚目 | 1〜8 | まだ（待機の1枚目ができてから） | |
| 死亡 2枚目 | 9〜16 | まだ（待機の1枚目ができてから） | |
| 死亡 3枚目 | 17〜24 | まだ（待機の1枚目ができてから） | |

## できた絵が届いたら（Claude Code の仕事）

1. 見本と重ねて、姿勢・大きさ・コインの有無・背景・コートの動きを1コマずつ点検する（8コマが同じ絵になっていないか、必ず測る）
2. `Tools/character-src/<依頼書の名前>.webp` に置き、`python3 tools/make-muse-requests.py` で次の依頼書を出す
3. 動きにして、ユーザーに動画で見せる
