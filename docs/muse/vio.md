# ヴィオの絵の依頼（Muse への依頼と、できた絵の置き場所）

キャラの動きの絵を Muse に頼むときは、依頼文・見本・できた絵を、すべてこのリポジトリに置く（2026-12-23 ユーザーが決めた）。チャットには、このファイルの URL だけを書く。

URL：`https://raw.githubusercontent.com/8kwbv7g2ng-gif/mazemaw/claude/bold-heisenberg-zl0dn8/docs/muse/vio.md`（取り込んだら、URL のブランチの名前を直す）

## 使い方

依頼文を Muse に貼るだけでよい。画像は付けない（ユーザーが決めた：プロンプトだけで指示できる形）。

1. 下の表の「依頼文」を開き、全部コピーして Muse に貼る
2. Muse が GitHub につながっていれば、絵は `Tools/character-src/<キャラ>/` に直接入る。つながっていなければ絵が表示されるので、[この画面](https://github.com/8kwbv7g2ng-gif/mazemaw/upload/claude/bold-heisenberg-zl0dn8/Tools/character-src/vio)から入れて、緑の「Commit changes」を押す
3. Claude に「置いた」と伝える。Claude が見本と並べて動かし、下の表の「状態」を直す

依頼文の中には、キャラの絵と見本の URL、守ること、絵の置き場所と名前が入っている。Muse が画像を開けないときは、描かずにそう言う。その場合だけ、依頼文の1と2の画像を付けて、同じ文で頼み直す。

## 依頼中：ヴィオの動き #40

| 順 | 動き | 人数 | 依頼文（全部コピーして貼る） | 見本（確かめる用） | 状態 |
|---|---|---|---|---|---|
| 1 | 立ち絵（敵の方を向いた、全コマの元） | 1人 | [key.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/key.txt) | [key.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/key.png) | できた：`Tools/character-src/vio/key.png`。全コマの元に使う |
| 2 | 待機（1〜4） | 4人 | [sheet1a_idle.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet1a_idle.txt) | [sheet1a_idle.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet1a_idle.png) | できた：`sheet1a_idle.png` |
| 3 | 待機（5〜7。腰の地図をつかんで、上げる） | 3人 | [sheet1b_map.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet1b_map.txt) | [sheet1b_map.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet1b_map.png) | できた：`sheet1b_map.png`。形は見本と少し違うが、寝かせて読む所まで描かれている（下の点検）。待機の動きは、これで決まり（ユーザー） |
| 4 | 待機（8〜10。前に広げて、敵の方へ寝かせて読む） | 3人 | [sheet1c_map.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet1c_map.txt) | [sheet1c_map.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet1c_map.png) | 頼まない（3の絵で足りて、待機が決まった） |
| 5 | 攻撃（前半） | 4人 | [sheet2a_attack.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet2a_attack.txt) | [sheet2a_attack.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet2a_attack.png) | 次に頼む。見本を大きく作り直した（正方形に4人） |
| 6 | 攻撃（後半） | 4人 | [sheet2b_attack.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet2b_attack.txt) | [sheet2b_attack.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet2b_attack.png) | 5と続けて頼む（同じ会話で頼むと、顔と服がそろいやすい） |
| 7 | ガード | 8人 | [sheet4_guard.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet4_guard.txt) | [sheet4_guard.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet4_guard.png) | 攻撃が決まってから。見本を大きく作り直すので、まだ頼まない |
| 8 | 被ダメージ | 8人 | [sheet5_damage.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet5_damage.txt) | [sheet5_damage.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet5_damage.png) | 攻撃が決まってから。見本を大きく作り直すので、まだ頼まない |
| 9 | 死亡（前半） | 8人 | [sheet6_down.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet6_down.txt) | [sheet6_down.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet6_down.png) | 攻撃が決まってから。見本を大きく作り直すので、まだ頼まない |
| 10 | 死亡（後半） | 6人 | [sheet7_down.txt](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/docs/muse-prompts/vio/sheet7_down.txt) | [sheet7_down.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/sheet7_down.png) | 攻撃が決まってから。見本を大きく作り直すので、まだ頼まない |

元の絵は [0_vio.png](https://github.com/8kwbv7g2ng-gif/mazemaw/blob/claude/bold-heisenberg-zl0dn8/Tools/pose-guides/vio/0_vio.png)。できた絵は `Tools/character-src/vio/` に、見本と同じ名前で置く。名前を変えられないときは、そのまま置けば Claude が直す。

依頼文は `Tools/pose-guides/vio/src/prompts.mjs` が作る。直すときは、`.txt` ではなくこちらを直す。取り込んでブランチが変わったら、新しいブランチの名前を付けて作り直す。

### 届いた絵の点検

- 2026-12-23 待機の1回目（描き直し）：足が開きすぎ（ガニ股）、絵が粗い、奥の手が見本どおりに動かない（ユーザー）。顔・服・大きさがそろっているのはよい。絵と点検は `Tools/character-src/vio/check/`
  - 直したこと：見本の立ち方を、足をそろえた形に変えた。1枚を8人から4人にして、1人を約2倍の大きさにした。依頼文に、足・奥の手・きれいさの注意を足した

- 2026-12-23 待機の2回目（1〜4番。描き直し）：きれいさ・足の開き・奥の手はよくなった。体が正面を向き、片足が敵と反対を向いているので、敵と向き合って見えない（ユーザー「向き合ってる？」）。戦闘画面にキリ・ノアと並べて確かめた
  - 直したこと：元の絵（正面向き）の体をそのまま写していたので、先に、敵の方を向いた立ち絵を1枚描いてもらい、それを全コマの元にする。見本は、体をもっと敵の方へ回し、胸のボタン・ベルトの金具・つま先の色で向きが読めるようにした

- 2026-12-23 立ち絵（1回目）：体・顔・両方のつま先が敵の方を向いた。背の高さも見本と同じ。戦闘画面にキリ・ノアと並べて確かめた。元の絵とちがう所は、ズボンのひし形の模様、うしろへ流れた髪、少し明るい羽根

- 2026-12-23 待機（1〜4番、新しい立ち絵から）：合格。向き・顔・服・大きさがそろい、足もとのぶれは高さ約640画素の絵で3画素まで（ゲームでは1画素より小さい）。弱い所は、頭を下げる動きと、地図が少し伸びる動きがほとんど無いこと、4番の手がにぎりこぶしなこと（4番は約0.1秒だけ見える）。5〜8番の依頼文に、頭・地図・手の注意を足した

- 2026-12-23 待機（5〜8番）：向き・顔・服・大きさ・足もとはそろった。頭も下がった。8番は合格。5番と7番は、わきの地図とは別に、前にもう1枚の地図がある（依頼文の「hanging map」があいまいだった）。6番はその地図が無く、左の腕も消えている。続けて出すと、地図が消えたり出たりする
- 2026-12-23 待機（5〜8番の2回目。1人だけの描き直しを頼んだ）：左から2人目が、短い地図を引き出した形になった。頼んでいない1人目からは、前の地図と左の腕が消え、全体が約2パーセント大きくなった。そこで、2回目の2人目（5番）と、1回目の1・3・4人目（6・7・8番）を組み合わせた（今は `check/idle_3b.png`）。もとの2枚は `check/idle_3b_v1_muse.png`・`idle_3b_v2_muse.png`
  - 8コマを動かした結果：足もとのぶれは高さ約640画素の絵で2画素まで。戦闘画面の大きさでも、地図を引き出して指さすのが分かる
- 2026-12-23 待機の動き（ユーザー：地図を指す時間を伸ばして、動きを滑らかに。地図を出す速さは遅めに）：8コマの絵を、体・左腕・手に持つ地図の部品に分けて、間の形をその場で作るようにした（`Tools/character-src/vio/idle_rig.py`）。追加の絵は頼んでいない
  - 指さしは1.6秒→4秒（指で道をなぞる）、引き出しは0.6秒→2秒。1周は20秒のまま
  - 地図の出し方の直し（ユーザー：大きくなって小さくなっているだけで不自然）：地図の大きさを変えるのをやめた。抱えている太い巻物の口から、巻いた地図を引き抜き（1.5秒）、左はしを右手で押さえて、下へほどく（0.9秒）。しまう時は、巻き上げて口へ戻す。巻いた地図の絵は、抱えている巻物の絵から写した
  - 持ち方の直し（ユーザー：手がなくなるのが不自然。目線が敵で、地図を見ていない。目線まで持ち上げる動きに変える）：巻いた地図のはしを、いつも口から少し出しておき、前の手がそれをつかんで引き抜く。目の高さまで持ち上げて、下へひらいて読む（約4秒）。指さしはやめた。腕は1〜4番の絵を曲げて使い、追加の絵は頼んでいない
  - 点検：毎秒25枚の全部で、急に飛ぶ所は無し。足もとと1周のつなぎ目の差は、255段階中1まで（`check/vio_idle_full.mp4`・`check/vio_idle.mp4`）

- 2026-12-23 攻撃の見本を作り直した（ユーザーが待機を決めたので、次へ進む）：待機で分かったことを当てはめた
  - 1人の大きさを待機と同じ（約2倍）にした。腕と地図が左右に広がるので、正方形に2人×2段で並べる
  - 描いてもらうのは16人から8人に減らした。戻りの動きは同じ絵を逆の順で使い、止まっている間の揺れと、間の形は、待機と同じように絵を部品に分けて作る
  - 地図は「伸びる」のではなく、束の下の1本が落ちてほどける。巻物は、いつも2本。右手は、紙の手前に見える。胸も、もう少し敵の方へ向けた

### 置く前に見る所

- 見本と同じ人数で、全員が右を向いている。手足は2本ずつ
- どの人も、帽子が1つ、地図が2本。顔・眼鏡・服が全員同じ
- 体・顔・両方のつま先が、右（敵の方）を向いている。正面を向いていない
- 足をそろえて立っている（ガニ股でない）。奥の手が、いつも体の前に見えている
- 背景が緑一色。文字や線が入っていない。体や持ち物が、絵の端で切れていない

## 済み

- 2026-12-23 待機の動きを作り直す（ユーザー：腰の地図を自分の前に広げて確認するモーションを新しく作り、それを元にまた描いてもらう）：1〜4番の絵はそのまま使い、5〜10番の6人を頼む。前の5〜8番の絵（`check/idle_3b.png`）は、もう使わない
  - 地図は、束の下に見えている1枚だけ。びょうぶのように4つにたたんであり、引き抜いて、胸の前に立てたまま横に広げ、それから敵の方へほとんど水平（75度）に寝かせて読む（角度と倒し具合はユーザーが決めた）。開くのと倒すのを分けたのは、同時にすると左手が紙に隠れるため。紙の大きさは変えない。両手はいつも見え、頭と目は地図を向く
  - 前の失敗（地図が増える・手が消える・目が敵を見る）をくり返さないよう、地図の枚数・両手の場所・目の向きを依頼文に書いた
- 2026-12-23 待機（5〜7番）：向き・顔・服・大きさ・足もとは、1〜4番とそろった（背の高さは見本の1.00〜1.03倍）。広げた地図は1枚で、目も地図を向いている。見本の「上げる」形ではなく、「引き出す → 持ち上げる → 両手で寝かせて読む」の3つが描かれた。決めた形（ほとんど水平）はここに入っているので、この3人だけで待機を作った
  - 直したこと：左の人は、右手のこぶしの横に指がもう1組あった。描き直しは頼まず、`idle_rig.py` で紙の絵をかぶせて消した
  - 見本とちがう所：胸の前で新聞のように立てる場面は無い。たれた地図が、手を中心に前へ振れて、そのまま水平になる
  - ユーザー「地図を見るまでの動作は早くして」：眼鏡から手を下ろして読み始めるまでを、約6秒から約3秒にした。途中で手を止めず、右手は地図を持ち上げている間に出す。1周20秒と読む時間は変えていない
  - ユーザー「もっと速くする（約2秒）」「しまう動きも、同じくらい早くする」：どちらも約2秒にし、続けて「1.5ぐらいで」で約1.5秒にした。速いので、絵の入れかえは重ねずに一瞬で行う（重ねると、半分透けたコマが見える）
  - 動画：`Tools/character-src/vio/check/vio_idle_full.mp4`（1周を大きく）・`vio_idle.mp4`（戦闘画面）
- 2026-12-24 決まった待機を、ゲームに入れた（ユーザー「先に待機をゲームに入れる」）：`src/client/vio.ts`。動きの速さ・呼吸・風は、動画で決めたものと同じ。攻撃などの絵はまだ無いので、カードを出しても待機のまま。顔の丸い絵と1枚の立ち絵も、新しい横向きの絵にそろえた
