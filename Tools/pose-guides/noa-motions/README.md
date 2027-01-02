# ノアの待機・防御・ダメージ・死亡の動き（案）

マネキンで作った、それぞれ5つの案。ユーザーが選んだのは、**待機3・防御1・ダメージ1・死亡5**。描く枚数は、攻撃12・待機4・防御8・ダメージ8・死亡8。Muse に渡す見本と依頼文は `muse/`。

- `noa_idle.png` 待機／`noa_guard.png` 防御／`noa_hurt.png` ダメージ／`noa_death.png` 死亡：各案の主な姿勢を、左から順に並べたもの
- `src/poses.mjs`：姿勢と時間。`src/main.js`：マネキンを描く（three.js 0.170 が要る）。`run.cjs`・`sheet.py`・`video.py` で画像と動画にする（作業フォルダの場所は書きかえる）
- `src-compare/`：選んだ動きを、絵の枚数を変えて比べる動画を作る。`chosen.mjs` が選んだ動き（攻撃も含めて、どれも「剣を肩にかつぐ」構えから始まる形にそろえた）。間は、ゲームと同じ `src/client/frames.ts` の計算でつなぐ（`between` を外から使えるようにした写しを `frames.ts` として横に置く。`base.mjs`＝`src/poses.mjs`、`attack.mjs`＝`../noa-attack/src/poses.mjs` の写し）。`frames.ts` は 2027-01-02 に片づけた（取り出すときは `git show 0163738:<場所>`）
