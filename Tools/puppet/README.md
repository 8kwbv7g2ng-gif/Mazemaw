# 人形：決まった立ち絵を、マネキンと同じ動きで動かす

戦闘の味方20人は、立ち絵を部品に切り分けて、骨の線にそって曲げて動かす。動きは、ユーザーが選んだマネキンの動き（`Tools/pose-guides/all20/`）を、立ち絵の骨に写した物。

| 場所 | 中身 |
|---|---|
| `parts/<id>.json` | 立ち絵のどこを、どの部品にするか。かくれていた所の描き足しも書く（書き方は `layers.py` の先頭） |
| `<id>.json` | 立ち絵の関節の場所と、持ち物のにぎり方・動きの時間（書ける項目は `bake.mjs` の先頭） |
| `extras.mjs` | その人だけの物（水晶玉・毒のびんなど）の動き |
| `Tools/character-src/parts/` | 腕と持ち物を消して、かくれた体を描き足した絵（`<id>_hidden.webp`）と、部品の番号の絵（`cut.py` が作る） |
| `src/client/acts/<id>.ts` | 部品の付け方（重ねる順・布と髪のゆれ方）と、技の光 |
| `src/client/art/puppet/` | ゲームが読む物：部品の絵 `<id>.webp`、部品の場所 `<id>_rig.json`、動きの数字 `<id>_moves.json`、中身のしるし `index.json` |

## 作り直す順番

1. `python Tools/puppet/cut.py <id> <SAM 2 のモデル> <下ごしらえの置き場>`：立ち絵を部品に切り分ける（形を取る AI が要る。部品の形を変えないなら、しなくてよい）
2. `python3 tools/make-rig-art.py <id> [部品を並べた絵.png]`：部品の絵を作る
3. `node Tools/puppet/bake.mjs <id>`：動きの数字を作る（マネキンの動きを直したときも、これだけでよい）
4. `node Tools/puppet/check.mjs <three が入った node_modules> 出す.png <id> all "*8" 190 8`：マネキンと上下に並べた絵を作って、目で見る

描くのは `src/client/puppet.ts`、曲げる計算は `bones.ts`、技の光は `lamp.ts`、絵と数字を読みこむのは `dolls.ts`。
