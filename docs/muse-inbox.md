# 絵の依頼ボックス（Muse への依頼と、できた絵の置き場所）

キャラの動きの絵を Muse に頼むときは、依頼文・見本・できた絵を、すべてこのリポジトリに置く（2026-12-23 ユーザーが決めた）。チャットには、このファイルの URL だけを書く。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/docs/muse-inbox.md`（取り込んだら、URL のブランチの名前を直す）

## 使い方

依頼文を Muse に貼るだけでよい。画像は付けない（ユーザーが決めた：プロンプトだけで指示できる形）。

1. 下の表の「依頼文」を開き、全部コピーして Muse に貼る
2. Muse が GitHub につながっていれば、絵は `Tools/character-src/<キャラ>/` に直接入る。つながっていなければ絵が表示されるので、[この画面](https://github.com/8kwbv7g2ng-gif/mazemaw/upload/claude/bold-heisenberg-zl0dn8/Tools/character-src/vio)から入れて、緑の「Commit changes」を押す
3. Claude に「置いた」と伝える。Claude が見本と並べて動かし、下の表の「状態」を直す

依頼文の中には、キャラの絵と見本の URL、1人ずつの姿勢の説明、絵の置き場所と名前が入っている。Muse が画像を開けないときは、そう言ってから、姿勢の説明だけで描く（見本とのずれは大きくなる）。その場合だけ、`0_vio.png` と見本の2枚を付けて頼み直す。

## 依頼中：ヴィオの動き（54コマ、7枚）#40

| 順 | 動き | 人数 | 依頼文（全部コピーして貼る） | 見本（確かめる用） | 状態 |
|---|---|---|---|---|---|
| 1 | 攻撃（前半） | 8人 | [sheet2_attack.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet2_attack.txt) | [sheet2_attack.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet2_attack.png) | **最初にこれだけ** |
| 2 | 攻撃（後半） | 8人 | [sheet3_attack.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet3_attack.txt) | [sheet3_attack.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet3_attack.png) | 1枚目の確認待ち |
| 3 | 待機 | 8人 | [sheet1_idle.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet1_idle.txt) | [sheet1_idle.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet1_idle.png) | 1枚目の確認待ち |
| 4 | ガード | 8人 | [sheet4_guard.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet4_guard.txt) | [sheet4_guard.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet4_guard.png) | 1枚目の確認待ち |
| 5 | 被ダメージ | 8人 | [sheet5_damage.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet5_damage.txt) | [sheet5_damage.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet5_damage.png) | 1枚目の確認待ち |
| 6 | 死亡（前半） | 8人 | [sheet6_down.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet6_down.txt) | [sheet6_down.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet6_down.png) | 1枚目の確認待ち |
| 7 | 死亡（後半） | 6人 | [sheet7_down.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet7_down.txt) | [sheet7_down.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet7_down.png) | 1枚目の確認待ち |

キャラの絵は [0_vio.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/0_vio.png)。できた絵は `Tools/character-src/vio/` に、見本と同じ名前で置く。名前を変えられないときは、そのまま置けば Claude が直す。

依頼文は `Tools/pose-guides/vio/src/prompts.mjs` が作る。直すときは、`.txt` ではなくこちらを直す。取り込んでブランチが変わったら、新しいブランチの名前を付けて作り直す。

### 置く前に見る所

- 見本と同じ人数で、全員が右を向いている。手足は2本ずつ
- どの人も、帽子が1つ、地図が2本。顔・眼鏡・服が全員同じ
- 背景が緑一色。文字や線が入っていない。体や持ち物が、絵の端で切れていない

## 済み

- 2026-12-23 ノアの攻撃（8コマ、2枚）：依頼文は `Tools/pose-guides/noa-attack/README.md`、絵は `Tools/character-src/noa_attack_a.webp`・`noa_attack_b.webp`
