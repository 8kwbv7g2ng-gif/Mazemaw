# 15人の立ち絵を、画像AIで描く道具

いまの5人（キリ・ノア・ヴィオ・ユノ・ジャック）の絵を「画風の見本」に、`Tools/muse/stand15/` のマネキンを「形の見本」にして、残り15人の立ち絵を描く。できた絵は `Tools/character-src/stand15/`。Muse は使っていない（Muse に頼むための文は `Tools/muse/stand15/` に残してある）。

## 使った画像AI

FLUX.2 [klein] 4B（Black Forest Labs）。https://huggingface.co/black-forest-labs/FLUX.2-klein-4B 。ライセンスは Apache 2.0 で、配布ページに「商用に使える」と書いてある（2026-12-24 に Claude が読んだ。最後の判断はユーザー）。インターネットの有料サービスは使わず、Claude の作業環境の中で動かした。

## 描き直し方

1. 環境の設定で `huggingface.co` と `us.aws.cdn.hf.co` を開けるようにする（2026-12-24 にユーザーが許可済み）
2. リポジトリの外のフォルダに、上のページのファイル（約16GB。`flux-2-klein-4b.safetensors` と見本の jpg は要らない）を、フォルダの形のまま置く
3. 別の Python 環境に `pip install torch diffusers transformers accelerate safetensors pillow numpy scipy`
4. 2回に分けて描く。1回目で形と服、2回目で描きこみ（布のしわ・鎧のきず・ふちの光）を足す

```bash
python3 Tools/draw-stand/draw.py <モデルの場所> <出力の場所> zakuro,kanna          # 1回目。1人 2〜4分（直しの文がある人は2倍）
python3 Tools/draw-stand/finish.py <出力の場所> zakuro,kanna                      # 余分な物を消し、2回目のもとになる <id>_base.png を作る
python3 Tools/draw-stand/draw.py <モデルの場所> <出力の場所> zakuro,kanna --rich   # 2回目。1人 2〜8分
python3 Tools/draw-stand/finish.py <出力の場所> zakuro,kanna                      # 背景を消し、大きさと色をそろえて書き出す
```

同じ番号なら、同じ絵になる（2026-12-24 にザクロで、1回目・2回目とも1画素も違わないことを確認）。別の絵にしたいときは `--seed 5` のように番号を変える。

## 分かったこと

- 指示文は「見えている物だけを短く」書くとくずれにくい。長く細かく書くと、余計な物（腕・杖など）が増えた
- 1回目は、画風の見本の人の持ち物や姿勢が写ることがある（ノアの盾、キリのクナイ、ジャックの上着）。写ったら、見本の人を変える
- 1回目だけだと、いまの5人より線が太く、さっぱりした絵になる。2回目で追いつく。2回目に見本の人を付けると持ち物が写るので、付けない
- 2回目は色がうすくなる。文で色を1つずつ言い、`finish.py` でも1回目の色へもどしている
- 小さな直し（穴を消す、笛を口に届かせる、服の色を変える）は、描けた絵を渡して「ここだけ変えて」と頼むのが確実（`who.json` の `edit`）

## `who.json` の中身

- `frame`・`rich`：1回目・2回目の指示文の型（英語）
- 1人ずつ：`style`（画風の見本の人）、`seed`、`bg`（背景の色）、`size`・`doll`（描く大きさ）、`text`（見た目）、`edit`（直しの文）、`rich`（足す描きこみと、守る色）、`richSeed`（2回目の番号）
- 仕上げの調整：`fix`（消す所の多角形）、`sat`・`dark`・`violet`（色）、`thin`・`eat`（ふちのけずり方）、`holes`（靴ひもの輪などの小さなすき間を抜く強さ）、`glass`（眼鏡のレンズの場所）、`back`・`tone`（色と明るさを、1回目の絵へどれだけもどすか）

## できる物（`Tools/character-src/stand15/`）

- `<id>.webp`：描いた大きさのまま、背景なし
- `stand/<id>.webp`：ゲーム用の大きさ。高さ760、床は y=714、1メートル＝380画素（ゲームの枠 260×380 の2倍）。横幅は人によって違い、ザクロ（646）・カンナ（617）・カルロ（521）は枠の520より広い
- `stand.json`：幅と、足の真ん中の横の位置
- `compare.webp`：いまの5人（上の段）と並べた絵

ゲームに入れるときは `src/client/hero.ts` の `HEROES` に足す（足の場所と、揺らす所を決める）。まだ入れていない。
