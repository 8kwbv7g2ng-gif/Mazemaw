# ジャックの待機・被ダメージ・ガード・死亡のマネキン

ユーザーが5案ずつから選んだ（2026-12-23）：待機1・被ダメージ2・ガード2・死亡2。攻撃は `../jack-attack/`。

## Muse に渡す見本

なめらかに動くように、コマ数を増やした（2026-12-23 ユーザーの指示）。1枚に8体（横4×縦2）で、並びは左上から右へ、次に下の段。1体の大きさは、4体のときと同じ。

| 動き | コマ | 見本 |
|---|---|---|
| 攻撃 | 16 | `../jack-attack/guide_A.png`（1〜8）・`guide_B.png`（9〜16） |
| 待機 | 8 | `guide_idle.png`（1番が「構え」。ほかの動きも、ここから始まって、ここへ戻る） |
| 被ダメージ | 16 | `guide_damage_A.png`・`guide_damage_B.png` |
| ガード | 8 | `guide_guard.png`（閉じるときは、4→3→2→1 と逆に使う） |
| 死亡 | 16 | `guide_down_A.png`・`guide_down_B.png`（16番の姿で止まる） |

- `frames.json`：コマごとの時刻。`poses.png`：64コマの一覧（人が見る用）
- 依頼文と、キャラの見本（`0_jack.png`）は `../jack-attack/`。背景は青
- 動きの速い所ほど細かく分けた（一番細かい所で 1/30 秒）。待機の息とガードの止まる所は、似た絵を並べると線のちがいでちらつくので、コマを増やさず、ゲームの側で絵を少し動かしてつなぐ
- 宙を飛んでいる帽子とコイン、床に落ちたコインは、見本に描いていない。ゲームの側で別に描く（帽子は、できた絵から切り抜く）
- 被ダメージと死亡の見本だけ、人が 0.833 倍の大きさ（カメラを引いた）。切り抜いたあと 1.2 倍にそろえる

## 作る順番

待機から描く（2026-12-23 ユーザーが決めた）。1番の「構え」が、ほかの動きの始まりと終わりの基準になる。待機は、共通の依頼文の「POSE:」の前に、次の文を足して頼む。

```
FRAMES of this guide (idle: he flips a coin and catches it):
1 relaxed stance, coin in his left hand. 2 body sinks slightly, coin in hand. 3 body starts to rise, coin in hand. 4 left hand at its highest, thumb flicking the coin, coin still on the hand. 5 left hand open and empty, he begins to look up. 6 left hand open and empty, head tilted back the most, eyes looking up. 7 left hand open and empty, palm ready to catch, head coming back down. 8 the coin is back in his left hand, hand slightly lower.
In all 8 frames: hat on his head, right hand resting on his hip, both feet planted exactly as in the guide and not moving at all.
```

## 選ぶ前の5案

- `idle.png`・`damage.png`・`guard.png`・`down.png`：それぞれ5案の姿勢の一覧
- `src/moves.mjs`：姿勢と時間、持ち物の道のり。描くプログラムは `../jack-attack/src/main.js`（番号は、攻撃5案のあとに、待機・被ダメージ・ガード・死亡の順で続く）。ゲームには入らない
- どれも構え（奥の手にコイン、手前の手は腰）から始まる。死亡だけは、最後の姿で止まる
- 橙＝本人の右の手足（手前）、青＝本人の左の手足（奥）。赤い玉は敵の攻撃の代わり。緑の布は、コートのすその揺れ方の見本

| 種類 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 待機 | コインを軽くはじいて受ける（2.8秒） | コインを指の上で転がす（3.2秒） | つま先で拍子をとって、ゆれる（2.4秒） | 帽子のつばをなおし、こちらを見る（3.4秒） | トランプを手から手へ流す（3.0秒） |
| 被ダメージ | のけぞって、帽子をおさえる（1.15秒） | 帽子が飛び、あわてて受け止める（1.4秒） | くの字に折れて、よろける（1.45秒） | くるりと回されて、ふみとどまる（1.35秒） | 尻もちをついて、はね起きる（1.75秒） |
| ガード | 両腕を顔の前で組む（1.25秒） | トランプを扇に広げて、盾にする（1.3秒） | 体をそらして、かわす（1.3秒） | くるりと回り、コートで払う（1.3秒） | 帽子の中に受けて、消す（1.45秒） |
| 死亡 | ひざをつき、前に倒れる（1.55秒） | あお向けに倒れ、帽子が顔にのる（1.6秒） | 最後のコインをはじき、受けられずに倒れる（2.7秒） | 帽子を取っておじぎし、くずれる（2.2秒） | すわりこんで、うなだれる（2.0秒） |
